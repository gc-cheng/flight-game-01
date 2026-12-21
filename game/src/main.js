// Lantern Courier: Sky Route — game state, flight model and screens.
// You fly a paper-lantern glider on the evening post: thread every lantern
// gate on the route before the lamp oil runs dry, and bring the parcel home.

import { VIEW_W, VIEW_H, PALETTE, ROUTES, GRADES, WORLD_CEIL, GATE_RADIUS, NEAR_MISS_DIST } from './config.js';
import { buildRoute, clamp, lerp } from './world.js';
import { makeCamera, project, drawSky, drawPeaks, drawCloudSea, drawIsland, drawGate, drawOrb, drawCraft } from './render.js';
import { drawHud } from './hud.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const audio = makeAudio();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotMode = params.get('shot');

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

const game = {
  screen: 'title',           // title | help | flying | results
  routeIndex: 0,
  unlocked: Number(localStorage.getItem('lantern-courier-unlocked') || 0),
  best: JSON.parse(localStorage.getItem('lantern-courier-best') || '{}'),
  world: null,
  craft: null,
  cam: makeCamera(),
  particles: [],
  floaters: [],
  banner: null,
  result: null,
  t: 0,
  keys: new Set(),
  mouse: { x: VIEW_W / 2, y: VIEW_H / 2, down: false, active: false },
  autopilot: false,
};

function freshCraft() {
  return {
    x: 0, y: 165, z: 0, vx: 0, vy: 0, speed: 52, throttle: 0.55,
    bank: 0, pitchVis: 0, screenX: 0, screenY: 0, heading: 0,
    fuel: 100, hull: 100, boosting: false, stalled: false, invuln: 0,
  };
}

function startRoute(index) {
  game.routeIndex = index;
  game.world = buildRoute(index, seed);
  game.craft = freshCraft();
  game.craft.fuel = game.world.spec.fuel;
  game.score = 0; game.combo = 1; game.bestCombo = 1;
  game.gatesDone = 0; game.gatesMissed = 0; game.nearMisses = 0;
  game.time = 0; game.banner = null; game.particles = []; game.floaters = [];
  game.screen = 'flying';
  showBanner(game.world.spec.name, 'Thread every lantern gate — W/S throttle, mouse or arrows to steer', 3.2);
  audio.unlock();
}

function showBanner(text, sub, ttl = 1.8, color) {
  game.banner = { text, sub, ttl, color };
}

function burst(x, y, z, color, n = 26, spread = 26) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.3 + Math.random()) * spread;
    game.particles.push({
      x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 8, vz: (Math.random() - 0.5) * 18,
      life: 0.9 + Math.random() * 0.7, age: 0, color, size: 1.6 + Math.random() * 2.6,
    });
  }
}

function floater(x, y, z, text, color) {
  game.floaters.push({ x, y, z, text, color, age: 0 });
}

// --- Flight model -----------------------------------------------------------
// Throttle sets a target airspeed; climbing bleeds speed, diving gains it.
// Bank turns the nose (heading drifts, lateral velocity follows), pitch
// trades speed for altitude. Boost burns lamp oil three times as fast.

