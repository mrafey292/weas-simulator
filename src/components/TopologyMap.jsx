import React, { useMemo, useState } from 'react';

const NODE_COLORS = {
  CLOUD: '#9b72cf',
  FOG:   '#06b6d4',
  EDGE:  '#f97316',
};

const STATE_COLORS = {
  HEALTHY:  '#00ff9d',
  DRAINING: '#ffb300',
  SUSPECT:  '#ffea00',
  FAILED:   '#ff3860',
};

const W = 900;
const H = 520;

function placeNodes(nodes, y) {
  const spacing = W / (nodes.length + 1);
  return nodes.map((n, i) => ({ ...n, vx: spacing * (i + 1), vy: y }));
}

export default function TopologyMap({ nodes = [], recentEvents = [], tick = 0 }) {
  const [hovered, setHovered] = useState(null);

  const layout = useMemo(() => {
    const clouds = nodes.filter(n => n.type === 'CLOUD');
    const fogs   = nodes.filter(n => n.type === 'FOG');
    const edges  = nodes.filter(n => n.type === 'EDGE');

    const placedClouds = placeNodes(clouds, H * 0.13);
    const placedFogs   = placeNodes(fogs,   H * 0.50);
    const placedEdges  = placeNodes(edges,  H * 0.84);
    const all = [...placedClouds, ...placedFogs, ...placedEdges];

    return { clouds: placedClouds, fogs: placedFogs, edges: placedEdges, all };
  }, [nodes]);

  // Animate recently assigned tasks — pull TASK_ASSIGN events from this tick
  const activeAssignments = recentEvents.filter(e => e.type === 'TASK_ASSIGN');

  if (nodes.length === 0) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400, color: '#7a9bb5' }}>
        Start the simulation to see the topology.
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      {/* Legend */}
      <div style={{ display: 'flex', gap: 20, marginBottom: 12, flexWrap: 'wrap', fontSize: '0.72rem', fontFamily: 'monospace' }}>
        {Object.entries(NODE_COLORS).map(([type, color]) => (
          <span key={type} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: type === 'FOG' ? '50%' : 2, background: color, display: 'inline-block' }} />
            <span style={{ color: '#7a9bb5' }}>{type}</span>
          </span>
        ))}
        <span style={{ marginLeft: 16, color: '#7a9bb5' }}>State:</span>
        {Object.entries(STATE_COLORS).map(([s, c]) => (
          <span key={s} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: c, display: 'inline-block' }} />
            <span style={{ color: '#7a9bb5' }}>{s}</span>
          </span>
        ))}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height: 'auto', background: 'radial-gradient(ellipse at center, #0d1526 0%, #05070d 100%)', borderRadius: 8, display: 'block' }}
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Scanline overlay */}
        <defs>
          <pattern id="scanlines" x="0" y="0" width="1" height="4" patternUnits="userSpaceOnUse">
            <rect x="0" y="0" width="1" height="2" fill="rgba(255,255,255,0.015)" />
          </pattern>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <rect x="0" y="0" width={W} height={H} fill="url(#scanlines)" />

        {/* Layer labels */}
        <text x="12" y={H * 0.13 + 4}  fill="#9b72cf" fontSize="11" fontFamily="monospace" opacity="0.7">CLOUD</text>
        <text x="12" y={H * 0.50 + 4}  fill="#06b6d4" fontSize="11" fontFamily="monospace" opacity="0.7">FOG</text>
        <text x="12" y={H * 0.84 + 4}  fill="#f97316" fontSize="11" fontFamily="monospace" opacity="0.7">EDGE</text>

        {/* Dashed inter-layer connections */}
        {layout.edges.map(e => layout.fogs.map(f => (
          <line key={`ef-${e.id}-${f.id}`}
            x1={e.vx} y1={e.vy} x2={f.vx} y2={f.vy}
            stroke="rgba(255,255,255,0.055)" strokeWidth="1" strokeDasharray="5 6" />
        )))}
        {layout.fogs.map(f => layout.clouds.map(c => (
          <line key={`fc-${f.id}-${c.id}`}
            x1={f.vx} y1={f.vy} x2={c.vx} y2={c.vy}
            stroke="rgba(255,255,255,0.055)" strokeWidth="1" strokeDasharray="5 6" />
        )))}

        {/* Task-assignment pulses: draw animated dot on the link */}
        {activeAssignments.map((ev, idx) => {
          const target = layout.all.find(n => n.id === ev.nodeId);
          if (!target) return null;
          // Origin = bottom-centre (IoT layer)
          const ox = W / 2, oy = H + 20;
          return (
            <g key={`pulse-${ev.taskId}-${idx}`}>
              {/* Travelling dot — CSS animation via keyframes */}
              <circle r="4" fill="#fff" opacity="0.9" filter="url(#glow)">
                <animateMotion
                  dur="0.6s"
                  fill="freeze"
                  path={`M${ox},${oy} L${target.vx},${target.vy}`}
                />
              </circle>
            </g>
          );
        })}

        {/* Nodes */}
        {layout.all.map(n => {
          const baseColor  = NODE_COLORS[n.type]  || '#fff';
          const stateColor = STATE_COLORS[n.state] || '#fff';
          const isAlive    = n.state !== 'FAILED';
          const size       = n.type === 'CLOUD' ? 28 : n.type === 'FOG' ? 20 : 15;

          // Load ratio for inner bubble
          const loadRatio = Math.min(1, n.queue_depth / Math.max(1, n.maxQueueSize));
          const bubbleR   = Math.max(2, loadRatio * size * 0.85);

          // Border colour driven by state
          const strokeColor = isAlive ? stateColor : '#ff3860';

          return (
            <g
              key={n.id}
              transform={`translate(${n.vx},${n.vy})`}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHovered(n)}
              onMouseLeave={() => setHovered(null)}
            >
              {/* Outer glow ring */}
              <circle
                cx="0" cy="0" r={size + 8}
                fill="none"
                stroke={strokeColor}
                strokeWidth="1.5"
                opacity={isAlive ? 0.3 : 0.6}
                filter="url(#glow)"
              />

              {/* Node body */}
              {n.type === 'CLOUD' && (
                <rect x={-size} y={-size * 0.6} width={size * 2} height={size * 1.2}
                  fill={isAlive ? '#0d1526' : '#1a1a1a'} stroke={strokeColor} strokeWidth="2" rx="5" />
              )}
              {n.type === 'FOG' && (
                <circle cx="0" cy="0" r={size}
                  fill={isAlive ? '#0d1526' : '#1a1a1a'} stroke={strokeColor} strokeWidth="2" />
              )}
              {n.type === 'EDGE' && (
                <rect x={-size} y={-size} width={size * 2} height={size * 2}
                  fill={isAlive ? '#0d1526' : '#1a1a1a'} stroke={strokeColor} strokeWidth="2" />
              )}

              {/* Inner load bubble */}
              {isAlive && n.queue_depth > 0 && (
                <circle cx="0" cy="0" r={bubbleR} fill={baseColor} opacity="0.45" />
              )}

              {/* CPU bar (thin arc approximation — use a rect below node) */}
              {isAlive && (
                <rect
                  x={-size} y={size + 3}
                  width={size * 2 * Math.min(1, n.cpu_util / 100)}
                  height={3}
                  fill={n.cpu_util > 80 ? '#ff3860' : n.cpu_util > 50 ? '#ffcc00' : '#00ff9d'}
                  rx="1"
                />
              )}
              {isAlive && (
                <rect x={-size} y={size + 3} width={size * 2} height={3} fill="none" stroke="rgba(255,255,255,0.1)" rx="1" strokeWidth="0.5" />
              )}

              {/* Node ID label */}
              <text y={size + 20} textAnchor="middle" fill="#e8f4fd" fontSize="10" fontFamily="monospace" fontWeight="bold">
                {n.id}
              </text>

              {/* Status label */}
              <text y={size + 33} textAnchor="middle" fontSize="9" fontFamily="monospace"
                fill={isAlive ? stateColor : '#ff3860'}>
                {n.state !== 'HEALTHY'
                  ? n.state
                  : n.type === 'EDGE'
                    ? `🔋${n.battery_pct.toFixed(0)}%`
                    : `Q:${n.queue_depth}`}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Hover tooltip */}
      {hovered && (
        <div style={{
          position: 'absolute', top: 8, right: 8,
          background: 'rgba(13,21,38,0.97)', border: '1px solid rgba(6,182,212,0.3)',
          borderRadius: 8, padding: '12px 16px', fontSize: '0.75rem',
          minWidth: 210, zIndex: 50, boxShadow: '0 4px 24px rgba(0,0,0,0.7)',
          fontFamily: 'monospace', pointerEvents: 'none',
        }}>
          <div style={{ color: '#06b6d4', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 6, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>
            {hovered.id} <span style={{ color: '#7a9bb5', fontSize: '0.65rem' }}>({hovered.type})</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', rowGap: 5, columnGap: 10 }}>
            {[
              ['State',      <span style={{ color: STATE_COLORS[hovered.state] || '#fff' }}>{hovered.state}</span>],
              ['CPU',        `${hovered.cpu_util?.toFixed(1)}%`],
              ['Queue',      `${hovered.queue_depth} tasks`],
              ['Done',       hovered.tasksCompleted],
              ['Dropped',    hovered.tasksDropped],
              ['Power/MIPS', `${hovered.power_per_mips?.toFixed(3)} W`],
              ['Bandwidth',  `${hovered.net_bw_mbps?.toFixed(1)} Mbps`],
              ...(hovered.hasBattery ? [['Battery', <span style={{ color: hovered.battery_pct > 30 ? '#00ff9d' : '#ffcc00' }}>{hovered.battery_pct?.toFixed(1)}%</span>]] : []),
              ['Energy Used', `${hovered.totalEnergyUsed?.toFixed(2)} J`],
              ['Heartbeat',  `tick ${hovered.last_heartbeat}`],
            ].map(([label, val], i) => (
              <React.Fragment key={i}>
                <span style={{ color: '#7a9bb5' }}>{label}</span>
                <span style={{ color: '#e8f4fd' }}>{val}</span>
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      {/* Live stats bar */}
      <div style={{
        display: 'flex', gap: 20, marginTop: 10, flexWrap: 'wrap',
        fontSize: '0.72rem', fontFamily: 'monospace', color: '#7a9bb5',
      }}>
        <span>Tick: <strong style={{ color: '#06b6d4' }}>{tick}</strong></span>
        <span>Alive: <strong style={{ color: '#00ff9d' }}>{nodes.filter(n => n.state !== 'FAILED').length}</strong> / {nodes.length}</span>
        <span>Draining: <strong style={{ color: '#ffb300' }}>{nodes.filter(n => n.state === 'DRAINING').length}</strong></span>
        <span>Failed: <strong style={{ color: '#ff3860' }}>{nodes.filter(n => n.state === 'FAILED').length}</strong></span>
        <span>In-Queue: <strong style={{ color: '#e8f4fd' }}>{nodes.reduce((s, n) => s + n.queue_depth, 0)}</strong> tasks</span>
        <span>Assignments this tick: <strong style={{ color: '#9b72cf' }}>{activeAssignments.length}</strong></span>
      </div>
    </div>
  );
}
