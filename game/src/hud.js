// Instruments and overlays: compass strip, speed and altitude tapes,
// artificial horizon, fuel and hull gauges, minimap, objective marker,
// score, warnings, and the title / help / end screens. Lit amber on dusk.

import { COLORS, PLANE } from './config.js';
import { headingDegrees, angleDiff } from './flight.js';
import { currentObjective, missionName, objectiveHint } from './missions.js';
import { project } from './render.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

export function drawHud(ctx, state, cam) {
  const { w, h, plane, run, time } = state;
  drawCompass(ctx, plane, w);
  drawTape(ctx, 26, h * 0.30, h * 0.42, plane.speed * 3.6, 0, 340, 'km/h', 40);
  drawTape(ctx, w - 78, h * 0.30, h * 0.42, Math.max(0, plane.y), 0, 500, 'ALT m', 100);
  drawHorizon(ctx, plane, w / 2, h - 86, 44);
  drawGauges(ctx, plane, run, 26, h - 118);
  drawMinimap(ctx, state, w - 176, h - 176, 150);
  drawScoreboard(ctx, run, w);
  drawObjectiveMarker(ctx, state, cam, time);
  drawWarnings(ctx, plane, run, w, h, time);
  if (run.message && time < run.messageUntil) {
    banner(ctx, run.message, w / 2, h * 0.20, 30, COLORS.hud);
  }
  banner(ctx, objectiveHint(run, plane), w / 2, 104, 19, COLORS.hudDim);
}

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = 'rgba(255,217,138,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function banner(ctx, text, x, y, size, color) {
  ctx.save();
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(20,8,40,0.85)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawCompass(ctx, plane, w) {
  const cx = w / 2, y = 18, width = Math.min(520, w * 0.5);
  panel(ctx, cx - width / 2, y, width, 34, 10);
  const deg = headingDegrees(plane);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - width / 2, y, width, 34, 10);
  ctx.clip();
  ctx.font = `600 15px ${FONT}`;
  ctx.textAlign = 'center';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -90; d <= 90; d += 15) {
    const heading = ((deg + d) % 360 + 360) % 360;
    const x = cx + d * (width / 150);
    ctx.fillStyle = names[heading] ? COLORS.hud : COLORS.hudDim;
    if (names[heading]) ctx.fillText(names[heading], x, y + 22);
    else ctx.fillRect(x - 1, y + 12, 2, 9);
  }
  ctx.restore();
  ctx.fillStyle = COLORS.ring;
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + 34);
  ctx.lineTo(cx + 7, y + 34);
  ctx.lineTo(cx, y + 44);
  ctx.closePath();
  ctx.fill();
  banner(ctx, `${String(deg).padStart(3, '0')}°`, cx, y + 66, 17, COLORS.hud);
}

function drawTape(ctx, x, y, height, value, lo, hi, label, step) {
  panel(ctx, x, y, 52, height, 10);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, 52, height, 10);
  ctx.clip();
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  const span = (hi - lo) * 0.42;
  for (let v = Math.floor((value - span) / step) * step; v < value + span; v += step) {
    if (v < lo || v > hi) continue;
    const ty = y + height / 2 - ((v - value) / span) * (height / 2);
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillRect(x + 6, ty, 12, 2);
    ctx.fillStyle = COLORS.hud;
    ctx.fillText(String(v), x + 34, ty + 4);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,207,77,0.92)';
  ctx.beginPath();
  ctx.roundRect(x + 3, y + height / 2 - 14, 46, 28, 7);
  ctx.fill();
  ctx.fillStyle = '#33200a';
  ctx.font = `700 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), x + 26, y + height / 2 + 6);
  banner(ctx, label, x + 26, y - 10, 14, COLORS.hudDim);
}

function drawHorizon(ctx, plane, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank * 0.9);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = '#7a4a7d';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#4a3358';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = COLORS.hud;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, pitchPx);
  ctx.lineTo(r * 1.6, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,138,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = COLORS.ring;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy);
  ctx.lineTo(cx - r * 0.22, cy);
  ctx.lineTo(cx, cy + r * 0.16);
  ctx.lineTo(cx + r * 0.22, cy);
  ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
}

function gauge(ctx, x, y, w, frac, label, color) {
  ctx.save();
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(label, x, y + 4);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,233,184,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 52, y - 9, w, 13, 6);
  ctx.fill();
  ctx.fillStyle = frac < 0.22 ? COLORS.danger : color;
  ctx.beginPath();
  ctx.roundRect(x + 52, y - 9, Math.max(6, w * Math.max(0, Math.min(1, frac))), 13, 6);
  ctx.fill();
}

function drawGauges(ctx, plane, run, x, y) {
  panel(ctx, x - 8, y - 26, 252, 112, 12);
  gauge(ctx, x + 8, y, 146, plane.fuel / PLANE.fuelSeconds, 'FUEL', '#ffb84d');
  gauge(ctx, x + 8, y + 28, 146, plane.hull / PLANE.hull, 'HULL', '#8dff9a');
  ctx.font = `600 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hud;
  ctx.fillText(`Throttle ${Math.round(plane.throttle * 100)}%${plane.boosting ? '  BOOST' : ''}`, x + 8, y + 56);
  ctx.fillText(`Parcels aboard: ${run.parcelsLeft}`, x + 8, y + 78);
}

