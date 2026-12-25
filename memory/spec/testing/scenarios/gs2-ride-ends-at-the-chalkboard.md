# GS2 - The ride ends at the chalkboard

Status: Active (2026-12-25)

## Setup

- Seed: [rolls boxed](../seeds/index.md), the state just before the door. It skips the baking.

## Action

1. Click the shop door.
2. Pick a bike, ride to the four doorsteps, toss a parcel at each. `__g.pg.all = 1` lets Clove ride.
3. Wait for the cheer in the street and the fade.

## Assertions

- Both hands stay on the handlebars, and Loaf is in the basket.
- After the fade Clove stands at the chalkboard, not at the door.
- The rolls get their tick and the menu opens with "All delivered" and the stars.
- Loaf is back in the bakery.

## Covers

- `door`, `bike`, the return from town, the ending every order shares.
