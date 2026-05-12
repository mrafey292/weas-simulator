import React from 'react';

export default function NodeGrid({ nodes, onKillNode, running }) {
  return (
    <div className="node-grid">
      {nodes.map(node => (
        <div key={node.id} className={`node-card ${node.state}`}>
          <div className="node-card-header">
            <div>
              <span className="node-id">{node.id}</span>
              <span className={`node-type-badge ${node.type}`} style={{ marginLeft: 6 }}>
                {node.type === 'EDGE' ? '📡' : node.type === 'FOG' ? '🌫' : '☁️'} {node.type}
              </span>
            </div>
            <span className={`state-badge ${node.state}`}>{node.state}</span>
          </div>

          <div className="node-stats">
            {node.hasBattery && (
              <div>
                <div className="stat-row">
                  <span className="stat-label">Battery</span>
                  <span className="stat-value" style={{
                    color: node.battery_pct < 15 ? 'var(--accent-rose)' :
                           node.battery_pct < 30 ? 'var(--accent-orange)' : 'var(--accent-emerald)'
                  }}>{node.battery_pct.toFixed(1)}%</span>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill battery"
                    style={{ width: `${node.battery_pct}%` }} />
                </div>
              </div>
            )}

            <div>
              <div className="stat-row">
                <span className="stat-label">CPU</span>
                <span className="stat-value" style={{
                  color: node.cpu_util >= 90 ? 'var(--accent-rose)' :
                         node.cpu_util >= 70 ? 'var(--accent-amber)' : 'var(--accent-cyan)'
                }}>{node.cpu_util.toFixed(1)}%</span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill cpu"
                  style={{ width: `${Math.min(100, node.cpu_util)}%` }} />
              </div>
            </div>

            <div className="stat-row">
              <span className="stat-label">Queue</span>
              <span className="stat-value">{node.queue_depth}</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">Power/MIPS</span>
              <span className="stat-value">{node.power_per_mips.toFixed(3)} W</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">Bandwidth</span>
              <span className="stat-value">{node.net_bw_mbps.toFixed(1)} Mbps</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">Tasks Done</span>
              <span className="stat-value">{node.tasksCompleted}</span>
            </div>
          </div>

          <button className="node-kill-btn"
            onClick={() => onKillNode(node.id)}
            disabled={node.state === 'FAILED' || !running}>
            💀 Kill Node
          </button>
        </div>
      ))}
    </div>
  );
}
