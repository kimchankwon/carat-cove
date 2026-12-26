# Visits run on the host's game

A visit needs up to four people to see one island at once. The island's rules live in the game, not on the server, and an island belongs to one person.

The host's game stays in charge. It sends the island once, then only what changed. Guests play on a copy, so nothing they do can reach the host's save except through two narrow doors: helping (watering or pulling clover) and one gift a day. The server counts those limits, and the host's game checks each one before applying it.

People's movement is sent about twice a second and played back 0.6 seconds late, so walking looks smooth without a message for every frame. A person standing still sends nothing but a check-in every 20 seconds.

**Consequences**: a visit ends when the host closes the island, leaves or loses connection for 100 seconds. Guests see each other slightly late. A rule change in the game needs no server change.

Pockets and gems live in each person's own save, which the server can't check. So a gift is a grant of one item a day, not a tracked trade, and help gems are a thank-you of up to 50 a day. A game that stops at the wrong moment can lose or repeat one of them. The island save keeps the ids of gifts and help it has received, so the same island never takes one twice.
