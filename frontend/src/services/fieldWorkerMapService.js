/*
 * API-Based Map Service Layer
 * -----------------------------------------------------------------
 * Decouples the Work Location UI from any specific map provider.
 * When a backend map API is configured via VITE_MAP_API_URL (for example
 * "/api/v1/map"), this service expects two JSON endpoints:
 *
 *   1. GET {VITE_MAP_API_URL}/config
 *      Supports either:
 *        a) XYZ tile provider:
 *           {
 *             "mode": "tiles",
 *             "providerName": "Department GIS",
 *             "tileUrl": "https://tile.example.org/{z}/{x}/{y}.png",
 *             "attribution": "© Map Provider",
 *             "center": { "lat": 28.631, "lng": 77.221 },
 *             "zoom": 13,
 *             "directionsUrlTemplate": "https://maps.example.org/dir?to={lat},{lng}"
 *           }
 *        b) Safe HTTPS embed URL:
 *           {
 *             "mode": "embed",
 *             "providerName": "Department GIS Embed",
 *             "embedUrl": "https://gis.example.org/embed/north-grid"
 *           }
 *
 *   2. GET {VITE_MAP_API_URL}/locations
 *      Returns either an array of work-location objects or { "locations": [...] }.
 *      Each location should include { id, coords: { lat, lng }, ... }.
 *
 * Note: Keep private map provider API keys strictly on the backend server
 * (never expose secret keys in client-side frontend code).
 */

const CONFIGURED_MAP_API_URL = (import.meta.env?.VITE_MAP_API_URL || '').trim().replace(/\/+$/, '');

function isSafeMapUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    return (
      parsed.protocol === 'https:' ||
      parsed.origin === window.location.origin ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

export function resolveTileUrl(template, z, x, y) {
  const subdomains = ['a', 'b', 'c'];
  const sub = subdomains[Math.abs(x + y) % subdomains.length];
  return template
    .replace('{s}', sub)
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y));
}

export function resolveEmbedUrl(template, coords) {
  if (!template) return '';
  let resolved = template;
  if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
    resolved = resolved
      .replaceAll('{lat}', String(coords.lat))
      .replaceAll('{lng}', String(coords.lng));
  }
  return isSafeMapUrl(resolved) ? resolved : '';
}

export function getMapApiBaseUrl() {
  return CONFIGURED_MAP_API_URL;
}

export async function fetchMapConfig() {
  if (!CONFIGURED_MAP_API_URL) {
    return {
      mode: 'demo',
      source: 'LOCAL_DEMO',
      providerName: 'Sample Demo Map',
      configured: false,
      error: null,
      center: { lat: 28.631, lng: 77.221 },
      zoom: 13,
      tileUrl: '',
      embedUrl: '',
      attribution: 'Sample demo coordinates',
      directionsUrlTemplate: '',
    };
  }

  try {
    const response = await fetch(`${CONFIGURED_MAP_API_URL}/config`, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`Map API responded with HTTP ${response.status}`);
    }

    const data = await response.json();

    if (
      data?.mode === 'tiles' &&
      data.tileUrl &&
      isSafeMapUrl(resolveTileUrl(data.tileUrl, 1, 1, 1))
    ) {
      return {
        mode: 'tiles',
        source: 'BACKEND_API',
        providerName: data.providerName || 'Backend Tile Map',
        configured: true,
        error: null,
        center:
          data.center && Number.isFinite(data.center.lat) && Number.isFinite(data.center.lng)
            ? data.center
            : { lat: 28.631, lng: 77.221 },
        zoom: Number.isFinite(data.zoom) ? Math.max(3, Math.min(18, data.zoom)) : 13,
        tileUrl: data.tileUrl,
        embedUrl: '',
        attribution: data.attribution || 'Map data provided by backend API',
        directionsUrlTemplate: data.directionsUrlTemplate || '',
      };
    }

    if (
      data?.mode === 'embed' &&
      data.embedUrl &&
      isSafeMapUrl(resolveEmbedUrl(data.embedUrl, data.center || { lat: 28.631, lng: 77.221 }))
    ) {
      return {
        mode: 'embed',
        source: 'BACKEND_API',
        providerName: data.providerName || 'Backend Embedded Map',
        configured: true,
        error: null,
        center: data.center || { lat: 28.631, lng: 77.221 },
        zoom: data.zoom || 13,
        tileUrl: '',
        embedUrl: data.embedUrl,
        attribution: data.attribution || 'Map embedded from backend API',
        directionsUrlTemplate: data.directionsUrlTemplate || '',
      };
    }

    throw new Error('Backend map API returned an unsupported map config format.');
  } catch (err) {
    return {
      mode: 'demo',
      source: 'BACKEND_ERROR_FALLBACK',
      providerName: 'Sample Demo Map (API Fallback)',
      configured: true,
      error: err?.message || 'Unable to load backend map API configuration.',
      center: { lat: 28.631, lng: 77.221 },
      zoom: 13,
      tileUrl: '',
      embedUrl: '',
      attribution: 'Fallback demo map',
      directionsUrlTemplate: '',
    };
  }
}

export async function fetchMapLocations(fallbackWorkOrders = []) {
  if (!CONFIGURED_MAP_API_URL) {
    return {
      source: 'LOCAL_DEMO',
      locations: fallbackWorkOrders,
      error: null,
    };
  }

  try {
    const response = await fetch(`${CONFIGURED_MAP_API_URL}/locations`, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`Locations API responded with HTTP ${response.status}`);
    }

    const payload = await response.json();
    const list = Array.isArray(payload) ? payload : payload?.locations;

    if (!Array.isArray(list)) {
      throw new Error('Backend locations API returned invalid data format.');
    }

    // Merge API coords/metadata onto matching work orders while keeping standalone API records
    const mergedById = new Map(fallbackWorkOrders.map((w) => [w.id, w]));
    list.forEach((item) => {
      if (!item?.id) return;
      const existing = mergedById.get(item.id) || {};
      const coords =
        item.coords && Number.isFinite(item.coords.lat) && Number.isFinite(item.coords.lng)
          ? item.coords
          : Number.isFinite(item.lat) && Number.isFinite(item.lng)
          ? { lat: item.lat, lng: item.lng }
          : existing.coords;

      if (!coords) return;
      mergedById.set(item.id, { ...existing, ...item, coords });
    });

    return {
      source: 'BACKEND_API',
      locations: Array.from(mergedById.values()),
      error: null,
    };
  } catch (err) {
    return {
      source: 'BACKEND_ERROR_FALLBACK',
      locations: fallbackWorkOrders,
      error: err?.message || 'Unable to load complaint locations from backend API.',
    };
  }
}

export function buildDirectionsUrl(destination, origin, mapConfig) {
  if (!destination || !Number.isFinite(destination.lat) || !Number.isFinite(destination.lng)) {
    return '#';
  }

  if (mapConfig?.directionsUrlTemplate) {
    let url = mapConfig.directionsUrlTemplate
      .replace('{lat}', String(destination.lat))
      .replace('{lng}', String(destination.lng));
    if (origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
      url = url
        .replace('{originLat}', String(origin.lat))
        .replace('{originLng}', String(origin.lng));
    }
    return isSafeMapUrl(url) ? url : '#';
  }

  const originQuery =
    origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)
      ? `&origin=${origin.lat},${origin.lng}`
      : '';
  return `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}${originQuery}`;
}
