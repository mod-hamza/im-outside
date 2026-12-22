# I'm Outside

**Two gates. One wrong pin.** Your rider is two tiles away. The walk around the wall takes thirty.

[Play in your browser](https://mod-hamza.github.io/im-outside/) · [Download the 75-second demo · 19 MB](docs/media/demo.mp4?raw=true) · [Screenshots](docs/media/screenshots.md)

[![Twin Gates in 3D. Both tea stalls say Gate 2. One has a fish, the other has a yellow water tank.](docs/media/twin-gates.png)](https://mod-hamza.github.io/im-outside/)

## Your first delivery

Choose **Find my food**. You're in the mint hoodie. **Honk** and listen through the wall. Tap the rider's portrait for a photo and match it to the street. **Guide** lets you agree on a meeting spot. The rider takes the road, you take the footpath. Meet at the same curb before the food gets cold.

| Action | Keyboard | Touch or mouse |
| --- | --- | --- |
| Walk | WASD or arrow keys | Tap the ground or hold an edge |
| Run | Hold Shift while moving | Tap Run to toggle, then tap the street |
| Rotate in 3D | Z or X | Curved arrows |
| Listen or check a curb | H or E | Honk or Inspect |
| Ask about a landmark | Q, or Enter to type | Call |
| Send the scooter one turn | G | Guide, then a landmark |
| Pause or retry | Esc during play, R after a delivery | Pause or Same order |

The clock pauses while you call. An answered question, photo or direction costs two seconds. A horn is free. Directions use the rider's point of view. For a fast first win, try typing **turn right toward the bakery**, then run around the end of the wall.

![The rider and customer meeting at the bakery](docs/media/bakery.png)

## Another round

- **Levels** has 12 orders across Twin Gates, Night Bazaar and Platform Zero. Each delivery earns a stamp. Finish in less than the district par time for another. Use at most one call and avoid empty curb checks for the third. Start at Dusk and unlock four more colour themes.
- **Daily** gives everyone on the same game version one order per UTC day. You have 40 seconds, one call and one horn per attempt. Compare your first clear with your best.
- **Districts → Side streets** adds 40 orders in ten generated districts. Fixed seeds keep the street layout and landmark clues consistent between retries.

Best results and preferences stay in this browser. If storage is blocked, your run still works. Copy result shares the score without messages or transcripts.

## Reading your delivery result

The three stars show the stamps earned on this run. Time includes the two seconds for every charged call. Only successful honks count. Pressing Honk during cooldown leaves the total unchanged.

A **wrong turn** means retracing at least two consecutive steps between tiles on foot. Backtracking around a corner still counts once. The count ignores single-tile corrections. Sending the rider to a different meeting point starts a fresh path for this count and keeps earlier wrong turns. The third stamp still depends on calls and empty curb checks.

**Customer satisfaction** reflects the wait. On a win, a displayed time of half the district par or less earns Delighted. A slower delivery under par earns Happy, and finishing at or above par earns Relieved. An expired order earns Disappointed. Satisfaction and wrong turns leave your saved scores unchanged.

## Sound and display

Wear headphones and try **Pause → Sound check**. Rotate the camera and listen again. The horn and motor follow your viewpoint. The game uses Web Audio with headphone spatialisation, discrete 5.1 on supported outputs, or a stereo fallback. You can play muted with captions.

The game fills the window. Use the fullscreen button where supported. Pause to reduce motion or switch views. Choose **Play in 2D** during loading on slower hardware. Browsers without WebGL 2 automatically use the pixel view.

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev -- --port 5173
```

Open the local URL printed by Vite. No account, key or microphone is needed. Run `npm run check` for lint, TypeScript, tests and a production build in `dist/`. The [browser suite](docs/browser-qa.md) runs separately.

The public GitHub Pages game uses local radio. Familiar phrases and all visual controls work locally. The [optional Node server](docs/deployment.md) adds Groq for free-form instructions and voice. Only the server process reads `GROQ_API_KEY`. Keep it out of client variables and builds. The player can edit a transcript before sending. The game checks proposed turns against the actual street before moving the scooter.

## How it was made

Hamza and Urooj built this LARPATHON entry with engineering and testing assistance from OpenAI Codex and Claude Code. TypeScript drives one simulation for both views. Three.js renders the 3D world. Canvas draws the title, portraits, clues and fallback streets. Web Audio synthesises the street sounds. The game ships no external models, image packs or recorded speech. A preserved title concept generated with OpenAI image tools is outside the browser build.

The [link preview](public/assets/gates-v1.png) comes from the title renderer. To refresh it, update the versioned filename in both the [capture script](tests/media/social.mjs) and index.html, then run `node tests/media/social.mjs` with Chromium installed.

The optional provider uses Groq Whisper Large V3 Turbo and OpenAI GPT-OSS 20B on Groq. Current verification uses controlled replies. See the [QA report](docs/qa.md) for the limits of those checks.

[Design](PRD.md) · [Design decisions](docs/approaches.md) · [Security](docs/security.md) · [Performance](docs/performance.md) · [Release checklist](docs/release.md) · [Submission draft](docs/submission.md)
