import { useState, useRef, useEffect } from 'react';
import { Plus, Minus, RotateCcw, Crosshair } from 'lucide-react';
import { resolveTileUrl, resolveEmbedUrl } from '../../services/fieldWorkerMapService.js';

/*
 * API-Driven Complaint Location Map
 * ---------------------------------
 * - mode === 'tiles' : Renders live Web Mercator XYZ tiles returned by the backend map API.
 * - mode === 'embed' : Renders a validated HTTPS embed iframe returned by the backend map API.
 * - mode === 'demo'  : Falls back to the built-in interactive demo grid map until a backend
 *                      map API URL (VITE_MAP_API_URL) is connected.
 */

const TILE_SIZE = 256;

const DEMO_BOUNDS = {
  minLat: 28.613,
  maxLat: 28.649,
  minLng: 77.197,
  maxLng: 77.243,
};

const WIDTH = 820;
const HEIGHT = 520;

function projectDemo(lat, lng) {
  const x = ((lng - DEMO_BOUNDS.minLng) / (DEMO_BOUNDS.maxLng - DEMO_BOUNDS.minLng)) * WIDTH;
  const y = (1 - (lat - DEMO_BOUNDS.minLat) / (DEMO_BOUNDS.maxLat - DEMO_BOUNDS.minLat)) * HEIGHT;
  return { x, y };
}

function latLngToWorldPixel(lat, lng, zoom) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function getMarkerColor(work) {
  if (work.status === 'Completed') return 'var(--pm-success)';
  if (work.priority === 'URGENT') return 'var(--pm-danger)';
  if (work.priority === 'HIGH') return 'var(--pm-warning)';
  return 'var(--pm-info)';
}

