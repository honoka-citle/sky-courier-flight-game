// Routes and scoring: rings to thread, parcels to drop, the landing home,
// combo chains for clean flying, and the parcel ballistics between.

import { MISSIONS, SCORE } from './config.js';
import { buildRoute } from './world.js';

export function newRun(world, seed) {
  return {
    seed,
    routeIndex: 0,
    objectives: buildRoute(world, MISSIONS[0], seed, 0),
    objectiveIndex: 0,
    parcels: [],            // falling parcels {x,y,z,vx,vy,vz}
    parcelsLeft: MISSIONS[0].drops + 1,
    score: 0, combo: 1, bestCombo: 1,
    ringsHit: 0, dropsHit: 0, landings: 0,
    routeTime: 0, totalTime: 0,
    message: '', messageUntil: 0,
    finished: false, failed: '',
  };
}

export function currentObjective(run) {
  return run.objectives[run.objectiveIndex] || null;
}

export function missionName(run) {
  return MISSIONS[Math.min(run.routeIndex, MISSIONS.length - 1)].name;
}

function award(run, base, label, time) {
  const gained = Math.round(base * run.combo);
  run.score += gained;
  run.message = `${label}  +${gained}${run.combo > 1 ? `  (x${run.combo.toFixed(2).replace(/0$/, '')} combo)` : ''}`;
  run.messageUntil = time + 2.6;
  run.combo = Math.min(SCORE.comboMax, run.combo + SCORE.comboStep);
  run.bestCombo = Math.max(run.bestCombo, run.combo);
  return gained;
}

export function breakCombo(run) {
  run.combo = 1;
}

// Called every frame while flying; returns event strings for sound/particles.
export function stepMissions(run, plane, world, dt, time, wantDrop) {
  const events = [];
  run.routeTime += dt;
  run.totalTime += dt;
  const obj = currentObjective(run);

  if (wantDrop && plane.airborne && run.parcelsLeft > 0) {
    run.parcelsLeft -= 1;
    run.parcels.push({
      x: plane.x, y: plane.y - 3, z: plane.z,
      vx: Math.sin(plane.heading) * plane.speed * 0.82,
      vy: plane.vy - 2,
      vz: -Math.cos(plane.heading) * plane.speed * 0.82,
      spin: 0,
    });
    events.push('drop');
  }

  for (const p of run.parcels) {
    p.vy -= 26 * dt;
    p.vx *= Math.max(0, 1 - 0.55 * dt);
    p.vz *= Math.max(0, 1 - 0.55 * dt);
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.spin += dt * 5;
    if (obj && obj.kind === 'drop' && p.y <= obj.y + 4) {
      const d = Math.hypot(p.x - obj.x, p.z - obj.z);
      if (d < obj.radius) {
        award(run, d < obj.radius * 0.4 ? SCORE.dropBullseye : SCORE.dropHit,
          d < obj.radius * 0.4 ? 'Bullseye delivery!' : 'Parcel delivered', time);
        run.dropsHit += 1;
        advance(run, world, time);
        events.push('drop-hit');
      } else {
        run.message = 'Parcel lost in the clouds…';
        run.messageUntil = time + 2.4;
        breakCombo(run);
        events.push('drop-miss');
        if (run.parcelsLeft <= 0) {
          // Out of parcels: the route can still be saved by landing home.
          run.message = 'No parcels left — bring her home';
          run.messageUntil = time + 3;
          advance(run, world, time);
        }
      }
      p.y = -9999;
    } else if (p.y < 2) {
      p.y = -9999;
    }
  }
  run.parcels = run.parcels.filter((p) => p.y > -1000);

  if (obj && obj.kind === 'ring' && plane.airborne) {
    const d = Math.hypot(plane.x - obj.x, plane.y - obj.y, plane.z - obj.z);
    if (d < obj.radius) {
      award(run, SCORE.ring + (d < obj.radius * 0.45 ? SCORE.ringCenterBonus : 0),
        d < obj.radius * 0.45 ? 'Dead centre!' : 'Ring threaded', time);
      run.ringsHit += 1;
      advance(run, world, time);
      events.push('ring');
    }
  }
  return events;
}

function advance(run, world, time) {
  run.objectiveIndex += 1;
  const obj = currentObjective(run);
  if (obj) {
    run.message = obj.kind === 'ring' ? `Next ring · ${obj.name}`
      : obj.kind === 'drop' ? `Drop pad · ${obj.name}  (F to drop)`
      : 'Bring her home to High Post';
    run.messageUntil = Math.max(run.messageUntil, time + 2.2);
  }
}

// A landing with the route's work done (or even without) closes the route:
// refuel, repair, time bonus, next route or the finished shift.
export function onLanding(run, world, smooth, time) {
  const events = [];
  const obj = currentObjective(run);
  const routeDone = !obj || obj.kind === 'land';
  run.landings += 1;
  award(run, SCORE.landing + (smooth ? SCORE.smoothLanding : 0),
    smooth ? 'Greased it on!' : 'Down safe', time);
  events.push('landed');
  if (!routeDone) return events;

  const par = MISSIONS[Math.min(run.routeIndex, MISSIONS.length - 1)].par;
  if (run.routeTime < par) {
    award(run, Math.round((par - run.routeTime) * 6), 'Ahead of schedule', time);
  }
  run.routeIndex += 1;
  run.routeTime = 0;
  if (run.routeIndex >= MISSIONS.length) {
    run.finished = true;
    events.push('finished');
  } else {
    run.objectives = buildRoute(world, MISSIONS[run.routeIndex], run.seed, run.routeIndex);
    run.objectiveIndex = 0;
    run.parcelsLeft = MISSIONS[run.routeIndex].drops + 1;
    run.message = `${MISSIONS[run.routeIndex].name} — throttle up when ready`;
    run.messageUntil = time + 3.4;
    events.push('next-route');
  }
  return events;
}

export function objectiveHint(run, plane) {
  const obj = currentObjective(run);
  if (!obj) return '';
  const d = Math.round(Math.hypot(obj.x - plane.x, obj.z - plane.z));
  const what = obj.kind === 'ring' ? 'Ring' : obj.kind === 'drop' ? 'Drop pad' : 'Runway';
  return `${what} · ${obj.name} · ${d} m`;
}
