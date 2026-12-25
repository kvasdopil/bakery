// Tiny synthesised soundtrack: a lazy waltz plus sound effects. No audio files.
let A, out, mus, on = true, beat = 0, next = 0, hum;
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
function tone(f, t, d, v, type = 'sine', to = out, f2) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, .006, d, v); o.connect(g).connect(to); o.start(t); o.stop(t + d + .1); }
function noise(t, d, v, f, q = 1, f2, type = 'bandpass') { const n = A.sampleRate * d | 0, b = A.createBuffer(1, n, A.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = A.createBufferSource(), g = A.createGain(), l = A.createBiquadFilter(); s.buffer = b; l.type = type; l.frequency.setValueAtTime(f, t); if (f2) l.frequency.exponentialRampToValueAtTime(f2, t + d); l.Q.value = q; env(g, t, .012, d, v); s.connect(l).connect(g).connect(out); s.start(t); }
const CH = [[53, 60, 64, 69], [50, 57, 60, 65], [55, 58, 62, 65], [48, 58, 60, 64]], ML = [72, 0, 76, 77, 0, 72, 74, 0, 70, 72, 67, 0, 69, 0, 72, 74, 72, 0, 70, 0, 67, 64, 65, 0];
function sched() { if (!A || A.state !== 'running') return; const B = 60 / 104; if (next < A.currentTime) next = A.currentTime + .05; while (next < A.currentTime + .3) { const bar = Math.floor(beat / 3), c = CH[bar % 4], k = beat % 3; if (!k) tone(mtof(c[0] - 12), next, 1.1, .16, 'triangle', mus); else for (const n of c.slice(1)) tone(mtof(n), next + Math.random() * .012, .35, .034, 'triangle', mus); const m = ML[beat % ML.length]; if (m && Math.floor(beat / 24) % 3 !== 2) { tone(mtof(m), next, .7, .055, 'sine', mus); tone(mtof(m + 12), next, .3, .014, 'triangle', mus); } next += B; beat++; } }
export const sfx = {
  start() { if (A) { A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createGain(); out.gain.value = on ? .8 : 0; out.connect(A.destination); mus = A.createGain(); mus.gain.value = .55; const l = A.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 2400; mus.connect(l).connect(out); setInterval(sched, 90); },
  toggle() { on = !on; if (A) out.gain.setTargetAtTime(on ? .8 : 0, A.currentTime, .05); return on; },
  p(f) { if (A && A.state === 'running') try { f(A.currentTime); } catch { } },
  step() { this.p(t => { noise(t, .06, .07, 320 + Math.random() * 90, 1.4); tone(150, t, .05, .05, 'sine', out, 80); }); },
  pop(k = 0) { this.p(t => tone(420 + k * 60, t, .12, .14, 'sine', out, 820 + k * 90)); },
  pick() { this.p(t => { tone(660, t, .12, .1, 'triangle'); tone(990, t + .07, .2, .09, 'triangle'); }); },
  no() { this.p(t => { tone(260, t, .14, .09, 'triangle'); tone(205, t + .12, .2, .09, 'triangle'); }); },
  pour() { this.p(t => noise(t, .9, .10, 900, 1.2, 2200)); }, puff() { this.p(t => noise(t, .35, .12, 700, .7, 240)); },
  ding() { this.p(t => { for (const [f, v] of [[1568, .13], [3136, .05], [4704, .02]]) tone(f, t, 1.4, v); }); },
  bell() { this.p(t => { tone(2093, t, .9, .07); tone(2637, t + .09, 1, .06); }); },
  creak(up = 1) { this.p(t => { noise(t, .22, .08, up ? 260 : 420, 3, up ? 520 : 180); tone(95, t + .16, .09, .12, 'sine', out, 60); }); },
  whoosh() { this.p(t => noise(t, .5, .09, 400, .9, 1500)); },
  meow() { this.p(t => { const o = A.createOscillator(), g = A.createGain(), f = A.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(760, t + .16); o.frequency.linearRampToValueAtTime(480, t + .55); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1900, t + .2); f.frequency.linearRampToValueAtTime(800, t + .55); env(g, t, .05, .52, .13); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + .7); }); },
  purr() { this.p(t => { for (let i = 0; i < 22; i++) noise(t + i * .045, .035, .05, 130, 1.5); }); },
  mixer(v) { this.p(t => { if (v && !hum) { const o = A.createOscillator(), o2 = A.createOscillator(), g = A.createGain(), f = A.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 92; o2.type = 'square'; o2.frequency.value = 6.4; const m = A.createGain(); m.gain.value = 14; o2.connect(m).connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 520; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .2); o.connect(f).connect(g).connect(out); o.start(); o2.start(); hum = { o, o2, g }; } else if (!v && hum) { hum.g.gain.setTargetAtTime(0, t, .08); hum.o.stop(t + .5); hum.o2.stop(t + .5); hum = null; } }); },
  note(m, d = .5) { this.p(t => { tone(mtof(m), t, d, .12, 'triangle'); tone(mtof(m + 12), t, d * .6, .025); }); },
  star(i) { this.p(t => { tone(mtof([76, 79, 84][i]), t, .35, .10, 'triangle'); tone(mtof([88, 91, 96][i]), t, .3, .03); }); },
  tick() { this.p(t => tone(1100, t, .03, .035, 'square')); },
  swish(v = 1) { this.p(t => noise(t, .16, .05 * v, 900, 1.1, 1500)); },
  splat() { this.p(t => { noise(t, .1, .12, 500, 1.2, 180); tone(180, t, .1, .1, 'sine', out, 90); }); },
  shake() { this.p(t => noise(t, .05, .07, 5200, 1.4)); },
  click(v) { this.p(t => { tone(v ? 900 : 1300, t, .03, .10, 'square'); noise(t, .03, .10, 2600, 2); }); },
  crack() { this.p(t => { noise(t, .05, .16, 2400, 1.6, 900); noise(t + .035, .06, .09, 1500, 2, 600); }); },
  knock() { this.p(t => { tone(230, t, .07, .16, 'triangle', out, 120); noise(t, .05, .08, 700, 1.4); }); },
  match() { this.p(t => { noise(t, .28, .13, 3800, .7, 1700); noise(t + .22, .5, .04, 900, .8, 500); }); },
  birthday() { this.p(t => { let q = t; for (const [n, d] of [[67, .27], [67, .13], [69, .4], [67, .4], [72, .4], [71, .7], [67, .27], [67, .13], [69, .4], [67, .4], [74, .4], [72, .8]]) { tone(mtof(n), q, d * 1.1, .10, 'triangle'); tone(mtof(n + 12), q, d * .6, .02, 'sine'); q += d * .72; } }); },
  honk() { this.p(t => { for (const d of [0, .16]) { tone(392, t + d, .12, .06, 'square'); tone(494, t + d, .12, .05, 'square'); } }); },
  quack() { this.p(t => { for (const d of [0, .15]) { tone(430, t + d, .10, .10, 'sawtooth', out, 300); noise(t + d, .08, .05, 900, 3, 600); } }); },
  tada() { this.p(t => [60, 64, 67, 72, 76, 79].forEach((n, i) => { tone(mtof(n + 12), t + i * .085, .8, .09, 'triangle'); tone(mtof(n), t + i * .085, .8, .06); })); },
};
