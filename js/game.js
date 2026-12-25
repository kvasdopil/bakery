// Main loop: rendering, camera, walking, the order (quest) and the interface.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LITE, FIXED, TOUCH as touch } from './quality.js';
import { V, clamp, lerp, sstep, damp, ball, box, part } from './geo.js';
import { toon, ink, U, hover } from './toon.js';
import { Clove } from './clove.js';
import { bakery } from './bakery.js';
import { bakes } from './bakes.js';
import { ITEMS, orders } from './orders.js';
import { games } from './play.js';
import { sfx } from './audio.js';
import { fetchArt } from './pictures.js';

const $ = s => document.querySelector(s), { sin, cos, PI, abs, min, max } = Math, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
await Promise.race([document.fonts?.load?.('700 40px Gluten') ?? 0, new Promise(r => setTimeout(r, 1500))]).catch(() => { });

/* ---------- renderer ---------- */
const stage = $('#stage'), R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); stage.append(R.domElement); let dpr = min(devicePixelRatio || 1, LITE ? 1.5 : 2);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#6fa79b'); const cam = new THREE.PerspectiveCamera(28, 1, .3, 40);
const key = new THREE.DirectionalLight(0xffffff, 1); key.castShadow = true; key.shadow.mapSize.setScalar(LITE ? 1536 : touch ? 2048 : 4096); Object.assign(key.shadow.camera, { left: -4.4, right: 4.4, top: 4, bottom: -3.4, near: 1, far: 16 }); key.shadow.bias = -.0005; key.shadow.normalBias = .014; key.shadow.radius = 1.6; scene.add(key, key.target);
/* The full picture goes through a wide-range buffer, a bloom and a grade. The light one is drawn straight to the screen, which on a tablet is most of
   the work saved: the same grade sits in the materials, and the darker corners and the orange fade are two flat layers over the canvas. */
THREE.ShaderChunk.colorspace_fragment += `
  if(linearToOutputTexel(vec4(.5)).r>.6){ // only when this goes to the screen
    vec3 q=clamp(gl_FragColor.rgb,0.,1.); q=clamp(mix(vec3(dot(q,vec3(.3,.59,.11))),q,1.10),0.,1.); gl_FragColor.rgb=mix(q,q*q*(3.-2.*q),.18); }`;
let lite = LITE; const veil = id => { const d = document.createElement('div'); d.id = id; d.hidden = true; stage.append(d); return d; }, corners = veil('corners'), wash = veil('wash');
const W = bakery(scene), C = new Clove(scene); bakes(scene, W); C.onStep = () => sfx.step(); C.place(-1.05, .55, .5);
const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(R, rt), bloom = new UnrealBloomPass(new THREE.Vector2(8, 8), .22, .55, 1.0);
comp.addPass(new RenderPass(scene, cam)); comp.addPass(bloom); comp.addPass(new OutputPass()); const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uFade: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D tDiffuse; uniform float uFade; varying vec2 v; void main(){ vec3 c=texture2D(tDiffuse,v).rgb; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.10); c=mix(c,c*c*(3.-2.*c),.18); vec2 q=v-.5; float d=dot(q,q); c*=mix(vec3(1.),vec3(.66,.52,.50),smoothstep(.14,.62,d)); c=mix(c,vec3(.95,.38,.11),uFade); gl_FragColor=vec4(c,1.); }' }); comp.addPass(grade);
function goLite() {   // the background is cleared, not shaded, so it gets the grade here
  lite = true; corners.hidden = false; comp.setPixelRatio(1); comp.setSize(8, 8); const c = scene.background.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace), l = c.r * .3 + c.g * .59 + c.b * .11, f = v => { v = clamp(lerp(l, v, 1.10)); return lerp(v, v * v * (3 - 2 * v), .18); }; scene.background.setRGB(f(c.r), f(c.g), f(c.b), THREE.SRGBColorSpace);
}
let vw = 1, vh = 1; function size() { vw = stage.clientWidth; vh = stage.clientHeight; R.setPixelRatio(dpr); R.setSize(vw, vh, false); if (!lite) { comp.setPixelRatio(dpr); comp.setSize(vw, vh); } cam.aspect = vw / vh; cam.updateProjectionMatrix(); U.uPx.value = 2 * Math.tan(cam.fov / 2 * PI / 180) / vh; } addEventListener('resize', size); size(); if (lite) goLite();

/* ---------- timing helpers ---------- */
const TW = []; let T = 0; const io = x => x * x * (3 - 2 * x), back = x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2, lin = x => x;
const tween = (d, f, e = io) => new Promise(r => TW.push({ t: 0, d, f, e, r })), wait = s => tween(s, () => { }), bez = (a, b, h) => t => V(lerp(a.x, b.x, t), lerp(a.y, b.y, t) + h * 4 * t * (1 - t), lerp(a.z, b.z, t));

/* ---------- puffs and little symbols ---------- */
const PN = 90, pm = [toon({ color: '#fff' }), ink({ color: '#fff', w: .8 })].map(m => { const i = new THREE.InstancedMesh(ball(1, 14), m, PN); i.frustumCulled = false; for (let k = 0; k < PN; k++) i.setColorAt(k, new THREE.Color('#fff')); scene.add(i); return i; }), PP = Array.from({ length: PN }, () => ({ l: 0 })); let pi = 0;
function puff(p, n = 8, o = {}) { for (let i = 0; i < n; i++) { const q = PP[pi = (pi + 1) % PN], a = Math.random() * 7, s = (o.v ?? .5) * (.4 + Math.random() * .8); Object.assign(q, { p: V(p.x, p.y, p.z), v: V(cos(a) * s, (o.up ?? .4) * (.3 + Math.random()), sin(a) * s), l: 1, d: 1 / (o.t ?? .8) * (.8 + Math.random() * .5), r: (o.r ?? .05) * (.5 + Math.random() * .8), g: o.g ?? .5 }); const c = new THREE.Color(o.c || '#fff3df'); for (const m of pm) { m.setColorAt(pi, c); m.instanceColor.needsUpdate = true; } } }
const glyph = d => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; d(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }, GL = {
  heart: glyph(x => { x.beginPath(); x.moveTo(64, 108); x.bezierCurveTo(-10, 60, 18, 8, 64, 40); x.bezierCurveTo(110, 8, 138, 60, 64, 108); x.lineWidth = 12; x.strokeStyle = '#5a1c0c'; x.stroke(); x.fillStyle = '#f4511d'; x.fill(); }), z: glyph(x => { x.font = '800 100px Gluten, cursive'; x.textAlign = 'center'; x.lineWidth = 16; x.strokeStyle = '#4d2513'; x.strokeText('z', 64, 96); x.fillStyle = '#fff3df'; x.fillText('z', 64, 96); }),
  note2: glyph(x => { x.fillStyle = '#ffd05a'; x.strokeStyle = '#6b2f14'; x.lineWidth = 9; x.lineJoin = 'round'; x.beginPath(); x.moveTo(36, 94); x.lineTo(36, 28); x.lineTo(102, 18); x.lineTo(102, 86); x.lineTo(90, 86); x.lineTo(90, 42); x.lineTo(48, 48); x.lineTo(48, 94); x.closePath(); x.stroke(); x.fill(); for (const [a, b] of [[30, 98], [84, 90]]) { x.beginPath(); x.ellipse(a, b, 19, 14, -.3, 0, 7); x.stroke(); x.fill(); } }),
  huh: glyph(x => { x.strokeStyle = '#6b2f14'; x.lineWidth = 34; const p = () => { x.beginPath(); x.moveTo(40, 40); x.bezierCurveTo(42, 8, 92, 10, 88, 42); x.bezierCurveTo(86, 60, 64, 60, 64, 80); x.stroke(); }, d = r => { x.beginPath(); x.arc(64, 107, r, 0, 7); x.fill(); }; p(); x.fillStyle = '#6b2f14'; d(17); x.strokeStyle = '#ffd05a'; x.lineWidth = 17; p(); x.fillStyle = '#ffd05a'; d(9); }),
  bang: glyph(x => { x.fillStyle = '#ffd05a'; x.strokeStyle = '#6b2f14'; x.lineWidth = 9; x.lineJoin = 'round'; x.beginPath(); x.roundRect(52, 14, 24, 64, 11); x.stroke(); x.fill(); x.beginPath(); x.arc(64, 102, 13, 0, 7); x.stroke(); x.fill(); }),
  star: glyph(x => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, r = i % 2 ? 17 : 54; x.lineTo(64 + sin(a) * r, 64 - cos(a) * r); } x.closePath(); x.lineWidth = 10; x.strokeStyle = '#8d3f13'; x.stroke(); x.fillStyle = '#ffd768'; x.fill(); }), note: glyph(x => { x.fillStyle = '#4d2513'; x.beginPath(); x.ellipse(44, 96, 21, 16, -.3, 0, 7); x.fill(); x.fillRect(57, 22, 9, 74); x.beginPath(); x.moveTo(57, 22); x.quadraticCurveTo(98, 34, 92, 66); x.quadraticCurveTo(84, 46, 60, 46); x.fill(); }),
  steam: glyph(x => { x.lineWidth = 17; x.strokeStyle = '#fff8ea'; x.beginPath(); x.moveTo(64, 116); x.bezierCurveTo(24, 88, 104, 62, 64, 40); x.bezierCurveTo(48, 28, 60, 14, 68, 10); x.stroke(); }) };
