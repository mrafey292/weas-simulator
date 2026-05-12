import { createEngine } from './src/simulation/engine.js';

const algorithms = ['WEAS', 'RoundRobin', 'MinMin'];
const results = {};

function runSimulation(alg) {
  const engine = createEngine({
    seed: 42,
    numEdge: 3,
    numFog: 4,
    numCloud: 3,
    lambda: 15,
    algorithm: alg,
    maxTicks: 500,
  });

  while (!engine.isComplete) {
    engine.step();
  }

  const state = engine.getState();
  const metrics = state.metrics;
  
  // Return the final metrics
  const len = metrics.edpHistory.length;
  if (len === 0) return null;

  const finalEDP = metrics.edpHistory[len - 1];

  return {
    totalTasks: metrics.tasksSubmitted,
    completedTasks: metrics.tasksCompleted,
    totalEnergy: metrics.totalEnergy,
    avgLatency: finalEDP.delay,
    edp: finalEDP.edp,
    firstFailure: metrics.firstNodeFailureTick
  };
}

for (const alg of algorithms) {
  console.log(`Running simulation for ${alg}...`);
  const result = runSimulation(alg);
  if (result) {
    results[alg] = result;
    console.log(`[${alg}] Total Energy: ${result.totalEnergy.toFixed(2)} J`);
    console.log(`[${alg}] Avg Latency : ${result.avgLatency.toFixed(2)} s`);
    console.log(`[${alg}] EDP         : ${result.edp.toFixed(2)} J·s`);
    console.log(`[${alg}] Tasks (Comp/Tot): ${result.completedTasks} / ${result.totalTasks}`);
  } else {
    console.log(`[${alg}] Failed to get results.`);
  }
  console.log('---');
}

console.log('Simulation Results Summary:');
console.table(results);
