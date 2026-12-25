# Toolchain

Status: Active (2026-12-25)

Running, checking and deploying.

Related documents:

- [ADR 0001 No build step](../../adr/0001-no-build-step.md): Why there is no package.json. Read this before adding one.
- [ADR 0005 Deploy with two jobs](../../adr/0005-deploy-with-two-jobs.md): Why the workflow is split. Read this before editing it.

## Run

`python3 -m http.server 8743` in the repository root, then http://localhost:8743. `.claude/launch.json` starts the same server. Opening `index.html` as a file does not work: browsers refuse modules from `file://`.

After an edit, reload without the cache; browsers hold on to module files.

## Outside services

The page loads three.js 0.170.0 from jsDelivr and the Gluten font from Google Fonts. Nothing else, and nothing is sent.

## Check

- The workflow parses every module and stops the deploy if one fails. That is all it checks.
- Everything else is checked by playing: see [the scenarios](../testing/scenarios/index.md), the flows that must keep working. Play the ones your change touches.

## Deploy

Every push to `main` deploys to https://kvasdopil.github.io/bakery/ through `.github/workflows/pages.yml`. The page lives under `/bakery/`, so paths stay relative.
