// Clove the baker: model, rig, face, and procedural animation.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, clamp, lerp, sstep, damp, rng, smin, smax, sph, ell, cap, rbox, sdfGeo, skinBy, sweep, Shell, ball, part, canvasTex } from './geo.js';
import { toon, ink, U } from './toon.js';
import { Strands, Puff, Cloth, Anchor, Ride } from './sim.js';

const { sin, cos, PI, abs, min, max, sqrt } = Math;
export const C = { skin: '#fba76c', skinS: '#dd7441', hair: '#5a2b16', hairS: '#3a190c', hairH: '#a4552a', tee: '#fcedd8', teeS: '#dfc3a4', green: '#417048', greenS: '#2c5135', orange: '#f4631d', orangeS: '#c94406', pants: '#e2a03f', pantsS: '#bd7424', cream: '#fcedd8', dark: '#3b2116' };

/* ---------- bodies as distance functions (metres, feet at y=0, facing +z) ---------- */
const SH = .137, SY = 1.16, AA = .84;                          // shoulder x, y and bind angle of the arms
const LG = .075;                                                // leg extension below the bind-pose floor
const armDir = s => [s * sin(AA), -cos(AA), 0];
const torso = (x, y, z) => {
  let d = ell(x, y, z, 0, 1.075, -.002, .150, .135, .110);
  d = smin(d, ell(x, y, z, 0, .93, .002, .117, .15, .093), .07);
  d = smin(d, ell(x, y, z, 0, .815, -.008, .157, .095, .124), .07);
  d = smin(d, cap(x, y, z, [-.10, 1.158, -.008], [.10, 1.158, -.008], .052), .05);
  return smin(d, ell(x, y, z, 0, 1.055, .045, .112, .062, .078), .05);
};
const tee = (x, y, z) => {
  let d = torso(x, y, z);
  for (const s of [-1, 1]) {
    const D = armDir(s), t = (x - s * SH) * D[0] + (y - SY) * D[1];
    let q = cap(x, y, z, [s * (SH - .02), SY - .004, -.004], [s * SH + D[0] * .2, SY + D[1] * .2, 0], .064, .083); q = smax(q, t - .142, .014); d = smin(d, q, .045);
  }
  d = smax(d, -ell(x, y, z, 0, 1.245, .05, .092, .092, .105), .012);
  return smax(d, .775 - y, .012);
};
const chestSkin = (x, y, z) => smin(cap(x, y, z, [0, 1.12, -.012], [0, 1.33, .0], .057, .05), ell(x, y, z, 0, 1.122, .010, .086, .088, .088), .04);
// cropped wide-leg trousers: two separate legs with soft folds that deepen towards the hem and a crease or two at the knee
const legF = (x, y, z, s) => {
  const xc = s * lerp(.076, .094, clamp((.76 - y) / .62)), th = Math.atan2(z, (x - xc) * s), k = sstep(.62, .20, y); let q = cap(x, y, z, [s * .076, .76, -.004], [s * .086, .42, .004], .090, .073); q = smin(q, cap(x, y, z, [s * .086, .42, .004], [s * .095, .10, .0], .073, .087), .05);
  q += .0052 * k * sin(th * 5 + .9 + (y - .3) * 2.2) + .0040 * Math.exp(-(((y - .40) / .055) ** 2)) * sin(y * 78 + th * 1.6) * (.4 + .6 * cos(th + PI * .5) ** 2); return smax(q, .0055 - s * x, .016);
};
const trousers = (x, y, z) => smax(smin(ell(x, y, z, 0, .800, -.008, .148, .104, .118), min(legF(x, y, z, 1), legF(x, y, z, -1)), .045), .135 - y, .010);
const legR = (s, th, y) => { const xc = s * lerp(.076, .094, clamp((.76 - y) / .62)); let r = .2; for (let i = 0; i < 60; i++) { const d = legF(xc + sin(th) * r, y, cos(th) * r, s); if (d < .0006) break; r -= d * .8; } return V(xc + sin(th) * r, y, cos(th) * r); };
// Seen from the side: a round forehead, a dip at the eyes, a small turned-up nose, soft lips, a rounded chin set just behind them, and a jaw that climbs to the ear.
const skull = (x, y, z) => {
  let d = ell(x, y, z, 0, .03, -.012, .177, .188, .180);
  d = smin(d, ell(x, y, z, 0, -.070, .020, .147, .118, .130), .08);
  d = smin(d, ell(x, y, z, 0, -.153, .104, .046, .039, .047), .050);        // chin
  const ax = abs(x); d = smin(d, smin(sph(ax, y, z, .085, -.064, .082, .068), sph(ax, y, z, .068, -.112, .064, .057), .05), .05);  // cheeks
  return smax(d, -(y + .197 - min((.100 - z) * .56, .088)) * .87, .045);     // under the jaw
};
const headF = (x, y, z) => {
  const ax = abs(x); let d = skull(x, y, z);
  d = smax(d, -ell(x, y, z, 0, -.002, .224, .090, .032, .062), .030);       // the dip between brow and nose
  d = smin(d, smin(ell(x, y, z, 0, -.0875, .150, .035, .0125, .0190), ell(x, y, z, 0, -.1165, .1455, .029, .0125, .0190), .010), .022);   // lips
  const n = smin(smin(ell(x, y, z, 0, -.0420, .1820, .0200, .0185, .0205), sph(ax, y, z, .0128, -.0490, .1720, .0112), .014), cap(x, y, z, [0, .012, .1505], [0, -.030, .1790], .0090, .0125), .026);
  return smin(d, n, .020);
};
// ears are their own shape, so they get an outline: a rim, a hollow and a lobe
const earF = (x, y, z) => { let d = smin(ell(x, y, z, .186, -.030, -.008, .0185, .047, .035), sph(x, y, z, .183, -.074, .004, .0150), .020); d = smax(d, -ell(x, y, z, .212, -.028, .001, .0200, .031, .0215), .008); return smin(d, cap(x, y, z, [.188, -.010, -.012], [.189, -.046, -.004], .0052), .008); };
const capF = (x, y, z) => ell(x, y, z, 0, .036, -.022, .199, .209, .199);

