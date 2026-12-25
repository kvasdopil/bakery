# Examples And Templates

Short on purpose. Copy one and adapt it. The orders and features named here are made up unless a spec describes them.

## 1. Spec example

```md
# Sourdough order

Status: Draft (2026-12-25)

Defines the steps of the sourdough order and what makes each one count as done.

Related documents:

- [Orders](orders.md): The rules every order follows. Read this first; this file only adds what is different.

## Rules

- The starter must be fed before the dough can be mixed.
- Switching to another order keeps the starter fed.
```

## 2. ADR example

```md
# ADR 0009 - One title that states the decision

Status: Active (2026-12-25)

## Decision

One or two sentences, in the present tense.

## Why

- The reason that would still convince somebody in a year.

## Trade-offs

- What we gave up, and what to do if that starts to hurt.
```

## 3. Epic example

```md
# EP-001 - More orders

Status: Draft (2026-12-25)

## Goal

Two more orders on the chalkboard, each with a mini-game nothing else uses.

## Scope

- In scope: steps, models, mini-games, chalkboard icons
- Out of scope: a new room

## Features

- [FT-0001 Sourdough](features/FT-0001-sourdough/index.md): The first new order, end to end. Read this for the exact slice and acceptance criteria.

## Risks

- The chalkboard has room for four icons.
```

## 4. Feature template

```md
# FT-XXXX - Feature name

Status: Draft (YYYY-MM-DD)

## Player value

What changes for the player and why it matters.

## Deliverables

- Flags and steps
- Script and lines
- Models and animation
- Mini-game and its bot

## Context

- [Relevant spec](path.md): What it contains. Why it matters.

## Acceptance

### Setup

- Seed: which one

### Action

1. Deterministic step

### Assert

- What must be on screen

## Docs updates

- Which specs, ADRs, or indexes must change
```

## 5. Scenario template

```md
# GSX - Name of the flow

Status: Draft (YYYY-MM-DD)

## Setup

- Seed: which one

## Action

1. Deterministic step

## Assertions

- What must be true afterwards

## Covers

- Hotspots and mini-games
```
