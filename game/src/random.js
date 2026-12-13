// A small seeded generator (mulberry32) so ?seed= replays the same night:
// same fish, same weather, same bites. Screenshots stage from a fixed seed.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => Math.floor(lo + next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)],
    /** A soft bell curve in [-1, 1], for fish sizes and nibble timing. */
    bell: () => (next() + next() + next()) / 1.5 - 1,
  };
}

/** The seed from ?seed=, or a fresh one from the clock for a normal visit. */
export function seedFromUrl() {
  const raw = new URLSearchParams(location.search).get('seed');
  const parsed = raw === null ? NaN : Number(raw);
  return Number.isFinite(parsed) ? Math.floor(parsed) : Math.floor(Math.random() * 1e9);
}
