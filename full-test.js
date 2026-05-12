/**
 * Comprehensive WEAS Simulation Test Suite
 * Tests everything from the system design document (pdc-assn2-2.pdf)
 */
import { createEngine } from './src/simulation/engine.js';
import { amdahlSpeedup, gustafsonSpeedup, messageComplexity } from './src/simulation/metrics.js';
import { createPRNG } from './src/simulation/prng.js';

// ═══════════════════════════════════════════════════
// TEST 1: 3-Way Scheduler Comparison (500 ticks, 10 nodes)
// ═══════════════════════════════════════════════════
console.log('═══════════════════════════════════════════════════');
console.log('TEST 1: 3-Way Scheduler Comparison (WEAS vs RR vs MinMin)');
console.log('═══════════════════════════════════════════════════');

const baseConfig = { seed: 42, numEdge: 3, numFog: 4, numCloud: 3, lambda: 15, maxTicks: 500 };

function runFull(alg) {
  const engine = createEngine({ ...baseConfig, algorithm: alg });
  while (!engine.isComplete) engine.step();
  const s = engine.getState();
  const m = s.metrics;
  const len = m.edpHistory.length;
  const finalEDP = len > 0 ? m.edpHistory[len - 1] : { edp: 0, energy: 0, delay: 0 };
  return {
    totalTasks: m.tasksSubmitted, completed: m.tasksCompleted, dropped: m.tasksDropped,
    migrated: m.tasksMigrated, totalEnergy: m.totalEnergy, avgDelay: finalEDP.delay,
    edp: finalEDP.edp, ttfnf: m.firstNodeFailureTick,
    heartbeats: m.heartbeats, assignments: m.taskAssignments, results: m.taskResults,
    drainAlerts: m.drainAlerts, totalMessages: m.messageCount,
    nodes: s.nodes
  };
}

const r = {};
for (const alg of ['WEAS', 'RoundRobin', 'MinMin']) {
  r[alg] = runFull(alg);
  const d = r[alg];
  console.log(`\n[${alg}]`);
  console.log(`  Tasks: ${d.completed}/${d.totalTasks} completed, ${d.dropped} dropped, ${d.migrated} migrated`);
  console.log(`  Energy: ${d.totalEnergy.toFixed(2)} J | Avg Delay: ${d.avgDelay.toFixed(4)} ticks | EDP: ${d.edp.toFixed(2)} J·s`);
  console.log(`  TTFNF: ${d.ttfnf !== null ? 'Tick ' + d.ttfnf : 'NONE (no failures)'}`);
  console.log(`  Messages: ${d.totalMessages} (HB:${d.heartbeats} Assign:${d.assignments} Results:${d.results} Drain:${d.drainAlerts})`);
}

// Improvement calculations
const rrEdpImprove = ((r.RoundRobin.edp - r.WEAS.edp) / r.RoundRobin.edp * 100).toFixed(1);
const mmEdpImprove = ((r.MinMin.edp - r.WEAS.edp) / r.MinMin.edp * 100).toFixed(1);
const rrEnergyImprove = ((r.RoundRobin.totalEnergy - r.WEAS.totalEnergy) / r.RoundRobin.totalEnergy * 100).toFixed(1);
const mmEnergyImprove = ((r.MinMin.totalEnergy - r.WEAS.totalEnergy) / r.MinMin.totalEnergy * 100).toFixed(1);
console.log(`\n--- Improvement Summary ---`);
console.log(`WEAS EDP improvement over RR: ${rrEdpImprove}% | over MinMin: ${mmEdpImprove}%`);
console.log(`WEAS Energy improvement over RR: ${rrEnergyImprove}% | over MinMin: ${mmEnergyImprove}%`);

// ═══════════════════════════════════════════════════
// TEST 2: Scalability Tests (10 / 25 / 50 nodes)
// ═══════════════════════════════════════════════════
console.log('\n═══════════════════════════════════════════════════');
console.log('TEST 2: Scalability Tests (10 / 25 / 50 nodes)');
console.log('═══════════════════════════════════════════════════');

