import LiveMapPanel from '../../components/live-map/LiveMapPanel.jsx';
import { DEMO_IDS } from '../../services/demoIds.js';

/**
 * /field-worker/location — replaced the custom tile map with the shared
 * Leaflet live map scoped to the signed-in worker's assigned tasks only.
 */
export default function LocationPage({ workerId }) {
  return <LiveMapPanel role="field_worker" workerId={workerId || DEMO_IDS.workerIds[0]} />;
}
