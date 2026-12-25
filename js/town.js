// The round: the wall map as a real little town. Streets, river, houses, neighbours, and Clove's bike.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, clamp, lerp, damp, sstep, rng, smin, smax, sph, ell, cap, sdfGeo, sweep, box, lathe, ball, cyl, Batch, part, canvasTex } from './geo.js';
import { toon, ink } from './toon.js';
import { paint } from './flavours.js';
import { K as FOOT, errand, grocery, shopSign } from './market.js';
import { stroll, paintPot, BIKE } from './stroll.js';

const { sin, cos, PI, abs, min, max, hypot, atan2, sqrt } = Math, OZ = 100, Q = PI / 2;   // the town stands 100 m behind the bakery, out of sight
const wrap = a => atan2(sin(a), cos(a));

/* ---------- the plan: shared by the wall map, the pocket map and the town itself ---------- */
const N = { A1: [-13.2, -8.6], B1: [-4.6, -9.4], C1: [4.6, -8.8], D1: [13.2, -9.6], A2: [-12.6, -.2], B2: [-4.2, .6], C2: [4.8, -.4], D2: [12.8, .5], A3: [-13.4, 8.6], B3: [-4.8, 9.3], C3: [4.4, 8.4], D3: [13, 9.2] };
const E = 'A1B1 B1C1 C1D1 A2B2 B2C2 C2D2 A3B3 B3C3 C3D3 A1A2 A2A3 B1B2 B2B3 C1C2 C2C3 D1D2 D2D3'.split(' ').map(s => [s.slice(0, 2), s.slice(2)]);
const STUB = [['A1', [-27, -7.6]], ['D2', [27, 1.6]], ['B3', [-5.4, 24]], ['C1', [5.2, -24]], ['A3', [-27, 9.8]]];   // roads that leave town
const RIVER = [[-27, -3.2], [-17, -4.4], [-9, -5.2], [-1, -4.8], [5, -5], [7.4, -4], [8.2, -1], [8, 2], [7.5, 5], [7.5, 9], [7.2, 14], [7.6, 26]], river = new THREE.CatmullRomCurve3(RIVER.map(p => V(p[0], 0, p[1])));
const PAVE = 1.65, ROAD = 1.16, LIM = 1.26, MW = 34, MH = 24.9, MZ = 1.7;
const onRoad = (a, b, x) => { const [ax, az] = N[a], [bx, bz] = N[b], t = (x - ax) / (bx - ax); return [lerp(az, bz, t), -atan2(bz - az, bx - ax)]; };
const lot = (a, b, x, o) => { const [z, ry] = onRoad(a, b, x), d = o.d || 2; return { x, z: z - PAVE - .22 - d / 2, ry, rz: z, w: 2.4, h: 1.85, d, ...o }; };
// walls, roof, door
const HOMES = [
  lot('A1', 'B1', -7.7, { c: '#f7d9a6', r: '#d8552b', dc: '#417048', stop: 0, front: 1 }), lot('A3', 'B3', -10.3, { c: '#a9d3c6', r: '#8d4a34', dc: '#f4631d', stop: 1 }), lot('C3', 'D3', 10.1, { c: '#f3b69b', r: '#5b7f86', dc: '#c94406', stop: 2, front: 1 }), lot('C1', 'D1', 10.1, { c: '#fbeecf', r: '#e08a2e', dc: '#3f7f86', stop: 3 }),
  lot('A1', 'B1', -10.4, { c: '#bfd8a8', r: '#9c5038', dc: '#8a4a2a' }), lot('C1', 'D1', 7.6, { c: '#e9a07c', r: '#6d5148', dc: '#f7d58a', front: 1 }), lot('A3', 'B3', -7.8, { c: '#f8e6c6', r: '#d8552b', dc: '#5b7f86', front: 1 }), lot('B1', 'C1', 1.5, { c: '#9fcabf', r: '#d9772f', dc: '#8a3a1c', h: 2.0, w: 2.6 }),
  { x: -17.2, z: -4.9, ry: Q, w: 2.4, h: 1.8, d: 2, c: '#f3c08e', r: '#8d4a34', dc: '#417048' }, { x: -17.3, z: 4.2, ry: Q, w: 2.5, h: 1.9, d: 2, c: '#fbeecf', r: '#d8552b', dc: '#5b7f86', front: 1 }, { x: 16.9, z: -4.6, ry: -Q, w: 2.4, h: 1.9, d: 2, c: '#a9d3c6', r: '#9c5038', dc: '#d8552b' }, { x: 16.9, z: 5.2, ry: -Q, w: 2.4, h: 1.8, d: 2, c: '#f7d9a6', r: '#6d5148', dc: '#417048' },
];
const SHOP = lot('B2', 'C2', .3, { w: 3.5, h: 2.35, d: 2.1 }), GROCER = lot('A2', 'B2', -7.75, { w: 3.3, h: 3.0, d: 2.0, r: '#4f8f5e' }), TOWER = lot('B1', 'C1', -1.5, { w: 1.5, h: 3.3, d: 1.5 });
export const STOPS = HOMES.slice(0, 4).map(h => ({ x: h.x, z: h.rz }));
export const mapAt = (x, z) => [(x + MW / 2) / MW, (z + MZ + MH / 2) / MH];

export function drawMap(x, w, h) {
  const X = v => (v + MW / 2) / MW * w, Z = v => (v + MZ + MH / 2) / MH * h, u = w / MW, line = (P, c, k) => { x.strokeStyle = c; x.lineWidth = k * u; x.lineJoin = x.lineCap = 'round'; x.beginPath(); P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p[0]), Z(p[1]))); x.stroke(); }, blob = (a, b, c, d, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(X(a), Z(b), c * u, d * u, .1, 0, 7); x.fill(); };
  x.fillStyle = '#fcedd8'; x.fillRect(0, 0, w, h); for (const a of [[-8.6, 4.2, 3.1, 1.9], [.1, 4.6, 3.2, 2.6], [15.6, 1, 1.6, 6], [-15.8, 0, 1.4, 9], [2, -11.7, 9, 1.4]]) blob(...a, '#cfe3bd');
  line(river.getPoints(60).map(p => [p.x, p.z]), '#a5d6e0', 2.2); const roads = [...E.map(([a, b]) => [N[a], N[b]]), ...STUB.map(([a, b]) => [N[a], b])]; for (const r of roads) line(r, '#d3a876', 1.5); for (const r of roads) line(r, '#f3dbb0', 1.16);
  for (const q of [...HOMES, GROCER, TOWER]) { x.save(); x.translate(X(q.x), Z(q.z)); x.rotate(-q.ry); x.fillStyle = q.r || '#c98a58'; x.beginPath(); x.roundRect(-q.w / 2 * u * .86, -q.d / 2 * u * .8, q.w * u * .86, q.d * u * .8, .18 * u); x.fill(); x.restore(); }
  x.fillStyle = '#e8452c'; x.beginPath(); x.ellipse(X(GROCER.x), Z(GROCER.z + .06), .40 * u, .46 * u, 0, 0, 7); x.fill(); x.fillStyle = '#cfe89a'; x.beginPath(); x.ellipse(X(GROCER.x), Z(GROCER.z - .36), .34 * u, .15 * u, 0, 0, 7); x.fill();
  x.fillStyle = '#2f7568'; x.beginPath(); x.roundRect(X(SHOP.x - 1.6), Z(SHOP.z - .9), 3.2 * u, 1.7 * u, .2 * u); x.fill(); x.strokeStyle = '#fff1da'; x.lineWidth = .17 * u; x.beginPath(); for (let i = 0; i < 44; i++) { const a = i * .3, r = i * .0145 * u; x.lineTo(X(SHOP.x) + cos(a) * r, Z(SHOP.z) + sin(a) * r); } x.stroke();
}

/* ---------- streets: finding the way ---------- */
const near = (x, z) => { let b = null; for (const e of E) { const [ax, az] = N[e[0]], [bx, bz] = N[e[1]], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), px = ax + dx * t, pz = az + dz * t, d = hypot(x - px, z - pz); if (!b || d < b.d) b = { d, px, pz, e }; } return b; };
const keep = (x, z, l = 1.05) => { const n = near(x, z); return n.d <= l ? [x, z] : [n.px + (x - n.px) / n.d * l, n.pz + (z - n.pz) / n.d * l]; };
const clear = (a, b) => { const n = Math.ceil(hypot(b[0] - a[0], b[1] - a[1]) / .3); for (let i = 1; i < n; i++) if (near(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)).d > LIM + .06) return false; return true; };
const D = {}, VIA = {}; for (const a in N) { D[a] = {}; VIA[a] = {}; for (const b in N) D[a][b] = a === b ? 0 : 1e9; } for (const [a, b] of E) { D[a][b] = D[b][a] = hypot(N[a][0] - N[b][0], N[a][1] - N[b][1]); } for (const k in N) for (const a in N) for (const b in N) if (D[a][k] + D[k][b] < D[a][b] - 1e-6) { D[a][b] = D[a][k] + D[k][b]; VIA[a][b] = k; }
const nodes = (a, b) => VIA[a][b] ? [...nodes(a, VIA[a][b]), ...nodes(VIA[a][b], b).slice(1)] : a === b ? [a] : [a, b];
// the next point to ride at, and how far it is all the way
function way(p, t) {
  const L = (a, b) => hypot(a[0] - b[0], a[1] - b[1]); if (clear(p, t)) return { to: t, len: L(p, t) };
  const a = near(...p).e, b = near(...t).e; let best = null; for (const m of a) for (const n of b) { const l = L(p, N[m]) + D[m][n] + L(N[n], t); if (!best || l < best.len) best = { len: l, m, n }; }
  const w = [...nodes(best.m, best.n).map(n => N[n]), t]; let i = w.length - 1; while (i > 0 && !clear(p, w[i])) i--; return { to: w[i], len: best.len };
}

