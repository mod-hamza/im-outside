# Browser QA

Run from the repository root with Node 22.12+ and an installed Playwright browser. The default is Chromium. On Linux the runner can also use `/usr/bin/chromium` if the bundled executable is absent.

```sh
npm ci
npm run check
node_modules/.bin/eslint tests/browser
node_modules/.bin/tsc -p server
npm run build -- --ssr server/main.ts --outDir server/dist
node tests/browser/run.mjs
node tests/browser/run.mjs vite
```

The browser suites run separately from `npm run check`. The first suite starts the built Node server and checks its local radio status. The second starts the Vite development server. Each owns loopback port 5194 until it exits. Set `BROWSER_PORT` to an unused local port for concurrent runs. Rebuild the client and server after changing application code. To develop a single test, run a subset against Vite.

```sh
node tests/browser/run.mjs vite chromium depth skip unavailable
node tests/browser/run.mjs vite chromium speakers sprint guide
node tests/browser/run.mjs node chromium staleReply microphone
node tests/browser/run.mjs vite chromium allOrders streets
node tests/browser/run.mjs vite firefox
node tests/browser/run.mjs node webkit
```

A failed case saves a screenshot in the ignored `test-results/` directory. The runner continues the other cases and returns a failing exit code. No provider key is required. Every case gets an isolated browser context. The runner blocks unmocked submissions and external page requests, removes the provider key from the Node child, and uses a synthetic audio device in Chromium.

## Optional 3D sweep

Run `all3d` explicitly in Chromium to play all 52 orders in one tab. The default suite keeps the shorter WebGL2 test and uses the pixel fallback for its two route sweeps.

```sh
BROWSER_PORT=5196 node tests/browser/run.mjs node chromium all3d
BROWSER_PORT=5196 node tests/browser/run.mjs vite chromium all3d
```

This case uses a 390×844 viewport, keyboard input and the same route solver as `allOrders` and `streets`. It checks the visible street at launch and after every delivery for a live WebGL2 context, fresh draw calls and the expected controls. Missing WebGL2, a visible pixel fallback or a stuck loading screen or dialog fails the run. Review the five screenshots in `test-results/all3d/` for the opening scenes, Street 20’s meeting clue and the last replay of each mode. The controlled clock makes this a gameplay test. Use the [performance measurements](performance.md) for frame timings.

## Coverage

| Cases | What the player does |
| --- | --- |
| `depth` | Open the default 3D street, rotate right to see past the Gate 2 sign, send the rider to the bakery and walk there using eight ground taps. Retry and win using camera-relative keyboard input. Switch views twice during a third delivery and keep the heat and clue. |
| `skip`, `unavailable` | Finish a delivery after skipping the 3D load. With WebGL2 disabled, use pixel view and ask a question. |
| `keyboard`, `touch`, `mouse` | Use the pixel fallback to play offline with a typed turn or touchscreen, beat the first level using clicks, unlock level two, change themes, reload and check saved progress. Touch uses elapsed wall time with storage disabled. |
| `speakers` | Start a muted Daily, begin walking, pause, turn sound back on and preview front, left, right and back. Check for a tone each time and verify that heat, calls and horns stay unchanged. |
| `sprint` | Hold Shift for two seconds and check for nine tiles walked. Retry, tap Run and reach the bakery with two street taps in under six game seconds including the call. Confirm that retry resets Run. |
| `guide` | Use the four illustrated help steps, follow the horn and photo prompts, pay two seconds for the photo, and identify the two Guide cards. Check that photos are disabled while the rider moves and after the Daily call. |
| `photo`, `loss` | Request a photo, revisit the receipt, move the rider and check the stale clue. Load corrupt progress, walk against the wall, pause manually and on a long frame, open a call, reach exactly zero heat and retry. |
| `daily`, `allOrders` | Exhaust the one-call and one-horn allowances, pause, cross midnight UTC and retry. Complete every authored start through the Daily menu without calling. Check each first clear and best. |
| `streets` | Play all 40 side streets in sequence. Compare travel times for both legal turns, choose the quicker meeting point, make one call and earn three stamps. Check that the menu records all 40 deliveries. |
| `layouts`, `depth` | Check menu, default street, result and call sheet at 360×640, 390×844, 412×915, 844×390, 768×1024, 1366×768 and 1920×1080 with reduced motion. Check horizontal overflow, control size, bounds and unobstructed button centres outside scrollable dialogs. |
| `transport`, `timeout`, `denied`, `delayedGrant` | Finish after a 503, malformed reply, 429, timeout, microphone denial and late permission. Retain the draft and stop a late stream. |
| `staleReply`, `microphone` | Double-submit, choose an instant call and change districts with a reply pending. Cancel transcription, simulate hiding the tab, restart and reject late speech. Review and edit a fresh transcript before sending it, deliver and check the saved result and share text for speech. |

The solver reads maps through Vite, computes its own shortest footpath and sends ordinary movement keys. For a side street it budgets three walking tiles and four scooter tiles per second. The later arrival determines the meeting time. It never writes to the game state. Most cases use Playwright's clock to control elapsed time. The 3D test projects tiles using the starting camera lens and first clockwise rotation. Recheck those coordinates if the camera changes. When the browser cannot create WebGL2, the default `depth` case reports the fallback path instead of the two 3D wins. The synthetic recorder case only runs in Chromium.

## Local evidence

On `f3e1a67` all 21 default cases passed against both the production Node build and Vite. Each run included 12 Daily wins with no calls and 40 consecutive side-street wins with one call and three stamps each. Two further wins on the default 3D street used touch and rotated keyboard controls. The microphone case covers a reproduced race where cancelling a pending transcript let a late response overwrite the draft. The fix shipped in #22.

On `289ce76`, the optional 3D sweep completed all 52 orders on both Node and Vite. Each run checked WebGL2 draws at all 52 starts and all 52 replays. No loading screen or dialog blocked the controls in the five reviewed frames.

The sprint case measured nine tiles after two seconds holding Shift. The touch replay took under six seconds including the bakery call. Sound check observes Web Audio oscillator starts. In headphone mode it also checks the first panner's position for each preview. A headset or physical speaker test is still needed to judge perceived direction.

Headless Chromium 156.0.8078.79 on Linux used WebGL2 through SwiftShader. Touch and viewport sizes were emulated. The audio encoder was Chromium's MediaRecorder with a synthetic input. Audio and interpretation responses were fixtures. Firefox, WebKit, physical phones, real microphones, live transcription and deployed endpoints remain unverified by this run.
