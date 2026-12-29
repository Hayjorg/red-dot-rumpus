// Renders a few moments of play to PNG with @napi-rs/canvas (dev only). Run: CANVAS=<path to @napi-rs/canvas> node tests/render.mjs
import { createRequire } from 'node:module';
import { ROOMS, VERSUS, W, H } from '../js/rooms.js';
import { makeGame, step } from '../js/sim.js';
import { makeBot, botInput } from '../js/bot.js';
import { paintRoom, paintCat, paintItem, paintDot, paintVac, paintCushion, makeFx, paintFx, paintNames, burst, popText, stepFx } from '../js/draw.js';
const req = createRequire(process.env.CANVAS || '/home/user/devtools/x.js');
const { createCanvas } = req('@napi-rs/canvas');
import { writeFileSync } from 'node:fs';
const out = process.env.OUT || new URL('../shots/', import.meta.url).pathname;
const shots = [['living', 3.2, 2], ['kitchen', 7, 2], ['den', 8, 3], ['study', 12, 2], ['hall', 12, 4], ['versus', 20, 2]];
for (const [id, secs, players] of shots) {
  const room = id === 'versus' ? VERSUS : ROOMS.find(r => r.id === id);
  const w = makeGame(room, { seed: 5, players }); w.bots = Array.from({ length: players }, (_, i) => makeBot(i));
  const fx = makeFx(), names = new Map(); let inp = [];
  for (let t = 0; t < secs; t += 1 / 60) { inp = w.bots.map(b => botInput(w, b, 1 / 60)); for (const e of step(w, inp, 1 / 60)) { if (e.t === 'smash') { burst(fx, 'shard', e.x, e.y, { n: 14, colors: ['#fff', '#9cd'] }); popText(fx, e.x, e.y - 20, '+' + e.value + ' CRASH!', '#ffd166'); } if (e.t === 'catch') burst(fx, 'heart', e.x, e.y, { n: 5, color: '#ff6b8b', size: 14, speed: 90 }); if (e.cat) names.set(e.cat.id, 2); } stepFx(fx, 1 / 60); if (w.over) break; }
  const cv = createCanvas(W, H), g = cv.getContext('2d');
  paintRoom(g, room); w.cushions.forEach((c, i) => paintCushion(g, c, i));
  const now = w.t; for (const it of w.items) paintItem(g, it);
  if (w.vac) paintVac(g, w.vac, now);
  for (const c of [...w.cats].sort((a, b) => (a.up != null) - (b.up != null) || a.y - b.y)) paintCat(g, c, now);
  w.dots.forEach((d, i) => { if (i < players) paintDot(g, d, i, now, null); });
  paintFx(g, fx); paintNames(g, w, names);
  writeFileSync(out + `rdr-${id}.png`, cv.toBuffer('image/png'));
  console.log(id, 't', w.t.toFixed(1), 'score', w.score, w.cats.map(c => c.state).join(','));
}
