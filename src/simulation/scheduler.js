/**
 * Scheduling Algorithms
 *
 * Implements three schedulers from the system design:
 * 1. Round Robin — Simple cyclic assignment (baseline)
 * 2. Min-Min    — Assign smallest task to fastest node first (baseline)
 * 3. WEAS       — Weight-Based Energy-Aware Scheduler (§3)
 *
 * WEAS Cost Function:
 *   C(t, n) = α·E_comp + β·E_comm + γ·(1 − battery_pct) + δ·latency
 *
 * Hard Constraints (node eliminated if any fail):
 *   - battery_pct < 15%
 *   - cpu_util ≥ 90%
 *   - last_heartbeat > 5s ago
 */

import { NODE_STATES, NODE_TYPES } from './node.js';

// Default WEAS weights (§3)
const DEFAULT_WEIGHTS = {
  alpha: 0.35,  // E_comp weight
  beta: 0.25,   // E_comm weight
  gamma: 0.25,  // Battery penalty weight
  delta: 0.15,  // Latency weight
};

// Transmission power constant for E_comm (Watts)
const P_TX = 0.5;

/**
 * Filter nodes by hard constraints (§3).
 * Returns only nodes that pass all constraints.
 */
function applyHardConstraints(nodes, currentTick) {
  return nodes.filter(node => {
    // Must not be FAILED
    if (node.state === NODE_STATES.FAILED) return false;

    // battery_pct < 15% — node is close to dying
    if (node.hasBattery && node.battery_pct < 15) return false;

    // cpu_util ≥ 90% — node is overloaded
    if (node.cpu_util >= 90) return false;

    // last_heartbeat > 5s ago — node may be unreachable
    if (currentTick - node.last_heartbeat > 5) return false;

    // DRAINING nodes blocked from new assignments
    if (node.state === NODE_STATES.DRAINING) return false;

    // SUSPECT nodes — stop new assignments
    if (node.state === NODE_STATES.SUSPECT) return false;

    return true;
  });
}

/**
 * Find the cloud node(s) for escalation.
 */
function getCloudNodes(nodes) {
  return nodes.filter(n => n.type === NODE_TYPES.CLOUD && n.state !== NODE_STATES.FAILED);
}

// ============================================================
// 1. Round Robin Scheduler
// ============================================================

let rrIndex = 0;

export function resetRoundRobin() {
  rrIndex = 0;
}

export function scheduleRoundRobin(task, nodes, currentTick) {
  const eligible = applyHardConstraints(nodes, currentTick);

  if (eligible.length === 0) {
    // Escalate to cloud
    const cloudNodes = getCloudNodes(nodes);
    if (cloudNodes.length > 0) {
      return { node: cloudNodes[0], escalated: true, algorithm: 'RoundRobin' };
    }
    return null; // No node available at all
  }

  const node = eligible[rrIndex % eligible.length];
  rrIndex++;
  return { node, escalated: false, algorithm: 'RoundRobin' };
}

// ============================================================
// 2. Min-Min Scheduler
// ============================================================

export function scheduleMinMin(task, nodes, currentTick) {
  const eligible = applyHardConstraints(nodes, currentTick);

  if (eligible.length === 0) {
    const cloudNodes = getCloudNodes(nodes);
    if (cloudNodes.length > 0) {
      return { node: cloudNodes[0], escalated: true, algorithm: 'MinMin' };
    }
    return null;
  }

  // Min-Min: for a given task, pick the node that gives the minimum completion time
  // Completion time = execution time + queue wait time
  let bestNode = null;
  let bestTime = Infinity;

  for (const node of eligible) {
    const executionTime = task.mips / node.mipsCapacity * 5; // ticks
    const queueWait = node.queue_depth * 2; // estimate 2 ticks per queued task
    const totalTime = executionTime + queueWait + node.networkDelay / 10;

    if (totalTime < bestTime) {
      bestTime = totalTime;
      bestNode = node;
    }
  }

  return { node: bestNode, escalated: false, algorithm: 'MinMin' };
}

// ============================================================
// 3. WEAS Scheduler (§3)
// ============================================================

/**
 * Compute WEAS cost for assigning task t to node n.
 *
 * C(t, n) = α·E_comp + β·E_comm + γ·(1 − battery_pct) + δ·latency
 *
 * Where:
 *   E_comp = task_MIPS × power_per_mips(n)
 *   E_comm = data_size / bandwidth × P_tx
 *   (1 − battery_pct) — penalizes low-battery nodes
 *   latency = network_delay + queue_wait_time
 */
function computeWEASCost(task, node, weights) {
  const { alpha, beta, gamma, delta } = weights;

  // E_comp: computation energy
  const E_comp = task.mips * node.power_per_mips;

  // E_comm: communication energy
  // data_size in KB, bandwidth in Mbps → convert to seconds
  const transferTime = (task.dataSize / 1024) / node.net_bw_mbps; // seconds
  const E_comm = transferTime * P_TX;

  // Battery penalty: (1 - battery_pct/100)
  // For non-battery nodes (fog/cloud), battery is always 100%, penalty = 0
  const batteryPenalty = 1 - (node.battery_pct / 100);

  // Latency: network delay (ms→s) + queue wait time (ticks as proxy)
  const latency = (node.networkDelay / 1000) + (node.queue_depth * 0.5);

  // Normalize factors to prevent one dominating
  const E_comp_norm = E_comp / 10000;     // Normalize by typical max
  const E_comm_norm = E_comm / 1;          // Already small
  const latency_norm = latency / 5;        // Normalize

  const cost = alpha * E_comp_norm +
               beta * E_comm_norm +
               gamma * batteryPenalty +
               delta * latency_norm;

  return {
    cost,
    E_comp,
    E_comm,
    batteryPenalty,
    latency,
  };
}

export function scheduleWEAS(task, nodes, currentTick, weights = DEFAULT_WEIGHTS) {
  const eligible = applyHardConstraints(nodes, currentTick);

  if (eligible.length === 0) {
    // Escalate to cloud (§3: "If no valid node exists, the task escalates to the cloud")
    const cloudNodes = getCloudNodes(nodes);
    if (cloudNodes.length > 0) {
      return { node: cloudNodes[0], escalated: true, algorithm: 'WEAS', costBreakdown: null };
    }
    return null;
  }

  let bestNode = null;
  let bestCost = Infinity;
  let bestBreakdown = null;

  for (const node of eligible) {
    const result = computeWEASCost(task, node, weights);

    if (result.cost < bestCost) {
      bestCost = result.cost;
      bestNode = node;
      bestBreakdown = result;
    }
  }

  return {
    node: bestNode,
    escalated: false,
    algorithm: 'WEAS',
    cost: bestCost,
    costBreakdown: bestBreakdown,
  };
}

/**
 * Main scheduling function — dispatches to the selected algorithm.
 */
export function schedule(task, nodes, currentTick, algorithm = 'WEAS', weights = DEFAULT_WEIGHTS) {
  switch (algorithm) {
    case 'RoundRobin':
      return scheduleRoundRobin(task, nodes, currentTick);
    case 'MinMin':
      return scheduleMinMin(task, nodes, currentTick);
    case 'WEAS':
      return scheduleWEAS(task, nodes, currentTick, weights);
    default:
      return scheduleWEAS(task, nodes, currentTick, weights);
  }
}