const EM = []; function emote(k, p, o = {}) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: GL[k], transparent: true, depthWrite: false, opacity: 0 })); m.position.copy(p); m.scale.setScalar(.001); m.renderOrder = 9; scene.add(m); EM.push({ m, t: 0, d: o.d ?? 1.4, s: o.s ?? .15, v: o.v ?? .3, w: o.w ?? .07, a: o.a ?? 1, x: p.x, h: Math.random() * 6 }); }

/* ---------- walking ---------- */
const OB = [[-.66, -.47, 1.32, .33], [2.95, -2.3, 4.6, -1.36], [-4.6, -.25, -3.95, .5], [4.0, .05, 4.6, .7], [-3.35, -2.3, -2.02, -1.6], [9, 9, 9, 9]], PAD = .185, BX = [-4.05, 4.05], BZ = [-1.36, 1.35], CS = .09, NX = Math.ceil((BX[1] - BX[0]) / CS) + 1, NZ = Math.ceil((BZ[1] - BZ[0]) / CS) + 1;
const free = (x, z) => x >= BX[0] - .01 && x <= BX[1] + .01 && z >= BZ[0] - .01 && z <= BZ[1] + .01 && !OB.some(o => x > o[0] - PAD && x < o[2] + PAD && z > o[1] - PAD && z < o[3] + PAD), los = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05); for (let i = 1; i < n; i++) if (!free(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n))) return false; return true; };
function route(x, z) {
  const id = (x, z) => [clamp(Math.round((x - BX[0]) / CS), 0, NX - 1), clamp(Math.round((z - BZ[0]) / CS), 0, NZ - 1)], P = (i, j) => [BX[0] + i * CS, BZ[0] + j * CS]; const near = (i, j) => { let b = null, bd = 1e9; for (let a = 0; a < NX; a++) for (let c = 0; c < NZ; c++) { const d = (a - i) ** 2 + (c - j) ** 2; if (d < bd && free(...P(a, c))) { bd = d; b = [a, c]; } } return b; };
  const from = [C.pos.x, C.pos.z]; let goal = [x, z]; if (!free(x, z)) goal = P(...near(...id(x, z))); if (los(from, goal)) return [goal]; const s = near(...id(...from)), g = near(...id(...goal)), D = new Float32Array(NX * NZ).fill(1e9), pr = new Int32Array(NX * NZ).fill(-1), op = [[0, s[0], s[1]]]; D[s[0] + s[1] * NX] = 0;
  while (op.length) { let m = 0; for (let i = 1; i < op.length; i++) if (op[i][0] < op[m][0]) m = i; const [, i, j] = op.splice(m, 1)[0]; if (i === g[0] && j === g[1]) break; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { if (!a && !c) continue; const u = i + a, v = j + c; if (u < 0 || v < 0 || u >= NX || v >= NZ || !free(...P(u, v))) continue; const d = D[i + j * NX] + Math.hypot(a, c); if (d < D[u + v * NX] - 1e-6) { D[u + v * NX] = d; pr[u + v * NX] = i + j * NX; op.push([d + Math.hypot(u - g[0], v - g[1]), u, v]); } } }
  const path = [goal]; let k = g[0] + g[1] * NX; while (k >= 0) { path.unshift(P(k % NX, k / NX | 0)); k = pr[k]; } const o = []; let a = from; for (let i = 0; i < path.length;) { let j = path.length - 1; while (j > i && !los(a, path[j])) j--; o.push(path[j]); a = path[j]; i = j + 1; } return o;
}
async function turn(a, near = .14) { C.tyaw = a; const t0 = T; while (abs(C.ang(C.tyaw - C.yaw)) > near && T - t0 < 1.6) await wait(.01); }
const face = (x, z) => turn(Math.atan2(x - C.pos.x, z - C.pos.z), .12);

/* ---------- gestures ---------- */
const act = (d, f, k = .22) => { const t0 = T; C.act = () => { const t = T - t0, e = sstep(0, k, t) * (1 - sstep(d - k, d, t)), o = f(t), r = {}; for (const q in o) r[q] = o[q] * e; return r; }; const me = C.act; return wait(d).then(() => { if (C.act === me) C.act = null; }); };
const both = [['L', 1], ['R', -1]];
// a wave from the elbow, palm to whoever is looking, the hand a little behind the forearm
const WAVE = { E: [.325, 1.107, .06], l: .278, a: .16, sw: .30, hz: 8.4, lag: .22 };
const wave = async () => {
  const t0 = T, u = () => T - t0; act(1.9, () => ({ hr: -.10, sz: .04 })); if (!C.idleHand('R')) return; const ph = k => WAVE.a + k * sin(u() * WAVE.hz - .4), l = WAVE.l;
  const p = C.aim('R', () => { const a = ph(WAVE.sw); return rs(-WAVE.E[0] - l * sin(a), WAVE.E[1] + l * cos(a) * .98, WAVE.E[2] + l * .18); }, () => { const a = ph(WAVE.sw) + WAVE.lag * sin(u() * WAVE.hz - 1.3); return [[sin(a), cos(a), .10], [.10, -.12, 1]]; }, 0, { fl: [.04, .08], sp: 1.1, wide: .75, pole: [.8, -.9, -.15] }); await wait(1.9); C.let('R', p); };
