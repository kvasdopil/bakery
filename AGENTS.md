Read README and `memory/index.md` before starting on a new task.

## Verification

There is no build and there are no automated tests; the game is checked by playing it.

- Serve the folder (`python3 -m http.server 8743`) and play the [scenarios](memory/spec/testing/scenarios/index.md) your change touches, with the console open. An error inside a script is logged, not thrown.
- [Console hooks](memory/spec/testing/seeds/index.md) jump into the middle of an order and let Clove play by herself.
- Look at hands, cloth and faces up close, and at the page on a phone's width.
- Every push to `main` goes live, so check before pushing.

## Memory Bank (SSoT)

The memory bank lives in `memory/` and is the single source of truth for requirements, decisions, and plans.

Annotated references:

- [memory/index.md](memory/index.md) — Main memory bank index (navigation to spec/plans/adr/mbb). Read to quickly find the SSoT for a topic and avoid creating orphan documents.
- [memory/mbb/index.md](memory/mbb/index.md) — Memory bank "bible": rules for SSoT, annotated links, duo pattern, and indexes. Read before creating new documents to follow standards and avoid duplicates.
- [memory/structure.md](memory/structure.md) — Repository structure and where documents belong. Read to place code and docs correctly.
- [memory/spec/index.md](memory/spec/index.md) — Specifications (WHAT). Read before changing orders, mini-games, hands, motion or look.
- [memory/adr/index.md](memory/adr/index.md) — ADRs (WHY). Read to avoid accidentally reversing decisions and to understand trade-offs.
- [memory/plans/index.md](memory/plans/index.md) — Epic/feature plans. Read to deliver work as slices that can be played and checked.

When a change alters behaviour, update the spec in the same commit. When it makes a decision, add an ADR.

## Lessons Learned & Insights

During task execution, capture friction and undocumented knowledge as you go:

- **Lessons learned** (`xxx-lessons-learned.md`) — Log moments where you hit difficulties due to unclear, missing, or incorrect documentation. Anything you weren't prepared for.
- **Insights** (`xxx-insights.md`) — Log any task-relevant information that turned out to be important but wasn't documented anywhere.

Place these files in the task's working directory.

When the task is complete, process all lessons learned and insights files:

1. Identify what was undocumented, unclear, insufficiently detailed, or wrong.
2. Update the memory bank with the relevant findings.
3. Verify against MBB principles before merging — don't pull in noise, only meaningful improvements.

This creates a self-improving documentation cycle grounded in practice.
