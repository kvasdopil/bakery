# ADR 0001 - No build step

Status: Active (2026-12-25)

## Decision

The game is plain ES modules loaded by the browser. three.js is pinned to 0.170.0 in the import map in `index.html` and comes from jsDelivr. There is no package.json, bundler or transpiler.

## Why

- What is in the repository is what runs: serve the folder and it works.
- The same files run anywhere static files are served, under any path.
- One library does not need a dependency manager.

## Trade-offs

- It needs a network connection, and it depends on jsDelivr and Google Fonts being up.
- No type checks and no tests come for free. A typo is caught by the parse check in the workflow or by playing.
- Updating three.js is a manual change in one line. The materials extend three.js shader chunks, so look at everything again afterwards.
