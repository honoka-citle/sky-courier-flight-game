// Rendering: a chase camera over a dusk archipelago. Everything is drawn
// with canvas paths projected from the same little 3D world the flight
// model flies in — sky, cloud sea, islands, rings, pads and the mail plane.

import { COLORS } from './config.js';
import { runwayOf } from './world.js';
import { currentObjective } from './missions.js';

export function makeCamera(plane, w, h) {
  return {
    x: plane.x, y: plane.y + 15, z: plane.z,
    heading: plane.heading, pitch: plane.pitch, bank: plane.bank,
    focal: h * 0.92, cx: w / 2, horizon: h * 0.46 + plane.pitch * h * 0.55,
    w, h,
  };
}

// Project a world point; returns null behind the camera.
export function project(cam, x, y, z) {
  const dx = x - cam.x, dz = z - cam.z;
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  const fwd = dx * sinH - dz * cosH;
  if (fwd < 6) return null;
  const right = dx * cosH + dz * sinH;
  const scale = cam.focal / fwd;
  return {
    x: cam.cx + right * scale,
    y: cam.horizon + (cam.y - y) * scale,
    scale, fwd,
  };
}

export function drawScene(ctx, state) {
  const { w, h, world, plane, run, time } = state;
  const cam = makeCamera(plane, w, h);
  drawSky(ctx, cam, world, time);
  drawSea(ctx, cam, world, time);
  drawIslands(ctx, cam, world, run, time);
  drawObjectives(ctx, cam, run, time);
  drawParcels(ctx, cam, run);
  drawParticles(ctx, cam, state.particles);
  drawPlane(ctx, plane, w, h, time);
  return cam;
}

