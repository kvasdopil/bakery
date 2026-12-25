// Out of the shop door on foot: the bike by the wall, a pot of paint beside it, and a street to walk along.
import * as THREE from 'three';
import { V, clamp, lerp, sstep, box, cyl, lathe, Batch, part } from './geo.js';
import { paint } from './flavours.js';
import { K } from './market.js';

const { sin, cos, PI, abs, hypot } = Math, Q = PI / 2;
export const BIKE = { x: 1.12, off: -1.44 };                    // where it is parked: along the street, and from the middle of the road
const POT = { x: 2.02, off: -1.42 }, DOOR = { x: -.86, off: -1.30 };
// where she stands for each of them, and which way she turns
const SPOT = { bike: [.42, -1.12, 1.10], paint: [1.80, -1.17, -1.05], door: [DOOR.x, -1.30, PI] };
const NAMES = { bike: 'Ride the bike', paint: 'Paint the bike', door: 'Back inside' };

/* ---------- a crate, a tin of paint and a brush ---------- */
export function paintPot() {
  const G = new THREE.Group(), b = new Batch(), b1 = (w, h, d, r = .012) => box(w, h, d, r, 1);
  for (const s of [-1, 1]) { b.add(b1(.36, .07, .025), '#d08a4e', [0, .055, s * .13]).add(b1(.36, .07, .025), '#d08a4e', [0, .155, s * .13]); for (const q of [-1, 1]) b.add(b1(.035, .20, .035), '#a2603a', [s * .16, .10, q * .11]); }
  b.add(b1(.38, .03, .29), '#e0a25e', [0, .205, 0]);
  b.add(lathe([[0, 0], [.092, 0], [.092, .012], [.086, .02], [.086, .150], [.094, .158], [.094, .170], [.082, .170], [.080, .140], [0, .140]], 26), '#e9e2d6', [-.05, .22, 0]).add(new THREE.TorusGeometry(.098, .006, 6, 24, PI).rotateX(.5), '#a59a8c', [-.05, .365, .0], [0, 0, PI], 1, { ol: .5 });
  G.add(b.build());
  const wet = [part(cyl(.081, .081, .012, 24), { color: '#e8452c' }), part(b1(.030, .085, .014, .007), { color: '#e8452c' }), part(b1(.022, .050, .014, .007), { color: '#e8452c' })]; wet[0].position.set(-.05, .366, 0); wet[1].position.set(-.075, .345, .092); wet[2].position.set(-.035, .360, .093);
  const label = part(cyl(.088, .088, .060, 24), { color: '#fff3df' }); label.position.set(-.05, .262, 0); G.add(...wet, label);
  const brush = new THREE.Group(), q = new Batch(); q.add(cyl(.011, .015, .15, 10), '#c98a4e', [0, .045, 0]).add(b1(.044, .034, .020, .006), '#b9b2a6', [0, .035, 0]); const tip = part(b1(.042, .052, .018, .007), { color: '#e8452c' }); tip.position.y = -.004; brush.add(q.build(), tip); brush.lip = [0, -.028, 0]; brush.grip = { x: 0, y: .105, z: 0, r: .015 };
  G.home = { p: V(.005, .395, -.02), r: [.1, .4, -.42] }; brush.position.copy(G.home.p); brush.rotation.set(...G.home.r); G.add(brush); G.brush = brush; wet.push(tip);
  G.tint = c => { G.now = c[2]; for (const m of wet) paint(m, c); };
  return G;
}

