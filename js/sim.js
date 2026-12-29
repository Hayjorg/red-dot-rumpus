// Red Dot Rumpus: the cat brain and the room. Pure logic (no DOM), so Node tests can run it.
// Cats notice a moving dot, stalk it, wiggle their rear, and pounce where it is going.
import { W, H, WALL, ITEM_VALUE } from './rooms.js';

export const KINDS = {
  regular: { label: 'regular', spd: 1, notice: 440, wiggle: [0.35, 0.7], swat: 0.6, sleepT: 1.1, size: 1, leap: 340 },
  zoomie: { label: 'zoomie', spd: 1.45, notice: 520, wiggle: [0.15, 0.35], swat: 0.5, sleepT: 1.7, size: 0.95, leap: 400 },
  chonk: { label: 'chonk', spd: 0.66, notice: 360, wiggle: [0.6, 1.0], swat: 1.4, sleepT: 0.7, size: 1.32, leap: 260 },
  sleepy: { label: 'sleepy', spd: 0.85, notice: 330, wiggle: [0.5, 0.9], swat: 0.35, sleepT: 0.5, size: 1.05, leap: 310, napper: true },
  kitten: { label: 'kitten', spd: 1.2, notice: 620, wiggle: [0.2, 0.5], swat: 0.8, sleepT: 1.5, size: 0.72, leap: 280, fickle: true }
};
export const FURS = [
  { name: 'ginger', body: '#e8913f', dark: '#b45f22', light: '#f7d3a6', pattern: 'tabby' },
  { name: 'midnight', body: '#2a2a33', dark: '#16161c', light: '#45454f', pattern: 'solid', eyes: '#c8e35a' },
  { name: 'grey', body: '#8d939c', dark: '#5f656e', light: '#c9cdd3', pattern: 'tabby' },
  { name: 'calico', body: '#f4efe6', dark: '#2d2a28', light: '#e08a3c', pattern: 'calico' },
  { name: 'tuxedo', body: '#25252b', dark: '#111', light: '#f4f1ea', pattern: 'tux' },
  { name: 'cream', body: '#efd9b4', dark: '#cfae7c', light: '#fbf1df', pattern: 'tabby' },
  { name: 'point', body: '#efe4cf', dark: '#5a4337', light: '#fff8ea', pattern: 'point', eyes: '#5aa7e8' },
  { name: 'snow', body: '#f6f3ee', dark: '#d9d2c8', light: '#fff', pattern: 'spots' }
];
export const NAMES = ['Biscuit', 'Noodle', 'Mochi', 'Pickles', 'Beans', 'Waffles', 'Sir Fluff', 'Toast', 'Pudding', 'Gizmo', 'Olive', 'Pretzel', 'Meatball', 'Dumpling', 'Socks', 'Pepper', 'Nugget', 'Tofu'];
export const DOT_COLORS = ['#ff3b3b', '#38b6ff', '#58e05a', '#ffcf2e'];
export const DOT_SHAPES = ['circle', 'diamond', 'star', 'ring'];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hyp = Math.hypot;
export function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const inRect = (r, x, y, m = 0) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;
const CHASE = new Set(['stalk', 'wiggle', 'pounce', 'pat', 'skid']);
const CALM = new Set(['idle', 'wander', 'groom', 'search', 'eat']);

