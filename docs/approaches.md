# Design decisions

The test for a new idea was whether someone could figure out the mix-up by watching the street and making a choice. These are the twelve approaches we considered and what survived playtesting.

| Approach | Decision and evidence |
| --- | --- |
| Start with an incoming call | Kept the single message and **Find my food**. A player can move after one click without a sign-in, mic prompt or required lesson. |
| Duplicate the gate | Kept both tea stalls and the shared gate number. Collision and visibility checks make the two-tile separation a 30-tile walk. |
| Follow a moving pin | Dropped. The pin stays on the compound. A camera test keeps both characters on screen only after the engine grants sight. |
| Make the street audible | Kept broad captions and a horn that turns with the camera. Automated channel tests check routing. A real listener still needs to judge the spatial effect. |
| Swap a description for a photo | Kept a portrait button and a generated photo of the current stop. Browser tests cover reopening it and moving the rider afterwards. |
| Put turn arrows first | The customer and rider face opposite ways at Gate 2. We put the illustrated destination first and label the turn from the rider's perspective. |
| Let the scooter meet you halfway | Kept real travel on validated road segments. The walk to the bakery is 16 tiles. The scooter travels 14 in 3.5 seconds. |
| Let the rider interpret conditions | Kept the optional server adapter. A controlled two-stall fixture checks that the same instruction can lead to a trip or a wait. Live accuracy is unknown. |
| Sprint to beat your own route | Kept Shift and touch Run. At 4.5 tiles a second an experienced player may beat a call by running directly to a known stop. New players still have to find it. |
| Reveal the detour | Kept a pullback after handoff that compares the original walk with both recorded paths. Watch the first two clears in the [reel](media/recording.md). |
| Limit a daily run to one conversation | Kept one horn and one call each attempt. Browser tests cross midnight during play and check the same order on retry. |
| Generate an endless city | Shipped ten reproducible layouts and four starts per layout. Tests reject blocked curbs, ambiguous answers to the distinguishing question and unwinnable routes. |

[Browser evidence](browser-qa.md) · [Route tests](../src/world/generated/generated.test.ts) · [Audio checks](../tests/sound/channels.mjs) · [Release notes](release.md)
