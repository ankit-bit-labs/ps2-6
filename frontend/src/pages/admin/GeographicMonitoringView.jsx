import { useState, useMemo, useEffect, useRef } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useApiLoadingStatus,
  APILoadingStatus,
} from '@vis.gl/react-google-maps';
import { IconSearch, IconClose, IconInfo, IconDownload } from '../../components/admin/Icons.jsx';
import { SourceBadge } from '../../components/admin/SourceBadge.jsx';
import { getStatusBucket, evaluateDeadlineInfo } from '../../utils/authority/calculations.js';
import { exportComplaintsToCSV } from '../../utils/authority/excelExport.js';

const ODISHA_DEFAULT_CENTER = { lat: 20.18, lng: 85.79 };
const ODISHA_DEFAULT_ZOOM = 9;
const DIVISION_FOCUS_ZOOM = 13;

function isValidCoord(coords) {
  return (
    coords &&
    typeof coords.lat === 'number' &&
    Number.isFinite(coords.lat) &&
    coords.lat >= -90 &&
    coords.lat <= 90 &&
    typeof coords.lng === 'number' &&
    Number.isFinite(coords.lng) &&
    coords.lng >= -180 &&
    coords.lng <= 180
  );
}

function MapCameraController({ targetLat, targetLng, targetZoom, resetTick }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (
      typeof targetLat === 'number' &&
      Number.isFinite(targetLat) &&
      typeof targetLng === 'number' &&
      Number.isFinite(targetLng)
    ) {
      map.panTo({ lat: targetLat, lng: targetLng });
      map.setZoom(targetZoom);
    }
  }, [map, targetLat, targetLng, targetZoom, resetTick]);

  return null;
}

function MapStatusObserver({ onAuthFailure }) {
  const status = useApiLoadingStatus();
  const cbRef = useRef(onAuthFailure);
  cbRef.current = onAuthFailure;

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE) {
      cbRef.current?.();
    }
  }, [status]);

  return null;
}

