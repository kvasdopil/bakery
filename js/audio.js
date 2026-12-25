// The game clock triggers clips. Web Audio handles playback, pitch and fades.
const clips = {};
const names = [
  'step', 'heel', 'pop', 'door', 'pick', 'oops', 'meow', 'purr', 'pour', 'morning',
  'tick', 'click', 'knock', 'brush', 'powder', 'splat', 'shake', 'crack', 'match',
  'motor', 'honk', 'quack', 'ding', 'bell', 'key', 'tada', 'wings', 'parcel',
];
let ctx, master, music, motor, stirring = false, on = true, left = false;
const vary = () => .96 + Math.random() * .08;

async function load(name) {
  try {
    const res = await fetch(new URL('../audio/' + name + '.mp3', import.meta.url));
    if (!res.ok) throw Error(res.statusText);
    clips[name] = await ctx.decodeAudioData(await res.arrayBuffer());
    if (name === 'morning') music = loop(name, .32);
    if (name === 'motor' && stirring) startMixer();
  } catch (error) {
    console.warn('Could not load bakery audio', name, error);
  }
}

function voice(name, volume, rate) {
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = clips[name];
  source.playbackRate.value = rate;
  gain.gain.value = volume;
  source.connect(gain).connect(master);
  return { source, gain: gain.gain };
}

function loop(name, volume) {
  const v = voice(name, 0, 1);
  v.source.loop = true;
  v.source.start();
  v.gain.setTargetAtTime(volume, ctx.currentTime, .06);
  return v;
}

function play(name, volume = .7, rate = 1, duration) {
  if (!on || !clips[name] || ctx.state !== 'running') return;
  const { source, gain } = voice(name, volume, rate);
  const t = ctx.currentTime;
  source.start(t);
  if (duration) {
    gain.setTargetAtTime(0, t + duration * .7, duration * .06);
    source.stop(t + duration);
  }
}

function hush(duration) {
  if (!music || !on) return;
  const t = ctx.currentTime;
  music.gain.cancelScheduledValues(t);
  music.gain.setTargetAtTime(.07, t, .04);
  music.gain.setTargetAtTime(.32, t + duration, .28);
}

function startMixer() {
  if (motor || !clips.motor) return;
  motor = loop('motor', .48);
  motor.source.playbackRate.setValueAtTime(.72, ctx.currentTime);
  motor.source.playbackRate.linearRampToValueAtTime(1.16, ctx.currentTime + .19);
}

export const sfx = {
  get audible() { return on && ctx?.state === 'running'; },
  start(onStateChange) {
    if (ctx) { ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = on ? .85 : 0;
    master.connect(ctx.destination);
    ctx.onstatechange = onStateChange;
    if (!document.hidden) ctx.resume();
    names.forEach(load);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ctx.suspend();
      else ctx.resume();
    });
  },
  toggle() {
    on = !this.audible;
    if (ctx) {
      if (on) ctx.resume();
      master.gain.setTargetAtTime(on ? .85 : 0, ctx.currentTime, .012);
    }
    return on;
  },
  step() {
    left = !left;
    play(left ? 'step' : 'heel', .17, vary());
  },
  pop(k = 0) { play('pop', .52, .78 + .055 * Math.min(k, 12)); },
  pick() { play('pick', .58); },
  no() { play('oops', .55); },
  tick() { hush(.84); play('tick', .55, .82); },
  click(v) { play('click', .48, v ? .94 : 1.12); },
  knock() { play('knock', .65, vary()); },
  creak(up = 1) { play('door', .61, up ? 1 : .82); },
  whoosh() { play('brush', .52, 1.55); },
  swish(v = 1) { play('brush', .24 * v, 2.4 * vary()); },
  powder(d = .75) { play('powder', .5, .89 / d); },
  pour() { play('pour', .66, vary()); },
  puff() { play('brush', .38, 1.85 * vary(), .45); },
  splat() { play('splat', .82, .82 * vary()); },
  shake() { play('shake', .36, 1.3 * vary()); },
  crack() { play('crack', .67, vary()); },
  match() { play('match', .7); },
  mixer(v) {
    stirring = !!v;
    if (stirring) startMixer();
    else if (motor) {
      const t = ctx.currentTime;
      motor.gain.setTargetAtTime(0, t, .04);
      motor.source.playbackRate.cancelScheduledValues(t);
      motor.source.playbackRate.setTargetAtTime(.65, t, .08);
      motor.source.stop(t + .28);
      motor = null;
    }
  },
  meow() { play('meow', .72, vary()); },
  purr() { play('purr', .58, 1, 1.12); },
  honk() { play('honk', .58); },
  wings() { play('wings', .44, vary()); },
  parcel() { play('parcel', .63, .93 * vary()); },
  quack() { play('quack', .74, vary()); },
  ding() { play('ding', .69); },
  bell() { play('bell', .88); },
  // The sampled celesta is C6. Keep the pitches supplied by the mini-games.
  note(n, d = .5) { hush(d); play('key', .77, 2 ** ((n - 84) / 12), d * 1.18); },
  star(i) { play('key', .62, 2 ** (([76, 79, 84][i] - 84) / 12), .69); },
  tada() { hush(1.3); play('tada', .7); },
};
