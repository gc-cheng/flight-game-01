// Deterministic random numbers and the procedural sky: floating islands, lantern
// gates, oil orbs, clouds and distant peaks for one delivery route.

import { ROUTES, GATE_RADIUS } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }

// One floating island: a grassy cap over a tapering rock cone, with pines,
// a shrine or tea house, and strings of festival lanterns.
export function makeIsland(rng, z, spread) {
  const big = rng() < 0.22;
  const radius = big ? 46 + rng() * 30 : 20 + rng() * 26;
  const trees = [];
  const treeCount = 3 + Math.floor(rng() * (big ? 9 : 5));
  for (let i = 0; i < treeCount; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * radius * 0.78;
    trees.push({ dx: Math.cos(a) * r, dz: Math.sin(a) * r * 0.7, h: 9 + rng() * 13, lean: (rng() - 0.5) * 0.16 });
  }
  const lanterns = [];
  const stringCount = 1 + Math.floor(rng() * 3);
  for (let i = 0; i < stringCount; i++) {
    lanterns.push({ dx: (rng() - 0.5) * radius * 1.2, dz: (rng() - 0.5) * radius * 0.6, sag: 4 + rng() * 6, n: 4 + Math.floor(rng() * 4), hue: rng() });
  }
  return {
    x: (rng() - 0.5) * 2 * spread,
    y: 40 + rng() * 190,
    z,
    radius,
    depth: radius * (1.5 + rng() * 1.1),
    trees, lanterns,
    house: rng() < 0.55 ? { dx: (rng() - 0.5) * radius * 0.7, dz: (rng() - 0.5) * radius * 0.4, w: 13 + rng() * 10, roof: rng() } : null,
    falls: rng() < 0.3,
    seed: rng() * 1000,
    nearMissed: false,
  };
}

// Build the whole route: gates on a weaving line, islands scattered around it
// (kept clear of the gate line itself), oil orbs between gates, clouds, peaks.
export function buildRoute(routeIndex, seed) {
  const spec = ROUTES[routeIndex];
  const rng = makeRng(seed * 7919 + routeIndex * 104729 + 17);
  const gates = [];
  let gx = 0, gy = 165;
  for (let i = 0; i < spec.gates; i++) {
    gx = clamp(gx + (rng() - 0.5) * 2 * spec.gateSwing, -260, 260);
    gy = clamp(gy + (rng() - 0.5) * 130, spec.gateAlt[0], spec.gateAlt[1]);
    gates.push({ x: gx, y: gy, z: 420 + i * spec.spacing, r: GATE_RADIUS, state: 'waiting', spin: rng() * Math.PI * 2 });
  }
  const courseLength = gates[gates.length - 1].z + 520;
  const islands = [];
  for (let i = 0; i < spec.islands; i++) {
    const z = 160 + rng() * courseLength;
    const isl = makeIsland(rng, z, 430);
    // Keep the racing line flyable: nudge islands away from any nearby gate.
    for (const g of gates) {
      if (Math.abs(g.z - isl.z) < 150 && Math.hypot(g.x - isl.x, g.y - isl.y) < isl.radius + 70) {
        isl.x += isl.x < g.x ? -(isl.radius + 90) : isl.radius + 90;
      }
    }
    islands.push(isl);
  }
  // A home island with the post house behind the start, and the delivery dock at the end.
  const home = makeIsland(rng, -60, 10); home.x = -150; home.y = 95; home.radius = 74; home.house = { dx: 0, dz: 0, w: 30, roof: 0.2 };
  const dock = makeIsland(rng, courseLength - 120, 10);
  dock.x = gates[gates.length - 1].x; dock.y = gates[gates.length - 1].y - 46; dock.radius = 66;
  dock.house = { dx: 6, dz: 0, w: 34, roof: 0.7 };
  islands.push(home, dock);

  const orbs = [];
  for (let i = 0; i < gates.length - 1; i++) {
    if (rng() < 0.75) {
      const a = gates[i], b = gates[i + 1];
      orbs.push({ x: (a.x + b.x) / 2 + (rng() - 0.5) * 90, y: (a.y + b.y) / 2 + (rng() - 0.5) * 60, z: (a.z + b.z) / 2, taken: false, bob: rng() * 6.28 });
    }
  }
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({ x: (rng() - 0.5) * 1500, y: rng() < 0.82 ? 6 + rng() * 40 : 300 + rng() * 140, z: rng() * courseLength, w: 70 + rng() * 160, puffs: 4 + Math.floor(rng() * 5), seed: rng() * 100 });
  }
  const peaks = [];
  for (let i = 0; i < 26; i++) {
    peaks.push({ x: (rng() - 0.5) * 2600, z: 600 + rng() * courseLength, h: 190 + rng() * 260, w: 300 + rng() * 380, snow: rng() < 0.6 });
  }
  return { spec, gates, islands, orbs, clouds, peaks, courseLength, dock };
}
