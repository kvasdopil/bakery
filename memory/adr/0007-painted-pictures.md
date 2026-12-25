# ADR 0007 - Painted pictures

Status: Active (2026-12-25)

## Decision

Portraits, the birthday photo, the crayon drawing and the calendar scenes are image files in `art/`, generated with GPT Image.
This supersedes the picture part of [ADR 0002](0002-everything-is-built-from-code.md). Characters, props, the room and the town are still built from code.

- One WebP file holds every state of a picture, side by side. All states come from one request, so the sitter stays the same.
- `tools/art.mjs` holds the prompts, makes the sheets, cuts them and packs them. Change a prompt there, not a file by hand.
- Handwriting, labels, door numbers and maps stay canvas drawings. They must be sharp, and the maps must match the streets.

## Why

The camera goes right up to these pictures, and drawing a face in canvas curves took long and looked plain.

## Trade-offs

- The six files add about 1 MB. The room's own two load with the page and the rest after Start baking. Until a file arrives its frame shows a plain colour.
- Making a sheet again costs a paid request and gives a different picture, so look at every state before replacing one.
- Describe Clove with her colours from the code. Words alone gave the wrong skin tone.
- The Pages workflow copies folders by name. A new asset folder has to be added there.