function drawScoreboard(ctx, run, w) {
  panel(ctx, 26, 18, 238, 86, 12);
  ctx.font = `700 26px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hud;
  ctx.fillText(`${run.score.toLocaleString('en-US')} pts`, 44, 52);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = run.combo > 1 ? COLORS.ring : COLORS.hudDim;
  ctx.fillText(`Combo x${run.combo.toFixed(2).replace(/0$/, '')} · Rings ${run.ringsHit} · Drops ${run.dropsHit}`, 44, 76);
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(missionName(run), 44, 94);

  panel(ctx, w - 264, 18, 238, 58, 12);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hud;
  ctx.font = `600 16px ${FONT}`;
  const t = Math.floor(run.routeTime);
  ctx.fillText(`Route time ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, w - 44, 44);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText('P pause · H help · M mute', w - 44, 64);
}

function drawMinimap(ctx, state, x, y, size) {
  const { world, plane, run } = state;
  panel(ctx, x, y, size, size, 14);
  const cx = x + size / 2, cy = y + size / 2;
  const scale = size / 6200;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 14);
  ctx.clip();
  for (const isle of world.islands) {
    ctx.fillStyle = isle.home ? '#ffd98a' : 'rgba(140,220,150,0.75)';
    ctx.beginPath();
    ctx.arc(cx + isle.x * scale, cy + isle.z * scale, Math.max(2.5, isle.radius * scale), 0, Math.PI * 2);
    ctx.fill();
  }
  const obj = currentObjective(run);
  if (obj) {
    ctx.strokeStyle = obj.kind === 'drop' ? COLORS.pad : COLORS.ring;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + obj.x * scale, cy + obj.z * scale, 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.translate(cx + plane.x * scale, cy + plane.z * scale);
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  banner(ctx, 'CHART', cx, y - 8, 12, COLORS.hudDim);
}

function drawObjectiveMarker(ctx, state, cam, time) {
  const obj = currentObjective(state.run);
  if (!obj) return;
  const p = project(cam, obj.x, obj.kind === 'ring' ? obj.y : obj.y + 26, obj.z);
  const { w, h } = state;
  const color = obj.kind === 'drop' ? COLORS.pad : COLORS.ring;
  if (p && p.x > 40 && p.x < w - 40 && p.y > 60 && p.y < h - 40) {
    const bob = Math.sin(time * 4) * 4;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 34 + bob);
    ctx.lineTo(p.x - 11, p.y - 52 + bob);
    ctx.lineTo(p.x + 11, p.y - 52 + bob);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    return;
  }
  // Off-screen: an edge arrow pointing the way.
  const bearing = Math.atan2(obj.x - state.plane.x, -(obj.z - state.plane.z));
  const rel = angleDiff(bearing, state.plane.heading);
  const ex = w / 2 + Math.sin(rel) * w * 0.36;
  const ey = h * 0.42 - Math.cos(rel) * h * 0.24;
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(rel);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(13, 12);
  ctx.lineTo(0, 5);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWarnings(ctx, plane, run, w, h, time) {
  const blink = Math.sin(time * 7) > -0.2;
  if (plane.stalled && blink) banner(ctx, '⚠ STALL — nose down, throttle up', w / 2, h * 0.30, 26, COLORS.danger);
  else if (plane.fuel <= 0 && plane.airborne && blink) banner(ctx, '⚠ OUT OF FUEL — glide home', w / 2, h * 0.30, 26, COLORS.danger);
  else if (plane.fuel < PLANE.fuelSeconds * 0.18 && plane.airborne && blink) {
    banner(ctx, 'Low fuel — the runway refuels you', w / 2, h * 0.30, 22, '#ffb84d');
  }
  if (!plane.airborne && plane.speed < 2 && !run.finished) {
    banner(ctx, 'SHIFT throttle up · hold W to lift off at 97 km/h', w / 2, h * 0.86, 21, COLORS.hud);
  }
}

