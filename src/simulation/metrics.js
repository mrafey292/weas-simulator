/**
 * Metrics Collector — tracks EDP, energy, latency, TTFNF, message counts,
 * and computes Amdahl's/Gustafson's Law speedups (§7).
 */

export function createMetrics() {
  return {
    tickHistory: [],
    totalEnergy: 0,
    totalLatency: 0,
    tasksCompleted: 0,
    tasksDropped: 0,
    tasksSubmitted: 0,
    tasksMigrated: 0,
    messageCount: 0,
    heartbeats: 0,
    taskAssignments: 0,
    taskResults: 0,
    drainAlerts: 0,
    firstNodeFailureTick: null,
    batteryHistory: {},
    edpHistory: [],
    energyByNode: {},
  };
}

export function recordTick(metrics, tick, nodes, events, tasksThisTick) {
  const tickData = {
    tick,
    totalEnergy: 0,
    avgLatency: 0,
    tasksCompleted: 0,
    tasksDropped: 0,
    tasksSubmitted: tasksThisTick,
    nodeStates: {},
    batteryLevels: {},
  };

  metrics.tasksSubmitted += tasksThisTick;

  for (const node of nodes) {
    tickData.nodeStates[node.id] = node.state;
    if (node.hasBattery) {
      tickData.batteryLevels[node.id] = node.battery_pct;
      if (!metrics.batteryHistory[node.id]) metrics.batteryHistory[node.id] = [];
      metrics.batteryHistory[node.id].push({ tick, battery: node.battery_pct });
    }
    if (!metrics.energyByNode[node.id]) metrics.energyByNode[node.id] = 0;
    metrics.energyByNode[node.id] = node.totalEnergyUsed;
  }

  for (const evt of events) {
    metrics.messageCount++;
    switch (evt.type) {
      case 'HEARTBEAT': metrics.heartbeats++; break;
      case 'TASK_ASSIGN': metrics.taskAssignments++; break;
      case 'TASK_RESULT':
        metrics.taskResults++;
        metrics.tasksCompleted++;
        tickData.tasksCompleted++;
        metrics.totalEnergy += evt.energy || 0;
        tickData.totalEnergy += evt.energy || 0;
        metrics.totalLatency += evt.latency || 0;
        break;
      case 'TASK_REQUEUE':
        metrics.tasksDropped++;
        tickData.tasksDropped++;
        break;
      case 'DRAIN_ALERT': metrics.drainAlerts++; break;
      case 'TASK_MIGRATE': metrics.tasksMigrated++; break;
    }

    if (evt.type === 'TASK_REQUEUE' || evt.type === 'TASK_RESULT') {
      const node = nodes.find(n => n.id === evt.nodeId);
      if (node && node.state === 'FAILED' && metrics.firstNodeFailureTick === null) {
        metrics.firstNodeFailureTick = tick;
      }
    }
  }

  // Check for first node failure
  if (metrics.firstNodeFailureTick === null) {
    for (const node of nodes) {
      if (node.state === 'FAILED') {
        metrics.firstNodeFailureTick = tick;
        break;
      }
    }
  }

  // EDP = Total Energy × Average Delay
  const avgDelay = metrics.tasksCompleted > 0 ? metrics.totalLatency / metrics.tasksCompleted : 0;
  const edp = metrics.totalEnergy * avgDelay;
  metrics.edpHistory.push({ tick, edp, energy: metrics.totalEnergy, delay: avgDelay });

  metrics.tickHistory.push(tickData);
}

/** Amdahl's Law: Speedup(N) = 1 / (s + (1-s)/N), s = 0.12 */
export function amdahlSpeedup(N, s = 0.12) {
  return 1 / (s + (1 - s) / N);
}

/** Gustafson's Law: Scaled Speedup(N) = N - s*(N-1), s = 0.12 */
export function gustafsonSpeedup(N, s = 0.12) {
  return N - s * (N - 1);
}

/** Message complexity per epoch: 2T + N/2 + 1 */
export function messageComplexity(T, N) {
  return {
    heartbeats: Math.ceil(N / 2),
    taskAssignments: T,
    taskResults: T,
    nctRefresh: 1,
    total: 2 * T + Math.ceil(N / 2) + 1,
    complexity: 'O(T + N)',
  };
}
