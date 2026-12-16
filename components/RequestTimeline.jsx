import { CheckCircle2, Clock, FileCheck2, MessageSquare, RefreshCw, UserCheck } from 'lucide-react';

function getEventIcon(eventType) {
  if (eventType === 'REQUEST_COMPLETED') return CheckCircle2;
  if (eventType === 'POSTER_UPLOADED' || eventType === 'REVISED_POSTER_UPLOADED') return FileCheck2;
  if (eventType === 'DESIGNER_ASSIGNED') return UserCheck;
  if (eventType === 'REVISION_REQUESTED') return RefreshCw;
  if (eventType === 'INFO_REQUESTED' || eventType === 'REQUESTER_REPLIED' || eventType === 'NOTE_ADDED') {
    return MessageSquare;
  }
  return Clock;
}

function getEventColor(eventType) {
  if (eventType === 'REQUEST_COMPLETED') return '#65A30D';
  if (eventType === 'REVISION_REQUESTED') return '#DC2626';
  if (eventType === 'INFO_REQUESTED') return '#D97706';
  if (eventType === 'POSTER_UPLOADED' || eventType === 'REVISED_POSTER_UPLOADED') return '#159BD0';
  return '#586472';
}

function formatTimestamp(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function RequestTimeline({ history = [] }) {
  if (!history || history.length === 0) {
    return (
      <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
        No updates recorded yet.
      </p>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {history.map((item, idx) => {
        const Icon = getEventIcon(item.eventType);
        const color = getEventColor(item.eventType);
        const isLast = idx === history.length - 1;
        return (
          <div
            key={item.id}
            style={{
              display: 'grid',
              gridTemplateColumns: '28px 1fr',
              gap: 12,
              position: 'relative',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: '#FFFFFF',
                  border: `2px solid ${color}`,
                  color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  zIndex: 1,
                }}
              >
                <Icon size={14} />
              </div>
              {!isLast && (
                <div
                  style={{
                    width: 2,
                    flex: 1,
                    minHeight: 16,
                    background: 'var(--border-color)',
                    marginTop: 4,
                  }}
                />
              )}
            </div>

            <div style={{ paddingBottom: isLast ? 0 : 6 }}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>{item.title}</strong>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {formatTimestamp(item.createdAt)}
                </span>
              </div>
              {item.description && (
                <p
                  style={{
                    margin: '4px 0 0 0',
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.5,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {item.description}
                </p>
              )}
              {item.actor?.name && (
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                  By {item.actor.name}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