const scaleConfigs = [
  { label: '10 nodes', numEdge: 3, numFog: 4, numCloud: 3 },
  { label: '25 nodes', numEdge: 8, numFog: 10, numCloud: 7 },
  { label: '50 nodes', numEdge: 15, numFog: 20, numCloud: 15 },
];

for (const sc of scaleConfigs) {
  const engine = createEngine({ seed: 42, ...sc, lambda: 15, algorithm: 'WEAS', maxTicks: 500 });
  while (!engine.isComplete) engine.step();
  const m = engine.getState().metrics;
  const len = m.edpHistory.length;
  const finalEDP = len > 0 ? m.edpHistory[len - 1] : { edp: 0, delay: 0 };
  console.log(`[${sc.label}] Completed: ${m.tasksCompleted}/${m.tasksSubmitted} | Energy: ${m.totalEnergy.toFixed(2)} J | EDP: ${finalEDP.edp.toFixed(2)} | TTFNF: ${m.firstNodeFailureTick !== null ? 'Tick ' + m.firstNodeFailureTick : 'NONE'}`);
}

// ═══════════════════════════════════════════════════
// TEST 3: Failure Injection (kill 2 nodes mid-run)
// ═══════════════════════════════════════════════════
console.log('\n═══════════════════════════════════════════════════');
console.log('TEST 3: Failure Injection — Kill 2 Nodes at Tick 200');
console.log('═══════════════════════════════════════════════════');

const killEngine = createEngine({ ...baseConfig, algorithm: 'WEAS' });
while (!killEngine.isComplete) {
  killEngine.step();
  if (killEngine.currentTick === 200) {
    killEngine.killNode('FOG-3');
    killEngine.killNode('FOG-4');
    console.log('  [Tick 200] Killed FOG-3 and FOG-4');
  }
}
const km = killEngine.getState().metrics;
const kLen = km.edpHistory.length;
const kEdp = kLen > 0 ? km.edpHistory[kLen - 1] : { edp: 0, delay: 0 };
console.log(`  After injection: Completed ${km.tasksCompleted}/${km.tasksSubmitted} | Dropped: ${km.tasksDropped} | EDP: ${kEdp.edp.toFixed(2)} | Migrated: ${km.tasksMigrated}`);

// ═══════════════════════════════════════════════════
// TEST 4: Weight Sensitivity Analysis (9 configs)
// ═══════════════════════════════════════════════════
console.log('\n═══════════════════════════════════════════════════');
console.log('TEST 4: WEAS Weight Sensitivity Analysis (9 configs)');
console.log('═══════════════════════════════════════════════════');

const weightConfigs = [
  { label: 'Default',           weights: { alpha: 0.35, beta: 0.25, gamma: 0.25, delta: 0.15 } },
  { label: 'Energy-heavy',      weights: { alpha: 0.50, beta: 0.30, gamma: 0.10, delta: 0.10 } },
  { label: 'Battery-heavy',     weights: { alpha: 0.20, beta: 0.10, gamma: 0.55, delta: 0.15 } },
  { label: 'Latency-heavy',     weights: { alpha: 0.15, beta: 0.10, gamma: 0.15, delta: 0.60 } },
  { label: 'Balanced',          weights: { alpha: 0.25, beta: 0.25, gamma: 0.25, delta: 0.25 } },
  { label: 'Comp-only',         weights: { alpha: 0.70, beta: 0.10, gamma: 0.10, delta: 0.10 } },
  { label: 'Comm-heavy',        weights: { alpha: 0.10, beta: 0.60, gamma: 0.15, delta: 0.15 } },
  { label: 'No-battery-pen',    weights: { alpha: 0.40, beta: 0.30, gamma: 0.00, delta: 0.30 } },
  { label: 'Max-battery-pen',   weights: { alpha: 0.10, beta: 0.10, gamma: 0.70, delta: 0.10 } },
];

