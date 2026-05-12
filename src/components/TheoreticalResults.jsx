import React from 'react';
import { amdahlSpeedup, gustafsonSpeedup, messageComplexity } from '../simulation/metrics.js';

export default function TheoreticalResults({ metrics, config }) {
  const N = config.numEdge + config.numFog + config.numCloud;
  const s = 0.12; // Sequential fraction from §7
  const amdahl = amdahlSpeedup(N, s);
  const gustafson = gustafsonSpeedup(N, s);
  const T = metrics.tasksCompleted || 0;
  const msgCx = messageComplexity(T > 0 ? Math.ceil(T / Math.max(1, metrics.tickHistory?.length || 1)) : 10, N);
  const avgDelay = metrics.tasksCompleted > 0 ? (metrics.totalLatency / metrics.tasksCompleted).toFixed(2) : '—';
  const edp = metrics.edpHistory?.length > 0 ? metrics.edpHistory[metrics.edpHistory.length - 1].edp.toFixed(2) : '—';

  return (
    <div>
      {/* Summary Stats */}
      <div className="summary-stats" style={{ marginBottom: 16 }}>
        <div className="summary-stat">
          <div className="stat-number">{metrics.tasksCompleted}</div>
          <div className="stat-label">Tasks Completed</div>
        </div>
        <div className="summary-stat">
          <div className="stat-number" style={{ color: 'var(--accent-rose)' }}>{metrics.tasksDropped}</div>
          <div className="stat-label">Tasks Dropped</div>
        </div>
        <div className="summary-stat">
          <div className="stat-number">{edp}</div>
          <div className="stat-label">Final EDP</div>
        </div>
        <div className="summary-stat">
          <div className="stat-number">{avgDelay}</div>
          <div className="stat-label">Avg Delay (ticks)</div>
        </div>
        <div className="summary-stat">
          <div className="stat-number">{metrics.totalEnergy.toFixed(1)}</div>
          <div className="stat-label">Total Energy (J)</div>
        </div>
        <div className="summary-stat">
          <div className="stat-number" style={{ color: 'var(--accent-amber)' }}>
            {metrics.firstNodeFailureTick !== null ? `t=${metrics.firstNodeFailureTick}` : '—'}
          </div>
          <div className="stat-label">TTFNF</div>
        </div>
      </div>

      <div className="theory-grid">
        {/* Amdahl's Law */}
        <div className="theory-card">
          <h4>Amdahl's Law (§7)</h4>
          <div className="theory-formula">
            S(N) = 1 / (s + (1−s)/N)
          </div>
          <div className="theory-formula">
            S({N}) = 1 / ({s} + {(1-s).toFixed(2)}/{N}) = <strong>{amdahl.toFixed(2)}×</strong>
          </div>
          <div className="theory-result">{amdahl.toFixed(2)}×</div>
          <div style={{ textAlign: 'center', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            Max theoretical = 1/{s} = {(1/s).toFixed(2)}×
          </div>
        </div>

        {/* Gustafson's Law */}
        <div className="theory-card">
          <h4>Gustafson's Law (§7)</h4>
          <div className="theory-formula">
            S(N) = N − s × (N − 1)
          </div>
          <div className="theory-formula">
            S({N}) = {N} − {s} × ({N}−1) = <strong>{gustafson.toFixed(2)}×</strong>
          </div>
          <div className="theory-result">{gustafson.toFixed(2)}×</div>
          <div style={{ textAlign: 'center', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            Scaled speedup with fixed serial overhead
          </div>
        </div>

        {/* Message Complexity */}
        <div className="theory-card">
          <h4>Message Complexity (§7)</h4>
          <table className="theory-table">
            <thead>
              <tr>
                <th>Message Class</th>
                <th>Count</th>
                <th>Complexity</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Heartbeats</td><td>{msgCx.heartbeats}</td><td>O(N)</td></tr>
              <tr><td>Task Assignments</td><td>{msgCx.taskAssignments}</td><td>O(T)</td></tr>
              <tr><td>Task Results</td><td>{msgCx.taskResults}</td><td>O(T)</td></tr>
              <tr><td>NCT Refresh</td><td>{msgCx.nctRefresh}</td><td>O(1)</td></tr>
              <tr style={{ fontWeight: 600 }}>
                <td>Total</td><td>{msgCx.total}</td><td>{msgCx.complexity}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Actual Messages */}
        <div className="theory-card">
          <h4>Actual Message Counts</h4>
          <table className="theory-table">
            <thead>
              <tr><th>Type</th><th>Count</th></tr>
            </thead>
            <tbody>
              <tr><td>Heartbeats</td><td>{metrics.heartbeats}</td></tr>
              <tr><td>Task Assignments</td><td>{metrics.taskAssignments}</td></tr>
              <tr><td>Task Results</td><td>{metrics.taskResults}</td></tr>
              <tr><td>Drain Alerts</td><td>{metrics.drainAlerts}</td></tr>
              <tr><td>Migrations</td><td>{metrics.tasksMigrated}</td></tr>
              <tr style={{ fontWeight: 600 }}>
                <td>Total</td><td>{metrics.messageCount}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Cost Function Reference */}
      <div className="theory-card" style={{ marginTop: 16 }}>
        <h4>WEAS Cost Function (§3)</h4>
        <div className="theory-formula" style={{ fontSize: '0.85rem' }}>
          C(t, n) = α·E_comp + β·E_comm + γ·(1 − battery_pct) + δ·latency
        </div>
        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 8 }}>
          <div>• <strong>E_comp</strong> = task_MIPS × power_per_mips(n)</div>
          <div>• <strong>E_comm</strong> = data_size / bandwidth × P_tx</div>
          <div>• <strong>(1 − battery_pct)</strong> — penalizes low-battery nodes</div>
          <div>• <strong>latency</strong> = network_delay + queue_wait_time</div>
          <div style={{ marginTop: 6 }}>
            Current weights: α={config.weights.alpha}, β={config.weights.beta}, γ={config.weights.gamma}, δ={config.weights.delta}
          </div>
        </div>
        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 10 }}>
          <strong>Hard Constraints</strong> (node eliminated if any fail):
          <div>• battery_pct {'<'} 15% — node is close to dying</div>
          <div>• cpu_util ≥ 90% — node is overloaded</div>
          <div>• last_heartbeat {'>'} 5s ago — node may be unreachable</div>
        </div>
      </div>
    </div>
  );
}