// both arms up in a V, open hands to the front
const CHEER = { x: .375, y: 1.625, z: .05, o: [[.46, .88, .06], [-.12, -.10, 1]], o2: { fl: [.03, .06], sp: 1.7, wide: .9, pole: [1, -.75, -.30] } };
const hooray = (hz = 6.5, dy = 0) => { const t0 = T, ps = both.filter(([n]) => C.idleHand(n)).map(([n, s]) => [n, C.aim(n, () => { const b = sin((T - t0) * hz); return rs(s * (CHEER.x - .022 * b), CHEER.y + dy + .034 * b, CHEER.z + .012 * b); }, CHEER.o, 0, CHEER.o2)]); return () => ps.forEach(([n, p]) => C.let(n, p)); };
const cheer = async (reaction = 'success') => { sfx.react(reaction); C.mood = 'joy'; act(1.35, () => ({ hp: -.10 })); const down = hooray(); wait(1.25).then(down); for (let i = 0; i < 2; i++) { C.tg.crouch = .09; await wait(.14); C.tg.crouch = 0; await tween(.36, x => { C.hop = .10 * 4 * x * (1 - x); }, lin); C.hop = 0; } };
const twirl = async () => { sfx.whoosh(); C.mood = 'joy'; act(1.35, t => ({ azL: .66, azR: .66, elL: .22, elR: .22, wzL: .42, wzR: -.42, hp: -.05, fiL: -.12, fiR: -.12 })); C.tg.tip = .035; const s = C.spin; await tween(1.25, x => { C.spin = s + x * PI * 2; }, x => x * x * (3 - 2 * x)); C.spin = 0; C.tg.tip = 0; emote('star', headP().add(V(.3, .1, .1))); emote('star', headP().add(V(-.3, .2, .1)), { s: .11 }); };
const headP = () => C.hc.getWorldPosition(V()), hs = (x, y, z) => C.hc.localToWorld(V(x, y, z)), rs = (x, y, z) => C.root.localToWorld(V(x, y - .075, z));
// palms pressed to the sides of the hair, one a little after the other, setting it straight
const PAT = { p: [.224, .185, -.050], o: [[-.30, .86, -.42], [-.95, -.18, -.12]], o2: { on: 'head', fl: [.24, .30], sp: .9, wide: .5, pole: [1, -.12, .10] } };
// dusting off flour: palms meet flat, one sliding up past the other
const CLAP = { y: 1.105, z: .285, T: .46, gap: .075, o: [[-.06, .80, .60], [-1, 0, 0]], o2: { on: 'chest', fl: [.03, .04], sp: .35, wide: .28, pole: [.80, -.85, .05] } };
const fidgets = [async ok => {
  C.mood = 'soft'; const t0 = T; for (const [n, s] of both) C.aim(n, () => { const q = (T - t0) * 5.2 - .8 + s * .5, k = .5 + .5 * sin(q); return V(s * (PAT.p[0] + .020 * k), PAT.p[1] + .022 * k, PAT.p[2]); }, PAT.o, 0, PAT.o2);
  act(1.9, t => ({ hr: .05 * sin(t * 3.2), hp: -.03 })); await wait(1.9); if (!ok()) return; C.free(); C.bow.s.forEach(s => s.T.at(-1).y += .02); C.mood = 'smile';
}, async ok => {
  const t0 = T + .34, u = () => max(0, T - t0) / CLAP.T, gap = () => { const x = u(); return CLAP.gap * abs(sin(x * PI)) ** .8 + (T < t0 ? CLAP.gap * (t0 - T) * 2 : 0); }; let n = 0;
  for (const [h, s] of both) C.aim(h, () => { const g = gap(), k = Math.floor(u()) % 2 ? 1 : -1; return V(s * (.0205 + g), CLAP.y + s * k * .020 * sin(u() % 1 * PI) - g * .25, CLAP.z - g * .2); }, () => { const g = gap() / CLAP.gap; return [[CLAP.o[0][0] + .22 * g, CLAP.o[0][1], CLAP.o[0][2]], [-1, 0, .25 * g]]; }, 0, CLAP.o2);
  C.look = null; act(.34 + CLAP.T * 4, () => ({ hp: .10 })); for (let i = 0; i < 4; i++) { await wait(i ? CLAP.T : .34); if (!ok()) return; const p = C.b.chest.localToWorld(V(0, CLAP.y - 1.06 + .05, CLAP.z + .03)); puff(p, 3, { r: .022, v: .25, up: .2, t: .5 }); sfx.puff(); n++; } await wait(.18); if (ok()) C.free();
}, async ok => {
  C.mood = 'joy'; const t0 = T; for (const [n, s] of both) C.aim(n, () => { const k = sin((T - t0) * 2.3 + (s > 0 ? 0 : .5)); return rs(s * (.300 + .02 * k), 1.625 + .035 * k * s, -.015); }, [[.30, .93, -.10], [-.55, -.05, .84]], .92, { pole: [1, -.35, -.30] });
  await act(2.1, t => ({ sx: -.09, hp: -.14, sz: .05 * sin(t * 2.3), y: .012 }), .5); if (!ok()) return; C.free(); C.mood = 'smile';
}, async ok => { if (started) sfx.react('hum'); C.mood = 'hum'; for (let i = 0; i < 3; i++) emote('note', headP().add(V(.28 + i * .06, .1 + i * .06, .1)), { d: 1.8 + i * .3, s: .11 }); await act(2.4, t => ({ hz: .05 * sin(t * 6.2), hr: .13 * sin(t * 3.1), sz: .06 * sin(t * 3.1), azL: .15 + .1 * sin(t * 6.2), azR: .15 - .1 * sin(t * 6.2), hy: -.012 * abs(sin(t * 6.2)) }), .4); if (ok()) C.mood = 'smile'; }, async () => { await act(.95, t => ({ hw: .22 * sin(t * 13) * (1 - t) })); }];

let fk = 0, fid = false; const fidget = async k => { const me = ++fk; fid = true; try { await k(() => fk === me); } finally { if (fk === me) fid = false; } }, unfidget = () => { if (fid) { fk++; fid = false; C.act = null; C.free(); if (!busy) C.mood = 'smile'; } }; // idle gestures yield to any click
/* reach out, do something at the moment of contact, come back */
async function reach(n, p, o = {}) { C.fit(p); C.aim(n, o.fn || p, o.ori || 'down', .1); C.look = p.clone?.() || p; await wait(o.t ?? .42); C.hand[n].tf = o.grip ?? .55; o.on?.(); await wait(o.hold ?? .18); if (!o.stay) { C.free(n); C.rest(); C.look = null; await wait(.22); } }
const pocket = async (o, n = 'R') => { const h = C.hold(o, n, { at: () => rs(-.27, 1.46, .27) }); C.rest(); C.look = null; C.tyaw = C.ang(C.yaw) > 0 ? .30 : -.30; C.hand[n].tw = 1; C.mood = 'joy'; await wait(.38); await turn(C.tyaw, .5); sfx.pick(); for (const [x, y, s] of [[-.44, 1.72, .12], [-.12, 1.80, .09], [-.46, 1.50, .07]]) emote('star', rs(x, y, .3), { s, d: 1.1 }); tween(.7, x => { h.tilt.y = .5 * sin(x * PI * 2); }, lin); await wait(.8); const s0 = o.scale.x; await tween(.2, x => o.scale.setScalar(s0 * (1 - x) + .001)); C.drop(o); o.visible = false; C.free(n); C.mood = 'smile'; return h; };

/* ---------- confetti ---------- */
const CN = 150, CP = Array.from({ length: CN }, () => ({ l: 0 })), cm = new THREE.InstancedMesh(new THREE.PlaneGeometry(.030, .042), toon({ color: '#fff', side: THREE.DoubleSide }), CN); cm.frustumCulled = false; cm.visible = false; for (let i = 0; i < CN; i++) cm.setColorAt(i, new THREE.Color(['#f4631d', '#ffd05a', '#5f9a55', '#fff3df', '#8fc4d8'][i % 5])); scene.add(cm);
const confetti = p => { cm.visible = true; CP.forEach(q => { const a = Math.random() * 7, s = Math.random(); Object.assign(q, { l: 1, p: V(p.x + (Math.random() - .5) * 2.2, p.y + Math.random() * .5, p.z + (Math.random() - .5) * .9), v: V(cos(a) * s * .8, .8 + Math.random() * .9, sin(a) * s * .6), r: V(Math.random() * 6, Math.random() * 6, Math.random() * 6), w: V(4 + Math.random() * 6, 2 + Math.random() * 4, 3), h: Math.random() * 6, f: .012 + Math.random() * .004 }); }); };
function confettiTick(dt) { if (!cm.visible) return; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = V(); let live = 0; CP.forEach((q, i) => { if (q.l > 0) { live++; if (q.p.y > q.f) { q.v.y = max(q.v.y - 4 * dt, -.62); q.v.multiplyScalar(Math.exp(-.8 * dt)); q.p.addScaledVector(q.v, dt); q.p.x += sin(T * 4 + q.h) * .35 * dt; q.r.addScaledVector(q.w, dt); } else { q.p.y = q.f; q.r.set(PI / 2, 0, q.r.z); q.l -= dt * .16; } S.setScalar(clamp(q.l * 3)); M.compose(q.p, Q.setFromEuler(E.set(q.r.x, q.r.y, q.r.z)), S); } else M.makeScale(0, 0, 0); cm.setMatrixAt(i, M); }); cm.instanceMatrix.needsUpdate = true; if (!live) cm.visible = false; }

/* ---------- state ---------- */
let hold = null, hov = null, F = {}, O = null, now = 'rolls', busy = false, started = false, idle = 0, lastTalk = 0, runId = 0, bake = 0; const SAVED = {}, DONE = new Set();
const NEW = () => ({ la: 0, lb: 0, cur: 0, tray: '', done: 0, st: {}, fun: {}, ...O.start() }), goal = () => F.done ? 'board' : O.goal(), BEST = {}, stars = () => { const v = Object.values(F.st); return [v.reduce((a, b) => a + b, 0), v.length * 3]; };
const room = r => { Object.assign(OB[5], r || [9, 9, 9, 9]); };   // the floor Loaf takes up
function sync() { Q.defaults(); O.sync(); secret.show(now); drawBoard(); ui(); }   // put the room into the state the flags describe
const drawBoard = () => W.drawBoard(now, O.board, DONE);
const dashes = []; { const m = toon({ color: '#c94406' }), P = W.pins.map(p => p.position); for (let k = 0; k < 3; k++) for (let i = 1; i < 10; i++) { const a = P[k], b = P[k + 1], t = i / 10, d = new THREE.Mesh(box(.030, .011, .008, .003), m), q = u => V(lerp(a.x, b.x, u), lerp(a.y, b.y, u) + .06 * sin(u * PI), a.z - .022); d.position.copy(q(t)); const e = q(t + .02); d.rotation.z = Math.atan2(e.y - d.position.y, e.x - d.position.x); d.visible = false; scene.add(d); dashes.push(d); } }
const pins = v => { for (const o of [...W.pins, ...dashes]) o.visible = !!v; };

