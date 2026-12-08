// Seeded randomness: the same seed always plays the same match, which is what
// makes the screenshot scenes and the local tests reproducible.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return {
    next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    },
    range(lo, hi) {
      return lo + this.next() * (hi - lo);
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length) % list.length];
    },
  };
}