export function stroll(k, t) {
  const { C, W, sfx, puff, emote, tween, wait, say, scene, G: PG } = k, { street, at, bk, pot } = t, cam = { x: 0, y: 1.2, z: 0, d: 7, p: .1, w: .2 }, api = { cam, pick: null };
  const place = (o, f) => at(...street(o, f)), hot = {}, ray = new THREE.Raycaster(), P = V();
  let deliver = false, live = null, T = 0, turnTo = 0, ring = 0;
  const mark = new THREE.Mesh(new THREE.RingGeometry(.085, .115, 36).rotateX(-Q), new THREE.MeshBasicMaterial({ color: '#fff8ea', transparent: true, opacity: 0, depthWrite: false })); mark.visible = false; scene.add(mark);

  /* names over the things to click, as real buttons */
  const box0 = document.createElement('div'); box0.id = 'spots'; box0.hidden = true; document.body.append(box0);
  for (const id in NAMES) { const b = document.createElement('button'); b.type = 'button'; b.className = 'dot'; b.innerHTML = `<span>${NAMES[id]}</span>`; b.onclick = () => choose(id); box0.append(b); hot[id] = { b, top: V(), box: new THREE.Box3() }; }
  const measure = () => {
    const s = (id, x, off, w, h, d, up) => { const c = place(x, off); hot[id].box.setFromCenterAndSize(c.clone().setY(h / 2), V(w, h, d)); hot[id].top.copy(c).setY(up); };
    s('bike', BIKE.x, BIKE.off, 1.35, 1.35, .7, 1.52); s('paint', POT.x, POT.off, .55, .62, .5, .74); s('door', DOOR.x, -1.80, 1.05, 2.0, .5, 1.36);
  };

  /* walking: along the street, round the crates, the bike and the paint */
  const inner = x => Math.max(lerp(-.72, -1.26, sstep(-5.7, -4.5, x)), lerp(-1.26, -1.02, sstep(.40, .75, x) * (1 - sstep(2.3, 2.7, x)))), offOf = p => p.z / K - t.OZ / K - street(p.x / K)[2];
  const walkTo = (x1, o1) => { const x0 = C.pos.x / K, o0 = offOf(C.pos), n = Math.max(1, Math.ceil(abs(x1 - x0) / .45)), R = []; for (let i = 1; i <= n; i++) { const u = i / n, x = lerp(x0, x1, u), p = place(x, i === n ? o1 : Math.max(inner(x), lerp(o0, o1, u))); R.push([p.x, p.z]); } return C.go(R); };
  const choose = id => { if (!live || live.pick) return; const me = live.go = {}, [x, o, yaw] = SPOT[id]; sfx.pop(2); C.mood = 'smile'; C.look = hot[id].top.clone().setY(.9); walkTo(x, o).then(ok => { if (!live || live.go !== me || ok === false) return; C.look = null; C.tyaw = yaw; live.pick = id; }); };
  const under = p => { ray.setFromCamera({ x: p.x / k.vw * 2 - 1, y: 1 - p.y / k.vh * 2 }, k.cam); let best = null, bd = 1e9; for (const id in hot) if (ray.ray.intersectBox(hot[id].box, P)) { const d = P.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = id; } } return best; };

  api.game = () => { api.pick = null; live = { pick: null, go: null }; box0.hidden = false; hot.bike.b.classList.toggle('next', deliver); const pad = document.querySelector('#pad'); return {
    id: 'street', free: true, icon: 'tap', text: deliver ? 'Click the bike to deliver the rolls.' : 'Click the street to walk, or the bike to ride.', finish: 'Back inside', ready: () => true,
    step(p) {
      const id = under(p); pad.style.cursor = id ? 'pointer' : ''; for (const n in hot) hot[n].b.classList.toggle('on', n === id);
      if (p.up) { if (id) choose(id); else { const g = PG.onY(0); if (g) { live.go = null; const x = clamp(g.x / K, -8.3, 3.7), o = clamp(offOf(g), inner(x), .62), q = place(x, o); C.look = null; C.mood = 'smile'; walkTo(x, o); mark.position.copy(q).setY(.03); ring = 1; } } }
      if (live.pick) { api.pick = live.pick; return true; } return false;
    },
    bot: v => [...PG.scr(hot.bike.box.getCenter(V())), v % 1.4 > 1.1 && v % 1.4 < 1.3]
  }; };
  api.close = () => { live = null; box0.hidden = true; document.querySelector('#pad').style.cursor = ''; };

  api.enter = d => {
    deliver = d; T = 0; ring = 0; mark.visible = true; mark.material.opacity = 0; pot.visible = true; pot.brush.visible = true; const p = at(...street(POT.x, POT.off)); pot.position.copy(p).setY(0); pot.rotation.y = .12; measure();
    const q = place(DOOR.x, -1.62); C.place(q.x, q.z, 0); C.free(); C.rest(); C.look = null; C.mood = 'smile'; frame();
  };
  api.arrive = async () => { sfx.bell(); const p = place(k.vw < k.vh ? -.30 : DOOR.x + .25, -1.08); await C.go([[p.x, p.z]]); C.tyaw = .35; };
  const frame = () => {   // her, and the bike too while it is near
    const slim = k.vw < k.vh, x = C.pos.x, d = BIKE.x * K - x, m = x + clamp(d * .5, -1.2, 1.2) * (1 - sstep(3.2, 6, abs(d)));
    Object.assign(cam, slim ? { x: m, y: 1.10, d: 12 } : { x: m, y: 1.12, d: 6.9 }); cam.z = C.pos.z; cam.p = .12; cam.w = .16; api.d = cam.d; cam.d *= clamp(k.vw / k.vh / 1.1, .62, 1);
  };

  // the parcels go from her arms on to the rack
  api.load = async () => {
    const pk = W.pack; C.mood = 'joy'; const p0 = pk.position.clone(), p1 = bk.localToWorld(V(0, .72, -.46)), s0 = pk.scale.x; C.carry = null; C.cw = 0; await tween(.45, x => { pk.position.lerpVectors(p0, p1, x); pk.position.y += .45 * sin(x * PI); pk.scale.setScalar(s0 * lerp(1, .62, x)); });
    pk.visible = false; pk.scale.setScalar(s0); puff(p1, 9, { r: .05, v: .7, up: .4, t: .5 }); sfx.parcel(); for (const [i, b] of bk.boxes.entries()) { b.visible = true; tween(.28, x => b.scale.setScalar(Math.max(.01, x)), k.back); sfx.pop(i); await wait(.07); } await wait(.2);
  };
  // a few strokes of the brush on the back mudguard
  api.paint = async () => {
    const br = pot.brush, h0 = [br.position.clone(), br.rotation.clone()], spot = u => bk.localToWorld(V(.05, .70 + .05 * sin(u), -.60 + .08 * sin(u * .37))); C.mood = 'focus'; C.look = spot(0); await wait(.15); const t0 = T; C.hold(br, 'L', { at: () => spot((T - t0) * 6.5), tilt: [.55, 0, -.55] }); C.hand.L.tw = 1;
    for (let i = 0; i < 4; i++) { await wait(.42); sfx.swish?.(1); puff(spot(i), 3, { r: .025, v: .35, up: .2, t: .5, c: pot.now }); }
    C.drop(br); pot.add(br); br.position.copy(h0[0]); br.rotation.copy(h0[1]); br.scale.setScalar(1); C.free(); C.look = null; C.mood = 'joy'; emote('star', bk.localToWorld(V(0, 1.1, 0)), { s: .18, d: 1.1 }); sfx.star(2); await say('Good as new.', { mood: 'joy', t: .5 }); C.mood = 'smile';
  };
  api.mount = async () => { C.mood = 'joy'; const g = s => bk.steer.localToWorld(V(s * .262, .992, -.195)); C.aim('R', () => g(-1), 'down', .8, { r: .016 }); await wait(.32); sfx.bikeBell(); };
  api.leave = () => { api.close(); mark.visible = false; pot.visible = false; C.free(); C.rest(); C.look = null; };

  api.step = dt => {
    T += dt; const c = W.cat; c.position.copy(bk.steer.localToWorld(V(0, .862, .085))); c.scale.setScalar(.80); c.rotation.set(0, bk.rotation.y + bk.steer.rotation.y - Q, 0); W.catYaw = clamp((C.pos.x - c.position.x) * -.35, -.6, .6) + .15 * sin(T * .8);
    if (ring > 0) { ring = Math.max(0, ring - dt * 1.8); mark.scale.setScalar(.5 + (1 - ring) * 1.4); mark.material.opacity = ring; }
    if (live) { const [hx, hy] = PG.scr(V(C.pos.x, 2.05, C.pos.z)), fy = PG.scr(V(C.pos.x, 0, C.pos.z))[1];   // no dot on top of her
      for (const id in hot) { const [x, y] = PG.scr(hot[id].top), b = hot[id].b, on = x > 20 && x < k.vw - 20 && !(y > hy && y < fy && Math.abs(x - hx) < (fy - hy) * .17 + 14); b.style.visibility = on ? '' : 'hidden'; if (on) b.style.transform = `translate(${x.toFixed(1)}px,${(y).toFixed(1)}px)`; } }
    frame();
  };
  return api;
}