const say = (t, o = {}) => {
  if (o.mood === 'think') sfx.react('think');
  if (o.mood === 'oh') sfx.react('surprise');
  const b = $('#say'); b.hidden = false; b.dataset.full = t; b.querySelector('span').textContent = ''; bub = { t, n: 0, end: t.length / 34 + (o.t ?? 1.7), c: 0 }; $('#live').textContent = t; C.talk = t.length / 34; C.words = t; if (o.mood) C.mood = o.mood; lastTalk = T; return wait(t.length / 34 + (o.wait ?? .25)); }; let bub = null;
async function bakeWatch() { sfx.ding(); F.tray = 'ready'; O.load().bake(1); for (let i = 0; i < 3; i++) emote('steam', V(1.2 + i * .14, 1.0, -1.45), { s: .22, a: .8, d: 2 }); if (!busy) say('There\'s my favourite ding.', { mood: 'joy' }).then(() => { C.mood = 'smile'; }); ui(); }

const setVis = v => { for (const m of [...C.puff.meshes, ...C.curls.meshes, ...C.bow.meshes, ...C.ties.meshes, ...C.cloth.meshes]) m.visible = v; };
async function lift(o, hw, y) { C.tg.lean = .25; for (const [n, s] of [['L', 1], ['R', -1]]) C.aim(n, o.position.clone().add(V(s * hw, .04, -.03)), 'in', .3); await wait(.42); sfx.pop(1); C.rest(); C.carry = { o, y, z: .37, hw, from: o.position.clone() }; C.free(); await wait(.35); }
async function setDown(o, p) { C.tg.lean = .25; const a = o.position.clone(); C.carry = null; for (const [n, s] of [['L', 1], ['R', -1]]) C.aim(n, () => o.position.clone().add(V(s * .268, .03, -.02)), 'in', .3); await tween(.4, x => { o.position.lerpVectors(a, p, x); o.rotation.set(0, 0, 0); }); sfx.pop(0); C.free(); C.rest(); await wait(.2); }
/* Something poured: a powder falls as a loose stream of puffs, a liquid as one ribbon that starts at the lip, thins as it falls and breaks off when the pouring stops. */
const STR = [], SN = 14, SM = 9; function stream(from, to, c, o = {}) {
  const s = { from, to, c, on: 0, t: 0, h: 0, tl: 0, o, end() { const i = STR.indexOf(s); if (i >= 0) STR.splice(i, 1); if (s.g) { scene.remove(s.g); s.geo.dispose(); } } }; STR.push(s); if (o.life ?? 4) wait(o.life ?? 4).then(s.end);
  if (!o.powder) { const g = s.geo = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SN + 1) * SM * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((SN + 1) * SM * 3), 3)); for (let i = 0; i < SN; i++) for (let j = 0; j < SM; j++) { const a = i * SM + j, b = i * SM + (j + 1) % SM; I.push(a, b, a + SM, b, b + SM, a + SM); } g.setIndex(I); s.g = part(g, { color: c, gloss: .7, rim: .4 }); s.g.traverse(m => { m.frustumCulled = false; }); s.g.visible = false; scene.add(s.g); } return s; }
function streams(dt) {
  for (const s of STR) {
    if (s.o.powder) { if (s.on && (s.t += dt) > .010) { s.t = 0; const q = PP[pi = (pi + 1) % PN], a = s.from(), d = V().subVectors(s.to, a), e = () => (Math.random() - .5) * .022; a.x += e(); a.z += e(); Object.assign(q, { p: a, v: V(d.x * 3.4 + e() * 4, d.y * 3.0, d.z * 3.4 + e() * 4), l: 1, d: 3.3, r: (s.o.w || .012) * (.6 + Math.random() * .8), g: -1.2, hard: 1 }); const c = new THREE.Color(s.c); for (const m of pm) { m.setColorAt(pi, c); m.instanceColor.needsUpdate = true; } } continue; }
    if (s.on) { if (s.tl > 0) { s.tl = 0; s.h = 0; } s.h = min(1, s.h + dt * 6); } else if (s.h > 0) { s.h = min(1, s.h + dt * 6); s.tl = min(1, s.tl + dt * 6.5); if (s.tl >= 1) s.h = s.tl = 0; } s.g.visible = s.h > .02; if (!s.g.visible) continue;
    if (s.on || !s.a) s.a = s.from(); const a = s.a, b = s.to, w = s.o.w || .010, P = s.geo.attributes.position, N = s.geo.attributes.normal; for (let i = 0; i <= SN; i++) { const u = lerp(s.tl, s.h, i / SN), k = 1 - (1 - u) ** 2.4, x = lerp(a.x, b.x, k) + .0025 * sin(u * 9 - T * 17), y = a.y + (b.y - a.y) * u ** 1.5, z = lerp(a.z, b.z, k), e = i === 0 && s.tl ? .15 : i === SN && s.h < 1 ? .3 : 1, r = w * (1.25 - .55 * u + .10 * sin(u * 16 - T * 26)) * e * (u > .93 ? 1 + (u - .93) * 9 : 1); for (let j = 0; j < SM; j++) { const q = j / SM * PI * 2, k2 = i * SM + j; P.setXYZ(k2, x + cos(q) * r, y, z + sin(q) * r); N.setXYZ(k2, cos(q), 0, sin(q)); } } P.needsUpdate = N.needsUpdate = true;
  }
}
async function go(at, look) { const r = route(...at), ok = await C.go(r); if (ok && look) await face(...look); return ok; }

