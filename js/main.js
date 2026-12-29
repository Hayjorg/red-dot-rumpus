// The big screen: menus, pairing, inputs (phones, mouse, gamepads, keys), the round, effects and sound.
import { ROOMS, VERSUS, W, H } from './rooms.js';
import { makeGame, step, DOT_COLORS, DOT_SHAPES } from './sim.js';
import { makeBot, botInput } from './bot.js';
import { paintRoom, paintCushion, paintCat, paintItem, paintDot, paintVac, makeFx, burst, popText, stepFx, paintFx, paintNames, shapePath } from './draw.js';
import * as S from './sound.js';

const $ = id => document.getElementById(id);
const cv = $('cv'), g = cv.getContext('2d'), pc = $('ptr'), pg = pc.getContext('2d');
const DT = 1 / 120, hyp = Math.hypot;
const store = { get(k, d) { try { const v = localStorage.getItem('rdr.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('rdr.' + k, JSON.stringify(v)); } catch (e) {} } };

/* ---------- view ---------- */
let view = { s: 1, ox: 0, oy: 0, dpr: 1, cw: 0, ch: 0 }, roomCache = null, cacheFor = null;
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1), cw = innerWidth, ch = innerHeight;
  for (const c of [cv, pc]) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
  const s = Math.min(cw / W, ch / H);
  view = { s, ox: (cw - W * s) / 2, oy: (ch - H * s) / 2, dpr, cw, ch }; cacheFor = null;
}
addEventListener('resize', resize); resize();
const toWorld = (px, py) => [(px - view.ox) / view.s, (py - view.oy) / view.s];

/* ---------- players ---------- */
// slots 0..3: { kind: 'phone'|'mouse'|'pad'|'keys', id, on, x, y, treat, last, wasOn }
const slots = [null, null, null, null];
function claim(kind, id) {
  let i = slots.findIndex(s => s && s.kind === kind && s.id === id); if (i >= 0) return i;
  i = slots.findIndex(s => !s); if (i < 0) return -1;
  slots[i] = { kind, id, on: false, x: W / 2, y: H / 2, treat: false, last: performance.now(), wasOn: false, sx: innerWidth / 2, sy: innerHeight / 2 };
  renderChips(); S.chime(true);
  if (kind === 'phone') youMsg(i);
  return i;
}
function renderChips() {
  $('chips').innerHTML = slots.map((s, i) => s ? `<span class="chip" style="background:${DOT_COLORS[i]}">P${i + 1} ${s.kind === 'phone' ? 'phone' : s.kind === 'pad' ? 'gamepad' : s.kind}</span>` : '').join('') || '<span class="small">Players appear here</span>';
}
const activeCount = () => slots.filter(Boolean).length;

/* ---------- phone pairing ---------- */
let host = null, code = sessionStorage.getItem('rdr.code');
const phoneUrl = () => new URL('phone.html?c=' + code, location.href).href;
function startHost() {
  if (!window.PhonePad) return;
  try {
    host = window.PhonePad.host({ code: code || undefined,
      onJoin: p => { const i = claim('phone', p.id); if (i >= 0) buzz(i, [30, 40, 30]); },
      onPress: (p, name) => { const i = slots.findIndex(s => s && s.id === p.id); if (i < 0) return; if (name === 'treat') slots[i].treat = true; },
      onStatus: st => { pairUp = st.relay || st.direct; $('pairNote').textContent = pairUp ? '' : pairNoteText; } });
    code = host.code; sessionStorage.setItem('rdr.code', code);
  } catch (e) { host = null; }
  $('code').textContent = code || '----';
  $('joinUrl').textContent = code ? phoneUrl().replace(/^https?:\/\//, '') : '';
  try { if (window.qrcode && code) { const q = window.qrcode(0, 'M'); q.addData(phoneUrl()); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } } catch (e) {}
  setTimeout(() => { if (!pairUp) $('pairNote').textContent = pairNoteText; }, 6000);
  setInterval(() => slots.forEach((s, i) => { if (s && s.kind === 'phone') youMsg(i); }), 2500);
}
let pairUp = false; const pairNoteText = 'Phones can\'t reach this page from here. Mouse, keys and gamepads still work. Phone play needs the game on its web address.';
function youMsg(i) { const s = slots[i]; if (host && s && s.kind === 'phone') host.send({ k: 'you', id: s.id, n: i + 1, color: DOT_COLORS[i], shape: DOT_SHAPES[i], mode: game ? game.mode : 'menu' }); }
function buzz(i, pattern) { const s = slots[i]; if (host && s && s.kind === 'phone') host.send({ k: 'buzz', id: s.id, p: pattern }); }

/* ---------- local inputs ---------- */
let mouse = { x: innerWidth / 2, y: innerHeight / 2, down: false, moved: false };
cv.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; });
cv.addEventListener('pointerdown', e => { S.initAudio(); if (e.button === 2) { const i = claim('mouse', 'm'); if (i >= 0) slots[i].treat = true; return; } mouse.down = true; if (mode === 'play') claim('mouse', 'm'); });
addEventListener('pointerup', e => { if (e.button !== 2) mouse.down = false; });
cv.addEventListener('contextmenu', e => e.preventDefault());
const keys = new Set();
addEventListener('keydown', e => {
  S.initAudio();
  if (e.repeat) return; keys.add(e.code);
  if (e.code === 'KeyM') { S.setMuted(!S.isMuted()); banner(S.isMuted() ? 'Sound off' : 'Sound on'); }
  if (e.code === 'KeyF') { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.(); }
  if ((e.code === 'Escape' || e.code === 'KeyP') && (mode === 'play' || mode === 'pause')) togglePause();
  if (e.code === 'Space' && (mode === 'play')) { const i = claim('mouse', 'm'); if (i >= 0) slots[i].treat = true; e.preventDefault(); }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code) && mode === 'play') claim('keys', 'k');
  if (e.code === 'ShiftRight' && mode === 'play') { const i = slots.findIndex(s => s && s.kind === 'keys'); if (i >= 0) slots[i].treat = true; }
});
addEventListener('keyup', e => keys.delete(e.code));
const padPrev = {};
function pollInputs(dt) {
  const now = performance.now();
  for (let i = 0; i < 4; i++) {
    const s = slots[i]; if (!s) continue;
    if (s.kind === 'phone') {
      const p = host && host.players.get(s.id);
      if (!p || now - (p.last || 0) > 4000) { s.on = false; s.away = true; continue; }
      s.away = false; s.sx = p.ax * innerWidth; s.sy = p.ay * innerHeight; s.on = p.sy > 0.5;
    } else if (s.kind === 'mouse') { s.sx = mouse.x; s.sy = mouse.y; s.on = mouse.down; }
    else if (s.kind === 'keys') { const sp = 900 * dt * view.s; s.sx += ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * sp; s.sy += ((keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0)) * sp; s.on = keys.has('Enter'); }
    else if (s.kind === 'pad') {
      const gp = (navigator.getGamepads ? navigator.getGamepads() : [])[s.id]; if (!gp) { s.on = false; continue; }
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, dz = v => Math.abs(v) < 0.15 ? 0 : v, sp = 1100 * dt * view.s;
      s.sx += dz(ax) * Math.abs(dz(ax)) * sp * 1.4; s.sy += dz(ay) * Math.abs(dz(ay)) * sp * 1.4; s.on = !!(gp.buttons[0] && gp.buttons[0].pressed) || !!(gp.buttons[7] && gp.buttons[7].value > 0.5);
      const t = !!((gp.buttons[2] && gp.buttons[2].pressed) || (gp.buttons[1] && gp.buttons[1].pressed)); if (t && !padPrev[s.id]) s.treat = true; padPrev[s.id] = t;
    }
    s.sx = Math.max(0, Math.min(innerWidth, s.sx)); s.sy = Math.max(0, Math.min(innerHeight, s.sy));
    [s.x, s.y] = toWorld(s.sx, s.sy);
  }
  // new gamepads join on any button
  for (const gp of (navigator.getGamepads ? navigator.getGamepads() : [])) if (gp && gp.buttons.some(b => b.pressed) && !slots.some(s => s && s.kind === 'pad' && s.id === gp.index)) { const i = claim('pad', gp.index); if (i >= 0) { slots[i].sx = innerWidth / 2; slots[i].sy = innerHeight / 2; } }
}

