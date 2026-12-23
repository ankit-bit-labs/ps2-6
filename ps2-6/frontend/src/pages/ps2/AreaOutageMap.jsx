import LiveMapPanel from '../../components/live-map/LiveMapPanel.jsx';
import { CONSUMER_AREA } from '../../services/liveMapService.js';

/**
 * /consumer/outages — consumers only see the outage status for their own area.
 */
export default function AreaOutageMap() {
  return (
    <section className="pm-page">
      <LiveMapPanel
        role="consumer"
        areaDivisionId={CONSUMER_AREA.divisionId}
        consumerAlias={CONSUMER_AREA.consumerAlias}
      />
    </section>
  );
}
