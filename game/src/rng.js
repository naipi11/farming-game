// Golden Acre — a tiny seeded random generator. The game uses it
// only for decoration (grass tufts, clouds, flower spots), so a
// ?seed= URL always paints the same farm and the gameplay itself
// never depends on luck.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick a deterministic decoration set for one seed: positions of
// grass tufts and flowers around the field, and cloud offsets.
export function decorationFor(seed) {
  const rand = mulberry32(seed);
  const tufts = [];
  for (let i = 0; i < 26; i++) {
    tufts.push({
      x: 20 + rand() * 1240,
      y: 84 + rand() * 556,
      s: 0.7 + rand() * 0.8,
      flower: rand() < 0.25,
    });
  }
  const clouds = [];
  for (let i = 0; i < 4; i++) {
    clouds.push({ x: rand() * 1280, y: 8 + rand() * 40, s: 0.7 + rand() * 0.9 });
  }
  return { tufts, clouds };
}