export function GeographicMonitoringView({
  divisions,
  transformers,
  complaints,
  slaConfig,
  permissions,
  currentUser,
  mapsQuotaExceeded = false,
  onSelectComplaint,
  onRecordExport,
}) {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [mapsAuthFailed, setMapsAuthFailed] = useState(false);
  const canUseGoogleMap = Boolean(mapsApiKey) && !mapsQuotaExceeded && !mapsAuthFailed;

  const [mapMode, setMapMode] = useState(() => (canUseGoogleMap ? 'google' : 'schematic'));
  const [divisionFilter, setDivisionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showDensity, setShowDensity] = useState(true);
  const [showTransformers, setShowTransformers] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [resetTick, setResetTick] = useState(0);
  const [selectedMarker, setSelectedMarker] = useState(null);
  const [selectedTransformer, setSelectedTransformer] = useState(null);

  useEffect(() => {
    if (!canUseGoogleMap && mapMode === 'google') {
      setMapMode('schematic');
    }
  }, [canUseGoogleMap, mapMode]);

  const activeMode = canUseGoogleMap ? mapMode : 'schematic';

  const visibleComplaints = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((cmp) => {
      if (divisionFilter !== 'ALL' && cmp.divisionId !== divisionFilter) return false;
      const bucket = getStatusBucket(cmp, slaConfig);
      if (statusFilter !== 'ALL' && bucket !== statusFilter) return false;
      if (!q) return true;
      return (
        cmp.id.toLowerCase().includes(q) ||
        cmp.consumerAlias.toLowerCase().includes(q) ||
        cmp.divisionName.toLowerCase().includes(q) ||
        cmp.uiCategory.toLowerCase().includes(q) ||
        cmp.transformerId.toLowerCase().includes(q)
      );
    });
  }, [complaints, divisionFilter, statusFilter, search, slaConfig]);

  const visibleTransformers = useMemo(() => {
    return (transformers || []).filter((t) => {
      if (!isValidCoord(t.demoCoords)) return false;
      if (divisionFilter !== 'ALL' && t.divisionId !== divisionFilter) return false;
      return true;
    });
  }, [transformers, divisionFilter]);

  const densityByDiv = useMemo(() => {
    const lookup = {};
    divisions.forEach((d) => {
      const items = visibleComplaints.filter((c) => c.divisionId === d.id);
      const urgent = items.filter((c) => getStatusBucket(c, slaConfig) === 'red').length;
      lookup[d.id] = { count: items.length, urgent };
    });
    return lookup;
  }, [divisions, visibleComplaints, slaConfig]);

  const activeCounts = useMemo(() => {
    let green = 0;
    let yellow = 0;
    let red = 0;
    visibleComplaints.forEach((c) => {
      const b = getStatusBucket(c, slaConfig);
      if (b === 'green') green += 1;
      else if (b === 'red') red += 1;
      else yellow += 1;
    });
    return { green, yellow, red };
  }, [visibleComplaints, slaConfig]);

  const focusDivision = useMemo(() => {
    if (divisionFilter === 'ALL') return null;
    return divisions.find((d) => d.id === divisionFilter) || null;
  }, [divisions, divisionFilter]);

  const cameraTarget = useMemo(() => {
    if (focusDivision && isValidCoord(focusDivision.demoCoords)) {
      return {
        lat: focusDivision.demoCoords.lat,
        lng: focusDivision.demoCoords.lng,
        zoom: DIVISION_FOCUS_ZOOM,
      };
    }
    return {
      lat: ODISHA_DEFAULT_CENTER.lat,
      lng: ODISHA_DEFAULT_CENTER.lng,
      zoom: ODISHA_DEFAULT_ZOOM,
    };
  }, [focusDivision]);

  const markerColor = (bucket) =>
    bucket === 'green' ? 'var(--pm-success)' : bucket === 'red' ? 'var(--pm-danger)' : 'var(--pm-warning)';

  const pinBorderColor = (bucket) =>
    bucket === 'green' ? 'var(--pm-surface-hover)' : bucket === 'red' ? 'var(--pm-accent-2-ink)' : 'var(--pm-warning)';

  const handleResetView = () => {
    setZoom(1);
    setDivisionFilter('ALL');
    setSelectedMarker(null);
    setSelectedTransformer(null);
    setResetTick((n) => n + 1);
  };

  const handleSelectDivisionFilter = (nextDivId) => {
    setDivisionFilter(nextDivId);
    setSelectedMarker(null);
    setSelectedTransformer(null);
    setResetTick((n) => n + 1);
  };

  const handleExportCsv = () => {
    const res = exportComplaintsToCSV({
      complaints: visibleComplaints,
      slaConfig,
      filePrefix: 'power_monitor_map_incidents_aliases',
    });
    onRecordExport({
      id: `EXP-${Math.floor(100 + Math.random() * 900)}`,
      timestamp: res.timestamp,
      fileName: res.fileName,
      filterLabel: 'Map Incidents CSV (Aliases Only)',
      rowCount: res.rowCount,
      exportedBy: currentUser?.fullName || 'Authority User (Demo)',
    });
  };

  return (
    <div className="animate-view">
      <div className="page-header">
        <div>
          <h1>Geographic Monitoring (Odisha Demo Coordinates)</h1>
          <p>
            5 Odisha pilot divisions with illustrative demo coordinates, Safety-lane alerts, and outage cluster pins.
          </p>
        </div>
        <div className="header-actions">
          <div className="segmented" role="group" aria-label="Map renderer mode">
            <button
              type="button"
              className={activeMode === 'google' ? 'active' : ''}
              disabled={!canUseGoogleMap}
              title={
                canUseGoogleMap
                  ? 'Show interactive Google Map'
                  : mapsQuotaExceeded || mapsAuthFailed
                  ? 'Google Maps unavailable (quota or key issue) — using schematic fallback'
                  : 'Add VITE_GOOGLE_MAPS_API_KEY to enable Google Maps'
              }
              onClick={() => {
                if (canUseGoogleMap) setMapMode('google');
              }}
            >
              Google Map
            </button>
            <button
              type="button"
              className={activeMode === 'schematic' ? 'active' : ''}
              onClick={() => setMapMode('schematic')}
            >
              Schematic Map
            </button>
          </div>

          {activeMode === 'google' ? (
            <button
              type="button"
              className={`btn btn-sm ${showTransformers ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setShowTransformers((v) => !v);
                setSelectedTransformer(null);
              }}
            >
              {showTransformers ? 'Hide Transformers' : 'Show Transformers'}
            </button>
          ) : (
            <button
              type="button"
              className={`btn btn-sm ${showDensity ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setShowDensity((v) => !v)}
            >
              {showDensity ? 'Hide Density Layer' : 'Show Density Layer'}
            </button>
          )}

          {permissions?.exportReports && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
              <IconDownload size={14} />
              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Explicit Odisha Demo Notice */}
      <div className="demo-notice" style={{ marginBottom: 14 }}>
        <div className="demo-notice-text">
          <IconInfo size={16} />
          <span>
            <strong className="demo-notice-tag">ODISHA DEMO COORDINATES</strong> — Division boundaries and lat/lng positions are
            illustrative demo coordinates for Bhubaneswar, Cuttack, Khordha, and Puri (not real consumer addresses).
            {!canUseGoogleMap && (
              <> Showing Schematic SVG fallback because Google Maps is unavailable or quota-limited.</>
            )}
          </span>
        </div>
        <SourceBadge source="mock" compact />
      </div>

      {/* Filters Toolbar */}
      <section className="glass-card" style={{ marginBottom: 16, padding: 14 }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="toolbar-group">
            <div className="toolbar-search">
              <IconSearch size={15} />
              <input
                type="text"
                className="input"
                placeholder="Search complaint ID, Meter alias, transformer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="select"
              value={divisionFilter}
              onChange={(e) => handleSelectDivisionFilter(e.target.value)}
              aria-label="Filter map by division"
            >
              <option value="ALL">All Divisions</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>

            <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetView}>
              Reset View
            </button>
          </div>

          <div className="segmented">
            <button type="button" className={statusFilter === 'ALL' ? 'active' : ''} onClick={() => setStatusFilter('ALL')}>
              All ({visibleComplaints.length})
            </button>
            <button type="button" className={statusFilter === 'green' ? 'active' : ''} onClick={() => setStatusFilter('green')}>
              Resolved ({activeCounts.green})
            </button>
            <button type="button" className={statusFilter === 'yellow' ? 'active' : ''} onClick={() => setStatusFilter('yellow')}>
              Pending ({activeCounts.yellow})
            </button>
            <button type="button" className={statusFilter === 'red' ? 'active' : ''} onClick={() => setStatusFilter('red')}>
              Urgent ({activeCounts.red})
            </button>
          </div>
        </div>
      </section>

      <section className="grid-map">
        <div className="glass-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {activeMode === 'google' ? (
            <div className="map-stage map-stage-google">
              <APIProvider apiKey={mapsApiKey} language="en" region="IN">
                <MapStatusObserver
                  onAuthFailure={() => {
                    setMapsAuthFailed(true);
                    setMapMode('schematic');
                  }}
                />
                <GoogleMap
                  defaultCenter={ODISHA_DEFAULT_CENTER}
                  defaultZoom={ODISHA_DEFAULT_ZOOM}
                  mapId="DEMO_MAP_ID"
                  colorScheme="DARK"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  gestureHandling="greedy"
                  streetViewControl={false}
                  mapTypeControl={true}
                  fullscreenControl={true}
                  style={{ width: '100%', height: '100%' }}
                >
                  <MapCameraController
                    targetLat={cameraTarget.lat}
                    targetLng={cameraTarget.lng}
                    targetZoom={cameraTarget.zoom}
                    resetTick={resetTick}
                  />

                  {showTransformers &&
                    visibleTransformers.map((trf) => {
                      const isOver = trf.loadPctSample >= 85;
                      const isSelected = selectedTransformer?.id === trf.id;
                      return (
                        <AdvancedMarker
                          key={trf.id}
                          position={trf.demoCoords}
                          title={`${trf.id} · ${trf.name} (${trf.loadPctSample}% sample load)`}
                          zIndex={isSelected ? 40 : 10}
                          onClick={() => {
                            setSelectedMarker(null);
                            setSelectedTransformer(trf);
                          }}
                        >
                          <Pin
                            background={isOver ? 'var(--pm-warning)' : 'var(--pm-info)'}
                            borderColor={isOver ? 'var(--pm-accent-2-ink)' : 'var(--pm-faint)'}
                            glyphColor="var(--pm-bg)"
                            glyphText="T"
                            scale={isSelected ? 1.15 : 0.85}
                          />
                        </AdvancedMarker>
                      );
                    })}

                  {visibleComplaints.map((cmp) => {
                    if (!isValidCoord(cmp.demoCoords)) return null;
                    const bucket = getStatusBucket(cmp, slaConfig);
                    const isSelected = selectedMarker?.id === cmp.id;
                    const isSafety = Boolean(cmp.prediction?.safetyLane);
                    return (
                      <AdvancedMarker
                        key={cmp.id}
                        position={cmp.demoCoords}
                        title={`${cmp.id} · ${cmp.consumerAlias} (${cmp.status})`}
                        zIndex={isSelected ? 60 : isSafety ? 35 : 20}
                        onClick={() => {
                          setSelectedTransformer(null);
                          setSelectedMarker(cmp);
                        }}
                      >
                        <Pin
                          background={markerColor(bucket)}
                          borderColor={pinBorderColor(bucket)}
                          glyphColor="var(--pm-bg)"
                          glyphText={isSafety ? '!' : undefined}
                          scale={isSelected ? 1.25 : isSafety ? 1.08 : 0.95}
                        />
                      </AdvancedMarker>
                    );
                  })}

                  {selectedMarker && isValidCoord(selectedMarker.demoCoords) && (
                    <InfoWindow
                      position={selectedMarker.demoCoords}
                      pixelOffset={[0, -34]}
                      onCloseClick={() => setSelectedMarker(null)}
                    >
                      <div className="gmp-infowindow">
                        <div className="gmp-infowindow-meta">
                          {selectedMarker.id} · {selectedMarker.transformerId}
                        </div>
                        <div className="gmp-infowindow-title">{selectedMarker.consumerAlias}</div>
                        <div className="gmp-infowindow-sub">
                          {selectedMarker.divisionName} ·{' '}
                          {selectedMarker.prediction?.predictedType || selectedMarker.uiCategory}
                        </div>
                        <div className="gmp-infowindow-coords">
                          Demo coords: {selectedMarker.demoCoords.lat}, {selectedMarker.demoCoords.lng}
                        </div>
                        <div style={{ display: 'flex', gap: 5, marginTop: 6, flexWrap: 'wrap' }}>
                          {selectedMarker.prediction?.safetyLane && (
                            <span
                              style={{
                                fontSize: 10,
                                color: 'var(--pm-accent-2-ink)',
                                background: 'var(--pm-text)',
                                border: '1px solid var(--pm-danger)',
                                borderRadius: 4,
                                padding: '1px 6px',
                                fontWeight: 700,
                              }}
                            >
                              Safety-lane
                            </span>
                          )}
                          {selectedMarker.prediction?.clusterCount >= 3 && (
                            <span
                              style={{
                                fontSize: 10,
                                color: 'var(--pm-accent-2-ink)',
                                background: 'var(--pm-on-solid)',
                                border: '1px solid var(--pm-warning)',
                                borderRadius: 4,
                                padding: '1px 6px',
                                fontWeight: 600,
                              }}
                            >
                              Possible outage cluster ({selectedMarker.prediction.clusterCount})
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginTop: 7,
                            fontSize: 11.5,
                            gap: 8,
                          }}
                        >
                          <strong style={{ color: pinBorderColor(getStatusBucket(selectedMarker, slaConfig)) }}>
                            {selectedMarker.status}
                          </strong>
                          <span style={{ color: 'var(--pm-faint)' }}>
                            {evaluateDeadlineInfo(selectedMarker, slaConfig).mayExceedTarget
                              ? 'may exceed target time'
                              : evaluateDeadlineInfo(selectedMarker, slaConfig).label}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="gmp-infowindow-btn"
                          onClick={() => onSelectComplaint(selectedMarker)}
                        >
                          Open Triage Details
                        </button>
                      </div>
                    </InfoWindow>
                  )}

                  {selectedTransformer && isValidCoord(selectedTransformer.demoCoords) && (
                    <InfoWindow
                      position={selectedTransformer.demoCoords}
                      pixelOffset={[0, -32]}
                      onCloseClick={() => setSelectedTransformer(null)}
                    >
                      <div className="gmp-infowindow">
                        <div className="gmp-infowindow-meta">{selectedTransformer.id} · TRANSFORMER</div>
                        <div className="gmp-infowindow-title">{selectedTransformer.name}</div>
                        <div className="gmp-infowindow-sub">
                          Rated: {selectedTransformer.ratedKVA} kVA · Load:{' '}
                          <strong
                            style={{
                              color: selectedTransformer.loadPctSample >= 85 ? 'var(--pm-warning)' : 'var(--pm-surface-hover)',
                            }}
                          >
                            {selectedTransformer.loadPctSample}%
                          </strong>
                          {selectedTransformer.loadPctSample >= 85 ? ' (≥85% threshold)' : ''}
                        </div>
                        <div className="gmp-infowindow-coords">
                          Demo coords: {selectedTransformer.demoCoords.lat}, {selectedTransformer.demoCoords.lng}
                        </div>
                        <div style={{ fontSize: 10.5, color: 'var(--pm-faint)', marginTop: 4 }}>
                          Sample data, not from the dataset.
                        </div>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              </APIProvider>
            </div>
          ) : (
            <div className="map-stage">
              <div className="map-overlay-controls">
                <button
                  type="button"
                  className="map-ctrl-btn"
                  onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                  aria-label="Zoom in"
                >
                  +
                </button>
                <button
                  type="button"
                  className="map-ctrl-btn"
                  onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                  aria-label="Zoom out"
                >
                  −
                </button>
                <button
                  type="button"
                  className="map-ctrl-btn"
                  style={{ fontSize: 11 }}
                  onClick={handleResetView}
                  aria-label="Reset map view"
                >
                  1:1
                </button>
              </div>

              <svg
                viewBox="0 0 900 520"
                className="map-svg"
                role="img"
                aria-label="Interactive Odisha demo service area schematic map"
              >
                <defs>
                  <pattern id="gridLines" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="color-mix(in srgb, var(--pm-info) 8%, transparent)" strokeWidth="1" />
                  </pattern>
                  <radialGradient id="densityHot" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="var(--pm-danger)" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="var(--pm-danger)" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="densityWarm" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="var(--pm-info)" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="var(--pm-info)" stopOpacity="0" />
                  </radialGradient>
                </defs>

                <rect width="900" height="520" fill="url(#gridLines)" />

                <g
                  transform={`translate(${450 * (1 - zoom)}, ${260 * (1 - zoom)}) scale(${zoom})`}
                  style={{ transition: 'transform 200ms ease' }}
                >
                  <path
                    d="M245,145 L492,148 L718,215 M245,145 L255,340 L484,345 L718,215 M492,148 L484,345"
                    stroke="color-mix(in srgb, var(--pm-info) 22%, transparent)"
                    strokeWidth="2"
                    strokeDasharray="6 6"
                    fill="none"
                  />

                  {divisions.map((div) => {
                    const isSelected = divisionFilter === div.id;
                    const isDimmed = divisionFilter !== 'ALL' && !isSelected;
                    const dStat = densityByDiv[div.id] || { count: 0, urgent: 0 };
                    return (
                      <g
                        key={div.id}
                        style={{ cursor: 'pointer', opacity: isDimmed ? 0.32 : 1, transition: 'opacity 180ms ease' }}
                        onClick={() => handleSelectDivisionFilter(isSelected ? 'ALL' : div.id)}
                      >
                        <polygon
                          points={div.mapPolygon}
                          fill={isSelected ? 'color-mix(in srgb, var(--pm-info) 18%, transparent)' : 'color-mix(in srgb, var(--pm-surface-hover) 58%, transparent)'}
                          stroke={isSelected ? 'var(--pm-info)' : 'color-mix(in srgb, var(--pm-info) 42%, transparent)'}
                          strokeWidth={isSelected ? 2.5 : 1.5}
                        />

                        {showDensity && dStat.count > 0 && (
                          <circle
                            cx={div.labelPos.x}
                            cy={div.labelPos.y}
                            r={38 + dStat.count * 7}
                            fill={dStat.urgent >= 2 ? 'url(#densityHot)' : 'url(#densityWarm)'}
                            style={{ pointerEvents: 'none' }}
                          />
                        )}

                        <text
                          x={div.labelPos.x}
                          y={div.labelPos.y - 6}
                          textAnchor="middle"
                          fill="var(--pm-text)"
                          fontSize="12"
                          fontWeight="700"
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          style={{ pointerEvents: 'none' }}
                        >
                          {div.code} · {div.name.replace(' (Demo)', '')}
                        </text>
                        <text
                          x={div.labelPos.x}
                          y={div.labelPos.y + 10}
                          textAnchor="middle"
                          fill="var(--pm-muted)"
                          fontSize="9.5"
                          fontFamily="IBM Plex Mono, monospace"
                          style={{ pointerEvents: 'none' }}
                        >
                          {div.demoCoords.lat}°N, {div.demoCoords.lng}°E (Demo)
                        </text>
                        <text
                          x={div.labelPos.x}
                          y={div.labelPos.y + 24}
                          textAnchor="middle"
                          fill="var(--pm-sidebar-text)"
                          fontSize="9.5"
                          fontFamily="IBM Plex Mono, monospace"
                          style={{ pointerEvents: 'none' }}
                        >
                          {dStat.count} cases ({dStat.urgent} urgent)
                        </text>
                      </g>
                    );
                  })}

                  {visibleComplaints.map((cmp) => {
                    const bucket = getStatusBucket(cmp, slaConfig);
                    const color = markerColor(bucket);
                    const isActive = selectedMarker?.id === cmp.id;
                    return (
                      <g
                        key={cmp.id}
                        style={{ cursor: 'pointer' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMarker(cmp);
                        }}
                      >
                        {isActive && (
                          <circle cx={cmp.mapCoords.x} cy={cmp.mapCoords.y} r="15" fill={color} opacity="0.28" />
                        )}
                        <circle
                          cx={cmp.mapCoords.x}
                          cy={cmp.mapCoords.y}
                          r={isActive ? 9 : 6.8}
                          fill={color}
                          stroke="var(--pm-bg)"
                          strokeWidth="2"
                        />
                      </g>
                    );
                  })}
                </g>
              </svg>

              {selectedMarker && (
                <div className="map-popup">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <div className="mono" style={{ fontSize: 11.5, color: 'var(--accent-blue)', fontWeight: 600 }}>
                        {selectedMarker.id} · {selectedMarker.transformerId}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 14, marginTop: 2 }}>
                        {selectedMarker.consumerAlias}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: 2, minHeight: 24, border: 'none' }}
                      onClick={() => setSelectedMarker(null)}
                      aria-label="Close popup"
                    >
                      <IconClose size={14} />
                    </button>
                  </div>

                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                    {selectedMarker.divisionName} · {selectedMarker.prediction?.predictedType || selectedMarker.uiCategory}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }} className="mono">
                    Demo coords: {selectedMarker.demoCoords?.lat}, {selectedMarker.demoCoords?.lng}
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                    {selectedMarker.prediction?.safetyLane && (
                      <span style={{ fontSize: 10, color: 'var(--pm-text)', background: 'color-mix(in srgb, var(--pm-danger) 20%, transparent)', border: '1px solid var(--pm-danger)', borderRadius: 4, padding: '1px 6px', fontWeight: 700 }}>
                        Safety-lane
                      </span>
                    )}
                    {selectedMarker.prediction?.clusterCount >= 3 && (
                      <span style={{ fontSize: 10, color: 'var(--pm-accent-2)', background: 'color-mix(in srgb, var(--pm-warning) 16%, transparent)', border: '1px solid var(--status-yellow-border)', borderRadius: 4, padding: '1px 6px' }}>
                        Possible outage cluster ({selectedMarker.prediction.clusterCount})
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <span className={`status-text ${getStatusBucket(selectedMarker, slaConfig)}`}>
                      <span className={`status-square ${getStatusBucket(selectedMarker, slaConfig)}`} />
                      {selectedMarker.status}
                    </span>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {evaluateDeadlineInfo(selectedMarker, slaConfig).mayExceedTarget
                        ? 'may exceed target time'
                        : evaluateDeadlineInfo(selectedMarker, slaConfig).label}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%', marginTop: 10 }}
                    onClick={() => onSelectComplaint(selectedMarker)}
                  >
                    Open Triage Details
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Map Legend kept outside the map canvas so Google Maps branding stays unobstructed */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: '2px 4px', fontSize: 12, color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <div className="map-legend-item">
                <span className="status-square green" />
                <span>Resolved</span>
              </div>
              <div className="map-legend-item">
                <span className="status-square yellow" />
                <span>Pending / Review</span>
              </div>
              <div className="map-legend-item">
                <span className="status-square red" />
                <span>Urgent / Safety-lane (!)</span>
              </div>
              {activeMode === 'google' && showTransformers && (
                <>
                  <div className="map-legend-item">
                    <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: 'var(--pm-info)' }} />
                    <span>Transformer &lt;85% (T)</span>
                  </div>
                  <div className="map-legend-item">
                    <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: 'var(--pm-warning)' }} />
                    <span>Transformer ≥85% (T)</span>
                  </div>
                </>
              )}
            </div>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {activeMode === 'google' ? 'Live Google Map · Odisha (Demo)' : 'Schematic Zone View · Odisha (Demo)'}
            </span>
          </div>
        </div>

        {/* Right Side Division Density & Sample Transformers */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <h2 className="card-title">Zone Complaint Density</h2>
              <p className="card-subtitle">Click a division card to focus the map</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {divisions.map((div) => {
                const st = densityByDiv[div.id] || { count: 0, urgent: 0 };
                const pct = visibleComplaints.length
                  ? Math.round((st.count / visibleComplaints.length) * 100)
                  : 0;
                return (
                  <button
                    key={div.id}
                    type="button"
                    className={`division-card ${divisionFilter === div.id ? 'selected' : ''}`}
                    style={{ padding: 11, textAlign: 'left', gap: 7 }}
                    onClick={() => handleSelectDivisionFilter(divisionFilter === div.id ? 'ALL' : div.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12.5 }}>{div.name}</strong>
                      <span className="mono" style={{ fontSize: 12, color: st.urgent ? 'var(--pm-danger)' : 'var(--accent-blue)' }}>
                        {st.count} pins
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${st.urgent >= 2 ? 'red' : st.urgent === 1 ? 'yellow' : 'blue'}`}
                        style={{ width: `${Math.max(pct, st.count ? 8 : 0)}%` }}
                      />
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {div.demoCoords.lat}°N, {div.demoCoords.lng}°E (Demo) · {st.urgent} urgent
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="glass-card">
            <div className="card-header" style={{ marginBottom: 8 }}>
              <div>
                <h3 className="card-title" style={{ fontSize: 14.5 }}>Transformer Load (85% Threshold)</h3>
                <p className="card-subtitle">Sample data, not from the dataset</p>
              </div>
              <SourceBadge source="mock" compact />
            </div>
            <div className="alert-list" style={{ maxHeight: 200, overflowY: 'auto' }}>
              {(transformers || []).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`alert-row ${t.loadPctSample >= 85 ? 'overdue' : ''}`}
                  style={{ padding: '8px 10px', width: '100%', textAlign: 'left', background: 'transparent', cursor: 'pointer' }}
                  onClick={() => {
                    setSelectedMarker(null);
                    setSelectedTransformer(t);
                    if (divisionFilter !== 'ALL' && divisionFilter !== t.divisionId) {
                      setDivisionFilter(t.divisionId);
                    }
                  }}
                >
                  <div className="alert-row-main">
                    <div className="alert-row-title" style={{ fontSize: 12 }}>{t.id} · {t.name}</div>
                    <div className="alert-row-sub mono" style={{ fontSize: 10.5 }}>{t.demoCoords.lat}, {t.demoCoords.lng} (Demo)</div>
                  </div>
                  <span className={`mono status-text ${t.loadPctSample >= 85 ? 'red' : 'green'}`}>{t.loadPctSample}%</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
