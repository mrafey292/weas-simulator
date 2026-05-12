/**
 * Deterministic PRNG — Mulberry32
 * Provides reproducible random numbers from a given seed.
 * Default seed = 42 as specified in the system design document.
 */

export function createPRNG(seed = 42) {
  let state = seed | 0;

  function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Random float in [min, max) */
  function uniform(min, max) {
    return min + next() * (max - min);
  }

  /** Random integer in [min, max] inclusive */
  function randInt(min, max) {
    return Math.floor(uniform(min, max + 1));
  }

  /**
   * Poisson-distributed random number with mean λ.
   * Uses Knuth's algorithm for small λ.
   */
  function poisson(lambda) {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= next();
    } while (p > L);
    return k - 1;
  }

  return { next, uniform, randInt, poisson };
}
