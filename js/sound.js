// All sounds are made in code with Web Audio: meows, purrs, pounces, crashes, treat rattles and a soft lounge loop.
let ac = null, master = null, musicGain = null, music = null, muted = false;
export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ac.destination);
  musicGain = ac.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.8; }
export const isMuted = () => muted;
const T = () => ac.currentTime;
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
let noiseBuf = null;
function noise() { if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(); s.buffer = noiseBuf; return s; }

export function meow(pitch = 1, kind = 'meow') {
  if (!ac) return; const t = T(), o = ac.createOscillator(), g = ac.createGain(), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter();
  o.type = 'sawtooth'; const p = 520 * pitch * (0.9 + Math.random() * 0.2), len = kind === 'chirp' ? 0.16 : kind === 'hiss' ? 0 : 0.38 + Math.random() * 0.2;
  if (kind === 'hiss') { const n = noise(), hp = ac.createBiquadFilter(), gg = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 2500; n.connect(hp); hp.connect(gg); gg.connect(master); env(gg, t, 0.02, 0.25, 0.5); n.start(t); n.stop(t + 0.6); return; }
  o.frequency.setValueAtTime(p * 0.8, t); o.frequency.linearRampToValueAtTime(p * (kind === 'chirp' ? 1.5 : 1.25), t + len * 0.35); o.frequency.linearRampToValueAtTime(p * 0.7, t + len);
  f1.type = 'bandpass'; f1.Q.value = 6; f1.frequency.setValueAtTime(700, t); f1.frequency.linearRampToValueAtTime(1300, t + len * 0.4); f1.frequency.linearRampToValueAtTime(600, t + len);
  f2.type = 'lowpass'; f2.frequency.value = 3200;
  o.connect(f1); f1.connect(f2); f2.connect(g); g.connect(master); env(g, t, 0.04, 0.5, len); o.start(t); o.stop(t + len + 0.1);
}
export function purr() {
  if (!ac) return; const t = T(), n = noise(), lp = ac.createBiquadFilter(), g = ac.createGain(), am = ac.createOscillator(), amg = ac.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 220; am.frequency.value = 24; amg.gain.value = 0.25;
  n.connect(lp); lp.connect(g); am.connect(amg); amg.connect(g.gain); g.connect(master); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.3); g.gain.linearRampToValueAtTime(0.0001, t + 1.6);
  n.start(t); n.stop(t + 1.7); am.start(t); am.stop(t + 1.7);
}
export function whoosh() { if (!ac) return; const t = T(), n = noise(), bp = ac.createBiquadFilter(), g = ac.createGain(); bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(2400, t + 0.25); n.connect(bp); bp.connect(g); g.connect(master); env(g, t, 0.03, 0.28, 0.25); n.start(t); n.stop(t + 0.35); }
export function thump(v = 1) { if (!ac) return; const t = T(), o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.12); o.connect(g); g.connect(master); env(g, t, 0.005, 0.5 * v, 0.14); o.start(t); o.stop(t + 0.2); }
export function smash(value = 1) {
  if (!ac) return; const t = T(), n = noise(), hp = ac.createBiquadFilter(), g = ac.createGain();
  hp.type = 'highpass'; hp.frequency.value = 1800; n.connect(hp); hp.connect(g); g.connect(master); env(g, t, 0.003, 0.55, 0.35); n.start(t); n.stop(t + 0.45);
  for (let i = 0; i < 4 + value; i++) { const o = ac.createOscillator(), gg = ac.createGain(), tt = t + 0.02 + Math.random() * 0.18; o.type = 'sine'; o.frequency.value = 2200 + Math.random() * 3400; o.connect(gg); gg.connect(master); env(gg, tt, 0.002, 0.12, 0.25); o.start(tt); o.stop(tt + 0.3); }
  thump(0.8);
}
export function rattle() { if (!ac) return; for (let i = 0; i < 6; i++) { const t = T() + i * 0.06, n = noise(), bp = ac.createBiquadFilter(), g = ac.createGain(); bp.type = 'bandpass'; bp.frequency.value = 3000 + Math.random() * 2000; bp.Q.value = 2; n.connect(bp); bp.connect(g); g.connect(master); env(g, t, 0.002, 0.35, 0.05); n.start(t); n.stop(t + 0.08); } }
export function chime(up = true) { if (!ac) return; const notes = up ? [659, 880, 1175] : [523, 440]; notes.forEach((f, i) => { const t = T() + i * 0.09, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); g.connect(master); env(g, t, 0.01, 0.22, 0.5); o.start(t); o.stop(t + 0.6); }); }
export function tick(hi = false) { if (!ac) return; const t = T(), o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = hi ? 1320 : 880; o.connect(g); g.connect(master); env(g, t, 0.002, 0.08, 0.06); o.start(t); o.stop(t + 0.1); }
export function fanfare(good = true) { if (!ac) return; const seq = good ? [523, 659, 784, 1047, 784, 1047] : [392, 349, 330, 262]; seq.forEach((f, i) => { const t = T() + i * 0.12, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); g.connect(master); env(g, t, 0.01, 0.25, good && i === seq.length - 1 ? 0.8 : 0.2); o.start(t); o.stop(t + 1); }); }
export function bonk() { if (!ac) return; const t = T(), o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08); o.connect(g); g.connect(master); env(g, t, 0.003, 0.05, 0.08); o.start(t); o.stop(t + 0.12); }

// Soft lounge loop: walking bass + plucked chords, scheduled a bar ahead.
const CH = [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]];
export function startMusic(tempo = 96) {
  if (!ac || music) return;
  const beat = 60 / tempo; let bar = 0, next = T() + 0.1;
  const pluck = (f, t, v, type = 'triangle', d = 0.5) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; o.connect(g); g.connect(musicGain); env(g, t, 0.008, v, d); o.start(t); o.stop(t + d + 0.05); };
  const hz = n => 220 * Math.pow(2, n / 12);
  music = setInterval(() => {
    while (next < T() + 0.6) {
      const ch = CH[bar % 4];
      for (let b = 0; b < 4; b++) { const t = next + b * beat; pluck(hz(ch[b % 2 ? 2 : 0] - 24 + (b === 3 ? 2 : 0)), t, 0.5, 'sine', beat * 0.9); if (b % 2 === 1) ch.forEach((n, i) => pluck(hz(n), t + i * 0.012 + (Math.random() * 0.01), 0.07)); if (Math.random() < 0.35) pluck(hz(ch[(Math.random() * 4) | 0] + 12), t + beat / 2, 0.08, 'sine', 0.3); }
      const t0 = next; for (let b = 0; b < 8; b++) { const t = t0 + b * beat / 2, n = noise(), hp = ac.createBiquadFilter(), g = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 7000; n.connect(hp); hp.connect(g); g.connect(musicGain); env(g, t + (b % 2 ? beat * 0.16 : 0), 0.002, b % 2 ? 0.05 : 0.09, 0.05); n.start(t); n.stop(t + 0.3); }
      next += beat * 4; bar++;
    }
  }, 150);
}
export function stopMusic() { clearInterval(music); music = null; }
