# Grocery Trip

Status: Active (2026-12-25)

The walk that opens the birthday cake: to the greengrocer with a basket, and home again without Loaf noticing. It fetches everything the cake needs, so the rest of the order is only baking.

Related documents:

- [Orders](orders.md): The cake's other steps. Read this before moving an ingredient.
- [Mini-games](mini-games.md): The rules both games follow. Read this before changing controls or stars.
- [Delivery ride](delivery-ride.md): The same town, by bike. Read this before moving a house or a street.
- [GS4 The grocery trip](../testing/scenarios/gs4-grocery-trip.md): How to check it. Read this after changing the shop, the street or the camera.

## Rules

- It starts at the bakery door while the cake order has no shopping yet. Once the shopping is done, the door leads to the [street and the bike](delivery-ride.md) like everywhere else.
- **Catch the shopping** (`shop`): the grocer drops eggs, strawberries and candles from the loft. The pointer moves the basket. Anything missed is dropped again, so the list is always completed. A miss costs a little, a caught fish costs a little more.
- **Sneak home** (`sneak`): hold to walk, let go when Loaf looks. Standing still, Clove acts innocent and hides the basket behind her back. Being caught costs the secret, not the trip.
- Loaf only looks when he is close behind her, and always warns first with his ears and a question mark.
- Back inside, the basket stands on the flour sack for the rest of the order.

## The street

- It is the town of the bike ride at 1.35 times its size, because on foot the camera is much closer to the doors. The bike is parked at the bakery. The round's pins, the stars and the map are hidden, and the ducks keep to the river.
- The greengrocer, "Pickle & Plum", also stands in the town during rides and is marked with a strawberry on the wall map.
- The camera looks across the street from between the houses opposite. Its near plane cuts those houses away, and is computed from the camera's real distance, which grows on narrow screens.
- The outdoor sound mix of the ride plays here too.
