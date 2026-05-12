import React from 'react';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

export default function Charts({ metrics, nodes }) {
  // EDP over time (sample every 5 ticks for performance)
  const edpData = (metrics.edpHistory || []).filter((_, i) => i % 5 === 0 || i === metrics.edpHistory.length - 1);

  // Battery levels over time (edge nodes only)
  const batteryData = [];
  const edgeNodes = nodes.filter(n => n.hasBattery);
  if (metrics.batteryHistory) {
    const maxLen = Math.max(...Object.values(metrics.batteryHistory).map(h => h.length), 0);
    for (let i = 0; i < maxLen; i += 5) {
      const point = { tick: 0 };
      for (const nodeId of Object.keys(metrics.batteryHistory)) {
        const entry = metrics.batteryHistory[nodeId][i];
        if (entry) {
          point.tick = entry.tick;
          point[nodeId] = entry.battery;
        }
      }
      batteryData.push(point);
    }
  }

  // Energy by node type
  const energyData = [];
  const tickHistory = metrics.tickHistory || [];
  for (let i = 0; i < tickHistory.length; i += 5) {
    const t = tickHistory[i];
    energyData.push({
      tick: t.tick,
      completed: t.tasksCompleted,
      dropped: t.tasksDropped,
      submitted: t.tasksSubmitted,
    });
  }

  const COLORS = ['#06b6d4', '#8b5cf6', '#f43f5e', '#10b981', '#f59e0b', '#3b82f6'];

  return (
    <div className="charts-grid">
      {/* EDP Over Time */}
      <div className="glass-card chart-container">
        <h4>📊 Energy-Delay Product (EDP)</h4>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={edpData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="tick" stroke="rgba(255,255,255,0.2)" />
            <YAxis stroke="rgba(255,255,255,0.2)" />
            <Tooltip contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }} />
            <Line type="monotone" dataKey="edp" stroke="#8b5cf6" strokeWidth={2} dot={false} name="EDP" />
            <Line type="monotone" dataKey="energy" stroke="#06b6d4" strokeWidth={1.5} dot={false} name="Energy" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Battery Levels */}
      <div className="glass-card chart-container">
        <h4>🔋 Edge Node Battery Levels</h4>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={batteryData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="tick" stroke="rgba(255,255,255,0.2)" />
            <YAxis domain={[0, 100]} stroke="rgba(255,255,255,0.2)" />
            <Tooltip contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }} />
            <Legend />
            {edgeNodes.map((n, i) => (
              <Line key={n.id} type="monotone" dataKey={n.id} stroke={COLORS[i % COLORS.length]}
                strokeWidth={2} dot={false} name={n.id} />
            ))}
            {/* 30% DRAINING threshold */}
            <Line type="monotone" dataKey={() => 30} stroke="rgba(249,115,22,0.4)"
              strokeDasharray="5 5" strokeWidth={1} dot={false} name="DRAIN (30%)" />
            {/* 15% FAILED threshold */}
            <Line type="monotone" dataKey={() => 15} stroke="rgba(239,68,68,0.4)"
              strokeDasharray="5 5" strokeWidth={1} dot={false} name="FAIL (15%)" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Task Throughput */}
      <div className="glass-card chart-container">
        <h4>📈 Task Throughput per Epoch</h4>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={energyData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="tick" stroke="rgba(255,255,255,0.2)" />
            <YAxis stroke="rgba(255,255,255,0.2)" />
            <Tooltip contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }} />
            <Legend />
            <Bar dataKey="completed" fill="#10b981" name="Completed" />
            <Bar dataKey="dropped" fill="#f43f5e" name="Dropped" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Cumulative Energy */}
      <div className="glass-card chart-container">
        <h4>⚡ Cumulative Energy & Delay</h4>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={edpData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="tick" stroke="rgba(255,255,255,0.2)" />
            <YAxis stroke="rgba(255,255,255,0.2)" />
            <Tooltip contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }} />
            <Legend />
            <Area type="monotone" dataKey="energy" stroke="#06b6d4" fill="rgba(6,182,212,0.15)"
              strokeWidth={2} name="Total Energy" />
            <Area type="monotone" dataKey="delay" stroke="#f59e0b" fill="rgba(245,158,11,0.15)"
              strokeWidth={2} name="Avg Delay" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
