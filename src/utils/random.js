/**
 * A seeded random number generator ("mulberry32").
 *
 * Math.random() gives a different layout on every reload. With a seed,
 * the "random" scatter of letters is the same every time — so it can be
 * art-directed: if a seed looks good, keep it.
 */
export function createRandom(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min, max) => min + next() * (max - min),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}
