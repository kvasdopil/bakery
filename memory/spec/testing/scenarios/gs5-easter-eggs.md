# GS5 - Easter eggs

Status: Active (2026-12-25)

## Setup

- Seed: [fresh order](../seeds/index.md), once for each of the four orders.

## Action

1. Click every [egg](../../domain/easter-eggs.md) of the order until it is back where it began.
2. In a close-up, use the button, click the thing itself, and leave by the button, by clicking beside it and with Escape.
3. Switch to another order at the chalkboard and come back.

## Assertions

- The ticket counts each egg once.
- An egg keeps its state after switching orders. Another order's eggs are not in the room.
- Speech never covers what the close-up shows, on a phone either.
- The order can still be finished by hint alone.

## Covers

- `egg0` to `egg4`, the close-up camera, and the counter.
