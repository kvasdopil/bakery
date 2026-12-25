// The errand: a greengrocer's down the road, a basket to fill, and a cat who must not find out.
import * as THREE from 'three';
import { V, clamp, lerp, damp, sstep, smin, ell, cap, sdfGeo, sweep, box, lathe, ball, cyl, Batch, part, canvasTex } from './geo.js';
import { toon } from './toon.js';
import { egg, berry, candles } from './bakes.js';

const { sin, cos, PI, abs, min, max, hypot } = Math, Q = PI / 2, b1 = (w, h, d, r = .03) => box(w, h, d, r, 1), INK = '#4a2212', CREAM = '#fff3df', GREEN = '#4f8f5e', DARK = '#356b45';
export const K = 1.35;   // on foot the town is a third bigger, so that a door is a door
const LOFT = 1.62;       // the floor the grocer stands on

/* ---------- the shop ---------- */
// fruit and veg out in front, a striped awning, and a loft with a rail to drop things over
export function grocery(o, { roofed, prism }) {
  const b = new Batch(), { w, h, d } = o, f = d / 2, WALL = '#fbe0a8'; b.add(b1(w + .12, .2, d + .12), '#cfa57c', [0, .1, 0]).add(b1(w, h, d, .05), WALL, [0, h / 2, 0]); const hr = roofed(b, w, d, h, '#c9552f'); b.add(prism(d - .02, hr - .10, w - .02), WALL, [0, h - .02, 0], [0, Q, 0]);
  /* shopfront */
  b.add(b1(w + .05, 1.46, .10, .02), GREEN, [0, .80, f]).add(b1(w + .12, .09, .16), DARK, [0, 1.50, f + .02]).add(b1(1.98, .72, .06), CREAM, [-.48, 1.02, f + .05]).add(b1(1.84, .58, .07, .012), '#ffe9b0', [-.48, 1.02, f + .055], [0, 0, 0], 1, { ol: .4 }); for (const x of [-.94, -.02]) b.add(b1(.045, .58, .09, .01), CREAM, [x, 1.02, f + .055], [0, 0, 0], 1, { ol: .3 });
  b.add(b1(.76, 1.36, .06), CREAM, [1.10, .74, f + .05]).add(b1(.60, 1.24, .06), '#c9552f', [1.10, .70, f + .08]).add(b1(.40, .54, .07, .02), '#ffe9b0', [1.10, .98, f + .085], [0, 0, 0], 1, { ol: .4 }).add(ball(.035, 8), '#ffd05a', [.88, .62, f + .13]).add(b1(1.0, .10, .34), '#e6c69c', [1.10, .05, f + .20]);
  /* the loft: a wide opening, shelves at the back, a rail in front */
  b.add(b1(2.50, .92, .05), CREAM, [0, 2.10, f + .005]).add(b1(2.34, .80, .06, .012), '#8a5c46', [0, 2.10, f + .01], [0, 0, 0], 1, { ol: .4 }).add(b1(2.26, .035, .10, .01), '#d9a15e', [0, 2.12, f + .05], [0, 0, 0], 1, { ol: .5 }); const JAR = ['#ffd75e', '#e8765a', '#fff3df', '#9fcabf', '#f59a2e', '#b9d35a', '#c9a0c4', '#fff3df', '#e8452c', '#ffd75e'];
  JAR.forEach((c, i) => i % 3 === 1 ? b.add(ball(.075, 9), c, [-1.0 + i * .222, 2.21, f + .055], [0, 0, 0], [1, 1, .7], { ol: .6 }) : b.add(cyl(.055, .06, .15 + (i % 2) * .05, 10, .015), c, [-1.0 + i * .222, 2.135, f + .055], [0, 0, 0], 1, { ol: .6 })); for (const s of [-1, 1]) b.add(b1(.30, .86, .05), DARK, [s * 1.40, 2.10, f + .02]);
  b.add(b1(w - .24, .09, .54), '#d08a4e', [0, LOFT - .05, f + .25]); for (const x of [-1.42, -.47, .47, 1.42]) b.add(b1(.06, .06, .52, .012), '#a2603a', [x, LOFT - .22, f + .20], [-.62, 0, 0]); for (let i = 0; i <= 10; i++) b.add(b1(.045, .34, .045, .012), CREAM, [-(w - .34) / 2 + i * (w - .34) / 10, LOFT + .16, f + .47], [0, 0, 0], 1, { ol: .7 }); b.add(b1(w - .24, .06, .09), CREAM, [0, LOFT + .34, f + .47]);
  b.add(b1(.10, .10, .80), '#a2603a', [0, h - .10, f + .30]).add(cyl(.09, .09, .05, 12), '#ffd05a', [0, h - .30, f + .62], [0, 0, Q]).add(b1(.02, .16, .02, .004), INK, [0, h - .20, f + .62], [0, 0, 0], 1, { ol: 0 });
  /* awning */
  const n = 12, sw = (w - .06) / n; for (let i = 0; i < n; i++) { const c = i % 2 ? CREAM : GREEN, x = -(w - .06) / 2 + (i + .5) * sw; b.add(b1(sw, .05, .60, .012), c, [x, 1.40, f + .40], [.40, 0, 0], 1, { ol: .7 }).add(ball(sw / 2, 8), c, [x, 1.265, f + .675], [0, 0, 0], [1, .62, .20], { ol: .7 }); }
  /* two rows of crates */
  const ROW = [['#e8452c', '#f59a2e', '#8cbf5f', '#7a4a8c'], ['#ffd75e', '#f4631d', '#e8325a', '#b9d35a']]; ROW.forEach((r, j) => r.forEach((c, i) => {
    const x = -1.34 + i * .485, y = .34 + j * .27, z = f + .60 - j * .27, q = new Batch(); q.add(b1(.45, .15, .29, .02), '#e0ab69', [0, 0, 0]).add(b1(.39, .04, .23, .01), '#8a5c46', [0, .065, 0], [0, 0, 0], 1, { ol: 0 }); for (let k = 0; k < 8; k++) q.add(ball(.060, 8), c, [-.135 + (k % 4) * .09, .085 + (k % 3) * .012, k < 4 ? .055 : -.055], [0, 0, 0], [1, c === '#8cbf5f' ? .8 : 1, 1], { ol: .55 });
    const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(.42, 0, 0)), V(1, 1, 1)); for (const g of q.l) { g.applyMatrix4(M); b.l.push(g); } })); for (const x of [-1.54, .34]) b.add(b1(.05, .62, .05, .012), '#a2603a', [x, .31, f + .28]).add(b1(.05, .34, .05, .012), '#a2603a', [x, .17, f + .62]).add(b1(.05, .05, .60, .012), '#a2603a', [x, .44, f + .46], [.72, 0, 0]);
  for (const [x, z, r] of [[1.62, f + .30, .15], [1.56, f + .56, .115]]) b.add(ball(r, 12), '#f08a2e', [x, r * .8, z], [0, 0, 0], [1.12, .82, 1.12]).add(cyl(.018, .024, .07, 6), DARK, [x, r * 1.5, z]); return b;
}
// name on the rail, and one very large strawberry
export function shopSign(o) {
  const G = new THREE.Group(), f = o.d / 2, tx = canvasTex(1024, 150, (x, w, h) => { x.fillStyle = DARK; x.fillRect(0, 0, w, h); x.strokeStyle = '#e9c987'; x.lineWidth = 7; x.beginPath(); x.roundRect(12, 12, w - 24, h - 24, 26); x.stroke(); x.fillStyle = '#fff3df'; x.font = '600 84px Gluten, "Comic Sans MS", cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Pickle & Plum', w / 2, h / 2 + 9); for (const s of [-1, 1]) { x.fillStyle = '#e8452c'; x.beginPath(); x.arc(w / 2 + s * 400, h / 2 + 6, 24, 0, 7); x.fill(); x.strokeStyle = '#8cbf5f'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.moveTo(w / 2 + s * 400, h / 2 - 20); x.quadraticCurveTo(w / 2 + s * 410, h / 2 - 34, w / 2 + s * 424, h / 2 - 34); x.stroke(); } });
  const back = part(b1(2.10, .33, .04, .03), { color: DARK }), face = new THREE.Mesh(new THREE.PlaneGeometry(2.04, .30), toon({ map: tx })); back.position.set(0, LOFT + .13, f + .52); face.position.set(0, LOFT + .13, f + .5415); G.add(back, face);
  const arm = part(b1(.50, .05, .05, .012), { color: '#a2603a' }), s = berry(); arm.position.set(o.w / 2 + .22, 2.42, f - .12); s.scale.setScalar(9.5); s.position.set(o.w / 2 + .34, 1.90, f - .12); G.add(arm, s); G.berry = s; return G;
}

