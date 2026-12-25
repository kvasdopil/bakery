# Orders

Status: Active (2026-12-25)

What there is to bake, and the rules every order follows.

Related documents:

- [Mini-games](mini-games.md): What happens inside the steps. Read this for controls and stars.
- [Delivery ride](delivery-ride.md): The end of the cinnamon rolls. Read this for the bike round.
- [Grocery trip](grocery-trip.md): The start of the birthday cake. Read this for the shopping.
- [Easter eggs](easter-eggs.md): What else can be clicked. Read this for the surprises in each order.
- [GS1 Play every order](../testing/scenarios/gs1-play-every-order.md): How to prove all four can be finished. Read this after changing a step.

## The four orders

| Order | Id | Steps on the ticket | Ends with |
| --- | --- | --- | --- |
| Cinnamon rolls | `rolls` | flour, cinnamon, mix, bake, ice, box up and deliver | the bike ride |
| Birthday cake | `cake` | the grocer's, whisk, bake two sponges, stack and frost, strawberries, candles, dark and light up | blowing out the candles |
| Gingerbread house | `ginger` | honey, mix, cut and bake, build, sweets, decorate, put it in the window | the house on the sill |
| A loaf for Loaf | `bread` | flour and salt, knead, find a warm spot, rise, shape a cat, bake, show Loaf | the cat meeting himself |

## Rules

- **An order can always be finished.** `goal()` names the next thing to click in every state; following it alone completes the order.
- **The chalkboard changes the order.** Its menu shows a picture, a line and how far along each one is.
- **Leaving an order keeps it.** Coming back sets the room out as it was. A finished order starts fresh.
- **Every order ends at the chalkboard**, the bike ride included: Clove ticks the order off and the menu opens with the result and the stars. When all four are ticked, it says so. A player must never be left wondering whether it is over.
- **Baking takes seven seconds.** Where an order has something to fetch, that is the time to do it.
- **Hotspots an order does not use still answer**, with a line from the shared set in `base`.
- **Clove talks like a person.** She uses contractions and full, short sentences, and her jokes are not explained. Avoid chopping a line into fragments, lists of three made for rhythm, and a punchline after every remark. The [Humanizer skill](https://github.com/blader/humanizer) was used on all the text on 2026-12-25; run new lines through it too.
- **A wrong item gets a joke**, never a penalty.

## Adding one

An order brings its flags (`start`), ticket (`steps`), `goal`, hotspots, a picture for the menu and an `end` line. It overrides only the hotspots it needs.
