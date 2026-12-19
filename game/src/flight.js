// The flight model: throttle, bank and pitch commands become speed, turn
// and climb, with stall, boost, fuel, wind gusts and ground handling.
// Deliberately arcade-true: discipline is rewarded, the plane never fights.

import { PLANE, WORLD } from './config.js';
import { groundHeight, runwayOf } from './world.js';

export function newPlane(world) {
  const r = runwayOf(world);
  return {
    x: r.x1 + 30, y: r.y + 2, z: r.z1,
    heading: r.heading,        // radians, 0 = north (-z), clockwise
    speed: 0, throttle: 0,
    bank: 0, pitch: 0, vy: 0,
    fuel: PLANE.fuelSeconds, hull: PLANE.hull,
    airborne: false, stalled: false, boosting: false,
    prop: 0, shake: 0,
  };
}

export function stepFlight(plane, cmd, world, dt, time) {
  const events = [];
  if (cmd.throttleUp) plane.throttle = Math.min(1, plane.throttle + dt * 0.55);
  if (cmd.throttleDown) plane.throttle = Math.max(0, plane.throttle - dt * 0.7);

  const hasFuel = plane.fuel > 0;
  plane.boosting = cmd.boost && hasFuel && plane.airborne;
  const burn = plane.throttle * (plane.boosting ? PLANE.boostFuelMult : 1);
  if (plane.airborne || plane.speed > 1) plane.fuel = Math.max(0, plane.fuel - burn * dt);

  // Speed chases throttle, trades against climb and dive.
  const target = hasFuel
    ? plane.throttle * PLANE.maxSpeed * (plane.boosting ? PLANE.boostMult : 1)
    : 0;
  const accel = plane.airborne ? 0.35 : 0.5;
  plane.speed += (target - plane.speed) * Math.min(1, accel * dt);
  plane.speed -= plane.pitch * 14 * dt;                    // climb bleeds speed
  plane.speed = Math.max(0, Math.min(PLANE.maxSpeed * 1.6, plane.speed));

  // Bank and pitch ease toward the command; authority grows with airspeed.
  const authority = Math.min(1, plane.speed / PLANE.cruiseSpeed + 0.25);
  plane.bank += (cmd.bank * PLANE.maxBank - plane.bank) * Math.min(1, 5 * dt);
  plane.pitch += (cmd.pitch * PLANE.maxPitch - plane.pitch) * Math.min(1, 4 * dt);

  plane.stalled = plane.airborne && plane.speed < PLANE.stallSpeed;
  if (plane.airborne) {
    plane.heading += Math.sin(plane.bank) * PLANE.turnRate * authority * dt;
    let vy = Math.sin(plane.pitch) * PLANE.climbRate * Math.min(1.4, plane.speed / PLANE.cruiseSpeed);
    if (plane.stalled) vy -= PLANE.gravitySink * (1.6 - plane.speed / PLANE.stallSpeed);
    if (!hasFuel) vy -= 3.5;
    if (plane.y > WORLD.ceiling) vy -= (plane.y - WORLD.ceiling) * 0.4;
    // Dusk thermals: a slow breathing gust the pilot learns to ride.
    vy += Math.sin(time * 0.5 + plane.x * 0.0016) * 1.6;
    plane.vy += (vy - plane.vy) * Math.min(1, 3.2 * dt);
    plane.y += plane.vy * dt;
  } else {
    plane.vy = 0;
    plane.bank *= Math.max(0, 1 - 6 * dt);
    plane.pitch *= Math.max(0, 1 - 6 * dt);
    if (plane.speed >= PLANE.rotateSpeed && cmd.pitch > 0.25) {
      plane.airborne = true;
      plane.y += 1.5;
      events.push('liftoff');
    }
  }

  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z -= Math.cos(plane.heading) * plane.speed * dt;
  plane.prop += dt * (4 + plane.throttle * 46);
  plane.shake = Math.max(0, plane.shake - dt * 2.2);

  // Ground contact: runway landing, island belly-flop, or the cloud sea.
  const ground = groundHeight(world, plane.x, plane.z);
  if (plane.y <= ground + 2) {
    const r = runwayOf(world);
    const onRunway = Math.abs(plane.z - r.z1) < 34 && plane.x > r.x1 - 10 && plane.x < r.x2 + 10
      && Math.abs(plane.y - r.y) < 26;
    if (plane.airborne) {
      const sink = -plane.vy;
      const aligned = Math.abs(angleDiff(plane.heading, r.heading)) < 0.5
        || Math.abs(angleDiff(plane.heading, r.heading + Math.PI)) < 0.5;
      if (onRunway && aligned && sink < 9 && plane.speed < 62) {
        events.push(sink < 4 ? 'smooth-landing' : 'landing');
        plane.airborne = false;
        plane.y = r.y + 2;
        plane.vy = 0;
      } else if (ground <= WORLD.seaLevel + 1) {
        events.push('ditch');
      } else if (onRunway) {
        events.push('hard-landing');
        plane.hull -= 34;
        plane.airborne = false;
        plane.y = r.y + 2;
        plane.vy = 0;
        plane.shake = 1;
      } else {
        events.push('crash');
      }
    } else if (!onRunway && ground < plane.y - 6) {
      plane.y = ground + 2;   // rolled off the strip onto grass: bumpy stop
      plane.speed *= Math.max(0, 1 - 2.4 * dt);
    } else {
      plane.y = ground + 2;
    }
  }
  if (!plane.airborne) {
    plane.speed *= Math.max(0, 1 - (plane.throttle > 0.05 ? 0.05 : 0.55) * dt);
  }
  return events;
}

export function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function headingDegrees(plane) {
  const deg = Math.round(((plane.heading * 180) / Math.PI) % 360);
  return (deg + 360) % 360;
}
