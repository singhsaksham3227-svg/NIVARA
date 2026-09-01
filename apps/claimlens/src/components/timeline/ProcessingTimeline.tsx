import React from 'react';
import { TimelineEvent } from '../../types';
import { Bot, UserCheck, Server, Clock } from 'lucide-react';

export const ProcessingTimeline: React.FC<{ events: TimelineEvent[] }> = ({ events }) => {
  const getActorIcon = (actor: TimelineEvent['actor']) => {
    switch (actor) {
      case 'ROCKETRIDE_AI':
        return <Bot size={13} color="#2563eb" />;
      case 'HUMAN_OPERATOR':
        return <UserCheck size={13} color="#059669" />;
      case 'SYSTEM':
      default:
        return <Server size={13} color="#64748b" />;
    }
  };

  const getActorLabel = (event: TimelineEvent) => {
    if (event.actorName) return event.actorName;
    switch (event.actor) {
      case 'ROCKETRIDE_AI':
        return 'RocketRide Workflow Engine';
      case 'HUMAN_OPERATOR':
        return 'Warranty Operations Agent';
      case 'SYSTEM':
        return 'Intake Gateway';
    }
  };

  return (
    <div style={{ position: 'relative', paddingLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Vertical line */}
      <div
        style={{
          position: 'absolute',
          left: '7px',
          top: '6px',
          bottom: '6px',
          width: '2px',
          backgroundColor: 'var(--border-medium)',
        }}
      />

      {events.map((ev, idx) => (
        <div key={ev.id || idx} style={{ position: 'relative' }}>
          {/* Dot */}
          <div
            style={{
              position: 'absolute',
              left: '-1.5rem',
              top: '3px',
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              backgroundColor: '#ffffff',
              border: `2px solid ${ev.actor === 'ROCKETRIDE_AI' ? '#2563eb' : ev.actor === 'HUMAN_OPERATOR' ? '#059669' : '#64748b'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          />

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Clock size={11} /> {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>

              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  backgroundColor: 'var(--bg-subtle)',
                  padding: '0.1rem 0.45rem',
                  borderRadius: 4,
                  color: 'var(--text-secondary)',
                }}
              >
                {getActorIcon(ev.actor)}
                {getActorLabel(ev)}
              </span>

              <span
                className="mono"
                style={{
                  fontSize: '0.65rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: 'var(--primary-600)',
                  fontWeight: 600,
                }}
              >
                [{ev.stage}]
              </span>
            </div>

            <div style={{ marginTop: '0.25rem', fontSize: '0.82rem', color: 'var(--text-primary)' }}>
              {ev.description}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