/* ---------- menus: phones point and click too ---------- */
const hoverEls = new Set();
function menuPointers() {
  for (const el of hoverEls) el.classList.remove('hover'); hoverEls.clear();
  slots.forEach((s, i) => {
    if (!s || s.kind === 'mouse') return;
    const el = document.elementFromPoint(s.sx, s.sy), btn = el && el.closest('button, .room');
    if (btn) { btn.classList.add('hover'); hoverEls.add(btn); }
    if (s.on && !s.wasOn && btn && !btn.disabled) { S.initAudio(); btn.click(); }
    if (s.treat) s.treat = false;
  });
}
function paintPointers() {
  pg.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); pg.clearRect(0, 0, view.cw, view.ch);
  if (mode === 'play' || mode === 'count' || mode === 'pause') return;
  slots.forEach((s, i) => { if (!s || s.kind === 'mouse' || s.away) return; pg.save(); pg.fillStyle = DOT_COLORS[i]; pg.strokeStyle = '#fff'; pg.lineWidth = 3; shapePath(pg, DOT_SHAPES[i], s.sx, s.sy, s.on ? 13 : 10); pg.fill(); pg.stroke(); pg.font = '900 14px system-ui'; pg.fillStyle = '#fff'; pg.fillText('P' + (i + 1), s.sx + 16, s.sy - 10); pg.restore(); });
}

