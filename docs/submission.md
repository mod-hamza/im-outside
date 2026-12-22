# I'm Outside · Devpost entry by Hamza and Urooj

[Plain-text form](media/entry.txt?raw=true) · [Thumbnail](media/thumbnail.png?raw=true) · [Numbered screenshots](media/gallery.zip?raw=true)

**Video link pending.** Devpost requires a public YouTube or Vimeo URL for a video of 90 seconds or less.

## Project name · 11 of 60 characters

I'm Outside

## Elevator pitch · 163 of 200 characters

Your rider is two tiles away, but the walk takes thirty. Follow the horn, compare landmarks and guide a scooter through a 3D neighbourhood before dinner gets cold.

## Project thumbnail

[Download thumbnail.png](media/thumbnail.png?raw=true) · 1500 × 1000 · 3:2 · 518,037 bytes

## About the project

[Download the About field in Markdown](about.md?raw=true)

### Inspiration

Our delivery rider says “I’m outside,” and so are we. Our sign says Gate 2, theirs says Gate 2, and we still can’t see each other.

We’re Hamza and Urooj. When a pin points to the wrong entrance, we ask what the rider can see. We pick a landmark and guide them one turn at a time. We turned that call into a browser game.

### What we built

The horn sounds close because the scooter is two tiles away. A wall makes it a thirty-tile walk. Both gates have tea stalls. Ask “What’s above you?” The rider sees a yellow tank. Your stall has a fish sign.

You can change where “outside” is. Send the rider to the bakery and run to meet them. The replay shows both routes and the detour you skipped. In Daily Delivery, your one call buys a clue or a turn. At the finish, three stars show how you did. The receipt counts calls, honks and wrong turns, and the customer reacts to how long they waited.

### How we made the puzzles

We wrote one simulation in TypeScript. Three.js draws the 3D streets, Canvas draws a pixel version of the same neighbourhood and Web Audio places the horn relative to the camera. We designed 12 deliveries and generated 40 more from fixed seeds. Each generated puzzle hides two stops with the same description and walking distance. Tests check for a distinguishing clue, legal scooter routes and enough time to meet.

### Where AI fits

The GitHub Pages game handles buttons and common phrases locally. In the optional Node.js AI mode, Groq runs Whisper Large V3 Turbo for editable voice transcripts and GPT-OSS 20B to interpret directions. The game checks each turn against the street.

We tested “If you see a yellow drum overhead, turn right to the bakery. Otherwise wait.” With simulated replies, the rider under the tank moved and the one by the fish waited. We haven’t verified a live Groq call.

### Challenges

A call costs two seconds. You walk while the rider moves, so our generator estimates the time to meet in seconds as $2 + \max(t_{\text{walk}}, t_{\text{ride}})$.

At first, a good call beat walking on just five of twelve deliveries. We moved ten starting points and timed all 52. The best turn beat walking every time. Sprinting straight to a known stop still won on 39.

### What we learned

The rider’s right is your left in the opening view. “Meet me at the bakery” works from either side of the wall. Feedback showed that answers were easy to miss. We separated **Call** from **Guide** and added a **New clue** card that pauses the clock while you read.

## Built with · 20 of 25 tags

TypeScript, JavaScript, HTML5, CSS, Three.js, WebGL 2, Canvas API, Web Audio API, MediaRecorder, Node.js, Vite, Groq API, Whisper Large V3 Turbo, GPT-OSS 20B, OpenAI Codex, Claude Code, Vitest, Playwright, GitHub Actions, GitHub Pages

## Try it out

https://mod-hamza.github.io/im-outside/

https://github.com/mod-hamza/im-outside

## Image gallery · 15 of 15 screenshots

[Download gallery.zip](media/gallery.zip?raw=true) and upload the PNGs in numerical order. The [original captures](media/screenshots.md) show separate runs on desktop and an emulated phone.

- [01-twin-gates.png](media/twin-gates.png) · Two matching tea stalls, each marked Gate 2.
- [02-lesson.png](media/lesson.png) · Find the rider before dinner gets cold.
- [03-ask.png](media/ask.png) · Ask what the rider can see.
- [04-clue.png](media/clue.png) · The answer points to the yellow water tank.
- [05-saved.png](media/saved.png) · Find the new answer again in Clues.
- [06-photo.png](media/photo.png) · Match the rider’s photo to the street.
- [07-guide.png](media/guide.png) · Choose the bakery as the meeting point.
- [08-phone.png](media/phone.png) · The rider sets off. Now it’s your turn to run.
- [09-bakery.png](media/bakery.png) · Meet at the bakery and earn three stars.
- [10-replay.png](media/replay.png) · Compare both paths with the dotted detour.
- [11-win-mobile.png](media/win-mobile.png) · Read the time, calls, honks, wrong turns and customer satisfaction on a phone.
- [12-night-bazaar.png](media/night-bazaar.png) · Spot the clock above the snack cart in Night Bazaar.
- [13-platform.png](media/platform.png) · Look for Ramp 1 at Platform Zero.
- [14-levels.png](media/levels.png) · Earn up to three stamps per delivery.
- [15-streets.png](media/streets.png) · Explore ten generated districts in Side Streets.

## Video demo

Pending. Only a public YouTube or Vimeo URL qualifies. The video can run up to 90 seconds.

## Additional fields

### GitHub repository

https://github.com/mod-hamza/im-outside

### Public app URL

https://mod-hamza.github.io/im-outside/

### Live deployment if different

Leave blank. GitHub Pages is the public deployment.

## Verification notes

Hamza and Urooj used OpenAI Codex and Claude Code for engineering and testing. An early title concept made with OpenAI image tools stays outside the game build.

[GitHub repository metadata](https://api.github.com/repos/mod-hamza/im-outside) records creation at 07:38:42 UTC on 22 December 2026. That was 1:08:42 PM IST, 1 hour 23 minutes 42 seconds after the 11:45 AM IST cutoff that day.

[Night Bazaar destinations and clock clue](media/screenshots.md#night-bazaar) · [Route timings](qa.md) · [First twelve deliveries](https://github.com/mod-hamza/im-outside/pull/28) · [Conditional turn test](../server/http.test.ts) · [Generated puzzle tests](../src/world/generated/generated.test.ts)
