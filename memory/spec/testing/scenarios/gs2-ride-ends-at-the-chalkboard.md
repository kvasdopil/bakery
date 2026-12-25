# GS2 - The ride ends at the chalkboard

Status: Active (2026-12-25)

## Setup

- Seed: [rolls boxed](../seeds/index.md), the state just before the door. It skips the baking.

## Action

1. Click the shop door.
2. Pick a bike. Click the first ring before reaching the doorstep. Check that one parcel lands and the recipient finishes speaking. Deliver the others by clicking nearby or stopping inside the rings. `__g.pg.all = 1` lets Clove ride.
3. Wait for the cheer in the street and the fade.

## Assertions

- Both hands stay on the handlebars, and Loaf is in the basket.
- After the fade Clove stands at the chalkboard, not at the door.
- The rolls get their tick and the menu opens with "All delivered" and the stars.
- Loaf is back in the bakery.

## Free ride

- With empty hands, use the door and then repeat via the map. Choose Ride. Check that clicking rings the bell and stopping by a house delivers nothing. Look for ducks by the river.
- Return with Back inside or Escape. Check order progress and stars are unchanged. During the gingerbread order, check that Ring bell still brings the cat to the mat.

## Covers

- `door`, `bike`, the return from town, the ending every order shares.
