// Seeded RNG so a battle, a screenshot and a playtest all roll the same dice.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return {
    next() {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    },
    int(n) { return Math.floor(this.next() * n); },
    chance(pct) { return this.next() * 100 < pct; },
    pick(list) { return list[this.int(list.length)]; },
  };
}
