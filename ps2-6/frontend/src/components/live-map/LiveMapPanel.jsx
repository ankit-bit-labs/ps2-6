import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import {
  CheckCircle2,
  Clock,
  MapPin,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import liveMapService, {
  METER_STATUS,
  METER_STATUS_META,
  ODISHA_CENTER,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  suggestNearestWorker,
} from '../../services/liveMapService.js';
import './LiveMapPanel.css';

const STATUS_ORDER = [
  METER_STATUS.NORMAL,
  METER_STATUS.FAULT,
  METER_STATUS.COMPLAINT_OPEN,
  METER_STATUS.SAFETY,
];

const STATUS_COLOR = {
  [METER_STATUS.NORMAL]: '#16a34a',
  [METER_STATUS.FAULT]: '#dc2626',
  [METER_STATUS.COMPLAINT_OPEN]: '#d97706',
  [METER_STATUS.SAFETY]: '#7c3aed',
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatClock(value) {
  const date = value instanceof Date ? value : new Date(value || Date.now());
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatApprox(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return 'Approx. location unavailable';
  return `${la.toFixed(3)}°N, ${ln.toFixed(3)}°E (approx.)`;
}

function ticketStatusLabel(status) {
  switch (status) {
    case 'pending':
    case 'open':
      return 'Open';
    case 'assigned':
      return 'Assigned';
    case 'accepted':
    case 'in_progress':
      return 'In progress';
    case 'awaiting_consumer':
      return 'Awaiting consumer confirmation';
    case 'awaiting_worker':
      return 'Awaiting worker confirmation';
    case 'unable_to_complete':
    case 'unable':
      return 'Unable to complete';
    case 'solved':
      return 'Resolved — both sides confirmed';
    default:
      return status ? String(status).replace(/_/g, ' ') : 'Not assigned';
  }
}

function StatusChip({ status }) {
  const meta = METER_STATUS_META[status] || { label: status || 'Unknown' };
  return (
    <span className={`pm-live-chip pm-live-status--${status || 'normal'}`}>
      <span className="pm-live-chip__dot" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

function DualBadges({ complaint }) {
  if (!complaint) return null;
  return (
    <div className="pm-live-dual" aria-label="Dual closure confirmation status">
      <span className={`pm-live-dual__item ${complaint.workerConfirmed ? 'is-done' : ''}`}>
        {complaint.workerConfirmed ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
        Worker confirmed
      </span>
      <span className={`pm-live-dual__item ${complaint.consumerConfirmed ? 'is-done' : ''}`}>
        {complaint.consumerConfirmed ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
        Consumer confirmed
      </span>
    </div>
  );
}

function roleCopy(role) {
  if (role === 'consumer') {
    return {
      title: 'Area Outage Status',
      subtitle: 'Outage status for your area only',
    };
  }
  if (role === 'field_worker') {
    return {
      title: 'Work Location Map',
      subtitle: 'Assigned tasks only · aliases and approximate locations',
    };
  }
  if (role === 'grievance_agent') {
    return {
      title: 'Live Complaint & Fault Map',
      subtitle: 'All 5 Odisha divisions · live meter status and dispatch',
    };
  }
  return {
    title: 'Live Grid Map',
    subtitle: 'All 5 Odisha divisions · meters, complaints, safety cases and dispatch',
  };
}

export default function LiveMapPanel({
  role = 'authority',
  workerId,
  consumerAlias,
  areaDivisionId,
  heading,
  subheading,
}) {
  const baseId = useId().replace(/:/g, '');
  const isConsumer = role === 'consumer';
  const isFieldWorker = role === 'field_worker';
  const canDispatch = role === 'authority' || role === 'grievance_agent';
  const copy = roleCopy(role);
  const title = heading || copy.title;
  const subtitle = subheading || copy.subtitle;

  const scope = useMemo(() => {
    if (isFieldWorker) return { role, workerId };
    if (isConsumer) return { role, areaDivisionId, consumerAlias };
    return { role };
  }, [role, isFieldWorker, isConsumer, workerId, areaDivisionId, consumerAlias]);

  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  const [divisionFilter, setDivisionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedMarkerId, setSelectedMarkerId] = useState(null);
  const [selectedComplaintId, setSelectedComplaintId] = useState(null);
  const [selectedOutageId, setSelectedOutageId] = useState(null);
  const [assignChoice, setAssignChoice] = useState({});

  const [actionBusy, setActionBusy] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  // Subscribe to the polling transport (replaceable by a WebSocket transport later).
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const stop = liveMapService.subscribe(scope, {
      onData: (next) => {
        if (!active) return;
        setSnapshot(next);
        setLastUpdatedAt(new Date(next.generatedAt || Date.now()));
        setLoading(false);
        setError('');
        setRefreshing(false);
      },
      onError: (err) => {
        if (!active) return;
        setError(err?.message || 'Unable to refresh live map data.');
        setLoading(false);
        setRefreshing(false);
      },
    });
    return () => {
      active = false;
      if (typeof stop === 'function') stop();
    };
  }, [scope, retryTick]);

  const refreshNow = useCallback(async () => {
    try {
      const next = await liveMapService.getSnapshot(scope);
      setSnapshot(next);
      setLastUpdatedAt(new Date(next.generatedAt || Date.now()));
      setError('');
      setLoading(false);
      return next;
    } catch (err) {
      setError(err?.message || 'Unable to refresh live map data.');
      setLoading(false);
      return null;
    } finally {
      setRefreshing(false);
    }
  }, [scope]);

  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshNow();
  }, [refreshNow]);

  const divisions = snapshot?.divisions || [];
  const divisionsKey = divisions.map((d) => `${d.id}:${d.name}:${d.center?.lat}:${d.center?.lng}`).join('|');
  const divisionNameById = useMemo(() => new Map(divisions.map((d) => [d.id, d.name])), [divisions]);
  const areaName = snapshot?.area?.divisionName || divisionNameById.get(areaDivisionId) || 'Your area';

  const allMarkers = useMemo(() => {
    if (!snapshot) return [];
    if (isConsumer) return [];
    if (isFieldWorker) {
      return (snapshot.tasks || snapshot.complaints || [])
        .map((complaint) => ({
          kind: 'task',
          id: complaint.id,
          alias: complaint.meterAlias,
          lat: Number(complaint.lat),
          lng: Number(complaint.lng),
          status: complaint.status,
          divisionId: complaint.divisionId,
          divisionName: complaint.divisionName,
          complaint,
        }))
        .filter((marker) => Number.isFinite(marker.lat) && Number.isFinite(marker.lng));
    }
    return (snapshot.meters || [])
      .map((meter) => ({
        kind: 'meter',
        id: meter.id,
        alias: meter.alias,
        lat: Number(meter.lat),
        lng: Number(meter.lng),
        status: meter.status || METER_STATUS.NORMAL,
        divisionId: meter.divisionId,
        divisionName: meter.divisionName,
        outageId: meter.outageId || null,
      }))
      .filter((marker) => Number.isFinite(marker.lat) && Number.isFinite(marker.lng));
  }, [snapshot, isConsumer, isFieldWorker]);

  const divisionScopedMarkers = useMemo(
    () =>
      allMarkers.filter(
        (marker) => divisionFilter === 'ALL' || marker.divisionId === divisionFilter
      ),
    [allMarkers, divisionFilter]
  );

  const visibleMarkers = useMemo(
    () =>
      divisionScopedMarkers.filter(
        (marker) => statusFilter === 'ALL' || marker.status === statusFilter
      ),
    [divisionScopedMarkers, statusFilter]
  );

  const statusCounts = useMemo(() => {
    const counts = {
      [METER_STATUS.NORMAL]: 0,
      [METER_STATUS.FAULT]: 0,
      [METER_STATUS.COMPLAINT_OPEN]: 0,
      [METER_STATUS.SAFETY]: 0,
    };
    divisionScopedMarkers.forEach((marker) => {
      if (counts[marker.status] !== undefined) counts[marker.status] += 1;
    });
    return counts;
  }, [divisionScopedMarkers]);

  const visibleOutages = useMemo(() => {
    if (!snapshot) return [];
    const list = snapshot.outages || [];
    if (isConsumer) {
      return list.filter((o) => o.status === 'suspected' || o.status === 'confirmed');
    }
    return list.filter(
      (o) =>
        (o.status === 'suspected' || o.status === 'confirmed') &&
        (divisionFilter === 'ALL' || o.divisionId === divisionFilter) &&
        (statusFilter === 'ALL' || statusFilter === METER_STATUS.FAULT)
    );
  }, [snapshot, isConsumer, divisionFilter, statusFilter]);

  const suspectedOutages = useMemo(
    () =>
      (snapshot?.outages || []).filter(
        (o) =>
          o.status === 'suspected' && (divisionFilter === 'ALL' || o.divisionId === divisionFilter)
      ),
    [snapshot, divisionFilter]
  );

  const confirmedFaults = useMemo(() => {
    if (!snapshot || !canDispatch) return [];
    return (snapshot.complaints || []).filter(
      (c) =>
        c.fault &&
        c.confirmed !== false &&
        (divisionFilter === 'ALL' || c.divisionId === divisionFilter) &&
        (statusFilter === 'ALL' || statusFilter === METER_STATUS.FAULT)
    );
  }, [snapshot, canDispatch, divisionFilter, statusFilter]);

  const selectedComplaint = useMemo(() => {
    if (!snapshot) return null;
    const list = snapshot.complaints || snapshot.tasks || [];
    if (selectedComplaintId) {
      const byId = list.find((c) => c.id === selectedComplaintId);
      if (byId) return byId;
    }
    if (selectedOutageId) {
      const byOutage = list.find((c) => c.outageId === selectedOutageId);
      if (byOutage) return byOutage;
    }
    if (selectedMarkerId) {
      const meter = (snapshot.meters || []).find((m) => m.id === selectedMarkerId);
      if (meter) {
        return (
          list.find(
            (c) =>
              c.meterId === meter.id ||
              (meter.outageId && c.outageId === meter.outageId) ||
              (c.meterAliases || []).includes(meter.alias)
          ) || null
        );
      }
      return list.find((c) => c.id === selectedMarkerId) || null;
    }
    return null;
  }, [snapshot, selectedComplaintId, selectedOutageId, selectedMarkerId]);

  const selectedMeter = useMemo(() => {
    if (!snapshot) return null;
    if (selectedMarkerId) {
      const direct = (snapshot.meters || []).find((m) => m.id === selectedMarkerId);
      if (direct) return direct;
    }
    if (selectedComplaint?.meterId) {
      return (snapshot.meters || []).find((m) => m.id === selectedComplaint.meterId) || null;
    }
    return null;
  }, [snapshot, selectedMarkerId, selectedComplaint]);

  const selectedOutage = useMemo(() => {
    if (!snapshot) return null;
    if (selectedOutageId) {
      const direct = (snapshot.outages || []).find((o) => o.id === selectedOutageId);
      if (direct) return direct;
    }
    if (selectedComplaint?.outageId) {
      return (snapshot.outages || []).find((o) => o.id === selectedComplaint.outageId) || null;
    }
    return null;
  }, [snapshot, selectedOutageId, selectedComplaint]);

  const isSimulated = snapshot ? snapshot.source !== 'live' : true;
  const showDemoControls = Boolean(
    snapshot && snapshot.demoMode && snapshot.source === 'simulated' && canDispatch
  );
  const consumerOutages = snapshot?.outages || [];
  const activeConsumerOutages = consumerOutages.filter(
    (o) => o.status === 'suspected' || o.status === 'confirmed'
  );
  const resolvedConsumerOutages = consumerOutages.filter((o) => o.status === 'resolved');
  const myConsumerTickets = (snapshot?.consumerTickets || []).filter((t) => t.status !== 'solved');

  // ---------- Leaflet map lifecycle ----------
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const clusterRef = useRef(null);
  const divisionLayerRef = useRef(null);
  const outageLayerRef = useRef(null);
  const hasFittedRef = useRef(false);
  const selectMeterRef = useRef(null);
  const selectTaskRef = useRef(null);
  const selectOutageRef = useRef(null);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return undefined;

    const map = L.map(container, {
      center: [ODISHA_CENTER.lat, ODISHA_CENTER.lng],
      zoom: 8,
      minZoom: 6,
      maxZoom: 17,
      zoomControl: true,
      attributionControl: true,
    });
    mapRef.current = map;

    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
      crossOrigin: true,
    }).addTo(map);

    const cluster = new MarkerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 46,
      spiderfyOnMaxZoom: true,
      disableClusteringAtZoom: 14,
      chunkedLoading: true,
      iconCreateFunction: (cl) => {
        const children = cl.getAllChildMarkers();
        const statuses = children.map((m) => m.options?.pmStatus).filter(Boolean);
        let tone = METER_STATUS.NORMAL;
        if (statuses.includes(METER_STATUS.FAULT)) tone = METER_STATUS.FAULT;
        else if (statuses.includes(METER_STATUS.SAFETY)) tone = METER_STATUS.SAFETY;
        else if (statuses.includes(METER_STATUS.COMPLAINT_OPEN)) tone = METER_STATUS.COMPLAINT_OPEN;
        return L.divIcon({
          html: `<div class="pm-live-cluster__inner pm-live-cluster--${tone}"><span>${cl.getChildCount()}</span></div>`,
          className: 'pm-live-cluster',
          iconSize: L.point(40, 40),
          iconAnchor: L.point(20, 20),
        });
      },
    });
    clusterRef.current = cluster;
    map.addLayer(cluster);

    divisionLayerRef.current = L.layerGroup().addTo(map);
    outageLayerRef.current = L.layerGroup().addTo(map);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        try {
          map.invalidateSize();
        } catch {
          // ignore
        }
      });
      resizeObserver.observe(container);
    }

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      try {
        map.remove();
      } catch {
        // ignore
      }
      mapRef.current = null;
      clusterRef.current = null;
      divisionLayerRef.current = null;
      outageLayerRef.current = null;
      hasFittedRef.current = false;
    };
  }, []);

  const focusOn = useCallback((lat, lng) => {
    const map = mapRef.current;
    const la = Number(lat);
    const ln = Number(lng);
    if (!map || !Number.isFinite(la) || !Number.isFinite(ln)) return;
    map.panTo([la, ln], { animate: true, duration: 0.45 });
  }, []);

  const findComplaintForMeter = useCallback(
    (meter) => {
      if (!snapshot || !meter) return null;
      const list = snapshot.complaints || [];
      return (
        list.find(
          (c) =>
            c.meterId === meter.id ||
            (meter.outageId && c.outageId === meter.outageId) ||
            (c.meterAliases || []).includes(meter.alias)
        ) || null
      );
    },
    [snapshot]
  );

  const handleSelectMeter = useCallback(
    (marker) => {
      if (!marker) return;
      setSelectedMarkerId(marker.id);
      setSelectedOutageId(marker.outageId || null);
      const linked = findComplaintForMeter(marker);
      setSelectedComplaintId(linked ? linked.id : null);
    },
    [findComplaintForMeter]
  );

  const handleSelectTask = useCallback(
    (complaint) => {
      if (!complaint) return;
      setSelectedMarkerId(complaint.id);
      setSelectedOutageId(complaint.outageId || null);
      setSelectedComplaintId(complaint.id);
      focusOn(complaint.lat, complaint.lng);
    },
    [focusOn]
  );

  const handleSelectOutage = useCallback(
    (outage) => {
      if (!outage) return;
      setSelectedOutageId(outage.id);
      setSelectedMarkerId(null);
      const linked = (snapshot?.complaints || []).find((c) => c.outageId === outage.id) || null;
      setSelectedComplaintId(linked ? linked.id : null);
      focusOn(outage.approxLat, outage.approxLng);
    },
    [snapshot, focusOn]
  );

  const handleSelectFault = useCallback(
    (complaint) => {
      if (!complaint) return;
      setSelectedComplaintId(complaint.id);
      setSelectedMarkerId(complaint.meterId || null);
      setSelectedOutageId(complaint.outageId || null);
      focusOn(complaint.lat, complaint.lng);
    },
    [focusOn]
  );

  selectMeterRef.current = handleSelectMeter;
  selectTaskRef.current = handleSelectTask;
  selectOutageRef.current = handleSelectOutage;

  // Draw the 5 division footprints + labels (or the consumer's single area).
  useEffect(() => {
    const map = mapRef.current;
    const layer = divisionLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const divs = snapshot?.divisions || [];
    divs.forEach((division) => {
      if (!division?.center) return;
      const circle = L.circle([division.center.lat, division.center.lng], {
        radius: (division.radiusKm || 5) * 1000,
        color: '#3b82f6',
        weight: 1.4,
        opacity: 0.75,
        fillColor: '#3b82f6',
        fillOpacity: 0.06,
        dashArray: '5 6',
      });
      circle.bindTooltip(`${escapeHtml(division.name)} · approximate area`, { sticky: true });
      const label = L.marker([division.center.lat, division.center.lng], {
        icon: L.divIcon({
          className: 'pm-live-division-label',
          html: `<span>${escapeHtml(division.name)}</span>`,
          iconSize: [0, 0],
        }),
        interactive: false,
        keyboard: false,
      });
      layer.addLayer(circle);
      layer.addLayer(label);
    });

    if (snapshot && divs.length && !hasFittedRef.current) {
      hasFittedRef.current = true;
      if (divs.length === 1) {
        map.setView([divs[0].center.lat, divs[0].center.lng], 11);
      } else {
        const bounds = L.latLngBounds(
          divs.filter((d) => d.center).map((d) => [d.center.lat, d.center.lng])
        );
        if (bounds.isValid()) map.fitBounds(bounds.pad(0.35), { padding: [24, 24], maxZoom: 9 });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [divisionsKey, snapshot]);

  // Zoom to the selected division when filtering.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const divs = snapshot?.divisions || [];
    if (!divs.length) return;
    if (divisionFilter !== 'ALL') {
      const division = divs.find((d) => d.id === divisionFilter);
      if (division?.center) {
        if (divs.length === 1) map.setView([division.center.lat, division.center.lng], 11);
        else map.flyTo([division.center.lat, division.center.lng], 11, { duration: 0.5 });
      }
    } else if (divs.length > 1) {
      const bounds = L.latLngBounds(divs.map((d) => [d.center.lat, d.center.lng]));
      if (bounds.isValid()) {
        map.flyToBounds(bounds.pad(0.35), { padding: [24, 24], maxZoom: 9, duration: 0.5 });
      }
    } else if (divs[0]?.center) {
      map.setView([divs[0].center.lat, divs[0].center.lng], 11);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [divisionFilter, divisionsKey]);

  // Status-coloured, clustered meter / task markers.
  useEffect(() => {
    const cluster = clusterRef.current;
    if (!cluster) return;
    cluster.clearLayers();
    if (!visibleMarkers.length) return;

    const markers = visibleMarkers.map((item) => {
      const status = item.status || METER_STATUS.NORMAL;
      const label = METER_STATUS_META[status]?.label || status;
      const icon = L.divIcon({
        className: `pm-live-marker pm-live-status--${status}`,
        html: '<span class="pm-live-marker__dot"></span>',
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        tooltipAnchor: [0, -10],
      });
      const marker = L.marker([item.lat, item.lng], {
        icon,
        title: item.alias,
        alt: `${item.alias} — ${label}`,
        keyboard: true,
        pmStatus: status,
      });
      marker.bindTooltip(`${escapeHtml(item.alias)} · ${escapeHtml(label)}`, {
        direction: 'top',
        offset: [0, -8],
        opacity: 0.96,
      });
      marker.on('click', () => {
        if (item.kind === 'task') {
          if (selectTaskRef.current) selectTaskRef.current(item.complaint);
        } else if (selectMeterRef.current) {
          selectMeterRef.current(item);
        }
      });
      return marker;
    });
    cluster.addLayers(markers);
  }, [visibleMarkers]);

  // Possible / confirmed outage overlays.
  useEffect(() => {
    const layer = outageLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    visibleOutages.forEach((outage) => {
      const lat = Number(outage.approxLat);
      const lng = Number(outage.approxLng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const confirmed = outage.status === 'confirmed';
      const color = confirmed ? STATUS_COLOR[METER_STATUS.FAULT] : '#f59e0b';
      const circle = L.circle([lat, lng], {
        radius: confirmed ? 900 : 650,
        color,
        weight: 2,
        opacity: 0.9,
        fillColor: color,
        fillOpacity: 0.12,
        dashArray: confirmed ? undefined : '4 5',
      });
      circle.bindTooltip(
        confirmed ? 'Confirmed outage · approximate area' : 'Possible outage · needs confirmation',
        { sticky: true }
      );
      circle.on('click', () => {
        if (selectOutageRef.current) selectOutageRef.current(outage);
      });
      const badge = L.marker([lat, lng], {
        icon: L.divIcon({
          className: `pm-live-outage-marker ${confirmed ? 'is-confirmed' : 'is-suspected'}`,
          html: '<span class="pm-live-outage-marker__ring"></span>',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
        title: confirmed ? 'Confirmed outage' : 'Possible outage',
        alt: confirmed ? 'Confirmed outage' : 'Possible outage',
        keyboard: true,
        zIndexOffset: 500,
      });
      badge.bindTooltip(confirmed ? 'Confirmed outage' : 'Possible outage', {
        direction: 'top',
        offset: [0, -12],
      });
      badge.on('click', () => {
        if (selectOutageRef.current) selectOutageRef.current(outage);
      });
      layer.addLayer(circle);
      layer.addLayer(badge);
    });
  }, [visibleOutages]);

  // ---------- Actions ----------
  const clearFilters = () => {
    setDivisionFilter('ALL');
    setStatusFilter('ALL');
  };

  const handleSimulateFault = async () => {
    setActionBusy('simulate');
    setActionError('');
    setActionNotice('');
    try {
      const result = await liveMapService.simulateFault({ divisionId: divisionFilter });
      const next = await refreshNow();
      const divisionLabel =
        divisionNameById.get(result.divisionId) || result.divisionId || 'selected division';
      setActionNotice(
        `Simulated fault on ${result.meterAlias} (${divisionLabel}). A confirmed fault is ready for dispatch.`
      );
      if (next) {
        const created =
          (next.complaints || []).find(
            (c) => c.meterAlias === result.meterAlias && c.simulated
          ) || (next.complaints || []).find((c) => c.meterAlias === result.meterAlias && c.fault);
        if (created) {
          setSelectedComplaintId(created.id);
          setSelectedOutageId(null);
          setSelectedMarkerId(created.meterId || null);
          focusOn(created.lat, created.lng);
        }
      }
    } catch (err) {
      setActionError(err?.message || 'Could not simulate a fault.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleOutageAction = async (outageId, action) => {
    setActionBusy(`outage:${outageId}:${action}`);
    setActionError('');
    setActionNotice('');
    try {
      await liveMapService.confirmOutage(outageId, action);
      const next = await refreshNow();
      if (action === 'confirm') {
        const created = (next?.complaints || []).find((c) => c.outageId === outageId) || null;
        if (created) {
          setSelectedComplaintId(created.id);
          setSelectedOutageId(outageId);
          setSelectedMarkerId(null);
          focusOn(created.lat, created.lng);
        }
        setActionNotice(
          'Outage confirmed. The nearest available field worker is suggested below — dispatch remains manual.'
        );
      } else {
        setActionNotice('Possible outage dismissed. Those meters were restored to normal in demo data.');
      }
    } catch (err) {
      setActionError(err?.message || 'Could not update the possible outage.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleAssign = async (complaintId, workerIdToAssign) => {
    setActionBusy(`assign:${complaintId}`);
    setActionError('');
    setActionNotice('');
    try {
      const result = await liveMapService.assignWorker(complaintId, workerIdToAssign);
      const next = await refreshNow();
      const updated = (next?.complaints || []).find((c) => c.id === complaintId);
      setActionNotice(
        updated?.ticketId || result?.ticketId
          ? `Assigned ${workerIdToAssign}. Ticket ${updated?.ticketId || result.ticketId} is open — resolved only after worker and consumer both confirm.`
          : `Assigned ${workerIdToAssign}.`
      );
    } catch (err) {
      setActionError(err?.message || 'Could not assign the field worker.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleConfirmTask = async (ticketId, party) => {
    setActionBusy(`confirm:${ticketId}:${party}`);
    setActionError('');
    setActionNotice('');
    try {
      const ticket = await liveMapService.confirmTask(ticketId, party);
      await refreshNow();
      if (ticket?.status === 'solved') {
        setActionNotice('Resolved — both the field worker and the consumer confirmed.');
      } else if (party === 'worker') {
        setActionNotice('Work completion confirmed. Awaiting consumer confirmation.');
      } else {
        setActionNotice('Resolution confirmed. Awaiting field worker confirmation.');
      }
    } catch (err) {
      setActionError(err?.message || 'Could not record the confirmation.');
    } finally {
      setActionBusy(null);
    }
  };

  const privacyNote = isConsumer
    ? `Only outage status for ${areaName} is shown. Meter details and other areas are hidden.`
    : isFieldWorker
      ? 'Showing only tasks assigned to you. Meter aliases and approximate locations only.'
      : 'All 5 divisions. Meter aliases and approximate locations only — no consumer details.';

  const lastUpdatedLabel = lastUpdatedAt ? formatClock(lastUpdatedAt) : '—';
  const showMapEmpty = !loading && snapshot && !isConsumer && visibleMarkers.length === 0;
  const showConsumerEmpty = !loading && snapshot && isConsumer && visibleOutages.length === 0;
  const hasSelectionDetail =
    (selectedMeter && !selectedComplaint?.fault) || (selectedComplaint && !selectedComplaint.fault);

  return (
    <section className="pm-live-map" aria-label="Live map">
      <header className="pm-live-map__header surface">
        <div className="pm-live-map__title">
          <h1 className="section-title" style={{ margin: 0 }}>
            {title}
          </h1>
          <p className="section-subtitle" style={{ margin: 0 }}>
            {subtitle}
          </p>
          <div className="pm-live-map__meta">
            <span className={`pm-live-source-badge ${isSimulated ? 'is-simulated' : 'is-live'}`}>
              {isSimulated ? 'Simulated live' : 'Live data'}
            </span>
            <span className="pm-live-map__updated tabular">
              <Clock size={13} /> Last updated {lastUpdatedLabel}
            </span>
            <span className="pm-live-map__poll">
              Auto-refresh every {Math.round((snapshot?.pollIntervalMs || 10000) / 1000)}s
            </span>
          </div>
          <p className="pm-live-map__privacy">
            <ShieldAlert size={13} /> {privacyNote}
          </p>
        </div>
        <div className="pm-live-map__header-actions">
          {showDemoControls && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleSimulateFault}
              disabled={loading || actionBusy === 'simulate'}
              title="Demo mode only"
            >
              <Zap size={15} /> {actionBusy === 'simulate' ? 'Simulating…' : 'Simulate fault'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleManualRefresh}
            disabled={refreshing}
            aria-label="Refresh live map data"
          >
            <RefreshCw size={15} className={refreshing ? 'pm-live-spin' : ''} /> Refresh
          </button>
        </div>
      </header>

      {error && (
        <div className="pm-live-banner is-error" role="alert">
          <TriangleAlert size={16} />
          <span>
            {error} Last successful update: {lastUpdatedLabel}.
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setRetryTick((tick) => tick + 1)}
          >
            Retry
          </button>
        </div>
      )}
      {!error && snapshot?.fallbackReason && (
        <div className="pm-live-banner is-warn" role="status">
          <TriangleAlert size={16} />
          <span>{snapshot.fallbackReason}</span>
        </div>
      )}

      {!isConsumer && (
        <div className="pm-live-map__controls surface">
          <div className="pm-live-map__filters">
            <div className="pm-live-field">
              <label htmlFor={`${baseId}-division`}>Division</label>
              <select
                id={`${baseId}-division`}
                value={divisionFilter}
                onChange={(event) => setDivisionFilter(event.target.value)}
              >
                <option value="ALL">
                  {divisions.length > 1 ? `All ${divisions.length} divisions` : 'All divisions'}
                </option>
                {divisions.map((division) => (
                  <option key={division.id} value={division.id}>
                    {division.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="pm-live-field">
              <label htmlFor={`${baseId}-status`}>Status</label>
              <select
                id={`${baseId}-status`}
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="ALL">All statuses</option>
                {STATUS_ORDER.map((status) => (
                  <option key={status} value={status}>
                    {METER_STATUS_META[status].label}
                  </option>
                ))}
              </select>
            </div>
            {(divisionFilter !== 'ALL' || statusFilter !== 'ALL') && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
          <div className="pm-live-map__legend" aria-label="Status legend">
            {STATUS_ORDER.map((status) => (
              <span
                key={status}
                className={`pm-live-legend-item pm-live-status--${status}`}
                title={METER_STATUS_META[status].description}
              >
                <span className="pm-live-legend-dot" aria-hidden="true" />
                <span>{METER_STATUS_META[status].label}</span>
                {statusCounts[status] > 0 && (
                  <span className="pm-live-legend-count tabular">{statusCounts[status]}</span>
                )}
              </span>
            ))}
          </div>
          {isFieldWorker && (
            <p className="pm-live-map__scope-note">
              Scope: assigned tasks only. Outage circles appear only when linked to your tasks.
            </p>
          )}
        </div>
      )}

      <div className="pm-live-map__body">
        <div className="pm-live-map__stage surface">
          <div
            ref={mapContainerRef}
            className="pm-live-map__canvas"
            role="application"
            aria-label="Leaflet map centered on Odisha showing live meter status"
          />

          {loading && !snapshot && (
            <div className="pm-live-map__overlay" role="status">
              <span className="pm-live-spinner" aria-hidden="true" />
              <strong>Loading live map…</strong>
              <span>Connecting to meter feed</span>
            </div>
          )}

          {showMapEmpty && (
            <div className="pm-live-map__overlay is-soft" role="status">
              <MapPin size={20} />
              <strong>No data to show</strong>
              <span>
                {isFieldWorker
                  ? 'No tasks are currently assigned to you.'
                  : 'No meters match the selected division and status filters.'}
              </span>
              {(divisionFilter !== 'ALL' || statusFilter !== 'ALL') && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </div>
          )}

          {showConsumerEmpty && (
            <div className="pm-live-map__overlay is-soft" role="status">
              <CheckCircle2 size={20} />
              <strong>No active outages in your area</strong>
              <span>{areaName} is currently reporting normal supply status.</span>
            </div>
          )}
        </div>

        <aside className="pm-live-map__side surface" aria-label="Live map details and actions">
          {actionNotice && (
            <div className="pm-live-inline-banner is-success" role="status">
              {actionNotice}
            </div>
          )}
          {actionError && (
            <div className="pm-live-inline-banner is-error" role="alert">
              {actionError}
            </div>
          )}

          {isConsumer && (
            <>
              <div className="pm-live-area-header">
                <span className="pm-live-badge-pill">Your area</span>
                <strong>{areaName}</strong>
                <span className="pm-live-section__hint">
                  Only outage status for your area is shown.
                </span>
              </div>

              <section className="pm-live-section">
                <div className="pm-live-section__head">
                  <h3>
                    <Radio size={15} /> Outage status
                  </h3>
                  <span className="pm-live-count">{activeConsumerOutages.length}</span>
                </div>
                {activeConsumerOutages.length === 0 ? (
                  <div className="pm-live-empty-side is-success">
                    <CheckCircle2 size={18} />
                    <strong>No active outage in {areaName}</strong>
                    <span>Supply status in your area is normal.</span>
                  </div>
                ) : (
                  activeConsumerOutages.map((outage) => (
                    <article key={outage.id} className="pm-live-card">
                      <div className="pm-live-card__top">
                        <strong>{outage.divisionName || areaName}</strong>
                        <span
                          className={`pm-live-badge-pill ${
                            outage.status === 'confirmed' ? 'is-danger' : 'is-warn'
                          }`}
                        >
                          {outage.status === 'confirmed' ? 'Confirmed outage' : 'Possible outage'}
                        </span>
                      </div>
                      <div className="pm-live-card__meta">
                        {outage.status === 'confirmed'
                          ? 'Outage confirmed. Field crew response is in progress.'
                          : 'Several nearby meters stopped reporting. Staff are verifying.'}
                      </div>
                      <div className="pm-live-card__meta">
                        Approx. area: {Number(outage.approxLat).toFixed(2)}°N,{' '}
                        {Number(outage.approxLng).toFixed(2)}°E ·{' '}
                        {outage.meterCount || 0} meters affected
                      </div>
                      <div className="pm-live-card__meta">
                        Detected {formatDateTime(outage.detectedAt)}
                      </div>
                    </article>
                  ))
                )}
                {resolvedConsumerOutages.length > 0 && (
                  <div className="pm-live-card__meta">
                    Last resolved:{' '}
                    {formatDateTime(
                      resolvedConsumerOutages[resolvedConsumerOutages.length - 1].resolvedAt
                    )}
                  </div>
                )}
              </section>

              <section className="pm-live-section">
                <div className="pm-live-section__head">
                  <h3>
                    <ShieldCheck size={15} /> Your reports awaiting confirmation
                  </h3>
                  <span className="pm-live-count">{myConsumerTickets.length}</span>
                </div>
                {myConsumerTickets.length === 0 ? (
                  <div className="pm-live-empty-side">
                    No open reports linked to your account.
                  </div>
                ) : (
                  myConsumerTickets.map((ticket) => (
                    <article key={ticket.id} className="pm-live-card">
                      <div className="pm-live-card__top">
                        <strong>{ticket.id}</strong>
                        <span className="pm-live-card__meta">
                          {ticketStatusLabel(ticket.status)}
                        </span>
                      </div>
                      <div className="pm-live-card__meta">{ticket.subject}</div>
                      <DualBadges complaint={ticket} />
                      {!ticket.consumerConfirmed && ticket.workerConfirmed && (
                        <div className="pm-live-card__actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={actionBusy === `confirm:${ticket.id}:consumer`}
                            onClick={() => handleConfirmTask(ticket.id, 'consumer')}
                          >
                            <CheckCircle2 size={14} /> Confirm resolution
                          </button>
                        </div>
                      )}
                      {!ticket.consumerConfirmed && !ticket.workerConfirmed && (
                        <div className="pm-live-card__meta">
                          Resolution can be confirmed after the field worker completes the work.
                        </div>
                      )}
                      {ticket.consumerConfirmed && !ticket.workerConfirmed && (
                        <div className="pm-live-card__meta">
                          You confirmed — awaiting worker confirmation.
                        </div>
                      )}
                    </article>
                  ))
                )}
              </section>
            </>
          )}

          {isFieldWorker && (
            <section className="pm-live-section">
              <div className="pm-live-section__head">
                <h3>
                  <Wrench size={15} /> Assigned tasks
                </h3>
                <span className="pm-live-count">{visibleMarkers.length}</span>
              </div>
              <p className="pm-live-section__hint">
                Only tasks assigned to you are shown. Resolution requires both your confirmation
                and the consumer&apos;s confirmation.
              </p>
              {visibleMarkers.length === 0 ? (
                <div className="pm-live-empty-side">
                  <MapPin size={18} />
                  <strong>No assigned tasks</strong>
                  <span>
                    {divisionFilter !== 'ALL' || statusFilter !== 'ALL'
                      ? 'No assigned tasks match the selected filters.'
                      : 'New tasks assigned by dispatch will appear here automatically.'}
                  </span>
                  {(divisionFilter !== 'ALL' || statusFilter !== 'ALL') && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                visibleMarkers.map(({ complaint: task }) => (
                  <article
                    key={task.id}
                    className={`pm-live-card ${selectedComplaintId === task.id ? 'is-selected' : ''}`}
                    onClick={() => handleSelectTask(task)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        handleSelectTask(task);
                      }
                    }}
                  >
                    <div className="pm-live-card__top">
                      <strong>{task.meterAlias}</strong>
                      <StatusChip status={task.status} />
                    </div>
                    <div className="pm-live-card__meta">
                      {task.category} · {task.divisionName}
                    </div>
                    <div className="pm-live-card__meta mono">
                      <MapPin size={12} /> {formatApprox(task.lat, task.lng)}
                    </div>
                    {task.outageId && (
                      <div className="pm-live-card__meta">
                        Confirmed outage · {(task.meterAliases || []).length} meters affected
                      </div>
                    )}
                    <DualBadges complaint={task} />
                    {task.ticketId ? (
                      <div
                        className="pm-live-card__actions"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {!task.workerConfirmed ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={actionBusy === `confirm:${task.ticketId}:worker`}
                            onClick={() => handleConfirmTask(task.ticketId, 'worker')}
                          >
                            <ShieldCheck size={14} /> Confirm work done
                          </button>
                        ) : (
                          <span className="pm-live-card__meta">
                            {task.consumerConfirmed
                              ? 'Resolved — both sides confirmed.'
                              : 'You confirmed. Awaiting consumer confirmation.'}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="pm-live-card__meta">
                        {ticketStatusLabel(task.ticketStatus)}
                      </div>
                    )}
                  </article>
                ))
              )}
            </section>
          )}

          {canDispatch && (
            <>
              {suspectedOutages.length > 0 && (
                <section className="pm-live-section">
                  <div className="pm-live-section__head">
                    <h3>
                      <TriangleAlert size={15} /> Possible outages
                    </h3>
                    <span className="pm-live-count">{suspectedOutages.length}</span>
                  </div>
                  <p className="pm-live-section__hint">
                    Several nearby meters stopped reporting. Confirm or dismiss before dispatch.
                  </p>
                  {suspectedOutages.map((outage) => (
                    <article
                      key={outage.id}
                      className={`pm-live-card ${
                        selectedOutageId === outage.id ? 'is-selected' : ''
                      }`}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectOutage(outage)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          handleSelectOutage(outage);
                        }
                      }}
                    >
                      <div className="pm-live-card__top">
                        <strong>{outage.divisionName}</strong>
                        <span className="pm-live-badge-pill is-warn">Needs confirmation</span>
                      </div>
                      <div className="pm-live-card__meta">
                        {outage.meterCount || (outage.meterAliases || []).length} nearby meters not
                        reporting
                      </div>
                      <div className="pm-live-card__aliases">
                        {(outage.meterAliases || []).join(', ')}
                      </div>
                      <div className="pm-live-card__meta mono">
                        <MapPin size={12} /> {formatApprox(outage.approxLat, outage.approxLng)} ·{' '}
                        {formatClock(outage.detectedAt)}
                      </div>
                      <div
                        className="pm-live-card__actions"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={actionBusy === `outage:${outage.id}:confirm`}
                          onClick={() => handleOutageAction(outage.id, 'confirm')}
                        >
                          <CheckCircle2 size={14} /> Confirm outage
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={actionBusy === `outage:${outage.id}:dismiss`}
                          onClick={() => handleOutageAction(outage.id, 'dismiss')}
                        >
                          Dismiss
                        </button>
                      </div>
                    </article>
                  ))}
                </section>
              )}

              {confirmedFaults.length > 0 && (
                <section className="pm-live-section">
                  <div className="pm-live-section__head">
                    <h3>
                      <Zap size={15} /> Confirmed faults &amp; assignment
                    </h3>
                    <span className="pm-live-count">{confirmedFaults.length}</span>
                  </div>
                  {confirmedFaults.map((complaint) => {
                    const suggestions = suggestNearestWorker(snapshot?.fieldWorkers || [], {
                      lat: complaint.lat,
                      lng: complaint.lng,
                    });
                    const suggested = suggestions[0] || null;
                    const altWorkerId = assignChoice[complaint.id] || '';
                    const alternate =
                      suggestions.find((item) => item.worker.id === altWorkerId) || null;
                    const target = alternate || suggested;
                    const assignedWorker = (snapshot?.fieldWorkers || []).find(
                      (w) => w.id === complaint.assignedWorkerId
                    );
                    return (
                      <article
                        key={complaint.id}
                        className={`pm-live-card ${
                          selectedComplaintId === complaint.id ? 'is-selected' : ''
                        }`}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectFault(complaint)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            handleSelectFault(complaint);
                          }
                        }}
                      >
                        <div className="pm-live-card__top">
                          <strong>
                            {(complaint.meterAliases || []).length > 1
                              ? `${complaint.meterAliases.length} meters`
                              : complaint.meterAlias}
                          </strong>
                          <StatusChip status={complaint.status} />
                        </div>
                        <div className="pm-live-card__meta">
                          {complaint.category} · {complaint.divisionName}
                        </div>
                        <div className="pm-live-card__meta mono">
                          <MapPin size={12} /> {formatApprox(complaint.lat, complaint.lng)}
                        </div>
                        {(complaint.meterAliases || []).length > 1 && (
                          <div className="pm-live-card__aliases">
                            {(complaint.meterAliases || []).join(', ')}
                          </div>
                        )}

                        {!complaint.assignedWorkerId ? (
                          <div
                            className="pm-live-suggestion"
                            onClick={(event) => event.stopPropagation()}
                          >
                            {suggested ? (
                              <>
                                <span className="pm-live-suggestion__label">
                                  Nearest available field worker (straight-line)
                                </span>
                                <div className="pm-live-suggestion__worker">
                                  <div>
                                    <strong>{suggested.worker.alias}</strong>
                                    <span>{suggested.worker.displayName}</span>
                                  </div>
                                  <span className="mono tabular">
                                    {suggested.distanceKm.toFixed(1)} km
                                  </span>
                                </div>
                                {suggestions.length > 1 && (
                                  <label className="pm-live-suggestion__pick">
                                    <span>Assign to</span>
                                    <select
                                      aria-label={`Choose field worker for ${complaint.meterAlias}`}
                                      value={altWorkerId}
                                      onChange={(event) =>
                                        setAssignChoice((prev) => ({
                                          ...prev,
                                          [complaint.id]: event.target.value,
                                        }))
                                      }
                                    >
                                      <option value="">
                                        {suggested.worker.alias} — nearest (
                                        {suggested.distanceKm.toFixed(1)} km)
                                      </option>
                                      {suggestions.slice(1).map((item) => (
                                        <option key={item.worker.id} value={item.worker.id}>
                                          {item.worker.alias} — {item.worker.displayName} (
                                          {item.distanceKm.toFixed(1)} km)
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={actionBusy === `assign:${complaint.id}`}
                                  onClick={() =>
                                    handleAssign(complaint.id, target.worker.id)
                                  }
                                >
                                  <ShieldCheck size={14} /> Assign {target.worker.alias}
                                </button>
                              </>
                            ) : (
                              <span className="pm-live-card__meta">
                                No available field worker right now.
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="pm-live-assigned">
                            <div className="pm-live-card__meta">
                              Assigned to <strong>{assignedWorker?.alias || complaint.assignedWorkerId}</strong>
                              {complaint.ticketId ? ` · Ticket ${complaint.ticketId}` : ''}
                            </div>
                            <DualBadges complaint={complaint} />
                            <div className="pm-live-card__meta">
                              {ticketStatusLabel(complaint.ticketStatus)}
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </section>
              )}

              {hasSelectionDetail && (
                <section className="pm-live-section">
                  <div className="pm-live-section__head">
                    <h3>
                      <MapPin size={15} /> Selected location
                    </h3>
                    {selectedMeter?.status && <StatusChip status={selectedMeter.status} />}
                    {!selectedMeter?.status && selectedComplaint?.status && (
                      <StatusChip status={selectedComplaint.status} />
                    )}
                  </div>
                  <div className="pm-live-detail">
                    <dl>
                      <div>
                        <dt>Meter alias</dt>
                        <dd className="mono">
                          {selectedMeter?.alias || selectedComplaint?.meterAlias || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt>Division</dt>
                        <dd>
                          {selectedMeter?.divisionName ||
                            selectedComplaint?.divisionName ||
                            divisionNameById.get(
                              selectedMeter?.divisionId || selectedComplaint?.divisionId
                            ) ||
                            '—'}
                        </dd>
                      </div>
                      <div>
                        <dt>Approximate location</dt>
                        <dd className="mono">
                          {formatApprox(
                            selectedMeter?.lat ?? selectedComplaint?.lat,
                            selectedMeter?.lng ?? selectedComplaint?.lng
                          )}
                        </dd>
                      </div>
                      {selectedMeter?.transformerAlias && (
                        <div>
                          <dt>Transformer alias</dt>
                          <dd className="mono">{selectedMeter.transformerAlias}</dd>
                        </div>
                      )}
                      {selectedMeter && (
                        <div>
                          <dt>Reporting</dt>
                          <dd>
                            {selectedMeter.reporting ? 'Reporting' : 'Not reporting'} · last{' '}
                            {formatClock(selectedMeter.lastReportedAt)}
                          </dd>
                        </div>
                      )}
                      {selectedComplaint && (
                        <div>
                          <dt>Complaint / case</dt>
                          <dd>
                            {selectedComplaint.category}
                            {selectedComplaint.ticketId
                              ? ` · Ticket ${selectedComplaint.ticketId}`
                              : ''}
                          </dd>
                        </div>
                      )}
                      {selectedComplaint && (
                        <div>
                          <dt>Confirmation</dt>
                          <dd>
                            <DualBadges complaint={selectedComplaint} />
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                </section>
              )}

              {!suspectedOutages.length &&
                !confirmedFaults.length &&
                !hasSelectionDetail && (
                  <div className="pm-live-empty-side">
                    <MapPin size={18} />
                    <strong>No active alerts</strong>
                    <span>
                      Select a marker to view the meter alias, approximate location and status.
                    </span>
                  </div>
                )}
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
