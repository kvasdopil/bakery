# How We Plan

Status: Active (2026-12-25)

The default planning workflow for work tracked in `memory/plans/`. Plans stay small, end to end, and traceable back to specs, ADRs, and scenarios.

Related documents:

- [Authoring workflows](../mbb/workflows.md): Operating rules for feature planning and keeping docs in sync. Read this for the full step-by-step workflow.
- [Artifact types](../mbb/artifacts.md): What belongs in plans versus specs and ADRs. Read this before creating a new planning document.
- [Testing index](../spec/testing/index.md): Entry point for scenarios and seeds. Read this to link verification into every plan.

## Planning rules

- Start from the canonical spec docs the work changes.
- Keep one plan file per deliverable or per epic-level grouping.
- State player value, deliverables, dependencies, risks, and acceptance criteria.
- Link the exact specs, ADRs, scenarios, and seeds that govern the change.
- Prefer slices that can be played end to end.

A small fix needs no plan. It still updates the spec it changes.

## Definition of done

- Relevant spec docs are updated if behaviour changed.
- Relevant ADRs exist for stable tradeoffs or policy choices.
- The scenarios the change touches were played, with no errors in the console, and what was seen is said.
- Hands, cloth and faces were looked at up close, not only in the default view.
- The nearest plan and index files are updated so the work stays discoverable.
