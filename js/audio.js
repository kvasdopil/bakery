// The game clock triggers clips. Web Audio handles playback, pitch and fades.
const clips = {};
const reactions = {
  success: ['yes'], complete: ['yay'],
  greeting: ['greeting'], hum: ['hum'], think: ['hmm', 'mumble'],
  surprise: ['surprise'], taste: ['yum'], laugh: ['giggle', 'laugh'],
};
let nextReaction = 0;
const takes = {};
const names = [
  ...Object.values(reactions).flat(),
  'step', 'heel', 'pop', 'door', 'pick', 'oops', 'meow', 'purr', 'pour', 'morning',
  'tick', 'click', 'knock', 'brush', 'powder', 'splat', 'shake', 'crack', 'match',
  'motor', 'honk', 'quack', 'ding', 'bell', 'key', 'tada', 'wings', 'parcel', 'icing',
  'square', 'crowd', 'van', 'wheels', 'ducklings',
  'whistle', 'kettle', 'squeak', 'boing', 'burst', 'splash',
  'hello0', 'hello1', 'hello2', 'hello3', 'thanks0', 'thanks1', 'thanks2', 'thanks3',
];
let ctx, master, music, motor, icing, stirring = false, on = true, left = false, level = .32;
const vary = () => .96 + Math.random() * .08;

async function load(name) {
  try {
    const res = await fetch(new URL('../audio/' + name + '.mp3', import.meta.url));
    if (!res.ok) throw Error(res.statusText);
    clips[name] = await ctx.decodeAudioData(await res.arrayBuffer());
    if (name === 'morning') music = loop(name, level);
    if (name === 'motor' && stirring) startMixer();
  } catch (error) {
    console.warn('Could not load bakery audio', name, error);
  }
}

function voice(name, volume, rate, bus = master, pan) {
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = clips[name];
  source.playbackRate.value = rate;
  gain.gain.value = volume;
  source.connect(gain);
  const panner = pan == null ? null : ctx.createStereoPanner?.();
  if (panner) {
    panner.pan.value = pan;
    gain.connect(panner).connect(bus);
  } else gain.connect(bus);
  return { source, gain: gain.gain, pan: panner?.pan };
}

function loop(name, volume) {
  const v = voice(name, 0, 1);
  v.source.loop = true;
  v.source.start();
  v.gain.setTargetAtTime(volume, ctx.currentTime, .06);
  return v;
}

function play(name, volume = .7, rate = 1, duration, bus = master, pan) {
  if (!on || !clips[name] || ctx.state !== 'running') return;
  const { source, gain } = voice(name, volume, rate, bus, pan);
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
  music.gain.setTargetAtTime(level, t + duration, .28);
}

function startMixer() {
  if (motor || !clips.motor) return;
  motor = loop('motor', .48);
  motor.source.playbackRate.setValueAtTime(.72, ctx.currentTime);
  motor.source.playbackRate.linearRampToValueAtTime(1.16, ctx.currentTime + .19);
}

// One set of outdoor loops per visit. Smooth changes between game updates.
let street;
function bed(name, volume, rate = 1, pan = 0) {
  if (!clips[name]) return;
  let v = street.loops[name];
  if (!v) {
    v = street.loops[name] = voice(name, 0, rate, street.bus, pan);
    v.source.loop = true;
    v.source.start();
  }
  const t = ctx.currentTime;
  v.gain.setTargetAtTime(volume, t, .18);
  v.source.playbackRate.setTargetAtTime(rate, t, .15);
  v.pan?.setTargetAtTime(pan, t, .12);
}

function outside(active) {
  if (!ctx || active === !!street) return;
  if (active) {
    const bus = ctx.createGain();
    bus.connect(master);
    street = { bus, loops: {}, greetAt: 0, ducksAt: 0, replyEnd: 0 };
  } else {
    const t = ctx.currentTime;
    street.bus.gain.setTargetAtTime(0, t, .065);
    for (const v of Object.values(street.loops)) v.source.stop(t + .45);
    street = null;
  }
}

const side = dx => Math.max(-.72, Math.min(.72, dx / 6));
function streetMix(speed, vanDist, vanX, vanSpeed, peopleDist, peopleX, duckDist, duckX) {
  if (!street) return;
  const near = (d, range) => Math.max(0, 1 - d / range);
  bed('square', .15);
  bed('wheels', .29 * speed, .62 + speed * .55);
  bed('van', .29 * near(vanDist, 9), .75 + .23 * vanSpeed, side(vanX));
  bed('crowd', .19 * near(peopleDist, 6), 1, side(peopleX));
  if (on && duckDist < 5 && ctx.currentTime > street.ducksAt) {
    play('ducklings', .44 * near(duckDist, 7), vary(), null, street.bus, side(duckX));
    street.ducksAt = ctx.currentTime + 7 + Math.random() * 5;
  }
}

function greet(i, dx) {
  if (!street || !on || ctx.currentTime < street.greetAt) return;
  play('hello' + i, .55, 1, null, street.bus, side(dx));
  street.greetAt = ctx.currentTime + 4;
}

function reply(i, dx) {
  const name = 'thanks' + i;
  if (!street || !on || !clips[name]) return 0;
  // Let a previous doorstep line finish if two deliveries land close together.
  const start = Math.max(ctx.currentTime, street.replyEnd);
  const v = voice(name, .76, 1, street.bus, side(dx) * .55);
  v.source.start(start);
  street.replyEnd = start + clips[name].duration;
  street.greetAt = street.replyEnd + 1;
  return street.replyEnd - ctx.currentTime;
}

export const sfx = {
  outside, streetMix, greet, reply,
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
  react(mood) {
    if (!this.audible || ctx.currentTime < nextReaction) return;
    const choices = reactions[mood].filter(name => clips[name]);
    if (!choices.length) return;
    const index = takes[mood] || 0;
    const name = choices[index % choices.length];
    takes[mood] = index + 1;
    nextReaction = ctx.currentTime + 2.5;
    play(name, mood === 'hum' ? .45 : .66, mood === 'taste' ? 1.16 : 1);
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
  bell() { play('bell', .62, .68); },
  bikeBell() { play('bell', .67, .86); },
  icing(active) {
    if (active && !icing && clips.icing) {
      icing = loop('icing', .41);
      icing.source.playbackRate.value = .88 * vary();
    } else if (!active && icing) {
      const t = ctx.currentTime;
      icing.gain.setTargetAtTime(0, t, .018);
      icing.source.stop(t + .1);
      icing = null;
    }
  },
  // The sampled celesta is C6. Keep the pitches supplied by the mini-games.
  note(n, d = .5) { hush(d); play('key', .77, 2 ** ((n - 84) / 12), d * 1.18); },
  star(i) { play('key', .62, 2 ** (([76, 79, 84][i] - 84) / 12), .69); },
  tada() { hush(1.3); play('tada', .7); },
  whistle() { play('whistle', .42); },
  kettle() { play('kettle', .4); },
  squeak() { play('squeak', .46, vary()); },
  boing() { play('boing', .6, vary()); },
  burst() { play('burst', .72, vary()); },
  splash() { play('splash', .58, vary()); },
  // The kitchen radio is a volume knob for the backing track.
  radio(v) {
    level = v ? .56 : .32;
    if (music) music.gain.setTargetAtTime(level, ctx.currentTime, .25);
  },
};
