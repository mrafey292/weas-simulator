/**
 * Simulation Engine — Discrete Event Simulation
 * Main tick loop: generate tasks → run scheduler → execute → update states → emit metrics
 */

import { createPRNG } from './prng.js';
import { createNode, resetNodeIdCounter, tickNode, assignTask, migrateTasks, NODE_TYPES, NODE_STATES } from './node.js';
import { schedule, resetRoundRobin } from './scheduler.js';
import { generateTasks, resetTaskIdCounter } from './taskGenerator.js';
import { createMetrics, recordTick } from './metrics.js';

export function createEngine(config = {}) {
  const {
    seed = 42,
    numEdge = 3,
    numFog = 4,
    numCloud = 3,
    lambda = 15,
    algorithm = 'WEAS',
    weights = { alpha: 0.35, beta: 0.25, gamma: 0.25, delta: 0.15 },
    maxTicks = 500,
  } = config;

  let prng = createPRNG(seed);
  let nodes = [];
  let metrics = createMetrics();
  let currentTick = 0;
  let allEvents = [];
  let recentEvents = [];
  let pendingRequeue = [];
  let running = false;
  let tickCallback = null;

  function init() {
    prng = createPRNG(seed);
    resetNodeIdCounter();
    resetTaskIdCounter();
    resetRoundRobin();
    nodes = [];
    metrics = createMetrics();
    currentTick = 0;
    allEvents = [];
    recentEvents = [];
    pendingRequeue = [];

    // Create nodes
    for (let i = 0; i < numEdge; i++) nodes.push(createNode(NODE_TYPES.EDGE, prng));
    for (let i = 0; i < numFog; i++) nodes.push(createNode(NODE_TYPES.FOG, prng));
    for (let i = 0; i < numCloud; i++) nodes.push(createNode(NODE_TYPES.CLOUD, prng));
  }

  function step() {
    if (currentTick >= maxTicks) return false;
    currentTick++;
    const tickEvents = [];

    // 1. Generate tasks (Poisson arrivals)
    const newTasks = generateTasks(prng, lambda, currentTick);

    // Add re-queued tasks from previous failures
    const requeuedTasks = pendingRequeue.splice(0);
    const allTasks = [...newTasks, ...requeuedTasks];

    // 2. Submit events
    for (const task of allTasks) {
      tickEvents.push({
        type: 'TASK_SUBMIT',
        direction: 'Client → Controller',
        protocol: 'TCP / gRPC',
        taskId: task.id,
        mips: task.mips,
        dataSize: task.dataSize,
        tick: currentTick,
      });
    }

    // 3. Schedule each task
    for (const task of allTasks) {
      const result = schedule(task, nodes, currentTick, algorithm, weights);
      if (result && result.node) {
        assignTask(result.node, task, currentTick);
        tickEvents.push({
          type: 'TASK_ASSIGN',
          direction: 'Controller → Node',
          protocol: 'TCP / gRPC',
          taskId: task.id,
          nodeId: result.node.id,
          algorithm: result.algorithm,
          escalated: result.escalated,
          tick: currentTick,
        });
      }
    }

    // 4. Tick all nodes (process tasks, update states, generate heartbeats)
    for (const node of nodes) {
      const nodeEvents = tickNode(node, currentTick, prng);
      tickEvents.push(...nodeEvents);

      // Collect re-queued tasks for next tick
      for (const evt of nodeEvents) {
        if (evt.type === 'TASK_REQUEUE') {
          pendingRequeue.push({
            id: evt.taskId,
            mips: 500,
            dataSize: 100,
            submitTick: currentTick,
            deadline: currentTick + 30,
            requeued: true,
            migrated: false,
          });
        }
      }
    }

    // 5. Proactive migration: migrate tasks from DRAINING nodes
    const drainingNodes = nodes.filter(n => n.state === NODE_STATES.DRAINING && n.taskQueue.length > 0);
    const healthyTargets = nodes.filter(n =>
      (n.type === NODE_TYPES.FOG || n.type === NODE_TYPES.CLOUD) &&
      n.state === NODE_STATES.HEALTHY
    );
    for (const dn of drainingNodes) {
      if (healthyTargets.length > 0) {
        const migrateEvents = migrateTasks(dn, healthyTargets, currentTick);
        tickEvents.push(...migrateEvents);
      }
    }

    // 6. Record metrics
    recordTick(metrics, currentTick, nodes, tickEvents, newTasks.length);

    // Store events
    recentEvents = tickEvents;
    allEvents.push(...tickEvents);

    if (tickCallback) tickCallback(getState());
    return true;
  }

  function getState() {
    return {
      tick: currentTick,
      nodes: nodes.map(n => ({ ...n, taskQueue: [...n.taskQueue] })),
      metrics: { ...metrics },
      recentEvents: [...recentEvents],
      running,
      maxTicks,
      algorithm,
    };
  }

  function killNode(nodeId) {
    const node = nodes.find(n => n.id === nodeId);
    if (node) {
      node.isManuallyKilled = true;
      node.state = NODE_STATES.FAILED;
      // Re-queue tasks
      for (const task of node.taskQueue) {
        pendingRequeue.push({ ...task, requeued: true });
      }
      node.taskQueue = [];
      node.queue_depth = 0;
    }
  }

  function onTick(cb) {
    tickCallback = cb;
  }

  init();

  return {
    init,
    step,
    getState,
    killNode,
    onTick,
    get currentTick() { return currentTick; },
    get isComplete() { return currentTick >= maxTicks; },
  };
}