function updateFlight(dt) {
  const c = game.craft, spec = game.world.spec;
  const k = game.keys;
  if (k.has('KeyW') || k.has('Equal')) c.throttle = clamp(c.throttle + dt * 0.55, 0, 1);
  if (k.has('KeyS') || k.has('Minus')) c.throttle = clamp(c.throttle - dt * 0.55, 0, 1);
  c.boosting = (k.has('ShiftLeft') || k.has('ShiftRight') || game.mouse.down) && c.fuel > 0;

  let steerX = 0, steerY = 0;
  if (k.has('ArrowLeft') || k.has('KeyA')) steerX -= 1;
  if (k.has('ArrowRight') || k.has('KeyD')) steerX += 1;
  if (k.has('ArrowUp')) steerY += 1;
  if (k.has('ArrowDown')) steerY -= 1;
  if (game.mouse.active && steerX === 0 && steerY === 0) {
    steerX = clamp((game.mouse.x - VIEW_W / 2) / 330, -1, 1);
    steerY = clamp((VIEW_H * 0.46 - game.mouse.y) / 260, -1, 1);
  }
  if (game.autopilot) ({ steerX, steerY } = autopilotSteer());

  const authority = clamp(c.speed / 46, 0.35, 1.25); // controls answer at every speed, softer when slow
  const targetBank = steerX * 0.85 * authority;
  c.bank = lerp(c.bank, targetBank, 1 - Math.exp(-dt * 5.2));
  c.pitchVis = lerp(c.pitchVis, steerY * 0.7, 1 - Math.exp(-dt * 4.6));
  c.heading = lerp(c.heading, c.bank * 38, 1 - Math.exp(-dt * 1.6)); // degrees off course, for the compass
  c.vx = lerp(c.vx, Math.sin(c.bank) * c.speed * 0.92 + spec.wind, 1 - Math.exp(-dt * 2.6));
  c.vy = lerp(c.vy, steerY * 34 * authority - (c.stalled ? 26 : 0), 1 - Math.exp(-dt * 2.8));

  const targetSpeed = 26 + c.throttle * 58 + (c.boosting ? 34 : 0);
  c.speed = lerp(c.speed, targetSpeed, 1 - Math.exp(-dt * 0.9));
  c.speed -= c.vy * dt * 0.55;                          // climb costs, dive pays
  c.speed = clamp(c.speed, 12, 132);
  c.stalled = c.speed < 30;
  if (c.stalled && Math.random() < dt * 1.4) audio.stallWarn();

  c.x = clamp(c.x + c.vx * dt, -520, 520);
  c.y += c.vy * dt;
  c.z += c.speed * dt;
  c.screenX = lerp(c.screenX, c.bank * 120, 1 - Math.exp(-dt * 6));
  c.screenY = lerp(c.screenY, -c.pitchVis * 44, 1 - Math.exp(-dt * 6));
  c.invuln = Math.max(0, c.invuln - dt);

  const burn = (0.32 + c.throttle * 0.75) * (c.boosting ? 3.1 : 1);
  c.fuel = Math.max(0, c.fuel - burn * dt);
  game.time += dt;
  audio.flight(clamp(c.speed / 120, 0, 1), c.throttle, c.boosting);

  // Lamp-oil vapour trail.
  if (Math.random() < dt * (c.boosting ? 90 : 26)) {
    game.particles.push({
      x: c.x + (Math.random() - 0.5) * 6, y: c.y - 4, z: c.z - 6,
      vx: -c.vx * 0.25, vy: -6 - Math.random() * 6, vz: -14,
      life: 0.8 + Math.random() * 0.6, age: 0,
      color: c.boosting ? '#ffb347' : 'rgba(255,217,138,0.8)', size: c.boosting ? 3.4 : 2.2,
    });
  }
  checkGatesAndPickups(dt);
  checkCollisions(dt);
  if (c.y >= WORLD_CEIL) { c.y = WORLD_CEIL; c.vy = Math.min(c.vy, 0); }
  if (c.y <= 14) return endRun(false, 'Down in the cloud sea');
  if (c.fuel <= 0 && c.speed < 34) return endRun(false, 'The lamp went out');
  if (c.hull <= 0) return endRun(false, 'The glider came apart');
}

function autopilotSteer() {
  const c = game.craft;
  const gate = game.world.gates.find(g => g.state === 'waiting');
  if (!gate) return { steerX: 0, steerY: clamp((180 - c.y) / 60, -1, 1) };
  return {
    steerX: clamp((gate.x - c.x) / 90, -1, 1),
    steerY: clamp((gate.y - c.y) / 55, -1, 1),
  };
}

