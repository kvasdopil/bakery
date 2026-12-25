# ADR 0006 - Audio files

Status: Active (2026-12-25)

## Decision

Use original audio generated with Sound, edited and exported to MP3 in `audio/`.
This supersedes the audio part of [ADR 0002](0002-everything-is-built-from-code.md).
Keep the no-build workflow and include the directory in the Pages artifact.

## Why

Recorded-style sounds give ingredients, animals and tools distinct textures.
A performed instrumental loop gives the bakery a consistent musical backdrop.
Web Audio can still vary pitch and control timing without generating tones.

## Trade-offs

The clips add about 1.3 MB to the download. The game can run while they load.
When replacing clips, check the loop boundary on morning.mp3 and motor.mp3,
keep key.mp3 tuned to C6, and trim silence before impacts.

whistle, kettle, squeak, boing, burst and splash were not made with Sound. They
were rendered offline from oscillators and noise, at the loudness of the other
clips. Sound takes under the same names can replace them without a code change.