/* ---------- screens ---------- */
let mode = 'title', game = null, demo = null, fx = makeFx(), names = new Map(), trails = [[], [], [], []], acc = 0, current = null, lastSec = -1, endT = 0;
function show(id) { for (const el of document.querySelectorAll('.ov')) el.classList.toggle('on', el.id === id); }
function toTitle() { mode = 'title'; game = null; $('hud').classList.remove('on'); show('title'); startDemo(); S.startMusic(); slots.forEach((s, i) => youMsg(i)); }
function startDemo() { demo = makeGame(ROOMS[0], { seed: (Math.random() * 1e6) | 0, players: 2 }); demo.bots = [makeBot(0, 0.8), makeBot(1, 0.8)]; demo.time = 1e9; fx = makeFx(); names.clear(); cacheFor = null; }
function openRooms() {
  const stars = store.get('stars', {}); mode = 'rooms'; show('rooms');
  $('roomGrid').innerHTML = ROOMS.map((r, i) => { const locked = i > 0 && !(stars[ROOMS[i - 1].id] >= 1) && !store.get('unlockAll', false); const st = stars[r.id] || 0;
    return `<div class="room${locked ? ' locked' : ''}" data-id="${r.id}"><span class="mode">${r.mode === 'bedtime' ? 'Bedtime' : 'Mischief'} · ${r.cats} cats${r.vacuum ? ' · vacuum' : ''}</span><b>${r.name}</b><span class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span>${locked ? `<div class="small">Earn a star in ${ROOMS[i - 1].name}</div>` : ''}</div>`; }).join('')
    + `<div class="room vs" data-id="versus"><span class="mode">Versus · 2 to 4 players</span><b>${VERSUS.name}</b><span class="small">Cats on your cushion score for you</span></div>`;
  for (const el of document.querySelectorAll('.room')) el.onclick = () => { if (el.classList.contains('locked')) return; startRoom(el.dataset.id === 'versus' ? VERSUS : ROOMS.find(r => r.id === el.dataset.id)); };
}
function startRoom(room) {
  S.initAudio();
  if (room.mode === 'versus' && activeCount() < 2) { banner('Versus needs 2 players: join with phones, a gamepad, or arrow keys + Enter'); }
  current = room; const n = Math.max(1, activeCount());
  game = makeGame(room, { seed: (Math.random() * 1e6) | 0, players: Math.max(2, n) }); demo = null; fx = makeFx(); names.clear(); cacheFor = null; trails = [[], [], [], []];
  game.cats.forEach(c => names.set(c.id, 4));
  $('introMode').textContent = room.mode === 'bedtime' ? `Bedtime · ${room.cats} cats` : room.mode === 'mischief' ? `Mischief · goal ${room.goal.join(' / ')}` : 'Versus';
  $('introName').textContent = room.name; $('introText').textContent = room.intro; show('intro'); $('hud').classList.add('on');
  mode = 'count'; countT = 3.99; lastSec = 4; hud(); slots.forEach((s, i) => youMsg(i));
  coach = room.id === 'living' && !store.get('coached', false) ? 1 : 0;
}
let countT = 0, coach = 0;
function endRound() {
  mode = 'results'; endT = 0; const w = game, stars = store.get('stars', {});
  if (w.mode !== 'versus') { if ((stars[w.room.id] || 0) < w.stars) { stars[w.room.id] = w.stars; store.set('stars', stars); } }
  const idx = ROOMS.findIndex(r => r.id === w.room.id), next = ROOMS[idx + 1];
  $('bNext').style.display = w.mode !== 'versus' && next && (stars[w.room.id] || 0) >= 1 ? '' : 'none';
  if (w.mode === 'versus') {
    const win = w.winners || []; $('resTitle').textContent = win.length > 1 ? 'A tie!' : `P${win[0] + 1} wins!`; $('resStars').innerHTML = '';
    $('resStat').innerHTML = w.cushions.map((c, i) => `<span style="color:${DOT_COLORS[i]}">P${i + 1}: ${Math.floor(w.dots[i].score)}</span>`).join(' &nbsp; ');
  } else {
    $('resTitle').textContent = w.stars === 3 ? (w.mode === 'bedtime' ? 'Everyone is asleep!' : 'Total chaos. Perfect.') : w.stars > 0 ? (w.mode === 'bedtime' ? 'Bedtime-ish' : 'Nice mess!') : (w.mode === 'bedtime' ? 'The humans are home...' : 'Too tidy!');
    $('resStars').innerHTML = [0, 1, 2].map(i => `<span class="${i < w.stars ? 'y' : ''}">★</span>`).join('');
    const best = w.dots.reduce((a, d) => d.catches > a.catches ? d : a, w.dots[0]);
    $('resStat').innerHTML = w.mode === 'bedtime' ? `${w.asleep} of ${w.cats.length} cats asleep${w.asleep === w.cats.length ? ` with ${Math.ceil(w.left)} s to spare` : ''}<br><span class="small">Most pounced: P${best.i + 1}, ${best.catches} catches</span>` : `${w.score} points of broken stuff (${w.smashed} things)<br><span class="small">Goal: ${w.room.goal.join(' / ')}</span>`;
  }
  show('results'); S.fanfare(w.mode === 'versus' || w.stars > 0); slots.forEach((s, i) => { youMsg(i); buzz(i, w.stars > 0 || w.mode === 'versus' ? [60, 50, 60, 50, 120] : [200]); });
}
function togglePause() { if (mode === 'play') { mode = 'pause'; show('pause'); } else if (mode === 'pause') { mode = 'play'; show(null); } }
$('bPlay').onclick = () => { S.initAudio(); openRooms(); };
$('bVs').onclick = () => { S.initAudio(); startRoom(VERSUS); };
$('bHow').onclick = () => { mode = 'how'; show('how'); };
$('bHowOk').onclick = () => toTitle();
$('bBack').onclick = () => toTitle();
$('bNext').onclick = () => { const i = ROOMS.findIndex(r => r.id === current.id); startRoom(ROOMS[i + 1] || ROOMS[0]); };
$('bRetry').onclick = () => startRoom(current);
$('bMenu').onclick = () => toTitle();
$('bResume').onclick = () => togglePause();
$('bQuit').onclick = () => toTitle();