export function makeGame(room, opts = {}) {
  const R = rng(opts.seed || 1), pick = a => a[(R() * a.length) | 0];
  const furn = room.furniture.map((f, i) => Object.assign({}, f, { i }));
  const w = {
    room, mode: room.mode, furn, R, t: 0, time: opts.time || room.time, left: room.time, over: false, won: false, stars: 0,
    score: 0, cats: [], items: [], beds: room.beds.map((b, i) => Object.assign({ i }, b)), events: [],
    cushions: (room.cushions || []).slice(0, Math.max(2, opts.players || 2)).map((c, i) => ({ x: c.x, y: c.y, r: 62, owner: i })),
    dots: [0, 1, 2, 3].map(i => ({ i, on: false, x: W / 2, y: H / 2, px: W / 2, py: H / 2, vx: 0, vy: 0, spd: 0, lastX: W / 2, lastY: H / 2, treatCd: 0, score: 0, catches: 0, seen: false })),
    vac: null, total: 0, smashed: 0, asleep: 0
  };
  for (const f of furn) for (const it of (f.items || [])) w.items.push({ kind: it.kind, x: it.x, y: it.y, top: f.i, vx: 0, vy: 0, state: 'rest', z: 0, ft: 0, r: it.kind === 'cake' || it.kind === 'lamp' ? 18 : 13, value: ITEM_VALUE[it.kind] || 1, rot: R() * 6.28, spin: 0 });
  w.total = w.items.reduce((s, i) => s + i.value, 0);
  const kinds = ['regular', 'zoomie', 'chonk', 'sleepy', 'kitten', 'regular'];
  const names = NAMES.slice().sort(() => R() - 0.5), furs = FURS.slice().sort(() => R() - 0.5);
  for (let n = 0; n < room.cats; n++) {
    const kind = n < kinds.length ? kinds[(n + (opts.seed || 1)) % kinds.length] : pick(Object.keys(KINDS)), k = KINDS[kind];
    const c = { id: n, name: names[n % names.length], kind, k, fur: furs[n % furs.length], r: 29 * k.size, x: 0, y: 0, vx: 0, vy: 0, dir: R() * 6.28, up: null, z: 0,
      state: 'idle', st: 0, wait: 0.5 + R() * 2, int: [0, 0, 0, 0], target: -1, gx: 0, gy: 0, wake: 0, bed: -1, slot: 0, cushion: -1, scaredCd: 0, hopT: 0, tail: R() * 6, meowCd: 2 + R() * 5, blink: R() * 4, stuck: 0, lastCatch: -9 };
    for (let tries = 0; tries < 200; tries++) {
      c.x = WALL + 80 + R() * (W - 2 * WALL - 160); c.y = WALL + 80 + R() * (H - 2 * WALL - 160);
      if (!blocked(w, c.x, c.y, c.r + 10) && !w.beds.some(b => hyp(b.x - c.x, b.y - c.y) < b.r + 90) && !w.cushions.some(b => hyp(b.x - c.x, b.y - c.y) < 160) && !w.cats.some(o => hyp(o.x - c.x, o.y - c.y) < 90)) break;
    }
    w.cats.push(c);
  }
  if (room.vacuum) { w.vac = { x: W / 2, y: H - 150, a: -Math.PI / 2 + 0.6, r: 34, spd: room.vacSpeed || 115, turn: 0, scaredT: 0 }; for (let i = 0; i < 80 && (blocked(w, w.vac.x, w.vac.y, 40) || w.beds.some(b => hyp(b.x - w.vac.x, b.y - w.vac.y) < b.r + 60) || w.cushions.some(b => hyp(b.x - w.vac.x, b.y - w.vac.y) < b.r + 60)); i++) { w.vac.x = 200 + R() * 1200; w.vac.y = 200 + R() * 500; } }
  return w;
}