function checkGatesAndPickups(dt) {
  const c = game.craft;
  for (const gate of game.world.gates) {
    if (gate.state !== 'waiting') continue;
    if (c.z >= gate.z) {
      const dist = Math.hypot(c.x - gate.x, c.y - gate.y);
      if (dist <= GATE_RADIUS) {
        gate.state = 'passed';
        game.gatesDone++;
        const centred = dist < GATE_RADIUS * 0.38;
        const points = Math.round((centred ? 300 : 200) * game.combo);
        game.score += points;
        burst(gate.x, gate.y, gate.z, centred ? '#7df0d4' : '#ffcf5c', centred ? 44 : 28, 34);
        floater(gate.x, gate.y + 16, gate.z, centred ? `CENTRE +${points}` : `+${points}`, centred ? '#7df0d4' : '#ffcf5c');
        audio.gateChime(game.combo);
        game.combo = Math.min(9, game.combo + 1);
        game.bestCombo = Math.max(game.bestCombo, game.combo);
        if (game.gatesDone === game.world.gates.length) {
          showBanner('All gates threaded!', 'Bring the parcel home to the dock island', 2.6, PALETTE.gatePassed);
        } else if (game.combo >= 4) {
          showBanner(`Combo ×${game.combo}`, null, 1.1, PALETTE.gateGold);
        }
      } else {
        gate.state = 'missed';
        game.gatesMissed++;
        game.combo = 1;
        showBanner('Gate missed', 'The combo cools — the next ring is lit teal', 1.6, PALETTE.danger);
        audio.thud();
      }
    }
  }
  for (const orb of game.world.orbs) {
    if (!orb.taken && Math.abs(c.z - orb.z) < 16 && Math.hypot(c.x - orb.x, c.y - orb.y) < 24) {
      orb.taken = true;
      c.fuel = Math.min(100, c.fuel + 16);
      game.score += 50;
      burst(orb.x, orb.y, orb.z, '#ffd98a', 20, 20);
      floater(orb.x, orb.y + 12, orb.z, '+ OIL', '#ffd98a');
      audio.orbPickup();
    }
  }
  // Delivery: reach the dock island after the last gate.
  const dock = game.world.dock;
  if (c.z > dock.z - 30 && game.gatesDone + game.gatesMissed >= game.world.gates.length) {
    endRun(true, 'Parcel delivered');
  }
}

function checkCollisions(dt) {
  const c = game.craft;
  for (const isl of game.world.islands) {
    const dz = isl.z - c.z;
    if (dz < -isl.radius || dz > isl.radius + 60) continue;
    const dx = c.x - isl.x, dy = c.y - isl.y;
    const horiz = Math.hypot(dx, dz);
    const overCap = horiz < isl.radius * 0.92 && dy > -6 && dy < 26;
    const inCone = horiz < isl.radius * (1 - clamp(-dy / isl.depth, 0, 1) * 0.8) && dy <= -6 && dy > -isl.depth;
    if ((overCap || inCone) && c.invuln <= 0) {
      c.hull -= overCap && c.vy < -14 ? 34 : 20;
      c.invuln = 1.1;
      c.vy = Math.abs(c.vy) * 0.6 + 20;
      c.vx += (dx >= 0 ? 1 : -1) * 26;
      c.speed = Math.max(30, c.speed * 0.72);
      game.combo = 1;
      game.cam.shake = 1;
      burst(c.x, c.y, c.z + 8, '#e2483d', 30, 30);
      showBanner('Hull strike!', 'Climb away — the pines are unforgiving', 1.5, PALETTE.danger);
      audio.thud();
    } else if (!isl.nearMissed && dz < 0 && dz > -40 && horiz > isl.radius && horiz < isl.radius + NEAR_MISS_DIST && Math.abs(dy) < 30 && c.speed > 62) {
      isl.nearMissed = true;
      game.nearMisses++;
      const points = 120 * game.combo;
      game.score += points;
      floater(c.x, c.y + 14, c.z + 20, `NEAR MISS +${points}`, '#ffb347');
      audio.nearMiss();
    }
  }
}

