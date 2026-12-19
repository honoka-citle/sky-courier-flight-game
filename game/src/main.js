// Sky Courier: Dusk Post — game loop and state machine.
// Title → flying the routes → shift complete (or down in the clouds),
// with pause, help, restart, particles and the screenshot states.

import { buildWorld } from './world.js';
import { newPlane, stepFlight } from './flight.js';
import { newRun, stepMissions, onLanding, breakCombo } from './missions.js';
import { createInput, readCommands } from './input.js';
import { drawScene } from './render.js';
import { drawHud, drawTitle, drawHelp, drawEnd, drawPaused } from './hud.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';
import { PLANE } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot');

const input = createInput(canvas);
const audio = createAudio();

let state;
function reset() {
  const world = buildWorld(seed);
  state = {
    w: innerWidth, h: innerHeight,
    world,
    plane: newPlane(world),
    run: newRun(world, seed),
    particles: [],
    mode: 'title',           // title | flying | paused | help | over
    time: 0,
  };
  if (shot) applyShot(state, shot);
  announce('Sky Courier: Dusk Post. Press Enter to start the shift.');
}
reset();

function announce(text) {
  if (status) status.textContent = text;
}

function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  state.w = innerWidth;
  state.h = innerHeight;
}
addEventListener('resize', resize);
resize();

function burst(x, y, z, color, n = 26, spread = 26) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y, z,
      vx: (Math.random() - 0.5) * spread,
      vy: (Math.random() - 0.3) * spread * 0.7,
      vz: (Math.random() - 0.5) * spread,
      life: 1, size: 2.4 + Math.random() * 3, color,
    });
  }
}

function handleEvents(events) {
  const { plane, run, world } = state;
  for (const event of events) {
    if (event === 'liftoff') { audio.liftoff(); announce('Airborne. Follow the golden rings.'); }
    if (event === 'ring') { audio.ring(); burst(plane.x, plane.y, plane.z, '#ffd98a'); }
    if (event === 'drop') audio.drop();
    if (event === 'drop-hit') { audio.dropHit(); burst(plane.x, plane.y - 20, plane.z, '#4dd8ff'); }
    if (event === 'drop-miss') audio.dropMiss();
    if (event === 'landing' || event === 'smooth-landing' || event === 'hard-landing') {
      audio.landing();
      if (event === 'hard-landing') breakCombo(run);
      plane.fuel = PLANE.fuelSeconds;
      plane.hull = Math.min(PLANE.hull, plane.hull + 45);
      handleEvents(onLanding(run, world, event === 'smooth-landing', state.time));
      if (run.finished) {
        state.mode = 'over';
        audio.fanfare();
        announce(`Shift complete. Final score ${run.score}.`);
      }
    }
    if (event === 'next-route') announce('Route banked. Refuelled and repaired. Throttle up when ready.');
    if (event === 'crash' || event === 'ditch') {
      audio.crash();
      burst(plane.x, plane.y + 6, plane.z, event === 'crash' ? '#ff9a5e' : '#bcd8ff', 44, 40);
      run.failed = event === 'crash'
        ? 'She clipped the island rock. The letters fluttered down like leaves.'
        : 'A gentle ditching in the cloud sea. The post boat will fetch you.';
      state.mode = 'over';
      announce(`Down. Final score ${run.score}. Press R to fly again.`);
    }
  }
  if (plane.hull <= 0 && state.mode === 'flying') {
    run.failed = 'Too many hard arrivals — the old girl needs the hangar.';
    state.mode = 'over';
    audio.crash();
  }
}

function step(dt) {
  const { plane, run, world } = state;
  const pressed = input.pressed;

  if (pressed.has('m')) audio.toggleMute();
  if (input.anyKey) audio.start();

  if (state.mode === 'title') {
    if (pressed.has('enter') || pressed.has('click') || pressed.has(' ')) {
      state.mode = 'flying';
      announce('Throttle up with Shift, lift off with W.');
    }
    if (pressed.has('h')) state.mode = 'help';
  } else if (state.mode === 'help') {
    if (pressed.has('h') || pressed.has('enter') || pressed.has('escape')) state.mode = 'flying';
  } else if (state.mode === 'paused') {
    if (pressed.has('p') || pressed.has('enter')) state.mode = 'flying';
    if (pressed.has('r')) { reset(); state.mode = 'flying'; }
  } else if (state.mode === 'over') {
    if (pressed.has('r') || pressed.has('enter') || pressed.has('click')) {
      reset();
      state.mode = 'flying';
    }
  } else if (state.mode === 'flying') {
    if (pressed.has('p')) state.mode = 'paused';
    else if (pressed.has('h')) state.mode = 'help';
    else if (pressed.has('r')) { reset(); state.mode = 'flying'; }
    else {
      const cmd = readCommands(input);
      handleEvents(stepFlight(plane, cmd, world, dt, state.time));
      if (state.mode === 'flying') {
        handleEvents(stepMissions(run, plane, world, dt, state.time, cmd.drop));
      }
      // Exhaust puffs and boost trail.
      if (plane.throttle > 0.25 && Math.random() < dt * 26) {
        state.particles.push({
          x: plane.x - Math.sin(plane.heading) * 12,
          y: plane.y - 2,
          z: plane.z + Math.cos(plane.heading) * 12,
          vx: 0, vy: -3, vz: 0,
          life: 0.7, size: plane.boosting ? 5 : 3,
          color: plane.boosting ? '#ffd98a' : 'rgba(240,225,205,0.8)',
        });
      }
    }
  }

  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
    pt.vy -= 6 * dt;
    pt.life -= dt * 0.9;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  audio.update(plane, state.mode === 'flying');
  input.pressed.clear();
}

function draw() {
  const cam = drawScene(ctx, state);
  if (state.mode === 'flying' || state.mode === 'paused' || state.mode === 'help') {
    drawHud(ctx, state, cam);
  }
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'help') drawHelp(ctx, state);
  if (state.mode === 'paused') drawPaused(ctx, state);
  if (state.mode === 'over') drawEnd(ctx, state);
  // Soft vignette to seat the dusk.
  const v = ctx.createRadialGradient(state.w / 2, state.h / 2, state.h * 0.42, state.w / 2, state.h / 2, state.h * 0.95);
  v.addColorStop(0, 'rgba(16,6,34,0)');
  v.addColorStop(1, 'rgba(16,6,34,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, state.w, state.h);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (!shot || state.mode === 'flying') step(dt);
  else input.pressed.clear();
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
