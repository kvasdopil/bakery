// Everything the player can choose: icings, glazes, toppings, sweets and faces, with their little pictures.
import * as THREE from 'three';
import { V, rng, ball, sdfGeo, ell, smax } from './geo.js';
import { toon, ink } from './toon.js';

const { sin, cos, PI, abs, min, hypot, atan2 } = Math, svg = s => `<svg viewBox="0 0 44 44" aria-hidden="true">${s}</svg>`, INK = 'stroke="#4a2212" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
// id, name, colour, shade (and for the rolls, the colour of the swirl on top)
export const ICING = [['vanilla', 'Vanilla', '#fff1da', '#e6cba4', '#8a3f12'], ['straw', 'Strawberry', '#f99fa4', '#d56b76', '#a82a35'], ['blue', 'Blueberry', '#a9a8ea', '#7572c2', '#463c92'], ['pist', 'Pistachio', '#bddb90', '#88ad5e', '#4b7a2e'], ['choc', 'Chocolate', '#7f4829', '#512a13', '#fff1da']];
export const FROST = [['vanilla', 'Vanilla', '#fff3e0', '#e8cba6'], ['rose', 'Raspberry', '#f9b0bb', '#d67b8d'], ['mint', 'Mint', '#bde5d0', '#84b79e'], ['lemon', 'Lemon', '#ffe188', '#dfb04b'], ['cocoa', 'Cocoa', '#b27c58', '#825236']];
export const GLAZE = [['straw', 'Strawberry', '#f0705a', '#b83b2c'], ['choc', 'Dark chocolate', '#62331d', '#3a1a0a'], ['caramel', 'Caramel', '#e69a30', '#ad6416'], ['blue', 'Blueberry', '#7168cb', '#474093'], ['white', 'White chocolate', '#fff0d4', '#dfc394']];
export const SNOW = [['snow', 'Snow white', '#fff8ec', '#dfc9b4'], ['pink', 'Rosy', '#fab3bf', '#d67d8f'], ['mint', 'Minty', '#b5e4cc', '#7db69a'], ['sky', 'Frosty', '#aedaf0', '#74a8c6'], ['butter', 'Buttery', '#ffde88', '#dba94a']];
export const of = (list, id) => list.find(q => q[0] === id) || list[0], paint = (p, [, , c, s]) => { const a = new THREE.Color(c), b = new THREE.Color(s), u = p.mesh.material.uniforms; u.uBase.value.copy(a); u.uSh.value.set(b.r / a.r, b.g / a.g, b.b / a.b); if (p.ink) p.ink.material.uniforms.uBase.value.copy(a); };

