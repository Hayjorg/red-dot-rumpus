// Boots index.html in jsdom (canvas backed by @napi-rs/canvas), plays a round with the mouse and a fake phone,
// and checks that nothing throws. Dev only: DEV=<folder with jsdom and @napi-rs/canvas> node tests/smoke.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const req = createRequire((process.env.DEV || '/home/user/devtools') + '/x.js');
const { JSDOM } = req('jsdom'), { createCanvas } = req('@napi-rs/canvas');
const root = new URL('..', import.meta.url).pathname;
let html = readFileSync(root + 'index.html', 'utf8').replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/g, '');
const errors = [];
const dom = new JSDOM(html, { url: 'https://example.test/rdr/', pretendToBeVisual: true, runScripts: 'outside-only' });
const win = dom.window;
win.HTMLCanvasElement.prototype.getContext = function () { if (!this._c) { this._c = createCanvas(Math.max(1, this.width), Math.max(1, this.height)); } if (this._c.width !== this.width || this._c.height !== this.height) { this._c.width = Math.max(1, this.width); this._c.height = Math.max(1, this.height); } const ctx = this._c.getContext('2d'); if (!ctx._wrapped) { const di = ctx.drawImage.bind(ctx); ctx.drawImage = (im, ...r) => di(im && im._c ? im._c : im, ...r); ctx._wrapped = true; } return ctx; };
win.HTMLCanvasElement.prototype.toBuffer = function () { this.getContext('2d'); return this._c.toBuffer('image/png'); };
win.document.elementFromPoint = () => null;
win.innerWidth = 1280; win.innerHeight = 720; win.devicePixelRatio = 1;
win.addEventListener('error', e => errors.push(e.error || e.message));
// fake PhonePad host: one phone that points and holds the laser
const phone = { id: 'pfake', ax: 0.5, ay: 0.5, sy: 0, last: 0 };
let hostOpts = null;
win.PhonePad = { host(o) { hostOpts = o; return { code: 'TEST', players: new Map([['pfake', phone]]), send() {}, close() {} }; } };
win.qrcode = null;
let rafs = [];
win.requestAnimationFrame = f => rafs.push(f);
let now = 0; win.performance.now = () => now;
for (const [k, v] of Object.entries({ window: win, document: win.document, localStorage: win.localStorage, sessionStorage: win.sessionStorage, navigator: win.navigator, performance: win.performance, requestAnimationFrame: win.requestAnimationFrame, addEventListener: win.addEventListener.bind(win), innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, location: win.location })) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
globalThis.HTMLCanvasElement = win.HTMLCanvasElement;
for (const c of win.document.querySelectorAll('canvas')) { c.width = 1280; c.height = 720; }
const main = await import(root + 'js/main.js');
const tick = (secs) => { for (let i = 0; i < secs * 60; i++) { now += 1000 / 60; phone.last = now; const fs = rafs; rafs = []; for (const f of fs) { try { f(now); } catch (e) { errors.push(e); } } } };
const R = win.__rdr;
tick(1);
hostOpts.onJoin(phone);
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok', m); };
ok(R.slots[0] && R.slots[0].kind === 'phone', 'phone joins as P1');
ok(R.mode === 'title' && R.demo, 'title with demo round');
win.document.getElementById('bPlay').click(); ok(R.mode === 'rooms', 'room picker');
win.document.querySelector('.room[data-id="living"]').click(); ok(R.mode === 'count', 'countdown');
tick(4.5); ok(R.mode === 'play', 'playing');
// steer the phone dot in circles with the laser on
for (let s = 0; s < 30; s++) { for (let k = 0; k < 10; k++) { const a = (s * 10 + k) * 0.25; phone.ax = 0.5 + Math.cos(a) * 0.2; phone.ay = 0.5 + Math.sin(a) * 0.2; phone.sy = 1; tick(0.1); } }
const g = R.game; ok(g && g.t > 25, 'round runs (' + g.t.toFixed(1) + ' s)');
ok(g.cats.some(c => c.int[0] > 0), 'cats noticed the phone dot');
hostOpts.onPress(phone, 'treat'); tick(0.2); ok(g.events !== undefined, 'treat press handled');
tick(70); ok(R.mode === 'results', 'results after time runs out');
win.document.getElementById('bMenu').click(); ok(R.mode === 'title', 'back to title');
R.startRoom(R.VERSUS); tick(5); ok(R.game.mode === 'versus' && R.mode === 'play', 'versus starts');
R.startRoom(R.ROOMS[3]); tick(10); ok(R.game.vac, 'study has a vacuum');
const png = win.document.getElementById('cv').toBuffer(); if (process.env.SHOT) (await import('node:fs')).writeFileSync(process.env.SHOT, png);
ok(errors.length === 0, 'no errors' + (errors.length ? ': ' + errors.slice(0, 3).map(e => e && e.stack || e).join('\n') : ''));
console.log(fail ? fail + ' failed' : 'smoke ok'); process.exit(fail ? 1 : 0);
