// Mini games: one pointer (mouse, finger or arrow keys + space), one instruction card, up to three stars.
// A game is { id, text, icon, step(P, dt, t) -> true when finished, score() 0..1, bot(t) -> [x, y, down] }.
// The bot plays the game when the player asks Clove to do it, and its first moves are shown by the ghost hand.
import * as THREE from 'three';
import { V, clamp, lerp } from './geo.js';

const { sin, cos, PI, abs, min, max, hypot, atan2 } = Math, $ = q => document.querySelector(q);
const ICON = {
  warm: '<path d="M8 27c0-6 6-10 14-10s14 4 14 10-6 9-14 9-14-3-14-9zM16 27c0-3 3-4 6-4s6 2 6 4-3 4-5 3M15 12c-3-3 2-4 0-8M22 12c-3-3 2-4 0-8M29 12c-3-3 2-4 0-8"/>',
  circle: '<path d="M33 15a13 13 0 1 0 3 11M35 7v9h-9"/>', updown: '<path d="M22 6v32M14 14l8-8 8 8M14 30l8 8 8-8"/>', side: '<path d="M6 22h32M14 14l-8 8 8 8M30 14l8 8-8 8"/>',
  tap: '<path d="M22 6v8M22 30v8M6 22h8M30 22h8M10.500 10.500l5.500 5.500M28 28l5.500 5.500M33.500 10.500L28 16M16 28l-5.500 5.500"/>', hold: '<circle cx="22" cy="22" r="15"/><circle cx="22" cy="22" r="6" fill="currentColor"/>', draw: '<path d="M6 34c6-16 10-16 14-6s8 6 10-4 4-14 8-16"/>', aim: '<circle cx="22" cy="22" r="13"/><path d="M22 3v10M22 31v10M3 22h10M31 22h10"/>',
};
const HELP = 'Clove can do it', sw = a => a[0] === '#' ? `<s style="--c:${a}"></s>` : a;
const WORD = [['Rustic!', 'Homemade!', 'It has charm!'], ['Lovely!', 'Tidy!', 'Good hands!'], ['Perfect!', 'Chef\'s kiss!', 'Flawless!']];