/* ---------- the basket: a handle that folds down while it is being filled ---------- */
export function basket() {
  const G = new THREE.Group(), b = new Batch(), tx = canvasTex(512, 256, (x, w, h) => { x.fillStyle = '#d99a55'; x.fillRect(0, 0, w, h); const n = 16, m = 5, a = w / n, c = h / m; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const o = (i + j) % 2; x.fillStyle = o ? '#e9b26c' : '#c9843f'; x.beginPath(); x.roundRect(i * a + 2, j * c + 3, a - 4, c - 6, 9); x.fill(); x.strokeStyle = 'rgba(120,66,28,.55)'; x.lineWidth = 3; x.stroke(); if (o) { x.fillStyle = 'rgba(255,232,186,.5)'; x.fillRect(i * a + 9, j * c + 9, a - 18, 5); } } });
  const wall = [[.128, .006], [.150, .03], [.182, .13], [.186, .150]], bowl = part(lathe([[0, .004], ...wall, [.168, .150], [.140, .035], [0, .03]], 32), { color: '#c9843f' }); bowl.scale.z = .80; G.add(bowl); const skin = new THREE.Mesh(new THREE.LatheGeometry(wall.map(([r, y]) => new THREE.Vector2(r + .0015, y)), 40), toon({ map: tx })); skin.scale.z = .80; G.add(skin);
  b.add(new THREE.TorusGeometry(.178, .015, 8, 34).rotateX(Q), '#b8743a', [0, .152, 0], [0, 0, 0], [1, 1, .80]).add(new THREE.TorusGeometry(.137, .012, 6, 30).rotateX(Q), '#b8743a', [0, .014, 0], [0, 0, 0], [1, 1, .80]); G.add(b.build());
  // a gingham cloth, spilling over the rim
  const gh = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#fff6e6'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(226,64,42,.55)'; for (let i = 0; i < 16; i += 2) x.fillRect(i * 16, 0, 16, h); for (let j = 0; j < 4; j += 2) x.fillRect(0, j * 16, w, 16); }), P = [], I = [], T = [], N = 48, M = 7; gh.wrapS = THREE.RepeatWrapping; gh.repeat.set(3, 1); for (let i = 0; i <= N; i++) { const a = i / N * PI * 2, fold = sin(a * 9) * .010, len = .062 + .020 * sin(a * 4 + .6); for (let j = 0; j <= M; j++) { const t = j / M, r = t < .4 ? lerp(.150, .188, t / .4) : lerp(.190, .200, (t - .4) / .6) + fold * (t - .4), y = t < .4 ? lerp(.130, .172, sin(t / .4 * Q)) : .172 - len * ((t - .4) / .6); P.push(cos(a) * r, y, sin(a) * r * .80); T.push(i / N * 4, 1 - t); if (i < N && j < M) { const q = i * (M + 1) + j; I.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); const m = toon({ map: gh }); m.side = THREE.DoubleSide; const cloth = new THREE.Mesh(g, m); cloth.castShadow = true; G.add(cloth);
  const H = G.handle = new THREE.Group(); H.add(part(sweep(30, 8, t => V(-cos(t * PI) * .184, sin(t * PI) * .205, 0), () => [.0125, .0125]), { color: '#b8743a' })); H.position.y = .145; G.add(H); G.top = .350; return G;
}
const fish = () => { const c = (x, y) => y < -.012 ? '#eef3ea' : abs(((x + .4) * 14) % 1 - .5) < .14 && y > .012 && x < .06 ? '#5f97ad' : '#7fb8cc', G = new THREE.Group(); G.add(part(sdfGeo((x, y, z) => { let d = ell(x, y, z, .01, 0, 0, .115, .050, .030); for (const s of [-1, 1]) d = smin(d, cap(x, y, z, [-.10, 0, 0], [-.155, s * .042, 0], .012, .016), .022); return smin(d, cap(x, y, z, [.0, .045, 0], [-.045, .066, 0], .010, .006), .02); }, [-.19, -.08, -.05], [.14, .09, .05], .008, { col: c }), { vc: 1, color: '#fff', gloss: .8 })); for (const s of [-1, 1]) { const e = new THREE.Mesh(ball(.012, 10), toon({ color: '#fffaf0' })), p = new THREE.Mesh(ball(.007, 8), toon({ color: '#2f1b10' })); e.position.set(.080, .012, s * .021); p.position.set(.083, .012, s * .030); G.add(e, p); } return G; };