function endRun(delivered, reason) {
  if (game.screen !== 'flying') return;
  const spec = game.world.spec;
  const gateFrac = game.gatesDone / spec.gates;
  const timeBonus = delivered ? Math.max(0, Math.round((spec.parTime - game.time) * 22)) : 0;
  const hullBonus = delivered ? Math.round(game.craft.hull * 4) : 0;
  const oilBonus = delivered ? Math.round(game.craft.fuel * 3) : 0;
  game.score += timeBonus + hullBonus + oilBonus;
  const maxScore = spec.gates * 300 * 4 + 1600;
  const grade = GRADES.find(g => game.score / maxScore >= g.min) || GRADES[GRADES.length - 1];
  game.result = {
    delivered, reason, grade, timeBonus, hullBonus, oilBonus, gateFrac,
    time: game.time, score: game.score,
  };
  if (delivered) {
    game.unlocked = Math.max(game.unlocked, Math.min(ROUTES.length - 1, game.routeIndex + 1));
    localStorage.setItem('lantern-courier-unlocked', String(game.unlocked));
    const prev = game.best[game.routeIndex] || 0;
    if (game.score > prev) {
      game.best[game.routeIndex] = game.score;
      localStorage.setItem('lantern-courier-best', JSON.stringify(game.best));
    }
    audio.fanfare(true);
  } else {
    audio.fanfare(false);
    if (reason.includes('cloud')) audio.splash();
  }
  audio.silence();
  game.screen = 'results';
}

// --- Scene rendering --------------------------------------------------------

function updateCamera(dt) {
  const c = game.craft, cam = game.cam;
  cam.x = lerp(cam.x, c.x * 0.84, 1 - Math.exp(-dt * 4.5));
  cam.y = lerp(cam.y, c.y + 17, 1 - Math.exp(-dt * 4.5));
  cam.z = c.z - 48;
  cam.roll = lerp(cam.roll, -c.bank * 0.34, 1 - Math.exp(-dt * 5));
  cam.pitch = lerp(cam.pitch, -c.pitchVis * 0.5, 1 - Math.exp(-dt * 4));
  cam.shake = Math.max(0, cam.shake - dt * 2.4);
}

