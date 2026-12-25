// Secondary motion: spring strands (ringlets, bow, ties), jiggling hair puff, and the apron cloth.
import * as THREE from 'three';
import { V, clamp, sstep, Shell } from './geo.js';
import { ink } from './toon.js';

const DOWN = V(0, -1, 0), _a = V(), _b = V(), _c = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), ONE = V(1, 1, 1);

// push a point out of a list of {a,b,r} capsules (world space)
export function collide(p, cols, pad = 0) {
  for (const c of cols) {
    _a.subVectors(c.B, c.A); _b.subVectors(p, c.A); const t = clamp(_b.dot(_a) / Math.max(_a.lengthSq(), 1e-6)); _c.copy(c.A).addScaledVector(_a, t);
    const d = p.distanceTo(_c), r = c.r + pad; if (d < r && d > 1e-5) p.addScaledVector(_b.subVectors(p, _c), (r - d) / d);
  }
}

/* Transform of a moving part, blended between the last frame and this one so substeps see smooth motion. */
export class Anchor {
  constructor(o) { this.o = o; this.p0 = V(); this.p1 = V(); this.q0 = new THREE.Quaternion(); this.q1 = new THREE.Quaternion(); this.s = V(1, 1, 1); this.q = new THREE.Quaternion(); this.p = V(); this.m = new THREE.Matrix4(); this.m0 = new THREE.Matrix4(); }
  push(cut) { this.p0.copy(this.p1); this.q0.copy(this.q1); this.o.matrixWorld.decompose(this.p1, this.q1, this.s); if (cut) { this.p0.copy(this.p1); this.q0.copy(this.q1); this.at(1); } }
  at(a) { this.m0.copy(this.m); this.p.lerpVectors(this.p0, this.p1, a); this.q.slerpQuaternions(this.q0, this.q1, a); this.m.compose(this.p, this.q, this.s); return this; }
}
/* Most of her own travel is handed straight to the hair and cloth; only the remainder is felt as inertia. */
export class Ride {
  constructor(line, spin) { this.line = line; this.spin = spin; this.a = V(); this.d = V(); this.c = 1; this.s = 0; }
  set(from, to, yaw) { this.a.copy(from); this.d.subVectors(to, from).multiplyScalar(this.line); this.c = Math.cos(yaw * this.spin); this.s = Math.sin(yaw * this.spin); }
  go(p) { const x = p.x - this.a.x, z = p.z - this.a.z; p.x = this.a.x + x * this.c + z * this.s + this.d.x; p.z = this.a.z - x * this.s + z * this.c + this.d.z; p.y += this.d.y; return p; }
}

/* A set of strands sharing one skinned mesh. Each strand is a chain of joints that wants to keep
   its rest shape but has inertia, drag and weight. Geometry is authored hanging along -Y. */