/* ---------- HUD + narration ---------- */
function hud() {
  const w = game; if (!w) return;
  $('hudRoom').innerHTML = `<small>${w.mode === 'bedtime' ? 'Bedtime' : w.mode === 'mischief' ? 'Mischief' : 'Versus'}</small>${w.room.name}`;
  const t = Math.ceil(w.left), m = Math.floor(t / 60); $('timer').textContent = `${m}:${String(t % 60).padStart(2, '0')}`; $('timer').classList.toggle('low', t <= 10 && mode === 'play');
  if (w.mode === 'bedtime') $('goal').innerHTML = `Asleep <b>${w.asleep}/${w.cats.length}</b>`;
  else if (w.mode === 'mischief') { const gl = w.room.goal, st = w.score >= gl[2] ? 3 : w.score >= gl[1] ? 2 : w.score >= gl[0] ? 1 : 0; $('goal').innerHTML = `Mess <b>${w.score}</b> <span class="s">${'★'.repeat(st)}</span><span style="opacity:.5">${'★'.repeat(3 - st)}</span> <span class="small">next ${gl[Math.min(2, st)]}</span>`; }
  else $('goal').innerHTML = w.cushions.map((c, i) => `<span style="color:${DOT_COLORS[i]}">P${i + 1} ${Math.floor(w.dots[i].score)}</span>`).join(' &nbsp;');
}
const bq = []; let bT = 0, bShown = false;
function banner(text) { if (bq.length < 3) bq.push(text); }
function stepBanner(dt) { bT -= dt; if (bT <= 0) { if (bShown) { $('banner').classList.remove('on'); bShown = false; bT = 0.3; } else if (bq.length) { $('banner').textContent = bq.shift(); $('banner').classList.add('on'); bShown = true; bT = 2.4; } } }
const pickOne = a => a[(Math.random() * a.length) | 0], fill = (s, c, extra = {}) => s.replace('{n}', c ? c.name : '').replace('{i}', extra.item || '').replace('{p}', extra.p || '');
const LINES = {
  smash: ['{n} knocked the {i} off. Of course.', '{n} feels no regret.', 'Crash! {n} looks very proud.', '{n} pushed the {i}. Slowly. While staring at you.', 'Gravity check by {n}: still works.'],
  sleep: ['{n} is out cold.', '{n} is asleep. Shh.', '{n} is snoring a tiny snore.', '{n} has entered full loaf.'],
  wake: ['Oops, {n} is awake again.', '{n} heard that.', 'Nope, {n} is up.'],
  scared: ['{n} saw the vacuum. Nope.', 'The vacuum spooked {n}.'],
  loaf: ['{n} is loafing on P{p}\'s cushion.', 'P{p} has {n} now.'],
  settle: ['{n} is getting sleepy...', '{n} is kneading the bed.']
};

