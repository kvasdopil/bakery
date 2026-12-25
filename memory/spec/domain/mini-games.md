# Mini-games

Status: Active (2026-12-25)

Short games of mouse, finger or keyboard inside the baking steps.

Related documents:

- [Orders](orders.md): Where each game sits. Read this for the steps around them.
- [Architecture](../project/architecture.md): `play.js` is the engine, `orders.js` holds the games. Read this before moving code between them.

## Rules

- **One card, one sentence.** It says what to do with the pointer. The first moves are shown by a ghost hand until the player joins in.
- **One to three stars**, never a failure. Scores over .78 earn three, over .45 two.
- **"Clove can do it"** is always there. She plays it with the game's own bot, for two stars at most.
- **Free games** (lighting candles, sticking on sweets, the `street` outside) give no stars. The sweets go on until the player presses "Done".
- **Every way in works:** mouse, touch, or arrow keys with space. Escape hands it to Clove. In a choice, the number keys pick.
- **Every game has a bot.** It is the demonstration, the way out, and how the orders are checked.

## The games

A soft squeeze plays while icing flows onto an unfinished roll. It fades when the player releases the bag or moves off the roll. Each roll pops once when fully iced.

| Order | Games, by id | Choices |
| --- | --- | --- |
| Rolls | `stir`, `roll`, `slice`, `ice`, `bike` | icing, topping |
| Cake | `shop`, `sneak`, `stir`, `spread`, `glaze`, `roses`, `light`, `song`, `blow` | cream, drip, Loaf's age |
| Gingerbread | `honey`, `stir`, `roll`, `cut`, `build`, `roof`, `sweets` | snow colour |
| Loaf | `knead`, `stroke`, `pat`, `slash` | face, crust |

A choice repaints the thing at once while the player is still deciding.

The bike's colour belongs to no order. It is chosen once and changed at the [paint pot](delivery-ride.md).
