# ADR 0004 - Slow, soft secondary motion

Status: Active (2026-12-25)

## Decision

Hair, apron and ribbons move slowly and a little. Hair swings at 0.5 to 1 Hz at most. The apron and its ties are approved as they are and are not retuned.

Specified in [Motion](../spec/domain/motion.md): the limits and a measured baseline. Read this for the numbers.

## Why

- Early versions were judged too intense, and the frequency was the reason more than the distance. Hair at about 5 Hz read as shaking; the fix for that then left it not moving at all.
- Most of her own travel is handed straight to the hair and cloth, and only the rest is felt as inertia. That keeps a walk from throwing everything about.

## Trade-offs

- It is less lively in a still picture than a big swing would be.
- By eye it is easy to misjudge. Measure before and after a change, standing and walking.
