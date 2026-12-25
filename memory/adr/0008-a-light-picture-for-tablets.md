# ADR 0008 - A light picture for tablets

Status: Active (2026-12-25)

## Decision

The game can draw itself in two ways. `js/quality.js` picks one when the page loads.

- **Full:** a wide-range buffer, bloom and a colour grade over the finished frame. Computers, iPhones and iPads start here.
- **Light:** drawn straight to the screen. Android phones and tablets start here.

The light picture gets the same look by cheaper means:

- The grade sits in the materials, and the dark corners and the orange fade are two flat layers above the canvas. There is no bloom.
- Round shapes have fewer segments, through `few()`. The least number is set so that no curve looks cut.
- The shadow map is smaller and read with nine taps, and redrawn every second frame.
- Sharpness stops at 1.5 pixels per point.
- Curtains and bunting take turns, each moving every second frame.

`keepUp()` in `game.js` watches the frame time. While frames stay slow it takes one step at a time: less sharp, then the light picture, then rarer shadows, then less sharp again. A loss of sharpness that does not help is taken back.

## Why

The game was slow on an Android tablet. Of the time the graphics chip spent on a full frame, about four fifths went to the buffer and the effects, not to the scene.

## Trade-offs

- A new effect has to be made twice, or be missed on tablets.
- Shape detail is fixed at load. A computer that steps down gets the cheaper drawing but keeps its full shapes.
- three.js renews bones and instances once per frame number and relies on the shadow pass for it. `render()` moves that number on by itself when shadows are skipped. Without that, Clove's head and hair ran ahead of her body.
- A shape whose colours depend on its exact rings, such as the candy cane, must be built with `exact`.
- It was measured on a Mac, not on a tablet. Try a real one after a big change.