export function blocked(w, x, y, r) {
  if (x < WALL + r || x > W - WALL - r || y < WALL + r || y > H - WALL - r) return true;
  return w.furn.some(f => inRect(f, x, y, r));
}
const topAt = (w, x, y) => { for (const f of w.furn) if (f.type === 'top' && inRect(f, x, y)) return f.i; return null; };
function pushOut(f, c) {
  const nx = clamp(c.x, f.x, f.x + f.w), ny = clamp(c.y, f.y, f.y + f.h), dx = c.x - nx, dy = c.y - ny, d = hyp(dx, dy);
  if (d >= c.r) return false;
  if (d > 1e-6) { c.x = nx + dx / d * c.r; c.y = ny + dy / d * c.r; }
  else { const l = c.x - f.x, r = f.x + f.w - c.x, t = c.y - f.y, b = f.y + f.h - c.y, m = Math.min(l, r, t, b);
    if (m === l) c.x = f.x - c.r; else if (m === r) c.x = f.x + f.w + c.r; else if (m === t) c.y = f.y - c.r; else c.y = f.y + f.h + c.r; }
  return true;
}
// a landing spot a cat can stand on (outside blocks, inside walls)
function landable(w, x, y, r) {
  const p = { x: clamp(x, WALL + r, W - WALL - r), y: clamp(y, WALL + r, H - WALL - r), r };
  for (let k = 0; k < 3; k++) for (const f of w.furn) if (f.type === 'block') pushOut(f, p);
  p.x = clamp(p.x, WALL + r, W - WALL - r); p.y = clamp(p.y, WALL + r, H - WALL - r);
  return p;
}

function setState(c, s, t = 0) { c.state = s; c.st = 0; c.wait = t; }
const ev = (w, e) => w.events.push(e);

