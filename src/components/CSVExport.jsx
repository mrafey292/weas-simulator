import React from 'react';
import Papa from 'papaparse';

export default function CSVExport({ metrics, nodes }) {
  const downloadCSV = (data, filename) => {
    const csv = Papa.unparse(data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportEDP = () => {
    const data = (metrics.edpHistory || []).map(e => ({
      Tick: e.tick, EDP: e.edp.toFixed(4), TotalEnergy: e.energy.toFixed(4), AvgDelay: e.delay.toFixed(4)
    }));
    downloadCSV(data, 'weas_edp_results.csv');
  };

  const exportBattery = () => {
    const rows = [];
    const history = metrics.batteryHistory || {};
    for (const [nodeId, entries] of Object.entries(history)) {
      for (const e of entries) {
        rows.push({ NodeID: nodeId, Tick: e.tick, BatteryPct: e.battery.toFixed(2) });
      }
    }
    downloadCSV(rows, 'weas_battery_traces.csv');
  };

  const exportNodes = () => {
    const data = nodes.map(n => ({
      NodeID: n.id, Type: n.type, State: n.state,
      Battery: n.hasBattery ? n.battery_pct.toFixed(2) : 'N/A',
      CPU: n.cpu_util.toFixed(2), PowerPerMIPS: n.power_per_mips.toFixed(4),
      Bandwidth: n.net_bw_mbps.toFixed(2), QueueDepth: n.queue_depth,
      TasksCompleted: n.tasksCompleted, TotalEnergy: n.totalEnergyUsed.toFixed(4)
    }));
    downloadCSV(data, 'weas_node_summary.csv');
  };

  const exportSummary = () => {
    const data = [{
      TasksSubmitted: metrics.tasksSubmitted,
      TasksCompleted: metrics.tasksCompleted,
      TasksDropped: metrics.tasksDropped,
      TasksMigrated: metrics.tasksMigrated,
      TotalEnergy: metrics.totalEnergy.toFixed(4),
      AvgLatency: metrics.tasksCompleted > 0 ? (metrics.totalLatency / metrics.tasksCompleted).toFixed(4) : 0,
      FinalEDP: metrics.edpHistory?.length > 0 ? metrics.edpHistory[metrics.edpHistory.length - 1].edp.toFixed(4) : 0,
      TTFNF: metrics.firstNodeFailureTick ?? 'N/A',
      TotalMessages: metrics.messageCount,
    }];
    downloadCSV(data, 'weas_summary.csv');
  };

  return (
    <div className="export-section">
      <button className="btn btn-success" onClick={exportEDP}>📊 Export EDP</button>
      <button className="btn btn-success" onClick={exportBattery}>🔋 Export Battery</button>
      <button className="btn btn-success" onClick={exportNodes}>🖥 Export Nodes</button>
      <button className="btn btn-success" onClick={exportSummary}>📋 Export Summary</button>
    </div>
  );
}