export class Strands {
  constructor(mat, o = {}) { this.mat = mat; this.o = o; this.s = []; this.bones = []; this.inv = []; this.geos = []; }
  // geoFn(weightFn) builds the strand; bend: per-joint rest rotation (Euler triple)
  add({ parent, pos, dir, twist = 0, len, n = 4, geo, stiff = 12, drag = .25, grav = 3, bend = [0, 0, 0], cols = [], pad = 0, lim = 0 }) {
    const base = new THREE.Quaternion().setFromUnitVectors(DOWN, V(...dir).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(DOWN, twist));
    const b0 = this.bones.length, L = len / n, st = { parent, pos: V(...pos), base, L, n, stiff, drag, grav, cols, pad, lim, bend: new THREE.Quaternion().setFromEuler(new THREE.Euler(...bend)), T: [], P: [], b0, init: false };
    for (let i = 0; i < n; i++) { const b = new THREE.Bone(); b.matrixAutoUpdate = false; this.bones.push(b); this.inv.push(new THREE.Matrix4().makeTranslation(0, i * L, 0)); st.T.push(V()); st.P.push(V()); }
    this.geos.push(geo(t => { const s = clamp(t * n - .5, 0, n - 1), i = Math.min(n - 1, Math.floor(s)), f = s - i; return i + 1 < n ? [[b0 + i, 1 - f], [b0 + i + 1, f]] : [[b0 + i, 1]]; }));
    this.s.push(st); return st;
  }
  build(scene, merge) {
    const g = merge(this.geos), sk = new THREE.Skeleton(this.bones, this.inv);
    for (const m of [this.mat, ink({ color: this.o.ink, w: this.o.ow })]) { const s = new THREE.SkinnedMesh(g, m); s.bind(sk, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = m === this.mat; s.receiveShadow = true; scene.add(s); (this.meshes ||= []).push(s); }
  }
  step(dt, ride) {
    const f = dt * 120, kv = clamp(dt / (this.h || dt), .5, 2); this.h = dt;
    for (const s of this.s) {
      const P = V().copy(s.pos).applyMatrix4(s.parent.m), Q = s.parent.q.clone().multiply(s.base), keep = Math.pow(1 - s.drag, f) * kv;
      for (let i = 0; i < s.n; i++) {
        if (i) Q.multiply(s.bend);
        const rest = _b.copy(DOWN).applyQuaternion(Q), T = s.T[i], O = s.P[i];
        if (!s.init || T.distanceToSquared(P) > 1) { T.copy(P).addScaledVector(rest, s.L); O.copy(T); }
        ride.go(T); ride.go(O); const nx = V().copy(T).addScaledVector(_c.subVectors(T, O), keep).addScaledVector(rest, s.stiff * dt * f * s.L * .6); nx.y -= s.grav * dt * dt * 4;
        const fix = () => { _c.subVectors(nx, P).normalize(); nx.copy(P).addScaledVector(_c, s.L); };
        fix(); if (s.cols.length) { collide(nx, s.cols, s.pad); fix(); }
        if (s.lim) { // a joint only bends so far, so a quick turn cannot throw a curl across the face
          const r = _b.copy(DOWN).applyQuaternion(Q), d = _c.subVectors(nx, P).normalize(), a = Math.acos(clamp(r.dot(d), -1, 1)), m = s.lim * (i ? 1 : 1.25); if (a > m) { const k = Math.sin(m) / Math.sin(a), q = Math.sin(a - m) / Math.sin(a); nx.set(r.x * q + d.x * k, r.y * q + d.y * k, r.z * q + d.z * k).normalize().multiplyScalar(s.L).add(P); }
        }
        O.copy(T); T.copy(nx);
        _c.subVectors(T, P).normalize(); _q2.setFromUnitVectors(_b.copy(DOWN).applyQuaternion(Q), _c); Q.premultiply(_q2);
        this.bones[s.b0 + i].matrixWorld.compose(P, Q, ONE); P.copy(T);
      }
      s.init = true;
    }
  }
}

/* Curly puff: one soft mass on the head, with the same inertia, drag and ride as the apron ties. */
export class Puff {
  constructor(scene, head, center, lobes, geo, mat, inkMat) {
    this.head = head; this.c = V(...center); this.l = lobes.map(l => ({ o: V(...l.o), r: l.r, p: V(), rot: new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...l.o).add(V(0, .03, .02)).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), l.o[0] * 40 + l.o[1] * 23)) }));
    this.p = V(); this.stiff = 215; this.drag = .15; this.reach = .055; this.meshes = [mat, inkMat].map((m, i) => { const im = new THREE.InstancedMesh(geo, m, lobes.length); lobes.forEach((l, k) => im.setColorAt(k, new THREE.Color(l.c))); im.frustumCulled = false; im.castShadow = !i; im.receiveShadow = true; scene.add(im); return im; });
  }
  step(dt, ride) {
    const Q = this.Q = this.head.q.clone(), c = _a.copy(this.c).applyMatrix4(this.head.m), f = dt * 120, kv = clamp(dt / (this.h || dt), .5, 2), y = c.y; this.h = dt; this.o ||= V();
    if (!this.init || this.p.distanceToSquared(c) > .2) { this.p.copy(c); this.o.copy(c); this.init = true; }
    ride.go(this.p); ride.go(this.o); const v = _b.subVectors(this.p, this.o).multiplyScalar(Math.pow(1 - this.drag, f) * kv); this.o.copy(this.p); this.p.add(v).addScaledVector(_c.subVectors(c, this.p), this.stiff * dt * dt);
    this.p.y += (y - this.p.y) * .5; _c.subVectors(this.p, c); const d = _c.length(); if (d > this.reach) this.p.copy(c).addScaledVector(_c, this.reach / d);   // steps do not bounce it, and it stays rooted
    _c.subVectors(this.p, c); this.l.forEach(l => { l.p.copy(l.o).applyQuaternion(Q).add(c).addScaledVector(_c, clamp(.75 + l.o.y * 2.4, .4, 1.25)); });   // the top trails further than the roots
  }
  write() {
    const M = new THREE.Matrix4(), S = V();
    this.l.forEach((l, i) => { S.setScalar(l.r); M.compose(l.p, _q.copy(this.Q).multiply(l.rot), S); for (const m of this.meshes) m.setMatrixAt(i, M); });
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }
}