/* ---------- events -> sound, effects, phones ---------- */
const PITCH = { kitten: 1.45, chonk: 0.72, zoomie: 1.15, sleepy: 0.9, regular: 1 };
function onEvents(w, evs, live) {
  for (const e of evs) {
    const c = e.cat; if (c) names.set(c.id, Math.max(names.get(c.id) || 0, 2.2));
    switch (e.t) {
      case 'pounce': if (live) S.whoosh(); burst(fx, 'dust', c.x, c.y, { n: 6, color: 'rgba(255,255,255,0.5)', speed: 60, size: 6, life: 0.4 }); if (live && e.player >= 0) buzz(e.player, [12]); break;
      case 'catch': burst(fx, 'heart', e.x, e.y - 10, { n: 4, color: '#ff6b8b', size: 14, speed: 70, life: 1 }); if (live) { S.thump(0.6); buzz(e.player, [45, 35, 45]); } break;
      case 'land': if (live && e.up) S.thump(0.35); burst(fx, 'dust', c.x, c.y + 8, { n: 5, color: 'rgba(255,255,255,0.45)', speed: 80, size: 5, life: 0.35 }); break;
      case 'chirp': if (live) S.meow(PITCH[c.kind] * 1.1, 'chirp'); break;
      case 'meow': if (live) S.meow(PITCH[c.kind]); break;
      case 'scared': if (live) { S.meow(1, 'hiss'); banner(fill(pickOne(LINES.scared), c)); } popText(fx, c.x, c.y - 40, '!', '#fff', 40); break;
      case 'treat': if (live) { S.rattle(); buzz(e.player, [80]); } fx.parts.push({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, life: 0, max: 0.7, size: 60, color: DOT_COLORS[e.player] }); popText(fx, e.x, e.y - 30, 'Treats!', '#ffd166', 28); break;
      case 'munch': burst(fx, 'crumb', c.x + Math.cos(c.dir) * 30, c.y + Math.sin(c.dir) * 30, { n: 6, color: '#c58b4b', speed: 50, size: 4, life: 0.6 }); break;
      case 'settle': if (live) { S.purr(); if (Math.random() < 0.5) banner(fill(pickOne(LINES.settle), c)); } break;
      case 'sleep': if (live) { S.chime(true); banner(fill(pickOne(LINES.sleep), c) + `  ${w.asleep + 1}/${w.cats.length}`); slots.forEach((s, i) => buzz(i, [25])); } popText(fx, c.x, c.y - 40, 'Zzz', '#cfe3ff', 30); break;
      case 'wake': if (live) { S.meow(PITCH[c.kind] * 1.2); banner(fill(pickOne(LINES.wake), c)); buzz(e.player, [150]); } popText(fx, c.x, c.y - 40, '?!', '#fff', 34); break;
      case 'swat': if (live) S.bonk(); break;
      case 'smash': { const col = { glass: '#cfefff', vase: '#2e86ab', mug: '#e4572e', jar: '#f2c14e', bowl: '#3d7ab8', plant: '#5a3420', cake: '#ff8fab', lamp: '#f9c74f', trophy: '#ffd166' }[e.item.kind] || '#fff';
        burst(fx, 'shard', e.x, e.y, { n: 10 + e.value * 3, colors: [col, '#fff', col], speed: 260, size: 7, life: 0.9 }); popText(fx, e.x, e.y - 24, `+${e.value} CRASH!`, '#ffd166', 26 + e.value * 3); fx.shake = Math.min(14, 5 + e.value * 2);
        if (live) { S.smash(e.value); if (Math.random() < 0.55) { const cat = nearestCat(w, e.x, e.y); banner(fill(pickOne(LINES.smash), cat, { item: e.item.kind })); } slots.forEach((s, i) => buzz(i, [30 + e.value * 10])); } break; }
      case 'loaf': if (live) { S.chime(true); banner(fill(pickOne(LINES.loaf), c, { p: e.player + 1 })); buzz(e.player, [40, 40, 40]); } break;
      case 'bonk': if (live && Math.random() < 0.4) S.bonk(); break;
      case 'end': if (live) { endT = 1.6; } break;
    }
  }
}
function coachStep(evs) {
  if (coach === 1 && game.t > 1) { banner('Hold your laser and wiggle it near a cat'); coach = 2; }
  else if (coach === 2 && evs.some(e => e.t === 'pounce')) { banner('Pounce! Now lead it toward a bed'); coach = 3; }
  else if (coach === 3 && game.cats.some(c => c.target >= 0 && game.beds.some(b => hyp(b.x - c.x, b.y - c.y) < b.r + 40))) { banner('Let go of the laser so it settles in'); coach = 4; }
  else if (coach === 4 && evs.some(e => e.t === 'sleep')) { coach = 0; store.set('coached', true); }
}
const nearestCat = (w, x, y) => w.cats.reduce((a, c) => hyp(c.x - x, c.y - y) < hyp(a.x - x, a.y - y) ? c : a, w.cats[0]);

