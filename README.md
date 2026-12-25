# Clove's morning batch

A small 3D point-and-click adventure in a cel-shaded bakery. Walk Clove around the shop, pick an order on the chalkboard (cinnamon rolls, a birthday cake for the cat, a gingerbread house or a cat-shaped loaf), and do the stirring, rolling, icing and pouring yourself. The rolls end with a bike ride across town, the cake starts with a trip to the grocer, and every order hides a few easter eggs.

**Play it: https://kvasdopil.github.io/bakery/**

## Run it locally

There is no build step. Serve the folder and open it:

```bash
python3 -m http.server 8743
```

Then go to http://localhost:8743. three.js and the Gluten font load from a CDN, so you need to be online.

## What is where

| File | What it does |
| --- | --- |
| `index.html` | Page, styles and interface |
| `js/game.js` | Main loop, camera, clicking, speech, particles |
| `js/clove.js` | Clove: body, face, hands, walking |
| `js/sim.js` | Hair, apron and ribbon motion |
| `js/bakery.js`, `js/decor.js` | The room and everything in it |
| `js/orders.js`, `js/bakes.js`, `js/flavours.js` | The four orders, what gets baked, colours and choices |
| `js/play.js` | Mini-games |
| `js/town.js`, `js/stroll.js`, `js/market.js` | The bike ride, the street outside the bakery, and the grocery trip on foot |
| `js/secrets.js`, `js/pictures.js` | Easter eggs, and the pictures on the walls |
| `js/toon.js`, `js/geo.js` | Cel shading, outlines and shape building |
| `js/quality.js` | Picks the full or the light picture for the device |
| `js/audio.js` | Playback, fades and pitch changes |
| `audio/` | Original instrumental loop and short MP3 effects |
| `art/`, `tools/art.mjs` | Portraits and photos made with GPT Image, and the script and prompts that make them |

## Deploying

Every push to `main` goes live through [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

## How it works, and why

The rules of the game, the decisions behind it and how to check a change are in [`memory/`](memory/index.md).
