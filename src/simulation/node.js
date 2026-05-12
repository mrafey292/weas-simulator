/**
 * Node Model & State Machine
 *
 * Implements the 4-state machine from §6 of the system design:
 *   HEALTHY → SUSPECT → FAILED
 *   HEALTHY → DRAINING → FAILED
 *
 * Node types: EDGE (Layer 0), FOG (Layer 1), CLOUD (Layer 2)
 *
 * NCT fields (§2):
 *   battery_pct, cpu_util, power_per_mips, net_bw_mbps, queue_depth, last_heartbeat
 */

// --- Constants ---
export const NODE_TYPES = {
  EDGE: 'EDGE',
  FOG: 'FOG',
  CLOUD: 'CLOUD',
};

export const NODE_STATES = {
  HEALTHY: 'HEALTHY',
  SUSPECT: 'SUSPECT',
  DRAINING: 'DRAINING',
  FAILED: 'FAILED',
};

// Layer mapping
const LAYER_MAP = {
  [NODE_TYPES.EDGE]: 0,
  [NODE_TYPES.FOG]: 1,
  [NODE_TYPES.CLOUD]: 2,
};

// Default node specs by type
const NODE_SPECS = {
  [NODE_TYPES.EDGE]: {
    maxCpu: 100,           // % capacity
    basePowerPerMips: 0.5, // Watts per MIPS
    baseBandwidth: 10,     // Mbps
    batteryCapacity: 100,  // % (3000 mAh @ 3.7V mapped to 0-100%)
    hasBattery: true,
    networkDelay: 5,       // ms base latency
    maxQueueSize: 10,
    mipsCapacity: 2000,    // Max MIPS this node can handle
  },
  [NODE_TYPES.FOG]: {
    maxCpu: 100,
    basePowerPerMips: 0.3,
    baseBandwidth: 50,
    batteryCapacity: 100,
    hasBattery: false,
    networkDelay: 10,
    maxQueueSize: 25,
    mipsCapacity: 5000,
  },
  [NODE_TYPES.CLOUD]: {
    maxCpu: 100,
    basePowerPerMips: 0.2,
    baseBandwidth: 100,
    batteryCapacity: 100,
    hasBattery: false,
    networkDelay: 50,
    maxQueueSize: 100,
    mipsCapacity: 20000,
  },
};

let nodeIdCounter = 0;

export function createNode(type, prng) {
  const specs = NODE_SPECS[type];
  const id = `${type}-${nodeIdCounter++}`;

  return {
    id,
    type,
    layer: LAYER_MAP[type],
    state: NODE_STATES.HEALTHY,

    // NCT fields
    battery_pct: specs.hasBattery ? 100 : 100, // 100% for all; only edge drains
    cpu_util: prng.uniform(5, 20),             // Start with some baseline load
    power_per_mips: specs.basePowerPerMips * prng.uniform(0.9, 1.1),
    net_bw_mbps: specs.baseBandwidth * prng.uniform(0.8, 1.2),
    queue_depth: 0,
    last_heartbeat: 0, // Simulation tick of last heartbeat

    // Internal state
    hasBattery: specs.hasBattery,
    maxQueueSize: specs.maxQueueSize,
    mipsCapacity: specs.mipsCapacity,
    networkDelay: specs.networkDelay,
    batteryDrainRate: specs.hasBattery ? prng.uniform(0.3, 0.7) : 0, // % per tick per task
    baseBatteryDrain: specs.hasBattery ? prng.uniform(0.05, 0.15) : 0, // Idle drain
    taskQueue: [],       // Tasks currently being processed
    totalEnergyUsed: 0,
    tasksCompleted: 0,
    tasksDropped: 0,
    isManuallyKilled: false,

    // Specs reference
    specs,
  };
}

/**
 * Reset the node ID counter (for new simulations)
 */
export function resetNodeIdCounter() {
  nodeIdCounter = 0;
}

/**
 * Update node state each tick.
 * Returns an array of events/messages generated.
 */
