import LiveMapPanel from '../../components/live-map/LiveMapPanel.jsx';

/**
 * /authority/map — the old Google/Schematic map is replaced by the shared
 * Leaflet live map (OpenStreetMap tiles). Kept as a named export so
 * AuthorityApp can stay unchanged.
 */
export function GeographicMonitoringView() {
  return <LiveMapPanel role="authority" />;
}

export default GeographicMonitoringView;