console.log('Config              | Energy (J)     | EDP            | TTFNF   | Completed');
console.log('-'.repeat(85));
for (const wc of weightConfigs) {
  const engine = createEngine({ ...baseConfig, algorithm: 'WEAS', weights: wc.weights });
  while (!engine.isComplete) engine.step();
  const m = engine.getState().metrics;
  const len = m.edpHistory.length;
  const edp = len > 0 ? m.edpHistory[len - 1].edp : 0;
  const ttfnf = m.firstNodeFailureTick !== null ? `Tick ${m.firstNodeFailureTick}` : 'NONE';
  console.log(`${wc.label.padEnd(20)}| ${m.totalEnergy.toFixed(2).padStart(14)} | ${edp.toFixed(2).padStart(14)} | ${ttfnf.padStart(7)} | ${m.tasksCompleted}/${m.tasksSubmitted}`);
}

// ═══════════════════════════════════════════════════
// TEST 5: Theoretical Verification (Amdahl / Gustafson / Message Complexity)
// ═══════════════════════════════════════════════════
console.log('\n═══════════════════════════════════════════════════');
console.log('TEST 5: Theoretical Verification (§7)');
console.log('═══════════════════════════════════════════════════');

const s = 0.12;
for (const N of [10, 25, 50]) {
  console.log(`N=${N}: Amdahl=${amdahlSpeedup(N, s).toFixed(2)}x | Gustafson=${gustafsonSpeedup(N, s).toFixed(2)}x`);
}
console.log(`Max Amdahl (N→∞) = ${(1/s).toFixed(2)}x`);

const msgCx = messageComplexity(15, 10);
console.log(`Message Complexity (T=15,N=10): Total=${msgCx.total} | Complexity=${msgCx.complexity}`);

// ═══════════════════════════════════════════════════
// TEST 6: Reproducibility Check (seed = 42)
// ═══════════════════════════════════════════════════
console.log('\n═══════════════════════════════════════════════════');
console.log('TEST 6: Reproducibility Check (seed = 42, 3 runs)');
console.log('═══════════════════════════════════════════════════');

const repResults = [];
for (let run = 0; run < 3; run++) {
  const engine = createEngine({ ...baseConfig, algorithm: 'WEAS' });
  while (!engine.isComplete) engine.step();
  const m = engine.getState().metrics;
  const len = m.edpHistory.length;
  repResults.push({ energy: m.totalEnergy, edp: len > 0 ? m.edpHistory[len - 1].edp : 0, completed: m.tasksCompleted });
}
const allMatch = repResults.every(r2 => r2.energy === repResults[0].energy && r2.edp === repResults[0].edp);
console.log(`Run 1: Energy=${repResults[0].energy.toFixed(2)} EDP=${repResults[0].edp.toFixed(2)}`);
console.log(`Run 2: Energy=${repResults[1].energy.toFixed(2)} EDP=${repResults[1].edp.toFixed(2)}`);
console.log(`Run 3: Energy=${repResults[2].energy.toFixed(2)} EDP=${repResults[2].edp.toFixed(2)}`);
console.log(`Reproducibility: ${allMatch ? '✅ ALL IDENTICAL — seed=42 determinism confirmed' : '❌ MISMATCH'}`);

// ═══════════════════════════════════════════════════
// TEST 7: Node State Machine & Battery Data
// ═══════════════════════════════════════════════════
console.log('\n═══════════════════════════════════════════════════');
console.log('TEST 7: Per-Node Final State & Battery');
console.log('═══════════════════════════════════════════════════');

const weasNodes = r.WEAS.nodes;
for (const n of weasNodes) {
  console.log(`  ${n.id.padEnd(10)} | State: ${n.state.padEnd(8)} | Battery: ${n.hasBattery ? n.battery_pct.toFixed(1) + '%' : 'N/A'.padStart(6)} | CPU: ${n.cpu_util.toFixed(1)}% | Queue: ${n.queue_depth} | Done: ${n.tasksCompleted} | Energy: ${n.totalEnergyUsed.toFixed(2)} J`);
}

console.log('\n═══════════════════════════════════════════════════');
console.log('ALL TESTS COMPLETE');
console.log('═══════════════════════════════════════════════════');
