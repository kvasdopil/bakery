# Seed Index

Status: Active (2026-12-25)

Starting states for checking the game, set from the browser console through `window.__g`. Press "Start baking" first and wait for Clove to finish her greeting.

Related documents:

- [Scenario index](../scenarios/index.md): The flows that use these. Read this for what to do next.
- [Orders](../../domain/orders.md): The steps behind the flags. Read this to invent a new state that makes sense.

## Hooks

| Hook | What it does |
| --- | --- |
| `__g.lay(id, 1)` | Sets out an order from the start; without the 1, as it was left |
| `__g.F`, `__g.O.sync()` | The order's flags, and redrawing the room to match them |
| `__g.O.goal()` | The hotspot the hint would point at |
| `__g.use(id)` | Clicks a hotspot |
| `__g.pg.all = 1` | Clove plays every mini-game and makes every choice herself |
| `__g.auto = false`, `__g.tick(1 / 60)`, `__g.render()` | Stops the clock and steps it by hand, also in a hidden tab |
| `__g.C`, `__g.W`, `__g.cam` | Clove, the room, the camera |

## Full or light picture

Add `?gfx=lite` or `?gfx=full` to the address to choose one by hand. `__g.gfx` shows what is running: `lite`, the sharpness `dpr`, how often shadows are redrawn (`every`), and in `log` the steps taken because frames were slow. With `full` the game never steps down.

## Fresh order

```js
await __g.lay('rolls', 1);
```

## Rolls boxed

The rolls are iced and in the box in Clove's hands; the next click is the door.

```js
await __g.lay('rolls', 1);
Object.assign(__g.F, { milk: 1, cat: 1, flour: 2, cinn: 2, dough: 1, tray: 'box' });
__g.O.sync();
```

## Shopping done

The cake order after the grocery trip; the next click is the mixer.

```js
await __g.lay('cake', 1);
Object.assign(__g.F, { shop: 1, eggs: 1, berry: 1, candle: 1 });
__g.O.sync();
```

## Milk for the cat

Clove has the milk in her pocket; the next click is Loaf. Good for looking at a pour.

```js
await __g.lay('rolls', 1);
__g.F.milk = 1;
__g.O.sync();
```