/* ---------- orders and hotspots ---------- */
const pg = games({ cam, sfx, wait, touch, get vw() { return vw; }, get vh() { return vh; }, get F() { return F; } });   // the mini games
let tw = 0; const H = {}, Q = orders({ cam, pg, G: pg, peek: (e, f) => peek(e, f), eggs: (n, m, fresh) => eggs(n, m, fresh), scene, key, fade: (v, d) => fade(v, d), cut: () => { CM.k = 0; }, get vw() { return vw; }, get vh() { return vh; }, C, W, sfx, tween, wait, bez, io, back, lin, puff, emote, stream, turn, face, act, cheer, hooray, twirl, wave, reach, pocket, say, shot: n => shot(n), go, route, lift, setDown, headP, hs, rs, ui: () => ui(), setVis, confetti, room, pins, board: r => board(r), switchTo: id => switchTo(id), finish: () => finish(), get F() { return F; }, get O() { return O; }, get T() { return T; }, get busy() { return busy; }, get bake() { return bake; }, set bake(v) { bake = v; } });
const secret = Q.secrets, upTall = () => C.pos.z < -.4 && C.pos.x > -.7 && C.pos.x < 1.4; Q.base.clove = { name: () => 'Clove', quick: 1, box: () => [C.pos.x, 1.05 + (upTall() ? .45 : 0), C.pos.z, .5, upTall() ? 1.1 : 2.0, .4], async on() { if (busy || C.path.length) return; if (C.carry) { C.mood = 'oh'; await say('Careful! Precious cargo.', { mood: 'oh' }); C.mood = 'smile'; return; } busy = true; await twirl(); sfx.react('laugh'); const l = ['Wheee!', 'The apron does most of the work.', 'Again? Fine, one more.', 'Hair like this needs an audience.']; say(l[tw++ % l.length], { mood: 'joy' }).then(() => { if (!busy) C.mood = 'smile'; }); busy = false; } };
function setOrder(id) { now = id; O = Q.list[id]; for (const h in Q.base) H[h] = Q.base[h].egg ? Q.base[h] : { ...Q.base[h], ...(O.H[h] || {}) }; $('#ticket h2').textContent = O.title; } setOrder('rolls'); F = NEW();
const icons = {}, dish = {}; let photo; { // inventory and menu pictures are renders of the real props
  const s = new THREE.Scene(), l = new THREE.DirectionalLight(0xffffff, 1); l.position.set(-1, 1.6, 2); s.add(l); const c = new THREE.PerspectiveCamera(22, 1, .05, 5), snap = (o, h, el, ry, z = 3.3, cy = h * .5) => { s.add(o); o.visible = true; o.position.set(0, 0, 0); o.rotation.set(0, ry, 0); const d = h * z; c.position.set(0, cy + d * el, d); c.lookAt(0, cy, 0); R.render(s, c); s.remove(o); return R.domElement.toDataURL(); };
  R.setPixelRatio(1); R.setClearColor(0, 0); U.uSun.value = 0; R.setSize(160, 160, false); U.uPx.value = .0011; for (const k in ITEMS) icons[k] = snap(ITEMS[k].make(), ITEMS[k].h, .22, -.35); R.setSize(420, 300, false); c.aspect = 1.4; c.updateProjectionMatrix(); U.uPx.value = .0011; photo = (k, mine) => { // the menu picture of an order; `mine` takes the one just baked
    const dim = U.uDim.value, ox = c.aspect; R.setPixelRatio(1); R.setClearColor(0, 0); U.uSun.value = U.uDim.value = 0; R.setSize(420, 300, false); c.aspect = 1.4; c.updateProjectionMatrix(); U.uPx.value = .0011; const p = Q.list[k].pic(mine), o = p.o, v = o.visible, a = o.position.clone(), r = o.rotation.clone(); dish[k] = snap(o, p.h, p.el, p.ry ?? -.35, 3.1, p.cy); o.visible = v; o.position.copy(a); o.rotation.copy(r); scene.add(o); p.undo?.(); U.uSun.value = 1; U.uDim.value = dim; size();
  }; for (const k in Q.list) photo(k);
}
let rise = 0;
const chalk = part(new THREE.CylinderGeometry(.0075, .0085, .062, 12), { color: '#fffaf0', shade: '#d9cfc0', ow: .7 }); chalk.position.set(.076, -.112, .026); chalk.quaternion.setFromUnitVectors(V(0, 1, 0), V(.86, -.50, .05).normalize()); chalk.visible = false; C.b.haR.add(chalk);
// an order is finished: walk to the chalkboard, tick it off, and open the menu with the result on top
async function finish() {
  const [a, b] = stars(), at = V(-.32, 2.35, -2.3); BEST[now] = !BEST[now] || a / b > BEST[now][0] / BEST[now][1] ? [a, b] : BEST[now]; photo(now, 1); shot('tick'); C.free(); C.act = null; const h = Q.base.board.at(); if (Math.hypot(C.pos.x - h[0], C.pos.z - h[1]) > .1) await C.go(route(...h)); C.look = W.tickAt(now); await face(at.x, at.z);
  let u = 0; C.mood = 'focus'; chalk.visible = true; const cp = C.aim('R', () => rs(-.235 + .15 * u, 1.735 + .20 * (u < .3 ? -u : u - .6), .33), [[-.05, .74, .67], [-.36, -.42, .83]], .5, { pinch: 1, fix: 1, pole: [1, -.6, -.2] }); await wait(.45); DONE.add(now); sfx.swish(2); await tween(.42, x => { u = x; W.drawBoard(now, O.board, DONE, x); }); drawBoard(); C.mood = 'joy'; for (let i = 0; i < 3; i++) { sfx.star(i); emote('star', W.tickAt(now).add(V((i - 1) * .14, .06 + (i % 2) * .08, .06)), { s: .17, d: 1.3 }); await wait(.13); } C.let('R', cp); await wait(.3); chalk.visible = false;
  const all = DONE.size === Object.keys(Q.list).length; await board({ h: O.end[0], p: all ? `${O.end[1]} That's the whole board baked.` : O.end[1], s: `★ ${a} of ${b} stars`, again: ['Bake again', now] });
}
// stand at the chalkboard until something is picked
async function board(res) { shot('board'); C.look = V(-.32, 2.35, -2.3); C.mood = res ? 'joy' : 'think'; if (!res) await wait(.45); const id = await menu(res); shot(); C.look = null; C.mood = 'smile'; if (id === 'ride') return id; if (id) await switchTo(id); else await say(F.done ? 'No rush, the oven\'s warm.' : 'Right, back to it.', { mood: 'soft' }); if (C.mood === 'soft') C.mood = 'smile'; }

/* the chalkboard menu */
let closeMenu = null; const tally = id => { const o = Q.list[id], f = id === now ? F : SAVED[id]; if (!f) return DONE.has(id) ? 'Baked' : ''; if (f.done) return 'Baked'; const k = F; F = f; const n = o.steps.filter(s => s[1]()).length; F = k; return n ? `${n} of ${o.steps.length} done` : id === now ? 'On the ticket' : DONE.has(id) ? 'Baked' : ''; };
function menu(res) { // resolves with the chosen order, or null to carry on; res is a result to show on top
  const g = $('#dishes'); g.innerHTML = Object.entries(Q.list).map(([id, o]) => { const s = tally(id); return `<button type="button" class="dish" data-o="${id}"${id === now ? ' aria-current="true"' : ''}><img src="${dish[id]}" alt=""><b>${o.menu[0]}</b><span>${o.menu[1]}</span>${s ? `<i${s === 'Baked' ? ' class="ok"' : ''}>${s}${s === 'Baked' && BEST[id] ? ` <em>★ ${BEST[id][0]}/${BEST[id][1]}</em>` : ''}</i>` : ''}</button>`; }).join(''); $('#ask').textContent = res ? res.h : 'What are we baking?'; const w = $('#won'), ag = $('#again'); w.hidden = !res; ag.hidden = !res; if (res) { w.querySelector('span').textContent = res.p; $('#tot').textContent = res.s; ag.textContent = res.again[0]; ag.dataset.o = res.again[1]; $('#live').textContent = `${res.h}. ${res.p} ${res.s}`; } $('#menu').classList.toggle('res', !!res); $('#keep').textContent = F.done ? 'Stay a while' : 'Keep going'; const m = $('#menu'); setHov(null); m.hidden = false; $('#lab').hidden = true; sfx.pop(2); ((res && [...g.children].find(b => !DONE.has(b.dataset.o))) || g.querySelector('[aria-current]')).focus({ preventScroll: true });
  return new Promise(r => { closeMenu = v => { closeMenu = null; m.hidden = true; document.activeElement?.blur(); sfx.pop(v ? 5 : 0); r(v); }; });
}
$('#menu').onclick = e => { const b = e.target.closest('.dish'); if (b) { const id = b.dataset.o; closeMenu?.(id === now && !F.done ? null : id); } else if (e.target.closest('#again')) closeMenu?.($('#again').dataset.o); else if (e.target.closest('#keep') || (e.target.id === 'menu' && $('#won').hidden)) closeMenu?.(null); };
$('#menu').onkeydown = e => { const l = [...$('#menu').querySelectorAll('button:not([hidden])')], i = l.indexOf(document.activeElement); if (e.key === 'Tab') { e.preventDefault(); l[(i + (e.shiftKey ? l.length - 1 : 1)) % l.length].focus(); } else if (/^Arrow/.test(e.key)) { e.preventDefault(); l[(i + (/Right|Down/.test(e.key) ? 1 : l.length - 1)) % l.length].focus(); } };
const fade = (v, d) => { const u = grade.uniforms.uFade, a = u.value; return tween(d, x => { u.value = lerp(a, v, x); wash.hidden = !lite || u.value < .002; wash.style.opacity = u.value.toFixed(3); }); };
async function lay(id, fresh) { // fade, clear the room, set out an order (as it was left, unless it is finished)
  runId++; C.stop(); hold = null; setHov(null); hint(null); sfx.whoosh(); await fade(1, .35); if (id !== now) SAVED[now] = F; setOrder(id); F = !fresh && SAVED[id] && !SAVED[id].done ? SAVED[id] : NEW(); const kept = F === SAVED[id]; delete SAVED[id]; cm.visible = false; C.place(-1.05, .55, .5); C.puff.init = C.cloth.init = false; sync(); W.close = F.cur; W.snowK = 0; shot(); $('#ticket').classList.remove('new'); void $('#ticket').offsetWidth; $('#ticket').classList.add('new'); await fade(0, .45); return kept;
}
async function switchTo(id) { const kept = await lay(id); C.mood = 'joy'; if (!kept) wave(); await say(kept ? 'Now, where were we?' : O.intro, { mood: 'joy' }); C.mood = 'smile'; }

