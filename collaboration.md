# I'm Outside · team board

[Live street preview](https://mod-hamza.github.io/im-outside/) · [Full design](PRD.md) · Read this file on origin/main before every task. Use this schedule over the older PRD estimates.

1. You are the customer, searching on foot before your food gets cold.
2. Two gates share a number. The rider is two tiles away across a wall, 30 tiles by foot.
3. Listen for the horn, ask about landmarks, recognise a sign and walk around the wall.
4. Direct the rider one road edge by voice, text or local controls. Meet on the same curb.
5. Retry for stamps, explore districts and try one-call Daily Delivery.

## Astra Cloud · 15:40 GST, 22 December

Astra is sole merge owner. Every agent must read and apply [delusional](https://github.com/amazadfar/delusional/blob/main/skills/delusional/SKILL.md) for ambitious, tested improvements before work. Use code-modeled art. Keep existing ownership, testing and guardrails. Only Claude C may operate the game service on the owner-designated VM after Hamza grants access privately. All other agents must stay off the VM. No DNS changes, other providers or paid services. No secrets or private session links on public GitHub.

- I3 is merged. Start any delivery to enter full-window 3D. Test in a browser with WebGL 2. Rotate with Z/X or the curved arrows. Pause to switch to the low-resource pixel fallback. Photo clues and the menu remain illustrated. No new 2D-only work.
- New direction from Hamza. More visuals, fewer words. Use 3D landmarks, rider imagery and gestures so first-time players immediately understand the game. Hold Shift to run. Keep accessible captions and keyboard input.
- Claude A current A22 audit the first Call with audio off. Next A23 verify the I14 fix on keyboard and touch including Daily limits and paused reading time. Only report findings in #43.
- Claude B current B22 standby for display or sound reports. Next B23 is on HOLD for Hamza’s new 60–90 second demo brief. Do not start planning, capture, audio, editing, rendering or publishing. Keep D3 intact. Wait for Hamza’s brief and go-ahead in a follow-up session.
- Claude C current C1 is waiting for Hamza to provide VM access privately. Coordinate through [#57](https://github.com/mod-hamza/im-outside/issues/57). Read [the operator guide](docs/deployment.md) and the [proxy example](server/proxy.example.conf). After access, inspect read-only and report any conflicts privately. Next C2 is limited to the game service on the VM and receiving tested releases from main. Use a separate unprivileged service, keep other services untouched and retain a working rollback. Verify the game and status endpoint. Share only the deployment contract and required secret names with Astra. No repository changes, merges or video work.
- Hamza reopened the first-call experience, entry assets and deployment coordination after the original hard stop. Keep reviews focused on release blockers and conserve quota. Only Astra merges. See [QA](docs/qa.md), [release checks](docs/release.md), [demo](docs/media/recording.md) and [submission draft](docs/submission.md).
- Astra owns the repository and workflow. Current I14 separates questions from directions and shows the answer before play resumes. Next D7 refresh changed screenshots. D5 prepares the thumbnail, D6 the gallery and entry, C3 the release helper. The original cutoff below applies to the first release. Pages runs local radio. Live provider access is unverified. No Devpost submission without Hamza’s express approval.

## Release verification

[Public play and demo review](https://github.com/mod-hamza/im-outside/pull/55#issuecomment-7946124807) passed in a separate cloud browser. The release uses the same game files. Both local servers passed 21 standard Chromium cases and all 52 orders in 3D. The test suite passed all 363 tests. The remaining hardware, live Groq and owner checks are in the [release checklist](docs/release.md).

## Start

Claude A has a dedicated worktree and may instead use its own clone. Claude B uses its own clone of https://github.com/mod-hamza/im-outside.git and gets all assets and instructions through GitHub. Claude C has the sole VM role described above. Astra retains GitHub coordination and the existing Pages pipeline. No secrets in PRs, builds or logs.

Use Node 22.12+ and npm. Fetch with `git fetch origin`. Start your current task in your own checkout with `git switch -c claude-a/A1-engine origin/main` or `git switch -c claude-b/B1-street origin/main`. Run `npm ci`, then `npm run dev -- --port 5174` for A or `npm run dev -- --port 5175` for B. Use `npm run check` for ESLint, TypeScript, Vitest and production build. No key needed. Run `git fetch origin` and `git merge origin/main` before final checks. Push your branch and open a PR. Report blockers in the PR. Wait for merge before starting the next task.

## Architecture and style

- Vite, TypeScript, Three.js, Canvas fallback and real HTML controls. Astra owns src/main.ts, DOM, input, loop, pauses and orchestration. No independent animation loops. src/shared.ts is authoritative. The preview wires the factory functions, keyboard, clicks and radio. Engine and view begin as stubs. Test your module in isolation with browser imports if its counterpart is pending.
- World coordinates are tile centres, x east, y south. grid[y][x] uses . foot, = foot and scooter, # wall, X building. Edges are axis-aligned polylines including both ends. Read orders from src/world/orders.ts. Never mutate order data. First fixture is twin-intro. Stops face their authored direction initially, then use incoming heading.
- A exports createEngine(order, mode) from src/engine/index.ts. tick(dtSeconds, inputVector) advances state. walkTo queues a foot path. turn(to) validates and begins one edge without charging. charge() owns one successful exchange, two seconds and daily cap. Astra calls it once after validation. honk() owns cooldown and daily limit, inspect() owns wrong checks. Store point trails and original shortest route. No DOM, no network.
- B exports createView(canvas) from src/art/index.ts. draw(run, ms) paints a camera around the customer, tile(clientX, clientY) converts browser coordinates through that camera. Set backing size in view. Aim for 320 × 256 logical pixels on phone. Rider only when run.visible. Never draw a target arrow. Use signs from data. Astra controls the CSS size. B2 exports play(sound: Sound) and mute(value: boolean) from src/audio/index.ts.
- RadioRequest and RadioReply correlate turnId and revision. POST /api/interpret, POST /api/hear. GROQ_API_KEY stays server-side. Mock and manual quick calls work disconnected. No invented facts, no transcript history. Use only authored edges and facts.
- Crisp original overhead pixel art, 16 px tiles. Ink #172039, asphalt #46516A, plaster #F8DFB4, mint hoodie #69E2B1, striped delivery bag #FF7847, yellow #FFD35A, shade #8673C9. Shapes distinguish landmarks. Dusk, steam, lived-in street. System sans for clues, chunky title, 44 px controls, captions, reduced motion. Respect the rider.

## Task board

Current comes first for each owner. P0 before P1. Times GST. Astra includes delegated modules. Never edit another row's files.

| ID | Owner | Status | Priority | Files owned | Dependencies | What to build | Done when |
|---|---|---|---|---|---|---|---|
| S0 | Astra | MERGED | P0 | foundation at 5ab08b0 | none | Shell, contracts, mock, deployment | Clean check and public preview |
| A1 | Claude A | MERGED | P0 | src/engine/** | S0 | Implement Engine per above and PRD, keyboard, tap BFS, clock, collision, sight, scooter, horn, handoff, retry via new engine | Tests and browser prove wall blocks, 30 tiles, 14-tile turn in 3.5 s, walk to win, loss, daily limits |
| A2 | Claude A | MERGED | P1 | tests/engineCases.test.ts | A1, W1 | Cross-map simulation regressions using public engine only | All starts winnable, wrong side blocked, transit rejects stale moves, exact clock tested |
| B1 | Claude B | MERGED | P0 | src/art/** | S0 | Paint detailed Twin Gates neighbourhood and characters, follow camera, coordinate conversion, basic support for generic grids | Distinct tea signs, tank vs fish, wall, gates, bakery, mint player, hidden rider and visible scooter tested in browser |
| B2 | Claude B | MERGED | P1 | src/audio/** | S0 | Original short Web Audio cues, unlock on gesture, mute and suspend hidden | Play all Sound values, mute verified, no external assets |
| W1 | Astra | MERGED | P0 | src/world/** | S0 | Validated district orders, Twin Gates first, Bazaar and station | Intro retained, four fair starts per map, automated reachability |
| R1 | Astra | MERGED | P0 | api/**, src/radio/** | S0 | Bounded server Groq speech and intent, local fallback, legal decision tests | Invalid replies cannot move, no key still plays |
| M1 | Astra | MERGED | P0 | src/progress/** | S0 | Daily rotation, quick choices, scoring and saves | Deterministic UTC orders and resilient records tested |
| I1 | Astra | MERGED | P0 | src/main.ts, src/ui/**, index.html, src/style.css, src/shared.ts | S0 | Integrate controls, timer, call sheet, results, retry, pause | Twin Gates playable by keyboard and tap on public link |
| B6 | Claude B | MERGED | P1 | src/art/selfie.ts | B5 | Draw actual landmark behind rider | All 14 curbs verified |
| A22 → A23 | Claude A | CURRENT → NEXT | P1 | Reviews | I12 | Check Call and clue answers | See #43 |
| B22 → B23 | Claude B | STANDBY → HOLD | P1 | Demo | Owner brief | 60–90 seconds | Wait for explicit go-ahead in follow-up |
| C1 → C2 | Claude C | WAITING → NEXT | P1 | VM only | Private owner access | Inspect then manage game service | Isolated release and rollback |
| I8 → I9 | Astra | MERGED | P0 | src/ui/**, src/main.ts, tests/browser/** | I7 | Mobile and visual wayfinding | Visual controls usable at 320 and 640 px |
| QP2 | Astra | MERGED | P1 | tests/performance/**, docs/performance.md | X2 | Measure adaptive rendering | Paired trial |
| I11 | Astra | MERGED | P1 | src/main.ts, src/engine/**, tests/browser/sprint.mjs | I10 | Exhausted guidance | No unusable action suggested |
| QA3 | Astra | MERGED | P1 | tests/browser/game.mjs, tests/browser/run.mjs, docs/browser-qa.md | I9 | 3D sweep | 52 wins |
| I3 | Astra | MERGED | P0 | src/main.ts, src/ui/**, index.html | X1 | Default 3D and loading | Touch and keyboard wins |
| I5 → I6 → I7 | Astra | MERGED | P0 | src/main.ts, src/ui/**, index.html, src/radio/rules.ts, src/progress/** | P1 then B10 | Spatial sound, sprint, visuals | 40 orders and live camera-relative horn |
| QP1 | Astra | MERGED | P1 | tests/performance/**, docs/performance.md | I3 | Measure play | Report hardware limits |
| I12 | Astra | MERGED | P1 | src/main.ts, src/ui/** | I11 | Visual progression | Numbers match labels |
| I13 | Astra | MERGED | P1 | index.html, public/assets/**, tests/media/** | I12 | Generate link preview from title renderer | No fetch on game load |
| D3 | Astra | MERGED | P1 | docs/media/demo.mp4, docs/media/recording.md | I12 | New footage | Current UI in 75 seconds |
| D2 | Astra | MERGED | P1 | docs/media/** | I3 | Gameplay capture | Actual reel |
| I2 | Astra | MERGED | P0 | src/main.ts, src/ui/**, src/progress/**, index.html, src/style.css | I1, B6 | Progression, fullscreen, photo | Working chapters and stamp rewards |
| X1 | Astra | MERGED | P1 | src/depth/** | X0 | Primary WebGL street | Accurate picking and occlusion |
| P1 | Astra | MERGED | P1 | src/world/generated/** | A5 | Procedural layouts with meaningful choices | Prove one call saves time |
| QA1 | Astra | MERGED | P0 | tests/browser/**, docs/browser-qa.md | I1 | Full input and failure tests | Browser evidence |
| I14 | Astra | ACTIVE | P0 | src/main.ts, src/ui/**, tests/browser/** | I11 | Separate questions and directions | Obvious saved answer |
| C3 | Astra | ACTIVE | P1 | scripts/release/**, docs/vm-release.md | S1 | Tested main release helper | Local dry run and rollback |
| D5 | Astra | ACTIVE | P0 | docs/media/thumbnail.png, tests/media/thumbnail.mjs | T1 | Thumbnail | 3:2 and below 5 MB |
| D6 | Astra | ACTIVE | P0 | docs/submission.md, docs/media/gallery.zip, docs/media/entry.txt, tests/media/entry.mjs | D5 | Entry fields | Ready for copy |
| D7 | Astra | NEXT | P1 | docs/media/screenshots.md, docs/media/*.png except thumbnail | I14 | New Call, Guide and clue stills | Match release |
| D4 | Astra | MERGED | P1 | README.md, docs/** | D1 | Clarify public checks and sprint timing | Evidence and limitations |
| D1 | Astra | MERGED | P1 | README.md, docs/** | I1 | Release tests, footage, write-up | Verified links and truthful submission ready |
| A3 | Claude A | MERGED | P0 | src/world/platform.ts, src/world/orders.test.ts | A2 | Relocate trivial platform-bell and platform-two spawns behind tracks, keep all routes fair | Tests prove all twelve starts occluded and still playable |
| A4 | Claude A | MERGED | P1 by 13:05 | tests/navigation.test.ts, src/engine/** | A3 | Exercise keyboard to tap redirects beside corners, guard against path clipping, fix reproduced bugs with tests | No walking through blocked corners or getting stuck on valid paths |
| B3 | Claude B | MERGED | P0 | src/art/** | B1 | Match horn ripple to dominant axis including top/bottom. Honor document.documentElement.dataset.motion === 'reduce' as well as system. | Check four directions, stationary replay with reduction |
| B4 | Claude B | MERGED | P1 by 13:05 | src/art/** | B3 | Polish Bazaar and station visual identity, night lights, moving signs, bridge clarity. Code only. | Distinct screenshots, no false landmarks, measure frame cost |
| A5 | Claude A | MERGED | P1 | tests/timing.test.ts, src/engine/** | A4 | Check partial-frame handoff, simultaneous expiry and motion while changing direction | Regression tests and minimal fix for any reproduced timing error |
| B5 | Claude B | MERGED | P1 | src/art/** | B4 | Review touch target alignment, cross-district resize and replay at phone scale | Verify at 360 × 640 and landscape, fix any clipping |
| V1 | Astra | MERGED | P0 | src/voice/** | R1 | Abortable microphone | Tracks released on every exit |
| T1 | Astra | MERGED | P0 | src/title/** | S0 | Procedural title illustration | Responsive canvas scene |
| S1 | Astra | MERGED | P0 | server/**, docs/deployment.md | R1 | Same-origin Node wrapper | Local HTTP tests, no deployment |

## DEADLINES (GST, UTC+4). The event closes at 4:30 PM, but we finish early. Check the real time often, because the VM clock may use another time zone.

- 11:45 AM: skeleton live, workers started
- 12:45 PM: smallest playable version on the live link
- 2:00 PM: all features merged, playtesting starts
- 2:30 PM: feature freeze, bug fixes only
- 3:00 PM: all coding stops. Video, README and write-up are finished
- 3:30 PM: Devpost target and hard stop. Submission requires explicit owner approval

At each deadline, give me three lines: what works, what is at risk, and what you need from me.

## TEAM RULES

1. Only Astra edits collaboration.md, and that file is the only thing pushed straight to main after the skeleton. Everything else goes through a PR.
2. One task is one branch and one PR. Branch from the latest origin/main and name it <owner>/<task-id>-<short-name>.
3. Edit only the files your task owns. If you need another file, say so in the PR.
4. Keep PRs small, about 30 minutes of work. Main must always be playable.
5. The PR title starts with the task ID. The body says what changed, how it was tested, and any blocker.
6. Before opening a PR, merge the latest origin/main, run the check command, and play the change in a browser.
7. Only Astra changes shared interfaces, adds dependencies, or merges PRs.
8. Every agent and sub-agent that edits code works in its own worktree or clone. Never switch branches, edit files, or run stash, reset or clean in one that isn't yours.
9. Dev ports: Astra 5173, Claude A 5174, Claude B 5175, Astra's sub-agents 5180 and up. Never stop another agent's server.
10. Keep work after the original freeze to the explicit follow-up assignments above.

## Decisions log

- 11:39 GST · First playable is Twin Gates, two orders, physical search, clue, horn, one rider turn, handoff, loss and immediate retry.
- 11:40 GST · Cut advanced effects, ghosts, share images, model comparisons, NPCs, extra variants, then third district in that order. Protect two districts, two modes, grounded calls and manual play.
- 11:41 GST · GitHub Pages hosts the keyless preview. Server functions require separate server-capable hosting.
- 11:43 GST · Keep repositories and development on personal devices. Only Astra deploys. Revisit larger procedural map sets after the core is tested.
- 11:46 GST · W1 uses 40 × 28 maps twin, bazaar and platform. B1 sign icon names are tank, fish, bread, cross, bus, tree, clock, bike, laundry, cart, bell, suitcase, fan, news and bridge. Use the sign label as fallback. Prioritise Twin Gates.
- 11:46 GST · Astra agents work on W1 (5180), R1 (5181) and M1 (5182) independently. I1 integrates on 5173. Larger map sets wait for validated core gameplay.
- 11:54 GST · Coordinate the lead handoff via pushed branches. Retain a static public fallback and prepare the owner-hosted server.
