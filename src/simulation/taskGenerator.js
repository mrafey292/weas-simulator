/**
 * Task Generator — Poisson Arrivals
 * Task MIPS: 100–10,000 | Data: 1 KB–1 MB | Poisson(λ=10–50)
 */

let taskIdCounter = 0;

export function resetTaskIdCounter() {
  taskIdCounter = 0;
}

export function generateTasks(prng, lambda, currentTick) {
  const numTasks = prng.poisson(lambda);
  const tasks = [];
  for (let i = 0; i < numTasks; i++) {
    tasks.push({
      id: `T-${taskIdCounter++}`,
      mips: prng.randInt(100, 10000),
      dataSize: prng.randInt(1, 1024),
      submitTick: currentTick,
      deadline: currentTick + prng.randInt(10, 50),
      requeued: false,
      migrated: false,
      assignedTo: null,
      assignTick: null,
      completedTick: null,
      energy: 0,
    });
  }
  return tasks;
}
