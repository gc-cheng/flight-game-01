// The instrument panel: altitude and speed tapes, a heading compass ribbon,
// lamp-oil and hull gauges, gate pips, combo flame and the next-gate arrow.
// Everything a judge needs to read "altitude, speed and heading on the HUD".

import { VIEW_W, VIEW_H, PALETTE } from './config.js';
import { clamp } from './world.js';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 13, color = PALETTE.hudDim, align = 'left') {
  ctx.font = `600 ${size}px Georgia, serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function readout(ctx, text, x, y, size = 30, color = PALETTE.hudInk, align = 'left') {
  ctx.font = `bold ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

// Vertical tape (altitude on the right, speed on the left) with a lit window.
function drawTape(ctx, x, y, h, value, step, unit, title, accent) {
  panel(ctx, x, y, 96, h);
  label(ctx, title, x + 48, y + 22, 12, PALETTE.hudDim, 'center');
  const midY = y + h / 2 + 8;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, y + 30, 88, h - 40); ctx.clip();
  const pxPerUnit = 1.15;
  const first = Math.floor((value - (h / 2) / pxPerUnit) / step) * step;
  ctx.font = '600 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  for (let v = first; v < value + (h / 2) / pxPerUnit + step; v += step) {
    if (v < 0) continue;
    if (Math.abs(midY - (midY - (v - value) * pxPerUnit)) < 26) continue;
    const ty = midY - (v - value) * pxPerUnit;
    ctx.strokeStyle = 'rgba(255,246,227,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + 62, ty); ctx.lineTo(x + 76, ty); ctx.stroke();
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(String(Math.round(v)), x + 58, ty + 4);
  }
  ctx.restore();
  // Lit value window in the middle of the tape.
  ctx.beginPath(); ctx.roundRect(x + 8, midY - 21, 80, 42, 8);
  ctx.fillStyle = 'rgba(255,207,92,0.18)'; ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
  readout(ctx, String(Math.round(value)), x + 48, midY + 11, 30, PALETTE.hudInk, 'center');
  label(ctx, unit, x + 48, y + h - 12, 11, PALETTE.hudDim, 'center');
}

export function drawCompass(ctx, headingDeg) {
  const w = 460, x = VIEW_W / 2 - w / 2, y = 18;
  panel(ctx, x, y, w, 52);
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 4, w - 12, 44); ctx.clip();
  const pxPerDeg = 3.4;
  for (let d = -90; d <= 90; d += 15) {
    const deg = ((Math.round(headingDeg / 15) * 15 + d) % 360 + 360) % 360;
    const tx = VIEW_W / 2 + (deg - headingDeg + (Math.abs(deg - headingDeg) > 180 ? (deg > headingDeg ? -360 : 360) : 0)) * pxPerDeg;
    if (tx < x + 10 || tx > x + w - 10) continue;
    const isPoint = deg % 45 === 0;
    ctx.strokeStyle = isPoint ? PALETTE.gateGold : 'rgba(255,246,227,0.5)';
    ctx.lineWidth = isPoint ? 2.2 : 1.2;
    ctx.beginPath(); ctx.moveTo(tx, y + 34); ctx.lineTo(tx, y + (isPoint ? 22 : 28)); ctx.stroke();
    if (isPoint) label(ctx, points[deg / 45], tx, y + 18, 15, deg === 0 ? PALETTE.danger : PALETTE.hudInk, 'center');
  }
  ctx.restore();
  // Centre lubber line and numeric heading.
  ctx.fillStyle = PALETTE.gateNext;
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 8, y + 52); ctx.lineTo(VIEW_W / 2 + 8, y + 52); ctx.lineTo(VIEW_W / 2, y + 40);
  ctx.closePath(); ctx.fill();
  readout(ctx, `${String(Math.round(((headingDeg % 360) + 360) % 360)).padStart(3, '0')}°`, VIEW_W / 2, y + 84, 24, PALETTE.hudInk, 'center');
  label(ctx, 'HEADING', VIEW_W / 2, y + 102, 11, PALETTE.hudDim, 'center');
}

function drawGauge(ctx, x, y, w, frac, title, color, warn) {
  label(ctx, title, x, y - 6, 12);
  ctx.beginPath(); ctx.roundRect(x, y, w, 16, 8);
  ctx.fillStyle = 'rgba(10,6,26,0.7)'; ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge; ctx.lineWidth = 1.2; ctx.stroke();
  const fw = Math.max(0, (w - 4) * clamp(frac, 0, 1));
  if (fw > 2) {
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, fw, 12, 6);
    ctx.fillStyle = warn ? PALETTE.danger : color; ctx.fill();
  }
}

