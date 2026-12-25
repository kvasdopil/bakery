# Repository Structure

Status: Active (2026-12-25)

The map of the repository, and of where memory bank docs should describe behaviour. It stays high-level: specs, ADRs, and plans own the details.

Related documents:

- [Memory Bank index](index.md): Entry point for the full memory bank. Read this to navigate the system from the top.
- [Memory Bank principles](mbb/principles.md): Governing rules such as single source of truth and one file per concept. Read this before adding new docs so the structure does not decay.
- [Architecture](spec/project/architecture.md): What each module in `js/` owns and which way they depend on each other. Read this before adding code.

## Repository map

```text
index.html                    the page: styles, interface markup, import map
audio/                        MP3 music and effects
js/                           the game, plain ES modules
.github/workflows/pages.yml   checks the scripts parse, then deploys to GitHub Pages
.claude/launch.json           starts the local server on port 8743
memory/                       this memory bank
AGENTS.md, CLAUDE.md          instructions for agents; they point here
README.md                     for people: what it is, how to run it
```

Only `index.html`, `js/` and `audio/` are deployed.

## Memory bank boundaries

- `memory/spec/` is the source of truth for what the game does and must keep doing.
- `memory/adr/` is the source of truth for durable decisions.
- `memory/plans/` is the source of truth for delivery sequencing and verification planning.
- Code is the source of truth for implementation details.

## Placement rules

- Put stable behaviour, invariants, and contracts in `spec/`.
- Put rationale and tradeoffs in `adr/`.
- Put execution sequence and acceptance checklists in `plans/`.
- Update the nearest `index.md` whenever you add, rename, split, or remove a document.
