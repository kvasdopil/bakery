# GS1 - Play every order

Status: Active (2026-12-25)

## Setup

- Seed: [fresh order](../seeds/index.md), the console hook that sets out an order from the start. Repeat for `rolls`, `cake`, `ginger` and `bread`.
- After changing a shader, a shape builder or the drawing itself, do this with the [light picture](../seeds/index.md) too.
- Keep the tab in front: the game stands still in a hidden one.

## Action

Paste in the console after pressing "Start baking". Clove follows the hints and plays every mini-game herself.

```js
const bake = async id => {
  __g.pg.all = 1;
  await __g.lay(id, 1);
  while (!__g.F.done) {
    __g.use(__g.O.goal());
    do await new Promise(r => setTimeout(r, 300)); while (__g.busy && !__g.F.done);
  }
  __g.pg.all = 0;
};
await bake('rolls');
```

## Assertions

- `__g.F.done` becomes 1.
- Clove ticks the order off, and the chalkboard menu opens with its result and stars.
- Her head, hair, apron and body move as one while she walks.
- The console shows no errors. A script error is logged, not thrown, so look.

## Covers

- Every hotspot the four orders use, and every mini-game through its bot.
- Not covered: playing the games by hand. Try the ones you changed yourself.
