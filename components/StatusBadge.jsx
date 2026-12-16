import { REQUEST_STATUS_MAP } from '@/lib/request-config';

export default function StatusBadge({ status }) {
  const cfg = REQUEST_STATUS_MAP[status] || {
    label: status || 'Unknown',
    badgeClass: 'rixa-badge-neutral',
  };

  return <span className={`rixa-badge ${cfg.badgeClass}`}>{cfg.label}</span>;
}