export function games(k) {
  const { cam, sfx, wait } = k, P = { x: 0, y: 0, dx: 0, dy: 0, down: 0, hit: 0, up: 0, held: 0, tap: 0, used: 0, v: 0, rest: 0 }, keys = new Set(), pad = $('#pad'), card = $('#card'), aim = $('#aim'), ghost = $('#ghost'), pick = $('#pick'), grade = $('#grade'), bar = card.querySelector('.bar');
  let G = null, lx = 0, ly = 0, known = 0, choosing = null; const api = { all: 0, h: 0, get on() { return !!G || !!choosing; }, get id() { return G?.o.id; }, get P() { return P; }, get auto() { return !!G?.auto || !!api.all; }, get bot() { return G?.o.bot; } };

  /* ---------- screen and world ---------- */
  const tmp = V(), ray = new THREE.Raycaster(), pl = new THREE.Plane(), vw = () => k.vw, vh = () => k.vh;
  const scr = v => { tmp.copy(v).project(cam); return [(tmp.x + 1) / 2 * vw(), (1 - tmp.y) / 2 * vh()]; };
  const cast = () => { ray.setFromCamera({ x: P.x / vw() * 2 - 1, y: 1 - P.y / vh() * 2 }, cam); return ray; };
  const onPlane = (p, n) => { pl.setFromNormalAndCoplanarPoint(n, p); return cast().ray.intersectPlane(pl, V()); }, UP = V(0, 1, 0), onY = y => onPlane(V(0, y, 0), UP), facing = p => onPlane(p, cam.getWorldDirection(V()).negate());
  const ppu = v => { const a = scr(v), b = scr(v.clone().add(V(.1, 0, 0).applyQuaternion(cam.quaternion))); return hypot(b[0] - a[0], b[1] - a[1]) * 10; };
  const mark = (v, s = 1) => { aim.hidden = !v; if (!v) return; const [x, y] = scr(v); aim.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`; };

  /* ---------- pointer ---------- */
  // down: the button, a finger or space is held; held: that or an arrow key; hit and up: the frame it changed; tap: a quick press, on its release
  let finger = null, t0 = 0;
  const at = e => { P.x = e.clientX; P.y = e.clientY; known = 1; };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); if (e.button || P.down && !G?.auto) return; finger = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } at(e); if (e.pointerType === 'touch') { lx = P.x; ly = P.y; } if (G?.auto) return; P.down = P.hit = P.used = 1; pad.classList.add('dn'); });
  pad.addEventListener('pointermove', e => { if (G?.auto || P.down && finger !== null && e.pointerId !== finger) return; const d = hypot(e.clientX - P.x, e.clientY - P.y); at(e); if (G && G.t > .15 && (G.mv = (G.mv || 0) + d) > 24) P.used = 1; });
  const lift = () => { finger = null; if (P.down && !G?.auto) { P.down = 0; P.up = 1; } pad.classList.remove('dn'); }; for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (e.pointerId === finger) lift(); }); pad.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => { keys.clear(); lift(); });
  addEventListener('pointermove', e => { if (!G) { P.x = e.clientX; P.y = e.clientY; known = e.pointerType !== 'touch'; } }, { passive: true });
  addEventListener('keydown', e => { if (choosing) { const n = +e.key; if (n && choosing.ids[n - 1]) choosing.done(choosing.ids[n - 1]); return; } if (!G || G.auto || e.target.closest?.('#card')) return; if (/^(Arrow|Enter$| $)/.test(e.key)) { e.preventDefault(); P.used = 1; if (e.key[0] === 'A') keys.add(e.key); else if (!e.repeat) P.down = P.hit = 1; } else if (e.key === 'Escape') $('#skip').click(); });
  addEventListener('keyup', e => { keys.delete(e.key); if (G && !G.auto && (e.key === ' ' || e.key === 'Enter')) lift(); });
  $('#skip').onclick = () => { if (!G) return; if (G.o.finish && G.o.ready()) { G.over = 1; return; } G.auto = 1; P.down = 0; P.used = 1; pad.classList.add('auto'); };

  /* ---------- running a game ---------- */
  const play = o => new Promise(res => {
    G = { o, res, t: 0, auto: 0 }; Object.assign(P, { dx: 0, dy: 0, down: 0, hit: 0, up: 0, used: 0, v: 0, rest: 0 }); keys.clear(); if (!known) { P.x = vw() / 2; P.y = vh() / 2; } lx = P.x; ly = P.y;
    const text = k.touch ? o.text.replace(/\bClick\b/, 'Tap').replace(/\bclick\b/, 'tap') : o.text; card.querySelector('b').textContent = text; card.querySelector('.ico').innerHTML = ICON[o.icon || 'tap']; card.className = o.look || ''; $('#skip').textContent = HELP; $('#skip').className = ''; pad.setAttribute('aria-label', text); $('#live').textContent = text;
    const pr = $('#pal'); pr.hidden = !o.pal; if (o.pal) { pr.innerHTML = o.pal.list.map(([id, name, art]) => `<button type="button" data-p="${id}" aria-label="${name}" title="${name}" aria-pressed="${id === o.pal.now}">${sw(art)}</button>`).join(''); pr.onclick = e => { const b = e.target.closest('button'); if (!b) return; o.pal.set(b.dataset.p); sfx.pop(3); for (const q of pr.children) q.setAttribute('aria-pressed', q === b); pad.focus({ preventScroll: true }); }; }
    bar.hidden = !o.hud; bar.dataset.l = ''; pad.hidden = card.hidden = false; pad.className = ''; document.body.classList.add('gaming'); api.h = card.offsetHeight + 26; pad.focus({ preventScroll: true });
  });
  function over() {
    const g = G, o = g.o; G = null; pad.hidden = card.hidden = ghost.hidden = aim.hidden = true; document.body.classList.remove('gaming'); api.h = 0; let s = clamp(o.score ? o.score() : 1); if (g.auto && !api.all) s = min(s, .7);
    const n = o.free ? 0 : api.stars(s); if (n && !o.loose) k.F.st[o.id] = max(n, 0); if (n) stars(n); wait(n ? .5 : .15).then(() => g.res(s));
  }
  let gone = 0; function stars(n) { const w = WORD[n - 1]; grade.querySelector('b').textContent = w[Math.random() * w.length | 0]; grade.className = 'n' + n; grade.hidden = true; void grade.offsetWidth; grade.hidden = false; for (let i = 0; i < n; i++) wait(.08 + i * .13).then(() => sfx.star(i)); const me = ++gone; wait(1.5).then(() => { if (me === gone) grade.hidden = true; }); $('#live').textContent = `${grade.querySelector('b').textContent} ${n} of 3 stars`; }
  api.stars = s => s > .78 ? 3 : s > .45 ? 2 : 1;
  api.step = dt => {
    if (!G) return; const g = G, o = g.o; g.t += dt; const auto = g.auto || api.all;
    if (auto) { const b = o.bot(g.t); if (b) { const d = b[2] ? 1 : 0; if (d && !P.down) P.hit = 1; if (!d && P.down) P.up = 1; [P.x, P.y] = b; P.down = d; P.used = 1; } } else if (keys.size) { const s = 460 * dt; P.x = clamp(P.x + ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * s, 0, vw()); P.y = clamp(P.y + ((keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0)) * s, 0, vh()); }
    P.dx = P.x - lx; P.dy = P.y - ly; lx = P.x; ly = P.y; P.v = lerp(P.v, hypot(P.dx, P.dy) / dt, min(1, dt * 10)); P.rest = P.v > 25 || P.down || P.hit ? 0 : P.rest + dt; P.held = P.down || !auto && keys.size ? 1 : 0; if (P.hit) t0 = g.t; P.tap = P.up && g.t - t0 < .25 ? 1 : 0;
    const end = g.lock ? 0 : o.step(P, dt, g.t); P.hit = P.up = 0; if (end || g.over) return over(); if (G !== g) return;
    if (o.hud) { const h = o.hud(); bar.style.setProperty('--v', clamp(h.v)); bar.classList.toggle('zone', !!h.zone); bar.dataset.l = h.label || ''; if (h.zone) { bar.style.setProperty('--a', h.zone[0]); bar.style.setProperty('--b', h.zone[1]); } } if (o.finish) { const w = o.ready() ? o.finish : HELP; if ($('#skip').textContent !== w) { $('#skip').textContent = w; $('#skip').classList.toggle('go', w !== HELP); } }
    const show = o.id !== 'explore' && !auto && !g.lock && g.t > .35 && (!P.used || P.rest > 3.5 && !o.free); if (show !== !ghost.hidden) { ghost.hidden = !show; g.gt = 0; } if (show) { const b = (o.demo || o.bot)(g.gt += dt); if (b) { ghost.style.transform = `translate(${b[0].toFixed(1)}px,${b[1].toFixed(1)}px)`; ghost.classList.toggle('dn', !!b[2]); } }
  };
  const lock = p => { const g = G; g.lock = 1; return p.then(() => { g.lock = 0; }); };

  /* ---------- choosing ---------- */
  // list: [id, name, art]; every hover or focus is shown on the real thing through on(id)
  const choose = o => new Promise(res => {
    let cur = null; const box = $('#pick>div'), ids = o.list.map(q => q[0]), set = id => { if (cur === id) return; cur = id; o.on?.(id); for (const b of box.children) b.classList.toggle('on', b.dataset.c === id); };
    $('#pick h2').textContent = o.ask; box.innerHTML = o.list.map(([id, name, art]) => `<button type="button" data-c="${id}">${sw(art)}<b>${name}</b></button>`).join(''); pick.hidden = false; document.body.classList.add('gaming'); api.h = pick.offsetHeight + 26; sfx.pop(2);
    const done = id => { if (!choosing) return; choosing = null; set(id); pick.hidden = true; api.h = 0; document.body.classList.remove('gaming'); document.activeElement?.blur(); sfx.pick(); res(id); }; choosing = { ids, done };
    box.onpointerover = e => { const b = e.target.closest('button'); if (b && e.pointerType !== 'touch') set(b.dataset.c); }; box.onfocusin = e => { const b = e.target.closest('button'); if (b) set(b.dataset.c); }; box.onclick = e => { const b = e.target.closest('button'); if (b) done(b.dataset.c); };
    pick.onkeydown = e => { const l = [...box.children], i = l.indexOf(document.activeElement), s = /Right|Down/.test(e.key) || (e.key === 'Tab' && !e.shiftKey) ? 1 : /Left|Up/.test(e.key) || e.key === 'Tab' ? -1 : 0; if (s) { e.preventDefault(); l[(i + s + l.length) % l.length].focus(); } };
    const first = ids.includes(o.now) ? o.now : ids[Math.random() * ids.length | 0]; box.querySelector(`[data-c="${first}"]`).focus({ preventScroll: true }); set(first); if (api.all) wait(.5).then(() => done(first));
  });

  /* ---------- the moves ---------- */
  const wrap = a => atan2(sin(a), cos(a));
  // go round and round, anywhere on the screen
  const stir = o => { let cx, cy, a0 = null, q = 0, w = 0, good = 0, tot = 0, ang = 0; const n = o.turns || 7; return play({ id: o.id, text: o.text || 'Stir in circles', icon: 'circle', hud: () => ({ v: q }), step(p, dt) {
    if (cx === undefined) [cx, cy] = scr(o.at()); const e = min(1, dt * 2.2); cx += (p.x - cx) * e; cy += (p.y - cy) * e; let da = 0; if (p.used && hypot(p.x - cx, p.y - cy) > 9) { const a = atan2(p.y - cy, p.x - cx); if (a0 !== null) da = wrap(a - a0); a0 = a; } else a0 = null; if (abs(da) > 1.3) da = 0;
    w = lerp(w, da / dt, min(1, dt * 8)); ang += da; mark(o.at(), 1.9); q += min(abs(da), 15 * dt) / (2 * PI * n); const s = abs(w); if (s > 2) { tot += dt; if (s > 4.5 && s < 19) good += dt; } o.on(ang, w, min(1, q), dt); return q >= 1; }, score: () => tot ? good / tot * 1.12 : .5, bot: t => { const [x, y] = scr(o.at()); return [x + cos(t * 9) * 72, y + sin(t * 9) * 72, 0]; } }); };
  // hold to fill, let go inside the green band
  const fill = o => { let v = 0; const z = o.zone || [.68, .90], m = (z[0] + z[1]) / 2, c = () => scr(o.at()); return play({ id: o.id, text: o.text, icon: 'hold', hud: () => ({ v: v / 1.05, zone: [z[0] / 1.05, z[1] / 1.05] }), step(p, dt) { const on = p.down && v < 1.05; if (on) v += dt * (o.rate || .5); o.on(v, on, dt); return v >= 1.05 || (p.up && v > z[0] - .10); }, score: () => v >= z[0] && v <= z[1] ? 1 : 1 - (v < z[0] ? z[0] - v : v - z[1]) * 4.5 - .2, bot: () => [...c(), v < m], demo: t => [...c(), t % 1.9 < 1.35] }).then(s => { o.end?.(v); return s; }); };
  // something swings; press while it is in the green
  const swing = o => { let i = 0, f = 0, v = 0, sum = 0, tries = 0; const z = o.zone || [.68, 1], m = min(.98, (z[0] + z[1]) / 2 + .06), c = () => scr(o.at()); return play({ id: o.id, text: o.text, icon: 'tap', hud: () => ({ v, zone: z }), step(p, dt) { f += dt * o.speed(i); v = .5 - .5 * cos(f); o.on(v, i); if (p.hit) { tries++; if (v >= z[0] && v <= z[1]) { sum++; lock(o.hit(i, v)).then(() => { i++; f = 0; }); } else o.miss?.(v, i); } return i >= o.n; }, score: () => sum / max(1, tries), bot: () => [...c(), v > m] }); };
  // a ring closes on every beat; press when it lands
  const beat = o => { let B = 0, n = 0, miss = 0, sum = 0, last = -1, chk = 0, tk = 0; const c = () => scr(o.at()), D = o.every || .95; return play({ id: o.id, text: o.text, icon: 'tap', hud: () => ({ v: n / o.n }), step(p, dt) {
    B += dt / D; const k = Math.round(B), e = abs(B - k) * D, past = Math.floor(B - .3); if (Math.floor(B) > tk) { tk = Math.floor(B); sfx.tick(); } if (past > chk) { chk = past; if (last < past && n) miss++; } mark(o.at(), .62 + (1 - B % 1) * 1.5);
    if (p.hit) { if (e < .26 && last !== k) { last = k; const q = 1 - e / .26; sum += .45 + .6 * q; o.hit(n++, q); } else { miss += .5; o.miss?.(); } } return n >= o.n; }, score: () => sum / (n + miss * .4) * 1.05, bot: () => [...c(), B % 1 > .95 || B % 1 < .1] }); };
  // follow a line, a bit at a time; paths() are world points, on(i, u) moves the tool
  const trace = o => { let i = 0, j = 0, err = 0, cnt = 0; const N = o.fine || 40, paths = o.paths, pt = (u, q = paths[i]) => { const f = clamp(u) * (q.length - 1), a = min(q.length - 2, f | 0), v = q[a].clone().lerp(q[a + 1], f - a); return o.obj ? o.obj.localToWorld(v) : v; }; return play({ id: o.id, text: o.text, icon: 'draw', hud: () => ({ v: (i + j / N) / paths.length }), step(p, dt) {
    if (i >= paths.length) return true; const tol = max(36, vh() * .055); let b = -1, bd = tol; if (p.down) for (let q = j | 0; q <= min(N, (j | 0) + (o.look || 14)); q++) { const [x, y] = scr(pt(q / N)), d = hypot(x - p.x, y - p.y); if (d < bd) { bd = d; b = q; } } const go = b > j; if (go) { err += bd / tol; cnt++; j = min(b, j + dt * N * (o.rate || 1.6)); } mark(pt((j + 3) / N), .55); o.on(i, j / N, pt(j / N), p.down && go); if (j >= N - .5) { const me = i; j = 0; mark(null); lock(Promise.resolve(o.done?.(me))).then(() => { i++; }); } return false; },
    score: () => cnt ? 1.12 - err / cnt * .75 : .5, bot: t => { if (i >= paths.length) return null; return [...scr(pt((j + 5) / N)), t > .25]; }, demo: t => [...scr(pt(min(1, t % 2.6 / 2), paths[min(i, paths.length - 1)])), t % 2.6 < 2.1] }); };
  return Object.assign(api, { play, choose, stir, fill, swing, beat, trace, lock, scr, cast, onY, onPlane, facing, ppu, mark, wrap });
}