const project = (f, p, off) => { const e = .002; for (let i = 0; i < 8; i++) { const n = grad(f, p); p.addScaledVector(n, -(f(p.x, p.y, p.z) - off) * .9); } return p; };
const grad = (f, p) => { const e = .002; return V(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize(); };
const ringR = (th, y) => { let r = .4; for (let i = 0; i < 60; i++) { const d = torso(sin(th) * r, y, cos(th) * r); if (d < .0008) break; r -= d * .8; } return r; };

/* ---------- face, painted like the original flat drawing ---------- */
const FS = .42;
/* Mouth shapes. w: how wide, c: corners up (or down), o: how far open, r: round instead of a D, s: one corner higher than the other, x: off to one side,
   t: top teeth, b: bottom teeth, g: tongue inside, l: tip of the tongue out, k: puckered lips, v: wobbly, d: dimples */
const MK = [...'wcorsxtbglkvd'], mouth = o => MK.map(k => o[k] ?? 0), MOUTH = {
  smile: { w: .98, c: 1.05, o: .60, t: 1, g: 1 }, soft: { w: .62, c: .85, d: .5 }, grin: { w: 1.02, c: 1.25, d: 1 }, smirk: { w: .66, c: .5, s: 1.1, x: .5, d: 1 },
  beam: { w: 1.06, c: 1, o: 1, t: 1, g: 1 }, laugh: { w: .86, c: .75, o: 1.12, r: .35, t: .9, g: 1.15 }, cheese: { w: 1.04, c: 1.1, o: .44, t: 1, b: 1, d: .6 },
  purse: { w: .27, c: -.35, x: .75, k: .75 }, hmm: { w: .58, c: -.25, s: -1.2, x: -.45 }, press: { w: .46, c: .05 }, lick: { w: .66, c: .6, s: .5, l: 1, d: .4 },
  oh: { w: .46, o: .72, r: 1, g: .55 }, gasp: { w: .62, c: -.1, o: 1.05, r: .85, t: .5, g: .75 }, oo: { w: .21, o: .24, r: 1, k: 1 },
  wince: { w: .92, c: -.85, o: .44, r: .1, t: 1, b: 1 }, wobble: { w: .74, c: -.55, v: 1 }, frown: { w: .56, c: -1.1 }, pout: { w: .36, c: -.5, k: 1 },
  // while she talks
  aa: { w: .72, c: .35, o: .80, r: .35, t: .8, g: .9 }, ee: { w: .96, c: .65, o: .32, t: 1 }, ow: { w: .44, o: .60, r: 1, g: .4 }, ll: { w: .66, c: .4, o: .42, r: .2, t: .7, g: 1.3 }, ff: { w: .62, c: .15, o: .16, t: 1 }, mm: { w: .56, c: .4 }
}; for (const k in MOUTH) MOUTH[k] = mouth(MOUTH[k]);
/* What each mood does to her face. m: mouths she drifts between, the first f of them to start with; lid: how far the eyelids hang, wide: eyes wide, happy: eyes shut with joy now and then */
const MOOD = {
  smile: { m: ['smile', 'soft', 'grin', 'smirk', 'soft'] }, soft: { m: ['soft', 'smirk', 'grin'], lid: .08 },
  joy: { m: ['beam', 'laugh', 'cheese', 'grin'], f: 3, happy: 1, brow: .8, blush: 1 }, think: { m: ['purse', 'hmm', 'press'], f: 2, browA: 1.4, tilt: -.3, gx: .9, gy: .9 },
  oh: { m: ['oh', 'gasp'], f: 2, brow: 1.3, wide: 1 }, focus: { m: ['lick', 'press', 'smirk'], f: 2, tilt: .55, brow: -.35, lid: .16 }, oops: { m: ['wince', 'wobble', 'frown', 'pout'], f: 3, tilt: -.9, brow: .5 },
  hum: { m: ['oo', 'soft'], brow: .5, lid: .22 }, taste: { m: ['lick', 'grin'], brow: .5, lid: .1 }
};
// the mouth for the next few letters of what she is saying
const speak = (t, last) => { t = t.toLowerCase(); if (/[mbp.,!?]/.test(t) && last !== 'mm') return 'mm'; if (/[fv]/.test(t) && last !== 'ff') return 'ff'; const v = { a: 'aa', i: 'ee', e: 'ee', y: 'ee', o: 'ow', u: 'oo', w: 'oo' }[(t.match(/[aeiouwy]/) || [])[0]] || 'll'; return v === last ? 'll' : v; };
function paintMouth(x, e) {
  const [W, c, o, r, s, dx, t, b, g, l, k, v, d] = MK.map(n => e['m' + n]), w = .050 * W, y0 = -.1015, h = .056 * o, N = 26, ink = '#54190f';
  const B = q => y0 + .012 * c + .009 * s * q - .0155 * c * (1 - q * q) + .0062 * v * sin(q * 7.6) * (1 - q * q), T = q => B(q) + h * .42 * r * sqrt(1 - q * q), D = q => B(q) - h * (1 - .42 * r) * sqrt(1 - abs(q) ** lerp(2.6, 2, r)), mid = q => (T(q) + D(q)) / 2;
  const run = (f, a = -1, z = 1, first = 1) => { for (let i = 0; i <= N; i++) { const q = lerp(a, z, .5 - .5 * cos(PI * i / N)); i || !first ? P.lineTo(w * q, f(q)) : P.moveTo(w * q, f(q)); } }; let P = x;
  x.save(); x.translate(.004 + dx * .017, 0);
  const low = 1 - sstep(.10, .5, o); if (low > .05 && l < .5) { const q = D(0) - .0125 - .004 * k; x.strokeStyle = C.skinS; x.lineWidth = .0048 * low; x.beginPath(); x.moveTo(-.011, q + .002); x.quadraticCurveTo(0, q - .003, .011, q + .002); x.stroke(); }     // the shadow under the lower lip
  const m = P = new Path2D(); run(T); run(D, 1, -1, 0); m.closePath();
  if (k > .04) { x.strokeStyle = '#c4562f'; x.lineWidth = .006 + .0135 * k; x.stroke(m); }
  if (h > .002) {
    x.fillStyle = ink; x.fill(m); x.save(); x.clip(m);
    if (g > .03) { x.fillStyle = '#d2543a'; x.beginPath(); x.ellipse(.003, D(0), w * .64, h * .42 * g, 0, 0, 7); x.fill(); }
    x.fillStyle = '#fffaf0'; P = x;
    if (t > .04) { x.beginPath(); run(q => T(q) + .01); run(q => T(q) - t * lerp(min(.0175, h * .48) * (.72 + .28 * (1 - q * q)), (T(q) - D(q)) / 2 + .0006, b), 1, -1, 0); x.closePath(); x.fill(); }
    if (b > .04) { x.beginPath(); run(q => D(q) - .01); run(q => D(q) + b * ((T(q) - D(q)) / 2 + .0006), 1, -1, 0); x.closePath(); x.fill(); x.strokeStyle = '#c08e78'; x.lineWidth = .0032 * b; x.beginPath(); run(mid); x.stroke(); x.lineWidth = .0024 * b; x.beginPath(); for (const q of [-.68, -.34, 0, .34, .68]) { x.moveTo(w * q, T(q)); x.lineTo(w * q, D(q)); } x.stroke(); }
    x.restore();
  }
  if (l > .05) { const a = w * .42, q = B(.42) + .001; x.beginPath(); x.moveTo(a - .0145, q); x.bezierCurveTo(a - .016, q - .031 * l, a + .016, q - .032 * l, a + .0145, q + .001); x.closePath(); x.fillStyle = '#ee7a5c'; x.fill(); x.strokeStyle = ink; x.lineWidth = .0052; x.stroke(); x.strokeStyle = '#b8452c'; x.lineWidth = .003; x.beginPath(); x.moveTo(a, q - .004); x.lineTo(a, q - .013 * l); x.stroke(); }
  x.strokeStyle = ink; x.lineWidth = lerp(.0084, .0063, sstep(0, .25, o)); x.stroke(m);
  x.lineWidth = .0062; for (const a of [-1, 1]) { const z = d * clamp(1 + a * s); if (z > .08) { const p = a * (w + .0045), q = B(a); x.beginPath(); x.moveTo(p - a * .003, q + .0085 * z); x.quadraticCurveTo(p + a * .0045, q, p - a * .002, q - .0075 * z); x.stroke(); } }
  x.restore();
}
function paintEye(x, e, s) {
  const h = e.happy, L = clamp(max(e.lid, s < 0 ? e.blinkR : e.blinkL, h)), wd = e.wide, a = lerp(-.005, -.008, h), J = lerp(L ** 2.4, L, h), I = sqrt(L), P = [-s * lerp(.018, .024, L), lerp(.0195, a, L)], Q = [s * lerp(.004, 0, L), lerp(.038 + .003 * wd, lerp(-.020, .029, h), J)], R = [s * lerp(.024, .0245, L), lerp(.017, a, lerp(I, L, h))];
  x.save(); x.translate(s * .066, -.004);
  if (L < .97) {
    const u = (o, sq, c) => lerp(lerp(o, sq, e.squint), c, h); x.save(); x.beginPath(); x.moveTo(-s * .05, P[1]); x.lineTo(...P); x.quadraticCurveTo(...Q, ...R); x.lineTo(s * .05, R[1]); x.lineTo(s * .05, -.05); x.lineTo(s * .03, u(-.05, -.029, R[1])); x.quadraticCurveTo(0, u(-.05, -.013, Q[1]), -s * .03, u(-.05, -.029, P[1])); x.lineTo(-s * .05, -.05); x.closePath(); x.clip();
    x.rotate(-s * .10); x.translate(e.gx * .008, e.gy * .007); x.scale(1 + .05 * wd, 1 + .10 * wd); x.fillStyle = C.dark; x.beginPath(); x.ellipse(0, 0, .0192, .0305, 0, 0, 7); x.fill();
    x.fillStyle = '#7a3f22'; x.beginPath(); x.ellipse(0, -.013, .0125, .011, 0, 0, 7); x.fill();
    x.fillStyle = '#fff6e6'; x.beginPath(); x.ellipse(.0068, .0125, .0066, .0082, 0, 0, 7); x.fill(); x.beginPath(); x.arc(-.007, -.012, .003, 0, 7); x.fill(); x.restore();
  }
  x.strokeStyle = C.dark; x.lineWidth = lerp(.0075, lerp(.0092, .0105, h), L); x.beginPath(); x.moveTo(...P); x.quadraticCurveTo(...Q, ...R); x.lineTo(lerp(s * .0315, R[0], h), lerp(lerp(.0225, -.001, I), R[1], h)); x.stroke(); x.restore();
}
function paintFace(x, e) {
  const k = 1024 / FS; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = C.skin; x.fillRect(0, 0, 1024, 1024); x.setTransform(k, 0, 0, -k, 512, 512); x.lineCap = x.lineJoin = 'round';
  for (const s of [-1, 1]) {                                                     // blush and freckles
    const g = x.createRadialGradient(s * .104, -.062, .004, s * .104, -.062, .042); g.addColorStop(0, `rgba(238,96,48,${.36 + .25 * e.blush})`); g.addColorStop(.75, `rgba(238,96,48,${.26 + .2 * e.blush})`); g.addColorStop(1, 'rgba(238,96,48,0)'); x.fillStyle = g; x.fillRect(s * .104 - .05, -.12, .1, .12);
    x.fillStyle = '#cf6636'; for (const [a, b] of [[.082, -.047], [.099, -.055], [.113, -.044]]) { x.beginPath(); x.arc(s * a, b, .0027, 0, 7); x.fill(); }
  }
  for (const s of [-1, 1]) {
    paintEye(x, e, s);
    x.save(); x.translate(s * .068, .056 + e.brow * .012 + (s > 0 ? e.browA : 0) * .010); x.rotate(-s * (.10 + e.tilt * .35)); x.fillStyle = C.hairS; x.beginPath(); x.moveTo(-s * .031, -.006); x.quadraticCurveTo(-s * .004, .020, s * .034, -.003); x.quadraticCurveTo(-s * .002, .0055, -s * .026, -.0115); x.quadraticCurveTo(-s * .034, -.013, -s * .031, -.006); x.fill(); x.restore();
  }
  x.strokeStyle = C.skinS; x.lineWidth = .0052; x.beginPath(); x.moveTo(-.012, -.0645); x.quadraticCurveTo(.004, -.0735, .017, -.061); x.stroke();     // under the nose
  paintMouth(x, e);
  if (e.flour) { x.fillStyle = '#fff3e0'; for (const [a, b, r] of [[-.112, -.038, .017], [-.096, -.049, .012], [-.124, -.057, .009], [.030, .012, .007], [.118, -.082, .0075]]) { x.beginPath(); x.ellipse(a, b, r * 1.15, r * .8, .5, 0, 7); x.fill(); } }
}

/* ---------- apron fabric with flour stains and a stitched pocket ---------- */
const blob = (x, cx, cy, r, seed) => { const R = rng(seed), n = 7, p = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, q = r * (.62 + R() * .62); p.push([cx + cos(a) * q, cy + sin(a) * q * .8]); } x.beginPath(); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? x.quadraticCurveTo(a[0], a[1], m[0], m[1]) : x.moveTo(m[0], m[1]); } x.quadraticCurveTo(p[0][0], p[0][1], (p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2); x.fill(); };
const skirtTex = () => canvasTex(1024, 512, (x, w, h) => {
  x.fillStyle = C.green; x.fillRect(0, 0, w, h); x.fillStyle = '#38633f'; x.fillRect(0, h - 34, w, 34); x.strokeStyle = '#7fa877'; x.lineWidth = 3; x.setLineDash([12, 9]); x.beginPath(); x.moveTo(0, h - 40); x.lineTo(w, h - 40); x.stroke();
  x.setLineDash([]); x.fillStyle = '#38633f'; x.beginPath(); x.roundRect(382, 92, 260, 176, [8, 8, 60, 60]); x.fill(); x.fillStyle = '#4b7d52'; x.fillRect(382, 92, 260, 30); x.setLineDash([12, 9]); x.beginPath(); x.roundRect(391, 128, 242, 131, [0, 0, 52, 52]); x.stroke(); x.beginPath(); x.moveTo(512, 128); x.lineTo(512, 258); x.stroke();
  x.fillStyle = '#e6d2b4'; blob(x, 700, 190, 46, 3); blob(x, 752, 238, 24, 8); blob(x, 318, 300, 40, 5); blob(x, 275, 262, 17, 9); blob(x, 560, 330, 26, 12); blob(x, 850, 360, 30, 14); blob(x, 170, 170, 26, 15);
});
const bibTex = () => canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = C.green; x.fillRect(0, 0, w, h); x.fillStyle = '#38633f'; x.fillRect(0, 0, w, 46); x.strokeStyle = '#7fa877'; x.lineWidth = 4; x.setLineDash([14, 10]); x.beginPath(); x.moveTo(0, 56); x.lineTo(w, 56); x.stroke();
  x.fillStyle = '#e6d2b4'; blob(x, 178, 190, 40, 21); blob(x, 220, 226, 27, 22); blob(x, 352, 206, 25, 23); blob(x, 330, 372, 52, 24); blob(x, 290, 410, 27, 25); blob(x, 226, 340, 18, 26);
});

const ORI = { down: s => [V(0, s, 0), V(0, 0, -1)], in: () => [V(1, 0, 0), V(0, 0, -1)], up: s => [V(0, -s, 0), V(0, 0, -1)], tip: s => [V(0, s, 0), V(0, .55, -.83)], high: () => [V(1, 0, 0), V(0, -.85, -.53)], lips: s => [V(0, s * .2, s * .98), V(0, -.98, .2)] };
// any other pose says where the fingers point and where the palm faces, for her left hand: [[x, y, z], [x, y, z]]; the right hand mirrors it
const FN = ([f, p], s) => [V(-p[0], -s * p[1], -s * p[2]), V(-s * f[0], -f[1], -f[2])];
const oriQ = (n, s) => { const [X, Y] = typeof n === 'string' ? ORI[n](s) : FN(n, s); Y.normalize(); X.addScaledVector(Y, -X.dot(Y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, V().crossVectors(X, Y))); };

// the curls and the bandana knot run on the same physics as the apron ties: how hard they hold their shape, air drag, weight
const CURL = { stiff: 7, drag: .15, grav: 5, lim: .34 }, KNOT = { stiff: 60, drag: .22, grav: 4 };
const BOB = .85, SWAY = 1.0;   // how much of the up-down of each step the hair skips, and how much extra it feels of her side-to-side sway

