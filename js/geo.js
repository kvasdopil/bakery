// Geometry toolkit: signed-distance sculpting, swept tubes, thin shells and static batching.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon, ink } from './toon.js';
import { LITE, few } from './quality.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- signed distance primitives ---------- */
const { sqrt, abs, max, min } = Math;
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const sph = (x, y, z, cx, cy, cz, r) => { x -= cx; y -= cy; z -= cz; return sqrt(x * x + y * y + z * z) - r; };
export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  x = (x - cx) / rx; y = (y - cy) / ry; z = (z - cz) / rz;
  const k0 = sqrt(x * x + y * y + z * z); if (k0 < 1e-6) return -min(rx, ry, rz);
  const a = x / rx, b = y / ry, c = z / rz; return k0 * (k0 - 1) / sqrt(a * a + b * b + c * c);
};
export const cap = (x, y, z, a, b, r1, r2 = r1) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; x -= a[0]; y -= a[1]; z -= a[2];
  const h = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz));
  x -= bx * h; y -= by * h; z -= bz * h; return sqrt(x * x + y * y + z * z) - lerp(r1, r2, h);
};
export const rbox = (x, y, z, cx, cy, cz, hx, hy, hz, r) => {
  const qx = abs(x - cx) - hx + r, qy = abs(y - cy) - hy + r, qz = abs(z - cz) - hz + r;
  const a = max(qx, 0), b = max(qy, 0), c = max(qz, 0);
  return sqrt(a * a + b * b + c * c) + min(max(qx, qy, qz), 0) - r;
};