/* ---------- the errand ---------- */
export function errand(k, t) {
  const { C, W, sfx, puff, emote, tween, wait, say, scene, G: PG, rs, back } = k, { GROCER: S0, street, at, peg } = t, cat = W.cat, cam = { x: 0, y: 1.8, z: 0, d: 7, p: .1, w: 0 }, api = { cam };
  const er = S0.ry, ex = V(cos(er), 0, -sin(er)), ez = V(sin(er), 0, cos(er)), B0 = V(), wp = (x, y, z) => V().copy(B0).addScaledVector(ex, x).addScaledVector(ez, z).setY(y), OUT = -.72, WALK = -1.24; // where she stands and where she walks, from the middle of the road
  const lane = x => lerp(OUT, WALK, sstep(-5.7, -4.5, x));   // round the crates, then up on the pavement
  const seller = peg({ c: GREEN, skin: '#e0a878', hair: '#efe6da', style: 'hat' }), ap = part(sdfGeo((x, y, z) => { const r = hypot(x, z); return max(abs(r - (.222 - (y - .06) * .16)) - .012, abs(y - .27) - .19, -z + .06); }, [-.26, .05, 0], [.26, .48, .26], .016), { color: CREAM, outline: false }), mo = part(sweep(12, 6, u => V((u - .5) * .15, .705 - .030 * abs(u - .5) * 2 + .012 * sin(u * PI), .172 - .05 * (u - .5) ** 2 * 4), u => { const q = .004 + .018 * sin(u * PI) ** .6; return [q, q * .8]; }), { color: '#efe6da' }); seller.add(ap, mo); seller.scale.setScalar(1.12); t.shop.add(seller);
  const bas = basket(); bas.visible = false; scene.add(bas); const floor = S0.d / 2 + .20;
  const mk = { egg: () => { const g = egg(); g.scale.setScalar(2.0); return g; }, berry: () => { const g = berry(); g.scale.setScalar(2.3); return g; }, candle: () => { const g = candles(); g.scale.setScalar(1.7); return g; }, fish: () => { const g = fish(); g.scale.setScalar(1.45); return g; } }, pool = { egg: [], berry: [], candle: [], fish: [] };
  const SLOT = { egg: [[-.075, .085, .045, .3], [-.01, .085, .062, -.4], [.070, .085, .045, .2]], berry: [[-.105, .100, -.015, .5], [.110, .100, -.010, -.5], [-.055, .110, -.075, .2], [.055, .110, -.075, -.2], [.030, .150, .010, .3]], candle: [[-.020, .085, -.030, 0]] }, REST = { egg: 1.45, berry: 1.7, candle: 1.35 };
  let mode = '', T = 0, bx = 0, px = 0, pv = 0, dip = 0, dv = 0, hang = 1, cx = 0, cv = 0, cs = 'trot', ct = 0, cp = 0, nat = 0, nq = 0, gag = 0, sway = 0, swv = 0, warm = 1, marks = [], xs = 0, xe = 0, two = 0, sell = { x: 0, to: 0, up: 0, u: 0 }, step = null, air = [], got = { egg: 0, berry: 0, candle: 0 }, n = 0; const foot = { L: .1, R: -.1 }, look = V();
  const take = id => { const p = pool[id]; let o = p.find(q => !q.used); if (!o) { o = { id, g: mk[id](), used: 0 }; o.s = o.g.scale.x; p.push(o); } o.used = 1; o.g.visible = true; o.g.scale.setScalar(o.s); scene.add(o.g); return o; }, free = o => { o.used = 0; o.g.visible = false; };

  /* holding it: two hands under the rim, or hung from the right hand; the hand and the basket are worked out together */
  const both = () => { for (const [h, s] of [['L', 1], ['R', -1]]) C.aim(h, () => { bas.position.copy(wp(bx, .915 + dip, .40)); bas.rotation.set(-.06 + dip * .8, er, -(bx - px) * .25, 'YXZ'); bas.updateMatrixWorld(true); return bas.localToWorld(V(s * .186, .085, .01)); }, 'in', .42); };
  const hq = new THREE.Quaternion(), hu = V(), pt = V(), one = () => { C.aim('R', () => {
    const u = sstep(0, 1, nq), g = u * Q; pt.copy(rs(lerp(-.315, .0, u) - .05 * sin(u * PI), lerp(.800, .905, u), lerp(.075, -.245, u) + (1 - u) * .05 * sin(C.phase * PI * 2) * C.walk)); hq.setFromEuler(new THREE.Euler(0, C.yaw + Q * (1 - u), sway, 'YXZ')); bas.quaternion.copy(hq); bas.position.copy(pt).sub(hu.set(0, bas.top - .012, 0).applyQuaternion(hq)); return pt; }, () => { const a = sstep(0, 1, nq) * Q * .9; return [[0, -1, .06], [-cos(a), 0, -sin(a)]]; }, .92, { r: .014, fix: 1, pole: [.7, -.35, -.75] }); };
  const pathTo = x1 => { const P = [], x0 = C.pos.x / K; for (const x of [-7.4, -6.5, -5.8, -5.1, -4.4, -3.2, -2.0]) if (x > x0 + .2 && x < x1 - .2) P.push(x); return [...P, x1].map(x => { const p = at(...street(x, lane(x))); return [p.x, p.z]; }); };

  /* Loaf on the pavement: bounds after her, stops, stares */
  const loaf = dt => {
    const c = cat, gap = C.pos.x - cx, go = cs === 'trot' && mode === 'sneak', want = go ? clamp((gap - 1.28) * 2.8, 0, 2.3) : 0; cv = damp(cv, want, 8, dt); cx += cv * dt; if (cv > .06 || (cp % 1 > .04)) cp += dt * max(cv, .9) / .36; const mv = clamp(cv / .5), u = cp % 1, h = sin(u * PI) * mv, p = at(...street(cx / K, lane(cx / K) + .04)), up = cs === 'perk' || cs === 'stare' ? 1 : 0; c.position.set(cx, .075 * h, p.z); c.rotation.set(0, -.07 + (up ? .10 : 0), .15 * cos(u * PI) * mv); c.scale.setScalar(1);
    api.up = damp(api.up || 0, up, 12, dt); W.catState = 'hop'; const b = sin(T * 2.2) * (1 - mv), a = api.up; c.body.scale.set(1 + .07 * h - .05 * a - b * .006, 1 - .02 * h + .13 * a + b * .02, 1); c.head.position.set(.165 + .012 * a, .155 + .040 * a + .008 * h, .02); c.head.rotation.set(0, lerp(.12 * sin(T * .7), -.10, a), .05 + .10 * a - .02 * h, 'XYZ'); c.eye.scale.setScalar(1 + .42 * a * (cs === 'stare' ? 1 : .4)); const sh = cs === 'calm'; c.eye.visible = !sh; c.shut.visible = sh; c.tail.rotation.y = sin(T * (a > .5 ? 5 : 1.2)) * (a > .5 ? .5 : .2);
  };
  const tidyCat = () => { cat.eye.scale.setScalar(1); cat.body.scale.set(1, 1, 1); cat.head.position.set(.165, .155, .02); cat.head.rotation.set(0, 0, 0); cat.rotation.set(0, 0, 0); };
  // nothing to see here
  const innocent = () => { if (nat) return; nat = 1; C.stop(); C.tyaw = -.34; const i = gag++ % 3; C.tg.crouch = 0; C.tg.lean = 0; if (i === 1) { const t0 = T; C.aim('L', () => { const s = sin((T - t0) * 7.5); return rs(.40 + .05 * s, 1.44, .10); }, () => { const s = sin((T - t0) * 7.5 - .7); return [[.12 + .24 * s, .98, .10], [-.10, -.12, 1]]; }, 0, { fl: [.04, .08], sp: 1.1, wide: .75, pole: [.8, -.9, -.15] }); C.mood = 'joy'; C.look = cat.position.clone().add(V(.2, .9, 1.7)); } else { C.hip('L'); C.mood = 'oh'; C.look = C.pos.clone().add(V(-1.6, i ? 3.0 : 2.5, 2.2)); sfx.whistle?.(); emote('note', k.hs(-.05, .05, .25), { s: .13, d: 1.3 }); wait(.32).then(() => { if (nat) emote('note2', k.hs(-.12, .08, .25), { s: .11, d: 1.3 }); }); } };
  const guilty = () => { if (!nat) return; nat = 0; C.free('L'); C.look = null; C.mood = 'focus'; };

  api.enter = () => {
    const [x, z] = street(S0.x, OUT), p = at(x, 0, z); B0.copy(p).setY(0); for (const id in pool) pool[id].forEach(free); air = []; got = { egg: 0, berry: 0, candle: 0 }; n = 0; T = 0; bx = px = pv = dip = dv = 0; foot.L = .1; foot.R = -.1; step = null; hang = 1; nq = nat = gag = 0; two = 0; Object.assign(sell, { x: .3, to: .3, up: 0, u: 0 }); for (const q of [...bas.children]) if (q.it) { bas.remove(q); q.it = 0; }
    mode = 'come'; bas.visible = true; bas.handle.rotation.x = 0; bas.scale.setScalar(1); const a = wp(2.35, 0, -.06); C.place(a.x, a.z, er - Q); C.free(); C.rest(); C.look = null; C.mood = 'smile'; one(); cx = a.x + 9; cv = 0; cs = 'away'; cat.visible = false; frame();
  };
  const frame = () => { const slim = k.vw < k.vh; if (mode === 'sneak' || mode === 'home') { const m = (C.pos.x + cx) / 2; Object.assign(cam, slim ? { x: lerp(m, C.pos.x, .35), y: 1.12, d: 12.4 } : { x: lerp(m, C.pos.x, .7) + .34, y: 1.02, d: mode === 'home' ? 5.6 : 6.7 }); cam.p = .10; cam.w = mode === 'home' ? .16 : .27; cam.z = C.pos.z; } else { const p = wp(mode === 'catch' ? 0 : .35, 1.80, 0); Object.assign(cam, { x: p.x, y: mode === 'catch' ? 1.99 : 1.74, z: p.z, d: mode === 'catch' ? 9.4 : 7.8, p: .045, w: er }); } api.d = cam.d; cam.d *= clamp(k.vw / k.vh / 1.1, .62, 1); };   // the camera stands further back on a narrow screen: here the distance is already the right one

  api.arrive = async () => {
    const l = say('One list. Eggs, strawberries, candles.', { mood: 'smile' }), p = wp(0, 0, 0); await C.go([[p.x, p.z]]); C.tyaw = er; await wait(.35); C.look = wp(.2, 3.0, -.9); C.mood = 'joy'; sell.hi = 1; sfx.bell(); await l; emote('note', at(S0.x + .2, LOFT + 1.25, S0.z + 1.1), { s: .22 }); await wait(.35);
    C.free('R'); two = 1; both(); mode = 'catch'; await tween(.4, x => { hang = 1 - x; bas.handle.rotation.x = -1.42 * x; }); sell.hi = 0; C.look = look;
  };

  /* catching: she steps along under the loft, the basket goes where the pointer goes */
  const G0 = 5.4, LIST = ['egg', 'berry', 'berry', 'fish', 'egg', 'berry', 'candle', 'fish', 'berry', 'egg', 'berry'];
  api.shop = () => {
    let queue = [...LIST], gapT = .3, lx = 0, miss = 0, fi = 0, target = 0, put = 0, sad = 0; const RX = () => min(.86, .2493 * 9.4 * k.vw / k.vh * .80), good = 9, seed = [.7, -.5, .2, .9, -.8, -.1, .55, -.65, .35, -.95, .1, .8, -.35], wantd = () => air.filter(a => a.id !== 'fish' && a.s === 'fall' && a.t < a.T).sort((a, b) => a.T - a.t - b.T + b.t)[0];
    const throwIt = id => { const r = RX(); lx = clamp(seed[n++ % seed.length] * r + (Math.random() - .5) * .16, -r, r); sell.to = clamp(lx / K * .85, -1.05, 1.05); sell.u = .001; wait(.34).then(() => { const o = take(id), p0 = at(0, 0, 0); p0.copy(wp(sell.x * K, (LOFT + 1.12) * K, -(1.15 - floor + S0.d / 2 - .14) * K)); const T1 = 1.32, p1 = wp(lx, 1.09, .40); air.push({ ...o, o, s: 'fall', t: 0, T: T1, p0, v: V((p1.x - p0.x) / T1, (p1.y - p0.y) / T1 + G0 * T1 / 2, (p1.z - p0.z) / T1), lx, r: (Math.random() - .5) * 5 }); sfx.swish(1); }); };
    const land = a => { const p = a.g.position; a.s = 'down'; if (a.id === 'egg') { sfx.crack(); sfx.splat(); puff(p.clone().setY(.04), 5, { r: .05, c: '#fff0da', v: .8, up: .5, t: .5 }); puff(p.clone().setY(.04), 6, { r: .06, c: '#ffc13d', v: .5, up: .25, t: .8 }); a.o.used = 0; a.g.visible = false; a.dead = 1; } else { sfx.knock?.(); puff(p.clone().setY(.03), 4, { r: .04, v: .5, up: .2, t: .4 }); a.v.set(a.v.x * .4 + (a.lx > bx ? .4 : -.4), 1.5, .35); a.b = (a.b || 0) + 1; } };
    return { id: 'shop', icon: 'side', text: 'Move the basket. Catch everything but the fish.', hud: () => ({ v: put / good, label: 'basket' }), score: () => 1 - miss * .15 - fi * .17, step(p, dt) {
      if (p.used) { const w = PG.facing(wp(0, 1.0, .40)); if (w) target = clamp(w.sub(B0).dot(ex), -RX() - .08, RX() + .08); } bx = lerp(bx, target, 1 - Math.exp(-15 * dt)); bx = clamp(bx, px - .40, px + .40); sad = max(0, sad - dt);
      if (put < good && (gapT -= dt) < 0 && queue.length) { throwIt(queue.shift()); gapT = lerp(1.30, .98, put / good); }
      for (const a of air) {
        a.t += dt; const u = a.t; if (a.s === 'fall') {
          a.g.position.set(a.p0.x + a.v.x * u, a.p0.y + a.v.y * u - G0 * u * u / 2, a.p0.z + a.v.z * u); a.g.rotation.set(a.id === 'fish' ? .3 * sin(u * 9) : a.r * u * .5, a.id === 'fish' ? er : a.r * u, a.id === 'fish' ? .5 * sin(u * 14) : a.r * .4 * u);
          if (!a.past && u >= a.T) { a.past = 1; if (abs(a.lx - bx) < .235) {
            if (a.id === 'fish') { fi++; sfx.no(); sfx.splash?.(); dv -= .9; a.s = 'down'; a.v = V((a.lx > 0 ? -1 : 1) * .9, 2.5, .5); a.b = 0; sad = .9; C.mood = 'oops'; if (fi < 3) say(['A fish? In a cake?', 'Still no fish.'][fi - 1], { mood: 'oops', t: .3 }); }
            else { const i = got[a.id]++, [x, y, z, r] = SLOT[a.id][i], q0 = bas.worldToLocal(a.g.position.clone()), s0 = a.o.s, s1 = REST[a.id], r0 = a.g.rotation.clone(); a.s = 'in'; a.dead = 1; bas.add(a.g); a.g.it = 1; put++; dv -= .75; sfx.pop(put); puff(wp(a.lx, 1.12, .42), 3, { r: .03, v: .5, up: .4, t: .4, c: '#fff3df' }); if (put % 3 === 0) emote('star', wp(a.lx, 1.35, .45), { s: .16, d: .9 }); if (sad <= 0) C.mood = 'joy'; tween(.18, v => { a.g.position.set(lerp(q0.x, x, v), lerp(q0.y, y, v), lerp(q0.z, z, v)); a.g.scale.setScalar(lerp(s0, s1, v)); a.g.rotation.set(lerp(r0.x % 1, 0, v), lerp(r0.y % 1, r * 3, v), lerp(r0.z % 1, r * .6, v)); }); }
          } else if (a.id !== 'fish') { miss++; queue.push(a.id); sad = .7; C.mood = 'oops'; } }
          if (a.s === 'fall' && a.g.position.y < .05) land(a);
        } else if (a.s === 'down') { const q = a.g.position; a.v.y -= 9 * dt; q.addScaledVector(a.v, dt); a.g.rotation.z += dt * a.v.x * 4; if (q.y < .04) { q.y = .04; if (a.b < 2) { a.v.y = 1.3; a.v.x *= .6; a.b++; sfx.tick(); } else { a.v.set(0, 0, 0); a.w = (a.w || 0) + dt; a.g.scale.setScalar(a.o.s * max(.01, 1 - max(0, a.w - .5) * 4)); if (a.w > .75) { free(a.o); a.dead = 1; } } } }
      }
      air = air.filter(a => !a.dead); if (sad <= 0 && C.mood === 'oops') C.mood = 'joy'; const w = air.filter(a => a.s === 'fall' && !a.past).sort((a, b) => (a.T - a.t) - (b.T - b.t))[0]; look.copy(w ? w.g.position : wp(sell.x * K, 3.1, -.9)); if (w) PG.mark(wp(w.lx, 1.05, .42), .62 + clamp(w.T - w.t, 0, 1.4) * .9); else PG.mark(null);
      return put >= good && !air.some(a => a.s === 'fall');
    }, bot: () => { const w = wantd(), f = air.find(a => a.id === 'fish' && a.s === 'fall' && !a.past); let x = w ? w.lx : target; if (f && abs(f.lx - x) < .32 && (!w || f.T - f.t < w.T - w.t)) x = f.lx + (f.lx > 0 ? -.42 : .42); return [...PG.scr(wp(x, 1.0, .40)), 0]; } };
  };
  api.thanks = async () => { C.look = wp(sell.x * K, 3.1, -.9); C.mood = 'joy'; sell.hi = 1; sfx.tada(); for (let i = 0; i < 4; i++) emote(i % 2 ? 'heart' : 'star', wp((i - 1.5) * .3, 1.35 + (i % 2) * .15, .42), { s: .18, d: 1.2 }); await say('That is everything. And no fish.', { mood: 'joy' });
    // Loaf, who has just happened to be passing
    mode = 'turn'; const a = pt.copy(wp(-1.75, 0, 0)); cx = a.x; cs = 'stare'; cp = 0; cat.visible = true; api.up = 1; C.look = null; const p0 = wp(bx, .915, .40), y0 = bas.rotation.y; two = 0; C.free('L'); await tween(.35, x => { bas.handle.rotation.x = -1.42 * (1 - x); bas.position.lerpVectors(p0, p0.clone().add(V(0, -.05, 0)), x); }); one(); sell.hi = 0; mode = 'sneak'; xs = C.pos.x; xe = at(...street(-.86, 0)).x; sfx.meow(); emote('huh', cat.position.clone().add(V(.15, .55, .1)), { s: .26, d: 1.4 }); C.look = cat.position.clone().add(V(0, .2, 0)); C.mood = 'oops'; await wait(.55); innocent(); await say('Loaf! Hello. I am buying... onions.', { mood: 'oops' }); cs = 'calm'; ct = .3; };

  /* sneaking home: hold to walk, let go whenever he looks */
  const GAGS = ['This? This is a hat.', 'Just stretching my legs, Loaf.', 'Onions. Very boring onions.', 'What cake? Who said cake?'];
  api.sneak = () => {
    marks = [.13, .35, .57, .79].map(m => m + (Math.random() - .5) * .07); warm = 1; let bust = 0, going = 0, still = 0; ct = .2; C.mood = 'focus';
    return { id: 'sneak', icon: 'hold', text: 'Hold to sneak home. Let go when Loaf looks!', hud: () => ({ v: warm, label: 'still a secret' }), score: () => warm, step(p, dt) {
      const u = (C.pos.x - xs) / (xe - xs), eyes = cs === 'perk' || cs === 'stare'; ct -= dt;
      if (cs === 'trot' && marks.length && u > marks[0] && C.pos.x - cx < 1.7) { marks.shift(); cs = 'perk'; ct = .62; sfx.squeak?.(); emote('huh', cat.position.clone().add(V(.15, .52, .1)), { s: .24, d: 1.1 }); } else if (cs === 'perk' && ct < 0) { cs = 'stare'; ct = 1.15 + Math.random() * .8; } else if (cs === 'stare' && ct < 0) { cs = 'calm'; ct = .38; } else if (cs === 'calm' && ct < 0) cs = 'trot';
      const walk = p.down && u < .985; if (walk && !going) { going = 1; guilty(); C.go(pathTo(-.86)); } else if (!walk && going) { going = 0; C.stop(); } still = going ? 0 : still + dt; if (!going && eyes && still > .06) innocent(); if (going) { C.tg.crouch = .055; C.tg.lean = .10; } else if (!nat) C.rest();
      if (cs === 'stare' && going && C.speed > .25) { bust++; warm = max(.06, warm - .30); going = 0; C.stop(); PG.lock((async () => { sfx.no(); emote('bang', k.headP().add(V(0, .42, .1)), { s: .24, d: 1 }); C.mood = 'oops'; await tween(.26, x => { C.hop = .09 * 4 * x * (1 - x); }, x => x); C.hop = 0; innocent(); C.mood = 'oops'; await say(GAGS[(bust - 1) % 4], { mood: 'oops', t: .3 }); cs = 'calm'; ct = .35; p.down = 0; })()); }
      return u >= .985 && cs !== 'stare';
    }, bot: () => [...PG.scr(C.pos.clone().setY(1)), cs === 'trot' || cs === 'calm'], demo: v => [...PG.scr(C.pos.clone().setY(1)), v % 2.6 < 1.5] };
  };
  api.home = async () => { C.stop(); C.rest(); guilty(); mode = 'home'; cs = warm > .6 ? 'calm' : 'stare'; ct = 9; C.tyaw = -.25; C.look = cat.position.clone().add(V(0, .3, .3)); C.mood = 'joy'; await wait(.5); C.look = null; if (warm > .6) { emote('heart', cat.position.clone().add(V(.1, .5, .1)), { s: .22, d: 1.5 }); await say('Not a whisker of suspicion.', { mood: 'joy' }); } else { sfx.meow(); await say('He knows. He absolutely knows.', { mood: 'soft' }); } };
  api.leave = () => { mode = ''; bas.visible = false; C.free(); C.rest(); C.look = null; C.hop = 0; C.act = null; tidyCat(); };

  api.step = dt => {
    T += dt; const s = sell; t.shop.berry && 0; { const dx = s.to - s.x; s.x += clamp(dx, -3.2 * dt, 3.2 * dt); if (s.u) { s.u += dt; if (s.u > .75) s.u = 0; } const up = s.hi ? 1 : s.u ? sstep(0, .22, s.u) * (1 - sstep(.42, .75, s.u)) : 0; s.up = damp(s.up, up, 18, dt); seller.position.set(s.x, LOFT + .035 * abs(sin(T * 4)) * min(1, abs(dx) * 5) + .012 * sin(T * 2), floor); seller.rotation.y = clamp(dx * 1.5, -.5, .5); seller.r.rotation.z = lerp(-.35, -2.75 + (s.hi ? .35 * sin(T * 9) : 0), s.up); seller.l.rotation.z = lerp(.35, 2.75, s.hi ? 0 : s.up); }
    swv += (-sway * 46 - swv * 3.4 + (C.speed || 0) * .9 * sin(C.phase * PI * 2)) * dt; sway = clamp(sway + swv * dt, -.3, .3); nq = clamp(nq + (nat ? 1 : -1) * dt / .34);
    if (mode === 'catch' || mode === 'turn') {
      /* small side steps: one foot at a time goes to where it should be standing */
      const w0 = clamp(bx * .92, bx - .16, bx + .16), v = clamp((w0 - px) * 7, -1.9, 1.9); pv = damp(pv, v, 11, dt); px += pv * dt; const sp = clamp(abs(pv) / 1.2), want = { L: px + .105 + pv * .075, R: px - .105 + pv * .075 }; if (step) { const q = step; q.t += dt / q.T; const e = sstep(0, 1, q.t); foot[q.n] = lerp(q.a, want[q.n], e); if (q.t >= 1) { step = null; if (sp > .3) sfx.step(); } } else { const eL = abs(want.L - foot.L), eR = abs(want.R - foot.R), m = eL > eR ? 'L' : 'R'; if (max(eL, eR) > .05) step = { n: m, a: foot[m], t: 0, T: lerp(.24, .15, sp) }; }
      dv += (-dip * 190 - dv * 15) * dt; dip = clamp(dip + dv * dt, -.12, .05); const p = wp(px, 0, 0); C.pos.set(p.x, 0, p.z); C.yaw = C.tyaw = damp(C.yaw, er, 9, dt); C.act = () => { const l = step ? .055 * sin(clamp(step.t) * PI) : 0; return { fxL: foot.L - px - .098, fxR: foot.R - px + .098, fyL: step?.n === 'L' ? l : 0, fyR: step?.n === 'R' ? l : 0, ftL: step?.n === 'L' ? l * 1.6 : 0, ftR: step?.n === 'R' ? l * 1.6 : 0, hy: -.018 + dip * .25 - .010 * sp, sz: -clamp((bx - px) * .5, -.16, .16), hz: -clamp(pv * .03, -.05, .05) }; };
    } else if (C.act) C.act = null;
    if (cat.visible) loaf(dt); frame();
  };
  return api;
}