/* ---------- hands: four fingers of two joints each, and a thumb that opposes them ---------- */
// hand space: fingers point down -y, the thumb is on the +z side, the palm looks along -s*x
const FZ = [-.0345, -.0115, .0115, .0345], FL = [.056, .068, .072, .065], FR = .0116, FY = .088, PH = .020;   // little finger to index: across, length; finger radius, knuckle line, half the palm's thickness
const PC = -.062;                                               // how far down the palm a held thing sits
// how far each joint closes for the finger to lie against something round of radius r
const WRAP = {}, wrap = r => WRAP[r = Math.round(r * 500) / 500] ||= FL.map(l => {
  const R = r + FR * .92, cu = 0, cv = r + PH, out = []; let u = FY + PC, v = 0, a = 0;
  for (const q of [l * .52, l * .44]) { let b = a; for (let k = 1.75; k >= 0; k -= .02) { const e = a + k, du = cos(e), dv = sin(e), t = clamp((cu - u) * du + (cv - v) * dv, 0, q); if (Math.hypot(u + du * t - cu, v + dv * t - cv) >= R) { b = e; break; } } out.push(b - a); a = b; u += cos(a) * q; v += sin(a) * q; } return out;
});
const thumbDir = (s, k, o) => { // the thumb lies along the hand when open and comes round the front when it closes: k 0 to 1, o how far apart it has to stay
  const A = V(-s * lerp(.25, lerp(.94, .99, o), k), -lerp(.76, lerp(.62, .12, o), k), lerp(.62, .34, k)), B = V(-s * lerp(.32, lerp(.35, .80, o), k), -lerp(.90, .92, k), lerp(.30, .10, k)); return [A.normalize(), B.normalize()]; };
const e01 = x => sstep(0, 1, x), DN = V(0, -1, 0), HQ = new THREE.Quaternion();
export const HIP = { p: [.181, .926, .022], o: [[-.60, -.44, .66], [-.76, -.20, -.62]], fl: [.22, .38], pole: [1, -.10, -.35] };

