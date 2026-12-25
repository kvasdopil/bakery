# GS2 - The ride ends at the chalkboard

Status: Active (2026-12-25)

## Setup

- Seed: [rolls boxed](../seeds/index.md), the state just before the door. It skips the baking.
- Run `localStorage.removeItem('clove-bike')` and reload, so the bike has no colour yet.

## Action

1. Click the shop door. She walks out with the box, and nothing is asked.
2. Click the bike. She loads the parcels and the colour is asked, this once. Move the pointer without pressing: she waits. Hold to ride, let go to stop. Click the first ring before reaching the doorstep. Check that one parcel lands and the recipient finishes speaking. Deliver the others by clicking nearby or stopping inside the rings. `__g.pg.all = 1` lets Clove ride.
3. Wait for the cheer in the street and the fade.

## Assertions

- At the shop door she stands upright with her hand on the handle.
- Both hands stay on the handlebars, and Loaf is in the basket.
- A puddle splashes and barely slows her.
- After the fade Clove stands at the chalkboard, not at the door.
- The rolls get their tick and the menu opens with "All delivered" and the stars.
- Loaf is back in the bakery.

## Free ride

- With empty hands, use the door and then repeat via the map. Click along the street to walk, then click the bike: she rides off without a colour question. Check that a quick click rings the bell, a long hold does not, and stopping by a house delivers nothing. Cross the bridges and check that the way is clear. Look for ducks by the river.
- Return with Back inside or Escape. Check order progress and stars are unchanged. During the gingerbread order, check that the door first rings the bell and brings the cat to the mat, and leads outside after that.
- Click the paint pot, pick another colour, and reload the page. The bike still has it. With the boxed rolls in her arms she says her hands are full instead.
- Repeat the walk in a window of 375 by 812: she and the bike are both in view.

## Covers

- `door`, `street`, `bike`, the return from town, the ending every order shares.
