# ADR 0003 - The prop leads, the hand follows

Status: Active (2026-12-25)

## Decision

A prop carries its own `grip` and `lip`. A script says where the lip should be and how far the prop tilts; the hand, wrist and arm are worked out from that. Scripts do not pose a hand that holds something.

Specified in [Hands and props](../spec/domain/hands-and-props.md): the grips and the rules for pouring. Read this for how to use it.

## Why

- Props used to be pinned to the middle of the palm. A pour then missed the bowl, jugs passed through fingers, and every script corrected it by hand.
- What the player watches in a pour is the stream landing in the bowl. Starting from the lip makes that right by construction.
- A new prop needs a few numbers once, not a pose in every scene.

## Trade-offs

- A lip placed out of reach pulls the arm straight. Keep targets near her, or let her step closer.
- An unusual hold may need a new kind of grip in `clove.js`.
