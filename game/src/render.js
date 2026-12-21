// Rendering: golden-hour sky, layered peaks, a sea of clouds, floating islands
// with pines and lantern strings, glowing gate rings and the lantern glider
// itself, all projected from a chase camera behind the craft.

import { VIEW_W, VIEW_H, HORIZON_Y, FOCAL, PALETTE, GATE_RADIUS } from './config.js';
import { clamp, lerp } from './world.js';

export function makeCamera() {
  return { x: 0, y: 180, z: -46, roll: 0, pitch: 0, shake: 0 };
}

export function project(cam, x, y, z) {
  const dz = z - cam.z;
  if (dz < 4) return null;
  const s = FOCAL / dz;
  let sx = VIEW_W / 2 + (x - cam.x) * s;
  let sy = HORIZON_Y - (y - cam.y) * s + cam.pitch * 90;
  if (cam.roll !== 0) {
    const dx = sx - VIEW_W / 2, dy = sy - VIEW_H / 2;
    const c = Math.cos(cam.roll), sn = Math.sin(cam.roll);
    sx = VIEW_W / 2 + dx * c - dy * sn;
    sy = VIEW_H / 2 + dx * sn + dy * c;
  }
  return { x: sx, y: sy, s, dz };
}

function mixHex(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
}

export function drawSky(ctx, dusk, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, mixHex(PALETTE.skyTop, '#0b0620', dusk));
  g.addColorStop(0.42, mixHex(PALETTE.skyMid, '#241243', dusk));
  g.addColorStop(0.68, mixHex(PALETTE.skyLow, '#5e2a4e', dusk));
  g.addColorStop(0.8, mixHex(PALETTE.skyGlow, '#8c4a56', dusk));
  g.addColorStop(1, mixHex(PALETTE.cloudShade, '#2c1a44', dusk));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars fade in as dusk deepens.
  if (dusk > 0.15) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 130; i++) {
      const sx = (i * 173.3) % VIEW_W, sy = (i * 97.7) % 380;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + i * 2.1));
      ctx.globalAlpha = (dusk - 0.15) * tw;
      ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
  }
  // The low sun and its halo, sinking as dusk deepens.
  const sunX = VIEW_W * 0.72, sunY = HORIZON_Y - 120 + dusk * 150;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 340);
  halo.addColorStop(0, `rgba(255,220,150,${0.85 - dusk * 0.55})`);
  halo.addColorStop(0.35, `rgba(255,170,90,${0.35 - dusk * 0.2})`);
  halo.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fillStyle = mixHex(PALETTE.sunCore, '#ffb37a', dusk);
  ctx.fill();
  if (dusk > 0.5) { // a crescent moon takes over the night route
    ctx.beginPath(); ctx.arc(322, 178, 27, 0, Math.PI * 2);
    ctx.fillStyle = '#f4ecd8'; ctx.fill();
    ctx.beginPath(); ctx.arc(322 + 15, 168, 23, 0, Math.PI * 2);
    ctx.fillStyle = mixHex(PALETTE.skyMid, '#160b33', dusk); ctx.fill();
  }
}

