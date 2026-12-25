# Look

Status: Active (2026-12-25)

Simple cel shading with inked outlines, warm morning light, a storybook bakery.

Related documents:

- [Architecture](../project/architecture.md): Which module builds what. Read this for where a new prop goes.
- [ADR 0008 A light picture for tablets](../../adr/0008-a-light-picture-for-tablets.md): The two ways a frame is drawn. Read this before adding an effect or a shader.
- [ADR 0002 Everything is built from code](../../adr/0002-everything-is-built-from-code.md): Why props are shapes in code. Read this before importing a model.

## Rules

- **Every surface uses `toon()` and every solid thing has an `ink()` outline.** Small or flat details use a thinner line or none.
- **Two tones and a soft edge.** Shade shifts in hue as well as getting darker.
- **A light painted wash** varies each colour by a few per cent, and upright things get slightly deeper towards the floor.
- **The palette:** teal walls and cabinets, orange for what matters, green for Clove and the door, cream and warm wood for the rest. What can be clicked should not have to compete with decoration.
- **Light comes from somewhere:** the window throws the sun patch, lamps and the oven make pools, fairy lights matter most in the dark cake scene.
- **Curtains hang gathered by laces** tied to hooks. The laces come off when the curtains are drawn, and the cloth falls straight.
- **Clove's face has a profile:** forehead, a small nose, lips and a chin that stand clear of the cheek. Check it from the side after changing the head.
- **Her face is never one smile.** Each mood in `MOOD` drifts between several of the drawn mouths in `MOUTH`, a new one every few seconds. While she speaks the mouth follows the letters of the line.
- **She blinks every 2 to 4.5 seconds**, sometimes twice, with lids that come down over the eye. A happy squint opens now and then, so she blinks then too.
- **Forearms taper to a wrist about half as wide as the hand.** Check it from the front and the side after changing the arm.
- **Contact shadows** sit under her feet, tight when planted, faint when lifted.

## Limits

- There are two pictures, full and light. Android phones and tablets start on the light one, and any other device moves to it when frames stay slow. They should be hard to tell apart; [ADR 0008](../../adr/0008-a-light-picture-for-tablets.md) says what differs.
- What each held on 2026-12-25. GPU time is on a recent Mac, so compare the columns, not the values:

| View | Full: triangles, draw calls, GPU | Light: triangles, draw calls, GPU |
| --- | --- | --- |
| Bakery | 1.46 million, 395, 8.4 ms | 0.66 million, 328, 2.3 ms |
| Street on foot | 1.23 million, 312, 6.2 ms | 0.65 million, 249, 1.5 ms |
| Bike ride | 1.38 million, 317, 6.7 ms | 0.76 million, 249, 1.8 ms |

- Batch what does not move. In town, build in pieces that can be left out when they are off screen (`Batch.split`), and nothing in the room moves or is drawn while Clove is out.
- A shader must not divide by zero or take a power of a negative number: one bad pixel in an additive layer turns into a black block once the bloom spreads it.
