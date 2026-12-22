# I'm Outside · team board

[Live street preview](https://mod-hamza.github.io/im-outside/) · [Full design](PRD.md) · Read this file on origin/main before every task. Use this schedule over the older PRD estimates.

1. You are the customer, searching on foot before your food gets cold.
2. Two gates share a number. The rider is two tiles away across a wall, 30 tiles by foot.
3. Listen for the horn, ask about landmarks, recognise a sign and walk around the wall.
4. Direct the rider one road edge by voice, text or local controls. Meet on the same curb.
5. Retry for stamps, explore districts and try one-call Daily Delivery.

## Astra takeover · 11:54 GST, 22 December

Read the full board and PRD. The owner is switching computers. GitHub is the source of truth. Check current time in UTC+4, fetch origin and inspect all open PRs and remote branches before editing. Confirm access to GitHub reviews, pushes, merges, browser testing and public HTTPS. Keep one lead. No infrastructure credentials belong in this public file.

- Main is the working street preview. CI publishes Pages after a main push. Check it signed out after each merge. No live AI or complete delivery was verified on main at handoff.
- Review [A1 #1](https://github.com/mod-hamza/im-outside/pull/1), [W1 #2](https://github.com/mod-hamza/im-outside/pull/2), [M1 #3](https://github.com/mod-hamza/im-outside/pull/3), [B2 #4](https://github.com/mod-hamza/im-outside/pull/4) and [R1 #5](https://github.com/mod-hamza/im-outside/pull/5). B1 has a pushed branch. Refresh PRs for newer work. Check each diff, run checks, play in browser, comment APPROVED with reason and squash-merge, or comment CHANGES with numbered requests and mark the board. Keep PR checks at most ten minutes apart. If a task slips by 20 minutes, shrink, reassign or cut. After each live verification update the board and assign a next task without overlap.
- For I1, continue the pushed astra/I1-controls branch and merge the latest origin/main into it. That branch contains only the title image checkpoint in src/ui/twin-gates.webp. Its left side is reserved for menus. Credit OpenAI image generation for the original title background. No I1 PR yet. Other agents work independently via GitHub. Keep original worktrees intact.
- Integrate Engine.charge() once after validating an exchange, then turn(to). No double charge. Revision changes on departure and arrival. Import audio statically for gesture unlock. Read the latest progress and radio exports from their branches. Mic capture and editable preview belong to I1. Verify keyboard, touch, street art, Daily limits, retry and offline fallback. Judge against the PRD and measure actual times.
- Deployment decision supersedes PRD hosting. Owner prefers an existing VM for the backend. Only Astra may deploy. Prepare a Node 22 server wrapper for same-origin POST handlers with trusted proxy headers. Use mock mode until credentials and host access are available. Keep Pages as fallback. No Vercel. No unrelated service changes. Ask the owner privately for missing access. Never put keys, host details or credentials in public boards or PRs.
- By each deadline send three lines to the owner covering working features, risks and what you need. Finish real gameplay footage, README and write-up. Obtain owner approval before final Devpost submission.

## Start

Claude A has a dedicated worktree and may instead use its own clone. Claude B uses its own clone of https://github.com/mod-hamza/im-outside.git and gets all assets and instructions through GitHub. Only Astra has deployment responsibility and may touch the VM unless explicitly assigned here. No VM work is assigned. No secrets in PRs, builds or logs.

Use Node 22.12+ and npm. Fetch with `git fetch origin`. Start your current task in your own checkout with `git switch -c claude-a/A1-engine origin/main` or `git switch -c claude-b/B1-street origin/main`. Run `npm ci`, then `npm run dev -- --port 5174` for A or `npm run dev -- --port 5175` for B. Use `npm run check` for ESLint, TypeScript, Vitest and production build. No key needed. Run `git fetch origin` and `git merge origin/main` before final checks. Push your branch and open a PR. Report blockers in the PR. Wait for merge before starting the next task.

## Architecture and style

- Vite, TypeScript, Canvas 2D and real HTML controls. Astra owns src/main.ts, DOM, input, loop, pauses and orchestration. No independent animation loops. src/shared.ts is authoritative. The preview wires the factory functions, keyboard, clicks and radio. Engine and view begin as stubs. Test your module in isolation with browser imports if its counterpart is pending.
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
| A1 | Claude A | TODO | P0 current by 12:15 | src/engine/** | S0 | Implement Engine per above and PRD, keyboard, tap BFS, clock, collision, sight, scooter, horn, handoff, retry via new engine | Tests and browser prove wall blocks, 30 tiles, 14-tile turn in 3.5 s, walk to win, loss, daily limits |
| A2 | Claude A | TODO | P1 next by 12:45 | tests/engineCases.test.ts | A1, W1 | Cross-map simulation regressions using public engine only | All starts winnable, wrong side blocked, transit rejects stale moves, exact clock tested |
| B1 | Claude B | TODO | P0 current by 12:15 | src/art/** | S0 | Paint detailed Twin Gates neighbourhood and characters, follow camera, coordinate conversion, basic support for generic grids | Distinct tea signs, tank vs fish, wall, gates, bakery, mint player, hidden rider and visible scooter tested in browser |
| B2 | Claude B | TODO | P1 next by 12:45 | src/audio/** | S0 | Original short Web Audio cues, unlock on gesture, mute and suspend hidden | Play all Sound values, mute verified, no external assets |
| W1 | Astra | TODO | P0 | src/world/** | S0 | Validated district orders, Twin Gates first, Bazaar and station | Intro retained, four fair starts per map, automated reachability |
| R1 | Astra | TODO | P0 | api/**, src/radio/** | S0 | Bounded server Groq speech and intent, local fallback, legal decision tests | Invalid replies cannot move, no key still plays |
| M1 | Astra | TODO | P0 | src/progress/** | S0 | Daily rotation, quick choices, scoring and saves | Deterministic UTC orders and resilient records tested |
| I1 | Astra | TODO | P0 | src/main.ts, src/ui/**, index.html, src/style.css, src/shared.ts | S0 | Integrate controls, timer, call sheet, results, retry, pause | Twin Gates playable by keyboard and tap on public link |
| D1 | Astra | TODO | P1 | README.md, docs/** | I1 | Release tests, footage, write-up | Verified links and truthful submission ready |

## DEADLINES (GST, UTC+4). The event closes at 4:30 PM, but we finish early. Check the real time often, because the VM clock may use another time zone.

- 11:45 AM: skeleton live, workers started
- 12:45 PM: smallest playable version on the live link
- 2:00 PM: all features merged, playtesting starts
- 2:30 PM: feature freeze, bug fixes only
- 3:00 PM: all coding stops. Video, README and write-up are finished
- 3:30 PM: submitted on Devpost. This is the hard stop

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
10. Don't start anything that can't be merged before the freeze.

## Decisions log

- 11:39 GST · First playable is Twin Gates, two orders, physical search, clue, horn, one rider turn, handoff, loss and immediate retry.
- 11:40 GST · Cut advanced effects, ghosts, share images, model comparisons, NPCs, extra variants, then third district in that order. Protect two districts, two modes, grounded calls and manual play.
- 11:41 GST · GitHub Pages hosts the keyless preview. Server functions require separate server-capable hosting.
- 11:43 GST · Keep repositories and development on personal devices. Only Astra deploys. Revisit larger procedural map sets after the core is tested.
- 11:46 GST · W1 uses 40 × 28 maps twin, bazaar and platform. B1 sign icon names are tank, fish, bread, cross, bus, tree, clock, bike, laundry, cart, bell, suitcase, fan, news and bridge. Use the sign label as fallback. Prioritise Twin Gates.
- 11:46 GST · Astra agents work on W1 (5180), R1 (5181) and M1 (5182) independently. I1 integrates on 5173. Larger map sets wait for validated core gameplay.
- 11:54 GST · Coordinate the lead handoff via pushed branches. Retain a static public fallback and prepare the owner-hosted server.