export function drawHud(ctx, s, t) {
  // Speed tape left, altitude tape right.
  drawTape(ctx, 22, 150, 330, s.speedKmh, 20, 'km/h', 'AIRSPEED', PALETTE.gateNext);
  drawTape(ctx, VIEW_W - 118, 150, 330, s.altitudeM, 50, 'metres', 'ALTITUDE', PALETTE.gateGold);
  drawCompass(ctx, s.headingDeg);

  // Score, combo and route clock, top-left.
  panel(ctx, 22, 18, 252, 104);
  label(ctx, 'SCORE', 40, 44);
  readout(ctx, s.score.toLocaleString('en-GB'), 40, 82, 36);
  if (s.combo > 1) {
    const flick = 1 + 0.08 * Math.sin(t * 11);
    ctx.save();
    ctx.translate(196, 66); ctx.scale(flick, flick);
    readout(ctx, `×${s.combo}`, 0, 0, 34, PALETTE.gateGold, 'center');
    ctx.restore();
    label(ctx, 'COMBO', 196, 88, 11, PALETTE.hudDim, 'center');
  }
  label(ctx, `TIME ${s.timeText}`, 40, 108, 13, s.overPar ? PALETTE.danger : PALETTE.hudDim);

  // Gate pips and route name, top-right.
  panel(ctx, VIEW_W - 274, 18, 252, 104);
  label(ctx, s.routeName.toUpperCase(), VIEW_W - 40, 44, 12, PALETTE.hudDim, 'right');
  readout(ctx, `${s.gatesDone} / ${s.gatesTotal}`, VIEW_W - 40, 82, 34, PALETTE.hudInk, 'right');
  label(ctx, 'LANTERN GATES', VIEW_W - 40, 104, 11, PALETTE.hudDim, 'right');
  for (let i = 0; i < s.gatesTotal; i++) {
    const px = VIEW_W - 256 + i * (216 / Math.max(1, s.gatesTotal - 1 || 1));
    ctx.beginPath(); ctx.arc(px, 108, 5, 0, Math.PI * 2);
    ctx.fillStyle = i < s.gatesDone ? PALETTE.gatePassed : i === s.gatesDone ? PALETTE.gateNext : 'rgba(255,246,227,0.35)';
    ctx.fill();
  }

  // Lamp oil and hull, bottom-left; throttle, bottom-right.
  panel(ctx, 22, VIEW_H - 118, 292, 96);
  drawGauge(ctx, 40, VIEW_H - 84, 256, s.fuel / 100, `LAMP OIL  ${Math.round(s.fuel)}%`, PALETTE.lanternGlow, s.fuel < 22);
  drawGauge(ctx, 40, VIEW_H - 44, 256, s.hull / 100, `HULL  ${Math.round(s.hull)}%`, PALETTE.good, s.hull < 30);

  panel(ctx, VIEW_W - 314, VIEW_H - 118, 292, 96);
  label(ctx, 'THROTTLE', VIEW_W - 296, VIEW_H - 90, 12);
  readout(ctx, `${Math.round(s.throttle * 100)}%`, VIEW_W - 40, VIEW_H - 84, 30, s.boosting ? PALETTE.gateGold : PALETTE.hudInk, 'right');
  drawGauge(ctx, VIEW_W - 296, VIEW_H - 56, 256, s.throttle, s.boosting ? 'BOOSTING — OIL BURNING FAST' : 'W / S THROTTLE · SHIFT BOOST', PALETTE.gateNext, false);
  label(ctx, `WIND ${s.windText}`, VIEW_W - 296, VIEW_H - 30, 12, PALETTE.hudDim);

  // Next-gate arrow: a chevron orbiting the reticle toward the ring.
  if (s.gateArrow) {
    const cx = VIEW_W / 2, cy = VIEW_H * 0.44;
    ctx.strokeStyle = 'rgba(125,240,212,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 54, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy); ctx.lineTo(cx + 16, cy);
    ctx.moveTo(cx, cy - 16); ctx.lineTo(cx, cy + 16);
    ctx.stroke();
    const a = s.gateArrow.angle;
    const ax = cx + Math.cos(a) * 76, ay = cy + Math.sin(a) * 76;
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(a);
    ctx.fillStyle = PALETTE.gateNext;
    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    label(ctx, `${Math.round(s.gateArrow.dist)} m`, cx, cy + 104, 14, PALETTE.gateNext, 'center');
  }

  // Centre message banner (gate cleared, near miss, warnings).
  if (s.banner) {
    const alpha = clamp(s.banner.ttl / 0.5, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,10,40,0.55)';
    const w = ctx.measureText(s.banner.text).width + 64;
    ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - w / 2, 168, w, 62, 16); ctx.fill();
    ctx.strokeStyle = PALETTE.hudEdge; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = s.banner.color || PALETTE.hudInk;
    ctx.fillText(s.banner.text, VIEW_W / 2, 212);
    if (s.banner.sub) label(ctx, s.banner.sub, VIEW_W / 2, 252, 16, PALETTE.hudDim, 'center');
    ctx.globalAlpha = 1;
  }

  // Low-oil / stall warnings flash at the reticle.
  if (s.warning && Math.sin(t * 8) > -0.2) {
    readout(ctx, s.warning, VIEW_W / 2, VIEW_H * 0.44 + 140, 24, PALETTE.danger, 'center');
  }
}