export function tickNode(node, currentTick, prng) {
  const events = [];

  // If manually killed, stay FAILED
  if (node.isManuallyKilled) {
    node.state = NODE_STATES.FAILED;
    return events;
  }

  // --- Battery drain (edge nodes only) ---
  if (node.hasBattery && node.state !== NODE_STATES.FAILED) {
    const taskDrain = node.taskQueue.length * node.batteryDrainRate;
    const totalDrain = node.baseBatteryDrain + taskDrain;
    node.battery_pct = Math.max(0, node.battery_pct - totalDrain);
  }

  // --- Process tasks in queue ---
  const completed = [];
  for (let i = node.taskQueue.length - 1; i >= 0; i--) {
    const task = node.taskQueue[i];
    task.remainingTicks--;
    if (task.remainingTicks <= 0) {
      completed.push(task);
      node.taskQueue.splice(i, 1);
      node.tasksCompleted++;

      // Energy consumed for this task
      const energy = task.mips * node.power_per_mips;
      node.totalEnergyUsed += energy;

      events.push({
        type: 'TASK_RESULT',
        direction: 'Node → Controller',
        protocol: 'TCP / gRPC',
        nodeId: node.id,
        taskId: task.id,
        energy,
        completionTick: currentTick,
        latency: currentTick - task.submitTick,
      });
    }
  }

  // --- Update NCT fields ---
  node.queue_depth = node.taskQueue.length;
  node.cpu_util = Math.min(95, (node.taskQueue.length / Math.max(1, node.maxQueueSize)) * 100 + prng.uniform(-3, 3));
  node.cpu_util = Math.max(0, node.cpu_util);

  // Update power_per_mips with some noise every 5 ticks
  if (currentTick % 5 === 0) {
    node.power_per_mips = node.specs.basePowerPerMips * prng.uniform(0.85, 1.15);
    // Thermal throttling: if CPU is high, power_per_mips increases
    if (node.cpu_util > 80) {
      node.power_per_mips *= 1.5;
    }
    node.net_bw_mbps = node.specs.baseBandwidth * prng.uniform(0.7, 1.3);
  }

  // --- Heartbeat (every 2 ticks) ---
  if (currentTick % 2 === 0 && node.state !== NODE_STATES.FAILED) {
    node.last_heartbeat = currentTick;
    events.push({
      type: 'HEARTBEAT',
      direction: 'Node → Controller',
      protocol: 'UDP',
      nodeId: node.id,
      battery_pct: node.battery_pct,
      cpu_util: node.cpu_util,
      queue_depth: node.queue_depth,
      tick: currentTick,
    });
  }

  // --- State machine transitions ---
  const heartbeatAge = currentTick - node.last_heartbeat;

  // FAILED: battery = 0% OR heartbeat timeout > 5s
  if ((node.hasBattery && node.battery_pct <= 0) || heartbeatAge > 5) {
    if (node.state !== NODE_STATES.FAILED) {
      // Re-queue dropped tasks
      for (const task of node.taskQueue) {
        task.requeued = true;
        events.push({
          type: 'TASK_REQUEUE',
          direction: 'Controller',
          protocol: 'Internal',
          nodeId: node.id,
          taskId: task.id,
          reason: node.battery_pct <= 0 ? 'Battery exhaustion' : 'Heartbeat timeout',
        });
        node.tasksDropped++;
      }
      node.taskQueue = [];
      node.queue_depth = 0;
      node.state = NODE_STATES.FAILED;
    }
    return events;
  }

  // DRAINING: battery < 30% (edge only)
  if (node.hasBattery && node.battery_pct < 30 && node.battery_pct > 0 && node.state !== NODE_STATES.FAILED) {
    if (node.state !== NODE_STATES.DRAINING) {
      node.state = NODE_STATES.DRAINING;
      events.push({
        type: 'DRAIN_ALERT',
        direction: 'Node → Controller',
        protocol: 'TCP / gRPC (urgent)',
        nodeId: node.id,
        battery_pct: node.battery_pct,
        tick: currentTick,
      });
    }
    return events;
  }

  // SUSPECT: heartbeat gap > 3s
  if (heartbeatAge > 3) {
    node.state = NODE_STATES.SUSPECT;
    return events;
  }

  // HEALTHY: default
  if (node.state !== NODE_STATES.DRAINING) {
    node.state = NODE_STATES.HEALTHY;
  }

  return events;
}

/**
 * Assign a task to a node.
 * Returns the execution time estimate in ticks.
 */
export function assignTask(node, task, currentTick) {
  const executionTicks = Math.max(1, Math.ceil(task.mips / node.mipsCapacity * 5));
  const queuedTask = {
    ...task,
    assignedTo: node.id,
    assignTick: currentTick,
    remainingTicks: executionTicks,
  };
  node.taskQueue.push(queuedTask);
  node.queue_depth = node.taskQueue.length;
  return executionTicks;
}

/**
 * Migrate tasks from a draining node to target nodes.
 */
export function migrateTasks(drainingNode, targetNodes, currentTick) {
  const events = [];
  const tasks = [...drainingNode.taskQueue];
  drainingNode.taskQueue = [];
  drainingNode.queue_depth = 0;

  for (const task of tasks) {
    // Pick the target with the least queue depth
    const target = targetNodes.reduce((best, n) =>
      n.queue_depth < best.queue_depth ? n : best
    , targetNodes[0]);

    if (target) {
      assignTask(target, { ...task, migrated: true }, currentTick);
      events.push({
        type: 'TASK_MIGRATE',
        direction: 'Controller → Node',
        protocol: 'TCP / gRPC',
        fromNode: drainingNode.id,
        toNode: target.id,
        taskId: task.id,
      });
    }
  }
  return events;
}
