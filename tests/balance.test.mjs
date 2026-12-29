// Can a skilled herder finish each room, and does doing nothing fail? Run: node tests/balance.test.mjs
import { ROOMS, VERSUS } from '../js/rooms.js';
import { makeGame, step } from '../js/sim.js';
import { makeBot, botInput } from '../js/bot.js';
const DT = 1 / 60, N = +(process.env.RUNS || 6);
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
function play(room, players, seed, idle = false) {
  const w = makeGame(room, { seed, players }); w.bots = Array.from({ length: players }, (_, i) => makeBot(i));
  const counts = {};
  while (!w.over) { const inp = w.bots.map(b => idle ? null : botInput(w, b, DT)); for (const e of step(w, inp, DT)) counts[e.t] = (counts[e.t] || 0) + 1; for (const c of w.cats) ok(Number.isFinite(c.x) && Number.isFinite(c.y), 'finite cat'); }
  return { w, counts };
}
for (const room of ROOMS) for (const players of [1, 2]) {
  let stars = 0, score = 0, t = 0, idleScore = 0, ev = {};
  for (let s = 1; s <= N; s++) { const { w, counts } = play(room, players, s * 7); stars += w.stars / N; score += w.score / N; t += w.t / N; for (const k in counts) ev[k] = (ev[k] || 0) + counts[k] / N; idleScore += play(room, players, s * 7, true).w.score / N; }
  console.log(`${room.id.padEnd(8)} ${players}p stars ${stars.toFixed(1)} score ${score.toFixed(1)} time ${t.toFixed(0)}s | idle ${idleScore.toFixed(1)} | pounce ${ev.pounce?.toFixed(0)} catch ${ev.catch?.toFixed(0)} smash ${(ev.smash || 0).toFixed(0)} scared ${(ev.scared || 0).toFixed(0)}`);
  ok(stars >= (players === 2 ? 2 : 1.5), `${room.id} ${players}p: bots earn stars (${stars.toFixed(2)})`);
  ok(idleScore < score * 0.5 + 0.01, `${room.id}: doing nothing scores less`);
}
{ let a = 0, b = 0; for (let s = 1; s <= N; s++) { const { w } = play(VERSUS, 2, s * 3); a += w.dots[0].score / N; b += w.dots[1].score / N; }
  console.log(`versus   2p scores ${a.toFixed(0)} vs ${b.toFixed(0)}`); ok(a + b > 20, 'versus: cats get claimed'); }
console.log(fail ? `${fail} failed` : 'balance ok'); process.exit(fail ? 1 : 0);
