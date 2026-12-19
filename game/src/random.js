// Deterministic seeded random: the same seed always builds the same archipelago,
// which is what makes the ?shot= states and the screenshot cover reproducible.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function range(rand, lo, hi) {
  return lo + rand() * (hi - lo);
}

export function pick(rand, items) {
  return items[Math.floor(rand() * items.length) % items.length];
}
