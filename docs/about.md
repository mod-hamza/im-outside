## Inspiration

Our delivery rider says “I’m outside,” and so are we. Our sign says Gate 2, theirs says Gate 2, and we still can’t see each other.

We’re Hamza and Urooj. When a pin points to the wrong entrance, we ask what the rider can see. We pick a landmark and guide them one turn at a time. We turned that call into a browser game.

## What we built

The horn sounds close because the scooter is two tiles away. A wall makes it a thirty-tile walk. Both gates have tea stalls. Ask “What’s above you?” The rider sees a yellow tank. Your stall has a fish sign.

You can change where “outside” is. Send the rider to the bakery and run to meet them. The replay shows both routes and the detour you skipped. In Daily Delivery, your one call buys a clue or a turn. At the finish, three stars show how you did. The receipt counts calls, honks and wrong turns, and the customer reacts to how long they waited.

## How we made the puzzles

We wrote one simulation in TypeScript. Three.js draws the 3D streets, Canvas draws a pixel version of the same neighbourhood and Web Audio places the horn relative to the camera. We designed 12 deliveries and generated 40 more from fixed seeds. Each generated puzzle hides two stops with the same description and walking distance. Tests check for a distinguishing clue, legal scooter routes and enough time to meet.

## Where AI fits

The GitHub Pages game handles buttons and common phrases locally. In the optional Node.js AI mode, Groq runs Whisper Large V3 Turbo for editable voice transcripts and GPT-OSS 20B to interpret directions. The game checks each turn against the street.

We tested “If you see a yellow drum overhead, turn right to the bakery. Otherwise wait.” With simulated replies, the rider under the tank moved and the one by the fish waited. We haven’t verified a live Groq call.

## Challenges

A call costs two seconds. You walk while the rider moves, so our generator estimates the time to meet in seconds as $2 + \max(t_{\text{walk}}, t_{\text{ride}})$.

At first, a good call beat walking on just five of twelve deliveries. We moved ten starting points and timed all 52. The best turn beat walking every time. Sprinting straight to a known stop still won on 39.

## What we learned

The rider’s right is your left in the opening view. “Meet me at the bakery” works from either side of the wall. Feedback showed that answers were easy to miss. We separated **Call** from **Guide** and added a **New clue** card that pauses the clock while you read.
