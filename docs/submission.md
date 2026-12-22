# I'm Outside

[Play on GitHub Pages](https://mod-hamza.github.io/im-outside/) · [75-second gameplay demo](media/demo.mp4?raw=true) · [Screenshots](media/screenshots.md) · [Source](https://github.com/mod-hamza/im-outside)

## The problem in two sentences

When a delivery rider tells me “I’m outside,” we can still be waiting at different entrances that look almost identical. In *I'm Outside*, you use the same trick I use on the phone by comparing landmarks and agreeing on a turn so you can meet before dinner gets cold.

## What makes the first minute work

Two tea stalls. Both marked Gate 2. Honk and the rider sounds impossibly close. Ask for a photo, spot the yellow tank across the wall, then guide the scooter to the bakery. You still have to get there on foot. The replay pulls back and shows the 30-tile walk you would have taken to reach the original gate.

The puzzle changes when the only call you have left can buy information or move the rider. Daily Delivery gives everyone the same starting problem for the UTC day. For another kind of challenge, try the ten generated districts in Side streets. Each ambiguous opening puts the two possible curbs the same walking distance away.

## How it works

The browser builds the streets and characters with TypeScript and Three.js. One simulation controls walking, blocked sightlines, the rider's legal routes, charging for calls and the curbside handoff. The horn and moving scooter use camera-relative Web Audio. The replay traces both journeys and compares them with the walk to the original gate.

GitHub Pages runs local radio. A separate Node build supports Groq speech recognition with Whisper Large V3 Turbo and interpretation with GPT-OSS 20B. Players can review a transcript before sending it.

Consider the instruction “If you see a yellow drum, turn right toward the bakery. Otherwise wait.” The server checks the proposed condition against the current stall. With a tank overhead, the rider can turn. At the fish sign, the rider waits. The game checks that action again before the scooter moves. We verified both outcomes with simulated provider responses. A live Groq exchange is still unverified.

## What was hard

The most important timing question was whether making a call was worth two seconds. In the first version, a call beat a direct walk on only five of twelve orders. We moved ten starts and added tests comparing a direct walk with both possible calls. The generator now rejects starts unless a useful turn saves time even after the fee. These measurements use walking speed. If you hold Shift and already know where the rider is, running straight there is usually faster than calling.

## What we learned

The trickiest word in the game is “right.” At the opening gate, the rider’s right is the player’s left. Putting a picture of the bakery on the button gives both people a place they can agree on, even if they disagree about directions.

## What comes next

We want to test spoken directions in noisy places, compare how players locate the horn on headphones and speakers, and watch new players try the first delivery without coaching.

## Credits

Project by Hamza. Engineering and QA used OpenAI Codex and Claude Code. The game draws its character models, streets, controls and title scene in code. The original title concept in the source archive was generated with OpenAI image tools and is excluded from the shipped game. The audio cues use Web Audio synthesis.