export function drawPeaks(ctx, cam, peaks, dusk) {
  const sorted = peaks.filter(p => p.z > cam.z + 1100).sort((a, b) => b.z - a.z);
  for (const p of sorted) {
    const base = project(cam, p.x, 0, p.z);
    if (!base || base.x < -500 || base.x > VIEW_W + 500) continue;
    const topY = base.y - p.h * base.s;
    const halfW = p.w * base.s * 0.5;
    const fade = clamp(1 - base.dz / 5200, 0.08, 0.5);
    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.moveTo(base.x - halfW, base.y);
    ctx.lineTo(base.x - halfW * 0.25, topY + p.h * base.s * 0.34);
    ctx.lineTo(base.x, topY);
    ctx.lineTo(base.x + halfW * 0.3, topY + p.h * base.s * 0.4);
    ctx.lineTo(base.x + halfW, base.y);
    ctx.closePath();
    ctx.fillStyle = mixHex('#6b4a7d', '#1d1238', dusk);
    ctx.fill();
    if (p.snow) {
      ctx.beginPath();
      ctx.moveTo(base.x - halfW * 0.13, topY + p.h * base.s * 0.17);
      ctx.lineTo(base.x, topY);
      ctx.lineTo(base.x + halfW * 0.15, topY + p.h * base.s * 0.2);
      ctx.lineTo(base.x + halfW * 0.04, topY + p.h * base.s * 0.13);
      ctx.lineTo(base.x - halfW * 0.05, topY + p.h * base.s * 0.16);
      ctx.closePath();
      ctx.fillStyle = mixHex('#ffe9d2', '#8d84b8', dusk);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// The cloud sea below the route: layered soft ellipses drifting past.
export function drawCloudSea(ctx, cam, clouds, dusk, t) {
  const sorted = clouds.filter(c => c.z > cam.z - 60).sort((a, b) => b.z - a.z);
  for (const c of sorted) {
    const p = project(cam, c.x, c.y, c.z);
    if (!p || p.x < -420 || p.x > VIEW_W + 420) continue;
    const w = c.w * p.s;
    if (w < 6) continue;
    const warm = clamp(1 - p.dz / 2600, 0, 1);
    for (let i = 0; i < c.puffs; i++) {
      const off = (i / (c.puffs - 1) - 0.5) * w * 0.9;
      const r = w * (0.16 + 0.1 * Math.sin(c.seed + i * 2.4));
      const bob = Math.sin(t * 0.5 + c.seed + i) * 2 * p.s;
      const g = ctx.createRadialGradient(p.x + off, p.y + bob - r * 0.4, r * 0.1, p.x + off, p.y + bob, r);
      g.addColorStop(0, mixHex('#ffe3c2', '#4a3670', dusk));
      g.addColorStop(0.7, mixHex(PALETTE.cloudSea, '#38265c', dusk));
      g.addColorStop(1, 'rgba(201,123,142,0)');
      ctx.globalAlpha = 0.34 + warm * 0.4;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(p.x + off, p.y + bob, r * 1.5, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawPine(ctx, x, y, h, dusk) {
  ctx.strokeStyle = PALETTE.trunk;
  ctx.lineWidth = Math.max(1, h * 0.07);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h * 0.3); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const w = h * (0.42 - i * 0.1), yy = y - h * (0.24 + i * 0.26);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, yy); ctx.lineTo(x, yy - h * 0.42); ctx.lineTo(x + w / 2, yy);
    ctx.closePath();
    ctx.fillStyle = mixHex(i % 2 ? PALETTE.pineLit : PALETTE.pineDark, '#0e2a22', dusk * 0.7);
    ctx.fill();
  }
}

function drawHouse(ctx, x, y, w, roof, dusk, t) {
  const h = w * 0.62;
  ctx.fillStyle = mixHex('#f3e2c7', '#6b5878', dusk);
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.68, y - h);
  ctx.quadraticCurveTo(x, y - h - w * 0.52, x + w * 0.68, y - h);
  ctx.quadraticCurveTo(x, y - h - w * 0.18, x - w * 0.68, y - h);
  ctx.fillStyle = mixHex(roof < 0.5 ? '#b84a3c' : '#3c5a78', '#241a3e', dusk * 0.6);
  ctx.fill();
  // Lit windows: the instruments of home.
  const flicker = 0.85 + 0.15 * Math.sin(t * 7 + x);
  ctx.fillStyle = `rgba(255,205,110,${flicker})`;
  ctx.fillRect(x - w * 0.3, y - h * 0.68, w * 0.18, h * 0.34);
  ctx.fillRect(x + w * 0.12, y - h * 0.68, w * 0.18, h * 0.34);
}

export function drawIsland(ctx, cam, isl, dusk, t) {
  const p = project(cam, isl.x, isl.y, isl.z);
  if (!p) return;
  const rx = isl.radius * p.s, ry = rx * 0.3;
  if (p.x < -rx * 2.2 || p.x > VIEW_W + rx * 2.2 || rx < 2) return;
  const depthPx = isl.depth * p.s;
  // Rock cone beneath the grassy cap, faceted for a built, low-poly feel.
  const facets = 7;
  for (let i = 0; i < facets; i++) {
    const a0 = Math.PI * (i / facets), a1 = Math.PI * ((i + 1) / facets);
    const x0 = p.x + Math.cos(a0) * rx, y0 = p.y + Math.sin(a0) * ry;
    const x1 = p.x + Math.cos(a1) * rx, y1 = p.y + Math.sin(a1) * ry;
    const tipX = p.x + Math.sin(isl.seed + i) * rx * 0.12;
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(tipX, p.y + depthPx);
    ctx.closePath();
    const lit = 0.5 + 0.5 * Math.cos(a0 - 0.7);
    ctx.fillStyle = mixHex(lit > 0.55 ? PALETTE.islandRock : PALETTE.islandRockDark, '#17102c', dusk * 0.75);
    ctx.fill();
  }
  if (isl.falls && rx > 26) { // a waterfall spilling off the rim into cloud
    const fx = p.x + rx * 0.55;
    const g = ctx.createLinearGradient(0, p.y, 0, p.y + depthPx * 1.15);
    g.addColorStop(0, 'rgba(190,235,255,0.75)');
    g.addColorStop(1, 'rgba(190,235,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - rx * 0.05, p.y + ry * 0.4, rx * 0.1, depthPx * 1.05);
  }
  // Grassy cap with a sunlit rim.
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = mixHex(PALETTE.islandTop, '#173d2c', dusk * 0.8);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(p.x - rx * 0.12, p.y - ry * 0.22, rx * 0.82, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.fillStyle = mixHex(PALETTE.islandTopLit, '#1f4d36', dusk * 0.8);
  ctx.fill();
  if (rx < 14) return;
  const items = [];
  for (const tr of isl.trees) items.push({ dz: tr.dz, draw: () => {
    const tp = project(cam, isl.x + tr.dx, isl.y, isl.z + tr.dz);
    if (tp) drawPine(ctx, tp.x, tp.y, tr.h * tp.s * 1.6, dusk);
  } });
  if (isl.house) items.push({ dz: isl.house.dz, draw: () => {
    const hp = project(cam, isl.x + isl.house.dx, isl.y, isl.z + isl.house.dz);
    if (hp) drawHouse(ctx, hp.x, hp.y, isl.house.w * hp.s * 1.7, isl.house.roof, dusk, t);
  } });
  items.sort((a, b) => b.dz - a.dz).forEach(it => it.draw());
  // Strings of festival lanterns sagging between poles.
  for (const s of isl.lanterns) {
    const a = project(cam, isl.x + s.dx - rx / p.s * 0.4, isl.y + 16, isl.z + s.dz);
    const b = project(cam, isl.x + s.dx + rx / p.s * 0.4, isl.y + 16, isl.z + s.dz);
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(30,16,40,0.65)';
    ctx.lineWidth = Math.max(1, p.s * 1.4);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2, Math.max(a.y, b.y) + s.sag * p.s * 2.2, b.x, b.y);
    ctx.stroke();
    for (let i = 0; i < s.n; i++) {
      const u = (i + 0.5) / s.n;
      const lx = lerp(a.x, b.x, u);
      const ly = lerp(a.y, b.y, u) + Math.sin(u * Math.PI) * s.sag * p.s * 2.2;
      const lr = Math.max(1.6, 3.4 * p.s * 1.6);
      const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr * 2.3);
      glow.addColorStop(0, `rgba(255,190,90,${0.55 + dusk * 0.4})`);
      glow.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lx, ly, lr * 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(lx, ly, lr * 0.8, lr, 0, 0, Math.PI * 2);
      ctx.fillStyle = s.hue < 0.4 ? PALETTE.lanternRed : PALETTE.lanternPaper;
      ctx.fill();
    }
  }
}

export function drawGate(ctx, cam, gate, isNext, t) {
  const p = project(cam, gate.x, gate.y, gate.z);
  if (!p) return;
  const r = GATE_RADIUS * p.s;
  if (r < 3 || p.x < -r * 2 || p.x > VIEW_W + r * 2) return;
  const pulse = isNext ? 1 + 0.05 * Math.sin(t * 5) : 1;
  const color = gate.state === 'passed' ? PALETTE.gatePassed
    : gate.state === 'missed' ? 'rgba(160,150,180,0.5)'
    : isNext ? PALETTE.gateNext : PALETTE.gateGold;
  // Halo so the ring reads at thumbnail size.
  const halo = ctx.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, r * 1.7);
  halo.addColorStop(0, 'rgba(255,210,110,0)');
  halo.addColorStop(0.75, isNext ? 'rgba(125,240,212,0.28)' : 'rgba(255,207,92,0.22)');
  halo.addColorStop(1, 'rgba(255,207,92,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.7 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.strokeStyle = color;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.035);
  ctx.strokeStyle = 'rgba(255,246,227,0.85)';
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.88 * pulse, 0, Math.PI * 2); ctx.stroke();
  // Lanterns studded around the ring, slowly turning.
  const studs = 10;
  for (let i = 0; i < studs; i++) {
    const a = gate.spin + t * 0.35 + (i / studs) * Math.PI * 2;
    const lx = p.x + Math.cos(a) * r * pulse, ly = p.y + Math.sin(a) * r * pulse;
    const lr = Math.max(1.8, r * 0.075);
    ctx.beginPath(); ctx.ellipse(lx, ly, lr * 0.8, lr, 0, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? PALETTE.lanternRed : PALETTE.lanternPaper;
    ctx.fill();
  }
  if (isNext && r > 26) { // chevrons point the way through
    ctx.fillStyle = PALETTE.gateNext;
    const bob = Math.sin(t * 5) * r * 0.06;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(p.x + sgn * r * 0.34, p.y - r * 0.16 + bob);
      ctx.lineTo(p.x + sgn * r * 0.1, p.y + bob);
      ctx.lineTo(p.x + sgn * r * 0.34, p.y + r * 0.16 + bob);
      ctx.lineTo(p.x + sgn * r * 0.24, p.y + bob);
      ctx.closePath(); ctx.fill();
    }
  }
}

export function drawOrb(ctx, cam, orb, t) {
  if (orb.taken) return;
  const p = project(cam, orb.x, orb.y + Math.sin(t * 2.2 + orb.bob) * 3, orb.z);
  if (!p) return;
  const r = clamp(5.5 * p.s, 2.5, 24);
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
  glow.addColorStop(0, 'rgba(255,200,90,0.8)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.8, r, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.lanternPaper; ctx.fill();
  ctx.strokeStyle = PALETTE.lanternRed; ctx.lineWidth = Math.max(1, r * 0.22);
  ctx.beginPath(); ctx.moveTo(p.x - r * 0.8, p.y); ctx.lineTo(p.x + r * 0.8, p.y); ctx.stroke();
}

// The lantern glider: a paper-lantern hull slung under swept crane wings,
// parcel rack astern, tail fins and a warm lamp glow. Drawn from behind-below,
// banking and pitching with the flight model.
export function drawCraft(ctx, craft, t, boosting) {
  const cx = VIEW_W / 2 + craft.screenX, cy = VIEW_H * 0.66 + craft.screenY + Math.sin(t * 2.1) * 3;
  const bank = craft.bank, pitch = craft.pitchVis;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank * 0.85);
  ctx.scale(1, 1 - Math.abs(pitch) * 0.18);
  // Lamp glow washing the wings.
  const glow = ctx.createRadialGradient(0, 6, 4, 0, 6, 190);
  glow.addColorStop(0, `rgba(255,196,100,${boosting ? 0.5 : 0.34})`);
  glow.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 6, 190, 0, Math.PI * 2); ctx.fill();
  // Swept crane wings with feather scallops, flexing with the bank.
  for (const sgn of [-1, 1]) {
    const flex = Math.sin(t * 3.2) * 4 - bank * sgn * 16;
    const tipX = sgn * 168, tipY = -34 + flex + pitch * 26;
    const grad = ctx.createLinearGradient(0, 0, tipX, tipY);
    grad.addColorStop(0, '#f7e8c8');
    grad.addColorStop(0.6, '#eecfa0');
    grad.addColorStop(1, '#d99a63');
    ctx.beginPath();
    ctx.moveTo(sgn * 12, -6);
    ctx.quadraticCurveTo(sgn * 86, -30 + flex * 0.5, tipX, tipY);
    for (let i = 0; i < 5; i++) { // scalloped trailing edge
      const u = 1 - i / 5;
      const fx = lerp(sgn * 18, tipX, u), fy = lerp(16, tipY + 16, u) + Math.sin(u * 9) * 3;
      ctx.quadraticCurveTo(fx - sgn * 12, fy + 9, fx - sgn * 26, fy + 2);
    }
    ctx.quadraticCurveTo(sgn * 10, 14, sgn * 12, -6);
    ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = 'rgba(122,74,40,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    // Bamboo spars.
    ctx.strokeStyle = 'rgba(146,96,52,0.7)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(sgn * 14, -4);
    ctx.quadraticCurveTo(sgn * 88, -26 + flex * 0.5, tipX - sgn * 4, tipY + 2); ctx.stroke();
    ctx.lineWidth = 1.4;
    for (const u of [0.35, 0.58, 0.8]) {
      ctx.beginPath();
      ctx.moveTo(lerp(sgn * 14, tipX, u), lerp(-4, tipY, u));
      ctx.lineTo(lerp(sgn * 16, tipX, u) - sgn * 6, lerp(14, tipY + 14, u));
      ctx.stroke();
    }
    // Wingtip lantern.
    const lr = 9 + Math.sin(t * 6 + sgn) * 0.8;
    const wg = ctx.createRadialGradient(tipX, tipY + 8, 0, tipX, tipY + 8, lr * 3.4);
    wg.addColorStop(0, 'rgba(255,190,90,0.75)'); wg.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = wg;
    ctx.beginPath(); ctx.arc(tipX, tipY + 8, lr * 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(tipX, tipY + 8, lr * 0.8, lr, 0, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.lanternRed; ctx.fill();
  }
  // Tail fins.
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sgn * 8, 26);
    ctx.quadraticCurveTo(sgn * 44, 30, sgn * 58, 52 + pitch * 18);
    ctx.quadraticCurveTo(sgn * 30, 48, sgn * 10, 42);
    ctx.closePath();
    ctx.fillStyle = '#e8c491'; ctx.fill();
    ctx.strokeStyle = 'rgba(122,74,40,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  // Parcel rack with the delivery bundle.
  ctx.fillStyle = '#7a4a28';
  ctx.fillRect(-26, 30, 52, 7);
  ctx.fillStyle = '#c98d54';
  ctx.fillRect(-19, 12, 38, 20);
  ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 2;
  ctx.strokeRect(-19, 12, 38, 20);
  ctx.beginPath(); ctx.moveTo(-19, 22); ctx.lineTo(19, 22);
  ctx.moveTo(0, 12); ctx.lineTo(0, 32); ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.fillRect(-8, 16, 16, 9);
  ctx.fillStyle = PALETTE.lanternRed;
  ctx.font = 'bold 8px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('POST', 0, 23);
  // The paper-lantern hull, ribs glowing from the lamp inside.
  const hull = ctx.createRadialGradient(-8, -14, 6, 0, 2, 58);
  hull.addColorStop(0, '#fff0c4');
  hull.addColorStop(0.55, '#ffd98a');
  hull.addColorStop(1, '#e8935a');
  ctx.beginPath(); ctx.ellipse(0, 0, 44, 36, 0, 0, Math.PI * 2);
  ctx.fillStyle = hull; ctx.fill();
  ctx.strokeStyle = 'rgba(160,80,40,0.65)'; ctx.lineWidth = 1.6;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.abs(i) * 12.5 + 2, 36, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1;
  }
  ctx.beginPath(); ctx.ellipse(0, 0, 44, 13, 0, 0, Math.PI * 2);
  ctx.strokeStyle = PALETTE.lanternRed; ctx.lineWidth = 3; ctx.stroke();
  // Courier's cap and scarf above the hull rim.
  ctx.fillStyle = '#3c5a78';
  ctx.beginPath(); ctx.ellipse(0, -34, 15, 8, 0, Math.PI, 0); ctx.fill();
  ctx.fillRect(-17, -36, 34, 4);
  ctx.strokeStyle = PALETTE.lanternRed; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, -28);
  ctx.quadraticCurveTo(26 + Math.sin(t * 9) * 5, -20, 40 + Math.sin(t * 7.3) * 8, -8 + Math.cos(t * 8) * 4);
  ctx.stroke();
  // Boost flame of lamp oil vapour.
  if (boosting) {
    const fl = 46 + Math.sin(t * 31) * 12;
    const fg = ctx.createLinearGradient(0, 34, 0, 34 + fl);
    fg.addColorStop(0, 'rgba(255,240,190,0.95)');
    fg.addColorStop(0.5, 'rgba(255,160,70,0.7)');
    fg.addColorStop(1, 'rgba(255,110,50,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-11, 34); ctx.lineTo(0, 34 + fl); ctx.lineTo(11, 34);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