/* ---------- small builders ---------- */
const b1 = (w, h, d, r = .03) => box(w, h, d, r, 1), sub = (B, b, p, ry = 0, s = 1) => { const M = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(s, s, s)); for (const g of b.l) { g.applyMatrix4(M); B.l.push(g); } };
const dark = (c, k = .82) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
const prism = (w, h, d) => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
function flat(list, y, color) { // ground shapes: capsules [ax,az,bx,bz,half] and ellipses [x,z,rx,rz,angle]
  const P = [], tri = (a, b, c) => { const s = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]); for (const q of s > 0 ? [a, b, c] : [a, c, b]) P.push(q[0], y, q[1]); }, fan = (x, z, rx, rz, r = 0, n = 26) => { const q = i => { const a = i / n * PI * 2, u = cos(a) * rx, v = sin(a) * rz; return [x + u * cos(r) - v * sin(r), z + u * sin(r) + v * cos(r)]; }; for (let i = 0; i < n; i++) tri([x, z], q(i), q(i + 1)); };
  for (const s of list) { if (s.fan) { tri(...s.fan); continue; } if (s.e) { fan(...s.e); continue; } if (s.q) { tri(s.q[0], s.q[1], s.q[2]); tri(s.q[0], s.q[2], s.q[3]); continue; } const [ax, az, bx, bz, h] = s, l = hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * h, nz = (bx - ax) / l * h; tri([ax + nx, az + nz], [ax - nx, az - nz], [bx - nx, bz - nz]); tri([ax + nx, az + nz], [bx - nx, bz - nz], [bx + nx, bz + nz]); fan(ax, az, h, h); fan(bx, bz, h, h); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const m = new THREE.Mesh(g, toon({ color })); m.receiveShadow = true; return m;
}
class Many { // instances with an outline
  constructor(geo, n, o = {}) { this.m = [toon({ color: '#fff', vc: o.vc, ...o }), ...(o.outline === false ? [] : [ink({ color: '#fff', vc: o.vc })])].map((mt, i) => { const q = new THREE.InstancedMesh(geo, mt, n); q.frustumCulled = false; q.castShadow = !i && o.cast !== false; q.receiveShadow = true; for (let k = 0; k < n; k++) q.setColorAt(k, new THREE.Color('#fff')); return q; }); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(0, 0, 0, 'YXZ'); this.S = V(); this.P = V(); this.n = 0; this.who = []; }
  set(i, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) { this.M.compose(this.P.set(x, y, z), this.Q.setFromEuler(this.E.set(rx, ry, rz)), typeof s === 'number' ? this.S.setScalar(max(s, 1e-4)) : this.S.set(...s)); for (const q of this.m) { q.setMatrixAt(i, this.M); q.instanceMatrix.needsUpdate = true; } }
  // for things all over town: put() only what the camera can see, then done()
  put(i, ...a) { const k = this.n++; if (this.who[k] !== i) { this.who[k] = i; for (const q of this.m) { this.hue ||= q.instanceColor.array.slice(); q.instanceColor.array.set(this.hue.subarray(i * 3, i * 3 + 3), k * 3); q.instanceColor.needsUpdate = true; } } this.set(k, ...a); }
  done() { for (const q of this.m) q.count = this.n; this.n = 0; }
  col(i, c) { for (const q of this.m) { q.setColorAt(i, new THREE.Color(c)); q.instanceColor.needsUpdate = true; } }
}
function roofed(b, len, span, y, c, turn) { // two tiled slopes; the ridge runs along x, or along z when turned
  const R = new Batch(), D = span / 2 + .20, H = D * .86, L = hypot(D, H) + .05, a = atan2(H, D), l = len + .34, u = [cos(a), sin(a)]; for (const s of [1, -1]) { R.add(b1(l, .11, L, .035), c, [0, H / 2 + .02, s * D / 2], [s * a, 0, 0]); for (let i = 1; i < 4; i++) { const k = i / 4 * L; R.add(b1(l + .02, .04, .05, .012), dark(c, .84), [0, H - k * u[1] + .07 * u[0] + .02, s * (k * u[0] + .07 * u[1])], [s * a, 0, 0], 1, { ol: .35 }); } }
  R.add(b1(l + .06, .10, .14, .04), dark(c, .9), [0, H + .06, 0]); const G = new Batch(); sub(G, R, [0, y - .06, 0], turn ? Q : 0); for (const g of G.l) b.l.push(g); return H;
}
const pane = (b, x, y, z, w, h, o = {}) => { const F = '#fff3df'; b.add(b1(w + .13, h + .13, .07), F, [x, y, z]).add(b1(w, h, .08, .012), o.lit ? '#ffe39a' : '#a9dbe2', [x, y, z + .01], [0, 0, 0], 1, { ol: .4 }).add(b1(.035, h, .1, .01), F, [x, y, z + .01], [0, 0, 0], 1, { ol: .3 }).add(b1(w, .035, .1, .01), F, [x, y + h * .12, z + .01], [0, 0, 0], 1, { ol: .3 }).add(b1(w + .22, .055, .17), F, [x, y - h / 2 - .07, z + .05]); if (o.shut) for (const s of [-1, 1]) b.add(b1(w * .40, h + .08, .05), o.shut, [x + s * (w * .72 + .06), y, z]).add(b1(w * .26, h * .34, .06, .01), dark(o.shut, 1.18), [x + s * (w * .72 + .06), y + h * .2, z + .006], [0, 0, 0], 1, { ol: .3 }); if (o.box) { b.add(b1(w + .16, .12, .16), '#a2603a', [x, y - h / 2 - .02, z + .13]); for (let i = 0; i < 4; i++) b.add(ball(.065, 8), i % 2 ? o.box : '#6fae62', [x - w / 2 + (i + .5) * w / 4, y - h / 2 + .07, z + .14]); } };
function home(o) {
  const b = new Batch(), { w, h, d, c, r } = o, f = d / 2, dx = o.front ? -w * .22 : w * .24, H = o.front ? (w / 2 + .2) * .86 : 0;
  b.add(b1(w + .12, .2, d + .12), '#cfa57c', [0, .1, 0]).add(b1(w, h, d, .05), c, [0, h / 2, 0]); const hr = roofed(b, o.front ? d : w, o.front ? w : d, h, r, o.front); b.add(prism(o.front ? w - .02 : d - .02, hr - .10, (o.front ? d : w) - .02), c, [0, h - .02, 0], [0, o.front ? 0 : Q, 0]);
  b.add(b1(.66, 1.32, .08), '#fff3df', [dx, .74, f + .01]).add(b1(.98, .10, .34), '#e6c69c', [dx, .05, f + .22]).add(b1(.60, .03, .30, .012), '#c06a3a', [dx, .115, f + .24], [0, 0, 0], 1, { ol: .5 }).add(b1(.5, 1.16, .03), '#5a3a2c', [dx, .70, f + .045], [0, 0, 0], 1, { ol: .3 }); if (o.stop === undefined) b.add(b1(.52, 1.18, .07), o.dc, [dx, .70, f + .05]).add(b1(.34, .36, .08, .02), '#ffe39a', [dx, .98, f + .055], [0, 0, 0], 1, { ol: .4 }).add(ball(.035, 8), '#ffd05a', [dx + .17, .66, f + .10]);
  b.add(b1(.94, .08, .42), dark(r, .95), [dx, 1.54, f + .18], [.32, 0, 0]); pane(b, o.front ? w * .24 : -w * .22, 1.02, f, .50, .62, { shut: o.dc, box: ['#ff8fa8', '#ffd05a', '#fff3df', '#f4631d'][(abs(o.x * 3) | 0) % 4], lit: o.lit });
  if (o.front) { b.add(cyl(.24, .24, .06, 18), '#fff3df', [0, h + .40, f + .0], [Q, 0, 0]).add(cyl(.17, .17, .075, 18), '#ffe39a', [0, h + .40, f + .0], [Q, 0, 0], 1, { ol: .4 }); } else pane(b, w * .24, 1.0 + .0, -f - .02, .4, .4);
  for (const s of [-1, 1]) b.add(b1(.07, .5, .42), '#fff3df', [s * w / 2, 1.05, -.1]).add(b1(.08, .40, .32, .01), '#a9dbe2', [s * w / 2, 1.05, -.1], [0, 0, 0], 1, { ol: .4 });
  b.add(b1(.30, .8, .30), '#c9714a', [-w * .27, h + .82, -d * .16]).add(b1(.38, .10, .38), '#8d4a34', [-w * .27, h + 1.22, -d * .16]); o.dx = dx; o.f = f; o.smoke = V(-w * .27, h + 1.35, -d * .16); return b;
}
function shop(o) {
  const b = new Batch(), { w, h, d } = o, f = d / 2, T = '#5ea597'; b.add(b1(w + .12, .2, d + .12), '#cfa57c', [0, .1, 0]).add(b1(w, h, d, .05), T, [0, h / 2, 0]).add(b1(w + .16, .22, d + .16), '#fcedd8', [0, h, 0]).add(b1(w - .1, .5, .12), '#2f7568', [0, h + .28, f - .05]).add(b1(w - .3, .12, d - .3), '#c9714a', [0, h + .10, -.1]);
  b.add(b1(1.9, 1.16, .09), '#fff3df', [.55, 1.0, f]).add(b1(1.74, 1.0, .10, .012), '#ffe9b0', [.55, 1.0, f + .01], [0, 0, 0], 1, { ol: .4 }).add(b1(.05, 1.0, .12, .01), '#fff3df', [.55, 1.0, f + .015], [0, 0, 0], 1, { ol: .3 }).add(b1(2.0, .07, .22), '#c9834f', [.55, .42, f + .06]); for (let i = 0; i < 5; i++) b.add(ball(.13, 10), ['#e59236', '#d8763c', '#f0b45e'][i % 3], [-.16 + i * .35, .58, f + .10], [0, 0, 0], [1.1, .7, .7]);
  b.add(b1(.70, 1.5, .08), '#fff3df', [-1.12, .83, f + .01]).add(b1(.56, 1.36, .07), '#f4631d', [-1.12, .78, f + .05]).add(b1(.38, .6, .08, .02), '#ffe9b0', [-1.12, 1.05, f + .055], [0, 0, 0], 1, { ol: .4 }).add(ball(.035, 8), '#ffd05a', [-.92, .72, f + .10]).add(b1(1.0, .10, .36), '#e6c69c', [-1.12, .05, f + .22]);
  for (let i = 0; i < 10; i++) b.add(b1((w - .06) / 10, .06, .84, .012), i % 2 ? '#fff3df' : '#f4631d', [-(w - .06) / 2 + (i + .5) * (w - .06) / 10, 1.86, f + .36], [.42, 0, 0], 1, { ol: .7 }).add(ball((w - .06) / 20, 8), i % 2 ? '#fff3df' : '#f4631d', [-(w - .06) / 2 + (i + .5) * (w - .06) / 10, 1.685, f + .735], [0, 0, 0], [1, .8, .35], { ol: .7 });
  // the sign: one very large cinnamon roll
  b.add(cyl(.50, .56, .36, 26, .12), '#e59236', [.0, h + 1.02, f - .16], [Q - .12, 0, 0]).add(cyl(.42, .50, .12, 24, .05), '#fff1da', [0, h + 1.04, f + .17], [Q - .12, 0, 0], 1, { ol: .6 }).add(sweep(50, 6, t => { const a = t * PI * 4.6, r = .03 + .33 * t; return V(cos(a) * r, sin(a) * r, 0); }, () => [.032, .024]), '#8d3f13', [0, h + 1.05, f + .29], [-.12, 0, 0], 1, { ol: .4 }); return b;
}
function tower(o) {
  const b = new Batch(), { w, h, d } = o, f = d / 2; b.add(b1(w + .2, .3, d + .2), '#cfa57c', [0, .15, 0]).add(b1(w, h, d, .05), '#fbe6c4', [0, h / 2, 0]).add(b1(w + .16, .12, d + .16), '#d9772f', [0, h * .56, 0]).add(b1(w + .2, .16, d + .2), '#d9772f', [0, h, 0]).add(new THREE.ConeGeometry(1.18, 1.5, 4, 1).rotateY(PI / 4).toNonIndexed(), '#5b7f86', [0, h + .82, 0]).add(ball(.11, 10), '#ffd05a', [0, h + 1.62, 0]);
  b.add(cyl(.52, .52, .09, 26), '#8d3f13', [0, h * .78, f], [Q, 0, 0]).add(cyl(.44, .44, .11, 26), '#fffaf0', [0, h * .78, f], [Q, 0, 0], 1, { ol: .4 }); b.add(b1(.62, 1.22, .08), '#fff3df', [0, .75, f + .01]).add(b1(.48, 1.1, .08), '#8d3f13', [0, .70, f + .04]).add(ball(.24, 12), '#8d3f13', [0, 1.25, f + .02], [0, 0, 0], [1, .8, .24]).add(b1(.8, .1, .3), '#e6c69c', [0, .05, f + .18]); return b;
}
// a neighbour: small, round and in favour of breakfast
function peg(o) {
  const G = new THREE.Group(), b = new Batch(); b.add(lathe([[0, .02], [.20, .02], [.215, .06], [.17, .36], [.115, .56], [.06, .62], [0, .63]], 20), o.c).add(ball(.165, 16), o.skin, [0, .76, 0]).add(ball(.030, 8), o.skin, [0, .745, .165], [0, 0, 0], 1, { ol: .6 }); for (const s of [-1, 1]) b.add(ball(.019, 8), '#33201a', [s * .058, .775, .152], [0, 0, 0], [1, 1.35, .6], { ol: 0 }).add(ball(.034, 8), '#f0907a', [s * .095, .725, .132], [0, 0, 0], [1, .6, .4], { ol: 0 }).add(ball(.055, 8), '#6b3a24', [s * .075, .035, .05], [0, 0, 0], [1, .7, 1.35]);
  b.add(sweep(6, 6, t => V((t - .5) * .07, .688 - .018 * sin(t * PI), .158 - .004 * abs(t - .5)), () => [.006, .006]), '#8a3a24', [0, 0, 0], [0, 0, 0], 1, { ol: 0 }); const H = o.hair; if (o.style !== 'bald') b.add(sdfGeo((x, y, z) => smax(sph(x, y, z, 0, 0, 0, .185), -sph(x, y, z, 0, -.075, .10, .185), .03), [-.2, -.2, -.2], [.2, .2, .2], .025), H, [0, .785, -.012]); if (o.style === 'bun') b.add(ball(.085, 10), H, [0, .975, -.05]); if (o.style === 'long') for (const s of [-1, 1]) b.add(ball(.075, 10), H, [s * .155, .66, -.04], [0, 0, 0], [.8, 1.7, 1]); if (o.style === 'hat') b.add(cyl(.25, .27, .03, 18), '#f4d08a', [0, .87, 0]).add(cyl(.13, .165, .12, 18, .03), '#f4d08a', [0, .885, 0]); if (o.style === 'bald') b.add(b1(.14, .035, .03), '#fff3df', [0, .705, .155]);
  G.add(b.build()); for (const s of [-1, 1]) { const a = part(sweep(8, 8, t => V(s * .02 * sin(t * PI), -t * .27, 0), t => [.040 - .008 * t, .040 - .008 * t]), { color: o.c }), h = new THREE.Mesh(ball(.044, 10), toon({ color: o.skin })); h.position.y = -.29; a.add(h); a.position.set(s * .125, .54, 0); a.rotation.z = s * .35; G.add(a); G[s > 0 ? 'l' : 'r'] = a; } return G;
}
export const BIKES = [['red', 'Tomato', '#e8452c', '#a82a1c'], ['mint', 'Mint', '#7fcdb4', '#4f9684'], ['sun', 'Butter', '#ffc94d', '#d19023'], ['rose', 'Rosy', '#f49ab0', '#c4657f'], ['blue', 'Sky', '#6fb6dc', '#417fa6']];
// forward is +z and the saddle sits over the origin, where Clove's feet would be if she were standing
function bike() {
  const G = new THREE.Group(), tube = (P, r, n = 18) => { const c = new THREE.CatmullRomCurve3(P.map(p => V(...p))); return sweep(n, 8, t => c.getPoint(t), () => [r, r]); }, guard = (z, a0, a1) => sweep(22, 8, t => { const a = lerp(a0, a1, t); return V(0, .31 + cos(a) * .355, z + sin(a) * .355); }, () => [.046, .008], { up: t => { const a = lerp(a0, a1, t); return V(0, cos(a), sin(a)); } });
  const wheel = () => { const b = new Batch(); b.add(new THREE.TorusGeometry(.285, .030, 8, 30).rotateY(Q), '#4a342b').add(new THREE.TorusGeometry(.255, .013, 6, 28).rotateY(Q), '#fff1da', [0, 0, 0], [0, 0, 0], 1, { ol: .4 }).add(cyl(.035, .035, .09, 10).translate(0, -.045, 0), '#d9c6a6', [0, 0, 0], [0, 0, Q]); for (let i = 0; i < 5; i++) b.add(b1(.008, .51, .008, .002), '#f3e2c4', [0, 0, 0], [i * PI / 5, 0, 0], 1, { ol: .3 }); return b.build(); };
  G.frame = part(mergeGeometries([tube([[0, .80, .47], [0, .58, .40], [0, .40, .26], [0, .33, .12]], .030), tube([[0, .33, .12], [0, .56, .04], [0, .77, -.03]], .026), tube([[0, .60, .02], [.06, .46, -.2], [.055, .31, -.42]], .014), tube([[0, .60, .02], [-.06, .46, -.2], [-.055, .31, -.42]], .014), tube([[0, .33, .12], [.055, .32, -.16], [.055, .31, -.42]], .015), tube([[0, .33, .12], [-.055, .32, -.16], [-.055, .31, -.42]], .015), guard(-.42, -2.0, .75)]), { color: '#e8452c', gloss: .5 });
  const b = new Batch(); b.add(sdfGeo((x, y, z) => smin(ell(x, y, z, 0, 0, -.05, .105, .038, .095), ell(x, y, z, 0, .0, .06, .042, .030, .10), .05), [-.13, -.06, -.17], [.13, .06, .18], .016), '#8a4a2a', [0, .805, -.02]).add(cyl(.018, .018, .12, 8), '#d9c6a6', [0, .70, -.02]);
  for (const s of [-1, 0, 1]) b.add(b1(.03, .022, .40, .008), '#c9834f', [s * .10, .695, -.46]); for (const z of [-.30, -.60]) b.add(b1(.25, .02, .03, .006), '#a2603a', [0, .682, z]); for (const s of [-1, 1]) b.add(tube([[s * .10, .68, -.56], [s * .07, .50, -.48], [s * .06, .31, -.42]], .010, 8), '#d9c6a6'); G.add(G.frame, b.build());
  const F = G.steer = new THREE.Group(); F.position.set(0, 0, .52); G.fork = part(mergeGeometries([tube([[0, .84, -.05], [0, .66, .01], [.055, .56, .05], [.055, .31, .14]], .018), tube([[0, .84, -.05], [0, .66, .01], [-.055, .56, .05], [-.055, .31, .14]], .018), guard(.14, -.95, 1.0)]), { color: '#e8452c', gloss: .5 });
  const f = new Batch(); f.add(tube([[0, .82, -.05], [0, .92, -.07], [0, .985, -.06]], .016, 8), '#d9c6a6').add(tube([[-.27, .97, -.21], [-.20, 1.0, -.12], [-.09, .99, -.055], [0, .985, -.05], [.09, .99, -.055], [.20, 1.0, -.12], [.27, .97, -.21]], .014, 26), '#d9c6a6'); for (const s of [-1, 1]) f.add(tube([[s * .225, .992, -.145], [s * .25, .98, -.18], [s * .285, .963, -.235]], .024, 6), '#8a4a2a'); f.add(ball(.036, 10), '#ffd05a', [.115, 1.025, -.06], [0, 0, 0], [1, .75, 1]);
  f.add(lathe([[0, 0], [.135, 0], [.19, .20], [.205, .20], [.205, .225], [.178, .225], [.125, .02], [0, .02]], 22), '#dba05c', [0, .735, .16], [0, 0, 0], [1, 1, .86]); for (const [y, r] of [[.06, .153], [.12, .170]]) f.add(new THREE.TorusGeometry(r, .012, 6, 24).rotateX(Q), '#b9783a', [0, .735 + y, .16], [0, 0, 0], [1, 1, .86], { ol: .4 }); f.add(cyl(.05, .062, .07, 12), '#fff1da', [0, .665, .10], [Q, 0, 0]).add(ball(.045, 10), '#ffe39a', [0, .665, .175], [0, 0, 0], [1, 1, .5]); F.add(G.fork, f.build());
  G.w1 = wheel(); G.w1.position.set(0, .31, -.42); G.w2 = wheel(); G.w2.position.set(0, .31, .14); G.add(G.w1); F.add(G.w2); G.add(F);
  const c = G.crank = new THREE.Group(), cb = new Batch(); cb.add(cyl(.085, .085, .012, 18), '#fff1da', [.045, 0, 0], [0, 0, Q]).add(b1(.014, .13, .022, .005), '#d9c6a6', [.075, .06, 0]).add(b1(.014, .13, .022, .005), '#d9c6a6', [-.075, -.06, 0]); c.add(cb.build()); G.ped = [1, -1].map(s => { const p = part(b1(.085, .022, .075, .008), { color: '#4a342b' }); p.position.set(s * .115, s * .12, 0); c.add(p); return p; }); c.position.set(0, .33, .12); G.add(c);
  G.boxes = [0, 1, 2, 3].map(i => { const q = new Batch(), k = '#eeb27a'; q.add(b1(.29, .125, .225, .016), k, [0, .0625, 0]).add(b1(.295, .13, .045, .012), '#f4631d', [0, .0635, 0], [0, 0, 0], 1, { ol: .5 }).add(b1(.045, .131, .23, .012), '#f4631d', [0, .0635, 0], [0, 0, 0], 1, { ol: .5 }); for (const s of [-1, 1]) q.add(ball(.034, 8), '#f4631d', [s * .036, .142, 0], [0, 0, s * .5], [1.2, .6, .7]); const m = q.build(); m.home = V((i % 2) * .012 - .006, .706 + i * .128, -.46); m.hy = [.04, -.06, .05, -.03][i]; return m; });
  const st = new Batch(); st.add(tube([[.03, .31, -.02], [.10, .16, -.05], [.17, .015, -.08]], .012, 8), '#d9c6a6'); G.stand = st.build(); G.stand.visible = false; G.add(G.stand);
  G.tint = q => { paint(G.frame, q); paint(G.fork, q); }; return G;
}

