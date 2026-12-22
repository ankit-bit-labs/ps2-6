import { useState, useEffect, useCallback } from 'react';
import {
  Crosshair,
  ExternalLink,
  Info,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import ComplaintMap from '../../components/ps6/FieldWorkerComplaintMap.jsx';
import { PriorityText, StatusText } from '../../components/ps6/FieldWorkerWorkCard.jsx';
import { apiAdapter } from '../../services/fieldWorkerApiAdapter.js';
import { buildDirectionsUrl } from '../../services/fieldWorkerMapService.js';
import { calculateDistanceKm, formatDateTime } from '../../utils/fieldWorkerWorkUtils.js';

export default function LocationPage({
  workOrders,
  selectedWorkId,
  onSelectWork,
  onOpenDetails,
  onOpenConfirm,
  onNotify,
}) {
  const [workerLocation, setWorkerLocation] = useState(null);
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState('');

  const [mapConfig, setMapConfig] = useState(null);
  const [mapLocations, setMapLocations] = useState(workOrders);
  const [apiLoading, setApiLoading] = useState(true);

  const loadMapFromApi = useCallback(async () => {
    setApiLoading(true);
    const [cfg, locs] = await Promise.all([
      apiAdapter.fetchMapConfig(),
      apiAdapter.fetchMapLocations(workOrders),
    ]);
    setMapConfig(cfg);
    setMapLocations(locs.locations);
    setApiLoading(false);
  }, [workOrders]);

  useEffect(() => {
    loadMapFromApi();
  }, [loadMapFromApi]);

  useEffect(() => {
    if (!selectedWorkId && mapLocations.length > 0) {
      onSelectWork(mapLocations[0].id);
    }
  }, [selectedWorkId, mapLocations, onSelectWork]);

  const selected =
    mapLocations.find((w) => w.id === selectedWorkId) || mapLocations[0] || null;

  const requestLocation = () => {
    if (!navigator.geolocation) {
      const msg = 'Geolocation is not supported by this browser.';
      setLocError(msg);
      onNotify(msg, 'error');
      return;
    }
    setLocLoading(true);
    setLocError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setWorkerLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 0),
        });
        setLocLoading(false);
        onNotify('Your current location permission was granted and displayed.', 'success');
      },
      (err) => {
        setLocLoading(false);
        const msg =
          err.code === 1
            ? 'Location permission was denied. Enable browser location to calculate distance.'
            : 'Unable to retrieve your current location right now.';
        setLocError(msg);
        onNotify(msg, 'warning');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const distanceKm =
    workerLocation && selected?.coords
      ? calculateDistanceKm(workerLocation, selected.coords)
      : null;

  const directionsUrl = buildDirectionsUrl(selected?.coords, workerLocation, mapConfig);
  const isLiveApi = mapConfig?.source === 'BACKEND_API';

  return (
    <>
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 22 }}>
            Work & Complaint Locations
          </h1>
          <p className="section-subtitle">
            View assigned complaint sites, check coordinates, and open route directions
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={requestLocation}
          disabled={locLoading}
        >
          <Crosshair size={16} />
          {locLoading ? 'Requesting GPS...' : workerLocation ? 'Refresh My Location' : 'Show My Location'}
        </button>
      </div>

      {!isLiveApi && (
        <div className="notice-banner blue">
          <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            <strong>Sample Demo Locations:</strong> Complaint coordinates shown below are sample
            locations for demonstration. Your own location appears only after you grant browser
            permission.
          </span>
        </div>
      )}

      {isLiveApi && (
        <div className="notice-banner green">
          <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Live map connected via backend API ({mapConfig.providerName}). Complaint markers sync
            directly from your backend locations endpoint.
          </span>
        </div>
      )}

      {locError && (
        <div className="notice-banner yellow">
          <span>{locError}</span>
        </div>
      )}

      <div className="location-layout">
        {/* Assigned Locations List */}
        <div className="surface surface-compact">
          <h2 className="section-title" style={{ fontSize: 15, marginBottom: 10 }}>
            Assigned Sites ({mapLocations.length})
          </h2>
          <div className="map-location-list">
            {mapLocations.map((w) => {
              const dist =
                workerLocation && w.coords
                  ? calculateDistanceKm(workerLocation, w.coords)
                  : null;
              return (
                <button
                  key={w.id}
                  type="button"
                  className={`loc-item ${selected?.id === w.id ? 'selected' : ''}`}
                  onClick={() => onSelectWork(w.id)}
                >
                  <div className="meta-row" style={{ width: '100%', justifyContent: 'space-between' }}>
                    <span className="mono" style={{ fontWeight: 600, color: 'var(--pm-text)' }}>
                      {w.id}
                    </span>
                    <PriorityText priority={w.priority} />
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--pm-sidebar-text-active)' }}>
                    {w.category}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--pm-text-soft)' }}>
                    <MapPin size={11} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                    {w.areaName} · {w.consumerName}
                  </div>
                  <div className="meta-row" style={{ fontSize: 12 }}>
                    <StatusText status={w.status} />
                    {dist !== null && (
                      <>
                        <span className="meta-sep">·</span>
                        <span className="tabular" style={{ color: 'var(--pm-info)' }}>
                          {dist.toFixed(1)} km from you
                        </span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive API-Based Map + Selected Detail Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {apiLoading && !mapConfig ? (
            <div className="map-container map-api-waiting">
              <p style={{ fontSize: 14, color: 'var(--pm-text-soft)' }}>Loading map...</p>
            </div>
          ) : (
            <ComplaintMap
              mapConfig={mapConfig}
              workOrders={mapLocations}
              selectedWorkId={selected?.id}
              onSelectWork={onSelectWork}
              workerLocation={workerLocation}
              onCenterWorker={requestLocation}
            />
          )}

          {selected && (
            <div className="surface">
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: 12,
                  alignItems: 'flex-start',
                  marginBottom: 14,
                }}
              >
                <div>
                  <div className="meta-row" style={{ marginBottom: 4 }}>
                    <span className="mono" style={{ color: 'var(--pm-info)', fontWeight: 600 }}>
                      {selected.id}
                    </span>
                    <span className="meta-sep">·</span>
                    <span className="mono">{selected.complaintId}</span>
                  </div>
                  <h2 style={{ fontSize: 18 }}>{selected.category}</h2>
                  <p className="section-subtitle">{selected.location}</p>
                </div>
                <PriorityText priority={selected.priority} />
              </div>

              <div className="info-grid" style={{ marginBottom: 16 }}>
                <div className="info-item">
                  <div className="info-label">Consumer Name & Contact</div>
                  <div className="info-value">
                    {selected.consumerName} ·{' '}
                    <a href={`tel:${selected.consumerContact}`} style={{ color: 'var(--pm-info)' }} className="mono">
                      <Phone size={12} style={{ verticalAlign: '-1px', marginRight: 3 }} />
                      {selected.consumerContact}
                    </a>
                  </div>
                </div>
                <div className="info-item">
                  <div className="info-label">Area / Division / Subdivision</div>
                  <div className="info-value">
                    {selected.areaName} · {selected.division} ({selected.subdivision})
                  </div>
                </div>
                <div className="info-item">
                  <div className="info-label">
                    {isLiveApi ? 'API Coordinates' : 'Demo Coordinates'}
                  </div>
                  <div className="info-value mono">
                    {selected.coords
                      ? `${selected.coords.lat.toFixed(4)}° N, ${selected.coords.lng.toFixed(4)}° E`
                      : 'Unavailable'}
                  </div>
                </div>
                <div className="info-item">
                  <div className="info-label">Distance from Your GPS</div>
                  <div className="info-value tabular">
                    {distanceKm !== null
                      ? `${distanceKm.toFixed(2)} km (straight-line)`
                      : 'Click "Show My Location" to compute'}
                  </div>
                </div>
                <div className="info-item">
                  <div className="info-label">Status</div>
                  <div className="info-value">
                    <StatusText status={selected.status} />
                  </div>
                </div>
                <div className="info-item">
                  <div className="info-label">Deadline</div>
                  <div className="info-value tabular">{formatDateTime(selected.deadline)}</div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  <Navigation size={16} />
                  Navigate Directions
                  <ExternalLink size={14} />
                </a>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onOpenDetails(selected.id)}
                >
                  View Work Details
                </button>
                {selected.status !== 'Completed' && (
                  <button
                    type="button"
                    className="btn btn-success"
                    onClick={() => onOpenConfirm(selected.id)}
                  >
                    <ShieldCheck size={16} />
                    Confirm Completed
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
