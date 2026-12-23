import { PRIORITIES } from '../../services/communicationService.js';

/** Colour + text badge for Emergency (red), Important (yellow), Information (blue). */
export default function PriorityBadge({ priority = 'information', className = '' }) {
  const meta = PRIORITIES[priority] || PRIORITIES.information;
  return (
    <span className={`pm-priority-badge is-${meta.id} ${className}`.trim()}>
      {meta.label}
    </span>
  );
}
