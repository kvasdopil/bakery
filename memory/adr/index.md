# ADR - Index

Status: Active (2026-12-25)

This section stores durable decisions. Create a numbered ADR when a tradeoff should not have to be rediscovered later.

Related documents:

- [Artifact types](../mbb/artifacts.md): What belongs in an ADR versus a spec or plan. Read this before creating a new decision record.
- [Authoring workflows](../mbb/workflows.md): Step-by-step guidance for recording a decision. Read this when adding the next ADR.
- [Examples](../mbb/examples.md): Short ADR template. Read this if you want a concrete starting point.

Decisions:

- [0001 No build step](0001-no-build-step.md): Plain ES modules and an import map, three.js pinned and loaded from a CDN, no package.json. Read this before adding a package, a bundler or TypeScript.
- [0002 Everything is built from code](0002-everything-is-built-from-code.md): No model files. See 0006 for audio and 0007 for pictures. Read this before adding an asset.
- [0003 The prop leads, the hand follows](0003-the-prop-leads-the-hand-follows.md): A prop describes its own grip and pouring lip, and the arm is solved from it. Read this before posing a hand.
- [0004 Slow, soft secondary motion](0004-slow-secondary-motion.md): Hair at 0.5 to 1 Hz at most, apron and ties left alone. Read this before retuning a spring.
- [0005 Deploy with two jobs](0005-deploy-with-two-jobs.md): GitHub Pages from Actions, with build and deploy apart. Read this before editing the workflow.
- [0006 Audio files](0006-audio-files.md): Ship music and short effects with the game. Read before replacing clips or changing their loading.
- [0007 Painted pictures](0007-painted-pictures.md): Portraits and photos are generated image files in `art/`. Read this before adding or replacing a picture.
- [0008 A light picture for tablets](0008-a-light-picture-for-tablets.md): Android starts on a cheaper way of drawing that looks nearly the same. Read this before adding an effect, a shader or a per-frame cost.