/* ---------- surface nets: turn a distance function into a smooth mesh ---------- */
const EDGES = []; for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) EDGES.push([a, a | bit]);
export function sdfGeo(f, mn, mx, h, o = {}) {
  if (LITE) h *= 1.42;   // about half the triangles
  const nx = Math.ceil((mx[0] - mn[0]) / h) + 1, ny = Math.ceil((mx[1] - mn[1]) / h) + 1, nz = Math.ceil((mx[2] - mn[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz); let p = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[p++] = f(mn[0] + i * h, mn[1] + j * h, mn[2] + k * h);
  const off = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const b = i + nx * (j + ny * k); let m = 0;
    for (let c = 0; c < 8; c++) if (F[b + off[c]] < 0) m |= 1 << c;
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, c] of EDGES) {
      const fa = F[b + off[a]], fc = F[b + off[c]]; if ((fa < 0) === (fc < 0)) continue;
      const t = fa / (fa - fc); n++;
      sx += (a & 1) + (((c & 1) - (a & 1)) * t); sy += (a >> 1 & 1) + (((c >> 1 & 1) - (a >> 1 & 1)) * t); sz += (a >> 2 & 1) + (((c >> 2 & 1) - (a >> 2 & 1)) * t);
    }
    id[b] = P.length / 3; P.push(mn[0] + (i + sx / n) * h, mn[1] + (j + sy / n) * h, mn[2] + (k + sz / n) * h);
  }
  const e = h * .4, N = new Float32Array(P.length), nv = P.length / 3;
  for (let i = 0; i < nv; i++) for (let it = 0; it < 3; it++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= l; gy /= l; gz /= l;
    N[i * 3] = gx; N[i * 3 + 1] = gy; N[i * 3 + 2] = gz;
    if (it < 2) { const d = clamp(f(x, y, z) / max(l / (2 * e), .5), -h, h) * .9; P[i * 3] -= gx * d; P[i * 3 + 1] -= gy * d; P[i * 3 + 2] -= gz * d; }
  }
  const I = [], quad = (a, b, c, d) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
    const s = (uy * vz - uz * vy) * N[a * 3] + (uz * vx - ux * vz) * N[a * 3 + 1] + (ux * vy - uy * vx) * N[a * 3 + 2];
    s > 0 ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c);
  };
  const sx = 1, sy = nx, sz = nx * ny;
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const b = i + nx * (j + ny * k), s = F[b] < 0;
    if (s !== F[b + sx] < 0) quad(id[b - sy - sz], id[b - sz], id[b], id[b - sy]);
    if (s !== F[b + sy] < 0) quad(id[b - sx - sz], id[b - sz], id[b], id[b - sx]);
    if (s !== F[b + sz] < 0) quad(id[b - sx - sy], id[b - sy], id[b], id[b - sx]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I);
  if (o.uv) { const u = []; for (let i = 0; i < nv; i++) u.push(...o.uv(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); }
  if (o.col) { const c = [], q = new THREE.Color(); for (let i = 0; i < nv; i++) { q.set(o.col(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); c.push(q.r, q.g, q.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); }
  if (o.w) skinBy(g, o.w);
  return g;
}
// fn(x,y,z) -> [[boneIndex, weight], ...]
export function skinBy(g, fn) {
  const p = g.attributes.position, si = new Uint16Array(p.count * 4), sw = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const w = fn(p.getX(i), p.getY(i), p.getZ(i)).filter(a => a[1] > .001).sort((a, b) => b[1] - a[1]).slice(0, 4); let s = 0; for (const a of w) s += a[1];
    w.forEach((a, k) => { si[i * 4 + k] = a[0]; sw[i * 4 + k] = a[1] / s; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return g;
}

/* ---------- sweep an elliptical section along a path ---------- */
// path(t)->Vector3, rad(t)->[a,b], o.up(t)-> direction of the b axis, o.w(t)-> skin weights, o.loop closes it
export function sweep(N, M, path, rad, o = {}) {
  if (!o.exact) { N = few(N, .7, 8); M = few(M, .7, 8); }
  const c = [], pos = [], I = [], W = [], n = o.loop ? N : N + 1; let u = V(), v = V(), pt = null;
  for (let i = 0; i < n; i++) c.push(path(i / N));
  for (let i = 0; i < n; i++) {
    const T = V().subVectors(o.loop ? c[(i + 1) % n] : c[Math.min(i + 1, n - 1)], o.loop ? c[(i + n - 1) % n] : c[Math.max(i - 1, 0)]).normalize();
    if (o.up) { v = o.up(i / N).clone(); v.addScaledVector(T, -v.dot(T)).normalize(); }
    else if (!pt) { v = abs(T.y) < .9 ? V(0, 1, 0) : V(0, 0, 1); v.addScaledVector(T, -v.dot(T)).normalize(); }
    else { v.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(pt, T)); v.addScaledVector(T, -v.dot(T)).normalize(); }
    pt = T; u.crossVectors(v, T);
    const [a, b] = rad(i / N);
    for (let j = 0; j < M; j++) { const q = j / M * Math.PI * 2, x = Math.cos(q) * a, y = Math.sin(q) * b; pos.push(c[i].x + u.x * x + v.x * y, c[i].y + u.y * x + v.y * y, c[i].z + u.z * x + v.z * y); if (o.w) W.push(o.w(i / N)); }
  }
  const segs = o.loop ? N : N;
  for (let i = 0; i < segs; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, i2 = (i + 1) % n, d = i2 * M + j, e = i2 * M + (j + 1) % M; I.push(a, b, d, b, e, d); }
  if (!o.loop) for (const [i, f] of [[0, 1], [N, 0]]) { const k = pos.length / 3; pos.push(c[i].x, c[i].y, c[i].z); if (o.w) W.push(o.w(i / N)); for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; f ? I.push(k, b, a) : I.push(k, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(I); g.computeVertexNormals();
  // make sure faces point outward
  const m = (N >> 1) * M, nn = V().fromBufferAttribute(g.attributes.normal, m), pp = V().fromBufferAttribute(g.attributes.position, m).sub(c[N >> 1]);
  if (nn.dot(pp) < 0) { for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.setIndex(I); g.computeVertexNormals(); }
  if (o.w) { let k = 0; skinBy(g, () => W[k++]); }
  return g;
}

/* ---------- thin double-walled sheet (cloth, bib) driven by a grid of points ---------- */
export class Shell {
  constructor(nu, nv, th) {
    this.nu = nu; this.nv = nv; this.th = th; const n = nu * nv, I = [], uv = [];
    for (let k = 0; k < 2; k++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) uv.push(i / (nu - 1), 1 - j / (nv - 1));
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1; I.push(a, c, b, b, c, d, n + a, n + b, n + c, n + b, n + d, n + c); }
    const edge = []; for (let i = 0; i < nu; i++) edge.push(i); for (let j = 1; j < nv; j++) edge.push(j * nu + nu - 1); for (let i = nu - 2; i >= 0; i--) edge.push((nv - 1) * nu + i); for (let j = nv - 2; j > 0; j--) edge.push(j * nu);
    edge.forEach((a, k) => { const b = edge[(k + 1) % edge.length]; I.push(a, b, n + a, b, n + b, n + a); });
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); this.geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); this.geo.setIndex(I);
  }
  update(P) {
    const { nu, nv, th } = this, n = nu * nv, p = this.geo.attributes.position.array, N = this.geo.attributes.normal.array;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = (j * nu + i) * 3, l = (j * nu + max(i - 1, 0)) * 3, r = (j * nu + min(i + 1, nu - 1)) * 3, t = (max(j - 1, 0) * nu + i) * 3, b = (min(j + 1, nv - 1) * nu + i) * 3;
      const ux = P[r] - P[l], uy = P[r + 1] - P[l + 1], uz = P[r + 2] - P[l + 2], vx = P[b] - P[t], vy = P[b + 1] - P[t + 1], vz = P[b + 2] - P[t + 2];
      let x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux; const s = sqrt(x * x + y * y + z * z) || 1; x /= s; y /= s; z /= s;
      N[k] = x; N[k + 1] = y; N[k + 2] = z; N[n * 3 + k] = -x; N[n * 3 + k + 1] = -y; N[n * 3 + k + 2] = -z;
      p[k] = P[k] + x * th; p[k + 1] = P[k + 1] + y * th; p[k + 2] = P[k + 2] + z * th; p[n * 3 + k] = P[k] - x * th; p[n * 3 + k + 1] = P[k + 1] - y * th; p[n * 3 + k + 2] = P[k + 2] - z * th;
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
}

/* ---------- shortcuts ---------- */
export const box = (w, h, d, r = .02, s = 3) => new RoundedBoxGeometry(w, h, d, LITE ? Math.min(s, r > .03 ? 2 : 1) : s, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
export const lathe = (pts, n = 32) => { // profiles may be listed in either direction; orient them so faces point outward
  let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return new THREE.LatheGeometry((a < 0 ? [...pts].reverse() : pts).map(p => new THREE.Vector2(p[0], p[1])), few(n, .72, 16));
};
export const ball = (r, s = 24) => { s = few(s, .7, 14); return new THREE.SphereGeometry(r, s, Math.max(LITE ? 8 : 10, s * .7 | 0)); };
export const cyl = (r1, r2, h, n = 24, b = .008) => lathe([[0, 0], [r2 - b, 0], [r2, b], [r1, h - b], [r1 - b, h], [0, h]], n);

/* ---------- Batch: merge many coloured parts into one mesh plus its ink outline ---------- */
export class Batch {
  constructor() { this.l = []; }
  add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1, o = {}) {
    const g = new THREE.BufferGeometry(), n = geo.attributes.position.count;
    g.setAttribute('position', geo.attributes.position.clone()); g.setAttribute('normal', geo.attributes.normal.clone());
    if (geo.index) g.setIndex(geo.index.clone()); else g.setIndex([...Array(n).keys()]);
    if (geo.attributes.color && !color) g.setAttribute('color', geo.attributes.color.clone());
    else { const c = new THREE.Color(color), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    g.setAttribute('aOl', new THREE.BufferAttribute(new Float32Array(n).fill(o.ol ?? 1), 1));
    const S = Array.isArray(s) ? V(...s) : V(s, s, s);
    g.applyMatrix4(new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), S)); this.l.push(g); return this;
  }
  // a big static thing in pieces of about `cell`, so that what is off screen is not drawn; wide parts such as roads stay together
  split(cell) {
    const by = new Map(); for (const g of this.l) { g.computeBoundingSphere(); const { center: c, radius: r } = g.boundingSphere, k = r > cell * .6 ? 'wide' : Math.floor(c.x / cell) + ',' + Math.floor(c.z / cell); by.has(k) ? by.get(k).push(g) : by.set(k, [g]); }
    return [...by.values()].map(l => { const b = new Batch(); b.l = l; return b; });
  }
  build(o = {}) {
    const G = new THREE.Group(), g = mergeGeometries(this.l), m = new THREE.Mesh(g, o.mat || toon({ vc: 1, ...o }));
    m.castShadow = o.cast ?? true; m.receiveShadow = true; G.add(m); G.mesh = m;
    if (o.outline !== false) { const l = new THREE.Mesh(g, o.line || ink({ vc: 1, aol: 1, w: o.ow })); G.add(l); G.ink = l; }
    return G;
  }
}
// single mesh + outline
export function part(geo, o = {}) {
  const G = new THREE.Group(), m = new THREE.Mesh(geo, o.mat || toon(o)); m.castShadow = o.cast ?? true; m.receiveShadow = true; G.add(m); G.mesh = m;
  if (o.outline !== false) { const l = new THREE.Mesh(geo, ink({ color: o.ink || o.color, vc: o.vc, w: o.ow })); G.add(l); G.ink = l; } return G;
}
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.ctx = x; if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t;
}
