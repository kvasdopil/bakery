# ADR 0002 - Everything is built from code

Status: Active for visuals (2026-12-25). [ADR 0006](0006-audio-files.md) supersedes the sound restriction and [ADR 0007](0007-painted-pictures.md) the picture restriction.

## Decision

Characters, props, textures and sounds are made by code when the page starts. The repository holds no model, picture or sound files.

## Why

- One set of shape tools and two materials give everything the same hand-drawn look.
- Any part can be moved, recoloured or animated, because nothing is baked: icing follows the roll, cream follows the knife, flags are sewn to their string.
- The whole game is under half a megabyte before three.js.

## Trade-offs

- Shaping something in numbers takes longer than drawing it. Look at it from several sides as you go.
- Building everything takes a moment at the start. The town waits until the first ride.
