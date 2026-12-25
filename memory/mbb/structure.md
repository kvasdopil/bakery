# Recommended Structure

The memory bank lives in `memory/` at the repository root.

## The tree today

```text
memory/
  index.md
  structure.md
  mbb/            index, principles, structure, artifacts, format, workflows, examples
  spec/
    index.md
    project/      index, overview, architecture, toolchain
    domain/       index, orders, mini-games, delivery-ride, hands-and-props, motion, look
    testing/
      index.md
      scenarios/  index, GS1 to GS3
      seeds/      index, console hooks and starting states
  adr/            index, 0001 onwards
  plans/
    index.md
    how-we-plan.md
    epics/        index; one folder per epic when there is one
```

## Top-level sections

- **`index.md`**: the entry point for people and agents. Links to the major sections.
- **`structure.md`**: the repository layout and where things belong.
- **`mbb/`**, the "Memory Bank Bible": how to maintain the memory bank, not how the game works.
- **`spec/`**, the `WHAT`: `project/` for overview, architecture and toolchain; `domain/` for the game's own rules; `testing/` for scenarios and seeds.
- **`adr/`**, the `WHY`: numbered decision records.
- **`plans/`**, the delivery plan: epics, features, and how each is verified.

## Index rules

Every folder that matters has an `index.md`, in one of three styles:

- Shallow index: only lists files in the current folder.
- Deep index: also points one or two levels downward.
- Hybrid index: combines both when the folder mixes files and subfolders.

Indexes always use annotated links.

## Growing it

- Keep the separation between `spec`, `adr`, and `plans`.
- Add a folder only when it holds a real cluster of concepts.
- Avoid deep taxonomies before the project needs them.
