// Everything in the room that is a picture: portraits, a birthday photo, a drawing on the fridge, the little
// scenes behind the calendar doors. The painted ones come from art/; labels, handwriting and door numbers are
// canvas drawings, so they stay sharp. All are large because the camera goes right up to them.
import { canvasTex } from './geo.js';

const { sin, cos, PI } = Math, FONT = 'Gluten, "Comic Sans MS", cursive', INK = '#5a2a12', TAU = PI * 2;

const pen = x => ({
  el(a, b, c, d, f, r = 0, line = 1) { x.beginPath(); x.ellipse(a, b, c, d, r, 0, TAU); if (f) { x.fillStyle = f; x.fill(); } if (line) x.stroke(); },
  path(f, fill, line = 1) { x.beginPath(); f(x); if (fill) { x.fillStyle = fill; x.fill(); } if (line) x.stroke(); },
  text(s, a, b, size, c = INK, w = 700, al = 'center') { x.fillStyle = c; x.font = `${w} ${size}px ${FONT}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(s, a, b); },
});
const start = (x, w, h, W, H) => { x.setTransform(w / W, 0, 0, h / H, 0, 0); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = INK; x.lineWidth = 9; return pen(x); };

/* ---------- painted pictures ---------- */
// art/<name>.webp holds every state of one picture side by side (tools/art.mjs makes them). Until it has loaded,
// or if it never does, the picture is a plain sheet of its own background colour.
const ART = { manager: [4, '#fbb12f'], family: [3, '#b3c877'], breads: [3, '#b3c877'], photo: [2, '#6fb598'], crayon: [3, '#fffaf0'], calendar: [1, '#12356f'] }, files = {};
const file = n => files[n] ||= Object.assign(new Image(), { src: new URL(`../art/${n}.webp`, import.meta.url).href });
export const fetchArt = () => Object.keys(ART).forEach(file);   // the other orders' pictures, ahead of need
export const KINFOLK = ['Nana Crumpet', 'Uncle Rye', 'Cousin Bun'];
// a texture of one state; .show(i) changes it
export function painted(name, w, h, i = 0) {
  const [n, blank] = ART[name], im = file(name), t = canvasTex(w, h, () => {}), paper = name === 'crayon';
  t.show = j => {
    i = j; const x = t.ctx, s = im.naturalWidth / n, k = paper ? .92 : 1; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = blank; x.fillRect(0, 0, w, h);
    if (s) { if (paper) x.globalCompositeOperation = 'multiply'; x.drawImage(im, i * s, 0, s, im.naturalHeight, w * (1 - k) / 2, 0, w * k, h * k); x.globalCompositeOperation = 'source-over'; }
    if (paper) { const p = start(x, w, h, 256, 320); p.text('LOAF', 128, 306, 24, '#c94406'); if (i === 2) { p.text('BURP', 212, 28, 24, '#5b86c4'); x.strokeStyle = '#5b86c4'; x.lineWidth = 4; p.path(q => { q.moveTo(200, 46); q.lineTo(194, 56); }); } }
    t.needsUpdate = true;
  };
  t.show(i); if (!im.complete) im.addEventListener('load', () => t.show(i)); return t;
}

/* ---------- the back of the birthday photo ---------- */
export function agefiveBack(x, w, h) {
  const p = start(x, w, h, 640, 520); x.fillStyle = '#ecd2a4'; x.fillRect(0, 0, 640, 520); x.fillStyle = 'rgba(150,96,48,.10)'; for (let i = 0; i < 60; i++) x.fillRect((i * 197) % 640, (i * 83) % 520, 26 + i % 5 * 12, 2.5);
  x.save(); x.translate(320, 236); x.rotate(-.035); p.text('Clove, age 5', 0, -118, 66, '#8c3a1c'); p.text('Asked for one slice.', 0, -18, 50); p.text('Took the whole cake.', 0, 58, 50); p.text('Wasn\'t sorry.', 0, 140, 58, '#c94406'); x.restore(); x.lineWidth = 7; x.strokeStyle = '#c94406'; p.path(q => { q.moveTo(212, 416); q.quadraticCurveTo(330, 396, 436, 410); });
  x.strokeStyle = INK; x.lineWidth = 6; p.path(q => { q.moveTo(560, 452); q.bezierCurveTo(516, 420, 530, 380, 560, 404); q.bezierCurveTo(590, 380, 604, 420, 560, 452); }, '#f0705a');
}

/* ---------- twelve small doors ---------- */
export function calendarDoors(x, w, h) { const C = [['#d9432a', '#fff3df'], ['#fff3df', '#c94406'], ['#4c8a55', '#fff3df'], ['#ffd05a', '#8c3a1c']], N = [7, 2, 11, 5, 9, 12, 1, 8, 4, 10, 6, 3]; for (let i = 0; i < 12; i++) { const cw = w / 4, ch = h / 3, [a, b] = C[(i + (i / 4 | 0)) % 4]; x.setTransform(cw / 160, 0, 0, ch / 160, (i % 4) * cw, (i / 4 | 0) * ch); x.fillStyle = a; x.fillRect(0, 0, 160, 160); x.strokeStyle = b; x.globalAlpha = .75; x.lineWidth = 5; x.setLineDash([12, 9]); x.strokeRect(14, 14, 132, 132); x.setLineDash([]); x.globalAlpha = 1; pen(x).text(N[i], 80, 86, 78, b); x.beginPath(); x.arc(134, 82, 7, 0, TAU); x.fillStyle = b; x.fill(); } x.setTransform(1, 0, 0, 1, 0, 0); }

/* ---------- toast ---------- */
export const toastPic = s => (x, w, h) => {
  const p = start(x, w, h, 200, 180), T = [['#f3d9a6', '#d9a866'], ['#e6a95a', '#a9622c'], ['#c27a3c', '#6f3a1a']][s]; x.fillStyle = T[0]; x.fillRect(0, 0, 200, 180); x.strokeStyle = T[1]; x.lineWidth = 16; x.strokeRect(0, 0, 200, 180); if (!s) { x.fillStyle = 'rgba(190,130,70,.35)'; for (let i = 0; i < 26; i++) { x.beginPath(); x.ellipse(26 + (i * 67) % 150, 24 + (i * 41) % 130, 4 + i % 3 * 2, 3 + i % 2 * 2, 0, 0, TAU); x.fill(); } return; }
  x.strokeStyle = T[1]; x.lineWidth = 9; const f = s === 2 ? 'rgba(70,30,12,.28)' : 'rgba(150,80,30,.24)'; for (const d of [-1, 1]) p.path(q => { q.moveTo(100 + d * 58, 84); q.lineTo(100 + d * 56, 34); q.lineTo(100 + d * 20, 56); }, f); p.el(100, 98, 64, 52, f); for (const d of [-1, 1]) if (s === 2) p.path(q => { q.moveTo(100 + d * 28, 104); q.bezierCurveTo(100 + d * 28 - 20, 88, 100 + d * 28 - 8, 74, 100 + d * 28, 86); q.bezierCurveTo(100 + d * 28 + 8, 74, 100 + d * 28 + 20, 88, 100 + d * 28, 104); }, T[1]); else p.path(q => q.arc(100 + d * 28, 90, 11, .1, PI - .1)); p.path(q => { q.moveTo(94, 108); q.lineTo(106, 108); q.lineTo(100, 114); q.closePath(); }, T[1]); p.path(q => q.arc(90, 116, 10, .1, PI * .9)); p.path(q => q.arc(110, 116, 10, .1, PI * .9)); x.setTransform(1, 0, 0, 1, 0, 0);
};
export const labelPic = (s, bg = '#fffaf0', c = INK) => (x, w, h) => { const p = pen(x); x.fillStyle = bg; x.fillRect(0, 0, w, h); let z = h * .62; x.font = `700 ${z}px ${FONT}`; z *= Math.min(1, w * .88 / x.measureText(s).width); p.text(s, w / 2, h * .56, z, c); };