function drawWorld() {
  const { world, cam } = game;
  const dusk = world.spec.dusk;
  ctx.save();
  if (cam.shake > 0) {
    ctx.translate((Math.random() - 0.5) * 14 * cam.shake, (Math.random() - 0.5) * 10 * cam.shake);
  }
  drawSky(ctx, dusk, game.t);
  drawPeaks(ctx, cam, world.peaks, dusk);
  drawCloudSea(ctx, cam, world.clouds.filter(cl => cl.y < 120), dusk, game.t);
  // Islands, gates and orbs far-to-near so nearer ones overlap correctly.
  const drawables = [];
  for (const isl of world.islands) if (isl.z > cam.z - 80) drawables.push({ z: isl.z, fn: () => drawIsland(ctx, cam, isl, dusk, game.t) });
  const nextGate = world.gates.find(g => g.state === 'waiting');
  for (const gate of world.gates) if (gate.z > cam.z - 40) drawables.push({ z: gate.z, fn: () => drawGate(ctx, cam, gate, gate === nextGate, game.t) });
  for (const orb of world.orbs) if (orb.z > cam.z - 20) drawables.push({ z: orb.z, fn: () => drawOrb(ctx, cam, orb, game.t) });
  drawables.sort((a, b) => b.z - a.z).forEach(d => d.fn());
  drawCloudSea(ctx, cam, world.clouds.filter(cl => cl.y >= 120), dusk, game.t);
  drawParticles();
  drawFloaters();
  // Speed streaks at boost.
  if (game.craft.boosting && game.screen === 'flying') {
    ctx.strokeStyle = 'rgba(255,240,210,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + game.t * 2;
      const r0 = 300 + ((i * 67 + game.t * 900) % 260);
      ctx.beginPath();
      ctx.moveTo(VIEW_W / 2 + Math.cos(a) * r0, VIEW_H / 2 + Math.sin(a) * r0 * 0.72);
      ctx.lineTo(VIEW_W / 2 + Math.cos(a) * (r0 + 54), VIEW_H / 2 + Math.sin(a) * (r0 + 54) * 0.72);
      ctx.stroke();
    }
  }
  drawCraft(ctx, game.craft, game.t, game.craft.boosting && game.screen === 'flying');
  ctx.restore();
  // Vignette to seat the HUD.
  const v = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  v.addColorStop(0, 'rgba(10,4,26,0)');
  v.addColorStop(1, 'rgba(10,4,26,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawParticles() {
  for (const p of game.particles) {
    const pr = project(game.cam, p.x, p.y, p.z);
    if (!pr) continue;
    ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, Math.max(1, p.size * pr.s * 1.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters() {
  ctx.textAlign = 'center';
  for (const f of game.floaters) {
    const pr = project(game.cam, f.x, f.y + f.age * 16, f.z);
    if (!pr) continue;
    ctx.globalAlpha = clamp(1.4 - f.age, 0, 1);
    ctx.font = `bold ${clamp(30 * pr.s, 15, 40)}px Georgia, serif`;
    ctx.fillStyle = 'rgba(20,10,40,0.7)';
    ctx.fillText(f.text, pr.x + 2, pr.y + 2);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, pr.x, pr.y);
  }
  ctx.globalAlpha = 1;
}

function hudState() {
  const c = game.craft, spec = game.world.spec;
  const nextGate = game.world.gates.find(g => g.state === 'waiting');
  let gateArrow = null;
  if (nextGate) {
    const pr = project(game.cam, nextGate.x, nextGate.y, nextGate.z);
    const dx = (pr ? pr.x : VIEW_W / 2) - VIEW_W / 2;
    const dy = (pr ? pr.y : VIEW_H * 0.44) - VIEW_H * 0.44;
    gateArrow = {
      angle: Math.atan2(dy, dx),
      dist: Math.hypot(nextGate.x - c.x, nextGate.y - c.y, nextGate.z - c.z),
    };
  }
  const mm = String(Math.floor(game.time / 60)).padStart(1, '0');
  const ss = String(Math.floor(game.time % 60)).padStart(2, '0');
  return {
    speedKmh: c.speed * 2.4,
    altitudeM: c.y * 3,
    headingDeg: c.heading,
    score: game.score, combo: game.combo,
    timeText: `${mm}:${ss}  (par ${spec.parTime}s)`,
    overPar: game.time > spec.parTime,
    routeName: spec.name,
    gatesDone: game.gatesDone, gatesTotal: spec.gates,
    fuel: c.fuel, hull: c.hull, throttle: c.throttle, boosting: c.boosting,
    windText: spec.wind === 0 ? 'CALM' : `${spec.wind > 0 ? '→' : '←'} ${Math.abs(spec.wind) * 2} km/h`,
    gateArrow,
    banner: game.banner,
    warning: c.stalled ? 'STALL — NOSE DOWN, ADD THROTTLE' : c.fuel < 15 ? 'LAMP OIL LOW' : null,
  };
}

// --- Screens ----------------------------------------------------------------

function bigTitle(text, y, size, color = PALETTE.hudInk) {
  ctx.font = `bold ${size}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,10,40,0.65)';
  ctx.fillText(text, VIEW_W / 2 + 3, y + 3);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW_W / 2, y);
}

function menuButton(x, y, w, h, title, sub, enabled, hover) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = !enabled ? 'rgba(24,12,48,0.45)' : hover ? 'rgba(255,207,92,0.28)' : 'rgba(24,12,48,0.62)';
  ctx.fill();
  ctx.strokeStyle = enabled ? PALETTE.hudEdge : 'rgba(255,246,227,0.25)';
  ctx.lineWidth = hover && enabled ? 2.6 : 1.4;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillStyle = enabled ? PALETTE.hudInk : 'rgba(255,246,227,0.4)';
  ctx.fillText(title, x + 26, y + 40);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = enabled ? PALETTE.hudDim : 'rgba(255,246,227,0.3)';
  ctx.fillText(sub, x + 26, y + 68);
}

const routeButtons = ROUTES.map((r, i) => ({ x: VIEW_W / 2 - 330, y: 392 + i * 104, w: 660, h: 88, index: i }));

function drawTitle() {
  // A slow cinematic drift over route I behind the menu.
  if (!game.world || game.screen !== 'title') { /* world staged by stageTitle */ }
  drawWorld();
  ctx.fillStyle = 'rgba(16,7,38,0.34)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  bigTitle('LANTERN COURIER', 138, 76, '#ffd98a');
  bigTitle('— S K Y   R O U T E —', 192, 30, PALETTE.gateNext);
  ctx.font = 'italic 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('The evening post flies by lantern light. Thread the gates, mind the oil, bring the parcel home.', VIEW_W / 2, 238);
  ROUTES.forEach((r, i) => {
    const b = routeButtons[i];
    const enabled = i <= game.unlocked;
    const hover = game.mouse.x > b.x && game.mouse.x < b.x + b.w && game.mouse.y > b.y && game.mouse.y < b.y + b.h;
    const best = game.best[i] ? `   ·   best ${game.best[i].toLocaleString('en-GB')}` : '';
    menuButton(b.x, b.y, b.w, b.h,
      enabled ? `${r.name}${best}` : `${r.name}  🔒`,
      enabled ? `${r.blurb}  (${r.gates} gates · par ${r.parTime}s)` : 'Deliver the previous route to unlock this sky.',
      enabled, hover);
  });
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.textAlign = 'center';
  ctx.fillText('Click a route or press 1–3 · H for the flight manual · M sound on/off', VIEW_W / 2, 748);
}

function drawHelp() {
  drawWorld();
  ctx.fillStyle = 'rgba(16,7,38,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  bigTitle('FLIGHT MANUAL', 120, 48, '#ffd98a');
  const lines = [
    ['Steer', 'Mouse, or ← → to bank and ↑ ↓ to climb and dive (A/D also bank)'],
    ['Throttle', 'W / S — the glider answers at every speed, softer when slow'],
    ['Boost', 'Hold Shift or mouse button — fast, but the lamp oil burns threefold'],
    ['Gates', 'Thread the teal ring next; dead centre pays half as much again'],
    ['Combo', 'Each gate raises the multiplier; a miss or a hull strike cools it'],
    ['Near miss', 'Skim an island fast for bonus points — if you dare'],
    ['Oil orbs', 'Golden lanterns between gates refill the lamp'],
    ['Stall', 'Too slow and the nose drops: dive and add throttle'],
    ['Delivery', 'After the last gate, fly on to the dock island to land the parcel'],
  ];
  ctx.textAlign = 'left';
  lines.forEach(([k, v], i) => {
    const y = 196 + i * 52;
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillStyle = PALETTE.gateGold;
    ctx.fillText(k, VIEW_W / 2 - 430, y);
    ctx.font = '20px Georgia, serif';
    ctx.fillStyle = PALETTE.hudInk;
    ctx.fillText(v, VIEW_W / 2 - 250, y);
  });
  ctx.textAlign = 'center';
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('Press H or click to return', VIEW_W / 2, 730);
}

function drawResults() {
  drawWorld();
  ctx.fillStyle = 'rgba(16,7,38,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const r = game.result;
  bigTitle(r.delivered ? 'PARCEL DELIVERED' : 'ROUTE LOST', 150, 58, r.delivered ? '#8be28b' : PALETTE.danger);
  ctx.font = 'italic 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(`${game.world.spec.name} — ${r.reason}`, VIEW_W / 2, 196);
  // Grade stamp.
  ctx.save();
  ctx.translate(VIEW_W / 2 - 300, 360);
  ctx.rotate(-0.1);
  ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.strokeStyle = PALETTE.lanternRed; ctx.lineWidth = 6; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 78, 0, Math.PI * 2);
  ctx.lineWidth = 2; ctx.stroke();
  ctx.font = 'bold 96px Georgia, serif';
  ctx.fillStyle = PALETTE.lanternRed;
  ctx.textAlign = 'center';
  ctx.fillText(r.grade.letter, 0, 36);
  ctx.restore();
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillStyle = PALETTE.hudInk;
  ctx.fillText(r.grade.word, VIEW_W / 2 - 300, 510);
  const rows = [
    ['Gates threaded', `${game.gatesDone} / ${game.world.spec.gates}`],
    ['Best combo', `×${game.bestCombo}`],
    ['Near misses', String(game.nearMisses)],
    ['Flight time', `${r.time.toFixed(1)}s  (par ${game.world.spec.parTime}s)`],
    ['Time bonus', `+${r.timeBonus}`],
    ['Hull & oil bonus', `+${r.hullBonus + r.oilBonus}`],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([k, v], i) => {
    const y = 268 + i * 46;
    ctx.font = '20px Georgia, serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(k, VIEW_W / 2 - 60, y);
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillStyle = PALETTE.hudInk;
    ctx.textAlign = 'right';
    ctx.fillText(v, VIEW_W / 2 + 340, y);
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(255,246,227,0.18)';
    ctx.beginPath(); ctx.moveTo(VIEW_W / 2 - 60, y + 14); ctx.lineTo(VIEW_W / 2 + 340, y + 14); ctx.stroke();
  });
  bigTitle(`SCORE  ${r.score.toLocaleString('en-GB')}`, 612, 44, '#ffd98a');
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.textAlign = 'center';
  const next = game.routeIndex < ROUTES.length - 1 && r.delivered;
  ctx.fillText(next ? 'Enter — next route · R — fly this route again · Esc — route board'
    : 'R — fly this route again · Esc — route board', VIEW_W / 2, 700);
}

// --- Input ------------------------------------------------------------------

addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  game.keys.add(e.code);
  audio.unlock();
  if (e.code === 'KeyM') audio.setMuted(!audio.isMuted());
  if (game.screen === 'title') {
    if (e.code === 'KeyH') game.screen = 'help';
    const idx = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
    if (idx >= 0 && idx <= game.unlocked) { audio.click(); startRoute(idx); }
  } else if (game.screen === 'help') {
    if (e.code === 'KeyH' || e.code === 'Escape') game.screen = 'title';
  } else if (game.screen === 'flying') {
    if (e.code === 'Escape') { audio.silence(); stageTitle(); }
    if (e.code === 'KeyR') startRoute(game.routeIndex);
  } else if (game.screen === 'results') {
    if (e.code === 'KeyR') startRoute(game.routeIndex);
    if (e.code === 'Escape') stageTitle();
    if (e.code === 'Enter' && game.result.delivered && game.routeIndex < ROUTES.length - 1) startRoute(game.routeIndex + 1);
  }
});
addEventListener('keyup', e => game.keys.delete(e.code));

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * VIEW_W,
    y: (e.clientY - rect.top) / rect.height * VIEW_H,
  };
}
canvas.addEventListener('mousemove', e => {
  const p = canvasPos(e);
  game.mouse.x = p.x; game.mouse.y = p.y; game.mouse.active = true;
});
canvas.addEventListener('mousedown', e => {
  const p = canvasPos(e);
  game.mouse.down = true;
  audio.unlock();
  if (game.screen === 'title') {
    for (const b of routeButtons) {
      if (b.index <= game.unlocked && p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) {
        audio.click();
        startRoute(b.index);
      }
    }
  } else if (game.screen === 'help') {
    game.screen = 'title';
  } else if (game.screen === 'results') {
    stageTitle();
  }
});
addEventListener('mouseup', () => { game.mouse.down = false; });
canvas.addEventListener('touchmove', e => {
  const t = e.touches[0];
  const p = canvasPos(t);
  game.mouse.x = p.x; game.mouse.y = p.y; game.mouse.active = true;
  e.preventDefault();
}, { passive: false });

// --- Staging for screenshots and the title backdrop -------------------------

function stageTitle() {
  game.screen = 'title';
  game.world = buildRoute(0, seed);
  game.craft = freshCraft();
  game.craft.z = 260; game.craft.y = 185; game.craft.bank = 0.28;
  game.autopilot = false;
  updateCamera(10);
}

function stageShot(kind) {
  if (kind === 'title') { stageTitle(); return; }
  if (kind === 'results') {
    startRoute(1);
    game.autopilot = true;
    // Fly the route headlessly until delivered, then show the results board.
    for (let i = 0; i < 60 * 130 && game.screen === 'flying'; i++) step(1 / 60);
    if (game.screen === 'flying') endRun(true, 'Parcel delivered');
    return;
  }
  // flight / boost: autopilot into the prettiest stretch, then freeze mid-action.
  startRoute(kind === 'boost' ? 2 : 0);
  game.autopilot = true;
  const targetZ = kind === 'boost' ? 1360 : 840;
  for (let i = 0; i < 60 * 60 && game.craft.z < targetZ && game.screen === 'flying'; i++) step(1 / 60);
  if (kind === 'boost') {
    game.keys.add('ShiftLeft');
    game.craft.throttle = 1;
    for (let i = 0; i < 50; i++) step(1 / 60);
    game.banner = { text: 'NEAR MISS +360', sub: null, ttl: 1.6, color: '#ffb347' };
  } else {
    game.banner = { text: 'CENTRE +600', sub: 'Combo ×3 — the route is lit', ttl: 1.8, color: '#7df0d4' };
  }
  game.autopilot = false;
}

// --- Main loop --------------------------------------------------------------

function step(dt) {
  game.t += dt;
  if (game.banner) {
    game.banner.ttl -= dt;
    if (game.banner.ttl <= 0) game.banner = null;
  }
  for (const p of game.particles) {
    p.age += dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= 9 * dt;
  }
  game.particles = game.particles.filter(p => p.age < p.life);
  for (const f of game.floaters) f.age += dt;
  game.floaters = game.floaters.filter(f => f.age < 1.5);
  if (game.screen === 'flying') {
    updateFlight(dt);
    updateCamera(dt);
  } else if (game.screen === 'title' || game.screen === 'help') {
    game.craft.z += dt * 26;
    game.craft.y = 185 + Math.sin(game.t * 0.4) * 16;
    game.craft.bank = Math.sin(game.t * 0.3) * 0.3;
    if (game.craft.z > 2400) game.craft.z = 120;
    updateCamera(dt);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
  frame.last = now;
  if (!shotMode) step(dt);
  if (game.screen === 'title') drawTitle();
  else if (game.screen === 'help') drawHelp();
  else if (game.screen === 'results') drawResults();
  else {
    drawWorld();
    drawHud(ctx, hudState(), game.t);
  }
  requestAnimationFrame(frame);
}

if (shotMode) stageShot(shotMode);
else stageTitle();
requestAnimationFrame(frame);

// Exposed for the smoke test: drive the game and read its state.
window.__lanternCourier = { game, startRoute, step, stageShot };