export function drawTitle(ctx, state) {
  const { w, h } = state;
  ctx.fillStyle = 'rgba(22,10,42,0.34)';
  ctx.fillRect(0, 0, w, h);
  banner(ctx, 'SKY COURIER', w / 2, h * 0.24, 84, '#ffe9b8');
  banner(ctx, '· D U S K   P O S T ·', w / 2, h * 0.24 + 52, 30, COLORS.ring);
  banner(ctx, 'Thread the golden rings, drop the parcels, bring her home before dark.', w / 2, h * 0.24 + 98, 22, '#fff3d6');
  panel(ctx, w / 2 - 330, h * 0.52, 660, 178, 16);
  const lines = [
    'A / D or mouse — bank and turn        W / S — climb and dive',
    'SHIFT / CTRL — throttle                SPACE — boost (burns fuel)',
    'F or click — drop a parcel             P pause · H help · R restart',
    'Land on the High Post runway to refuel, repair and bank the route.',
  ];
  ctx.font = `600 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hud;
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.52 + 48 + i * 36));
  if (Math.sin(state.time * 3.4) > -0.35) {
    banner(ctx, 'Press ENTER or click to start the shift', w / 2, h * 0.86, 27, COLORS.good);
  }
}

export function drawHelp(ctx, state) {
  const { w, h } = state;
  ctx.fillStyle = 'rgba(22,10,42,0.55)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 360, h * 0.16, 720, 470, 18);
  banner(ctx, 'Pilot’s handbook', w / 2, h * 0.16 + 58, 36, COLORS.hud);
  const lines = [
    'Take off east from High Post: SHIFT for throttle, W past 97 km/h.',
    'Bank with A/D or the mouse; W climbs, S dives. Speed is life:',
    'climb too slow and she stalls — nose down, throttle up.',
    '',
    'Golden rings first, then the cyan drop pad: press F above it,',
    'lead the target — parcels drift with your speed and the wind.',
    'SPACE boosts at triple fuel burn. Watch the FUEL gauge:',
    'the runway lanterns mean fuel, repairs and the route banked.',
    '',
    'Land slow, flat and along the strip. The cloud sea and the',
    'island rocks are unforgiving. Three routes make the shift.',
  ];
  ctx.font = `600 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.16 + 112 + i * 32));
  banner(ctx, 'H or ENTER to fly', w / 2, h * 0.16 + 442, 20, COLORS.good);
}

export function drawEnd(ctx, state) {
  const { w, h, run } = state;
  ctx.fillStyle = 'rgba(22,10,42,0.48)';
  ctx.fillRect(0, 0, w, h);
  const won = run.finished;
  banner(ctx, won ? 'SHIFT COMPLETE' : 'DOWN IN THE CLOUDS', w / 2, h * 0.26, 64, won ? COLORS.good : COLORS.danger);
  banner(ctx, won ? 'Every letter home before dark. The lanterns are lit for you.'
    : run.failed || 'The post will have to wait for morning.', w / 2, h * 0.26 + 48, 23, '#fff3d6');
  panel(ctx, w / 2 - 280, h * 0.42, 560, 236, 16);
  const t = Math.floor(run.totalTime);
  const rows = [
    ['Final score', `${run.score.toLocaleString('en-US')} pts`],
    ['Rings threaded', String(run.ringsHit)],
    ['Parcels delivered', String(run.dropsHit)],
    ['Landings', String(run.landings)],
    ['Best combo', `x${run.bestCombo.toFixed(2).replace(/0$/, '')}`],
    ['Time aloft', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`],
  ];
  ctx.font = `600 21px ${FONT}`;
  rows.forEach(([label, value], i) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText(label, w / 2 - 220, h * 0.42 + 52 + i * 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.hud;
    ctx.fillText(value, w / 2 + 220, h * 0.42 + 52 + i * 34);
  });
  if (Math.sin(state.time * 3.4) > -0.35) {
    banner(ctx, 'Press R or ENTER to fly another shift', w / 2, h * 0.86, 25, COLORS.good);
  }
}

export function drawPaused(ctx, state) {
  ctx.fillStyle = 'rgba(22,10,42,0.45)';
  ctx.fillRect(0, 0, state.w, state.h);
  banner(ctx, 'PAUSED', state.w / 2, state.h * 0.44, 56, COLORS.hud);
  banner(ctx, 'P to resume · R to restart', state.w / 2, state.h * 0.44 + 46, 21, COLORS.hudDim);
}