/* ---------- loop ---------- */
let last = performance.now(), zT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  pollInputs(dt);
  if (mode !== 'play' && mode !== 'count') menuPointers();
  const w = game || demo;
  if (mode === 'count') {
    countT -= dt; const sec = Math.ceil(countT);
    if (sec !== lastSec) { lastSec = sec; $('count').textContent = sec > 0 ? sec : 'Go!'; S.tick(sec <= 0); }
    if (countT <= -0.4) { mode = 'play'; show(null); }
  }
  if (w && (mode === 'play' || (w === demo && mode !== 'count'))) {
    acc += dt; let n = 0;
    while (acc >= DT && n++ < 12) {
      acc -= DT;
      const inp = w === demo ? demo.bots.map(b => botInput(demo, b, DT)) : slots.map(s => s ? { on: s.on && !s.away, x: s.x, y: s.y, treat: s.treat } : null);
      slots.forEach(s => { if (s) s.treat = false; });
      const evs = step(w, inp, DT); onEvents(w, evs, w === game);
      if (w === game && coach) coachStep(evs);
      if (w === demo && demo.t > 70) startDemo();
    }
  } else acc = 0;
  if (mode === 'results' && endT > 0) {}
  if (game && game.over && mode === 'play') { endT -= dt; if (endT <= 0) endRound(); }
  if (game && mode !== 'title') { hud(); const sec = Math.ceil(game.left); if (mode === 'play' && sec <= 10 && sec !== lastSec && sec > 0) { lastSec = sec; S.tick(sec <= 3); } }
  stepFx(fx, dt); stepBanner(dt);
  for (const [k, v] of names) names.set(k, v - dt);
  // sleepy z's
  zT -= dt; if (w && zT <= 0) { zT = 0.5; for (const c of w.cats) if (c.state === 'sleep' || c.state === 'nap') fx.parts.push({ kind: 'z', x: c.x + 14, y: c.y - 20, vx: 12, vy: -30, life: 0, max: 1.6, size: 14 + Math.random() * 8 }); }
  draw(w, now / 1000);
  paintPointers();
  slots.forEach(s => { if (s) s.wasOn = s.on; });
  requestAnimationFrame(frame);
}

