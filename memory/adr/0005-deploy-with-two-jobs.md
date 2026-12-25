# ADR 0005 - Deploy with two jobs

Status: Active (2026-12-25)

## Decision

GitHub Pages is deployed by `.github/workflows/pages.yml` on every push to `main`. One job checks and uploads the site, a second one deploys it. Only `index.html`, `js/` and `audio/` are uploaded.

## Why

- The first version did it all in one job and failed: the deploy step looked for the uploaded artifact 0.4 seconds after it was stored, and GitHub did not list it yet.
- With two jobs a failed deploy can be re-run alone, without uploading a second artifact with the same name.
- Deploying from Actions leaves room for the parse check, and keeps docs and settings off the site.

## Trade-offs

- It takes some seconds longer than one job.
- Every push to `main` is live within a minute or so, and only the syntax is checked. Play it before pushing.