export class Clove {
  constructor(scene) {
    this.scene = scene; this.root = new THREE.Group(); scene.add(this.root); this.t = 0; this.pos = V(); this.yaw = 0; this.tyaw = 0; this.spin = 0; this.speed = 0; this.phase = 0; this.walk = 0; this.turn = 0;
    this.path = []; this.crouch = 0; this.lean = 0; this.tip = 0; this.tg = { crouch: 0, lean: 0, tip: 0 }; this.held = []; this.carry = null; this.cw = 0; this.look = null; this.ly = 0; this.lp = 0; this.talk = 0; this.mood = 'smile'; this.hop = 0; this.sway = V(); this.vel = V(); this.pv = V();
    this.face = { blinkL: 0, blinkR: 0, lid: 0, wide: 0, squint: 0, gx: 0, gy: 0, brow: 0, browA: 0, tilt: 0, happy: 0, blush: 0, flour: 0 }; MK.forEach((k, i) => this.face['m' + k] = MOUTH.smile[i]); this.lips = 'smile'; this.words = ''; this.nextBlink = 1.5; this.bt = 1; this.act = null; this.hand = { L: { w: 0, tw: 0, p: null, q: oriQ('down', 1), f: 0, a: FL.map(() => [.3, .4]), th: 0, to: 0, yw: 0 }, R: { w: 0, tw: 0, p: null, q: oriQ('down', -1), f: 0, a: FL.map(() => [.3, .4]), th: 0, to: 0, yw: 0 } }; this.onStep = null;
    this.yawV = 0; this.al = 0; this.re = { m: 0, d: V(), dir: V(0, 0, 1) }; this.fp = { L: { ox: 0, oz: 0, oy: 0 }, R: { ox: 0, oz: 0, oy: 0 } }; this.off = V(); this.len = 0; this.dist = 0; this.line = []; this.hem = { L: { a: V(), v: V() }, R: { a: V(), v: V() } };
    this.blobs = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float k; void main(){ float d=clamp(1.-length(v),0.,1.); float a=smoothstep(0.,.75,d)*k; gl_FragColor=vec4(mix(vec3(1.),vec3(.42,.22,.20),a),1.); }' })); m.renderOrder = 1; this.root.parent.add(m); return m; });
    this.rig(); this.body(); this.head(); this.aH = new Anchor(this.hc); this.aB = new Anchor(this.b.hips); this.ride = new Ride(.70, .36); this.hride = new Ride(.70, .60); this.hp = V(); this.rp = V(); this.ry = 0; this.hair(); this.apron(); this.frames = { hips: [this.b.hips, V(0, .80, 0)], chest: [this.b.chest, V(0, 1.06, 0)], head: [this.hc, V()] };
  }
  /* ----- skeleton ----- */
  rig() {
    const B = this.b = {}, L = this.bones = [], mk = (n, p, x, y, z) => { const b = new THREE.Bone(); b.name = n; b.position.set(x, y, z); (p ? B[p] : this.root).add(b); B[n] = b; b.i = L.length; L.push(b); };
    mk('hips', null, 0, .80, 0); mk('spine', 'hips', 0, .12, 0); mk('chest', 'spine', 0, .14, 0); mk('neck', 'chest', 0, .155, -.005); mk('headB', 'neck', 0, .055, .005);
    for (const [n, s] of [['L', 1], ['R', -1]]) { mk('ua' + n, 'chest', s * SH, SY - 1.06, 0); mk('fa' + n, 'ua' + n, 0, -.232, 0); mk('ha' + n, 'fa' + n, 0, -.205, 0); mk('tw' + n, 'fa' + n, 0, -.125, 0); FZ.forEach((z, k) => { mk('f' + n + k, 'ha' + n, 0, -FY, z); mk('g' + n + k, 'f' + n + k, 0, -FL[k] * .52, 0); }); mk('t' + n, 'ha' + n, -s * .010, -.034, .032); mk('u' + n, 't' + n, 0, -.036, 0); B['ua' + n].rotation.z = s * AA; }
    for (const [n, s] of [['L', 1], ['R', -1]]) { mk('th' + n, 'hips', s * .078, -.04, 0); mk('sh' + n, 'th' + n, s * .005, -.37, .004); mk('ft' + n, 'sh' + n, 0, -.375, -.004); mk('hm' + n, 'sh' + n, 0, 0, 0); }
    this.root.updateMatrixWorld(true); this.sk = new THREE.Skeleton(L);
  }
  skin(geo, o) { for (const m of o.noInk ? [toon(o)] : [toon(o), ink({ color: o.color, w: o.ow, vc: o.vc })]) { const s = new THREE.SkinnedMesh(geo, m); this.root.add(s); s.bind(this.sk, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = !!m.uniforms.uSh; s.receiveShadow = true; } }
  body() {
    const b = this.b, i = n => b[n].i, rim = .55;
    const trunk = (x, y) => { const a = sstep(.90, 1.0, y), c = sstep(1.0, 1.10, y); return [[i('hips'), 1 - a], [i('spine'), a * (1 - c)], [i('chest'), a * c]]; }; this.trunkW = trunk;
    this.skin(sdfGeo(tee, [-.36, .76, -.16], [.36, 1.26, .16], .0095, { w: (x, y, z) => { const n = x > 0 ? 'L' : 'R', s = x > 0 ? 1 : -1, D = armDir(s), dx = x - s * SH, dy = y - SY, t = dx * D[0] + dy * D[1], p = sqrt(max(dx * dx + dy * dy - t * t, 0)), a = sstep(-.035, .075, t) * (1 - sstep(.085, .125, p)); return [...trunk(x, y).map(q => [q[0], q[1] * (1 - a)]), [i('ua' + n), a]]; } }), { color: C.tee, shade: C.teeS, rim });
    this.skin(sdfGeo(chestSkin, [-.15, .97, -.12], [.15, 1.39, .12], .0095, { w: (x, y) => { const a = sstep(1.17, 1.24, y), c = sstep(1.255, 1.31, y); return [[i('chest'), 1 - a], [i('neck'), a * (1 - c)], [i('headB'), a * c]]; } }), { color: C.skin, shade: C.skinS, rim });
    // the lower half of each trouser leg hangs from its own bone, so the hem can trail behind the shin
    const legW = (n, y) => { const s = sstep(.45, .35, y), h = sstep(.36, .17, y); return [[i('th' + n), 1 - s], [i('sh' + n), s * (1 - h)], [i('hm' + n), s * h]]; }, P = { color: C.pants, shade: C.pantsS, rim };
    this.skin(sdfGeo(trousers, [-.225, .115, -.15], [.225, .925, .15], .0095, { w: (x, y) => { const n = sstep(-.02, .02, x), th = sstep(.80, .67, y), f = [[i('hips'), 1 - th]]; for (const [m, k] of [['L', n], ['R', 1 - n]]) for (const [j, w] of legW(m, y)) f.push([j, w * th * k]); return f; } }), P);
    for (const [n, s] of [['L', 1], ['R', -1]]) {
      const O = V(s * .094, 0, 0), out = (p, d) => { const q = V(p.x - O.x, 0, p.z).normalize(); return p.clone().addScaledVector(q, d); }, ang = t => t * PI * 2;
      // rolled cuff, with the paler inside of the cloth showing, and a stitched outer seam
      const cuff = sweep(56, 12, t => out(legR(s, ang(t), .158), .0035).setY(.158 + .0025 * sin(ang(t) * 2 + s)), () => [.0275, .0072], { loop: 1, up: t => V(sin(ang(t)), 0, cos(ang(t))) }); skinBy(cuff, (x, y) => legW(n, min(y, .17))); this.skin(cuff, { color: '#efbb66', shade: '#c98a37', rim });
      const line = (f, N, w, r = .0021) => { const q = sweep(N, 6, f, () => [r, r]); skinBy(q, w); return q; }, seam = [], th0 = s * PI * .5; seam.push(line(t => out(legR(s, th0, lerp(.19, .74, t)), .0006), 40, (x, y) => legW(n, y))); this.skin(mergeGeometries(seam), { color: C.pantsS, shade: '#955a18', noInk: 1 });
      const st = []; for (let k = 0; k < 17; k++) for (const o of [-1, 1]) { const y0 = .20 + k * .032; st.push(line(t => out(legR(s, th0 + o * .15, y0 + t * .018), .0008), 3, (x, y) => legW(n, y), .0017)); }
      for (let k = 0; k < 26; k++) { const a0 = ang(k / 26); st.push(line(t => out(legR(s, a0 + t * .13, .158), .0106).setY(.174), 3, () => legW(n, .16), .0015)); }
      // back pocket
      const pk = (u, v) => { const th = PI + s * (-.02 + u * .50), y = lerp(.815, .715, v) - .012 * (1 - abs(2 * u - 1)) * v, p = project(trousers, V(s * .064 + sin(th) * .10, y, cos(th) * .12), .005); return p; };
      { const nu = 9, nv = 9, sh = new Shell(nu, nv, .0032), A = new Float32Array(nu * nv * 3); for (let j = 0; j < nv; j++) for (let k = 0; k < nu; k++) { const q = pk((s > 0 ? 1 - k / (nu - 1) : k / (nu - 1)) - .5, j / (nv - 1)); A.set([q.x, q.y, q.z], (j * nu + k) * 3); } sh.update(A); skinBy(sh.geo, (x, y) => [[i('hips'), sstep(.67, .80, y)], [i('th' + n), 1 - sstep(.67, .80, y)]]); this.skin(sh.geo, { color: '#d8953a', shade: '#ab671f', rim, ow: .8 }); const hw = (x, y) => [[i('hips'), sstep(.67, .80, y)], [i('th' + n), 1 - sstep(.67, .80, y)]]; for (let k = 0; k < 7; k++) st.push(line(t => pk((k + .2 + t * .6) / 7 * .88 - .44, .14).add(V(0, 0, -.0048)), 3, hw, .0015)); }
      this.skin(mergeGeometries(st), { color: '#ffdf9c', shade: '#d9a550', noInk: 1 });
    }
    for (const [n, s] of [['L', 1], ['R', -1]]) {
      const hand = (x, y, z) => { y += .437; let d = rbox(x, y, z, 0, -.054, 0, PH, .046, .0465, .019); d = smin(d, ell(x, y, z, -s * .009, -.040, .030, .019, .034, .022), .016); return smin(d, ell(x, y, z, -s * .009, -.048, -.026, .016, .036, .020), .014); };
      const arm = (x, y, z) => { const k = sstep(-.28, -.42, y), u = x * (1 + .12 * k), v = z / (1 + .10 * k); let d = smin(cap(u, y, v, [0, -.128, 0], [0, -.232, 0], .049, .045), cap(u, y, v, [0, -.232, 0], [0, -.405, 0], .045, .0245), .03); d = smin(d, cap(u, y, v, [0, -.405, 0], [0, -.45, 0], .0245, .0245), .008); d = smin(d, ell(x, y, z, 0, -.280, -.002, .046, .070, .046), .03); return smin(d, hand(x, y, z), .018); };
      const g = sdfGeo(arm, [-.075, -.555, -.075], [.075, .01, .075], .0056, { w: (x, y) => { const e = sstep(-.195, -.27, y), t = sstep(-.285, -.365, y), h = sstep(-.405, -.470, y); return [[i('ua' + n), 1 - e], [i('fa' + n), e * (1 - t)], [i('tw' + n), t * (1 - h)], [i('ha' + n), h]]; } });
      const M = new THREE.Matrix4().makeRotationZ(s * AA).setPosition(s * SH, SY, 0), wear = q => { q.applyMatrix4(M); return q; }; this.skin(wear(g), { color: C.skin, shade: C.skinS, rim });
      const tip = (t, r0, r1) => { const r = lerp(r0, r1, t); return t > .80 ? r * sqrt(max(0, 1 - ((t - .80) / .20) ** 2) * .96 + .04) : r; }, side = new THREE.Color('#cf6d3e'), base = new THREE.Color(C.skin), crease = [side.r / base.r, side.g / base.g, side.b / base.b], dig = [];
      const digit = (N, path, r0, r1, w, lo, hi) => { const q = sweep(N, 14, path, t => { const r = tip(t, r0, r1); return [r, r * 1.06]; }, { up: () => V(1, 0, 0), w }), nm = q.attributes.normal, ps = q.attributes.position, c = new Float32Array(nm.count * 3); for (let k = 0; k < nm.count; k++) { const z = nm.getZ(k), v = max(lo ? sstep(.72, .93, -z) : 0, hi ? sstep(.72, .93, z) : 0) * sstep(-.40, -.47, ps.getY(k)); for (let j = 0; j < 3; j++) c[k * 3 + j] = lerp(1, crease[j], v); } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.deleteAttribute('uv'); dig.push(wear(q)); };
      FZ.forEach((z, k) => { const y0 = -.437 - FY, L = FL[k], jt = L * .52; digit(18, t => V(0, y0 + lerp(.016, -L, t), z), FR, FR * .86, t => { const d = -lerp(.016, -L, t), p1 = sstep(-.010, .006, d), p2 = sstep(jt - .007, jt + .007, d); return [[i('ha' + n), 1 - p1], [i('f' + n + k), p1 * (1 - p2)], [i('g' + n + k), p2]]; }, k > 0, k < 3); });
      digit(16, t => V(-s * .010, -.437 - .034 + lerp(.014, -.070, t), .032), .0148, .0122, t => { const d = -lerp(.014, -.070, t), p1 = sstep(-.012, .008, d), p2 = sstep(.028, .043, d); return [[i('ha' + n), 1 - p1], [i('t' + n), p1 * (1 - p2)], [i('u' + n), p2]]; }, 0, 0);
      this.skin(mergeGeometries(dig), { color: C.skin, shade: C.skinS, rim, vc: 1, ow: .8 });
      const ft = b['ft' + n], add = (geo, o) => { const m = part(geo, { rim, ...o }); ft.add(m); return m; };
      add(sweep(12, 20, t => V(0, lerp(.155, -.045, t), 0), t => { const r = lerp(.042, .038, t); return [r, r]; }), { color: C.cream, shade: C.teeS });
      const ring = (y, r, a, b) => sweep(28, 8, t => V(sin(t * PI * 2) * r, y, cos(t * PI * 2) * r), () => [a, b], { loop: 1, up: t => V(sin(t * PI * 2), 0, cos(t * PI * 2)) }); add(mergeGeometries([ring(.066, .0410, .0042, .0016), ring(.050, .0408, .0042, .0016)]), { color: C.orange, shade: C.orangeS, outline: false }); add(ring(.020, .0425, .010, .0055), { color: C.cream, shade: C.teeS, ow: .8 });
      add(sdfGeo((x, y, z) => { let d = ell(x, y, z, s * .004, -.052, .050, .059, .056, .104); d = smin(d, ell(x, y, z, 0, -.045, -.022, .050, .050, .052), .03); d = smax(d, -.074 - y, .01); return smax(d, -ell(x, y, z, 0, .024, -.018, .05, .062, .06), .012); }, [-.08, -.09, -.1], [.08, .02, .17], .0075), { color: C.orange, shade: C.orangeS, gloss: .55 });
      add(sdfGeo((x, y, z) => smax(rbox(x, y, z, s * .003, -.079, .038, .058 - .02 * abs(z - .03) / .13, .013, .118, .012), ell(x, y, z, s * .003, -.079, .038, .066, .2, .124), .01), [-.08, -.1, -.1], [.08, -.055, .18], .0065), { color: '#c58450', shade: '#93562c' });
    }
  }
  head() {
    const h = this.hc = new THREE.Group(); h.position.set(0, .188, .008); h.scale.setScalar(.94); this.b.headB.add(h);
    this.ftex = canvasTex(1024, 1024, x => paintFace(x, this.face)); this.fkey = '';
    const g = sdfGeo(headF, [-.200, -.225, -.21], [.200, .235, .225], .0076, { uv: (x, y) => [x / FS + .5, y / FS + .5] }), n = g.attributes.normal, p = g.attributes.position, a = new Float32Array(n.count);
    for (let i = 0; i < n.count; i++) a[i] = sstep(.12, .3, n.getZ(i)) * sstep(.0, .03, p.getZ(i)); g.setAttribute('aFace', new THREE.BufferAttribute(a, 1));
    this.faceMat = toon({ color: C.skin, shade: C.skinS, face: this.ftex, rim: .5 }); h.add(part(g, { mat: this.faceMat, ink: C.skin }));
    { const g = sdfGeo(earF, [.150, -.100, -.055], [.220, .030, .040], .0040), m = g.clone(); const P = m.attributes.position, N = m.attributes.normal, ix = m.index.array; for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); N.setX(i, -N.getX(i)); } for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } for (const q of [g, m]) h.add(part(q, { color: C.skin, shade: C.skinS, rim: .5 })); for (const s of [-1, 1]) { const q = part(ball(1, 16), { color: '#e58a52', shade: '#c4642f', outline: false }); q.position.set(s * .1885, -.028, .0015); q.scale.set(.0065, .0235, .0155); h.add(q); } }
    for (const s of [-1, 1]) { const e = part(new THREE.TorusGeometry(.0135, .0036, 8, 20), { color: '#ffd05a', shade: '#d48a1c', gloss: 1, ow: .6 }); e.position.set(s * .200, -.098, .0); e.rotation.y = .5 * s; h.add(e); (this.ear ||= []).push(e); }
  }
  hair() {
    const h = this.hc, S = this.scene, hm = o => toon({ color: C.hair, shade: C.hairS, hair: C.hairH, rim: .5, ...o });
    // scalp hair with a parted, scalloped fringe
    const L = [[.030, .166, .130, .046], [.078, .148, .138, .050], [.122, .108, .124, .049], [.152, .058, .104, .043], [.168, .012, .082, .034], [-.018, .172, .122, .044], [-.066, .158, .132, .050], [-.112, .122, .126, .050], [-.146, .074, .108, .045], [-.166, .026, .086, .036]];
    const f = (x, y, z) => { let d = capF(x, y, z); d = smax(d, -ell(x, y, z, 0, -.098, .205, .156, .225, .205), .025); d = smax(d, -(y + .118 - z * .32), .04); d = smax(d, -ell(abs(x), y, z, .205, -.045, .008, .052, .064, .052), .02); let q = 9; for (const l of L) q = smin(q, sph(x, y, z, l[0], l[1], l[2], l[3]), .012); return smin(d, q, .014); };
    h.add(part(sdfGeo(f, [-.235, -.2, -.25], [.235, .27, .23], .0092), { mat: hm(), ink: C.hair }));
    // bandana band, following the skull
    const bp = t => project(capF, V(sin(lerp(-1.95, 1.95, t)) * .2, .03 + cos(lerp(-1.95, 1.95, t)) * .21, .048 - .075 * (1 - cos(lerp(-1.95, 1.95, t)))), .006);
    h.add(part(sweep(56, 14, bp, () => [.031, .0125], { up: t => grad(capF, bp(t)) }), { color: C.orange, shade: C.orangeS, rim: .5 }));
    const kp = bp(.56), kn = part(ball(.027), { color: C.orange, shade: C.orangeS, rim: .5 }); kn.position.copy(kp).add(V(0, .012, .006)); kn.scale.set(1.1, .92, .9); h.add(kn);
    const leaf = (len, w, th) => W => sweep(18, 14, t => V(sin(t * 2.2) * .006, -t * len, 0), t => { const k = Math.pow(sin(PI * clamp(.05 + t * .93)), .72) * (t < .35 ? .55 + t * 1.3 : 1); return [w * k + .001, th * k + .001]; }, { up: () => V(0, 0, 1), w: W });
    this.bow = new Strands(toon({ color: C.orange, shade: C.orangeS, rim: .5 }), { ink: C.orange });
    for (const [s, l] of [[1, .135], [-1, .12]]) this.bow.add({ parent: this.aH, pos: [kp.x + s * .012, kp.y + .016, kp.z + .004], dir: [s * .78, .72, .10], len: l, n: 3, geo: leaf(l, .040, .013), ...KNOT, bend: [0, 0, s * -.12] });
    this.bow.build(S, mergeGeometries);
    // puff
    const R = rng(11), lobes = [{ o: [0, 0, 0], r: .165, c: '#3d1b0d', k: 600 }, { o: [0, -.05, .05], r: .13, c: '#3d1b0d', k: 600 }], N = 34;
    for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, r = sqrt(1 - y * y), a = i * 2.39996 + .4; const o = [cos(a) * r * .165, y * .158, sin(a) * r * .15]; if (o[2] > .07 && o[1] < .02) continue; const k = clamp(.5 + y * .62 + (R() - .5) * .3); lobes.push({ o, r: .066 + R() * .026, k: 170 + R() * 160, c: '#' + new THREE.Color(C.hairS).lerp(new THREE.Color('#6d351b'), k).getHexString() }); }
    this.puff = new Puff(S, this.aH, [-.012, .245, -.165], lobes, ball(1, 26), toon({ color: '#ffffff', hair: C.hairH, rim: .5, swirl: 1 }), ink({ color: '#ffffff' })); this.pa = { m: new THREE.Matrix4(), q: this.puff.Q || new THREE.Quaternion() };
    // ringlets
    const curl = (len, a, r, turns, ph) => W => sweep(Math.round(turns * 20), 9, t => { const q = ph + t * turns * PI * 2, A = a * sstep(0, .16, t) * (1 - .3 * t); return V(cos(q) * A, -t * len, sin(q) * A); }, t => { const k = r * sstep(-.12, .12, t) * (1 - .72 * Math.pow(t, 1.8)); return [k, k]; }, { w: W });
    this.curls = new Strands(hm(), { ink: C.hair }); this.headCol = [{ A: V(), B: V(), r: .178 }, { A: V(), B: V(), r: .062 }, { A: V(), B: V(), r: .170 }];
    const add = (parent, pos, dir, len, a = .0135, r = .0165, turns = 2.6, ph = 0, o = {}) => this.curls.add({ parent: parent === h ? this.aH : parent, pos, dir, len, n: 5, geo: curl(len, a, r, turns, ph), ...CURL, cols: this.headCol, pad: .012, ...o });
    add(h, [.170, .018, .092], [.18, -1, .10], .205, .0145, .0175, 2.7, 0); add(h, [.180, -.002, .058], [.25, -1, -.05], .165, .012, .0145, 2.3, 2); add(h, [-.168, .030, .096], [-.18, -1, .10], .225, .0145, .0175, 2.9, 3); add(h, [-.180, .004, .062], [-.25, -1, -.05], .17, .012, .0145, 2.4, 1);
    add(h, [.012, .168, .168], [.32, -.6, .6], .088, .011, .0105, 1.5, 1.2, { stiff: 24, n: 3, cols: [] });
    for (const [x, y, z, l] of [[-.12, -.095, -.10, .15], [-.065, -.12, -.135, .175], [0, -.125, -.15, .16], [.065, -.12, -.135, .18], [.12, -.095, -.10, .145]]) add(h, [x, y, z], [x * 1.6, -1, -.35], l, .0125, .017, 2.1, x * 40);
    for (const [x, y, z, l] of [[-.13, -.12, -.06, .19], [.13, -.12, -.06, .18], [-.06, -.15, -.11, .20], [.06, -.15, -.12, .21], [-.185, -.03, -.03, .15], [.185, -.03, -.04, .155]]) add(this.pa, [x, y, z], [x * 2.4, -1, z * 2.5], l, .0145, .0185, 2.5, x * 30);
    this.curls.build(S, mergeGeometries);
  }
  apron() {
    const S = this.scene, b = this.b, rim = .4, G = { color: C.green, shade: C.greenS, rim }, nu = 21, nv = 15, P = new Float32Array(nu * nv * 3), sh = new Shell(nu, nv, .0055);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const v = j / (nv - 1), y = lerp(1.128, .880, v), A = .66 + .86 * Math.pow(sstep(.15, 1, v), 1.25), th = (i / (nu - 1) - .5) * 2 * A, r = ringR(th, y) + .0135; P.set([sin(th) * r, y, cos(th) * r], (j * nu + i) * 3); }
    sh.update(P); skinBy(sh.geo, this.trunkW); this.skin(sh.geo, { color: '#ffffff', shade: '#' + new THREE.Color(C.greenS).multiply(new THREE.Color(1, 1, 1)).getHexString(), map: bibTex(), rim, ink: 1 });
    // texture carries the green, so the shade must be a ratio, not a colour
    const fix = m => { const g = new THREE.Color(C.green), s = new THREE.Color(C.greenS); m.uniforms.uSh.value.set(s.r / g.r, s.g / g.g, s.b / g.b); }; const ms = this.root.children.slice(-2); fix(ms[0].material); ms[1].material.uniforms.uBase.value.set(C.green);
    for (const s of [-1, 1]) {
      const cv = new THREE.CatmullRomCurve3([[.071, 1.118, .12], [.080, 1.165, .085], [.083, 1.215, .01], [.070, 1.17, -.08], [.030, 1.08, -.12], [-.035, .98, -.11], [-.088, .895, -.09]].map(p => V(s * p[0], p[1], p[2]))), off = s > 0 ? .009 : .013, path = t => project(torso, cv.getPoint(t), off);
      const g = sweep(44, 10, path, () => [.0185, .0055], { up: t => grad(torso, path(t)) }); const q = g.attributes.position; skinBy(g, (x, y) => this.trunkW(x, y)); this.skin(g, G);
    }
    const wy = .888, wr = th => ringR(th, wy) + .017; const band = sweep(64, 10, t => V(sin(t * PI * 2) * wr(t * PI * 2), wy, cos(t * PI * 2) * wr(t * PI * 2)), () => [.021, .0075], { loop: 1, up: t => V(sin(t * PI * 2), 0, cos(t * PI * 2)) }); skinBy(band, () => [[b.hips.i, 1]]); this.skin(band, { ...G, color: '#386440', shade: '#26472e' });
    const A = 2.02, r0 = []; for (let i = 0; i < 37; i++) r0.push(ringR((i / 36 - .5) * 2 * A, wy) + .017);
    const smat = toon({ map: skirtTex(), rim, cast: 1 }); fix(smat);
    this.cloth = new Cloth(S, 37, 17, (u, v) => { const th = (u - .5) * 2 * A, k = abs(2 * u - 1), r = r0[Math.round(u * 36)] + .100 * Math.pow(v, .9) * (1 - .25 * k) + .0125 * sin(th * 7.5 + .6) * Math.pow(v, 1.1); return [sin(th) * r, wy - .80 - .47 * v * (1 - .16 * Math.pow(k, 5)), cos(th) * r]; }, this.aB, smat, { ink: C.green });
    this.cloth.cols = ['L', 'R'].flatMap(() => [{ A: V(), B: V(), r: .088 }, { A: V(), B: V(), r: .088 }]).concat([{ A: V(), B: V(), r: .118 }]);
    // back bow
    const back = -(ringR(PI, wy) + .026), pf = (w, th) => (len) => W => sweep(18, 12, t => V(0, -t * len, 0), t => { const k = Math.pow(sin(PI * clamp(.06 + t * .88)), .6); return [w * k + .001, th * k + .001]; }, { up: () => V(0, 0, 1), w: W });
    const tail = len => W => sweep(20, 10, t => V(sin(t * 7) * .004, -t * len, 0), t => [.016 + .006 * t, .0042], { up: () => V(0, 0, 1), w: W });
    this.ties = new Strands(toon({ color: '#386440', shade: '#26472e', rim }), { ink: C.green });
    for (const s of [-1, 1]) { this.ties.add({ parent: this.aB, pos: [s * .010, wy - .80, back], dir: [s, -.32, -.22], len: .125, n: 3, geo: pf(.036, .017)(.125), stiff: 60, drag: .22, grav: 4 }); this.ties.add({ parent: this.aB, pos: [s * .008, wy - .81, back], dir: [s * .28, -1, -.30], len: .27 + s * .02, n: 6, geo: tail(.27 + s * .02), stiff: 9, drag: .15, grav: 6, cols: this.cloth.cols, pad: .02 }); }
    this.ties.build(S, mergeGeometries); const kn = part(ball(.021), { ...G, color: '#386440' }); kn.position.set(0, wy - .80, back - .004); b.hips.add(kn);
  }

  /* ----- public controls ----- */
  place(x, z, yaw) { this.stop(); this.speed = 0; this.off.set(0, 0, 0); this.pos.set(x, 0, z); this.yaw = this.tyaw = yaw; }
  // corners are rounded so she curves through a turn instead of pivoting on it
  go(path) {
    this.arrive?.(false); this.arrive = null; const f = V(sin(this.yaw), 0, cos(this.yaw)), H = Math.hypot, P = [[this.pos.x, this.pos.z]]; for (const q of path) { const l = P.at(-1); if (H(q[0] - l[0], q[1] - l[1]) > .03) P.push([q[0], q[1]]); }
    if (P.length < 2) { this.path = []; return Promise.resolve(true); }
    this.off.set(0, 0, 0); if (this.speed > .25) { const e = abs(this.ang(Math.atan2(P[1][0] - P[0][0], P[1][1] - P[0][1]) - this.yaw)), k = this.speed; if (e > 1.2) { P[0][0] += f.x * k * .1; P[0][1] += f.z * k * .1; this.off.set(-f.x * k * .1, 0, -f.z * k * .1); this.speed = 0; } else if (e > .25) P.splice(1, 0, [P[0][0] + f.x * k * .16, P[0][1] + f.z * k * .16]); }
    const L = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], c = P[i], b = P[i + 1], la = H(a[0] - c[0], a[1] - c[1]), lb = H(b[0] - c[0], b[1] - c[1]), d = min(.27, la * .48, lb * .48), A = [0, 1].map(j => c[j] + (a[j] - c[j]) / la * d), B = [0, 1].map(j => c[j] + (b[j] - c[j]) / lb * d); for (let t = 0; t <= 1.001; t += 1 / 6) L.push([0, 1].map(j => (1 - t) ** 2 * A[j] + 2 * t * (1 - t) * c[j] + t * t * B[j])); } L.push(P.at(-1));
    let n = 0; this.line = L.map((q, i) => [q[0], q[1], n += i ? H(q[0] - L[i - 1][0], q[1] - L[i - 1][1]) : 0]); this.len = n; this.dist = 0; this.path = path; return new Promise(r => { this.arrive = r; });
  }
  along(d) { const L = this.line; let i = 1; while (i < L.length - 1 && L[i][2] < d) i++; const a = L[i - 1], b = L[i], k = clamp((d - a[2]) / max(b[2] - a[2], 1e-5)); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; }
  stop() { this.path = []; this.arrive?.(false); this.arrive = null; }
  fit(p) { const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); this.tg.crouch = clamp((.74 - p.y) * .52, 0, .32); this.tg.lean = clamp((d - .36) * 1.25, 0, .62) * (p.y > 1.4 ? .15 : 1) + this.tg.crouch * 1.5; this.tg.tip = clamp((p.y - 1.5) * .5, 0, .075); }
  rest() { this.tg.crouch = this.tg.lean = this.tg.tip = 0; }
  /* Put a hand somewhere. ori: a name from ORI, [fingers, palm], or a function giving either, asked every frame.
     o.r: the radius of whatever the fingers close round, o.point / o.pinch: finger shapes, o.fl: [first, second] joint of all four, o.sp: how far they spread, o.wide: thumb out to the side,
     o.fix: keep the hand square instead of letting it follow the forearm, o.pole: which way the elbow points (left arm, mirrored),
     o.on: 'hips' | 'chest' | 'head': p and ori are in that part's own space (standing straight), so the hand stays on it whatever she does */
  aim(n, p, ori = 'down', f = .35, o = {}) { const H = this.hand[n], fn = typeof ori === 'function'; H.p = p; H.of = fn ? ori : null; H.q = oriQ(fn ? ori() : ori, n === 'L' ? 1 : -1); H.tw = 1; H.tf = f; H.o = o; return p; }
  free(n) { for (const k of n ? [n] : ['L', 'R']) { const H = this.hand[k], { on, pole, fix } = H.o || {}; H.tw = 0; H.tf = 0; H.o = { on, pole, fix }; } }
  let(n, p) { if (this.hand[n].p === p) this.free(n); }   // let go, unless the hand has been given something else to do since
  idleHand(n) { return !this.carry && !this.held.some(h => h.n === n); }
  // hand on hip: the palm over the side of the waist, fingers round the front, thumb behind, elbow out
  hip(n) { const s = n === 'L' ? 1 : -1; return this.aim(n, V(s * HIP.p[0], HIP.p[1], HIP.p[2]), HIP.o, 0, { on: 'hips', fl: HIP.fl, sp: .25, wide: 1, pole: HIP.pole }); }
  /* Hold something by its grip. The thing leads and the hand follows: give it a spot for its lip (h.at) and a tilt, and the arm works out the rest.
     o.grip: { x, y, z } where the fingers close, r how thick it is there, d how far the palm is from that point, az how much the hand may walk round it */
  hold(o, n, k = {}) { this.scene.add(o); const g = { x: 0, y: .05, z: 0, r: .04, az: .8, ...o.grip, ...k.grip }; g.d ??= g.r; const h = { o, n, g, G: V(g.x, g.y, g.z), lip: V(...(k.lip || o.lip || [0, 0, 0])), at: k.at || null, tilt: new THREE.Euler(...(k.tilt || [0, 0, 0])), Q: new THREE.Quaternion(), hq: new THREE.Quaternion(), c: V(), gz: 0, k: o.scale.x > .3 ? o.scale.x : 1 }; this.held.push(h); this.hand[n].o = {}; return h; }
  drop(o) { for (const h of this.held) if (h.o === o) { const H = this.hand[h.n]; if (H.T) { H.p = H.T.clone(); H.q = H.tq.clone(); H.of = null; H.yw = 0; H.o = { fix: 1 }; } } this.held = this.held.filter(h => h.o !== o); }

  /* ----- per frame ----- */
  update(dt) {
    this.t += dt; const t = this.t, B = this.b;
    // locomotion
    const v0 = this.speed; if (this.path.length) {
      const rem = this.len - this.dist, q = this.along(min(this.len, this.dist + .05 + this.speed * .17)), dx = q[0] - this.pos.x + this.off.x, dz = q[1] - this.pos.z + this.off.z; if (Math.hypot(dx, dz) > .045) this.tyaw = Math.atan2(dx, dz);
      const e = abs(this.ang(this.tyaw - this.yaw)), want = min(this.carry ? .98 : 1.22, sqrt(4.6 * max(rem, 0)) + .05) * clamp(1.75 - e * 1.3); this.speed += clamp(want - this.speed, -5.5 * dt, 2.8 * dt); this.dist += this.speed * dt; this.off.multiplyScalar(Math.exp(-9 * dt));
      const end = this.dist >= this.len - .004, c = this.along(end ? this.len : this.dist); this.pos.set(c[0] + this.off.x, 0, c[1] + this.off.z); if (end) { this.path = []; const r = this.arrive; this.arrive = null; r?.(true); }
    } else if (this.speed) { this.speed = max(0, this.speed - 8 * dt); this.pos.x += sin(this.yaw) * this.speed * dt; this.pos.z += cos(this.yaw) * this.speed * dt; }
    const dy = this.ang(this.tyaw - this.yaw); this.yawV = damp(this.yawV, clamp(dy * 6.5, -5, 5), 16, dt); this.yaw += this.yawV * dt; this.turn = damp(this.turn, clamp(abs(this.yawV) / 4.5), 9, dt); this.al = damp(this.al, clamp((this.speed - v0) / max(dt, 1e-3) * .02, -.05, .055), 7, dt);
    // stride length and step rate both grow with speed; the planted foot moves back exactly as fast as she moves forward
    const gs = this.speed + this.off.length() * 9, DU = .6; if (gs > .02 && this.walk < .06) this.phase = Math.floor(this.phase) + (this.yawV < 0 ? .11 : .61);
    const w = this.walk = damp(this.walk, clamp(gs / .95), 11, dt), A = w * lerp(.55, 1, clamp(gs / 1.15)), st = max(w, this.turn * .55 * (1 - w)), old = this.phase, rate = lerp(.80, 1.26, clamp(gs / 1.22)) * clamp(gs / .12) + this.turn * (1 - w) * 1.35 + .3 * w * (1 - clamp(gs / .12)); this.phase += dt * rate; if (this.onStep && st > .25 && Math.floor(old * 2 - .04) !== Math.floor(this.phase * 2 - .04)) this.onStep();
    const p = this.phase * 2 * PI, c1 = cos(p), br = sin(t * 1.9), idle = 1 - w, sh = sin(t * .62) * idle, s1 = sin(p - .25), bob = -cos(2 * p - .5) * A, bank = -this.yawV * gs * .010;
    this.crouch = damp(this.crouch, this.tg.crouch, 8, dt); this.lean = damp(this.lean, this.tg.lean, 8, dt); this.tip = damp(this.tip, this.tg.tip, 8, dt); this.cw = damp(this.cw, this.carry ? 1 : 0, 9, dt);
    const a = this.act ? this.act(t) : {}, g = (k, d = 0) => a[k] ?? d, hk = this.hk = damp(this.hk || 0, this.onHip ? idle : 0, 4.5, dt);
    // when a hand cannot get to its target the body goes after it: a shoulder first, then a bend from the hips, the knees, the toes
    const RE = this.re, E = RE.d; { let far = -1; const dir = V(); for (const n of ['L', 'R']) { const H = this.hand[n]; if (H.far === undefined || !(H.tw || this.held.some(h => h.n === n)) || H.tray) continue; far = max(far, H.far); dir.addScaledVector(H.fd, max(H.far + .06, .01)); }
      RE.m = far > -1 ? clamp(RE.m + clamp(far, -.25, .30) * 14 * dt, 0, .55) : damp(RE.m, 0, 9, dt); if (far > -1) RE.dir.lerp(dir.normalize(), 1 - Math.exp(-11 * dt)); E.lerp(V().copy(RE.dir).multiplyScalar(RE.m), 1 - Math.exp(-15 * dt)); }
    const bend = clamp(max(E.z, 0) * 2.7 + max(-E.y, 0) * .8, 0, 1.0), dip = clamp(-E.y * .9, 0, max(0, .42 - this.crouch)), rise = clamp(E.y * .55, 0, max(0, .085 - this.tip)), sideX = clamp(E.x, -.22, .22);
    this.root.position.set(this.pos.x, LG + this.hop + g('y'), this.pos.z); this.root.rotation.y = this.yaw + this.spin;
    B.hips.position.set(.017 * s1 * A + .012 * sh - .024 * hk + g('hx'), .792 + .004 * br * idle - this.crouch - dip - .0125 * A + .0165 * bob + this.tip + rise + g('hy'), -this.lean * .06 - this.crouch * .25 - dip * .22 + min(E.z * .25, .035)); B.hips.position.x += sideX * .35;
    B.hips.rotation.set(bend * .46 + this.lean * .18 + .018 * A + this.al * .5, -.085 * c1 * A + .03 * sh, .046 * s1 * A + bank + .022 * sh - .055 * hk + g('hz'));
    B.spine.rotation.set(bend * .34 + this.lean * .52 + .012 * br * idle + .012 * A + this.al * .6 + g('sx'), .055 * c1 * A + g('sy'), -.032 * s1 * A + bank * .5 - .018 * sh + .050 * hk - sideX * 1.1 + g('sz'));
    const hr = this.hand.R, hl = this.hand.L, tr = hr.w, tl = hl.w, yr = hr.T ? clamp((hr.T.y - this.root.position.y - .95) * 1.1, -.5, .8) * tr : 0, yl = hl.T ? clamp((hl.T.y - this.root.position.y - .95) * 1.1, -.5, .8) * tl : 0; this.rt = damp(this.rt || 0, (tr - tl) * (.13 + clamp(E.z * 1.6, 0, .30)), 7, dt); this.rz = damp(this.rz || 0, (yl - yr) * .085, 7, dt);
    B.chest.rotation.set(bend * .16 + this.lean * .40 + .018 * br * idle - .02 * this.cw, .085 * c1 * A + g('sy') * .8 + this.rt, -.022 * s1 * A - .012 * sh + .030 * hk + g('sz') + this.rz);
    // look at
    let ly = clamp(dy * .45, -.5, .5), lp = 0; if (this.look) { const q = V().copy(this.look).sub(this.root.position); const y = this.ang(Math.atan2(q.x, q.z) - this.yaw - this.spin); ly = abs(y) > 2.2 ? 0 : clamp(y, -1.05, 1.05); lp = clamp(-Math.atan2(q.y - 1.5, Math.hypot(q.x, q.z)), -.55, .55); }
    this.ly = damp(this.ly, ly, 5, dt); this.lp = damp(this.lp, lp, 5, dt); const yb = -(B.hips.rotation.y + B.spine.rotation.y + B.chest.rotation.y);
    B.neck.rotation.set(this.lp * .35 - this.lean * .30 - bend * .34 - .012 * A, (this.ly + yb) * .4, g('hr') * .4 - bank * .6); B.headB.rotation.set(this.lp * .65 - this.lean * .28 - bend * .30 - this.al * .7 - .010 * bob + .012 * sin(t * 1.9 + .8) * idle + g('hp'), (this.ly + yb) * .6 + g('hw'), .006 * s1 * A - bank * .6 + .035 * sin(t * .62 + .5) * idle - this.ly * .10 + g('hr'));
    // arms, forward kinematics
    const arm = (n, s) => { const sw = s * cos(p - .14), fw = .5 - .5 * s * cos(p - .5), H = B['ua' + n]; H.rotation.set((.27 * sw + .01) * A + .03 * br * idle + g('ax' + n), -s * .16 * fw * A + g('ay' + n), s * (.20 + .015 * br * idle) + s * g('az' + n)); B['fa' + n].rotation.set(-.40 + (.18 - .24 * fw) * A + g('el' + n), 0, -s * .06 + g('ez' + n)); B['ha' + n].rotation.set(.04 - .11 * s * cos(p - .9) * A + g('wx' + n), g('wy' + n), -s * .05 + g('wz' + n)); this.fingers(n, s, g('fi' + n), dt); }; arm('L', 1); arm('R', -1);
    this.root.updateMatrixWorld(true); const rq = this.root.getWorldQuaternion(new THREE.Quaternion());
    // legs
    const S0 = rate > .2 ? gs * DU / (2 * rate) : 0, foot = q => {
      q -= Math.floor(q); if (q < DU) { const s = q / DU; return [lerp(S0, -S0, s), 0, s < .17 ? -.30 * Math.pow(1 - s / .17, 1.5) : s > .5 ? .72 * Math.pow((s - .5) / .5, 1.8) : 0]; }
      const s = (q - DU) / (1 - DU), s2 = s * s, s3 = s2 * s, h = 3 * s2 - 2 * s3; return [lerp(-S0, S0, h) - 2 * S0 * (1 - DU) / DU * (s - 3 * s2 + 2 * s3), .048 * Math.pow(sin(PI * s), 1.6), .72 * (1 - h) + 1.1 * (s3 - 2 * s2 + s) - .30 * h];
    };
    const moving = gs > .03 || this.turn > .10, Y = this.yaw + this.spin, cY = cos(Y), sY = sin(Y), FP = this.fp, far = n => Math.hypot(FP[n].ox, FP[n].oz), first = far('L') > far('R') ? 'L' : 'R';
    for (const [n, s, o] of [['L', 1, 0], ['R', -1, .5]]) {
      // heel to flat to toe: the ankle swings around whichever end of the shoe is touching the floor
      const f = foot(this.phase + o), r = f[2] * st + this.tip * 9 + g('ft' + n), sr = sin(r), cr = cos(r), pv = r > 0 ? .10 : -.055, y = .092 * cr + pv * sr + f[1] * st + g('fy' + n), x = s * lerp(.098, .070, w) + g('fx' + n), z = f[0] + pv * (1 - cr) + .092 * sr + (1 - w) * s * .014 + g('fz' + n) - this.crouch * .1;
      // a foot carrying weight stays where it landed, whatever the body does above it; the error is walked off in the next swing
      const F = FP[n], x0 = s * lerp(.098, .070, w), wx = this.pos.x + x0 * cY + f[0] * sY, wz = this.pos.z - x0 * sY + f[0] * cY, ph = this.phase + o; let up = 0;
      if (moving && st > .12 && ph - Math.floor(ph) < DU) { if (!F.on) { F.on = 1; F.x = wx + F.ox; F.z = wz + F.oz; F.y = Y + F.oy; } F.ox = F.x - wx; F.oz = F.z - wz; const d = Math.hypot(F.ox, F.oz); if (d > .5) { F.ox = F.oz = F.oy = 0; F.on = 0; } else if (d > .15) { F.ox *= .15 / d; F.oz *= .15 / d; F.x = wx + F.ox; F.z = wz + F.oz; } F.oy = clamp(this.ang(F.y - Y), -.7, .7); F.y = Y + F.oy; }
      else { F.on = 0; const k = moving ? Math.exp(-13 * dt) : n === first || far(first) < .02 ? Math.exp(-10 * dt) : 1; if (!moving && k < 1) up = min(.028, far(n) * .4 + abs(F.oy) * .05); F.ox *= k; F.oz *= k; F.oy *= k; }
      const T = V(x, y - LG + up, z).applyMatrix4(this.root.matrixWorld); T.x += F.ox; T.z += F.oz; F.T = T; const pole = V(s * (.16 - .08 * w + this.crouch * 1.6 * g('kn', 1)), 0, 1).normalize().applyQuaternion(rq); this.ik(B['th' + n], B['sh' + n], B['ft' + n], T, pole, 1);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r, s * (.16 * (1 - w) + .09) + F.oy, 0, 'YXZ')); this.setWorldQ(B['ft' + n], rq.clone().multiply(q));
    }
    // arms, inverse kinematics
    // hems: the cloth trails the shin a little and settles, never so far that the leg would poke through
    for (const n of ['L', 'R']) {
      const M = this.hem[n], sb = B['sh' + n]; sb.updateMatrixWorld(true); const p = V(0, -.27, 0).applyMatrix4(sb.matrixWorld), iq = sb.getWorldQuaternion(new THREE.Quaternion()).invert(); if (!M.p || M.p.distanceTo(p) > .5) { M.p = p.clone(); M.a.set(0, 0, 0); M.v.set(0, 0, 0); }
      const u = V().subVectors(p, M.p).divideScalar(max(dt, 1e-3)).applyQuaternion(iq), hang = V(0, -1, 0).applyQuaternion(iq); M.p.copy(p); const tx = clamp(-u.x * .030 + hang.x * .035, -.028, .028), tz = clamp(-u.z * .030 + hang.z * .035, -.034, .034); for (let k = 0; k < 2; k++) { const h = dt / 2; M.v.x += ((tx - M.a.x) * 130 - M.v.x * 13) * h; M.v.z += ((tz - M.a.z) * 130 - M.v.z * 13) * h; M.a.x = clamp(M.a.x + M.v.x * h, -.032, .032); M.a.z = clamp(M.a.z + M.v.z * h, -.038, .038); }
      B['hm' + n].rotation.set(-M.a.z / .27, 0, M.a.x / .27); B['hm' + n].updateMatrixWorld(true);
    }
    const cq = this.carry; for (const [n, s] of [['L', 1], ['R', -1]]) {
      const H = this.hand[n], hd = this.held.find(h => h.n === n), o = H.o || {}, w0 = max(H.w, H.tray ? this.cw : 0); let W = H.w = damp(H.w, H.tw, 11, dt), T = H.p && (typeof H.p === 'function' ? H.p() : H.p), q = H.q, bq = rq, roll = 0; const tray = H.tray = this.cw > .02 && H.tw < .5;
      if (tray) { W = max(W, this.cw); this.cl = cq || this.cl; T = V(s * this.cl.hw, this.cl.y + (this.cl.dy || 0) - .004 + .006 * bob, this.cl.z).applyMatrix4(this.root.matrixWorld); q = oriQ(this.cl.ori || 'in', s); }
      // the hand carries on in the line of the forearm as far as the job allows
      const fa = w0 > .1 && H.D ? H.D : B['ha' + n].getWorldPosition(V()).sub(B['fa' + n].getWorldPosition(V())).normalize().applyQuaternion(rq.clone().invert()), fy = clamp(Math.hypot(fa.x, fa.z) * 2.2 - .5) * clamp(Math.atan2(fa.x, max(fa.z, .08)), -.8, .8);
      if (hd) { // work back from where the lip should be to where the palm has to go
        const G = hd.g; hd.gz = damp(hd.gz, fy * G.az * .7, 7, dt); hd.Q.setFromEuler(hd.tilt); hd.hq.setFromAxisAngle(V(0, 1, 0), hd.gz).multiply(oriQ(G.cup ? 'up' : G.pin ? 'down' : 'in', s)); G.pin ? hd.c.set(-s * .060, -.110, .026) : hd.c.set(-s * (G.d + PH - .002), PC, 0); q = hd.Q.clone().multiply(hd.hq); roll = clamp(abs(hd.tilt.z) / 1.5);
        const A = typeof hd.at === 'function' ? hd.at() : hd.at; if (A) T = V(0, -.075, 0).sub(hd.c).applyQuaternion(hd.hq).add(V().subVectors(hd.G, hd.lip).multiplyScalar(hd.k)).applyQuaternion(hd.Q).applyQuaternion(rq).add(A);
      } else if (!tray) {
        if (H.of) q = oriQ(H.of(), s); if (o.on && T) { const [nd, at] = this.frames[o.on]; T = V().copy(T).sub(at).applyMatrix4(nd.matrixWorld); bq = nd.getWorldQuaternion(new THREE.Quaternion()); }
        H.yw = damp(H.yw, o.fix || o.on ? 0 : fy * .6, 8, dt); q = HQ.setFromAxisAngle(V(0, 1, 0), H.yw).clone().multiply(q);
      }
      if (T) { // a hand that is already up travels to its next job instead of jumping there
        const src = hd || (tray ? this.cl : H.p); let wq = bq.clone().multiply(q); H.T0 = T; if (src !== H.src) { H.src = src; H.bl = 1; if (w0 > .15 && H.lT) { H.fT = H.lT; H.fq = H.tq; H.bl = 0; H.bd = clamp(.12 + this.root.localToWorld(H.lT.clone()).distanceTo(T) * .5, .12, .32); } }
        if (H.bl < 1) { H.bl = min(1, H.bl + dt / H.bd); const e = sstep(0, 1, H.bl); T = this.root.localToWorld(H.fT.clone()).lerp(T, e); wq = rq.clone().multiply(H.fq).slerp(wq, e); }
        // no wrist folds back further than a wrist can: past that the fingers dip towards the line of the forearm, round the point they touch
        { const D = fa.clone().applyQuaternion(rq), F = V(0, -1, 0).applyQuaternion(wq), ex = hd || tray || o.fix || w0 < .1 ? 0 : max(0, Math.acos(clamp(F.dot(D), -1, 1)) - 1.02); H.dip = damp(H.dip || 0, clamp((H.dip || 0) + ex * .5 - (ex ? 0 : .05), 0, .9), 14, dt); if (H.dip > .004) { const ax = V().crossVectors(F, D); if (ax.lengthSq() > 1e-4) wq = new THREE.Quaternion().setFromAxisAngle(ax.normalize(), H.dip).multiply(wq); } }
        H.T = T; H.lT = this.root.worldToLocal(T.clone()); H.tq = rq.clone().invert().multiply(wq);
        const ua = B['ua' + n], fd = V(0, .075, 0).applyQuaternion(bq.clone().multiply(q)).add(H.T0).sub(ua.getWorldPosition(V())), len = fd.length(); H.far = len - .418; H.fd = fd.divideScalar(len).applyQuaternion(rq.clone().invert());
        const cl = clamp((H.far + .05) / .06) * e01(W), go = V(H.fd.x * .4, max(H.fd.y, -.2) * .8, max(H.fd.z, 0)).multiplyScalar(.042 * cl).applyQuaternion(B.chest.quaternion.clone().premultiply(B.spine.quaternion).premultiply(B.hips.quaternion).invert()); ua.position.lerp(V(s * SH, SY - 1.06, 0).add(go), 1 - Math.exp(-14 * dt)); ua.updateMatrixWorld(true);
        const pl = (hd?.g.cup ? V(s * .22, -1, -.22) : o.pole && !tray && !hd ? V(s * o.pole[0], o.pole[1], o.pole[2]) : V(s * lerp(.62, 1.05, roll), lerp(-.62, .10, roll), lerp(-.5, -.25, roll))).normalize(); H.pl = H.pl && w0 > .15 ? H.pl.lerp(pl, 1 - Math.exp(-12 * dt)) : pl;
        if (W >= .004) {
          const u = B['ua' + n], l = B['fa' + n], h = B['ha' + n], q0 = u.quaternion.clone(), q1 = l.quaternion.clone(), q2 = h.quaternion.clone(), wrist = V(0, .075, 0).applyQuaternion(wq).add(T);
          this.ik(u, l, h, wrist, H.pl.clone().normalize().applyQuaternion(rq), -1); this.setWorldQ(h, wq); H.D = h.getWorldPosition(V()).sub(l.getWorldPosition(V())).normalize().applyQuaternion(rq.clone().invert()); const e = sstep(0, 1, W); u.quaternion.copy(q0.slerp(u.quaternion, e)); l.quaternion.copy(q1.slerp(l.quaternion, e)); h.quaternion.copy(q2.slerp(h.quaternion, e));
        }
      }
      const hq = B['ha' + n].quaternion; let tw = 2 * Math.atan2(hq.y, hq.w); tw = this.ang(tw); B['tw' + n].rotation.y = tw * .55; B['ua' + n].updateMatrixWorld(true);
    }
    // soft contact shadows: tight and dark under a planted foot, wide and faint under a lifted one
    this.root.updateMatrixWorld(true); [['L', 0], ['R', 1]].forEach(([n, i]) => { const m = this.blobs[i], p = V(0, -.06, .04).applyMatrix4(B['ft' + n].matrixWorld), k = clamp(1 - (p.y - .02) * 7), z = V(0, 0, 1).applyQuaternion(B['ft' + n].getWorldQuaternion(new THREE.Quaternion())); m.position.set(p.x, .0145, p.z); m.rotation.y = Math.atan2(z.x, z.z); m.scale.set(.095 + .05 * (1 - k), 1, .155 + .05 * (1 - k)); m.material.uniforms.k.value = .55 * k; m.visible = this.root.visible && k > .02; }); { const m = this.blobs[2]; m.position.set(this.root.position.x, .0135, this.root.position.z + .01); m.scale.set(.30, 1, .24); m.material.uniforms.k.value = .26 * clamp(1 - this.root.position.y * 1.5); m.visible = this.root.visible && !this.noBlob; }
    // things in hand
    this.vel.subVectors(this.root.position, this.pv).divideScalar(max(dt, 1e-3)); this.pv.copy(this.root.position); const lv = this.vel.clone().applyQuaternion(rq.clone().invert()); this.sway.lerp(V(clamp(lv.z * .05, -.1, .1), 0, clamp(-lv.x * .05, -.1, .1) + .03 * s1 * w), 1 - Math.exp(-6 * dt));
    for (const h of this.held) { const hb = B['ha' + h.n]; h.o.quaternion.copy(hb.getWorldQuaternion(new THREE.Quaternion())).multiply(h.hq.clone().invert()); h.o.position.copy(h.c).applyMatrix4(hb.matrixWorld).sub(h.G.clone().multiply(h.o.scale).applyQuaternion(h.o.quaternion)); h.o.updateMatrixWorld(true); }
    if (this.carry) { const o = this.carry.o; o.position.set(0, this.carry.y + .006 * bob, this.carry.z).applyMatrix4(this.root.matrixWorld); if (this.cw < .98 && this.carry.from) o.position.lerpVectors(this.carry.from, o.position, sstep(0, 1, this.cw)); o.quaternion.copy(rq).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.sway.x, 0, this.sway.z))); }
    // colliders for cloth and curls
    const N = this.headCol.concat(this.cloth.cols); for (const c of N) { c.a0 ||= V(); c.b0 ||= V(); c.a1 ||= V(); c.b1 ||= V(); c.a0.copy(c.a1); c.b0.copy(c.b1); } const cp = (v, n, x = 0, y = 0, z = 0) => v.set(x, y, z).applyMatrix4(B[n].matrixWorld), K = this.cloth.cols; ['L', 'R'].forEach((n, i) => { cp(K[i * 2].a1, 'th' + n); cp(K[i * 2].b1, 'sh' + n); cp(K[i * 2 + 1].a1, 'sh' + n); cp(K[i * 2 + 1].b1, 'ft' + n, 0, .05, 0); }); cp(K[4].a1, 'hips', -.03, .0, 0); cp(K[4].b1, 'hips', .03, .0, 0);
    this.headCol[0].a1.set(0, -.012, -.012).applyMatrix4(this.hc.matrixWorld); this.headCol[0].b1.copy(this.headCol[0].a1); this.headCol[2].a1.set(0, -.024, .034).applyMatrix4(this.hc.matrixWorld); this.headCol[2].b1.copy(this.headCol[2].a1); cp(this.headCol[1].a1, 'chest', -.15, .092, 0); cp(this.headCol[1].b1, 'chest', .15, .092, 0);
    const R0 = this.rp.clone(), R1 = this.root.position, y0 = this.ry, y1 = this.yaw + this.spin, cut = !this.warm || R0.distanceTo(R1) > .4 || abs(this.ang(y1 - y0)) > 2.5; this.warm = true; this.rp.copy(R1); this.ry = y1; this.aH.push(cut); this.aB.push(cut);
    if (cut) { R0.copy(R1); for (const c of N) { c.a0.copy(c.a1); c.b0.copy(c.b1); } this.cloth.init = false; this.puff.init = false; for (const g of [this.curls, this.bow, this.ties]) for (const q of g.s) q.init = false; }
    const n = clamp(Math.round(dt * 120), 1, 6), h = dt / n, F = V(), G = V(), dY = cut ? 0 : this.ang(y1 - y0) / n; for (let i = 1; i <= n; i++) {
      this.ride.set(F.lerpVectors(R0, R1, (i - 1) / n), G.lerpVectors(R0, R1, i / n), dY); this.aH.at(i / n); this.aB.at(i / n); for (const c of N) { c.A.lerpVectors(c.a0, c.a1, i / n); c.B.lerpVectors(c.b0, c.b1, i / n); }
      const H = this.hride, hd = V().subVectors(this.aH.p, this.hp), sx = cos(y1), sz = -sin(y1), sd = ((hd.x - G.x + F.x) * sx + (hd.z - G.z + F.z) * sz) * SWAY; this.hp.copy(this.aH.p); H.set(F, G, dY); if (i > 1 || !cut) { H.d.x -= sx * sd; H.d.z -= sz * sd; H.d.y += hd.y * BOB; }
      this.puff.step(h, H); this.pa.m.compose(this.puff.p, this.puff.Q, V(1, 1, 1)); this.pa.q = this.puff.Q; this.curls.step(h, H); this.bow.step(h, H); this.ties.step(h, this.ride); this.cloth.step(h, t, this.ride);
    } this.puff.write(); this.cloth.write();
    U.uWho.value.copy(this.root.position); this.express(dt);
  }
  // each finger closes a beat after the one before it, index first
  fingers(n, s, x, dt) {
    const H = this.hand[n], B = this.b, hd = this.held.find(h => h.n === n), o = H.o || {}, r = hd ? hd.g.pin ? undefined : hd.g.r : o.r; H.f = damp(H.f, H.tf || 0, 12, dt); const f = H.f + x, W = r !== undefined ? wrap(r) : null, pt = o.point, pn = o.pinch || hd?.g.pin;
    for (let k = 0; k < 4; k++) {
      const j = 3 - k; let a = .16 + .055 * j + f * (.92 + .10 * j), b = .26 + .05 * j + f * (1.20 + .06 * j); { const m = (1 - clamp(f * 2)) * .055 * sin(this.t * (.7 + .13 * k) + k * 1.4 + s); a += m; b += m * 1.3; } if (W) [a, b] = W[k]; if (o.fl && !hd) { [a, b] = o.fl; a += .02 * j; b += .02 * j; } if (pt) [a, b] = k === 3 ? [.05, .10] : [1.25, 1.45]; if (pn) [a, b] = k === 3 ? [.86, .62] : k === 2 ? [.98, .72] : [.70 - .1 * j, .62];
      const q = H.a[k], e = 15 - 2.2 * j; q[0] = damp(q[0], clamp(a, -.12, 1.65), e, dt); q[1] = damp(q[1], clamp(b, 0, 1.7), e, dt); const sp = H.sp = damp(H.sp ?? .4, o.sp ?? clamp(1 - q[0] * 1.3) * .5, 12, dt / 4); B['f' + n + k].rotation.set((k - 1.5) * -.10 * sp, 0, -s * q[0], 'ZXY'); B['g' + n + k].rotation.set(0, 0, -s * q[1]);
    }
    H.th = damp(H.th, W || pt || pn ? 1 : clamp(.10 + f * .95), 12, dt); H.to = damp(H.to, W ? clamp((r - .008) / .045) : pn ? .10 : .25, 12, dt); H.wd = damp(H.wd || 0, o.wide && !hd ? o.wide : 0, 12, dt); const [A, Bd] = thumbDir(s, H.th, H.to); if (H.wd > .01) { A.lerp(V(-s * .10, -.36, .93), H.wd).normalize(); Bd.lerp(V(-s * .22, -.80, .56), H.wd).normalize(); } const qa = new THREE.Quaternion().setFromUnitVectors(DN, A); B['t' + n].quaternion.copy(qa); B['u' + n].quaternion.setFromUnitVectors(DN, Bd.applyQuaternion(qa.clone().invert()));
  }
  ang(a) { return a - Math.round(a / (2 * PI)) * 2 * PI; }
  setWorldQ(b, q) { b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); b.updateMatrixWorld(true); }
  ik(u, l, e, T, pole, sg) {
    const a = u.getWorldPosition(V()), la = l.position.length(), lb = e.position.length(), d = V().subVectors(T, a), L = clamp(d.length(), .06, la + lb - .0015); d.normalize();
    const x = sg > 0 ? V().crossVectors(pole, d) : V().crossVectors(d, pole); x.normalize(); const pp = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), ca = clamp((la * la + L * L - lb * lb) / (2 * la * L), -1, 1), k = d.clone().multiplyScalar(ca).addScaledVector(pp, sqrt(1 - ca * ca)), m = d.clone().multiplyScalar(L).addScaledVector(k, -la).normalize();
    const set = (b, D) => { const Y = D.clone().negate(), Z = V().crossVectors(x, Y).normalize(), X = V().crossVectors(Y, Z); this.setWorldQ(b, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z))); }; set(u, k); set(l, m);
  }
  express(dt) {
    const f = this.face, fresh = this.mood !== this.felt, M = MOOD[this.mood] || MOOD.smile, turn = first => { const l = (first ? M.m.slice(0, M.f || 1) : M.m).filter(m => m !== this.lips); if (l.length) this.lips = l[Math.random() * l.length | 0]; this.lipT = 2.4 + Math.random() * 2.6; };
    if (fresh) { this.felt = this.mood; this.beamT = 0; turn(1); if (this.bt > .6) this.nextBlink = min(this.nextBlink, .12); }
    for (const n of ['brow', 'browA', 'tilt', 'blush', 'lid', 'wide']) f[n] = damp(f[n], M[n] ?? 0, 14, dt);
    // the mouth: shaped by the letters while she talks, and by her mood the rest of the time
    let to = MOUTH[this.lips], speed = 13; if (this.talk > 0) { this.talk -= dt; this.sayT = (this.sayT || 0) - dt; if (this.sayT <= 0 || !this.vis) { this.sayT = .125; const at = this.words.length - this.talk * 34; this.vis = speak(at >= 0 && this.words ? this.words.slice(at, at + 4) : 'laoa'[Math.random() * 4 | 0], this.vis); } to = MOUTH[this.vis]; speed = 24; if (this.talk <= 0) { this.words = ''; this.vis = ''; turn(1); } } else if ((this.lipT -= dt) < 0) turn();
    const feel = MOUTH[M.m[0]][1], talks = speed > 20; MK.forEach((n, i) => { f['m' + n] = damp(f['m' + n], to[i] + (talks && n === 'c' ? .45 * (feel - .4) : 0), speed, dt); });
    // laughing eyes close for a moment and open again, so she blinks when she is happy too
    this.beamT = (this.beamT || 0) + dt; const shut = M.happy && this.beamT % 4.4 < 1.5; f.happy = damp(f.happy, shut ? 1 : 0, 18, dt); f.squint = damp(f.squint, M.happy ? 1 : 0, 10, dt);
    // a blink: down fast, shut for a moment, up more slowly
    this.nextBlink -= dt; this.bt += dt; if (this.nextBlink < 0) { this.bt = 0; this.nextBlink = Math.random() < .2 ? .42 : 1.9 + Math.random() * 2.7; } const q = this.bt; f.blinkL = f.blinkR = q < .08 ? sstep(0, .08, q) : q < .14 ? 1 : 1 - sstep(.14, .32, q);
    this.sacT = (this.sacT ?? 1) - dt; if (this.sacT < 0) { this.sacT = .7 + Math.random() * 2.2; const z = this.look || this.speed > .1 ? .08 : .34; this.sx = Math.random() < .35 ? 0 : (Math.random() - .5) * 2 * z; this.sy = (Math.random() - .5) * z; }
    f.gx = damp(f.gx, clamp((M.gx ?? 0) + this.ly * .9 + (this.sx || 0), -1, 1), 16, dt); f.gy = damp(f.gy, clamp((M.gy ?? 0) - this.lp * 1.2 + (this.sy || 0), -1, 1), 16, dt);
    const key = Object.values(f).map(v => Math.round(v * 32)).join(); if (key !== this.fkey) { this.fkey = key; paintFace(this.ftex.ctx, f); this.ftex.needsUpdate = true; }
  }
}
