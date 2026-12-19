// The archipelago: floating islands over a cloud sea at dusk, the home
// runway island, and the rings and drop pads a route asks you to fly.

import { WORLD } from './config.js';
import { makeRandom, range, pick } from './random.js';

const ISLAND_NAMES = [
  'Emberwick', 'Tern Rock', 'Low Lantern', 'Moss Crown', 'Gullrest',
  'Amber Shoal', 'Windbell', 'Saltpine', 'Dusk Market', 'Pale Anchor',
  'Foxglove', 'High Post', 'Cinder Vale', 'Moonferry',
];

export function buildWorld(seed) {
  const rand = makeRandom(seed * 7919 + 13);
  const islands = [];

  // Home island sits south of centre with a runway along +x.
  islands.push({
    name: 'High Post', x: 0, z: 900, top: 120, radius: 300,
    home: true, trees: scatterTrees(rand, 26), houses: scatterHouses(rand, 7),
    lighthouse: true, hue: 0,
  });

  for (let i = 1; i < WORLD.islandCount; i++) {
    const angle = (i / WORLD.islandCount) * Math.PI * 2 + range(rand, -0.18, 0.18);
    const dist = range(rand, 650, WORLD.worldRadius);
    islands.push({
      name: ISLAND_NAMES[i % ISLAND_NAMES.length],
      x: Math.sin(angle) * dist,
      z: Math.cos(angle) * dist - 200,
      top: range(rand, 70, 230),
      radius: range(rand, 150, 330),
      home: false,
      trees: scatterTrees(rand, Math.floor(range(rand, 10, 30))),
      houses: scatterHouses(rand, Math.floor(range(rand, 2, 8))),
      lighthouse: rand() < 0.3,
      hue: range(rand, -14, 14),
    });
  }

  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({
      x: range(rand, -3200, 3200), z: range(rand, -3200, 3200),
      y: range(rand, 18, 90), size: range(rand, 90, 320),
      shade: rand(),
    });
  }
  const stars = [];
  for (let i = 0; i < 160; i++) {
    stars.push({ a: rand() * Math.PI * 2, e: range(rand, 0.12, 1.2), s: range(rand, 0.6, 2.0), tw: rand() * 6.28 });
  }
  return { islands, clouds, stars, home: islands[0] };
}

function scatterTrees(rand, n) {
  const trees = [];
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.82;
    trees.push({ dx: Math.cos(a) * r, dz: Math.sin(a) * r, s: range(rand, 0.7, 1.5), tone: rand() });
  }
  return trees;
}

function scatterHouses(rand, n) {
  const houses = [];
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.6;
    houses.push({
      dx: Math.cos(a) * r, dz: Math.sin(a) * r,
      w: range(rand, 0.05, 0.09), rot: rand() * Math.PI,
      roof: pick(rand, ['#b5523c', '#8f4a63', '#c97b3f', '#5e7a8c']),
    });
  }
  return houses;
}

// The home runway: a strip on the home island top, heading east (+x).
export function runwayOf(world) {
  const h = world.home;
  return { x1: h.x - 210, z1: h.z, x2: h.x + 210, z2: h.z, y: h.top, heading: Math.PI / 2 };
}

// A route: rings strung between islands at flying height, then drop pads on
// island tops. Objectives are flown in order; the last leg is home.
export function buildRoute(world, mission, seed, routeIndex) {
  const rand = makeRandom(seed * 104729 + routeIndex * 1299709 + 7);
  const objectives = [];
  const away = world.islands.filter((i) => !i.home);
  let cursor = { x: world.home.x, z: world.home.z };

  for (let i = 0; i < mission.rings; i++) {
    const near = away
      .map((isle) => ({ isle, d: Math.hypot(isle.x - cursor.x, isle.z - cursor.z) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 5);
    const isle = pick(rand, near).isle;
    const a = rand() * Math.PI * 2;
    const ring = {
      kind: 'ring',
      x: isle.x + Math.sin(a) * isle.radius * range(rand, 0.9, 1.5),
      z: isle.z + Math.cos(a) * isle.radius * range(rand, 0.9, 1.5),
      y: isle.top + range(rand, 55, 130),
      radius: 34,
      name: isle.name,
      done: false,
    };
    objectives.push(ring);
    cursor = ring;
  }
  for (let i = 0; i < mission.drops; i++) {
    const isle = pick(rand, away);
    const a = rand() * Math.PI * 2, r = isle.radius * range(rand, 0.15, 0.5);
    objectives.push({
      kind: 'drop',
      x: isle.x + Math.sin(a) * r,
      z: isle.z + Math.cos(a) * r,
      y: isle.top,
      radius: 46,
      name: isle.name,
      done: false,
    });
  }
  objectives.push({ kind: 'land', x: world.home.x, z: world.home.z, y: world.home.top, radius: 60, name: 'High Post', done: false });
  return objectives;
}

// Height of the solid world at a point: island top inside its radius
// (with a soft rim), else the cloud sea.
export function groundHeight(world, x, z) {
  let ground = WORLD.seaLevel;
  for (const isle of world.islands) {
    const d = Math.hypot(x - isle.x, z - isle.z);
    if (d < isle.radius) {
      const rim = Math.min(1, (isle.radius - d) / (isle.radius * 0.22));
      ground = Math.max(ground, isle.top * (0.35 + 0.65 * rim));
    }
  }
  return ground;
}