async function use(id, item) {
  const h = H[id]; if (!h) return; idle = 0; if (id !== 'lampA' && id !== 'lampB') unfidget(); if (h.quick) return h.on(); if (busy) return; const me = ++runId; hint(null); if (item && !(h.want || []).includes(item)) { sfx.no(); C.mood = 'think'; hold = null; ui(); return say(ITEMS[item].no, { mood: 'think' }); }
  hold = null; ui(); const l = h.look(); const ok = await go(h.at(), [l.x, l.z]); if (!ok || me !== runId || busy) return; busy = true; C.mood = 'smile'; try { if (C.carry && h.hands?.()) await say('My hands are full. This goes first.', { mood: 'think' }); else await h.on(); } catch (e) { console.error(e); } busy = false; idle = 0; ui(); if (C.mood === 'think' || C.mood === 'soft') setTimeout(() => { if (!busy) C.mood = 'smile'; }, 900);
}

/* ---------- camera ---------- */
const SH = { mix: { x: -.12, y: 1.17, z: -.2, d: 3.0, p: .32, w: .03 }, work: { x: .56, y: 1.16, z: -.2, d: 3.2, p: .34, w: .03 }, top: { x: .60, y: 1.10, z: -.2, d: 3.05, p: .50, w: .02 }, close: { x: .62, y: 1.10, z: -.14, d: 2.7, p: .17, w: .03 }, over: { x: .62, y: 1.10, z: -.14, d: 2.75, p: .44, w: .02 }, roof: { x: .62, y: 1.04, z: -.14, d: 2.5, p: .42, w: .0 }, pet: { x: -1.42, y: .60, z: -.3, d: 3.5, p: .32, w: .04 }, board: { x: -.32, y: 2.26, z: -2.0, d: 4.0, p: .0, w: .22 }, home: { x: -.52, y: 1.86, z: -1.7, d: 4.7, p: -.03, w: .16 }, tick: { x: -.62, y: 2.10, z: -2.0, d: 3.7, p: -.05, w: .20 }, cake: { x: .62, y: 1.18, z: -.25, d: 3.7, p: .17, w: .04 }, party: { x: .45, y: .98, z: -.1, d: 5.6, p: .15, w: .02 }, sun: { x: -1.25, y: .72, z: -.4, d: 4.6, p: .20, w: .04 }, pair: { x: -1.20, y: .92, z: -.4, d: 5.9, p: .22, w: .02 }, win: { x: -2.1, y: 1.46, z: -2.0, d: 3.9, p: .05, w: .14 }, far: { x: 2.7, y: 1.0, z: -1.2, d: 5.4, p: .10, w: -.10 }, table: { x: .35, y: 1.18, z: -.35, d: 4.7, p: .20, w: .06 }, ice: { x: .52, y: 1.16, z: -.3, d: 3.9, p: .26, w: -.10 }, oven: { x: 1.60, y: 1.02, z: -1.1, d: 4.5, p: .14, w: -.10 }, map: { x: 3.55, y: 1.72, z: -2.2, d: 4.0, p: .03, w: -.08 } }; let sh = null; const shot = n => { sh = n?.d || n?.fit ? n : n ? SH[n] : null; }, CM = { x: 0, y: 1.3, z: 0, d: 3.0, p: .06, w: -.3, k: 0 }, mouse = { x: 0, y: 0, px: 0, py: 0, in: false }; let zoom = 1;
function camera(dt) {
  const asp = vw / vh, wide = clamp(asp / 1.5, .55, 1), tall = clamp((1 - asp) * 2, 0, 1), base = (7.15 + 1.5 * tall) * zoom, half = Math.tan(cam.fov * PI / 360) * base * asp, lim = max(0, 4.45 - half * .93); let g; if (!started) { const off = asp > 1 ? -.62 * min(1.25, asp / 1.6) : 0; g = { x: C.pos.x + off, y: asp > 1 ? 1.40 : 1.08, z: C.pos.z, d: asp > 1 ? 3.7 : 5.2, p: .045, w: .16 }; } else if (sh?.fit) { const t = Math.tan(cam.fov * PI / 360), d = max(sh.fit[1] * .5 / (t * .66), sh.fit[0] * .5 / (t * asp * .86)); g = { x: sh.x, y: sh.y - t * d * .22, z: sh.z, d, p: 0, w: 0 }; } else if (sh) g = { ...sh, d: sh.d / clamp(asp / 1.1, .62, 1) }; else g = { x: clamp(C.pos.x * .86, -lim, lim), y: 1.20 + (zoom - 1) * .3 + .22 * tall, z: C.pos.z * .35 - .15, d: base, p: .150, w: -C.pos.x * .018 };
  const k = calm ? 20 : started ? 2.6 : 3.2; if (!CM.k) { Object.assign(CM, g); CM.k = 1; } for (const q of ['x', 'y', 'z', 'd', 'p', 'w']) CM[q] = damp(CM[q], g[q], k, dt); mouse.px = damp(mouse.px, pg.on ? 0 : mouse.x, 3, dt); mouse.py = damp(mouse.py, pg.on ? 0 : mouse.y, 3, dt); const m = calm ? 0 : 1, w = CM.w + mouse.px * .035 * m, p = CM.p - mouse.py * .018 * m;
  cam.position.set(CM.x + sin(w) * cos(p) * CM.d, CM.y + sin(p) * CM.d, CM.z + cos(w) * cos(p) * CM.d); cam.lookAt(CM.x, CM.y, CM.z); cam.updateMatrixWorld(); rise = damp(rise, pg.h * .5, k, dt); if (rise > .5) cam.setViewOffset(vw, vh, 0, rise, vw, vh); else if (cam.view?.enabled) cam.clearViewOffset();   // slide the room up over the game card
  if (W.town?.on) return W.town.light(CM); key.target.position.set(clamp(CM.x, -1.5, 1.5), .6, -.3); key.position.copy(key.target.position).add(V(-2.7, 5.0, 4.7));
}