/* ---------- the town ---------- */
export function town(k) {
  const { scene, C, W, sfx, puff, emote, tween, wait, say, back, key, G: PG } = k, $ = q => document.querySelector(q), Tn = new THREE.Group(), R = rng(11); Tn.position.z = OZ; Tn.visible = false; scene.add(Tn); let K = 1; const at = (x, y, z) => V(x * K, y * K, z * K + OZ), add = o => (Tn.add(o), o);
  /* ground, pavements, roads, river: flat coloured shapes stacked a few millimetres apart */
  const segs = [...E.map(([a, b]) => [...N[a], ...N[b]]), ...STUB.map(([a, b]) => [...N[a], ...b])], rp = river.getPoints(90).map(p => [p.x, p.z]), wide = h => rp.slice(1).map((p, i) => [...rp[i], ...p, h]);
  add(flat([{ q: [[-60, -50], [60, -50], [60, 50], [-60, 50]] }], 0, '#a4cb86')); const lawn = [[-8.7, 4.3, 3.3, 2.1, .1], [15.8, .5, 1.8, 6.6, 0], [-16, 0, 1.6, 9, 0], [-1, -13, 9, 1.8, .05], [11, 3.4, 2.1, 2.6, .2], [-9, 13.6, 7, 1.6, .03]]; add(flat(lawn.map(e => ({ e })), .002, '#b7d894'));
  add(flat(wide(1.42), .005, '#8b6a45')); add(flat(wide(1.36), .008, '#e9d3a2')); add(flat(wide(1.10), .011, '#4f8f9c')); add(flat(wide(1.05), .014, '#8fd3de'));
  const sq = [[-2.55, 2.0, 2.75, 1.4], [-2.55, 7.6, 2.6, 7.2]], SQ = h => ({ q: [[-2.75 - h, 1.6], [3.0 + h, .9], [2.75 + h, 8.4], [-3.05 - h, 9.0]] }); add(flat([...segs.map(s => [...s, PAVE + .035]), SQ(.035)], .017, '#8a5f45')); add(flat([...segs.map(s => [...s, PAVE]), SQ(0)], .020, '#fbe9cb'));
  add(flat([...segs.map(s => [...s, ROAD + .03]), ...Object.values(N).map(p => ({ e: [...p, 1.42, 1.42] }))], .023, '#a97e5b')); add(flat([...segs.map(s => [...s, ROAD]), ...Object.values(N).map(p => ({ e: [...p, 1.39, 1.39] }))], .026, '#e6c496'));
  { // cobbles, paving joints, zebra crossings, tufts of grass
    const cob = [], jo = [], ze = [], tu = []; for (const [ax, az, bx, bz] of segs.slice(0, E.length)) { const l = hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l; for (let i = 0; i < l * 3.4; i++) { const t = R() * l, o = (R() - .5) * 2.0; cob.push({ e: [ax + ux * t - uz * o, az + uz * t + ux * o, .075 + R() * .05, .05 + R() * .03, R() * 3, 9] }); } for (let t = 2; t < l - 2; t += .8) for (const s of [-1, 1]) { const p = (o, d) => [ax + ux * (t + d) - uz * o * s, az + uz * (t + d) + ux * o * s]; jo.push({ q: [p(ROAD + .06, -.011), p(PAVE - .02, -.011), p(PAVE - .02, .011), p(ROAD + .06, .011)] }); }
      for (const q of [2.0, l - 2.0]) if (R() > .35) for (let i = -2; i < 3; i++) { const p = (o, d) => [ax + ux * (q + d) - uz * o, az + uz * (q + d) + ux * o], o = i * .42; ze.push({ q: [p(o - .11, -.36), p(o + .11, -.36), p(o + .11, .36), p(o - .11, .36)] }); } }
    for (let i = 0; i < 620; i++) { const x = (R() - .5) * 44, z = (R() - .5) * 36; if (near(x, z).d < PAVE + .2 || (x > -3.2 && x < 3.2 && z > 0 && z < 10) || rp.some(p => hypot(p[0] - x, p[1] - z) < 1.6)) continue; for (const a of [-.5, 0, .5]) tu.push({ q: [[x - .02 + a * .1, z], [x + .02 + a * .1, z], [x + a * .22, z - .16 + abs(a) * .07], [x + a * .22, z - .16 + abs(a) * .07]] }); }
    add(flat(cob, .029, '#d9b283')); add(flat(jo, .023, '#e4c79f')); add(flat(ze, .030, '#fff6e2')); add(flat(tu, .004, '#86b06a'));
  }
  const PUD = [[-10.6, -8.5, .62, .34, .2], [-4.7, -2.0, .40, .62, .1], [-6.6, 8.9, .6, .36, -.1], [1.2, 9.2, .66, .36, 0], [12.7, 4.6, .42, .66, 0], [7.0, -8.7, .6, .36, .1], [-13.4, 4.4, .42, .7, .1], [4.9, 5.12, .42, .62, .08], [2.0, -8.7, .6, .34, 0]];
  // Sample the same lobed shoreline for the art and tyre contact.
  const shore = (t, i) => .97 + .15 * sin(3*t + i*2.1) + .11 * cos(4*t - i) + .075 * sin(7*t + i*.71);
  const wet = [], water = [], sky = [], glints = [];
  PUD.forEach(([x, z, a, b, r], i) => {
    const point = (u, v) => [x + a*u*cos(r) - b*v*sin(r), z + a*u*sin(r) + b*v*cos(r)];
    function rim(t, scale) {
      const d = shore(t, i) * scale;
      return point(d*cos(t), d*sin(t));
    }
    for (let j = 0; j < 56; j++) {
      const t = j*PI/28, end = (j+1)*PI/28;
      for (const [layer, scale] of [[wet, 1.09], [water, 1], [sky, .83]]) {
        const c = layer === sky ? point(-.05, -.09) : [x,z];
        const at = u => { const p = rim(u, scale); return [p[0]+c[0]-x,p[1]+c[1]-z]; };
        layer.push({ fan: [c, at(t), at(end)] });
      }
      if (j >= 32 && j < 39 || j >= 6 && j < 10)
        glints.push({ q: [rim(t,.87),rim(end,.87),rim(end,.78),rim(t,.78)] });
    }
    for (const [u,v,size] of [[-.19,-.25,.13],[.23,.14,.065],[.4,.14,.029]]) {
      glints.push({ e: [...point(u,v),size,.025,-.04,12] });
    }
    for (const [angle, size] of [[.5+i*2,.074],[.83+i*2,.04],[3.3+i*2,.055]]) {
      const p = rim(angle,1.48);
      wet.push({ e: [...p,size*1.35,size,.2,12] });
      sky.push({ e: [...p,size,size*.7,.2,12] });
    }
  });
  add(flat(wet,.033,'#648f99')); add(flat(water,.036,'#74c5d6'));
  add(flat(sky,.039,'#a5e1eb')); add(flat(glints,.042,'#f4ffff'));


  /* buildings and street furniture, all merged into one mesh */
  const tables = new Batch(), B = new Batch(); for (const o of HOMES) sub(B, home(o), [o.x, 0, o.z], o.ry); sub(B, shop(SHOP), [SHOP.x, 0, SHOP.z], SHOP.ry); sub(B, tower(TOWER), [TOWER.x, 0, TOWER.z], TOWER.ry); sub(B, grocery(GROCER, { roofed, prism }), [GROCER.x, 0, GROCER.z], GROCER.ry); const stand = shopSign(GROCER); stand.position.set(GROCER.x, 0, GROCER.z); stand.rotation.y = GROCER.ry; add(stand);
  for (const [a, b] of E) { const [ax, az] = N[a], [bx, bz] = N[b]; let hit = null; for (let i = 0; i <= 60; i++) { const x = lerp(ax, bx, i / 60), z = lerp(az, bz, i / 60), d = min(...rp.map(p => hypot(p[0] - x, p[1] - z))); if (d < .4 && (!hit || d < hit[2])) hit = [x, z, d]; } if (!hit) continue; // a bridge wherever a street meets the river
    const h = new Batch(); for (const s of [-1, 1]) { h.add(b1(.17, .34, 3.3, .05), '#eac9a0', [s * (PAVE - .02), .20, 0]).add(b1(.24, .08, 3.4, .03), '#fbe6c4', [s * (PAVE - .02), .40, 0]); for (const z of [-1.7, 1.7]) h.add(b1(.32, .58, .32, .05), '#eac9a0', [s * (PAVE - .02), .29, z]).add(ball(.15, 10), '#fbe6c4', [s * (PAVE - .02), .68, z]); } sub(B, h, [hit[0], 0, hit[1]], atan2(bx - ax, bz - az)); }
  const lamp = (x, z) => B.add(cyl(.10, .14, .12, 10), '#3f6b58', [x, 0, z]).add(cyl(.030, .042, 1.75, 8), '#3f6b58', [x, .1, z]).add(b1(.24, .05, .24), '#3f6b58', [x, 1.86, z]).add(cyl(.12, .085, .24, 8, .01), '#ffe9a8', [x, 1.88, z]).add(cyl(.02, .17, .13, 8, .004), '#3f6b58', [x, 2.12, z]);
  for (const [x, z] of [[-6.1, -7.5], [2.9, -7.2], [6.4, -7.3], [-10.9, -1.7], [-2.6, -1.1], [3.1, -1.9], [11.2, 7.3], [-3.0, 7.0], [2.7, 6.8], [-11.8, 7.0], [11.3, -7.9], [-15.1, -1.4], [14.7, 2.6]]) lamp(x, z);
  const bench = (x, z, ry, to = B) => { const b = new Batch(); b.add(b1(1.0, .05, .30), '#d08a4e', [0, .32, 0]).add(b1(1.0, .22, .04), '#d08a4e', [0, .56, -.15], [-.15, 0, 0]); for (const s of [-1, 1]) b.add(b1(.05, .32, .28), '#3f6b58', [s * .4, .16, 0]); sub(to, b, [x, 0, z], ry); }; bench(-1.9, 3.0, .6, tables); bench(2.0, 6.4, -2.4); bench(6.1, 2.2, -.2); bench(-6.6, 4.4, 0); bench(10.2, 3.0, .3);
  const stall = (x, z, ry, c, goods) => { const b = new Batch(); b.add(b1(1.5, .52, .66), '#d08a4e', [0, .30, 0]).add(b1(1.6, .06, .76), '#eab27a', [0, .58, 0]); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add(b1(.05, 1.35, .05, .012), '#a2603a', [i * .74, .68, j * .34]); for (let i = 0; i < 7; i++) b.add(b1(.24, .05, .98, .012), i % 2 ? '#fff3df' : c, [(i - 3) * .24, 1.42, .06], [.26, 0, 0], 1, { ol: .7 }); goods.forEach((g, i) => { for (let j = 0; j < 4; j++) b.add(ball(.075, 8), g, [-.52 + i * .52 + (j % 2) * .16 - .08, .66 + (j > 2 ? .09 : 0), (j > 1 ? .1 : -.06) + .06]); }); sub(B, b, [x, 0, z], ry); }; stall(-1.7, 6.2, .5, '#417048', ['#f4631d', '#ffc94d', '#7fbf62']); stall(2.0, 4.7, -.65, '#e8452c', ['#e8452c', '#8cbf5f', '#f3d9a0']);
  { const x = .1, z = 4.7; B.add(lathe([[0, .02], [1.02, .02], [1.05, .06], [1.05, .30], [.98, .36], [.88, .36], [.84, .28], [.84, .12], [0, .12]], 28), '#eac9a0', [x, 0, z]).add(cyl(.10, .16, .62, 14), '#eac9a0', [x, .1, z]).add(lathe([[0, 0], [.10, 0], [.40, .14], [.42, .18], [.38, .19], [.10, .08], [0, .08]], 22), '#fbe6c4', [x, .66, z]).add(ball(.12, 12), '#f4631d', [x, .92, z]); add(flat([{ e: [x, z, .86, .86] }], .27, '#8fd3de')); }
  const postbox = (x, z) => B.add(cyl(.15, .16, .78, 14, .03), '#e8452c', [x, .06, z]).add(cyl(.19, .19, .08, 14), '#b8321e', [x, 0, z]).add(ball(.16, 12), '#e8452c', [x, .84, z], [0, 0, 0], [1, .5, 1]).add(b1(.17, .03, .03, .008), '#4a1d14', [x, .66, z + .15], [0, 0, 0], 1, { ol: .3 }); postbox(2.45, -1.95); postbox(-5.9, 7.35);
  const beds = (x, z, w, c) => { B.add(b1(w, .16, .34), '#b9783a', [x, .08, z]); for (let i = 0; i < w / .16; i++) B.add(ball(.075, 7), i % 3 ? '#6fae62' : c, [x - w / 2 + .1 + i * .16, .20 + (i % 2) * .04, z + ((i * 7) % 3 - 1) * .07]); }; for (const [x, z, w, c] of [[-1.9, -1.72, .8, '#ffc94d'], [2.6, -7.35, .7, '#ff8fa8'], [-9.0, -7.35, .9, '#f4631d'], [8.9, -7.75, .9, '#fff3df'], [-8.9, 6.75, .8, '#ffc94d'], [-8.4, 2.45, 1.2, '#ff8fa8'], [-6.0, 2.6, 1.0, '#f4631d'], [-8.8, 11.2, 1.4, '#ffc94d'], [1.2, 10.75, 1.6, '#ff8fa8'], [10.6, 11.3, 1.3, '#f4631d'], [10.9, 2.1, 1.0, '#ffc94d']]) beds(x, z, w, c);
  const fence = (x0, z0, x1, z1) => { const l = hypot(x1 - x0, z1 - z0), n = Math.round(l / .30), a = atan2(x1 - x0, z1 - z0) - Q; for (let i = 0; i <= n; i++) B.add(b1(.10, .42, .04, .02), '#fff3df', [lerp(x0, x1, i / n), .22, lerp(z0, z1, i / n)], [0, a, 0], 1, { ol: .7 }); B.add(b1(l, .05, .03, .01), '#fff3df', [(x0 + x1) / 2, .28, (z0 + z1) / 2], [0, a, 0], 1, { ol: .6 }); }; fence(-11.0, 2.0, -9.3, 2.1); fence(-7.2, 2.3, -5.9, 2.4); fence(9.6, 1.9, 11.0, 2.0); fence(-11.6, 10.6, -7.0, 10.95); fence(-3.0, 11.2, 2.7, 10.6); fence(9.0, 10.8, 11.8, 11.0);
  { const P = [[-2.9, 7.0], [-.1, 7.55], [2.7, 6.8]]; for (let j = 0; j < 2; j++) { const [a, b] = [P[j], P[j + 1]], y = t => 2.0 - .42 * sin(t * PI) * 1; if (j === 0) B.add(cyl(.028, .04, 2.05, 8), '#3f6b58', [P[1][0], 0, P[1][1]]); B.add(sweep(14, 5, t => V(lerp(a[0], b[0], t), y(t), lerp(a[1], b[1], t)), () => [.010, .010]), '#8a5f45'); for (let i = 1; i < 9; i++) { const t = i / 9; B.add(prism(.20, .24, .015), ['#f4631d', '#fff3df', '#417048', '#ffc94d'][i % 4], [lerp(a[0], b[0], t), y(t), lerp(a[1], b[1], t)], [PI, 0, 0], 1, { ol: .7 }); } } }
  // River gardens. Leave the west bank open for the ducks, and the bridges clear.
  const detail = rng(329);
  for (const [x,z] of [[8.81,2.52],[8.49,4.87],[6.54,5.92],[7.98,6.45],[-7.17,-6.12],[-10.4,-5.95],[-1.9,-5.93],[2.65,-5.8],[7.38,-5.12],[8.81,-2.62],[6.77,11.3]]) {
    for (let j=0; j<6; j++) {
      const px = x + (detail()-.5)*.51, pz = z + (detail()-.5)*.35, h = .24 + detail()*.3;
      B.add(ball(.055,6), j%2 ? '#57936b' : '#89b756', [px,h*.38,pz], [.23,j,.36], [.68,h*9,.65], {ol:.45});
      if (j%2) {
        B.add(cyl(.012,.017,h,6),'#497b4a',[px,0,pz]);
        B.add(ball(.045,7),'#ae6336',[px,h,pz],[0,0,.09],[1,2.1,1]);
      }
    }
  }
  for (const [x,z] of [[8.42,2.8],[8.22,4.85],[7.1,5.8],[-7.7,-5.78],[-10,-5.5],[1.85,-5.3],[6.92,-3.55],[7.78,11.9]]) {
    for (let j=0; j<3; j++) {
      const a = j*2.35, r = .16-j*.022;
      B.add(cyl(r,r,.017,12), j ? '#629e69' : '#88bb64', [x+.21*cos(a),.018,z+.21*sin(a)], [0,0,0], [1,1,.8], {ol:.45});
    }
    for (let j=0; j<6; j++) {
      const a = j*PI/3;
      B.add(ball(.055,6), j%2 ? '#ff9dad' : '#ffe7db', [x+.21+.056*sin(a),.077,z+.056*cos(a)], [.7,a,0], [.65,1.3,1], {ol:.38});
    }
    B.add(ball(.044,7),'#ffbd38',[x+.21,.11,z]);
  }
  // Duck crossing sign, painted on both faces.
  {
    const sign = new Batch();
    sign.add(cyl(.036,.049,1.16,8),'#466c59');
    sign.add(b1(.53,.53,.065,.05),'#6b422d',[0,1.1,0],[0,0,PI/4]);
    sign.add(b1(.46,.46,.075,.04),'#ffcf52',[0,1.1,0],[0,0,PI/4],1,{ol:0});
    for (const s of [-1,1]) {
      sign.add(ball(.112,10),'#563323',[0,1.06,s*.04],[0,0,.1],[1.25,.72,.10],{ol:0});
      sign.add(ball(.067,9),'#563323',[.077,1.17,s*.04],[0,0,0],[1,1,.16],{ol:0});
      sign.add(b1(.068,.032,.012,.005),'#563323',[.158,1.16,s*.045],[0,0,0],1,{ol:0});
    }
    sub(B,sign,[6.03,0,4.47],-.42);
  }
  // Tiny cafe with striped parasols and stools. A mesh of its own: on foot it would stand between her and the camera.
  for (const [x,z,c] of [[-1.6,4.58,'#dc553a'],[.1,2.55,'#438775'],[10.47,-5.94,'#e68b31']]) {
    tables.add(cyl(.38,.37,.075,18),'#efbc7b',[x,.47,z]).add(cyl(.035,.06,1.46,9),'#885032',[x,0,z]);
    for (let j=0; j<10; j++) {
      const a = j*PI/5;
      const fabric = new THREE.CylinderGeometry(.055,.72,.34,1,1,true,a,PI/5);
      tables.add(fabric,j%2 ? '#fff1cb' : c,[x,1.33,z],[0,0,0],1,{ol:.25});
      tables.add(ball(.22,8),j%2 ? '#fff1cb' : c,[x+.679*sin(a+PI/10),1.16,z+.679*cos(a+PI/10)],[0,a+PI/10,0],[1,.44,.17],{ol:.55});
    }
    tables.add(ball(.075,8),'#ffc953',[x,1.52,z]);
    for (const s of [-1,1]) {
      tables.add(cyl(.19,.18,.08,12),c,[x+s*.52,.28,z+s*.24]);
      tables.add(cyl(.07,.12,.28,8),'#985832',[x+s*.52,0,z+s*.24]);
    }
  }
  // Pots of daisies and terracotta planters by the front steps.
  for (const h of HOMES.slice(0,10)) {
    const pot = new Batch();
    pot.add(cyl(.155,.105,.23,10),'#cb653b').add(cyl(.18,.18,.06,10),'#ed945b',[0,.2,0]);
    for(let i=0;i<5;i++){
      const a = i*2.4, x=.106*sin(a), z=.106*cos(a);
      pot.add(ball(.105,7),'#598f53',[x,.29,z],[0,0,0],1,{ol:.5});
      pot.add(ball(.073,7),['#ffd252','#fff7db','#f57368'][i%3],[x,.38+detail()*.045,z],[0,0,0],1,{ol:.48});
    }
    const dx = h.dx > 0 ? -.88 : .88;
    sub(B,pot,[h.x+dx*cos(h.ry)+sin(h.ry)*(h.f+.18),.02,h.z-dx*sin(h.ry)+cos(h.ry)*(h.f+.18)]);
  }
  { const mat = toon({ vc: 1 }), line = ink({ vc: 1, aol: 1 }); for (const b of B.split(6)) add(b.build({ mat, line })); } const cafe = tables.build(); add(cafe);

  /* far away: soft hills and a few clouds that never get anywhere */
  const far = new THREE.Group(), CL = []; { const H = [[-19, 7.5, 2.6, '#93c088'], [-7, 10, 3.4, '#86b58c'], [6, 9, 2.7, '#93c088'], [18, 10, 3.6, '#86b58c'], [30, 8, 2.8, '#93c088'], [-31, 9, 3.2, '#86b58c']]; for (const [x, w, h, c] of H) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40, 0, PI), new THREE.MeshBasicMaterial({ color: c })); m.scale.set(w, h, 1); m.position.set(x, -.1, -20.5 - (c === '#86b58c' ? .6 : 0)); far.add(m); }
    const puffs = [[0, 0, .55], [.62, .06, .70], [1.35, -.02, .52], [-.55, -.08, .38], [.95, .36, .46]], cm = new THREE.MeshBasicMaterial({ color: '#f3ecd6' }), geo = mergeGeometries(puffs.map(([x, y, r]) => new THREE.CircleGeometry(r, 26).translate(x, y, 0)).concat([new THREE.PlaneGeometry(1.9, .5).translate(.4, -.22, 0)])); for (const [x, y, s] of [[-16, 6.4, 1.2], [-6.5, 7.6, .9], [2.5, 6.2, 1.1], [11, 7.8, 1.3], [21, 6.6, 1]]) { const m = new THREE.Mesh(geo, cm); m.position.set(x, y, -21.8); m.scale.setScalar(s); far.add(m); CL.push(m); } add(far); }

  /* trees, bushes: they lean with the wind */
  const crown = sdfGeo((x, y, z) => { let d = sph(x, y, z, 0, .05, 0, .50); d = smin(d, sph(x, y, z, .34, -.14, .10, .34), .12); d = smin(d, sph(x, y, z, -.34, -.10, .06, .36), .12); d = smin(d, sph(x, y, z, .06, -.12, .34, .34), .12); return smin(d, sph(x, y, z, -.06, .36, -.04, .32), .12); }, [-.85, -.62, -.72], [.85, .82, .82], .075), pop = sdfGeo((x, y, z) => smin(ell(x, y, z, 0, 0, 0, .36, .95, .36), sph(x, y, z, .05, -.55, .06, .38), .2), [-.52, -1.1, -.52], [.52, 1.05, .52], .08);
  const clearLot = (x, z, r) => near(x, z).d > PAVE + r && !rp.some(p => hypot(p[0] - x, p[1] - z) < 1.15 + r) && ![...HOMES, SHOP, GROCER, TOWER].some(h => abs(x - h.x) < h.w / 2 + r + .15 && abs(z - h.z) < h.d / 2 + r + .15) && !(x > -3.3 && x < 3.3 && z > .5 && z < 9.5), low = (x, z) => { for (const y of [1.4, 2.4, 3.2]) if (near(x, z - y).d < PAVE - .3) return false; return true; }; // `low`: does it stand in front of a street?
  const T1 = [], T2 = [], BU = []; for (const p of [[-9.6, 4.6, 1], [-7.2, 3.9, .9], [-10.9, 4.0, .85], [11.1, 4.7, 1], [9.9, 4.2, .8], [10.7, -2.9, 1], [11.0, -5.4, .9], [6.2, -2.6, .85], [-1.9, -3.2, .8], [2.9, -3.3, .9], [-6.0, -3.6, .8], [-2.9, -12.4, 1.1]]) T1.push(p); for (let i = 0; i < 900 && T1.length < 58; i++) { const x = (R() - .5) * 46, z = -19 + R() * 38, s = .8 + R() * .4; if ((abs(x) > 14.9 || z < -12 || z > 12.4) && clearLot(x, z, .55) && low(x, z) && ![...T1, ...T2].some(q => hypot(q[0] - x, q[1] - z) < 1.25)) (R() > .74 ? T2 : T1).push([x, z, s]); } for (let i = 0; i < 700 && BU.length < 46; i++) { const x = (R() - .5) * 34, z = -13 + R() * 26, s = .32 + R() * .22; if (clearLot(x, z, .2) && ![...T1, ...T2, ...BU].some(q => hypot(q[0] - x, q[1] - z) < .7)) BU.push([x, z, s]); }
  const LEAF = ['#6fae62', '#83b957', '#5d9f63', '#f0a63e', '#79b56b', '#e07b38', '#94c464'], c1 = new Many(crown, T1.length + BU.length), c2 = new Many(pop, T2.length), tr = new Many(cyl(.07, .12, .9, 9), T1.length + T2.length); for (const m of [c1, c2, tr]) add(m.m[0]), add(m.m[1]); [...T1, ...BU].forEach((_, i) => c1.col(i, i < T1.length ? LEAF[(i * 5) % 7] : ['#6fae62', '#83b957', '#5d9f63'][i % 3])); T2.forEach((_, i) => c2.col(i, i % 3 ? '#5a9a68' : '#83b957')); [...T1, ...T2].forEach(([x, z, s], i) => { tr.set(i, x, 0, z, i, s); tr.col(i, '#9c6440'); });
  const sway = t => { [...T1, ...BU].forEach(([x, z, s], i) => { if (!seen(x, z, 4)) return; const w = sin(t * .9 + x * .5 + z * .3) * .035, b = i >= T1.length; c1.put(i, x + (b ? 0 : w * .8), b ? s * .42 : 1.22 * s, z, i * 1.7, s, w * .6, w); }); T2.forEach(([x, z, s], i) => { if (!seen(x, z, 4)) return; const w = sin(t * .8 + x * .4) * .04; c2.put(i, x + w, 1.55 * s, z, i, s, 0, -w); }); c1.done(); c2.done(); };
  /* windmill, clock hands, water */
  const mill = new THREE.Group(); { const b = new Batch(); b.add(cyl(.62, 1.0, 2.7, 16, .05), '#fbe6c4').add(ball(.70, 16), '#d8552b', [0, 2.7, 0], [0, 0, 0], [1, .85, 1]).add(b1(.55, 1.0, .1), '#8d3f13', [0, .5, .93], [-.12, 0, 0]).add(cyl(.17, .17, .06, 12), '#a9dbe2', [0, 1.7, .74], [Q - .12, 0, 0]).add(cyl(.10, .10, .4, 10), '#8d3f13', [0, 2.62, .52], [Q, 0, 0]); mill.add(b.build()); const s = new Batch(); for (let i = 0; i < 4; i++) { const q = new Batch(); q.add(b1(.07, 1.75, .05), '#a2603a', [0, .9, 0]).add(b1(.40, 1.28, .03), '#fff3df', [.22, 1.08, 0]); for (const g of q.l) { g.applyMatrix4(new THREE.Matrix4().makeRotationZ(i * Q)); s.l.push(g); } } s.add(ball(.14, 10), '#ffd05a', [0, 0, .05]); mill.sails = s.build(); mill.sails.position.set(0, 2.62, .95); mill.add(mill.sails); mill.position.set(8.8, 0, -12.7); mill.rotation.y = .25; mill.scale.setScalar(1.15); add(mill); }
  const hand = (l, w) => { const h = new THREE.Mesh(b1(w, l, .02, .008).translate(0, l * .42, 0), toon({ color: '#4a2212' })); h.position.set(TOWER.x + sin(TOWER.ry) * .84, TOWER.h * .78, TOWER.z + cos(TOWER.ry) * .84); h.rotation.y = TOWER.ry; return add(h); }, hh = hand(.26, .05), mh = hand(.37, .035);
  const RIP = 34, rip = new THREE.InstancedMesh(new THREE.RingGeometry(.15, .178, 12, 1, .5, 2.1).rotateX(-Q), new THREE.MeshBasicMaterial({ color: '#e4f8fa' }), RIP), rs0 = Array.from({ length: RIP }, () => [R(), (R() - .5) * 1.5, .7 + R() * .6]); rip.frustumCulled = false; rip.position.y = .017; add(rip); const drops = new Many(ball(.045, 8), 14, { cast: false }); add(drops.m[0]); add(drops.m[1]); for (let i = 0; i < 14; i++) drops.col(i, '#c9eef3');

  /* the four doorsteps */
  const pinG = sdfGeo((x, y, z) => smin(sph(x, y, z, 0, .10, 0, .043), cap(x, y, z, [0, .09, 0], [0, .008, 0], .034, .003), .03), [-.06, -.01, -.06], [.06, .16, .06], .0065), WHO = [{ c: '#5b7f86', skin: '#e8b48c', hair: '#e9e2d6', style: 'bun' }, { c: '#e08a2e', skin: '#8a5636', hair: '#2f1f1a', style: 'long' }, { c: '#7a5a8c', skin: '#f3c9a4', hair: '#c9602c', style: 'hat' }, { c: '#417048', skin: '#c98a5c', hair: '#4a2b1e', style: 'bald' }];
  const stops = HOMES.slice(0, 4).map((h, i) => {
    const G = new THREE.Group(); G.position.set(h.x, 0, h.z); G.rotation.y = h.ry; add(G); const door = new THREE.Group(), d = new Batch(); d.add(b1(.52, 1.18, .07), h.dc, [.26, 0, 0]).add(b1(.34, .36, .08, .02), '#ffe39a', [.26, .28, .005], [0, 0, 0], 1, { ol: .4 }).add(ball(.035, 8), '#ffd05a', [.43, -.04, .05]); door.add(d.build()); door.position.set(h.dx - .26, .70, h.f + .05); G.add(door); const who = peg(WHO[i]); who.position.set(h.dx, .1, h.f - .15); who.scale.setScalar(1.12); who.visible = false; G.add(who);
    const pin = part(pinG, { color: '#fb4803', shade: '#c23600' }); const e = new THREE.Mesh(ball(.021, 14), toon({ color: '#fff1da' })); e.position.set(0, .10, .030); pin.add(e); const z = h.rz - .42, ring = new THREE.Group(), a = []; for (let j = 0; j < 9; j++) a.push(new THREE.RingGeometry(.80, .92, 6, 1, j * PI * 2 / 9, .46).rotateX(-Q)); for (const [q, c, y, o] of [[a, '#fff8ea', .046, .95]]) { const m = new THREE.Mesh(mergeGeometries(q), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.position.y = y; ring.add(m); } const bk = new THREE.Mesh(new THREE.RingGeometry(.76, .96, 40).rotateX(-Q), new THREE.MeshBasicMaterial({ color: '#f15f1b', transparent: true, opacity: .85, depthWrite: false })); bk.position.y = .043; ring.add(bk); ring.position.set(h.x + h.dx, 0, z); add(ring); pin.position.set(h.x + h.dx, 3.3, h.z + h.f - .2); add(pin); const mat = V(h.dx, .13, h.f + .26).applyAxisAngle(V(0, 1, 0), h.ry).add(V(h.x, 0, h.z)); return { x: h.x + h.dx, z, door, who, pin, ring, mat, G, h, done: 0 };
  });

  /* life in the streets */
  const birdG = (() => { const b = new Batch(); b.add(ball(.10, 12), '#cfc6d6', [0, .13, 0], [-.18, 0, 0], [.85, .82, 1.3]).add(ball(.055, 10), '#8f86a6', [0, .225, .10]).add(ball(.052, 10), '#a79bb6', [0, .185, .085]).add(new THREE.ConeGeometry(.016, .05, 6).rotateX(Q).toNonIndexed(), '#f0a63e', [0, .23, .165]).add(b1(.075, .022, .14, .01), '#8f86a6', [0, .125, -.155], [.22, 0, 0]); for (const s of [-1, 1]) b.add(b1(.012, .07, .012, .003), '#e8765a', [s * .03, .035, 0]).add(ball(.009, 5), '#2f1b10', [s * .042, .245, .125], [0, 0, 0], 1, { ol: 0 }); return mergeGeometries(b.l); })(), wingG = sdfGeo((x, y, z) => ell(x, y, z, .11, 0, -.03, .12, .022, .085), [-.04, -.05, -.15], [.26, .05, .09], .016), FL = [[-8.2, 9.0], [2.9, -.1], [11.4, -9.2], [-12.9, -2.6]], PIG = FL.flatMap(([x, z], f) => Array.from({ length: 5 }, (_, i) => ({ f, x: x + cos(i * 2.4 + f) * (.25 + i * .10), z: z + sin(i * 2.4 + f) * (.22 + i * .08), a: R() * 6, t: R() * 5, fly: 0, vx: 0, vz: 0, s: .9 + R() * .25 }))), birds = new Many(birdG, PIG.length, { vc: 1 }), wings = new Many(wingG, PIG.length * 2); for (const m of [birds, wings]) add(m.m[0]), add(m.m[1]); for (let i = 0; i < PIG.length * 2; i++) wings.col(i, '#a79bb6');
  const scatter = (f, x, z) => { let n = 0; for (const p of PIG) if (p.f === f && !p.fly) { p.fly = 1e-3 + R() * .12; const a = atan2(p.x - x, p.z - z) + (R() - .5); p.vx = sin(a) * (1.6 + R()); p.vz = cos(a) * (1.6 + R()) - .8; p.a = atan2(p.vx, p.vz); n++; } if (n) sfx.wings(); };
  const duckG = (c, h) => { const b = new Batch(); b.add(ball(.15, 12), c, [0, .16, 0], [0, 0, 0], [.86, .78, 1.25]).add(ball(.092, 12), h, [0, .34, .13]).add(b1(.075, .028, .10, .012), '#f59a2e', [0, .325, .24]).add(b1(.10, .05, .12, .02), c, [0, .21, -.18], [.5, 0, 0]); for (const s of [-1, 1]) b.add(ball(.013, 6), '#2f1b10', [s * .066, .365, .185], [0, 0, 0], 1, { ol: 0 }).add(b1(.05, .02, .08, .008), '#f59a2e', [s * .05, .03, .03]); return b.build(); }, ducks = [0, 1, 2, 3, 4].map(i => { const d = duckG(i ? '#ffd75e' : '#fffaf0', i ? '#ffd75e' : '#4f9a6a'); d.scale.setScalar(i ? .58 : 1.15); return add(d); });
  // A single closed path keeps the ducklings behind their mother even on turns.
  const crossing = new THREE.CatmullRomCurve3([
    [7.75,3.55],[7.35,2.88],[6.35,3.05],[3.1,2.83],[2.12,2.38],
    [1.47,2.67],[1.68,3.17],[3.12,3.47],[6.33,3.73],[7.23,4.24]
  ].map(([x,z]) => V(x,0,z)), true);
  const circuit = crossing.getLength(), DU = { x: 7.75, z: 3.55, along: 0, hurry: 0, v: .65 };
  const wakes = ducks.map(() => {
    const wake = flat([{ e: [0,0,.24,.14,0,20] }],.021,'#c7edf0');
    return add(wake);
  });
  function march(dt, time) {
    DU.hurry = max(0, DU.hurry-dt);
    DU.v = damp(DU.v, DU.hurry ? 1.85 : .68, 5, dt);
    DU.along = (DU.along + dt*DU.v) % circuit;
    ducks.forEach((d,i) => {
      const u = (DU.along + circuit - (i ? .47 + (i-1)*.32 : 0)) % circuit / circuit;
      const p = crossing.getPointAt(u), dir = crossing.getTangentAt(u);
      const swim = sstep(6.6,7.04,p.x), phase = time*11 - i*1.7;
      const yaw = atan2(dir.x,dir.z), size = d.scale.x;
      d.position.set(p.x, .026 + size*lerp(.035*abs(sin(phase)), -.084+.012*sin(phase*.4), swim), p.z);
      d.rotation.set(0,yaw,.12*sin(phase)*(1-swim));
      const wake = wakes[i];
      wake.visible = swim > .05;
      wake.position.set(p.x-dir.x*.11*size,0,p.z-dir.z*.11*size);
      wake.rotation.y = yaw+Q;
      wake.scale.setScalar(size*swim*(1+.1*sin(phase*.6)));
      if (!i) { DU.x = p.x; DU.z = p.z; }
    });
    if (hypot(DU.x-S.x,DU.z-S.z)<1.1 && !DU.hurry && S.v>.8) { DU.hurry = 1.4; sfx.quack(); }
  }

  const van = new THREE.Group(), VW = []; { const b = new Batch(); b.add(b1(.92, .74, 1.15, .10), '#fff1da', [0, .66, -.26]).add(b1(.90, .50, .55, .10), '#f4631d', [0, .52, .56]).add(b1(.80, .32, .42, .08), '#a9dbe2', [0, .86, .42]).add(b1(.94, .12, 1.17, .04), '#f4631d', [0, .58, -.26]).add(b1(.96, .10, 1.8, .04), '#7a5a4a', [0, .27, .0]); for (const s of [-1, 1]) b.add(ball(.07, 8), '#ffe39a', [s * .28, .50, .84], [0, 0, 0], [1, 1, .5]); b.add(ball(.14, 10), '#fffaf0', [0, 1.10, -.3], [0, 0, 0], [1, .8, 1]).add(ball(.14, 10), '#fffaf0', [0, 1.10, -.05], [0, 0, 0], [1, .8, 1]); van.add(b.build()); for (const [x, z] of [[-.44, .52], [.44, .52], [-.44, -.52], [.44, -.52]]) { const w = new Batch(); w.add(cyl(.19, .19, .12, 14).translate(0, -.06, 0), '#4a342b', [0, 0, 0], [0, 0, Q]).add(cyl(.09, .09, .14, 10).translate(0, -.07, 0), '#fff1da', [0, 0, 0], [0, 0, Q], 1, { ol: .5 }).add(b1(.145, .04, .16, .01), '#d9c6a6', [0, 0, 0], [0, 0, 0], 1, { ol: .3 }); const m = w.build(); m.position.set(x, .19, z); van.add(m); VW.push(m); } add(van); }
  const LOOP = ['C2', 'C1', 'D1', 'D2'], VN = { i: 0, t: 3, v: 1.2, h: 0, x: 0, z: 0, honk: 0 };
  const folk = [{ e: ['B2', 'C2'], s: 1, o: { c: '#d8552b', skin: '#f0c39c', hair: '#5a3420', style: 'long' } }, { e: ['B3', 'C3'], s: -1, o: { c: '#3f7f86', skin: '#7a4a30', hair: '#2a1a16', style: 'bun' } }, { e: ['B1', 'C1'], s: 1, o: { c: '#c98a2e', skin: '#eab48a', hair: '#8a4a2a', style: 'hat' } }, { e: ['D2', 'D3'], s: -1, o: { c: '#8c5a7a', skin: '#c98a5c', hair: '#2f1f1a', style: 'bun' } }].map((f, i) => { const m = peg(f.o); add(m); return { ...f, m, t: i ? .3 + i * .15 : .78, d: i % 2 ? 1 : -1, hi: 0 }; });
  const starG = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, r = i % 2 ? .10 : .21; s[i ? 'lineTo' : 'moveTo'](sin(a) * r, cos(a) * r); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .022, bevelThickness: .022, bevelSegments: 2 }).translate(0, 0, -.025); })(), ST = []; for (const [a, b, ...u] of [['B2', 'C2', .12], ['B1', 'B2', .3, .7], ['A1', 'B1', .25, .8], ['A1', 'A2', .35, .72], ['A2', 'A3', .3, .62], ['A3', 'B3', .62], ['B3', 'C3', .22, .5, .8], ['C3', 'D3', .3], ['D2', 'D3', .3, .68], ['D1', 'D2', .35, .7], ['C1', 'D1', .3], ['B1', 'C1', .5], ['C1', 'C2', .5], ['C2', 'C3', .25], ['B2', 'B3', .75], ['A2', 'B2', .5], ['C2', 'D2', .5]]) for (const t of u) { const l = hypot(N[b][0] - N[a][0], N[b][1] - N[a][1]), o = (ST.length % 2 ? .5 : -.5); ST.push({ x: lerp(N[a][0], N[b][0], t) - (N[b][1] - N[a][1]) / l * o, z: lerp(N[a][1], N[b][1], t) + (N[b][0] - N[a][0]) / l * o, got: 0 }); } const stars = new Many(starG, ST.length); add(stars.m[0]); add(stars.m[1]); ST.forEach((_, i) => stars.col(i, '#ffcf3d'));

  /* the bike and the ride */
  const bk = bike(); add(bk); const S = {}, cam = { x: 0, y: .9, z: OZ, d: 5, p: .2, w: .5 }, api = { on: 0, S, cam, BIKES, stops }, MAX = 4.3, TUNE = [67, 67, 69, 67, 72, 71, 67, 67, 69, 67, 74, 72, 67, 67, 79, 76, 72, 71, 69, 77, 77, 76, 72, 74, 72]; let t = 0, held = null, saved = null, map0 = null, cat0 = null, ways = null, mode = 'pose';
  const reset = () => { const [z] = onRoad('B2', 'C2', .3); Object.assign(S, { x: .55, z: z - .50, h: -Q + .25, v: 0, turn: 0, roll: 0, steer: 0, crank: .9, want: 0, foot: 1, go: 0, tx: 0, tz: 0, warm: 1, out: 0, air: 0, wob: 0, cool: 0, near: -1, still: 0, stars: 0, time: 0, ped: 0, trail: [], bell: 0, love: 0, len: 0, off: 0 }); for (const s of stops) { s.done = 0; s.pin.visible = s.ring.visible = !free; s.who.visible = false; s.door.rotation.y = 0; s.pop = 0; } for (const q of ST) q.got = 0; for (const b of bk.boxes) { bk.add(b); b.position.copy(b.home); b.rotation.set(0, b.hy, 0); b.scale.setScalar(1); b.visible = !free; } };
  const grip = s => bk.steer.localToWorld(V(s * .262, .992, -.195));
  let mixTimer = 0, lastReply = 0, free = false;
  function neighbors(ringing) {
    let nearest = -1, distance = Infinity, dx = 0;
    for (const [i, f] of folk.entries()) {
      const p = f.m.position, d = hypot(p.x - S.x, p.z - S.z);
      if (ringing && d < 4) f.hi = 1.6;
      if (d < distance) { nearest = i; distance = d; dx = p.x - S.x; }
    }
    const f = folk[nearest];
    if (mode === 'ride' && !S.air && (ringing ? distance < 4 : S.off && distance < 1.9 && !f.said)) {
      f.hi = 1.5;
      f.said = 1;
      sfx.greet(nearest, dx);
    }
    if (!ringing) sfx.streetMix(S.v / MAX, hypot(VN.x - S.x, VN.z - S.z), VN.x - S.x, VN.v,
      distance, dx, hypot(DU.x - S.x, DU.z - S.z), DU.x - S.x);
  }
  const ring = () => { if (S.bell > 0) return; S.bell = .5; sfx.bikeBell(); for (let f = 0; f < FL.length; f++) if (hypot(FL[f][0] - S.x, FL[f][1] - S.z) < 4.2) scatter(f, S.x, S.z); if (hypot(DU.x - S.x, DU.z - S.z) < 5) DU.hurry = 1.6; neighbors(true); emote('note', at(S.x, 1.9, S.z), { s: .28, d: 1 }); };
  const LINE = ['Breakfast!', 'Morning! Still warm!', 'Catch!', 'Special delivery!', 'One for the doorstep!'];
  async function toss(i) {
    if (free || stops[i].done) return;
    const s = stops[i], b = bk.boxes[3 - S.out], fast = S.v > 1.6; s.done = 1; S.out++; S.air++; const p0 = Tn.worldToLocal(b.getWorldPosition(V())), r0 = b.getWorldQuaternion(new THREE.Quaternion()); say(LINE[(i + S.out) % 5], { mood: 'joy', t: .5 }); C.aim('R', () => bk.localToWorld(V(-.22, 1.02, -.34)), 'in', .4); await wait(.14); Tn.add(b); b.position.copy(p0); b.quaternion.copy(r0); const n = V(s.mat.x - S.x, 0, s.mat.z - S.z).normalize(); C.aim('R', () => at(S.x + n.x * .5 + sin(S.h) * .2, 1.45, S.z + n.z * .5 + cos(S.h) * .2), [[0, .42, .90], [0, -.90, .42]], 0, { fl: [.05, .10], sp: .9, wide: .6 }); C.hop = .05; const l = p0.distanceTo(s.mat), T = clamp(.34 + l * .10, .45, .8); tween(T, x => { b.position.set(lerp(p0.x, s.mat.x, x), lerp(p0.y, s.mat.y, x) + (.75 + l * .10) * 4 * x * (1 - x), lerp(p0.z, s.mat.z, x)); b.rotation.set(sin(x * PI) * .5, x * PI * 2 + s.h.ry, sin(x * PI) * .3); }, x => x).then(async () => {
      b.rotation.set(0, s.h.ry, 0); sfx.parcel(); puff(at(s.mat.x, .2, s.mat.z), 9, { r: .07, v: .9, up: .2, t: .6 }); tween(.32, x => b.scale.set(1 + .22 * sin(x * PI), 1 - .34 * sin(x * PI), 1 + .22 * sin(x * PI))); tween(.3, x => { s.pin.scale.multiplyScalar(1); s.pop = x; }); s.ring.visible = false; if (fast) { emote('star', at(s.mat.x, .9, s.mat.z), { s: .5, d: 1.3 }); S.warm = min(1, S.warm + .03); sfx.star(2); }
      await wait(.18); sfx.creak(1); await tween(.36, x => { s.door.rotation.y = -1.9 * x; }, back); s.who.visible = true; s.wave = 0; lastReply = t + sfx.reply(i, s.mat.x - S.x); const z0 = s.h.f - .15; tween(.42, x => { s.who.position.set(s.h.dx + .34 * x, .1 + .30 * sin(x * PI), lerp(z0, s.h.f + .30, x)); }); for (let j = 0; j < 4; j++) { emote('heart', at(s.mat.x + (j - 1.5) * .22, 1.5 + (j % 2) * .2, s.mat.z + .1), { s: .34, d: 1.7, v: .5 }); await wait(.10); } S.air--; });
    await wait(.26); C.hop = 0; C.aim('R', () => grip(-1), 'down', .9, { r: .016 });
  }
  api.target = (x, z) => { [S.tx, S.tz] = keep(x, z); S.go = S.off = 1; };
  // she rides while the pointer is held and brakes when it is let go
  const drive = p => { const g = p.held && PG.onY(0); if (g) api.target(g.x, g.z - OZ); else if (!p.held) S.go = 0; };
  const nearest = () => { let b = null; for (const s of stops) if (!s.done) { const l = way([S.x, S.z], [s.x, s.z]).len; if (!b || l < b.l) b = { l, s }; } return b?.s; };

  // drawn just before the picture is taken, when the camera is where it will be. The margin lets shadows reach in from outside
  const eye = new THREE.Frustum(), eyeM = new THREE.Matrix4(), dotS = new THREE.Sphere(), seen = (x, z, r) => { dotS.center.set(x, 1, z); dotS.radius = r; return eye.intersectsSphere(dotS); };
  api.view = () => {
    k.cam.updateMatrixWorld(); Tn.updateMatrixWorld(); eye.setFromProjectionMatrix(eyeM.multiplyMatrices(k.cam.projectionMatrix, k.cam.matrixWorldInverse).multiply(Tn.matrixWorld)); sway(t);
    PIG.forEach((p, i) => { const { y = 99, fl, rx = 0 } = p; if (y > 50 || !seen(p.x, p.z, 2.5)) return; birds.put(i, p.x, y, p.z, p.a, p.s * BIRD(), rx); for (const s of [0, 1]) { const m = s ? -1 : 1, z = p.s * BIRD(); if (fl) wings.put(i * 2 + s, p.x + m * cos(p.a) * .05 * z, y + .18 * z, p.z - m * sin(p.a) * .05 * z, p.a, [m * z * 1.25, z, z], 0, m * sin(t * 34 + i) * .9); else wings.put(i * 2 + s, p.x + m * cos(p.a) * .080 * z + sin(p.a) * .07 * z, y + .165 * z, p.z - m * sin(p.a) * .080 * z + cos(p.a) * .07 * z, p.a + Q, [z * .95, z * .8, z * .62], 0, 0); } }); birds.done(); wings.done();
  };
  const BIRD = () => mode === 'walk' ? .62 : 1.25;   // big enough to see from the bike, and life size on foot
  api.step = dt => {
    if (!api.on) return; t += dt; const T = t;
    /* scenery */
    for (const [i, c] of CL.entries()) { c.position.x += dt * (.10 + i * .02); if (c.position.x > 28) c.position.x = -26; }
    mill.sails.rotation.z = -T * .55; hh.rotation.z = -PI * 2 * (8.4 + T / 600) / 12; mh.rotation.z = -T * .12 - 2.6; const M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), P = V(), SS = V(); rs0.forEach((r, i) => { r[0] = (r[0] + dt * .012 * r[2]) % 1; river.getPoint(r[0], P); const q = river.getPoint(min(1, r[0] + .004)), a = atan2(q.x - P.x, q.z - P.z); P.x += cos(a) * r[1] * .8; P.z -= sin(a) * r[1] * .8; SS.setScalar(.6 + .5 * sin(T * 1.5 + i * 2)); M.compose(P, Qt.setFromAxisAngle(V(0, 1, 0), a + Q), SS); rip.setMatrixAt(i, M); }); rip.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 14; i++) { const u = (T * .8 + i / 14) % 1, a = i * 2.4; drops.set(i, .1 + cos(a) * .72 * u, .98 + .55 * u - 1.45 * u * u, 4.7 + sin(a) * .72 * u, 0, 1.2 - u * .5); }
    ST.forEach((q, i) => { if (q.got) { if (q.got < 1) { q.got = min(1, q.got + dt * 3); stars.set(i, q.x, .55 + q.got * 1.1, q.z, T * 9, (1 - q.got) * 1.3); } } else { stars.set(i, q.x, .52 + .07 * sin(T * 2.4 + i), q.z, .12 + sin(T * 1.6 + i) * .7, 1.1, -.55); } }); for (const [i, s] of stops.entries()) { if (s.pin.visible) { const u = s.pop || 0; if (s.done && u >= 1) s.pin.visible = false; const q = 6.2 * (1 + .30 * sin(u * PI)) * (1 - sstep(.5, 1, u)); s.pin.scale.set(q, q, q); s.pin.position.y = 3.25 + .14 * abs(sin(T * 2.6 + i)) + u * .8; s.pin.rotation.y = sin(T * 1.3 + i) * .5; } s.ring.rotation.y = T * .6; const c = 1 + .05 * sin(T * 5); s.ring.scale.set(c, 1, c); if (s.who.visible) { s.who.r.rotation.z = -2.5 - .45 * sin(T * 11 + i); s.who.l.rotation.z = .5; s.who.rotation.y = damp(s.who.rotation.y, clamp(wrap(atan2(S.x - s.x, S.z - s.mat.z) - s.h.ry), -1, 1), 5, dt); s.who.position.y = .1 + .04 * abs(sin(T * 5.5 + i)); } }
    PIG.forEach((p, i) => { let y = 0, fl = 0, rx = 0; if (p.fly) { p.fly += dt; const u = p.fly; if (u < 2.6) { p.x += p.vx * dt; p.z += p.vz * dt; y = 1.9 * u + .3 * sin(u * 5); fl = 1; } else if (u < 11) y = 99; else { const [fx, fz] = FL[p.f]; if (hypot(S.x - fx, S.z - fz) > 5) { p.fly = 0; p.x = fx + cos(i * 2.4) * (.3 + (i % 5) * .11); p.z = fz + sin(i * 2.4) * (.25 + (i % 5) * .09); } else p.fly = 10; y = 99; } } else { p.t -= dt; if (p.t < 0) { p.t = 1 + R() * 3; p.a += (R() - .5) * 2; } rx = p.t % 1.1 < .35 ? .75 * sin((p.t % 1.1) / .35 * PI) : 0; } p.y = y; p.fl = fl; p.rx = rx; });
    if (mode !== 'walk') march(dt, T);
    { const v = VN, a = N[LOOP[v.i]], b = N[LOOP[(v.i + 1) % 4]], l = hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, dx = S.x - v.x, dz = S.z - v.z, f = dx * sin(v.h) + dz * cos(v.h), sd = abs(dx * cos(v.h) - dz * sin(v.h)), stop = f > 0 && f < 2.5 && sd < 1.0; v.v = damp(v.v, stop ? 0 : 1.25, stop ? 7 : 1.6, dt); v.honk = max(0, v.honk - dt); if (stop && S.v < .8 && !v.honk && mode === 'ride') { v.honk = 3.5; sfx.honk?.(); emote('note', at(v.x, 1.5, v.z), { s: .3 }); } v.t += v.v * dt; if (v.t > l) { v.t -= l; v.i = (v.i + 1) % 4; } const x = a[0] + ux * v.t - uz * .52, z = a[1] + uz * v.t + ux * .52; v.x = damp(v.x || x, x, 5, dt); v.z = damp(v.z || z, z, 5, dt); v.h += wrap(atan2(ux, uz) - v.h) * min(1, dt * 3.2); van.position.set(v.x, .012 * sin(T * 21) * v.v, v.z); van.rotation.y = v.h; for (const w of VW) w.rotation.x += v.v * dt / .19; }
    for (const [i, f] of folk.entries()) { const [a, b] = [N[f.e[0]], N[f.e[1]]], l = hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; f.hi = max(0, f.hi - dt); if (!f.hi) { f.t += f.d * dt * .5 / l; if (f.t > .80 || f.t < .2) { f.d *= -1; f.t = clamp(f.t, .2, .8); } } const o = f.s * 1.42; f.m.position.set(a[0] + ux * l * f.t - uz * o, .02 + (f.hi ? .05 * abs(sin(T * 9)) : .03 * abs(sin(T * 7 + i))), a[1] + uz * l * f.t + ux * o); const ya = f.hi ? atan2(S.x - f.m.position.x, S.z - f.m.position.z) : atan2(ux * f.d, uz * f.d); f.m.rotation.y += wrap(ya - f.m.rotation.y) * min(1, dt * 7); f.m.rotation.z = f.hi ? 0 : .06 * sin(T * 7 + i); f.m.r.rotation.z = f.hi ? -2.5 - .4 * sin(T * 12) : -.35; f.m.r.rotation.x = f.hi ? 0 : .5 * sin(T * 7 + i); f.m.l.rotation.x = f.hi ? 0 : -.5 * sin(T * 7 + i); }
    for (const o of [...HOMES.slice(0, 6), HOMES[7]]) if ((o.sm = (o.sm ?? R() * 1.4) - dt) < 0) { o.sm = 1.1 + R() * .5; if (abs(o.x - S.x) < 9 && abs(o.z - S.z) < 9) puff(o.smoke.clone().applyAxisAngle(V(0, 1, 0), o.ry).add(at(o.x, 0, o.z)), 1, { r: .13, up: 1.6, v: .15, t: 1.7, c: '#fff6e6' }); }

    if ((mixTimer -= dt) <= 0) { mixTimer = .10; neighbors(false); }
    if (mode === 'walk') return walk(dt);

    /* riding */
    let e = 0, want = 0; S.bell = max(0, S.bell - dt); S.cool = max(0, S.cool - dt); S.wob *= Math.exp(-2.4 * dt); if (S.go) { const q = way([S.x, S.z], [S.tx, S.tz]); S.len = q.len; S.to = q.to; e = wrap(atan2(q.to[0] - S.x, q.to[1] - S.z) - S.h); want = q.len < .34 ? 0 : clamp((q.len - .1) * 1.9, .5, MAX) * clamp(1.22 - abs(e) * .52, .26, 1); }
    if (S.off && mode === 'ride') { S.time += dt; S.warm = max(.08, S.warm - dt * .0074); }   // the buns cool while she stands still, too
    S.want = want; S.v = max(0, S.v + clamp(want - S.v, -7 * dt, 3.4 * dt)); S.turn = damp(S.turn, S.go ? clamp(e * 4.4, -3, 3) * clamp(S.v / .7) : 0, 12, dt); S.h += S.turn * dt; S.x += sin(S.h) * S.v * dt; S.z += cos(S.h) * S.v * dt; const n = near(S.x, S.z); if (n.d > LIM) { S.x = n.px + (S.x - n.px) / n.d * LIM; S.z = n.pz + (S.z - n.pz) / n.d * LIM; S.v *= Math.exp(-2.5 * dt); }
    const bump = (x, z, r) => { const d = hypot(S.x - x, S.z - z); if (d < r && d > 1e-3) { S.x = x + (S.x - x) / d * r; S.z = z + (S.z - z) / d * r; return true; } return false; };
    if (mode === 'ride') {
      for (const o of [-.5, .5]) if (bump(VN.x + sin(VN.h) * o, VN.z + cos(VN.h) * o, .80) && !S.cool) { S.cool = 1.2; if (S.v > 1) { S.warm -= .04; S.wob = 1; sfx.knock(); C.mood = 'oops'; wait(.7).then(() => { C.mood = 'joy'; }); } S.v *= .3; }
      for (const d of ducks) if (bump(d.position.x, d.position.z, .42) && !S.cool) { S.cool = 1.2; S.v *= .15; S.warm -= .03; sfx.quack?.(); DU.hurry = 1.5; C.mood = 'oh'; emote('note', at(d.position.x, .8, d.position.z), { s: .3 }); wait(.7).then(() => { C.mood = 'joy'; }); }
      for (const [i, [x, z, a, b, r]] of PUD.entries()) { const u = (S.x - x) * cos(r) + (S.z - z) * sin(r), w = -(S.x - x) * sin(r) + (S.z - z) * cos(r); if (S.v > 1.2 && !S.cool && abs(u) < 1.5*a+.1 && abs(w) < 1.5*b+.1 && hypot(u/(a+.1),w/(b+.1)) < shore(atan2(w/b,u/a),i)) { S.cool = 1.1; S.wob = .6; S.warm -= .02; S.v *= .88; sfx.splat(); sfx.pour(); puff(at(S.x, .15, S.z), 18, { c: '#a8dfe8', r: .09, v: 1.7, up: 1.3, t: .7 }); C.mood = 'oh'; wait(.6).then(() => { C.mood = 'joy'; }); } }
      for (const q of ST) if (!q.got && hypot(q.x - S.x, q.z - S.z) < .62) { q.got = .01; S.warm = min(1, S.warm + .018); sfx.note(TUNE[S.stars++ % TUNE.length], .5); puff(at(q.x, .7, q.z), 5, { c: '#ffe39a', r: .05, v: 1.0, up: .5, t: .5 }); }
      for (let f = 0; f < FL.length; f++) if (hypot(FL[f][0] - S.x, FL[f][1] - S.z) < 1.35) scatter(f, S.x, S.z);
      if (!free) {
        S.near = -1; let bd = 2.35; stops.forEach((s, i) => { if (s.done) return; const d = hypot(s.x - S.x, s.z - S.z); if (d < bd) { bd = d; S.near = i; } }); S.still = S.near >= 0 && S.v < .5 && bd < 1.5 ? S.still + dt : 0; if (S.still > .3) { const i = S.near; S.still = 0; toss(i); }
      }
      if (S.v > 2.4 && (S.love += dt) > .16) { S.love = 0; puff(at(S.x - sin(S.h) * .5, .06, S.z - cos(S.h) * .5), 1, { r: .055, v: .3, up: .25, t: .5, c: '#fff1da' }); } const tr = S.trail, l = tr.at(-1); if (!free && (!l || hypot(l[0] - S.x, l[1] - S.z) > .7)) tr.push([S.x, S.z]);
    }
    /* bike and rider: pedals under the shoes, hands on the bar, lean into the bend */
    const idle = sstep(.45, .1, S.v), wb = S.wob * sin(T * 13); S.foot = damp(S.foot, idle, 9, dt); S.steer = damp(S.steer, clamp(e * .55, -.5, .5) * clamp(S.v + .3) + wb * .22, 9, dt); S.roll = damp(S.roll, clamp(-S.turn * S.v * .050, -.30, .30) - .055 * S.foot + wb * .07, 8, dt); S.ped = damp(S.ped, want > S.v - .35 && S.v > .15 ? 1 : 0, 5, dt); S.crank += S.v * dt * 2.3 * S.ped + dt * S.ped * .8;
    bk.position.set(S.x, 0, S.z); bk.rotation.set(0, S.h, S.roll, 'YXZ'); bk.steer.rotation.y = S.steer; bk.w1.rotation.x += S.v * dt / .31; bk.w2.rotation.x += S.v * dt / .31; bk.crank.rotation.x = S.crank; for (const p of bk.ped) p.rotation.x = -S.crank; bk.updateMatrixWorld(true);
    C.pos.set(S.x, 0, S.z + OZ); C.yaw = C.tyaw = S.h; C.root.rotation.order = 'YXZ'; C.root.rotation.z = S.roll; C.tg.lean = .22 + .05 * S.v / MAX; C.tg.crouch = 0; if (mode === 'ride' || S.go) { const s = S.near >= 0 ? stops[S.near] : null; C.look = s ? at(s.mat.x, 1.0, s.mat.z) : at(S.x + sin(S.h + S.turn * .25) * 4, 1.15, S.z + cos(S.h + S.turn * .25) * 4); }
    const c = W.cat, bp = bk.steer.localToWorld(V(0, .862 + .008 * sin(T * 9) * clamp(S.v), .085)); c.position.copy(bp); c.scale.setScalar(.80); c.rotation.set(0, S.h + S.steer - Q, 0); W.catYaw = clamp(-S.turn * .3, -.6, .6) + .22 * sin(T * .8);
    /* camera: a little ahead of her, high enough to see the next corner */
    if (mode === 'pose') Object.assign(cam, { x: S.x - .12, y: .98, z: S.z + OZ, d: 6.1, p: .15, w: -.50 }); else if (mode === 'ride') Object.assign(cam, { x: clamp(S.x + sin(S.h) * S.v * .48, -13.2, 13.2), y: .6, z: clamp(S.z + cos(S.h) * S.v * .40, -10, 9.6) + OZ - .15, d: 15.4, p: .79, w: .12 }); else Object.assign(cam, { x: S.x + sin(S.h) * S.v * .4, y: 1.0, z: S.z + cos(S.h) * S.v * .4 + OZ, d: 7.2, p: .30, w: .14 });
    hud(dt);
  };
  const feet = () => { const o = { hy: .155 + .006 * sin(S.crank * 2) * S.ped, hz: 0 }, u = S.foot; for (const [n, s] of [['L', 1], ['R', -1]]) { const a = S.crank + (s > 0 ? 0 : PI), y = .33 + .12 * cos(a) + .018, z = .12 + .12 * sin(a) - .075, k = s > 0 ? u : 0; o['fx' + n] = s * lerp(.018, .17, k); o['fy' + n] = lerp(y, 0, k); o['fz' + n] = lerp(z, .10, k); o['ft' + n] = lerp(.12 + .22 * sin(a - .5), 0, k); } return o; };

  /* the pocket map and the arrows at the edge of the screen */
  const mc = $('#round canvas'), mx = mc.getContext('2d'); let ht = 0; const hud = dt => {
    if ($('#round').hidden || (ht -= dt) > 0) return; ht = .05; const w = mc.width, h = mc.height, pt = (x, z) => { const [a, b] = mapAt(x, z); return [a * w, b * h]; }; if (!map0) { map0 = document.createElement('canvas'); map0.width = w; map0.height = h; drawMap(map0.getContext('2d'), w, h); } mx.drawImage(map0, 0, 0); mx.fillStyle = '#f15f1b'; S.trail.forEach(([x, z], i) => { if (i % 2) return; const [a, b] = pt(x, z); mx.beginPath(); mx.arc(a, b, 3.2, 0, 7); mx.fill(); });
    if (!free) for (const s of stops) { const [x, y] = pt(s.x, s.z - .6), b = s.done ? 0 : 3 * abs(sin(t * 3)); mx.lineWidth = 4; mx.strokeStyle = '#4a2212'; mx.fillStyle = s.done ? '#5f9a55' : '#fb4803'; mx.beginPath(); mx.moveTo(x, y); mx.bezierCurveTo(x - 6, y - 14 - b, x - 17, y - 18 - b, x - 17, y - 29 - b); mx.arc(x, y - 29 - b, 17, PI, 0); mx.bezierCurveTo(x + 17, y - 18 - b, x + 6, y - 14 - b, x, y); mx.fill(); mx.stroke(); mx.strokeStyle = mx.fillStyle = '#fff1da'; mx.beginPath(); if (s.done) { mx.lineWidth = 5; mx.moveTo(x - 8, y - 29); mx.lineTo(x - 2, y - 23); mx.lineTo(x + 8, y - 36); mx.stroke(); } else { mx.arc(x, y - 29 - b, 6, 0, 7); mx.fill(); } }
    { const [x, y] = pt(S.x, S.z); mx.save(); mx.translate(x, y); mx.rotate(PI - S.h); mx.lineWidth = 4; mx.strokeStyle = '#fff8ea'; mx.fillStyle = '#4a2212'; mx.beginPath(); mx.moveTo(0, -16); mx.lineTo(11, 12); mx.lineTo(0, 6); mx.lineTo(-11, 12); mx.closePath(); mx.stroke(); mx.fill(); mx.restore(); }
    if (free) return;
    ways ||= stops.map(() => { const i = document.createElement('i'); i.innerHTML = '<svg viewBox="0 0 60 60"><path d="M30 2l11 13H19z"/><circle cx="30" cy="33" r="17"/><path class="p" d="M30 45c-3-6-8-8-8-14a8 8 0 0 1 16 0c0 6-5 8-8 14z"/></svg>'; $('#ways').append(i); return i; }); const r0 = $('#round').getBoundingClientRect(), rb = [r0.right, r0.bottom], vw = k.vw, vh = k.vh, bot = vh - (PG.h || 90) - 34; stops.forEach((s, i) => { const [x, y] = PG.scr(at(s.x, .8, s.z)), on = x > 44 && x < vw - 44 && y > 60 && y < bot + 20, el = ways[i]; el.hidden = !!s.done || on || mode !== 'ride'; if (el.hidden) return; const cx = vw / 2, cy = (bot + 40) / 2, dx = x - cx, dy = y - cy, q = min((vw / 2 - 40) / max(abs(dx), 1), (bot - cy) / max(abs(dy), 1)); const X = cx + dx * q, Y = max(cy + dy * q, X < rb[0] + 38 ? rb[1] + 40 : X > vw - 200 ? 104 : 44); el.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; el.firstChild.style.rotate = atan2(dx, -dy).toFixed(2) + 'rad'; el.querySelector('.p').style.rotate = (-atan2(dx, -dy)).toFixed(2) + 'rad'; });
  };

  /* coming and going */
  const pot = paintPot(); pot.visible = false; k.scene.add(pot);
  api.paint = id => { const q = BIKES.find(b => b[0] === id) || BIKES[0]; bk.tint(q); pot.tint(q); };
  // on its stand by the shop wall, for whoever is on foot
  const park = () => { const [x, , z] = street(BIKE.x, BIKE.off); bk.visible = bk.stand.visible = true; bk.scale.setScalar(1 / FOOT); bk.position.set(x, .020, z); bk.rotation.set(0, -Q, .07, 'YXZ'); bk.steer.rotation.y = .30; bk.crank.rotation.x = .9; for (const p of bk.ped) p.rotation.x = -.9; for (const b of bk.boxes) b.visible = false; bk.updateMatrixWorld(true); };
  const onFoot = v => { K = v ? FOOT : 1; Tn.scale.setScalar(K); Tn.position.y = v ? -.027 : 0; Tn.updateMatrixWorld(true); if (v) park(); else { bk.stand.visible = false; bk.scale.setScalar(1); } for (const m of stars.m) m.visible = !v; cafe.visible = !v; for (const s of stops) if (v) s.pin.visible = s.ring.visible = false; k.cam.near = v ? 4.2 : .3; k.cam.updateProjectionMatrix(); $('#round').hidden = $('#ways').hidden = !!v; document.body.classList.toggle('riding', !!v); };
  const walk = dt => { S.x = C.pos.x / K; S.z = (C.pos.z - OZ) / K; const c = api.foot.cam; const lo = Math.atan(.2493 * (1 + PG.h / k.vh)); k.cam.near = clamp((c.y + sin(c.p) * api.foot.d) / sin(c.p + lo) * cos(lo) * .96, .3, api.foot.d - 1.6); k.cam.updateProjectionMatrix(); for (const f of folk) f.m.visible = abs(f.m.position.z - S.z) > 4; [[7.8, -1.6], [7.9, -2.4], [7.6, -2.9], [8.1, -3.3], [7.5, -3.8]].forEach(([x, z], i) => { ducks[i].position.set(x + .12 * sin(t * .5 + i), .015 * sin(t * 2 + i), z + .3 * sin(t * .22 + i * .4)); ducks[i].rotation.set(0, PI + .3 * sin(t * .3 + i), 0); }); api.foot.step(dt); };
  const street = (x, off = 0) => { const [z] = x < N.B2[0] ? onRoad('A2', 'B2', x) : onRoad('B2', 'C2', x); return [x, 0, z + off]; };
  // on foot: to the greengrocer's and back, or just out of the door
  let trip = null, walker = null; api.errand = () => afoot(trip ||= errand(k, { GROCER, street, at, peg, shop: stand })); api.stroll = deliver => afoot(walker ||= stroll(k, { street, at, bk, pot, OZ }), deliver);
  const afoot = (foot, o) => { api.foot = foot; free = true; for (const w of wakes) w.visible = false; mixTimer = 0; sfx.outside(true); reset(); mode = 'walk'; onFoot(1); board(); C.setVis?.(true); const q = key.shadow.camera, e = 7; Object.assign(q, { left: -e, right: e, top: e, bottom: -e, far: 40 }); q.updateProjectionMatrix(); key.shadow.normalBias = .03; api.foot.enter(o); api.step(1 / 60); C.puff.init = C.cloth.init = C.warm = false; return api.foot; };
  // what the kitchen was like before we went out
  const board = () => { api.on = 1; Tn.visible = true; t = max(t, 1); const c = W.cat, q = key.shadow.camera; cat0 = { p: c.position.clone(), r: c.rotation.clone(), s: c.scale.x, v: c.visible, st: W.catState, y: W.catYaw }; c.visible = true; W.catState = 'awake'; saved = [C.pos.x, C.pos.z, C.yaw]; C.stop(); C.root.visible = true; held = [q.left, q.right, q.top, q.bottom, q.far, key.shadow.normalBias]; };
  api.enter = exploring => {
    free = !!exploring;
    $('#round h2').textContent = free ? 'Around town' : 'The round';
    mixTimer = lastReply = 0; DU.along = DU.hurry = 0; DU.v = .68;
    for (const f of folk) f.hi = f.said = 0;
    sfx.outside(true);
    reset(); mode = 'pose'; api.on = 1; Tn.visible = true; t = max(t, 1); const c = W.cat; cat0 = { p: c.position.clone(), r: c.rotation.clone(), s: c.scale.x, v: c.visible, st: W.catState, y: W.catYaw }; c.visible = true; W.catState = 'awake'; saved = [C.pos.x, C.pos.z, C.yaw]; C.stop(); C.root.visible = true; C.setVis?.(true); C.ride.line = C.hride.line = .88; C.act = feet; C.aim('L', () => grip(1), 'down', .9, { r: .016 }); C.aim('R', () => grip(-1), 'down', .9, { r: .016 }); C.mood = 'joy'; C.look = null; const q = key.shadow.camera; held = [q.left, q.right, q.top, q.bottom, q.far, key.shadow.normalBias]; const e = k.vw < k.vh ? 11.5 : 9; Object.assign(q, { left: -e, right: e, top: e, bottom: -e, far: 40 }); q.updateProjectionMatrix(); key.shadow.normalBias = .03; api.step(1 / 60); C.puff.init = C.cloth.init = C.warm = false; $('#round').hidden = false; $('#ways').hidden = free; document.body.classList.add('riding'); };
  api.leave = () => { sfx.outside(false); if (mode === 'walk') { api.foot.leave(); onFoot(0); for (const f of folk) f.m.visible = true; } api.on = 0; mode = 'pose'; Tn.visible = false; const c = W.cat; c.position.copy(cat0.p); c.rotation.copy(cat0.r); c.scale.setScalar(cat0.s); c.visible = cat0.v; W.catState = cat0.st; W.catYaw = cat0.y; C.act = null; C.free(); C.rest(); C.look = null; C.hop = 0; C.root.rotation.z = 0; C.ride.line = C.hride.line = .70; C.place(...saved); C.warm = C.puff.init = C.cloth.init = false; const q = key.shadow.camera; [q.left, q.right, q.top, q.bottom, q.far, key.shadow.normalBias] = held; q.updateProjectionMatrix(); $('#round').hidden = $('#ways').hidden = true; document.body.classList.remove('riding'); };
  const lx = V(), ly = V(), lz = V(2.7, -5, -4.7).normalize(), ctr = V(); lx.crossVectors(lz, V(0, 1, 0)).normalize(); ly.crossVectors(lx, lz);
  api.light = m => { const q = key.shadow.camera, px = (q.right - q.left) / key.shadow.mapSize.x, s = (v, a) => Math.round(v.dot(a) / px) * px; ctr.set(m.x, .4, m.z - .4); const p = V().addScaledVector(lx, s(ctr, lx)).addScaledVector(ly, s(ctr, ly)).addScaledVector(lz, ctr.dot(lz)); key.target.position.copy(p); key.position.copy(p).addScaledVector(lz, -19); };   // the light follows in whole shadow pixels, so edges do not crawl
  // hold to ride, a quick click to toss or ring: she takes the streets, the pointer only says where to
  api.game = () => {
    mode = 'ride'; C.mood = 'joy';
    if (free) return {
      id: 'explore', free: true, icon: 'hold', text: 'Hold to ride. Click to ring the bell.',
      finish: 'Back inside', ready: () => true, bot: () => null,
      step(p) {
        drive(p);
        if (p.tap) ring();
      }
    };
    let bt = 0; const lead = () => { const s = nearest(); if (!s) return at(S.x, 0, S.z); const q = way([S.x, S.z], [s.x, s.z]), d = hypot(q.to[0] - S.x, q.to[1] - S.z), f = min(1, 3.6 / max(d, .01)); return at(lerp(S.x, q.to[0], f), 0, lerp(S.z, q.to[1], f)); };
    return {
      id: 'bike', icon: 'warm', text: 'Hold to ride. Click a ring to toss.',
      hud: () => ({ v: S.warm, label: 'still warm' }),
      step(p) {
        drive(p);
        if (p.tap) {
          const g = PG.onY(.045);
          const hit = g ? stops.findIndex(s => !s.done && hypot(g.x - s.x, g.z - OZ - s.z) <= 1.1) : -1;
          const i = hit >= 0 ? hit : S.near;
          if (i >= 0) toss(i); else ring();
        }
        return S.out > 3 && !S.air;
      },
      score: () => S.warm * 1.12,
      bot: tt => { bt = tt; return [...PG.scr(lead()), S.near < 0 || bt % .5 > .35]; }
    };
  };
  api.finale = async () => {
    mode = 'coast';
    if (lastReply > t) await wait(lastReply - t);
    const f = 5; api.target(S.x + sin(S.h) * f, S.z + cos(S.h) * f); C.mood = 'joy'; await wait(.2); k.hooray(5.5); sfx.tada(); for (let i = 0; i < 6; i++) { emote(i % 2 ? 'heart' : 'star', at(S.x + (R() - .5) * 1.2, 1.7 + R() * .5, S.z), { s: .3, d: 1.6 }); await wait(.12); } sfx.react('complete'); await say('That\'s all four doorsteps, and a happy loop!', { mood: 'joy' }); C.aim('L', () => grip(1), 'down', .9, { r: .016 }); C.aim('R', () => grip(-1), 'down', .9, { r: .016 }); await wait(.3); };
  return api;
}