const scatter = (f, n = 9) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, r = 4 + 4.3 * Math.sqrt(i) * 1.05; return f(22 + cos(a) * r, 22 + sin(a) * r, i); }).join('');
const RB = ['#f4631d', '#ffd05a', '#5f9a55', '#ff8fa8', '#6fb6de', '#fff3df'];
export const TOPS = [
  ['rainbow', 'Sprinkles', svg(scatter((x, y, i) => `<rect x="${(x - 5).toFixed(1)}" y="${(y - 2.2).toFixed(1)}" width="10" height="4.6" rx="2.3" fill="${RB[i % 6]}" stroke="#4a2212" stroke-width="1.6" transform="rotate(${i * 67} ${x.toFixed(1)} ${y.toFixed(1)})"/>`))],
  ['chips', 'Choc chips', svg(scatter((x, y, i) => `<path d="M${x.toFixed(1)} ${(y - 5).toFixed(1)}q1 5 5 7q-5 3-10 0q4-2 5-7z" fill="${i % 3 ? '#6b3a20' : '#8d5230'}" stroke="#2f1508" stroke-width="1.5"/>`, 7))],
  ['nuts', 'Hazelnuts', svg(scatter((x, y, i) => `<path d="M${(x - 5).toFixed(1)} ${y.toFixed(1)}l3-4 6 1 1 5-5 3z" fill="${i % 2 ? '#dba45a' : '#f0cf96'}" stroke="#4a2212" stroke-width="1.6" stroke-linejoin="round" transform="rotate(${i * 50} ${x.toFixed(1)} ${y.toFixed(1)})"/>`, 7))],
  ['pearl', 'Sugar pearls', svg(scatter((x, y, i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i % 3 ? 3.6 : 4.6}" fill="${i % 3 ? '#fffaf0' : '#ffd05a'}" stroke="#4a2212" stroke-width="1.6"/>`))],
];
export const SEEDS = [
  ['sesame', 'Sesame', svg(scatter((x, y, i) => `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="4.6" ry="2.8" fill="#fff0cc" stroke="#4a2212" stroke-width="1.5" transform="rotate(${i * 67} ${x.toFixed(1)} ${y.toFixed(1)})"/>`))],
  ['poppy', 'Poppy', svg(scatter((x, y) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.5" fill="#3a3550"/>`, 12))],
  ['oats', 'Oats', svg(scatter((x, y, i) => `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="6" ry="3.7" fill="${i % 2 ? '#e9c68a' : '#f7e1b4'}" stroke="#4a2212" stroke-width="1.5" transform="rotate(${i * 50} ${x.toFixed(1)} ${y.toFixed(1)})"/>`, 7))],
  ['none', 'Plain crust', svg(`<path d="M8 30c-2-12 6-19 14-19s16 7 14 19z" fill="#d17c2a" ${INK}/><path d="M17 17l-2 8M24 16l-1 9M31 19l-1 7" fill="none" stroke="#fbe3b0" stroke-width="2.6" stroke-linecap="round"/>`)],
];
export const HARD = [ // what goes on the roof
  ['drop', 'Gumdrops', svg(`<path d="M9 33c0-14 5-23 13-23s13 9 13 23z" fill="#f4631d" ${INK}/><path d="M17 17c-2 3-2 5-2.500 8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`)],
  ['button', 'Choco buttons', svg(`<ellipse cx="22" cy="24" rx="14" ry="11" fill="#6fb6de" ${INK}/><path d="M13 20c2-3 5-4 8-4" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`)],
  ['star', 'Sugar stars', svg(`<path d="M22 6l5 11 12 1-9 8 3 12-11-7-11 7 3-12-9-8 12-1z" fill="#ffd05a" ${INK}/>`)],
  ['heart', 'Hearts', svg(`<path d="M22 37C4 25 7 9 16 9c4 0 6 4 6 4s2-4 6-4c9 0 12 16-6 28z" fill="#e23a25" ${INK}/>`)],
];
const mug = f => svg(`<path d="M7 26L9 7l8 6h10l8-6 2 19c0 7-6 12-15 12S7 33 7 26z" fill="#e09a45" ${INK}/><g fill="none" stroke="#4a2212" stroke-width="2.4" stroke-linecap="round">${f}</g>`);
export const FACES = [
  ['sleepy', 'Sleepy', mug('<path d="M12 23q3 3 6 0M26 23q3 3 6 0M22 28q-2 4-5 2M22 28q2 4 5 2"/>')], ['smug', 'Smug', mug('<path d="M12 22h6M26 22h6M12 19l6 1M32 19l-6 1M16 29q8 5 13-2"/>')],
  ['oh', 'Shocked', mug('<circle cx="15" cy="22" r="2.6"/><circle cx="29" cy="22" r="2.6"/><ellipse cx="22" cy="31" rx="2.6" ry="3.2"/>')], ['wink', 'Cheeky', mug('<path d="M12 23q3-4 6 0M26 22l6 2M26 25l6-1M16 28q6 6 12 0M23 31v3q2 1 3-1v-2" />')],
];

/* ---------- small things that land on top ---------- */
const nut = () => { const g = new THREE.IcosahedronGeometry(.0068, 0).toNonIndexed(); g.scale(1.1, .8, .9); g.computeVertexNormals(); return g; };
const BIT = {
  rainbow: { g: () => new THREE.CapsuleGeometry(.0034, .0125, 3, 8).rotateZ(PI / 2), c: ['#f4631d', '#ffd05a', '#5f9a55', '#ff7f9c', '#58a9d8', '#fffaf0'] }, chips: { g: () => new THREE.ConeGeometry(.0088, .0115, 10).translate(0, .003, 0), c: ['#6b3a20', '#5a2f19', '#8d5230'], up: 1 }, nuts: { g: nut, c: ['#dba45a', '#f0cf96', '#b9793a'] }, pearl: { g: () => ball(.0062, 10), c: ['#fffaf0', '#fffaf0', '#ffd05a'] },
  sesame: { g: () => ball(.0072, 8).scale(1.1, .45, .62), c: ['#fff0cc', '#fbe3b0', '#fff8e2'] }, poppy: { g: () => ball(.0040, 6), c: ['#3a3550', '#2c2840', '#55507a'] }, oats: { g: () => ball(.0105, 8).scale(1.1, .30, .68), c: ['#f7e1b4', '#e9c68a', '#fff0cf'] },
};
export function crumbs(n, top, size = 1.4) { // up to n bits lying on the surface y = top(x, z)
  const G = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(); let ms = [], k = ''; G.n = 0;
  G.kind = id => { if (id === k) return; k = id; for (const m of ms) { G.remove(m); m.dispose(); } ms = []; G.n = 0; if (!BIT[id]) return; const g = BIT[id].g(); ms = [toon({ color: '#fff', gloss: .4 }), ink({ color: '#fff', w: .55 })].map(q => { const m = new THREE.InstancedMesh(g, q, n); m.frustumCulled = false; m.count = 0; for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(BIT[id].c[i % BIT[id].c.length])); G.add(m); return m; }); };
  G.put = (x, z) => { if (!ms.length || G.n >= n) return 0; const i = G.n++, r = rng(i * 7 + (x * 9e3 | 0)), up = BIT[k].up; E.set(up ? 0 : (r() - .5) * .7, r() * 6.28, up ? 0 : (r() - .5) * .7); M.compose(V(x, top(x, z) + .002 * size, z), Q.setFromEuler(E), V(1, 1, 1).multiplyScalar((.85 + r() * .35) * size)); for (const m of ms) { m.setMatrixAt(i, M); m.count = G.n; m.instanceMatrix.needsUpdate = true; } return 1; };
  G.clear = () => { G.n = 0; for (const m of ms) m.count = 0; }; return G;
}

/* ---------- sweets that stick to walls and roofs, standing on y = 0 ---------- */
const SW = ['#f4631d', '#ffd05a', '#5f9a55', '#e23a25', '#fff3df', '#6fb6de', '#ff8fa8'], G2 = {}, flat = (f, r, h, s) => sdfGeo((x, y, z) => smax(f(x, z), abs(y - h) - h, .005), [-r, -.003, -r], [r, h * 2 + .003, r], s);
const SHAPE = {
  drop: () => sdfGeo((x, y, z) => smax(ell(x, y, z, 0, 0, 0, .0145, .021, .0145), -y, .004), [-.019, -.004, -.019], [.019, .026, .019], .0036), button: () => sdfGeo((x, y, z) => smax(ell(x, y, z, 0, .003, 0, .0165, .009, .0165), -y, .003), [-.021, -.004, -.021], [.021, .016, .021], .0036),
  star: () => flat((x, z) => { const a = atan2(x, z), k = abs(((a / (2 * PI) * 5 + 10) % 1) - .5) * 2; return (hypot(x, z) - .0095 - .0135 * k ** 1.25) * .62; }, .027, .0048, .0034), heart: () => flat((x, z) => { const X = abs(x) / .0195, Z = -z / .0195 + .12, q = Z - .72 * Math.sqrt(X); return (Math.sqrt(X * X + q * q) - .92) * .0125; }, .027, .0050, .0034),
};
export const COL = { drop: SW, button: ['#6fb6de', '#ff8fa8', '#5f9a55', '#ffd05a', '#7f4829'], star: ['#ffd05a', '#fff3df', '#ff8fa8'], heart: ['#e23a25', '#ff8fa8', '#f4631d'] };
export function sweet(kind, c) { const G = new THREE.Group(), g = G2[kind] ||= SHAPE[kind](), m = new THREE.Mesh(g, toon({ color: COL[kind][c % COL[kind].length], gloss: .7 })), l = new THREE.Mesh(g, ink({ color: COL[kind][c % COL[kind].length], w: .8 })); m.castShadow = true; G.add(m, l); return G; }