/* ---------- interface ---------- */
/* a closer look at something small: the camera goes up to it, and it answers every further click */
let CU = null; const eggIcon = '<svg viewBox="0 0 20 24"><path d="M10 1.500c4 0 7.500 6 7.500 11.500a7.500 8.500 0 0 1-15 0c0-5.500 3.500-11.500 7.500-11.500z"/><path class="z" d="M3 12.500l3.500-2.500 3.500 2.500 3.500-2.500 3.500 2.500"/></svg>';
function eggs(n, m, fresh) { const e = $('#eggs'); e.hidden = !n; e.innerHTML = Array.from({ length: m }, (_, i) => `<i class="${i < n ? 'on' : ''}${fresh && i === n - 1 ? ' new' : ''}">${eggIcon}</i>`).join(''); e.setAttribute('aria-label', `${n} of ${m} secrets found`); if (fresh) $('#live').textContent = `Secret found, ${n} of ${m}`; }
async function peek(e, hit) {
  const el = $('#peek'), act = $('#act'), nm = v => typeof v === 'function' ? v() : v, lab = () => { act.textContent = Array.isArray(e.verb) ? e.verb[F.fun[e.id] || 0] : e.verb; }; let n = 0; const me = CU = { e, hit(p) { n++; hit(p); lab(); }, done: null, on(x, y) { ray.setFromCamera({ x: x / vw * 2 - 1, y: 1 - y / vh * 2 }, cam); const o = ray.ray.origin, d = ray.ray.direction, t = (e.cu.z - o.z) / d.z, p = V().copy(o).addScaledVector(d, t); return abs(p.x - e.cu.x) < e.cu.fit[0] / 2 && abs(p.y - e.cu.y) < e.cu.fit[1] / 2 ? p : null; } }, left = new Promise(r => { me.done = r; });
  setHov(null); hint(null); document.body.classList.add('peek'); shot(e.cu); el.querySelector('b').textContent = nm(e.name); lab(); sfx.whoosh(); await wait(.75); el.hidden = false; act.focus({ preventScroll: true }); say(e.hello[0], { mood: e.hello[1] }).then(() => wait(.55)).then(() => { if (CU === me && !n) me.hit(); });
  await left; CU = null; el.hidden = true; document.activeElement?.blur(); document.body.classList.remove('peek'); R.domElement.style.cursor = 'default'; shot(); sfx.pop(1); $('#say').hidden = true; bub = null; C.look = null; C.mood = 'smile'; await wait(.35);
}
$('#act').onclick = () => CU?.hit(); $('#off').onclick = () => CU?.done();
const dots = {}, prox = [], pv = V(), ray = new THREE.Raycaster();
for (const id in H) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false })); m.userData.id = id; scene.add(m); prox.push(m); if (id === 'clove') continue; const b = document.createElement('button'); b.className = H[id].egg ? 'dot egg' : 'dot'; b.type = 'button'; b.onclick = e => { e.stopPropagation(); use(id, hold); }; b.onfocus = () => setHov(id); b.onblur = () => setHov(null); $('#dots').append(b); dots[id] = b; }
function ui() { const st = O.steps, at = st.findIndex(s => !s[1]()); $('#list').innerHTML = st.map(([n, f], i) => `<li class="${f() ? 'ok' : ''}${i === (at < 0 ? st.length - 1 : at) ? ' now' : ''}">${n}</li>`).join(''); const it = Object.keys(ITEMS).filter(k => F[k] === 1); $('#bag').innerHTML = it.map(k => `<button type="button" data-i="${k}" aria-pressed="${hold === k}" title="${ITEMS[k].name}"><img src="${icons[k]}" alt=""><span>${ITEMS[k].name}</span></button>`).join(''); $('#bag').hidden = !it.length; document.body.classList.toggle('holding', !!hold); $('#cur').hidden = !hold; if (hold) $('#cur').src = icons[hold]; for (const id in dots) dots[id].setAttribute('aria-label', H[id].name()); }
$('#bag').onclick = e => { const b = e.target.closest('button'); if (!b) return; hold = hold === b.dataset.i ? null : b.dataset.i; sfx.pop(2); ui(); };
const setHov = id => { if (hov === id) return; const o = i => { const q = i && H[i].obj; return typeof q === 'function' ? q() : q; }; const a = o(hov), b = o(id); if (hov && H[hov].hl) hover(H[hov].hl, 0); else if (a) hover(a, 0); hov = id; if (b) { hover(b, 1); H[id].hl = b; } R.domElement.style.cursor = id ? 'pointer' : 'default'; };
const hint = id => { for (const k in dots) dots[k].classList.toggle('next', k === id); }, pick = (x, y) => { ray.setFromCamera({ x: x / vw * 2 - 1, y: 1 - y / vh * 2 }, cam); const h = ray.intersectObjects(prox)[0]; return h?.object.userData.id; }, ground = () => { const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -.01) return null; const t = -o.y / d.y; return [o.x + d.x * t, o.z + d.z * t]; };
const ring = new THREE.Mesh(new THREE.RingGeometry(.085, .115, 36).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3df', transparent: true, opacity: 0, depthWrite: false })); ring.position.y = .012; scene.add(ring);
const cv = R.domElement, xy = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointermove', e => { const [x, y] = xy(e); mouse.x = x / vw * 2 - 1; mouse.y = y / vh * 2 - 1; mouse.in = true; mouse.fine = e.pointerType !== 'touch'; mouse.cx = x; mouse.cy = y; $('#cur').style.transform = `translate(${e.clientX + 12}px,${e.clientY + 10}px)`; if (CU) { R.domElement.style.cursor = CU.on(x, y) ? 'pointer' : 'zoom-out'; return; } if (started && e.pointerType !== 'touch') setHov(pick(x, y)); }); cv.addEventListener('pointerleave', () => { mouse.in = false; setHov(null); });
cv.addEventListener('pointerdown', e => { if (!started) return; const [x, y] = xy(e); if (CU) { if ($('#peek').hidden) return; const p = CU.on(x, y); return p ? CU.hit(p) : CU.done(); } const id = pick(x, y); idle = 0; if (id) { if (e.pointerType === 'touch') { setHov(id); setTimeout(() => setHov(null), 700); } return use(id, hold); } if (hold) { hold = null; ui(); return; } if (busy) return; unfidget(); const g = ground(); if (!g) return; const x2 = clamp(g[0], BX[0], BX[1]), z2 = clamp(g[1], BZ[0], BZ[1]); runId++; hint(null); const r = route(x2, z2), q = r.at(-1); ring.position.set(q[0], .012, q[1]); tween(.55, t => { ring.scale.setScalar(.5 + t * 1.2); ring.material.opacity = 1 - t; }); C.mood = 'smile'; C.look = null; C.free(); C.go(r); });
cv.addEventListener('wheel', e => { if (!started) return; e.preventDefault(); zoom = clamp(zoom + e.deltaY * .0007, .52, 1.06); }, { passive: false });
$('#go').onclick = () => { fetchArt();
  document.removeEventListener('click', unlockMenu);
  document.removeEventListener('keydown', unlockMenu);
  sfx.start(); started = true; unfidget(); document.body.classList.add('play'); busy = true; (async () => { await wait(.5); C.mood = 'joy'; wave(); sfx.react('greeting'); await say(O.intro); C.mood = 'smile'; busy = false; ui(); })(); };
const again = async () => { if (busy) return; busy = true; await lay(now, 1); busy = false; ui(); C.mood = 'joy'; await say('From the top, then. That\'s my favourite part.', { mood: 'joy' }); if (!busy) C.mood = 'smile'; }; $('#reset').onclick = again;
function showSound() {
  const button = $('#snd'), enabled = sfx.audible;
  button.setAttribute('aria-pressed', enabled);
  button.setAttribute('aria-label', enabled ? 'Sound on' : 'Sound off');
  button.title = enabled ? 'Mute sound' : 'Turn on sound';
}
$('#snd').onclick = () => { sfx.toggle(); showSound(); };
// A browser can hold the audio clock until the first menu gesture.
function unlockMenu(e) {
  if (started || e.target.closest?.('#snd') || sfx.audible) return;
  sfx.start();
}
document.addEventListener('click', unlockMenu);
document.addEventListener('keydown', unlockMenu);
const tips = v => document.body.classList.toggle('tips', v); $('#tip').onclick = e => { const v = !document.body.classList.contains('tips'); tips(v); e.currentTarget.setAttribute('aria-pressed', v); hint(v ? goal() : null); }; addEventListener('keydown', e => { if (e.key === 'Escape' && !pg.on) { if (CU) return CU.done(); if (closeMenu) return closeMenu(null); hold = null; ui(); } });

/* ---------- main loop ---------- */
const place = (el, p, dy = 0) => { pv.copy(p).project(cam); const x = (pv.x + 1) / 2 * vw, y = (1 - pv.y) / 2 * vh + dy; el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; return [x, y, pv.z < 1]; }; let zz = 0, st = 0;
function tick(dt) {
  T += dt; U.uTime.value = T; for (let i = TW.length - 1; i >= 0; i--) { const w = TW[i]; w.t += dt; const x = min(1, w.t / w.d); w.f(w.e(x)); if (x >= 1) { TW.splice(i, 1); w.r(); } }
  pg.step(dt); W.town?.step(dt); if (scene.visible && !W.town?.on) secret.tick(dt, T);
  const hip = started && !busy && !C.path.length && idle > 1.2 && !fid && !C.carry && !C.act; if (hip && C.hand.R.tw < 1) C.onHip = C.hip('R'); else if (!hip && C.onHip) { C.let('R', C.onHip); C.onHip = null; }
  if (started && !busy && !C.path.length) { idle += dt; if (!C.look && mouse.in && idle > .4 && !C.act) { ray.setFromCamera({ x: mouse.x, y: -mouse.y }, cam); const o = ray.ray.origin, d = ray.ray.direction, t = (C.pos.z + 1.6 - o.z) / d.z; C.mlook = V().copy(o).addScaledVector(d, t); } if (idle > 7 && !fid && !C.carry && !C.act && T - lastTalk > 4) { idle = 1.5; fidget(fidgets[Math.random() * fidgets.length | 0]); } if (T - lastTalk > 11) hint(goal()); } else C.mlook = null;
  if (!started) { C.mlook = V(C.pos.x + mouse.px * 1.2 + .25, 1.5 - mouse.py * .6, C.pos.z + 2.4); if ((st += dt) > 5) { st = 0; fidget(fidgets[[0, 3, 4][Math.random() * 3 | 0]]); } }
  const lk = C.look; if (!lk && C.mlook) C.look = C.mlook; C.update(dt); C.look = lk; W.update(dt, T);
  if (bake > 0 && !W.town?.on) { bake -= dt; const v = clamp(1 - bake / 7); O.load().bake(v); if (bake <= 0) bakeWatch(); } confettiTick(dt); document.body.classList.toggle('busy', busy); if (W.catState === 'sleep' && (zz += dt) > 1.7) { zz = 0; emote('z', W.cat.position.clone().add(V(.20, .22, .1)), { s: .10, d: 2.2, v: .22, w: .05 }); } if (['baked', 'cool'].includes(F.tray) && O.load().visible && (W.sm = (W.sm || 0) + dt) > .45) { W.sm = 0; emote('steam', O.load().position.clone().add(V((Math.random() - .5) * .4, .14, (Math.random() - .5) * .2)), { s: .13, d: 1.5, a: .6, v: .25, w: .02 }); }
  W.bellV = (W.bellV || 0) * Math.exp(-2.2 * dt); W.bell.rotation.z = sin(T * 17) * .09 * W.bellV; streams(dt);
  if ((W.potT = (W.potT ?? 1) - dt) < 0 && scene.visible && !W.town?.on) { W.potT = 1.5 + Math.random() * 1.6; emote('steam', V(1.10 + Math.random() * .05, 1.34, -1.94), { d: 2.6, s: .15 + Math.random() * .05, v: .20, w: .05, a: .55 }); } // the pot on the stove
  if (PP.some(q => q.l > 0) || pm[0].visible) { const M = new THREE.Matrix4(), S = V(), Q = new THREE.Quaternion(); for (const m of pm) m.visible = PP.some(q => q.l > 0); PP.forEach((q, i) => { if (q.l > 0) { q.l -= dt * q.d; q.p.addScaledVector(q.v, dt); if (!q.hard) q.v.multiplyScalar(Math.exp(-3.2 * dt)); q.v.y += q.g * dt * .12; const k = max(0, q.l), r = q.hard ? q.r : q.r * min(1, (1 - k) * 7 + .25) * Math.pow(k, .55); S.setScalar(max(r, 1e-5)); M.compose(q.p, Q, S); if (q.l <= 0) q.hard = 0; } else M.makeScale(0, 0, 0); for (const m of pm) m.setMatrixAt(i, M); }); for (const m of pm) m.instanceMatrix.needsUpdate = true; }
  for (let i = EM.length - 1; i >= 0; i--) { const e = EM[i]; e.t += dt; const x = e.t / e.d; if (x >= 1) { scene.remove(e.m); e.m.material.dispose(); EM.splice(i, 1); continue; } e.m.position.y += e.v * dt; e.m.position.x = e.x + sin(e.t * 3 + e.h) * e.w; e.m.scale.setScalar(e.s * back(min(1, x * 5)) + .001); e.m.material.opacity = e.a * (1 - sstep(.6, 1, x)); }
  for (const m of prox) { const b = H[m.userData.id].box(); m.position.set(b[0], b[1], b[2]); m.scale.set(b[3], b[4], b[5]); }
  camera(dt);
  for (const id in dots) { const b = H[id].box(), [x, y, v] = place(dots[id], V(b[0], b[1] + (id === 'cat' ? .1 : 0), b[2] + b[5] / 2)); dots[id].style.visibility = started && v && x > 10 && x < vw - 10 ? 'visible' : 'hidden'; }
  if (bub) { bub.c += dt; const n = min(bub.t.length, bub.c * 34 | 0); if (n !== bub.n) { bub.n = n; $('#say span').textContent = bub.t.slice(0, n); } if (bub.c > bub.end) { $('#say').hidden = true; bub = null; } else { const el = $('#say'), w = el.offsetWidth, h = el.offsetHeight; pv.copy(hs(0, .50, -.1)).project(cam); const x = (pv.x + 1) / 2 * vw, y = (1 - pv.y) / 2 * vh, low = vh < 480, cx = CU ? (low ? w / 2 + 14 : vw / 2) : clamp(x, w / 2 + 12, vw - w / 2 - 12), cy = CU ? (low ? vh * .5 + h / 2 : vh - $('#peek').offsetHeight - 32) : max(h + 14, y - 8); el.style.transform = `translate(${(cx - w / 2).toFixed(1)}px,${(cy - h).toFixed(1)}px)`; el.style.setProperty('--t', clamp(x - cx + w / 2, 26, w - 26) + 'px'); } }
  if (started && !CU && mouse.in && mouse.fine && (mouse.n = (mouse.n | 0) + 1) % 6 === 0) setHov(pick(mouse.cx, mouse.cy));
  const lab = $('#lab'); if (hov && started && !(busy && hov !== 'clove')) { const n = hold ? `Use ${ITEMS[hold].word} with ${H[hov].name().toLowerCase()}` : H[hov].name(); if (lab.textContent !== n) lab.textContent = n; lab.hidden = false; const w = lab.offsetWidth; if (document.activeElement?.classList.contains('dot') || !mouse.in) { const b = H[hov].box(); pv.set(b[0], b[1] + b[4] / 2, b[2]).project(cam); lab.style.transform = `translate(${clamp((pv.x + 1) / 2 * vw - w / 2, 8, vw - w - 8)}px,${max(8, (1 - pv.y) / 2 * vh - 40)}px)`; } else lab.style.transform = `translate(${clamp(mouse.cx - w / 2, 8, vw - w - 8)}px,${max(8, mouse.cy - 48)}px)`; } else lab.hidden = true;
  const tm = $('#timer'); if (bake > 0 && !W.town?.on) { tm.hidden = false; tm.style.setProperty('--p', clamp(1 - bake / 7)); place(tm, V(1.34, 1.42, -1.5)); } else tm.hidden = true;
}
let fr = 0, every = LITE ? 2 : 1;   // how often the shadows are drawn again
const render = () => { if (W.town?.on) W.town.view(); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = fr++ % every === 0;
  if (!R.shadowMap.needsUpdate) R.info.render.frame++;   // three.js renews bones and instances once per frame number, and counts on the shadow pass to do it: without this they would show the last frame's pose
  lite ? R.render(scene, cam) : comp.render(); };
/* ---------- keeping up: while frames stay slow, do less, one step at a time. A step that did not help is taken back ---------- */
const sharp = v => () => { const was = dpr; if (dpr <= v) return false; dpr = v; size(); return () => { dpr = was; size(); return 'sharp'; }; };
const steps = [
  ...LITE ? [] : [['sharp', sharp(1.5)], ['light', () => { const go = R.compileAsync ? R.compileAsync(scene, cam) : Promise.resolve(); go.then(() => { goLite(); size(); }); return true; }], ['shade', () => { every = 2; return true; }]],
  ['sharp', sharp(1.25)], ['sharp', sharp(1)], ['shade', () => { every = 3; return true; }], ['sharp', sharp(.8)],
];
const pace = { n: -60, sum: 0, bad: 0, was: 0, undo: null, log: [] };
function keepUp(d) {
  if (FIXED || d > .12) return;   // longer gaps are a throttled tab, not a slow device
  if (++pace.n <= 0) return; pace.sum += d; if (pace.n < 45) return;
  const a = pace.sum / pace.n; pace.n = pace.sum = 0;
  if (pace.undo) { const back = pace.undo; pace.undo = null; if (a > pace.was * .95) { const kind = back(); for (let i = steps.length - 1; i >= 0; i--) if (steps[i][0] === kind) steps.splice(i, 1); pace.log.push('back'); pace.n = -20; return; } }
  pace.bad = a > .0225 ? pace.bad + 1 : 0; if (pace.bad < 2) return; pace.bad = 0;
  while (steps.length) { const [name, go] = steps.shift(), r = go(); if (!r) continue; pace.log.push(name); pace.was = a; pace.undo = typeof r === 'function' ? r : null; pace.n = -20; break; }
}
const clock = new THREE.Clock(); window.__g = { get now() { return now; }, get O() { return O; }, lay, setOrder, icons, dish, DONE, SAVED, get F() { return F; }, set F(v) { F = { ...NEW(), ...v }; sync(); }, C, W, H, U, use, tick, render, cam, CM, scene, R, shot, get busy() { return busy; }, get started() { return started; }, auto: true, V, get gfx() { return { lite, dpr, every, log: pace.log }; }, keepUp, twirl, cheer, wave, fidgets, fidget, say, pg, photo, tune: { WAVE, CHEER, PAT, CLAP } };
function loop() { requestAnimationFrame(loop); const d = clock.getDelta(); if (!window.__g.auto) return; if (document.hidden) return; tick(clamp(d, .001, .05)); render(); keepUp(d); }
if (touch) { tips(true); $('#tip').setAttribute('aria-pressed', true); } sync(); tick(.016); render(); $('#load').remove(); performance.mark('ready'); document.body.classList.add('ready'); sfx.start(showSound); showSound(); loop();
window.claude?.hot?.snapshot?.(() => ({ F, now, done: [...DONE], started })); window.claude?.hot?.ready?.(d => { if (d?.F && d.started) { setOrder(Q.list[d.now] ? d.now : 'rolls'); for (const i of d.done || []) DONE.add(i); F = { ...NEW(), ...d.F }; started = true; document.body.classList.add('play'); sync(); } });
