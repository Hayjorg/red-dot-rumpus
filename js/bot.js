// A simple herder, used by the balance tests and by the title screen's demo round.
// It wiggles its dot next to a cat, leads it in pounce-sized hops, and switches off at the goal.
const hyp = Math.hypot;
const CHASE = new Set(['stalk', 'wiggle', 'pounce', 'pat', 'skid']);

export function makeBot(slot, skill = 1) { return { slot, skill, cat: -1, t: 0, x: 800, y: 450, off: 0, goal: null, treatT: 3 + slot }; }

export function botInput(w, b, dt) {
  b.t += dt; b.treatT -= dt;
  const claimed = new Set(w.bots ? w.bots.filter(o => o !== b).map(o => o.cat) : []);
  let cat = w.cats[b.cat];
  const done = c => !c || (w.mode === 'bedtime' && (c.state === 'sleep' || c.state === 'settle')) || (w.mode === 'versus' && c.state === 'loaf' && w.cushions[c.cushion]?.owner === b.slot);
  if (done(cat) || (cat && cat.target >= 0 && cat.target !== b.slot && CHASE.has(cat.state)) || (b.off > 0 && b.off < 0.01)) {
    let best = -1, bd = 1e9;
    w.cats.forEach((c, i) => { if (done(c) || claimed.has(i) || c.state === 'pounce') return; if (w.mode === 'mischief' && !nearestItem(w, c)) return; const d = hyp(c.x - b.x, c.y - b.y); if (d < bd) { bd = d; best = i; } });
    b.cat = best; cat = w.cats[best]; b.goal = null;
  }
  if (!cat) return { on: false, x: b.x, y: b.y, treat: false };
  // where should this cat go?
  let gx, gy, offAt = false;
  if (w.mode === 'bedtime') {
    let bb = null, bd = 1e9; for (const bed of w.beds) { const n = w.cats.filter(o => o.bed === bed.i && (o.state === 'sleep' || o.state === 'settle')).length; if (n >= bed.cap) continue; const d = hyp(bed.x - cat.x, bed.y - cat.y); if (d < bd) { bd = d; bb = bed; } }
    if (!bb) return { on: false, x: b.x, y: b.y };
    gx = bb.x; gy = bb.y; offAt = hyp(cat.x - bb.x, cat.y - bb.y) < bb.r * 0.55;
  } else if (w.mode === 'versus') {
    const cu = w.cushions[b.slot]; gx = cu.x; gy = cu.y; offAt = hyp(cat.x - cu.x, cat.y - cu.y) < cu.r * 0.5;
  } else {
    const it = nearestItem(w, cat); if (!it) return { on: false, x: b.x, y: b.y };
    const f = w.furn[it.top], cx = f.x + f.w / 2, cy = f.y + f.h / 2, ex = it.x - cx, ey = it.y - cy, el = hyp(ex, ey) || 1;
    if (cat.up === it.top) { gx = it.x + ex / el * 90; gy = it.y + ey / el * 90; } else { gx = it.x - ex / el * 10; gy = it.y - ey / el * 10; }
  }
  if (offAt && cat.state !== 'pounce') { b.off += dt; if (b.off > 2.2) b.off = 0.001; return { on: false, x: b.x, y: b.y }; }
  b.off = 0;
  const chasing = cat.target === b.slot && CHASE.has(cat.state);
  let tx, ty;
  if (!chasing) { // wiggle near the cat to get its attention
    const a = b.t * 7 + b.slot; tx = cat.x + Math.cos(a) * 70; ty = cat.y + Math.sin(a * 1.3) * 70;
  } else { // lead it toward the goal, a hop at a time
    const dx = gx - cat.x, dy = gy - cat.y, d = hyp(dx, dy) || 1, lead = Math.min(d, 170 * b.skill);
    tx = cat.x + dx / d * lead + Math.sin(b.t * 9) * 12; ty = cat.y + dy / d * lead + Math.cos(b.t * 8) * 12;
  }
  // the hand moves at a human speed
  const mx = tx - b.x, my = ty - b.y, md = hyp(mx, my), sp = 1400 * dt; if (md > sp) { b.x += mx / md * sp; b.y += my / md * sp; } else { b.x = tx; b.y = ty; }
  let treat = false;
  if (w.mode === 'bedtime' && b.treatT <= 0 && chasing && hyp(cat.x - gx, cat.y - gy) < 200) { treat = true; b.treatT = 14; }
  return { on: true, x: b.x, y: b.y, treat };
}
function nearestItem(w, c) {
  let best = null, bd = 1e9; for (const it of w.items) { if (it.state !== 'rest') continue; const d = Math.hypot(it.x - c.x, it.y - c.y); if (d < bd) { bd = d; best = it; } } return best;
}
