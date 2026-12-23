import LiveMapPanel from '../../components/live-map/LiveMapPanel.jsx';

/**
 * /grievance/map — replaced the Google Maps complaint map with the shared
 * Leaflet live map (dispatch scope: all divisions, outage confirmation and
 * field-worker assignment). Props are kept optional for GrievanceApp.
 */
export function MapPage() {
  return <LiveMapPanel role="grievance_agent" />;
}

export default MapPage;