function drawSky(ctx, cam, world, time) {
  const { w, h } = cam;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(0.42, COLORS.skyMid);
  grad.addColorStop(0.68, COLORS.skyLow);
  grad.addColorStop(1, '#5e3350');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Stars fading in overhead.
  ctx.save();
  for (const star of world.stars) {
    let rel = star.a - cam.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.1) continue;
    const x = cam.cx + Math.tan(rel) * cam.focal;
    const y = cam.horizon - Math.tan(star.e) * cam.focal * 0.8;
    if (y < 0 || y > cam.horizon) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 2 + star.tw);
    ctx.globalAlpha = tw * Math.max(0, 1 - y / cam.horizon) * 0.9;
    ctx.fillStyle = '#fff4d6';
    ctx.beginPath();
    ctx.arc(x, y, star.s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // The low sun, west: a glow the whole palette leans on.
  let sunRel = -Math.PI / 2 - cam.heading;
  while (sunRel > Math.PI) sunRel -= Math.PI * 2;
  while (sunRel < -Math.PI) sunRel += Math.PI * 2;
  if (Math.abs(sunRel) < 1.25) {
    const sx = cam.cx + Math.tan(sunRel) * cam.focal;
    const sy = cam.horizon - h * 0.045;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.55);
    glow.addColorStop(0, 'rgba(255,217,138,0.95)');
    glow.addColorStop(0.12, 'rgba(255,170,90,0.55)');
    glow.addColorStop(1, 'rgba(255,140,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = COLORS.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, h * 0.038, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSea(ctx, cam, world, time) {
  const { w, h } = cam;
  const grad = ctx.createLinearGradient(0, cam.horizon, 0, h);
  grad.addColorStop(0, '#8a5570');
  grad.addColorStop(0.25, COLORS.seaLight);
  grad.addColorStop(1, COLORS.sea);
  ctx.fillStyle = grad;
  ctx.fillRect(0, cam.horizon, w, h - cam.horizon);

  // Cloud puffs drifting on the sea, far to near.
  const puffs = world.clouds
    .map((c) => ({ c, p: project(cam, c.x, c.y, c.z) }))
    .filter((o) => o.p && o.p.fwd < 3400)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { c, p } of puffs) {
    const r = c.size * p.scale;
    if (r < 3) continue;
    const drift = Math.sin(time * 0.05 + c.x * 0.01) * r * 0.05;
    ctx.fillStyle = c.shade > 0.6 ? 'rgba(255,190,150,0.20)' : 'rgba(220,180,220,0.16)';
    for (const [ox, oy, s] of [[0, 0, 1], [-0.55, 0.12, 0.66], [0.55, 0.1, 0.72], [0.1, -0.22, 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + drift + ox * r, p.y + oy * r * 0.4, r * s, r * s * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawIslands(ctx, cam, world, run, time) {
  const sorted = world.islands
    .map((isle) => {
      const dx = isle.x - cam.x, dz = isle.z - cam.z;
      return { isle, d: Math.hypot(dx, dz) };
    })
    .sort((a, b) => b.d - a.d);
  for (const { isle } of sorted) drawIsland(ctx, cam, isle, world, time);
}

function drawIsland(ctx, cam, isle, world, time) {
  const topC = project(cam, isle.x, isle.top, isle.z);
  const tipC = project(cam, isle.x, isle.top - isle.radius * 1.25, isle.z);
  if (!topC || !tipC) return;
  const rx = isle.radius * topC.scale;
  if (rx < 2) return;
  const ry = rx * 0.30;

  // Rock cone hanging below the green top.
  const rock = ctx.createLinearGradient(topC.x - rx, 0, topC.x + rx, 0);
  rock.addColorStop(0, COLORS.islandRockDark);
  rock.addColorStop(0.45, COLORS.islandRock);
  rock.addColorStop(1, '#8a5a40');
  ctx.fillStyle = rock;
  ctx.beginPath();
  ctx.moveTo(topC.x - rx, topC.y);
  ctx.quadraticCurveTo(topC.x - rx * 0.42, (topC.y + tipC.y) / 2, tipC.x, tipC.y);
  ctx.quadraticCurveTo(topC.x + rx * 0.42, (topC.y + tipC.y) / 2, topC.x + rx, topC.y);
  ctx.closePath();
  ctx.fill();
  // Lit strata bands on the rock.
  ctx.strokeStyle = 'rgba(255,180,120,0.16)';
  ctx.lineWidth = Math.max(1, rx * 0.02);
  for (const t of [0.3, 0.55, 0.78]) {
    const y = topC.y + (tipC.y - topC.y) * t;
    const half = rx * (1 - t * 0.82);
    ctx.beginPath();
    ctx.moveTo(topC.x - half, y);
    ctx.quadraticCurveTo(topC.x, y + ry * 0.5, topC.x + half, y);
    ctx.stroke();
  }

  // Grassy top, sunlit toward the west.
  const grass = ctx.createLinearGradient(topC.x - rx, topC.y - ry, topC.x + rx, topC.y + ry);
  grass.addColorStop(0, COLORS.islandTopLit);
  grass.addColorStop(0.6, COLORS.islandTop);
  grass.addColorStop(1, '#356b45');
  ctx.fillStyle = grass;
  ctx.beginPath();
  ctx.ellipse(topC.x, topC.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.5)';
  ctx.lineWidth = Math.max(1, rx * 0.012);
  ctx.beginPath();
  ctx.ellipse(topC.x, topC.y, rx, ry, 0, Math.PI * 0.95, Math.PI * 1.75);
  ctx.stroke();

  if (isle.home) drawRunway(ctx, cam, world, time);
  drawVillage(ctx, cam, isle, topC, rx, ry, time);
}

function drawRunway(ctx, cam, world, time) {
  const r = runwayOf(world);
  const a = project(cam, r.x1, r.y + 1, r.z1 - 26);
  const b = project(cam, r.x2, r.y + 1, r.z2 - 26);
  const c = project(cam, r.x2, r.y + 1, r.z2 + 26);
  const d = project(cam, r.x1, r.y + 1, r.z1 + 26);
  if (!a || !b || !c || !d) return;
  ctx.fillStyle = '#4a4058';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
  // Threshold stripes and centreline dashes.
  ctx.strokeStyle = 'rgba(255,240,200,0.9)';
  ctx.lineWidth = Math.max(1.5, a.scale * 2.2);
  ctx.setLineDash([Math.max(4, a.scale * 9), Math.max(4, a.scale * 7)]);
  const midA = project(cam, r.x1, r.y + 1.5, r.z1);
  const midB = project(cam, r.x2, r.y + 1.5, r.z2);
  if (midA && midB) {
    ctx.beginPath(); ctx.moveTo(midA.x, midA.y); ctx.lineTo(midB.x, midB.y); ctx.stroke();
  }
  ctx.setLineDash([]);
  // Edge lanterns, lit for the dusk shift.
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    for (const side of [-30, 30]) {
      const p = project(cam, r.x1 + (r.x2 - r.x1) * t, r.y + 3, r.z1 + side);
      if (!p) continue;
      const tw = 0.75 + 0.25 * Math.sin(time * 3 + i * 1.7 + side);
      ctx.fillStyle = `rgba(255,205,110,${tw})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 2.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawVillage(ctx, cam, isle, topC, rx, ry, time) {
  // Houses with lit windows.
  for (const house of isle.houses) {
    const p = project(cam, isle.x + house.dx * isle.radius, isle.top + 6, isle.z + house.dz * isle.radius);
    if (!p) continue;
    const s = house.w * isle.radius * p.scale;
    if (s < 2.5) continue;
    ctx.fillStyle = '#e8dcc4';
    ctx.fillRect(p.x - s / 2, p.y - s * 0.55, s, s * 0.55);
    ctx.fillStyle = house.roof;
    ctx.beginPath();
    ctx.moveTo(p.x - s * 0.62, p.y - s * 0.55);
    ctx.lineTo(p.x, p.y - s * 1.05);
    ctx.lineTo(p.x + s * 0.62, p.y - s * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,205,110,0.95)';
    ctx.fillRect(p.x - s * 0.14, p.y - s * 0.42, s * 0.28, s * 0.3);
  }
  // Pine trees.
  for (const tree of isle.trees) {
    const p = project(cam, isle.x + tree.dx * isle.radius, isle.top, isle.z + tree.dz * isle.radius);
    if (!p) continue;
    const s = 17 * tree.s * p.scale;
    if (s < 2) continue;
    ctx.fillStyle = tree.tone > 0.5 ? '#2e6b3e' : '#3c7f47';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 1.7);
    ctx.lineTo(p.x - s * 0.42, p.y);
    ctx.lineTo(p.x + s * 0.42, p.y);
    ctx.closePath();
    ctx.fill();
  }
  // Lighthouse with a slow sweeping beam.
  if (isle.lighthouse) {
    const p = project(cam, isle.x + isle.radius * 0.55, isle.top, isle.z - isle.radius * 0.3);
    if (p) {
      const s = 44 * p.scale;
      if (s > 4) {
        ctx.fillStyle = '#f2e7d0';
        ctx.beginPath();
        ctx.moveTo(p.x - s * 0.16, p.y);
        ctx.lineTo(p.x - s * 0.1, p.y - s);
        ctx.lineTo(p.x + s * 0.1, p.y - s);
        ctx.lineTo(p.x + s * 0.16, p.y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#b5523c';
        ctx.fillRect(p.x - s * 0.13, p.y - s * 0.66, s * 0.26, s * 0.2);
        const beamA = time * 0.45 + isle.x;
        const bx = p.x + Math.cos(beamA) * s * 6;
        const by = p.y - s + Math.sin(beamA) * s * 0.7;
        const beam = ctx.createLinearGradient(p.x, p.y - s, bx, by);
        beam.addColorStop(0, 'rgba(255,230,160,0.4)');
        beam.addColorStop(1, 'rgba(255,230,160,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - s);
        ctx.lineTo(bx, by - s * 0.5);
        ctx.lineTo(bx, by + s * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath();
        ctx.arc(p.x, p.y - s, Math.max(2, s * 0.13), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawObjectives(ctx, cam, run, time) {
  const obj = currentObjective(run);
  // Later rings wait as faint hoops; the live one burns gold.
  run.objectives.forEach((o, i) => {
    if (o.kind !== 'ring' || o.done) return;
    const p = project(cam, o.x, o.y, o.z);
    if (!p) return;
    const live = i === run.objectiveIndex;
    const r = o.radius * p.scale;
    if (r < 3) return;
    const pulse = live ? 1 + Math.sin(time * 4) * 0.045 : 1;
    ctx.save();
    ctx.strokeStyle = live ? COLORS.ringNext : 'rgba(255,207,77,0.35)';
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.shadowColor = live ? 'rgba(255,190,60,0.9)' : 'transparent';
    ctx.shadowBlur = live ? 18 : 0;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * pulse, r * pulse * 0.96, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = live ? 'rgba(255,255,240,0.85)' : 'rgba(255,207,77,0.2)';
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * pulse * 0.88, r * pulse * 0.85, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Lanterns around the hoop.
    if (live) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + time * 0.6;
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * r * pulse, p.y + Math.sin(a) * r * pulse * 0.96,
          Math.max(1.8, r * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  });

  if (obj && obj.kind === 'drop') {
    const p = project(cam, obj.x, obj.y + 2, obj.z);
    if (p) {
      const r = obj.radius * p.scale;
      const pulse = 1 + Math.sin(time * 5) * 0.08;
      ctx.save();
      ctx.strokeStyle = COLORS.pad;
      ctx.lineWidth = Math.max(2, r * 0.07);
      ctx.shadowColor = 'rgba(77,216,255,0.9)';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * pulse, r * pulse * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 0.4 * pulse, r * 0.14 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Light column so the pad reads from altitude.
      const top = project(cam, obj.x, obj.y + 130, obj.z);
      if (top) {
        const beam = ctx.createLinearGradient(0, top.y, 0, p.y);
        beam.addColorStop(0, 'rgba(77,216,255,0)');
        beam.addColorStop(1, 'rgba(77,216,255,0.28)');
        ctx.fillStyle = beam;
        ctx.fillRect(p.x - r * 0.5, top.y, r, p.y - top.y);
      }
      ctx.restore();
    }
  }
}

function drawParcels(ctx, cam, run) {
  for (const parcel of run.parcels) {
    const p = project(cam, parcel.x, parcel.y, parcel.z);
    if (!p) continue;
    const s = Math.max(3, 4.5 * p.scale);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(parcel.spin) * 0.5);
    ctx.fillStyle = '#c98d4e';
    ctx.fillRect(-s / 2, -s / 2, s, s * 0.8);
    ctx.strokeStyle = '#8a5a2e';
    ctx.lineWidth = Math.max(1, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(-s / 2, 0); ctx.lineTo(s / 2, 0);
    ctx.moveTo(0, -s / 2); ctx.lineTo(0, s * 0.3);
    ctx.stroke();
    // Little parachute canopy.
    ctx.fillStyle = 'rgba(255,240,210,0.92)';
    ctx.beginPath();
    ctx.arc(0, -s * 0.75, s * 0.85, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, cam, particles) {
  for (const pt of particles) {
    const p = project(cam, pt.x, pt.y, pt.z);
    if (!p) continue;
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1, pt.size * p.scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The mail plane from behind and slightly above: cream-and-crimson biplane,
// spinning prop blur, mail sack, scarf streaming, lantern on the tail.
export function drawPlane(ctx, plane, w, h, time) {
  const cx = w / 2;
  const cy = h * 0.72 - plane.pitch * h * 0.10 + Math.sin(time * 2.1) * 3;
  const s = Math.min(w, h) / 475;
  ctx.save();
  ctx.translate(cx + (Math.random() - 0.5) * plane.shake * 8, cy);
  ctx.rotate(plane.bank * 0.82);

  // Propeller blur disc ahead of the nose.
  ctx.fillStyle = 'rgba(240,230,210,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, -34 * s, 52 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,214,0.35)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.ellipse(0, -34 * s, 52 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Lower wing, then upper wing on struts.
  wing(ctx, s, 8, 118, '#a83a34', '#c94f43');
  ctx.strokeStyle = '#5e3a2a';
  ctx.lineWidth = 3 * s;
  for (const sx of [-46, -20, 20, 46]) {
    ctx.beginPath();
    ctx.moveTo(sx * s, 4 * s);
    ctx.lineTo(sx * 0.92 * s, -26 * s);
    ctx.stroke();
  }
  wing(ctx, s, -30, 132, '#b5403a', '#d95c4c');

  // Fuselage tapering to the tail.
  const body = ctx.createLinearGradient(-16 * s, 0, 16 * s, 0);
  body.addColorStop(0, '#e8d9b8');
  body.addColorStop(0.5, '#fdf3d8');
  body.addColorStop(1, '#d9c49a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-13 * s, -30 * s);
  ctx.quadraticCurveTo(-17 * s, 6 * s, -7 * s, 40 * s);
  ctx.lineTo(7 * s, 40 * s);
  ctx.quadraticCurveTo(17 * s, 6 * s, 13 * s, -30 * s);
  ctx.quadraticCurveTo(0, -40 * s, -13 * s, -30 * s);
  ctx.fill();
  // Crimson cheatline.
  ctx.fillStyle = '#b5403a';
  ctx.beginPath();
  ctx.moveTo(-14 * s, -6 * s);
  ctx.quadraticCurveTo(0, 0, 14 * s, -6 * s);
  ctx.lineTo(12 * s, 4 * s);
  ctx.quadraticCurveTo(0, 10 * s, -12 * s, 4 * s);
  ctx.closePath();
  ctx.fill();

  // Cockpit, pilot cap and streaming scarf.
  ctx.fillStyle = '#3a2c4a';
  ctx.beginPath();
  ctx.ellipse(0, -14 * s, 10 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b48a';
  ctx.beginPath();
  ctx.arc(0, -16 * s, 6.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e4a2e';
  ctx.beginPath();
  ctx.arc(0, -19 * s, 6.8 * s, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 4.5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4 * s, -12 * s);
  ctx.quadraticCurveTo(20 * s, -6 * s + Math.sin(time * 9) * 4 * s, 34 * s, 2 * s + Math.sin(time * 9 + 1) * 6 * s);
  ctx.stroke();

  // Mail sack strapped behind the cockpit.
  ctx.fillStyle = '#c98d4e';
  ctx.beginPath();
  ctx.ellipse(0, 14 * s, 11 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(-11 * s, 14 * s); ctx.lineTo(11 * s, 14 * s);
  ctx.stroke();

  // Tailplane and fin with the post horn roundel.
  wing(ctx, s, 42, 52, '#a83a34', '#c94f43');
  ctx.fillStyle = '#b5403a';
  ctx.beginPath();
  ctx.moveTo(0, 26 * s);
  ctx.quadraticCurveTo(3 * s, 44 * s, 2 * s, 52 * s);
  ctx.lineTo(-2 * s, 52 * s);
  ctx.quadraticCurveTo(-3 * s, 44 * s, 0, 26 * s);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(0, 42 * s, 4.5 * s, 0, Math.PI * 2);
  ctx.fill();

  // Wingtip lanterns: port red, starboard green, tail warm white.
  lantern(ctx, -132 * s, -30 * s, '#ff5e4d', s);
  lantern(ctx, 132 * s, -30 * s, '#5eff8a', s);
  lantern(ctx, 0, 54 * s, '#ffe9a8', s);
  ctx.restore();
}

function wing(ctx, s, y, halfSpan, dark, light) {
  const grad = ctx.createLinearGradient(-halfSpan * s, 0, halfSpan * s, 0);
  grad.addColorStop(0, dark);
  grad.addColorStop(0.5, light);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-halfSpan * s, y * s);
  ctx.quadraticCurveTo(-halfSpan * 0.55 * s, (y - 11) * s, 0, (y - 9) * s);
  ctx.quadraticCurveTo(halfSpan * 0.55 * s, (y - 11) * s, halfSpan * s, y * s);
  ctx.quadraticCurveTo(halfSpan * 0.55 * s, (y + 9) * s, 0, (y + 10) * s);
  ctx.quadraticCurveTo(-halfSpan * 0.55 * s, (y + 9) * s, -halfSpan * s, y * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,30,26,0.55)';
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();
}

function lantern(ctx, x, y, color, s) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14 * s;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