/* ---------- Live Backend XYZ Tile Map ---------- */
function ApiTileMap({
  mapConfig,
  workOrders,
  selectedWorkId,
  onSelectWork,
  workerLocation,
  onCenterWorker,
}) {
  const containerRef = useRef(null);
  const dragRef = useRef(null);
  const selectedWork = workOrders.find((w) => w.id === selectedWorkId);

  const [size, setSize] = useState({ width: 760, height: 480 });
  const [zoom, setZoom] = useState(mapConfig.zoom || 13);
  const [center, setCenter] = useState(
    selectedWork?.coords || mapConfig.center || { lat: 28.631, lng: 77.221 }
  );
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [failedTiles, setFailedTiles] = useState(0);

  useEffect(() => {
    const updateSize = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    if (selectedWork?.coords) {
      setCenter(selectedWork.coords);
      setPanOffset({ x: 0, y: 0 });
    }
  }, [selectedWorkId]); // eslint-disable-line react-hooks/exhaustive-deps

  const centerWorld = latLngToWorldPixel(center.lat, center.lng, zoom);
  const viewLeft = centerWorld.x - size.width / 2 - panOffset.x;
  const viewTop = centerWorld.y - size.height / 2 - panOffset.y;

  const maxIndex = Math.pow(2, zoom) - 1;
  const startTileX = Math.floor(viewLeft / TILE_SIZE);
  const endTileX = Math.floor((viewLeft + size.width) / TILE_SIZE);
  const startTileY = Math.max(0, Math.floor(viewTop / TILE_SIZE));
  const endTileY = Math.min(maxIndex, Math.floor((viewTop + size.height) / TILE_SIZE));

  const tiles = [];
  for (let tx = startTileX; tx <= endTileX; tx += 1) {
    for (let ty = startTileY; ty <= endTileY; ty += 1) {
      const wrappedX = ((tx % (maxIndex + 1)) + (maxIndex + 1)) % (maxIndex + 1);
      const url = resolveTileUrl(mapConfig.tileUrl, zoom, wrappedX, ty);
      tiles.push({
        key: `${zoom}-${tx}-${ty}`,
        url,
        left: tx * TILE_SIZE - viewLeft,
        top: ty * TILE_SIZE - viewTop,
      });
    }
  }

  const toScreen = (lat, lng) => {
    const pt = latLngToWorldPixel(lat, lng, zoom);
    return { x: pt.x - viewLeft, y: pt.y - viewTop };
  };

  const handlePointerDown = (e) => {
    if (e.target.closest('button')) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: panOffset.x,
      originY: panOffset.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    setPanOffset({
      x: dragRef.current.originX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.originY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleReset = () => {
    setZoom(mapConfig.zoom || 13);
    setCenter(selectedWork?.coords || mapConfig.center || { lat: 28.631, lng: 77.221 });
    setPanOffset({ x: 0, y: 0 });
  };

  const workerPt = workerLocation ? toScreen(workerLocation.lat, workerLocation.lng) : null;
  const selectedPt = selectedWork?.coords
    ? toScreen(selectedWork.coords.lat, selectedWork.coords.lng)
    : null;

  return (
    <div
      ref={containerRef}
      className="map-container map-tile-stage"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      role="region"
      aria-label={`Live map powered by ${mapConfig.providerName}`}
    >
      <div className="map-controls">
        <button
          type="button"
          className="map-ctrl-btn"
          onClick={() => setZoom((z) => Math.min(18, z + 1))}
          aria-label="Zoom in map"
        >
          <Plus size={18} />
        </button>
        <button
          type="button"
          className="map-ctrl-btn"
          onClick={() => setZoom((z) => Math.max(3, z - 1))}
          aria-label="Zoom out map"
        >
          <Minus size={18} />
        </button>
        <button
          type="button"
          className="map-ctrl-btn"
          onClick={handleReset}
          aria-label="Reset map view"
        >
          <RotateCcw size={16} />
        </button>
        {onCenterWorker && (
          <button
            type="button"
            className="map-ctrl-btn"
            onClick={onCenterWorker}
            aria-label="Show my current location"
          >
            <Crosshair size={16} />
          </button>
        )}
      </div>

      {/* Raster XYZ tiles */}
      <div className="map-tile-layer" aria-hidden="true">
        {tiles.map((t) => (
          <img
            key={t.key}
            src={t.url}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            className="map-tile-img"
            style={{ left: t.left, top: t.top, width: TILE_SIZE, height: TILE_SIZE }}
            onError={() => setFailedTiles((c) => c + 1)}
          />
        ))}
      </div>

      {/* Distance connector line */}
      {workerPt && selectedPt && (
        <svg className="map-overlay-svg" aria-hidden="true">
          <line
            x1={workerPt.x}
            y1={workerPt.y}
            x2={selectedPt.x}
            y2={selectedPt.y}
            stroke="var(--pm-info)"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
        </svg>
      )}

      {/* Interactive Complaint Markers */}
      {workOrders.map((w) => {
        if (!w.coords) return null;
        const pt = toScreen(w.coords.lat, w.coords.lng);
        const isSelected = w.id === selectedWorkId;
        const color = getMarkerColor(w);
        return (
          <button
            key={w.id}
            type="button"
            className={`map-pin-btn ${isSelected ? 'selected' : ''}`}
            style={{ left: pt.x, top: pt.y, backgroundColor: color }}
            onClick={() => onSelectWork(w.id)}
            aria-label={`${w.id} ${w.category} at ${w.areaName}`}
            title={`${w.id} · ${w.category}`}
          >
            <span>{w.id.slice(-2)}</span>
            {isSelected && (
              <em className="map-pin-label">
                {w.id.replace('WRK-2026-', '#')} · {w.areaName}
              </em>
            )}
          </button>
        );
      })}

      {/* Worker GPS Marker */}
      {workerPt && (
        <div
          className="map-worker-dot"
          style={{ left: workerPt.x, top: workerPt.y }}
          title="Your current location"
        />
      )}

      <div className="map-legend">
        <span>{mapConfig.providerName}</span>
        <span aria-hidden="true">·</span>
        <span>{mapConfig.attribution}</span>
        {failedTiles > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span style={{ color: 'var(--pm-warning)' }}>Some tiles unavailable</span>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Main ComplaintMap Switcher ---------- */
export default function ComplaintMap({
  mapConfig,
  workOrders,
  selectedWorkId,
  onSelectWork,
  workerLocation,
  onCenterWorker,
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef(null);

  // 1) Live Backend XYZ Tile API
  if (mapConfig?.mode === 'tiles' && mapConfig.tileUrl) {
    return (
      <ApiTileMap
        mapConfig={mapConfig}
        workOrders={workOrders}
        selectedWorkId={selectedWorkId}
        onSelectWork={onSelectWork}
        workerLocation={workerLocation}
        onCenterWorker={onCenterWorker}
      />
    );
  }

  // 2) Live Backend Embedded Map API
  if (mapConfig?.mode === 'embed' && mapConfig.embedUrl) {
    const selectedEmbedWork = workOrders.find((w) => w.id === selectedWorkId);
    const frameSrc = resolveEmbedUrl(
      mapConfig.embedUrl,
      selectedEmbedWork?.coords || mapConfig.center
    );
    return (
      <div className="map-container">
        <iframe
          src={frameSrc}
          title={mapConfig.providerName || 'Complaint location map'}
          className="map-embed-frame"
          sandbox="allow-scripts allow-same-origin allow-popups"
          referrerPolicy="no-referrer"
          loading="lazy"
        />
        <div className="map-legend">
          <span>{mapConfig.providerName}</span>
          <span aria-hidden="true">·</span>
          <span>{mapConfig.attribution}</span>
        </div>
      </div>
    );
  }

  // 3) Interactive Sample Demo Vector Map
  const selectedWork = workOrders.find((w) => w.id === selectedWorkId);

  const handlePointerDown = (e) => {
    if (e.target.closest('g[data-marker="true"]')) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPan({
      x: Math.max(-240, Math.min(240, dragRef.current.originX + dx)),
      y: Math.max(-180, Math.min(180, dragRef.current.originY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const workerProjected = workerLocation
    ? (() => {
        const raw = projectDemo(workerLocation.lat, workerLocation.lng);
        const inside =
          raw.x >= 20 && raw.x <= WIDTH - 20 && raw.y >= 20 && raw.y <= HEIGHT - 20;
        return {
          x: Math.max(36, Math.min(WIDTH - 36, raw.x)),
          y: Math.max(36, Math.min(HEIGHT - 36, raw.y)),
          inside,
        };
      })()
    : null;

  const substationPt = projectDemo(28.631, 77.221);

  return (
    <div className="map-container">
      <div className="map-controls">
        <button
          type="button"
          className="map-ctrl-btn"
          onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
          aria-label="Zoom in map"
          title="Zoom in"
        >
          <Plus size={18} />
        </button>
        <button
          type="button"
          className="map-ctrl-btn"
          onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.25).toFixed(2))))}
          aria-label="Zoom out map"
          title="Zoom out"
        >
          <Minus size={18} />
        </button>
        <button
          type="button"
          className="map-ctrl-btn"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          aria-label="Reset map view"
          title="Reset view"
        >
          <RotateCcw size={16} />
        </button>
        {onCenterWorker && (
          <button
            type="button"
            className="map-ctrl-btn"
            onClick={onCenterWorker}
            aria-label="Request my current GPS location"
            title="Show my location"
          >
            <Crosshair size={16} />
          </button>
        )}
      </div>

      <svg
        className="map-svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="img"
        aria-label="Interactive sample complaint location map for North Grid Division"
      >
        <defs>
          <pattern id="gridPattern" width="44" height="44" patternUnits="userSpaceOnUse">
            <path
              d="M 44 0 L 0 0 0 44"
              fill="none"
              stroke="color-mix(in srgb, var(--pm-info) 8%, transparent)"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect width={WIDTH} height={HEIGHT} fill="var(--pm-bg-soft)" />

        <g
          transform={`translate(${WIDTH / 2 + pan.x}, ${HEIGHT / 2 + pan.y}) scale(${zoom}) translate(${-WIDTH / 2}, ${-HEIGHT / 2})`}
        >
          <rect x="-200" y="-200" width={WIDTH + 400} height={HEIGHT + 400} fill="url(#gridPattern)" />

          <rect x="65" y="290" width="145" height="125" rx="12" fill="color-mix(in srgb, var(--pm-surface-hover) 16%, transparent)" stroke="color-mix(in srgb, var(--pm-success) 18%, transparent)" />
          <text x="138" y="358" fill="color-mix(in srgb, var(--pm-success) 45%, transparent)" fontSize="11" textAnchor="middle" fontFamily="DM Sans, sans-serif">
            Nehru Park
          </text>

          <rect x="520" y="330" width="180" height="115" rx="10" fill="color-mix(in srgb, var(--pm-surface-hover) 14%, transparent)" stroke="color-mix(in srgb, var(--pm-accent-strong) 16%, transparent)" />
          <text x="610" y="392" fill="color-mix(in srgb, var(--pm-sidebar-text) 42%, transparent)" fontSize="11" textAnchor="middle" fontFamily="DM Sans, sans-serif">
            Industrial Pocket A
          </text>

          <path
            d="M -60 440 C 120 420, 220 470, 410 445 C 580 425, 700 475, 890 455"
            fill="none"
            stroke="color-mix(in srgb, var(--pm-info) 18%, transparent)"
            strokeWidth="18"
          />

          <path d="M -40 165 L 860 140" stroke="color-mix(in srgb, var(--pm-border) 20%, transparent)" strokeWidth="7" />
          <path d="M -40 278 L 860 285" stroke="color-mix(in srgb, var(--pm-border) 24%, transparent)" strokeWidth="9" />
          <path d="M 240 -40 L 280 560" stroke="color-mix(in srgb, var(--pm-border) 22%, transparent)" strokeWidth="8" />
          <path d="M 465 -40 L 430 560" stroke="color-mix(in srgb, var(--pm-border) 20%, transparent)" strokeWidth="7" />
          <path d="M 650 -40 L 680 560" stroke="color-mix(in srgb, var(--pm-border) 15%, transparent)" strokeWidth="5" />

          <text x="125" y="128" fill="color-mix(in srgb, var(--pm-border) 55%, transparent)" fontSize="12" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
            CIVIL LINES
          </text>
          <text x="120" y="232" fill="color-mix(in srgb, var(--pm-border) 55%, transparent)" fontSize="12" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
            SHASTRI NAGAR
          </text>
          <text x="530" y="245" fill="color-mix(in srgb, var(--pm-border) 55%, transparent)" fontSize="12" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
            SECTOR 4
          </text>
          <text x="410" y="272" fill="color-mix(in srgb, var(--pm-border) 45%, transparent)" fontSize="10" textAnchor="middle" fontFamily="DM Sans, sans-serif">
            Main Hospital Road
          </text>

          {workOrders.map((w) => {
            if (!w.coords) return null;
            const p = projectDemo(w.coords.lat, w.coords.lng);
            return (
              <line
                key={`line-${w.id}`}
                x1={substationPt.x}
                y1={substationPt.y}
                x2={p.x}
                y2={p.y}
                stroke={
                  selectedWorkId === w.id
                    ? 'color-mix(in srgb, var(--pm-info) 72%, transparent)'
                    : 'color-mix(in srgb, var(--pm-info) 18%, transparent)'
                }
                strokeWidth={selectedWorkId === w.id ? '2.2' : '1.2'}
                strokeDasharray="5 5"
              />
            );
          })}

          {workerProjected && selectedWork?.coords && (
            <line
              x1={workerProjected.x}
              y1={workerProjected.y}
              x2={projectDemo(selectedWork.coords.lat, selectedWork.coords.lng).x}
              y2={projectDemo(selectedWork.coords.lat, selectedWork.coords.lng).y}
              stroke="var(--pm-info)"
              strokeWidth="2.5"
              strokeDasharray="6 4"
            />
          )}

          <g transform={`translate(${substationPt.x}, ${substationPt.y})`}>
            <rect x="-14" y="-14" width="28" height="28" rx="6" fill="var(--pm-panel-strong)" stroke="var(--pm-info)" strokeWidth="2" />
            <text x="0" y="4" fill="var(--pm-info)" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
              SS
            </text>
            <text x="0" y="28" fill="var(--pm-sidebar-text)" fontSize="10" fontWeight="600" textAnchor="middle" fontFamily="DM Sans, sans-serif">
              Substation II
            </text>
          </g>

          {workOrders.map((w) => {
            if (!w.coords) return null;
            const p = projectDemo(w.coords.lat, w.coords.lng);
            const isSelected = w.id === selectedWorkId;
            const color = getMarkerColor(w);
            return (
              <g
                key={w.id}
                data-marker="true"
                transform={`translate(${p.x}, ${p.y})`}
                onClick={() => onSelectWork(w.id)}
                style={{ cursor: 'pointer' }}
              >
                {isSelected && (
                  <circle r="22" fill={color} fillOpacity="0.18" stroke={color} strokeWidth="2" />
                )}
                <circle r={isSelected ? '13' : '10'} fill={color} stroke="var(--pm-bg)" strokeWidth="2.5" />
                <text x="0" y="3.5" fill="var(--pm-bg)" fontSize="9" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
                  {w.id.slice(-2)}
                </text>
                <g transform="translate(0, -22)">
                  <rect
                    x="-46"
                    y="-12"
                    width="92"
                    height="18"
                    rx="5"
                    fill={isSelected ? 'var(--pm-panel)' : 'color-mix(in srgb, var(--pm-bg) 85%, transparent)'}
                    stroke={isSelected ? color : 'color-mix(in srgb, var(--pm-border) 22%, transparent)'}
                    strokeWidth="1"
                  />
                  <text x="0" y="1" fill="var(--pm-on-solid)" fontSize="10" fontWeight="600" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
                    {w.id.replace('WRK-2026-', '#')} · {w.areaName.split(' ')[0]}
                  </text>
                </g>
              </g>
            );
          })}

          {workerProjected && (
            <g transform={`translate(${workerProjected.x}, ${workerProjected.y})`}>
              <circle r="15" fill="color-mix(in srgb, var(--pm-info) 28%, transparent)" />
              <circle r="7" fill="var(--pm-info)" stroke="var(--pm-on-solid)" strokeWidth="2.5" />
              <text x="0" y="22" fill="var(--pm-text)" fontSize="10" fontWeight="700" textAnchor="middle" fontFamily="DM Sans, sans-serif">
                {workerProjected.inside ? 'You' : 'You (outside demo grid)'}
              </text>
            </g>
          )}
        </g>
      </svg>

      <div className="map-legend">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--pm-danger)' }} />
          Urgent
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--pm-warning)' }} />
          High Priority
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--pm-info)' }} />
          Normal
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--pm-success)' }} />
          Completed
        </span>
        <span style={{ color: 'var(--pm-muted)' }}>· Sample demo map</span>
      </div>
    </div>
  );
}
