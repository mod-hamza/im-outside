# QA report

Tested on 22 December 2026 in the isolated Linux checkout. The reference build is [73640f9](https://github.com/mod-hamza/im-outside/commit/73640f9). It includes the 3D camera, sprint, visual Guide, timer fixes, Daily hints and illustrated delivery book. This report separates local results from device and public-service checks.

## What passed

| Area | Evidence |
| --- | --- |
| Build | Node 24.22.3, lockfile install, ESLint, TypeScript, Vite production browser and server builds. All 363 Vitest tests passed. Server type and lint checks ran separately. |
| First run | A fresh profile could enter 3D without a key, account, microphone prompt or required tutorial. Camera rotation, horn, portrait, Guide and handoff worked. The same three-stamp Shift delivery took 5.8 game seconds on the development and built Node servers at [3303c57](https://github.com/mod-hamza/im-outside/commit/3303c57). |
| Geometry | Two tiles between the characters, 30 to walk at Gate 2. The wall blocks the handoff and hides the rider. A legal bakery call takes 3.5 seconds of scooter travel while the customer can walk the 16-tile path. Engine tests exercise reachable pickups, legal road edges, timeouts, sight and collision. |
| Generated streets | Ten distinct grids, four starts per district. Two candidate stops share each opening at equal walking distances. The generation tests cover hiding both answers, distinguishing clues, legal turns, arrival and deterministic regeneration. Side streets have their own records and stay outside the Daily rotation. |
| Browser play | [Browser suite and reproduction](browser-qa.md). The 21 standard cases passed on both Vite and the built Node server at the reference build. At [edd9795](https://github.com/mod-hamza/im-outside/commit/edd9795), the Chromium WebGL 2 sweep on each server cleared the 12 Daily starts without calls and all 40 Side streets with three stamps and one call each. Each sweep checks for real draw calls. The Node sweep took 51.9 seconds under concurrent load and the Vite sweep took 30.6 seconds. These timings measure test execution. |
| Controls | Completed deliveries with keys, mouse clicks, emulated touch and camera-relative 3D taps. Holding Shift for two seconds covered nine tiles. Releasing it restores walking speed. Touch Run resets on retry. Long touches just above the message moved the customer on 320 × 568, 360 × 640 and 390 × 844. |
| Timing and saves | The exact 10, 5 and 2 second boundaries agree with the on-screen countdown. A last photo at two seconds ends the order. A valid handoff at zero wins. Daily limits survive pauses. Tests cover a retry across midnight UTC, disabled storage, corrupt data, changed map versions, level unlocks, theme persistence and score-only sharing. |
| Resilience | Missing key, offline after load, service outage, 429, malformed responses, timeout, duplicate submission, stale actions, cancelled transcription, delayed or denied mic permission and loss of WebGL availability all have test coverage. Manual controls remain available. |
| AI boundary | A local server fixture sends the same conditional at two tea stalls. One rider moves to the bakery. The other waits. Malformed decisions, imaginary signs and illegal movement do not get to choose coordinates. [Provider tests](security.md) use controlled replies. No claim of live speech recognition or live model accuracy. |
| Sound | Ran the Chromium [channel checks](../tests/sound/channels.mjs) against Vite with two and six simulated output channels. Right and left favored the corresponding side. The front favored the center, the rear drove both surrounds, and the LFE channel was silent. Previewing directions during pause left the game clock and allowances unchanged. |
| Static game | Tested the built files from [6cf25b4](https://github.com/mod-hamza/im-outside/commit/6cf25b4) under `/im-outside/` on a simulated Pages origin. Playwright served every request from local files with external networking disabled. After reload at 390 × 844 and 1366 × 768, typing “turn right toward the bakery” then sprinting earned three stamps in 5.8 game seconds. No API, off-site or preview image requests occurred. |
| Publish | The GitHub [check and publish workflow](https://github.com/mod-hamza/im-outside/actions/runs/51024443672) succeeded for the reference build. Direct access to the public Pages host returned 403 under cloud egress policy. The sign-out and hard-reload checks remain open. |

## Visual and accessibility review

The desktop sizes included 1366 × 768 and 1920 × 1080. Smaller layouts included 320 × 568, 360 × 640, 390 × 844, 412 × 915, 768 × 1024, 640 × 360 and 844 × 390. Touch and device dimensions were emulated. [Screenshots](media/screenshots.md) include the first street, a phone clue, the bakery handoff, replay and both other districts.

Chromium 156.0.8078.79 used software WebGL 2 through SwiftShader. With reduced motion enabled, axe-core 4.14.1 reported zero automated WCAG 2.0/2.1 A or AA violations across 16 states at 390 × 844 after the label fixes. The states were home, help, Levels, Daily, Districts, Side streets, 3D street, Guide, expanded call, photo, pause, sound check, moving rider, saved clues, arrival and result. A separate check confirmed the two selection screens at 360, 390 and 1366 pixels wide.

Keyboard tests verified a visible focus ring on the street, repeat announcements, countdown warnings and retry focus. A muted playthrough can use captions and the rider photo. Automated checks cannot validate actual screen-reader speech, spatial hearing, canvas comprehension or the experience of a new human player.

## Performance and privacy

The production browser build reports approximately 55.80 kB of compressed initial JavaScript and 147.59 kB of compressed deferred 3D code. The latter is 570.09 kB uncompressed and triggers Vite's chunk warning. No model or texture download is required. See [measured cold loads, frame times, long tasks and offline restarts](performance.md) for revision-specific results.

At the reference commit, npm audit reported zero known vulnerabilities. A local pattern scan of 277 commit and file objects reachable from main plus the client output found no matches for the credential formats checked. The browser build contained no provider endpoint, server key name, model IDs or original title image reference. Pattern scanning can miss unknown formats. [Security review](security.md) covers origins, upload limits, throttling, duplicate handling and storage.

## Remaining verification

Firefox and WebKit were absent and the browser distribution downloads returned 403. No physical phone, headset, surround receiver, real microphone, live Groq call, off-device TLS proxy or signed-out public session was tested here. The synthetic microphone tests exercised Chromium recording and transcript handling. They do not establish recognition quality. See [release checklist](release.md).
