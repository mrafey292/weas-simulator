import React from 'react';

const MAX_MESSAGES = 50;

export default function MessageLog({ events }) {
  const recent = events.slice(-MAX_MESSAGES).reverse();

  return (
    <div className="message-log">
      {recent.length === 0 && (
        <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 20, fontSize: '0.8rem' }}>
          No messages yet. Start the simulation to see communication.
        </div>
      )}
      {recent.map((evt, i) => (
        <div className="message-entry" key={i}>
          <span className={`msg-type ${evt.type}`}>{evt.type}</span>
          <span className="msg-detail">
            {evt.taskId && `Task ${evt.taskId}`}
            {evt.nodeId && ` → ${evt.nodeId}`}
            {evt.fromNode && ` ${evt.fromNode} → ${evt.toNode}`}
            {evt.escalated && ' [CLOUD ESCALATION]'}
            {evt.battery_pct !== undefined && ` bat=${evt.battery_pct.toFixed(1)}%`}
            {evt.reason && ` (${evt.reason})`}
          </span>
          <span className="msg-direction">{evt.direction || ''}</span>
          <span className="msg-protocol">{evt.protocol || ''}</span>
        </div>
      ))}
    </div>
  );
}
