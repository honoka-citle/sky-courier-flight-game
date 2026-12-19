// Screenshot states (?shot=start|play|landing|end&seed=1): each poses the
// real game — same world, plane and HUD — at a moment worth showing, so
// the cover is a render of play, never a mock-up.

import { currentObjective } from './missions.js';

export function applyShot(state, shot) {
  const { plane, run, world } = state;
  if (shot === 'start') {
    state.mode = 'title';
    // On approach to High Post at dusk, runway lanterns and islands ahead.
    plane.x = world.home.x - 980;
    plane.z = world.home.z + 240;
    plane.y = world.home.top + 170;
    plane.heading = Math.atan2(world.home.x - plane.x, -(world.home.z - plane.z));
    plane.throttle = 0.6;
    plane.speed = 44;
    plane.bank = 0.18;
    plane.airborne = true;
    return;
  }
  if (shot === 'play') {
    state.mode = 'flying';
    // Mid-route, banked gently toward the first golden ring.
    const ring = currentObjective(run);
    plane.x = ring.x - Math.sin(0.6) * 430;
    plane.z = ring.z + Math.cos(0.6) * 430;
    plane.y = ring.y + 6;
    plane.heading = Math.atan2(ring.x - plane.x, -(ring.z - plane.z));
    plane.speed = 58;
    plane.throttle = 0.78;
    plane.bank = 0.34;
    plane.pitch = 0.06;
    plane.airborne = true;
    plane.fuel = 96;
    run.score = 1250;
    run.combo = 1.5;
    run.ringsHit = 2;
    run.routeTime = 47;
    run.message = 'Ring threaded  +450  (x1.50 combo)';
    run.messageUntil = state.time + 99;
    return;
  }
  if (shot === 'landing') {
    state.mode = 'flying';
    // Final approach to the High Post strip, lanterns and lighthouse ahead.
    plane.x = world.home.x - 920;
    plane.z = world.home.z;
    plane.y = world.home.top + 128;
    plane.heading = Math.atan2(world.home.x - plane.x, -(world.home.z - plane.z));
    plane.speed = 38;
    plane.throttle = 0.34;
    plane.bank = -0.12;
    plane.pitch = -0.1;
    plane.airborne = true;
    plane.fuel = 41;
    run.objectiveIndex = run.objectives.length - 1;
    run.score = 3400;
    run.combo = 2;
    run.ringsHit = 4;
    run.dropsHit = 1;
    run.routeTime = 88;
    run.message = 'Bring her home to High Post';
    run.messageUntil = state.time + 99;
    return;
  }
  if (shot === 'end') {
    state.mode = 'over';
    plane.x = world.home.x - 980;
    plane.z = world.home.z + 240;
    plane.y = world.home.top + 170;
    plane.heading = Math.atan2(world.home.x - plane.x, -(world.home.z - plane.z));
    plane.speed = 44;
    plane.throttle = 0.6;
    plane.bank = 0.18;
    plane.airborne = true;
    run.finished = true;
    run.score = 12850;
    run.ringsHit = 15;
    run.dropsHit = 5;
    run.landings = 3;
    run.bestCombo = 2.75;
    run.totalTime = 402;
  }
}
