// Drawing: the room (cached), the cats (all drawn in code), the dots, items, effects and the HUD.
import { W, H, WALL } from './rooms.js';
import { DOT_COLORS, DOT_SHAPES } from './sim.js';

const TAU = Math.PI * 2, hyp = Math.hypot;
const CHASE = new Set(['stalk', 'wiggle', 'pounce', 'pat', 'skid']);
const FLOORS = { wood: ['#c99a62', '#be8f58', '#d3a46b'], tile: ['#e9e2d4', '#dcd3c2'], rug: ['#a98a6a', '#9f8062'] };

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function ell(g, x, y, rx, ry, a = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); }
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255; const f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(r)},${f(gg)},${f(b)})`; };

export function shapePath(g, shape, x, y, r) {
  g.beginPath();
  if (shape === 'diamond') { g.moveTo(x, y - r * 1.25); g.lineTo(x + r * 1.05, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r * 1.05, y); g.closePath(); }
  else if (shape === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.55 : r * 1.3; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
  else g.arc(x, y, r, 0, TAU);
}

/* ---------------- room ---------------- */
export function paintRoom(g, room, opts = {}) {
  g.save();
  // floor
  const fl = FLOORS[room.floor] || FLOORS.wood;
  g.fillStyle = fl[0]; g.fillRect(0, 0, W, H);
  if (room.floor === 'tile') { for (let y = 0, j = 0; y < H; y += 75, j++) for (let x = 0, i = 0; x < W; x += 75, i++) { g.fillStyle = (i + j) % 2 ? fl[0] : fl[1]; g.fillRect(x, y, 75, 75); } g.strokeStyle = 'rgba(0,0,0,0.06)'; g.lineWidth = 2; for (let x = 0; x < W; x += 75) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 75) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
  else if (room.floor === 'rug') { g.fillStyle = fl[0]; g.fillRect(0, 0, W, H); g.globalAlpha = 0.12; for (let i = 0; i < 2600; i++) { const x = (i * 97.13) % W, y = (i * 53.71 + (i % 7) * 31) % H; g.fillStyle = i % 2 ? '#fff' : '#000'; g.fillRect(x, y, 3, 3); } g.globalAlpha = 1; }
  else { for (let y = 0, j = 0; y < H; y += 56, j++) { g.fillStyle = fl[j % 3]; g.fillRect(0, y, W, 56); g.fillStyle = 'rgba(70,40,15,0.25)'; g.fillRect(0, y, W, 2); for (let x = ((j * 337) % 420) - 420; x < W; x += 420) g.fillRect(x, y, 2, 56); g.fillStyle = 'rgba(255,240,210,0.06)'; for (let k = 0; k < 3; k++) g.fillRect(0, y + 12 + k * 14, W, 1); } }
  // rug
  if (room.rug) { const r = room.rug; g.fillStyle = 'rgba(0,0,0,0.15)'; rr(g, r.x + 6, r.y + 8, r.w, r.h, 26); g.fill(); g.fillStyle = r.color; rr(g, r.x, r.y, r.w, r.h, 26); g.fill(); g.strokeStyle = shade(r.color, 0.35); g.lineWidth = 6; g.setLineDash([2, 12]); rr(g, r.x + 16, r.y + 16, r.w - 32, r.h - 32, 18); g.stroke(); g.setLineDash([]); g.strokeStyle = shade(r.color, -0.25); g.lineWidth = 3; rr(g, r.x + 30, r.y + 30, r.w - 60, r.h - 60, 12); g.stroke(); }
  // walls
  g.fillStyle = '#3b2b3f'; g.fillRect(0, 0, W, WALL); g.fillRect(0, H - WALL, W, WALL); g.fillRect(0, 0, WALL, H); g.fillRect(W - WALL, 0, WALL, H);
  g.fillStyle = '#f2e6d0'; g.fillRect(WALL - 6, WALL - 6, W - 2 * WALL + 12, 6); g.fillRect(WALL - 6, H - WALL, W - 2 * WALL + 12, 6); g.fillRect(WALL - 6, WALL - 6, 6, H - 2 * WALL + 12); g.fillRect(W - WALL, WALL - 6, 6, H - 2 * WALL + 12);
  const sh = 'rgba(40,20,30,0.28)';
  // beds and cushions sit on the floor
  for (const b of room.beds || []) paintBed(g, b);
  for (const f of room.furniture) { g.fillStyle = sh; rr(g, f.x + 8, f.y + 10, f.w, f.h, 14); g.fill(); paintFurniture(g, f); }
  g.restore();
}
function paintBed(g, b) {
  g.fillStyle = 'rgba(40,20,30,0.25)'; ell(g, b.x + 5, b.y + 8, b.r + 4, b.r); g.fill();
  const grd = g.createRadialGradient(b.x, b.y - 6, 10, b.x, b.y, b.r);
  grd.addColorStop(0, '#fbe3ea'); grd.addColorStop(0.62, '#f0b9c8'); grd.addColorStop(0.75, '#c9587a'); grd.addColorStop(1, '#a8405f');
  g.fillStyle = grd; ell(g, b.x, b.y, b.r, b.r * 0.92); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; ell(g, b.x, b.y, b.r * 0.66, b.r * 0.6); g.stroke();
  g.fillStyle = 'rgba(120,30,60,0.55)'; g.font = 'bold 15px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('BED', b.x, b.y + b.r * 0.92 + 18);
}
function paintFurniture(g, f) {
  const { x, y, w, h } = f;
  switch (f.kind) {
    case 'sofa': case 'armchair': {
      const c = f.kind === 'sofa' ? '#4f8a8b' : '#c06b4a';
      g.fillStyle = shade(c, -0.25); rr(g, x, y, w, h, 18); g.fill();
      g.fillStyle = shade(c, -0.08); rr(g, x + 6, y + 4, w - 12, h * 0.3, 14); g.fill(); // back
      g.fillStyle = shade(c, -0.12); rr(g, x + 2, y + 10, 26, h - 14, 12); g.fill(); rr(g, x + w - 28, y + 10, 26, h - 14, 12); g.fill(); // arms
      const n = Math.max(1, Math.round((w - 60) / 130)), cw = (w - 64) / n;
      for (let i = 0; i < n; i++) { g.fillStyle = c; rr(g, x + 32 + i * cw, y + h * 0.33, cw - 6, h * 0.6, 12); g.fill(); g.fillStyle = 'rgba(255,255,255,0.12)'; rr(g, x + 36 + i * cw, y + h * 0.36, cw - 14, h * 0.18, 8); g.fill(); }
      break;
    }
    case 'table': case 'desk': {
      const c = f.kind === 'desk' ? '#7a4b2a' : '#9b6a3c';
      g.fillStyle = shade(c, -0.3); rr(g, x, y, w, h, 10); g.fill(); g.fillStyle = c; rr(g, x + 4, y + 4, w - 8, h - 10, 8); g.fill();
      g.strokeStyle = 'rgba(255,230,190,0.18)'; g.lineWidth = 2; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(x + 10, y + i * h / 5); g.bezierCurveTo(x + w * 0.4, y + i * h / 5 - 6, x + w * 0.6, y + i * h / 5 + 6, x + w - 10, y + i * h / 5); g.stroke(); }
      break;
    }
    case 'counter': case 'island': {
      g.fillStyle = '#6f7f8c'; rr(g, x, y, w, h, 8); g.fill(); g.fillStyle = '#e8ecef'; rr(g, x + 4, y + 4, w - 8, h - 10, 6); g.fill();
      g.strokeStyle = 'rgba(120,130,150,0.25)'; g.lineWidth = 1.5; for (let i = 0; i < 9; i++) { const sx = x + ((i * 131) % w), sy = y + ((i * 71) % h); g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + 30, sy + 12, sx + 60, sy + 4); g.stroke(); }
      break;
    }
    case 'shelf': {
      g.fillStyle = '#5a3a22'; rr(g, x, y, w, h, 6); g.fill();
      const cols = ['#d1495b', '#edae49', '#00798c', '#30638e', '#7bb662', '#8d6ba8'];
      if (w > h) for (let bx = x + 8, i = 0; bx < x + w - 14; i++) { const bw = 10 + (i * 7) % 9; g.fillStyle = cols[i % 6]; g.fillRect(bx, y + 8, bw, h - 18); bx += bw + 3; }
      else for (let by = y + 8, i = 0; by < y + h - 14; i++) { const bh = 10 + (i * 7) % 9; g.fillStyle = cols[i % 6]; g.fillRect(x + 8, by, w - 18, bh); by += bh + 3; }
      break;
    }
    case 'shelf2': { g.fillStyle = '#4a2f1d'; rr(g, x, y, w, h, 8); g.fill(); g.fillStyle = '#8a5a35'; rr(g, x + 5, y + 5, w - 10, h - 12, 6); g.fill(); g.fillStyle = 'rgba(0,0,0,0.15)'; for (let i = 1; i < 4; i++) g.fillRect(x + 5, y + i * h / 4, w - 10, 4); break; }
    case 'fridge': { g.fillStyle = '#b9c3cc'; rr(g, x, y, w, h, 10); g.fill(); g.fillStyle = '#f4f7f9'; rr(g, x + 4, y + 4, w - 8, h - 10, 8); g.fill(); g.fillStyle = '#9aa4ad'; rr(g, x + w - 26, y + 20, 8, h - 50, 4); g.fill(); g.fillStyle = '#e95d5d'; ell(g, x + 30, y + 30, 8, 8); g.fill(); g.fillStyle = '#5db0e9'; ell(g, x + 52, y + 44, 7, 7); g.fill(); break; }
    case 'plant': {
      const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2;
      g.fillStyle = '#b5603a'; ell(g, cx, cy, r * 0.78, r * 0.78); g.fill(); g.fillStyle = '#5a3420'; ell(g, cx, cy, r * 0.6, r * 0.6); g.fill();
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.3; g.fillStyle = i % 2 ? '#3f8f4f' : '#56ab60'; ell(g, cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.55, r * 0.22, a); g.fill(); }
      break;
    }
    case 'tv': { g.fillStyle = '#1c1c22'; rr(g, x, y, w, h, 6); g.fill(); g.fillStyle = '#2b3a55'; rr(g, x + 10, y + 6, w - 20, h - 14, 4); g.fill(); break; }
  }
}
export function paintCushion(g, c, i) {
  const col = DOT_COLORS[i];
  g.save(); g.translate(c.x, c.y);
  g.fillStyle = 'rgba(40,20,30,0.25)'; rr(g, -c.r + 6, -c.r + 9, c.r * 2, c.r * 2, 22); g.fill();
  g.fillStyle = shade(col, -0.25); rr(g, -c.r, -c.r, c.r * 2, c.r * 2, 22); g.fill();
  g.fillStyle = shade(col, 0.25); rr(g, -c.r + 6, -c.r + 6, c.r * 2 - 12, c.r * 2 - 14, 18); g.fill();
  g.fillStyle = shade(col, -0.35); for (const [tx, ty] of [[-20, -20], [20, -20], [-20, 20], [20, 20], [0, 0]]) { ell(g, tx, ty, 4, 4); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = 'bold 18px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('P' + (i + 1), 0, c.r + 24);
  g.restore();
}

/* ---------------- items ---------------- */
export function paintItem(g, it) {
  if (it.state === 'gone') return;
  const s = it.state === 'fall' ? Math.max(0.4, 1 - it.ft * 1.6) : 1;
  g.save(); g.translate(it.x, it.y);
  if (it.state !== 'fall') { g.fillStyle = 'rgba(30,20,20,0.25)'; ell(g, 3, 4, it.r, it.r * 0.8); g.fill(); }
  else { g.fillStyle = 'rgba(30,20,20,0.18)'; ell(g, 0, -it.z * 0.05 + 6, it.r * s, it.r * 0.8 * s); g.fill(); g.translate(0, it.z * 0.02); }
  g.rotate(it.rot); g.scale(s, s);
  const r = it.r;
  switch (it.kind) {
    case 'mug': g.fillStyle = '#e4572e'; ell(g, 0, 0, r, r); g.fill(); g.fillStyle = '#5b3220'; ell(g, 0, 0, r * 0.7, r * 0.7); g.fill(); g.strokeStyle = '#e4572e'; g.lineWidth = 4; g.beginPath(); g.arc(r + 3, 0, 5, -1.6, 1.6); g.stroke(); break;
    case 'glass': g.fillStyle = 'rgba(180,225,255,0.75)'; ell(g, 0, 0, r, r); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.6)'; ell(g, -4, -4, 3, 5, 0.6); g.fill(); break;
    case 'jar': g.fillStyle = '#f2c14e'; ell(g, 0, 0, r, r); g.fill(); g.fillStyle = '#c0392b'; ell(g, 0, 0, r * 0.7, r * 0.7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.4)'; ell(g, -3, -3, 3, 3); g.fill(); break;
    case 'bowl': g.fillStyle = '#3d7ab8'; ell(g, 0, 0, r + 2, r + 2); g.fill(); g.fillStyle = '#f4e9c8'; ell(g, 0, 0, r * 0.7, r * 0.7); g.fill(); g.fillStyle = '#e07a3f'; for (let i = 0; i < 4; i++) { ell(g, Math.cos(i * 1.6) * 5, Math.sin(i * 1.6) * 5, 3, 3); g.fill(); } break;
    case 'plant': g.fillStyle = '#b5603a'; ell(g, 0, 0, r, r); g.fill(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.fillStyle = i % 2 ? '#3f8f4f' : '#62b86b'; ell(g, Math.cos(a) * 7, Math.sin(a) * 7, 9, 4, a); g.fill(); } break;
    case 'vase': g.fillStyle = '#2e86ab'; ell(g, 0, 0, r, r); g.fill(); g.fillStyle = '#f6f5ae'; ell(g, 0, 0, r * 0.45, r * 0.45); g.fill(); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; g.fillStyle = '#ff6f91'; ell(g, Math.cos(a) * 7, Math.sin(a) * 7, 4, 4); g.fill(); } break;
    case 'cake': g.fillStyle = '#fff1e6'; ell(g, 0, 0, r, r); g.fill(); g.fillStyle = '#ff8fab'; ell(g, 0, 0, r * 0.8, r * 0.8); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ell(g, Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65, 2.5, 2.5); g.fill(); } g.fillStyle = '#ffd166'; ell(g, 0, 0, 3, 3); g.fill(); break;
    case 'lamp': g.fillStyle = '#f9c74f'; ell(g, 0, 0, r, r); g.fill(); g.fillStyle = '#fff3c4'; ell(g, 0, 0, r * 0.45, r * 0.45); g.fill(); break;
    case 'trophy': g.fillStyle = '#d4a017'; ell(g, 0, 0, r, r); g.fill(); g.fillStyle = '#ffe17d'; shapePath(g, 'star', 0, 0, 8); g.fill(); break;
  }
  g.restore();
}

/* ---------------- cats ---------------- */
export function paintCat(g, c, now) {
  const f = c.fur, s = c.k.size * 1.32, st = c.state, moving = hyp(c.vx, c.vy) > 15;
  const z = c.z || 0, hop = c.hopT > 0 ? Math.sin(c.hopT / 0.25 * Math.PI) * 10 : 0, lift = z + hop;
  g.save(); g.translate(c.x, c.y);
  // shadow
  g.fillStyle = `rgba(30,15,25,${0.28 - Math.min(0.15, lift / 400)})`; ell(g, lift * 0.25, lift * 0.55 + 4, 26 * s * (1 - lift / 300), 17 * s * (1 - lift / 300)); g.fill();
  g.translate(0, -lift * 0.35); const k = 1 + lift / 160; g.scale(s * k, s * k);
  if (st === 'sleep' || st === 'settle') { paintCurled(g, c, now, st === 'settle'); g.restore(); return; }
  if (st === 'loaf' || st === 'nap') { paintLoaf(g, c, now, st === 'nap'); g.restore(); return; }
  g.rotate(c.dir);
  const wig = st === 'wiggle' ? Math.sin(now * 28) * 5 : 0, crouch = st === 'wiggle' || st === 'stalk' && c.target >= 0 ? 1 : 0;
  const stretch = st === 'pounce' ? 1.25 : 1, squash = st === 'pounce' ? 0.85 : crouch ? 0.92 : 1;
  const ph = now * (st === 'treat' || st === 'scared' ? 18 : 11) + c.id;
  // tail
  const tw = Math.sin(c.tail) * (st === 'wiggle' ? 6 : 14), tw2 = Math.cos(c.tail * 0.8) * 10;
  g.strokeStyle = f.pattern === 'point' ? f.dark : f.body; g.lineCap = 'round'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(-22 * stretch, wig * 0.6); g.bezierCurveTo(-36, tw + wig, -46, tw2, st === 'scared' ? -60 : -54, tw * 1.4 + tw2 * 0.4); g.stroke();
  if (f.pattern === 'tabby' || f.pattern === 'tux') { g.strokeStyle = f.dark; g.lineWidth = 7; g.beginPath(); g.moveTo(-52, tw * 1.35 + tw2 * 0.4); g.lineTo(st === 'scared' ? -60 : -54, tw * 1.4 + tw2 * 0.4); g.stroke(); }
  // paws
  const leg = moving ? 5 : 0, pc = f.pattern === 'tux' || f.pattern === 'spots' ? f.light : f.pattern === 'point' ? f.dark : f.body;
  g.fillStyle = pc;
  for (const [px, py, o] of [[14, 11, 0], [14, -11, Math.PI], [-14, 12 + wig * 0.4, Math.PI], [-14, -12 + wig * 0.4, 0]]) { ell(g, px * stretch + Math.sin(ph + o) * leg, py * squash, 6, 4.5); g.fill(); }
  // body
  g.fillStyle = f.body; ell(g, -2, wig * 0.3, 25 * stretch, 15.5 * squash); g.fill();
  // markings
  g.save(); ell(g, -2, wig * 0.3, 25 * stretch, 15.5 * squash); g.clip();
  if (f.pattern === 'tabby') { g.strokeStyle = f.dark; g.lineWidth = 3.5; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 8 - 3, -16); g.quadraticCurveTo(i * 8 + 3, 0, i * 8 - 3, 16); g.stroke(); } g.lineWidth = 4; g.beginPath(); g.moveTo(-26, 0); g.lineTo(18, 0); g.stroke(); }
  else if (f.pattern === 'calico') { g.fillStyle = f.dark; ell(g, -10, -7, 10, 8); g.fill(); g.fillStyle = f.light; ell(g, 8, 6, 9, 8); g.fill(); ell(g, -20, 8, 6, 5); g.fill(); }
  else if (f.pattern === 'tux') { g.fillStyle = f.light; ell(g, 18, 0, 9, 10); g.fill(); }
  else if (f.pattern === 'spots') { g.fillStyle = '#c9c2b8'; ell(g, -8, -6, 6, 5); g.fill(); ell(g, 6, 7, 4, 4); g.fill(); }
  else if (f.pattern === 'point') { const grd = g.createLinearGradient(-26, 0, 26, 0); grd.addColorStop(0, 'rgba(90,67,55,0.55)'); grd.addColorStop(0.35, 'rgba(90,67,55,0)'); g.fillStyle = grd; g.fillRect(-30, -20, 60, 40); }
  g.fillStyle = 'rgba(255,255,255,0.12)'; ell(g, -2, -6, 18, 5); g.fill();
  g.restore();
  // head
  const look = st === 'groom' ? Math.sin(now * 3) * 0.5 + 0.9 : 0;
  g.save(); g.translate(21 * stretch, wig * 0.2); g.rotate(look);
  if (st === 'pat' || c.swatT > 0) { g.fillStyle = pc; ell(g, 16, 7 * Math.sin(now * 20), 6, 4.5); g.fill(); }
  // ears
  g.fillStyle = f.pattern === 'point' ? f.dark : f.body;
  const ear = st === 'scared' ? -0.5 : crouch ? 0.15 : 0;
  for (const sgn of [1, -1]) { g.beginPath(); g.moveTo(2, sgn * 6); g.lineTo(7 + ear * 8, sgn * (17 - ear * 6)); g.lineTo(11, sgn * 4); g.closePath(); g.fill(); g.fillStyle = '#f3a7b5'; g.beginPath(); g.moveTo(4, sgn * 6.5); g.lineTo(7.5 + ear * 8, sgn * (14 - ear * 6)); g.lineTo(9.5, sgn * 5); g.closePath(); g.fill(); g.fillStyle = f.pattern === 'point' ? f.dark : f.body; }
  g.fillStyle = f.pattern === 'calico' ? f.light : f.body; ell(g, 4, 0, 13, 12.5); g.fill();
  if (f.pattern === 'tabby') { g.strokeStyle = f.dark; g.lineWidth = 2.2; for (const yy of [-4, 0, 4]) { g.beginPath(); g.moveTo(-6, yy); g.lineTo(2, yy * 0.8); g.stroke(); } }
  if (f.pattern === 'point' || f.pattern === 'tux') { g.fillStyle = f.pattern === 'point' ? f.dark : f.light; ell(g, 12, 0, 6, 6.5); g.fill(); }
  // eyes on the front edge (3/4 top view), nose, whiskers
  const blink = (now + c.blink) % 4 < 0.12, ey = f.eyes || '#8bc34a', wide = crouch || st === 'pounce';
  for (const sgn of [1, -1]) { g.fillStyle = blink ? f.dark : ey; ell(g, 13, sgn * 5, 2.8, blink ? 0.8 : wide ? 3.4 : 2.6); g.fill(); if (!blink) { g.fillStyle = '#111'; ell(g, 13.6, sgn * 5, 1.2, wide ? 2.6 : 1.4); g.fill(); } }
  g.fillStyle = '#e88a9b'; ell(g, 17, 0, 2.2, 1.8); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.9; for (const sgn of [1, -1]) for (const a of [-0.15, 0.1]) { g.beginPath(); g.moveTo(15, sgn * 3); g.lineTo(28, sgn * (9 + a * 20)); g.stroke(); }
  g.restore();
  if (st === 'wiggle') { g.fillStyle = 'rgba(255,255,255,0.6)'; for (const yy of [-1, 1]) { ell(g, -34, yy * 18 + wig, 2, 2); g.fill(); } }
  g.restore();
}
function paintCurled(g, c, now, settling) {
  const f = c.fur, br = 1 + Math.sin(now * 2 + c.id) * 0.035;
  g.rotate(c.id * 1.7 + (settling ? Math.sin(now * 6) * 0.15 : 0));
  g.fillStyle = f.body; ell(g, 0, 0, 22 * br, 20 * br); g.fill();
  g.save(); ell(g, 0, 0, 22 * br, 20 * br); g.clip();
  if (f.pattern === 'tabby') { g.strokeStyle = f.dark; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, 8 + i * 4, -2.6 + i * 0.2, -0.4 - i * 0.2); g.stroke(); } }
  else if (f.pattern === 'calico') { g.fillStyle = f.dark; ell(g, -8, -6, 9, 8); g.fill(); g.fillStyle = f.light; ell(g, 8, 5, 8, 7); g.fill(); }
  else if (f.pattern === 'tux') { g.fillStyle = f.light; ell(g, 10, 8, 8, 7); g.fill(); }
  g.restore();
  g.strokeStyle = f.pattern === 'point' ? f.dark : f.body; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 21, 0.3, 2.6); g.stroke();
  // tucked head
  g.fillStyle = f.pattern === 'calico' ? f.light : f.pattern === 'point' ? f.dark : f.body; ell(g, 12, 10, 11, 10); g.fill();
  g.fillStyle = f.pattern === 'point' ? f.dark : f.body; g.beginPath(); g.moveTo(5, 4); g.lineTo(6, -6); g.lineTo(13, 1); g.closePath(); g.fill(); g.beginPath(); g.moveTo(15, 2); g.lineTo(22, -5); g.lineTo(22, 6); g.closePath(); g.fill();
  g.strokeStyle = '#222'; g.lineWidth = 1.4; for (const ex of [10, 17]) { g.beginPath(); g.arc(ex, 12, 2.4, 0.2, Math.PI - 0.2); g.stroke(); }
  if (settling) { g.fillStyle = f.pattern === 'tux' ? f.light : f.body; for (const sgn of [1, -1]) { ell(g, 20, sgn * 6 + Math.sin(now * 12 + sgn) * 3, 4, 3); g.fill(); } }
}
function paintLoaf(g, c, now, nap) {
  const f = c.fur; g.rotate(c.dir);
  g.strokeStyle = f.pattern === 'point' ? f.dark : f.body; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-18, 6); g.quadraticCurveTo(-8, 24, 14, 18); g.stroke();
  g.fillStyle = f.body; rr(g, -22, -16, 40, 32, 15); g.fill();
  if (f.pattern === 'tabby') { g.strokeStyle = f.dark; g.lineWidth = 3; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * 9 - 4, -16); g.lineTo(i * 9 - 2, 16); g.stroke(); } }
  if (f.pattern === 'calico') { g.fillStyle = f.dark; ell(g, -8, -5, 8, 7); g.fill(); }
  g.fillStyle = f.pattern === 'calico' ? f.light : f.body; ell(g, 18, 0, 12, 11.5); g.fill();
  g.fillStyle = f.pattern === 'point' ? f.dark : f.body;
  for (const sgn of [1, -1]) { g.beginPath(); g.moveTo(16, sgn * 6); g.lineTo(21, sgn * 16); g.lineTo(25, sgn * 4); g.closePath(); g.fill(); }
  if (f.pattern === 'tux' || f.pattern === 'point') { g.fillStyle = f.pattern === 'tux' ? f.light : f.dark; ell(g, 25, 0, 5.5, 6); g.fill(); }
  if (nap || Math.sin(now * 0.7 + c.id) > 0.6) { g.strokeStyle = '#222'; g.lineWidth = 1.3; for (const sgn of [1, -1]) { g.beginPath(); g.arc(26, sgn * 5, 2.2, -1.2, 1.2); g.stroke(); } }
  else for (const sgn of [1, -1]) { g.fillStyle = c.fur.eyes || '#8bc34a'; ell(g, 27, sgn * 5, 2.4, 2.6); g.fill(); g.fillStyle = '#111'; ell(g, 27.5, sgn * 5, 1, 1.6); g.fill(); }
}

/* ---------------- vacuum ---------------- */
export function paintVac(g, v, now) {
  g.save(); g.translate(v.x, v.y);
  g.fillStyle = 'rgba(20,10,20,0.3)'; ell(g, 4, 6, v.r, v.r * 0.9); g.fill();
  g.rotate(v.a);
  g.fillStyle = '#2f3138'; ell(g, 0, 0, v.r, v.r); g.fill();
  g.fillStyle = '#4a4e58'; ell(g, 0, 0, v.r - 6, v.r - 6); g.fill();
  g.strokeStyle = '#8a8f99'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, v.r - 2, -1, 1); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = now * 14 + i * 2.1; g.beginPath(); g.moveTo(v.r * 0.6, v.r * 0.55); g.lineTo(v.r * 0.6 + Math.cos(a) * 12, v.r * 0.55 + Math.sin(a) * 12); g.stroke(); g.beginPath(); g.moveTo(v.r * 0.6, -v.r * 0.55); g.lineTo(v.r * 0.6 + Math.cos(-a) * 12, -v.r * 0.55 + Math.sin(-a) * 12); g.stroke(); }
  g.fillStyle = Math.sin(now * 6) > 0 ? '#5df07d' : '#2c9a46'; ell(g, -8, 0, 4, 4); g.fill();
  g.fillStyle = '#1d1f24'; ell(g, 10, 0, 9, 9); g.fill();
  g.restore();
}

/* ---------------- dots ---------------- */
export function paintDot(g, d, i, now, trail) {
  const col = DOT_COLORS[i], shape = DOT_SHAPES[i];
  if (!d.on) { // aiming ghost so you can see where you point
    g.save(); g.globalAlpha = 0.85; g.strokeStyle = col; g.lineWidth = 3; g.setLineDash([6, 6]); g.lineDashOffset = -now * 20; shapePath(g, shape, d.x, d.y, 16); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.5; shapePath(g, shape, d.x, d.y, 19); g.stroke(); g.restore(); return;
  }
  g.save(); g.globalCompositeOperation = 'lighter';
  if (trail) for (let k = 0; k < trail.length; k++) { const p = trail[k], a = (k + 1) / trail.length; g.fillStyle = col; g.globalAlpha = a * 0.22; ell(g, p[0], p[1], 5 + a * 6, 5 + a * 6); g.fill(); }
  g.globalAlpha = 1;
  const pulse = 1 + Math.sin(now * 18) * 0.08;
  const grd = g.createRadialGradient(d.x, d.y, 0, d.x, d.y, 46 * pulse); grd.addColorStop(0, col); grd.addColorStop(0.25, col + 'aa'); grd.addColorStop(1, col + '00');
  g.fillStyle = grd; ell(g, d.x, d.y, 46 * pulse, 46 * pulse); g.fill();
  g.restore();
  g.save(); g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 2.5; shapePath(g, shape, d.x, d.y, 10 * pulse); g.fill(); g.stroke();
  g.fillStyle = '#fff'; ell(g, d.x, d.y, 3.5, 3.5); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.5; shapePath(g, shape, d.x, d.y, 14 * pulse); g.stroke();
  g.restore();
}

/* ---------------- effects ---------------- */
export function makeFx() { return { parts: [], shake: 0, flash: 0 }; }
export function burst(fx, kind, x, y, opts = {}) {
  const n = opts.n || 12, R = Math.random;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, s = (opts.speed || 200) * (0.4 + R() * 0.8);
    fx.parts.push({ kind, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (opts.up || 0), life: 0, max: (opts.life || 0.8) * (0.7 + R() * 0.6), color: opts.colors ? opts.colors[(R() * opts.colors.length) | 0] : opts.color || '#fff', size: (opts.size || 6) * (0.6 + R() * 0.8), rot: R() * TAU, spin: (R() - 0.5) * 12 });
  }
}
export function popText(fx, x, y, text, color = '#fff', size = 30) { fx.parts.push({ kind: 'text', x, y, vx: 0, vy: -55, life: 0, max: 1.5, text, color, size }); }
export function stepFx(fx, dt) {
  fx.shake = Math.max(0, fx.shake - dt * 30); fx.flash = Math.max(0, fx.flash - dt * 3);
  for (const p of fx.parts) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; const drag = p.kind === 'text' || p.kind === 'z' ? 1 : Math.exp(-4 * dt); p.vx *= drag; p.vy *= drag; if (p.kind === 'heart' || p.kind === 'z') p.vy -= 10 * dt; p.rot += (p.spin || 0) * dt; }
  fx.parts = fx.parts.filter(p => p.life < p.max);
}
export function paintFx(g, fx) {
  for (const p of fx.parts) {
    const a = 1 - p.life / p.max; g.save(); g.globalAlpha = Math.min(1, a * 1.5); g.translate(p.x, p.y);
    if (p.kind === 'text') { g.font = `900 ${p.size}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(40,20,40,0.85)'; g.strokeText(p.text, 0, 0); g.fillStyle = p.color; g.fillText(p.text, 0, 0); }
    else if (p.kind === 'shard') { g.rotate(p.rot); g.fillStyle = p.color; g.beginPath(); g.moveTo(-p.size, -p.size * 0.4); g.lineTo(p.size, 0); g.lineTo(-p.size * 0.3, p.size * 0.6); g.closePath(); g.fill(); }
    else if (p.kind === 'heart') { g.fillStyle = p.color; const s = p.size / 10; g.scale(s, s); g.beginPath(); g.moveTo(0, 4); g.bezierCurveTo(-10, -4, -5, -12, 0, -6); g.bezierCurveTo(5, -12, 10, -4, 0, 4); g.fill(); }
    else if (p.kind === 'z') { g.font = `bold ${p.size}px system-ui, sans-serif`; g.fillStyle = '#e8f0ff'; g.fillText('z', 0, 0); }
    else if (p.kind === 'ring') { g.strokeStyle = p.color; g.lineWidth = 4 * a; ell(g, 0, 0, p.size * (1.5 - a) * 3, p.size * (1.5 - a) * 3); g.stroke(); }
    else { g.fillStyle = p.color; ell(g, 0, 0, p.size * a, p.size * a); g.fill(); }
    g.restore();
  }
}
export function paintNames(g, w, show) {
  g.font = '700 15px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center';
  for (const c of w.cats) {
    const t = show.get(c.id) || 0; if (t <= 0) continue;
    g.globalAlpha = Math.min(1, t); const y = c.y - 34 * c.k.size - (c.z || 0) * 0.35 + ((c.state === 'sleep' || c.state === 'settle') && c.slot ? 70 : 0);
    const txt = c.name; const tw = g.measureText(txt).width + 14;
    g.fillStyle = 'rgba(40,24,44,0.75)'; rr(g, c.x - tw / 2, y - 15, tw, 21, 10); g.fill();
    g.fillStyle = '#fff'; g.fillText(txt, c.x, y + 1);
  }
  g.globalAlpha = 1;
}
export const isChasing = c => CHASE.has(c.state);
