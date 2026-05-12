import React from 'react';

export default function NCTTable({ nodes, currentTick }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="nct-table">
        <thead>
          <tr>
            <th>Node ID</th>
            <th>Type</th>
            <th>State</th>
            <th>Battery %</th>
            <th>CPU Util %</th>
            <th>Power/MIPS</th>
            <th>BW (Mbps)</th>
            <th>Queue</th>
            <th>Last HB</th>
            <th>HB Age</th>
          </tr>
        </thead>
        <tbody>
          {nodes.map(node => {
            const hbAge = currentTick - node.last_heartbeat;
            return (
              <tr key={node.id}>
                <td>{node.id}</td>
                <td><span className={`node-type-badge ${node.type}`}>{node.type}</span></td>
                <td><span className={`state-badge ${node.state}`}>{node.state}</span></td>
                <td className={
                  !node.hasBattery ? '' :
                  node.battery_pct < 15 ? 'cell-danger' :
                  node.battery_pct < 30 ? 'cell-warn' : 'cell-ok'
                }>
                  {node.hasBattery ? `${node.battery_pct.toFixed(1)}%` : '∞ (Grid)'}
                </td>
                <td className={node.cpu_util >= 90 ? 'cell-danger' : node.cpu_util >= 70 ? 'cell-warn' : ''}>
                  {node.cpu_util.toFixed(1)}%
                </td>
                <td>{node.power_per_mips.toFixed(3)}</td>
                <td>{node.net_bw_mbps.toFixed(1)}</td>
                <td>{node.queue_depth}</td>
                <td>t={node.last_heartbeat}</td>
                <td className={hbAge > 5 ? 'cell-danger' : hbAge > 3 ? 'cell-warn' : ''}>
                  {hbAge}s
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