/* Apron skirt: position-based cloth pinned along the waist, colliding with the legs. */
export class Cloth {
  constructor(scene, nu, nv, restFn, bone, mat, o = {}) {
    this.nu = nu; this.nv = nv; this.bone = bone; const n = nu * nv; this.R = new Float32Array(n * 3); this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.g = new Float32Array(n * 3);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const r = restFn(i / (nu - 1), j / (nv - 1)), k = (j * nu + i) * 3; this.R[k] = r[0]; this.R[k + 1] = r[1]; this.R[k + 2] = r[2]; }
    this.C = []; const con = (a, b, s) => { const x = this.R; this.C.push([a * 3, b * 3, Math.hypot(x[a * 3] - x[b * 3], x[a * 3 + 1] - x[b * 3 + 1], x[a * 3 + 2] - x[b * 3 + 2]), s]); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i; if (j < nv - 1) con(a, a + nu, 1); if (i < nu - 1) con(a, a + 1, .9); if (i < nu - 1 && j < nv - 1) { con(a, a + nu + 1, .35); con(a + 1, a + nu, .35); } if (j < nv - 2) con(a, a + 2 * nu, .12); if (i < nu - 2) con(a, a + 2, .1); }
    // the same links as flat arrays, which is what runs every step; a link between two pinned points does nothing
    const live = this.C.filter(c => c[1] >= nu * 3 || c[0] >= nu * 3); this.ab = new Uint16Array(live.flatMap(c => [c[0], c[1]])); this.Ls = new Float64Array(live.flatMap(c => { const a = c[0] < nu * 3 ? 0 : 1, b = c[1] < nu * 3 ? 0 : 1; return [c[2], c[3], a / (a + b), b / (a + b)]; }));
    this.shell = new Shell(nu, nv, o.th ?? .006); this.meshes = [mat, ink({ color: o.ink })].map((m, k) => { const s = new THREE.Mesh(this.shell.geo, m); s.frustumCulled = false; s.castShadow = !k; s.receiveShadow = true; scene.add(s); return s; });
    this.cols = []; this.wind = V();
  }
  step(dt, t, ride) {
    const { nu, nv, p, q, g, R, ab, Ls } = this, e = this.bone.m.elements, n = nu * nv, fr = dt * 120, kv = Math.pow(.945, fr) * clamp(dt / (this.h || dt), .5, 2); this.h = dt;
    for (let k = 0; k < n * 3; k += 3) { const x = R[k], y = R[k + 1], z = R[k + 2]; g[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; g[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; g[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
    if (!this.init || Math.hypot(p[0] - g[0], p[2] - g[2]) > .6) { p.set(g); q.set(g); this.init = true; }
    else for (let k = nu * 3; k < n * 3; k += 3) for (const v of [p, q]) { const x = v[k] - ride.a.x, z = v[k + 2] - ride.a.z; v[k] = ride.a.x + x * ride.c + z * ride.s + ride.d.x; v[k + 1] += ride.d.y; v[k + 2] = ride.a.z - x * ride.s + z * ride.c + ride.d.z; }
    const G = 6.4 * dt * dt, vm = .014 * fr;
    for (let j = 0; j < nv; j++) { const f = j / (nv - 1), hold = j < 1 ? 1 : 1 - Math.pow(1 - (.075 * (1 - f) + .017), fr); for (let i = 0; i < nu; i++) { const k = (j * nu + i) * 3; if (j < 1) { for (let a = 0; a < 3; a++) q[k + a] = p[k + a] = g[k + a]; continue; }
      const w = Math.sin(t * 1.3 + i * .35 + j * .2) * .06 * f * dt * dt * 4;
      for (let a = 0; a < 3; a++) { const v = clamp((p[k + a] - q[k + a]) * kv, -vm, vm); q[k + a] = p[k + a]; p[k + a] += v + (g[k + a] - p[k + a]) * hold + (a === 1 ? -G : w); } } }
    for (let it = 0; it < 5; it++) {
      for (let i = 0, k = 0; i < ab.length; i += 2, k += 4) { const a = ab[i], b = ab[i + 1], x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, m = (d - Ls[k]) / d * Ls[k + 1], fa = m * Ls[k + 2], fb = m * Ls[k + 3]; p[a] += x * fa; p[a + 1] += y * fa; p[a + 2] += z * fa; p[b] -= x * fb; p[b + 1] -= y * fb; p[b + 2] -= z * fb; }
      if (it % 2 === 0) for (const c of this.cols) { const ax = c.A.x, ay = c.A.y, az = c.A.z, bx = c.B.x - ax, by = c.B.y - ay, bz = c.B.z - az, bb = bx * bx + by * by + bz * bz || 1e-6, r = c.r + .016;
        for (let k = nu * 3; k < n * 3; k += 3) { const x = p[k] - ax, y = p[k + 1] - ay, z = p[k + 2] - az, h = clamp((x * bx + y * by + z * bz) / bb), X = x - bx * h, Y = y - by * h, Z = z - bz * h, d = X * X + Y * Y + Z * Z; if (d < r * r && d > 1e-9) { const e = Math.sqrt(d), m = (r - e) / e; p[k] += X * m; p[k + 1] += Y * m; p[k + 2] += Z * m; const s = m * .8; q[k] += X * s; q[k + 1] += Y * s; q[k + 2] += Z * s; } } } // a knee slides the cloth along, it does not kick it
    }
  }
  write() { this.shell.update(this.p); }
}