function draw(w, now) {
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  g.fillStyle = '#1f1524'; g.fillRect(0, 0, view.cw, view.ch);
  if (!w) return;
  const sk = fx.shake ? (Math.random() - 0.5) * fx.shake : 0, sk2 = fx.shake ? (Math.random() - 0.5) * fx.shake : 0;
  g.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * (view.ox + sk), view.dpr * (view.oy + sk2));
  if (cacheFor !== w.room || !roomCache) {
    const k = Math.min(2, view.s * view.dpr); roomCache = document.createElement('canvas'); roomCache.width = Math.round(W * k); roomCache.height = Math.round(H * k);
    const rg = roomCache.getContext('2d'); rg.scale(k, k); paintRoom(rg, w.room); w.cushions.forEach((c, i) => paintCushion(rg, c, i)); cacheFor = w.room;
  }
  g.drawImage(roomCache, 0, 0, W, H);
  for (const b of w.beds) { const n = w.cats.filter(c => c.bed === b.i && (c.state === 'sleep' || c.state === 'settle')).length; for (let k = 0; k < b.cap; k++) { g.fillStyle = k < n ? '#ffd166' : 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(b.x - (b.cap - 1) * 9 + k * 18, b.y - b.r - 10, 6, 0, Math.PI * 2); g.fill(); } }
  for (const it of w.items) paintItem(g, it);
  if (w.vac) paintVac(g, w.vac, now);
  const cats = [...w.cats].sort((a, b) => ((a.up != null) - (b.up != null)) || (a.state === 'pounce') - (b.state === 'pounce') || a.y - b.y);
  for (const c of cats) paintCat(g, c, now);
  w.dots.forEach((d, i) => {
    const live = w === demo ? i < 2 : !!slots[i];
    if (!live) return;
    const tr = trails[i]; if (d.on) { tr.push([d.x, d.y]); if (tr.length > 10) tr.shift(); } else tr.length = 0;
    paintDot(g, d, i, now, tr);
  });
  paintFx(g, fx); paintNames(g, w, names);
  // cozy vignette
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  const vg = g.createRadialGradient(view.cw / 2, view.ch / 2, Math.min(view.cw, view.ch) * 0.45, view.cw / 2, view.ch / 2, Math.max(view.cw, view.ch) * 0.75);
  vg.addColorStop(0, 'rgba(40,15,40,0)'); vg.addColorStop(1, mode === 'title' || mode === 'rooms' || mode === 'how' ? 'rgba(25,10,30,0.75)' : 'rgba(25,10,30,0.35)');
  g.fillStyle = vg; g.fillRect(0, 0, view.cw, view.ch);
  if (mode === 'title' || mode === 'rooms' || mode === 'how') { g.fillStyle = 'rgba(25,12,30,0.35)'; g.fillRect(0, 0, view.cw, view.ch); }
}

renderChips(); startHost(); toTitle();
addEventListener('pointerdown', () => { S.initAudio(); S.startMusic(); }, { once: true });
requestAnimationFrame(frame);
window.__rdr = { get game() { return game; }, get demo() { return demo; }, get mode() { return mode; }, slots, startRoom, ROOMS, VERSUS };
