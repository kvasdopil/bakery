# Architecture

Status: Active (2026-12-25)

What each module owns and which way they depend on each other.

Related documents:

- [ADR 0001 No build step](../../adr/0001-no-build-step.md): Why these are plain modules loaded by the browser. Read this before adding a tool or a package.
- [ADR 0002 Everything is built from code](../../adr/0002-everything-is-built-from-code.md): How visual assets are built.
- [ADR 0006 Audio files](../../adr/0006-audio-files.md): How music and effects ship with the game.
- [ADR 0007 Painted pictures](../../adr/0007-painted-pictures.md): Where the portraits and photos come from. Read this before changing one.
- [Console hooks](../testing/seeds/index.md): The `window.__g` object. Read this to drive the game from the console.

## Modules

| Module | Owns |
| --- | --- |
| `geo.js` | Shape building: signed-distance sculpting, swept tubes, thin shells, batches, canvas textures, maths helpers |
| `toon.js` | The two materials everything uses, `toon()` and `ink()`, and the shared light values |
| `quality.js` | Whether this device gets the full or the light picture, and `few()`, which thins out round shapes on the light one |
| `sim.js` | Springs for hair and ribbons, the hair puff, the apron cloth |
| `clove.js` | Clove: body, face, walking, reaching, holding |
| `bakery.js` | The room, furniture, basic props and the cat |
| `decor.js` | The details that make the room lived in: bunting, clock, utensils, fairy lights, rug, lamp glow |
| `pictures.js` | What hangs on walls, fridge and frames: the painted sheets from `art/`, and labels and handwriting on canvas |
| `secrets.js` | The easter eggs of each order: shape, states, close-up |
| `bakes.js` | What the other orders need: cake, gingerbread house, cat loaf and their tools |
| `flavours.js` | Everything the player can choose, with colours and little pictures |
| `play.js` | The mini-game engine: pointer, card, choices, stars, the bot |
| `orders.js` | The four orders: steps, flags, scripts, lines |
| `town.js` | The town, the bike and the ride |
| `stroll.js` | The street outside the bakery: walking, the parked bike, the paint pot |
| `market.js` | The greengrocer, the basket and the grocery trip on foot |
| `audio.js` | Playback of music and effects from `audio/` |
| `game.js` | The main loop, camera, picking, speech, particles, the chalkboard menu |

## Boundaries

- `geo.js`, `toon.js` and `quality.js` know nothing about the game. `clove.js` and `sim.js` know nothing about orders.
- `game.js` puts it together and hands `orders.js` one object, `k`, with what a script may use.
- Static room parts go into one batch, so detail costs few draw calls. Only what moves is its own mesh.

## Time

- Everything moves in `tick(dt)`: animation, tweens and waits all run on game time, not on timers. A hidden tab stands still.
- An order script is an async function that awaits `tween`, `wait`, `go`, `say` and the mini-games.

## State

- An order's state is one flat object of flags, `F`. `sync()` sets the room to match it, so a script may only rely on what the flags can rebuild.
- An error inside a script is caught and logged by `use()`; the game carries on. When checking a change, look at the console.

## Sound

The title screen shows the game title, Start baking and the speaker button. It loads the clips and starts the music as soon as the browser permits playback. If autoplay is blocked, a click or keypress unlocks audio. Start baking keeps the same loop and mute setting. Late effects skip missed cues so they stay in sync with the action. The speaker button fades both music and effects.
Hiding the tab suspends the audio clock with the game. The backing track drops
in volume for timing ticks and individual sung or collected notes.

The kitchen radio is an easter egg that turns the backing track up; `sfx.radio(0)` returns it to its usual level.

Use `sfx.powder(duration)` for dry ingredients and `sfx.pour()` for liquid.
The mixer runs until `sfx.mixer(0)`, including when the player mutes mid-stir.

Clove uses short vocal reactions. She says “Yes!” at decorating milestones and “Yay!” at the end of an order. Other reactions are wordless. Her wave, puzzled and surprised expressions,
batter tasting, idle musical notes and celebrations can trigger a short vocal clip.
The title screen stays voice-free. Reactions are at least 2.5 seconds apart,
alternate takes when available and follow the speaker button.

The [delivery ride](../domain/delivery-ride.md) and the [grocery trip](../domain/grocery-trip.md) open a separate outdoor mix
on entry and fades it out on exit. The town supplies distances and speed ten
times per second. Web Audio smooths gain, stereo position and playback rate.