function move(w, c, dx, dy) {
  c.x += dx; c.y += dy;
  c.x = clamp(c.x, WALL + c.r, W - WALL - c.r); c.y = clamp(c.y, WALL + c.r, H - WALL - c.r);
  let hit = false;
  if (c.up != null) {
    const f = w.furn[c.up];
    if (!inRect(f, c.x, c.y, 2)) { c.up = null; c.hopT = 0.25; pushOut(f, c); ev(w, { t: 'hop', cat: c }); }
  } else for (const f of w.furn) if (f.type !== 'bed' && pushOut(f, c)) hit = true;
  return hit;
}
function walkTo(w, c, x, y, speed, dt) {
  const dx = x - c.x, dy = y - c.y, d = hyp(dx, dy);
  if (d < 2) { c.vx = c.vy = 0; return d; }
  const s = Math.min(d, speed * dt), ox = c.x, oy = c.y;
  turnTo(c, Math.atan2(dy, dx), dt * 9);
  const hit = move(w, c, dx / d * s, dy / d * s);
  if (hit) { // slide around furniture: try sideways
    const side = ((c.id + Math.floor(w.t / 2)) % 2 ? 1 : -1);
    move(w, c, -dy / d * s * 0.9 * side, dx / d * s * 0.9 * side);
  }
  const moved = hyp(c.x - ox, c.y - oy); c.stuck = moved < s * 0.25 ? c.stuck + dt : Math.max(0, c.stuck - dt);
  c.vx = (c.x - ox) / dt; c.vy = (c.y - oy) / dt;
  return d;
}
function turnTo(c, a, k) { let d = ((a - c.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI; c.dir += clamp(d, -k, k); }

function wanderGoal(w, c) {
  for (let i = 0; i < 20; i++) {
    if (c.up != null && w.R() < 0.75) { const f = w.furn[c.up]; const x = f.x + 15 + w.R() * (f.w - 30), y = f.y + 15 + w.R() * (f.h - 30); c.gx = x; c.gy = y; return; }
    const a = w.R() * 6.28, d = 80 + w.R() * 260, x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
    if (!blocked(w, x, y, c.r)) { c.gx = x; c.gy = y; return; }
  }
  c.gx = c.x; c.gy = c.y;
}
function goIdle(w, c, t) { setState(c, 'idle', t ?? 0.8 + w.R() * 2.2); c.target = -1; }
function startChase(w, c, i) {
  if (c.state === 'sleep' || c.state === 'settle') { c.bed = -1; }
  if (c.state === 'loaf') c.cushion = -1;
  c.target = i; setState(c, 'stalk');
  if (c.meowCd <= 0 && w.R() < 0.35) { ev(w, { t: 'chirp', cat: c }); c.meowCd = 3 + w.R() * 4; }
}
function bedCount(w, b) { return w.cats.filter(o => o.bed === b.i && (o.state === 'sleep' || o.state === 'settle')).length; }

export function step(w, inputs, dt) {
  w.events.length = 0;
  if (w.over) return w.events;
  w.t += dt; w.left = Math.max(0, w.time - w.t);
  // dots: smoothed speed tells cats whether it's alive
  for (const d of w.dots) {
    const inp = inputs[d.i];
    d.treatCd = Math.max(0, d.treatCd - dt);
    if (!inp) { d.on = false; continue; }
    const nx = clamp(inp.x, WALL, W - WALL), ny = clamp(inp.y, WALL, H - WALL);
    const ivx = (nx - d.x) / dt, ivy = (ny - d.y) / dt, a = Math.min(1, dt * 14);
    d.vx += (ivx - d.vx) * a; d.vy += (ivy - d.vy) * a; d.spd = hyp(d.vx, d.vy);
    if (!d.on && inp.on) { d.vx = d.vy = 0; d.spd = 0; }
    d.px = d.x; d.py = d.y; d.x = nx; d.y = ny; d.seen = true;
    d.on = !!inp.on; if (d.on) { d.lastX = d.x; d.lastY = d.y; }
    if (inp.treat && d.treatCd <= 0) treat(w, d);
  }
  if (w.vac) stepVac(w, dt);
  for (const c of w.cats) stepCat(w, c, dt);
  separate(w);
  stepItems(w, dt);
  // scoring + end of round
  if (w.mode === 'versus') for (const c of w.cats) if (c.state === 'loaf' && c.cushion >= 0) w.dots[w.cushions[c.cushion].owner].score += dt;
  w.asleep = w.cats.filter(c => c.state === 'sleep').length;
  if (w.mode === 'bedtime') { w.score = w.asleep; if (w.asleep === w.cats.length) end(w); }
  if (w.mode === 'mischief' && w.items.every(i => i.state === 'gone')) end(w);
  if (w.left <= 0) end(w);
  return w.events;
}
function end(w) {
  if (w.over) return; w.over = true;
  if (w.mode === 'bedtime') { const f = w.asleep / w.cats.length; w.stars = f >= 1 ? 3 : f >= 0.6 ? 2 : f > 0 ? 1 : 0; }
  else if (w.mode === 'mischief') { const g = w.room.goal; w.stars = w.score >= g[2] ? 3 : w.score >= g[1] ? 2 : w.score >= g[0] ? 1 : 0; }
  else { let best = -1, who = []; w.dots.forEach((d, i) => { if (i >= w.cushions.length) return; if (d.score > best + 1e-9) { best = d.score; who = [i]; } else if (Math.abs(d.score - best) < 1e-9) who.push(i); }); w.winners = who; w.stars = 0; }
  w.won = w.stars > 0;
  ev(w, { t: 'end' });
}

function treat(w, d) {
  d.treatCd = 10;
  ev(w, { t: 'treat', player: d.i, x: d.x, y: d.y });
  for (const c of w.cats) {
    if (c.state === 'sleep' || c.state === 'pounce') continue;
    if (hyp(c.x - d.x, c.y - d.y) > 480) continue;
    if (c.state === 'settle') c.bed = -1;
    if (c.state === 'loaf') c.cushion = -1;
    const a = w.R() * 6.28, rr = 20 + w.R() * 30;
    c.gx = clamp(d.x + Math.cos(a) * rr, WALL + c.r, W - WALL - c.r); c.gy = clamp(d.y + Math.sin(a) * rr, WALL + c.r, H - WALL - c.r);
    c.target = -1; c.int = [0, 0, 0, 0]; setState(c, 'treat'); c.stuck = 0;
  }
}

function stepVac(w, dt) {
  const v = w.vac;
  v.turn -= dt; if (v.turn <= 0) { v.a += (w.R() - 0.5) * 0.9; v.turn = 1.5 + w.R() * 2; }
  const nx = v.x + Math.cos(v.a) * v.spd * dt, ny = v.y + Math.sin(v.a) * v.spd * dt;
  const hitBed = w.beds.some(b => hyp(b.x - nx, b.y - ny) < b.r + v.r) || w.cushions.some(b => hyp(b.x - nx, b.y - ny) < b.r + v.r);
  if (blocked(w, nx, ny, v.r) || hitBed) { v.a += Math.PI * (0.55 + w.R() * 0.6); ev(w, { t: 'bonk', x: v.x, y: v.y }); }
  else { v.x = nx; v.y = ny; }
}

function stepCat(w, c, dt) {
  c.st += dt; c.meowCd -= dt; if (CHASE.has(c.state) || c.state === 'treat' || c.state === 'eat') c.playT = w.t; c.scaredCd -= dt; c.hopT = Math.max(0, c.hopT - dt); c.tail += dt * (CHASE.has(c.state) ? 9 : c.state === 'sleep' ? 0.8 : 2.4);
  const k = c.k;
  // vacuum fright (floor cats only, not in bed)
  if (w.vac && c.up == null && c.state !== 'sleep' && c.state !== 'pounce' && c.state !== 'scared') {
    const d = hyp(c.x - w.vac.x, c.y - w.vac.y);
    if (d < 125) { c.target = -1; c.bed = -1; c.cushion = -1; const a = Math.atan2(c.y - w.vac.y, c.x - w.vac.x); c.gx = c.x + Math.cos(a) * 300; c.gy = c.y + Math.sin(a) * 300; setState(c, 'scared', 0.85); if (c.scaredCd <= 0) { ev(w, { t: 'scared', cat: c }); c.scaredCd = 3; } }
  }
  // interest in each dot
  if (c.state !== 'pounce' && c.state !== 'scared' && c.state !== 'treat' && c.state !== 'eat') {
    for (const d of w.dots) {
      const i = d.i;
      if (!d.on) { c.int[i] = Math.max(0, c.int[i] - dt * 1.4); continue; }
      const dist = hyp(d.x - c.x, d.y - c.y);
      const asleep = c.state === 'sleep' || c.state === 'settle';
      const R = asleep ? 70 : c.state === 'nap' ? 220 : k.notice;
      const motion = d.spd > 25 ? Math.min(1, d.spd / 260) : 0;
      if (dist < R) {
        let g = (0.35 + 2.3 * motion) * (1 - 0.6 * dist / R);
        if (c.state === 'loaf') g *= 0.55;
        if (asleep) g = motion > 0.15 ? 0.7 : 0;
        c.int[i] += dt * g * (k.fickle ? 1.4 : 1);
        if (motion === 0 && CHASE.has(c.state) && c.target === i && c.state !== 'pat') c.int[i] -= dt * 0.45; // a still dot gets boring
      } else c.int[i] -= dt * 0.7;
      c.int[i] = clamp(c.int[i], 0, 2);
    }
  }
  if (c.state === 'sleep' || c.state === 'settle') {
    if (c.state === 'settle' && c.st > c.wait) { setState(c, 'sleep'); ev(w, { t: 'sleep', cat: c }); }
    let best = -1; for (const d of w.dots) if (d.on && c.int[d.i] > 0.5) best = d.i;
    if (best >= 0) { c.bed = -1; ev(w, { t: 'wake', cat: c, player: best }); c.int[best] = 1.4; startChase(w, c, best); }
    return;
  }
  // start or switch a chase
  if (!CHASE.has(c.state) && c.state !== 'scared' && c.state !== 'treat' && c.state !== 'eat') {
    let best = -1, bi = 1; for (let i = 0; i < 4; i++) if (c.int[i] > bi) { bi = c.int[i]; best = i; }
    if (best >= 0) startChase(w, c, best);
  } else if (k.fickle && CHASE.has(c.state) && c.state !== 'pounce') {
    for (let i = 0; i < 4; i++) if (i !== c.target && c.int[i] > c.int[c.target] + 0.6) { c.target = i; setState(c, 'stalk'); }
  }
  const d = c.target >= 0 ? w.dots[c.target] : null;
  switch (c.state) {
    case 'idle': {
      c.vx = c.vy = 0;
      if (settleCheck(w, c)) break;
      if (c.st > c.wait) { const r = w.R(); if (r < (k.napper ? 0.3 : 0.1) && c.up == null) setState(c, 'nap', 5 + w.R() * 5); else if (r < 0.32) setState(c, 'groom', 2 + w.R() * 2); else { wanderGoal(w, c); setState(c, 'wander'); } }
      if (c.meowCd <= 0 && w.R() < dt * 0.08) { ev(w, { t: 'meow', cat: c }); c.meowCd = 6 + w.R() * 8; }
      break;
    }
    case 'wander': {
      const dd = walkTo(w, c, c.gx, c.gy, 75 * k.spd, dt);
      if (settleCheck(w, c)) break;
      if (dd < 6 || c.stuck > 0.8 || c.st > 7) goIdle(w, c);
      break;
    }
    case 'groom': case 'nap': c.vx = c.vy = 0; if (c.st > c.wait) goIdle(w, c); else if (c.state === 'groom') settleCheck(w, c); break;
    case 'search': {
      const dd = walkTo(w, c, c.gx, c.gy, 120 * k.spd, dt);
      if (settleCheck(w, c)) break;
      if (dd < 8 || c.stuck > 0.6) { c.vx = c.vy = 0; if (c.wait === 0) c.wait = c.st + 0.9; if (c.st > c.wait) goIdle(w, c, 0.6 + w.R()); }
      break;
    }
    case 'treat': {
      const dd = walkTo(w, c, c.gx, c.gy, 230 * k.spd, dt);
      if (dd < 10 || c.stuck > 1.2 || c.st > 6) { setState(c, 'eat', 1.5); ev(w, { t: 'munch', cat: c }); }
      break;
    }
    case 'eat': c.vx = c.vy = 0; if (c.st > c.wait) { goIdle(w, c, 0.2); settleCheck(w, c); } break;
    case 'scared': walkTo(w, c, c.gx, c.gy, 320 * k.spd, dt); if (c.st > c.wait) goIdle(w, c, 0.4); break;
    case 'loaf': c.vx = c.vy = 0; if (c.st > c.wait) { c.cushion = -1; wanderGoal(w, c); setState(c, 'wander'); } break;
    case 'stalk': {
      if (!d.on) { lose(w, c, d.lastX, d.lastY); break; }
      if (c.int[c.target] < 0.25) { lose(w, c, d.x, d.y); break; }
      const dist = hyp(d.x - c.x, d.y - c.y);
      if (dist < 26 + c.r * 0.4) { catchDot(w, c, d); break; }
      if (dist < k.leap * 0.8 && dist > 55) { setState(c, 'wiggle', k.wiggle[0] + w.R() * (k.wiggle[1] - k.wiggle[0])); c.vx = c.vy = 0; ev(w, { t: 'wiggle', cat: c }); break; }
      walkTo(w, c, d.x, d.y, (dist > 380 ? 270 : 180) * k.spd, dt);
      if (c.stuck > 1.0 && dist < k.leap * 1.1) { setState(c, 'wiggle', 0.2); }
      break;
    }
    case 'wiggle': {
      if (!d.on) { lose(w, c, d.lastX, d.lastY); break; }
      turnTo(c, Math.atan2(d.y - c.y, d.x - c.x), dt * 12);
      const dist = hyp(d.x - c.x, d.y - c.y);
      if (dist > k.leap * 1.15) { setState(c, 'stalk'); break; }
      if (c.st > c.wait) pounce(w, c, d);
      break;
    }
    case 'pounce': {
      const u = Math.min(1, c.st / c.wait);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      c.x = c.ax + (c.bx - c.ax) * (0.25 * u + 0.75 * e); c.y = c.ay + (c.by - c.ay) * (0.25 * u + 0.75 * e);
      c.z = Math.sin(Math.PI * u) * c.arc;
      if (u >= 1) land(w, c);
      break;
    }
    case 'pat': c.vx = c.vy = 0; if (c.st > c.wait) { if (d && d.on && c.int[c.target] > 0.3) setState(c, 'stalk'); else goIdle(w, c, 0.5); } break;
    case 'skid': { const f = Math.exp(-6 * dt); c.vx *= f; c.vy *= f; move(w, c, c.vx * dt, c.vy * dt); if (c.st > c.wait) setState(c, d && d.on ? 'stalk' : 'idle'); break; }
  }
}
function lose(w, c, x, y) { c.int[c.target] *= 0.5; c.gx = x; c.gy = y; c.target = -1; setState(c, 'search'); }
function catchDot(w, c, d) {
  setState(c, 'pat', 0.55); c.vx = c.vy = 0; d.catches++;
  if (w.t - c.lastCatch > 0.8) ev(w, { t: 'catch', cat: c, player: d.i, x: d.x, y: d.y });
  c.lastCatch = w.t;
}
function pounce(w, c, d) {
  const k = c.k; let tx = d.x + clamp(d.vx, -900, 900) * 0.14, ty = d.y + clamp(d.vy, -900, 900) * 0.14;
  let dx = tx - c.x, dy = ty - c.y, L = hyp(dx, dy); if (L > k.leap) { dx *= k.leap / L; dy *= k.leap / L; L = k.leap; }
  const p = landable(w, c.x + dx, c.y + dy, c.r);
  c.ax = c.x; c.ay = c.y; c.bx = p.x; c.by = p.y; L = hyp(p.x - c.x, p.y - c.y);
  c.dir = Math.atan2(p.y - c.y, p.x - c.x); c.arc = 14 + L * 0.13;
  setState(c, 'pounce', 0.26 + L / 1300);
  ev(w, { t: 'pounce', cat: c, player: d.i });
}
function land(w, c) {
  c.z = 0; c.up = topAt(w, c.x, c.y);
  if (c.up == null) for (const f of w.furn) if (f.type !== 'bed') pushOut(f, c);
  ev(w, { t: 'land', cat: c, up: c.up != null });
  // knock anything it lands near
  for (const it of w.items) if (it.state === 'rest' || it.state === 'slide') {
    const dist = hyp(it.x - c.x, it.y - c.y);
    if (dist < c.r + it.r + 14 && (c.up === it.top)) { const n = dist || 1; it.vx += (it.x - c.x) / n * 330; it.vy += (it.y - c.y) / n * 330; it.state = 'slide'; it.spin = (w.R() - 0.5) * 14; ev(w, { t: 'swat', cat: c, item: it }); }
  }
  const d = c.target >= 0 ? w.dots[c.target] : null;
  if (d && d.on && hyp(d.x - c.x, d.y - c.y) < 34 + c.r * 0.5) catchDot(w, c, d);
  else { setState(c, 'skid', 0.3); const a = c.dir; c.vx = Math.cos(a) * 160; c.vy = Math.sin(a) * 160; }
}
function settleCheck(w, c) {
  if (c.up != null) return false;
  if (w.mode === 'bedtime' && w.t - (c.playT ?? -99) < 12) {
    for (const b of w.beds) if (hyp(b.x - c.x, b.y - c.y) < b.r - 6) {
      const n = bedCount(w, b); if (n >= b.cap) return false;
      const used = w.cats.filter(o => o.bed === b.i).map(o => o.slot), slot = used.includes(0) ? 1 : 0;
      c.bed = b.i; c.slot = slot; c.gx = b.x + (b.cap > 1 ? (slot ? 26 : -26) : 0); c.gy = b.y + (slot ? 6 : -4);
      c.x = c.gx; c.y = c.gy; c.target = -1; c.int = [0, 0, 0, 0]; setState(c, 'settle', 0.9 * c.k.sleepT + 0.4); ev(w, { t: 'settle', cat: c }); return true;
    }
  }
  if (w.mode === 'versus') {
    for (let i = 0; i < w.cushions.length; i++) { const b = w.cushions[i]; if (hyp(b.x - c.x, b.y - c.y) < b.r - 8) {
      if (w.cats.filter(o => o.cushion === i && o.state === 'loaf').length >= 2) return false;
      c.cushion = i; c.target = -1; setState(c, 'loaf', 8 + w.R() * 6 + (c.k.napper ? 6 : 0)); ev(w, { t: 'loaf', cat: c, player: b.owner }); return true; } }
  }
  return false;
}
function separate(w) {
  const cs = w.cats;
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = cs[i], b = cs[j]; if (a.state === 'pounce' || b.state === 'pounce' || a.up !== b.up) continue;
    if ((a.state === 'sleep' || a.state === 'settle') && (b.state === 'sleep' || b.state === 'settle')) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy), m = (a.r + b.r) * 0.85;
    if (d < m && d > 1e-3) { const p = (m - d) / 2, ux = dx / d, uy = dy / d; const fa = a.state === 'sleep' || a.state === 'settle' || a.state === 'loaf' ? 0 : 1, fb = b.state === 'sleep' || b.state === 'settle' || b.state === 'loaf' ? 0 : 1;
      if (fa + fb === 0) continue; const s = 2 / (fa + fb); move(w, a, -ux * p * fa * s, -uy * p * fa * s); move(w, b, ux * p * fb * s, uy * p * fb * s); }
  }
}
function stepItems(w, dt) {
  for (const it of w.items) {
    if (it.state === 'gone') continue;
    if (it.state === 'fall') {
      it.ft += dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.spin * dt; it.z = -it.ft * it.ft * 900;
      if (it.ft > 0.32) { it.state = 'gone'; w.score += it.value; w.smashed++; ev(w, { t: 'smash', item: it, x: it.x, y: it.y, value: it.value }); }
      continue;
    }
    // cats on the same top bump it; calm cats swat it
    for (const c of w.cats) {
      if (c.up !== it.top || c.state === 'pounce') continue;
      const dx = it.x - c.x, dy = it.y - c.y, dist = hyp(dx, dy) || 1;
      if (dist < c.r + it.r) { const o = c.r + it.r - dist; it.x += dx / dist * o; it.y += dy / dist * o; const sp = hyp(c.vx, c.vy); it.vx += dx / dist * (60 + sp * 0.6); it.vy += dy / dist * (60 + sp * 0.6); it.state = 'slide'; }
      else if (dist < c.r + it.r + 42 && (CALM.has(c.state) || c.state === 'pat') && w.R() < dt * c.k.swat) {
        const f = w.furn[it.top], cx = f.x + f.w / 2, cy = f.y + f.h / 2;
        let ux = dx / dist, uy = dy / dist; const ex = it.x - cx, ey = it.y - cy, el = hyp(ex, ey) || 1; ux = ux * 0.6 + ex / el * 0.4; uy = uy * 0.6 + ey / el * 0.4; const ul = hyp(ux, uy) || 1;
        const s = 240 + w.R() * 160; it.vx += ux / ul * s; it.vy += uy / ul * s; it.state = 'slide'; it.spin = (w.R() - 0.5) * 12;
        c.dir = Math.atan2(dy, dx); c.swatT = 0.3; ev(w, { t: 'swat', cat: c, item: it });
      }
    }
    if (it.state === 'slide') {
      const f = Math.exp(-3.2 * dt); it.vx *= f; it.vy *= f; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.spin * dt; it.spin *= f;
      const top = w.furn[it.top];
      if (!inRect(top, it.x, it.y)) { it.state = 'fall'; it.ft = 0; const sp = hyp(it.vx, it.vy) || 1; if (sp < 120) { it.vx *= 120 / sp; it.vy *= 120 / sp; } ev(w, { t: 'tip', item: it }); }
      else if (hyp(it.vx, it.vy) < 4) { it.vx = it.vy = 0; it.state = 'rest'; }
    }
  }
}
