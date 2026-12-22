# Street performance

Measured 22 December 2026 against the [browser performance targets](../PRD.md#browser-performance). These are production Vite builds on loopback with software WebGL. Public hosting, later builds, physical phones, mobile Safari and hardware graphics need separate checks.

## X2 comparison

**Desktop 3D Night Bazaar crossed 30 FPS on this host.** Walking averaged 32.1 FPS with X2 against 25.8 on its parent. During the final 30 seconds X2 averaged 38.6 FPS. The opening still stuttered, including one 669 ms gap.

The Night Bazaar starting positions changed after I3. We compared [X2 at 4932f22](https://github.com/mod-hamza/im-outside/commit/4932f22) directly to [its parent at 8f0d055](https://github.com/mod-hamza/im-outside/commit/8f0d055) to isolate the rendering changes. Only the depth renderer changed between those commits. Both builds use the same third Night Bazaar order, starting at (18, 22) near the market aisle. Twin Gates uses the unchanged opening order.

### Cold 3D startup

| Build and viewport | Navigation to first movement, five runs in ms | Median | Slowest | Input ms, median / max |
|---|---|---:|---:|---:|
| Parent desktop | 1418, 1273, 1172, 2022, 1194 | 1273 | 2022 | 61 / 160 |
| X2 desktop | 1558, 1320, 1225, 1364, 1087 | 1320 | 1558 | 64 / 108 |
| X2 phone emulation | 1507, 1290, 1431, 1275, 1366 | 1366 | 1507 | 80 / 89 |

X2 transferred 212,342 bytes through first movement, including 202,503 bytes of compressed JavaScript. Each figure rose by 427 bytes. All 15 launches reached movement within three seconds. One desktop input per build exceeded 100 ms. The five emulated phone taps took at most 89 ms. Five runs per configuration are too few to infer a startup speed change.

### Desktop movement and replay

| 3D build and district | Tiles | Time (s) | Walk FPS | Walk ms, median / p95 / max | Long tasks | Final 30 s FPS / p95 ms | Replay FPS / p95 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| Parent Night Bazaar | 129.9 | 44.99 | 25.8 | 28.8 / 79 / 188.8 | 257 | 21.1 / 86.8 | 16.8 / 86 |
| X2 Night Bazaar | 130.3 | 44.98 | 32.1 | 23.1 / 64.2 / 669 | 133 | 38.6 / 47.8 | 44.7 / 32.2 |
| X2 Twin Gates | 132.3 | 45.01 | 39.2 | 24.1 / 32.7 / 104.7 | 18 | 40.6 / 30.8 | 51.6 / 32.8 |

The parent drew Night Bazaar at 960 × 540 throughout. X2 started there, switched to 826 × 464 after 7.37 seconds and reached 710 × 399 after 9.73 seconds. This cut the pixel count by 45% at the same viewport size. Its worst gap during the final 30 seconds was 94.8 ms. Twin Gates dropped one step to 826 × 464 after 11.34 seconds. Consistent frame pacing and the 60 FPS goal remain open. Each row represents one full session during a quieter window on a shared host.

A separate X2 check in the 2D fallback covered 134.7 tiles of the same Night Bazaar street in 45.02 seconds. It averaged 58.7 FPS with a 22.1 ms p95 frame time. The desktop viewport and keyboard sequence were identical.

### Later integration check

After the rider framing change, five additional desktop 3D starts on [e21bae3](https://github.com/mod-hamza/im-outside/commit/e21bae3) reached movement in 1.983 seconds at the median and 2.585 seconds at the slowest. Two first inputs exceeded 100 ms. This low-priority check shared the CPU with other work after the comparison window.

## I3 baseline

The following tables cover [5bbd325](https://github.com/mod-hamza/im-outside/commit/5bbd3253e11f9236435a34a9793e733a5b36573e), the first build with default 3D.

### Start and first input

All 20 cold launches reached movement within the three-second target. The slowest 3D launch took 2.152 seconds. **First input needs attention.** Four of ten 3D input samples exceeded 100 ms and one rounded to exactly 100 ms. The 2D option stayed below 100 ms in all ten.

| Renderer and viewport | Navigation to first movement, five runs in ms | Median | Slowest | Input ms, median / max |
|---|---|---:|---:|---:|
| 3D desktop | 1807, 1125, 1173, 1145, 1651 | 1173 | 1807 | 96 / 133 |
| 3D phone emulation | 1401, 1307, 1444, 2152, 1690 | 1444 | 2152 | 100 / 118 |
| 2D desktop | 688, 784, 1536, 1030, 772 | 784 | 1536 | 22 / 33 |
| 2D phone emulation | 904, 936, 752, 634, 581 | 752 | 936 | 53 / 74 |

Each run opened a fresh Chromium process with the cache disabled. DevTools emulated 10 Mbit/s down, 4 Mbit/s up and 60 ms latency. Playwright selected **Find my food** immediately, then pressed an arrow on desktop or tapped the street on phone. The observation ends at the animation callback after the game hides its movement hint. It includes submission of the new game state. Actual presentation on a display and field INP are unknown. The 3D load includes the deferred street module and WebGL setup.

| Renderer | Transfer bytes | Encoded bodies | Compressed JS | Decoded JS |
|---|---:|---:|---:|---:|
| 3D | 200,011 | 198,211 | 191,560 | 673,307 |
| 2D | 53,631 | 52,131 | 45,480 | 106,742 |

Summed browser navigation and resource timing entries through first movement, including HTML, CSS, JavaScript and favicon requests. Transfer size includes the browser's allowance for headers. The 1.5 MB first transfer goal and 250 kB compressed JavaScript goal both passed on this server. The deferred 3D module alone is 566,565 bytes decoded, above Vite's chunk warning threshold. Its compressed cost is 146,080 bytes. No model files or provider requests were needed for startup.

### Movement and route replay

**Prioritise desktop 3D frame times.** At 28.1 FPS, Night Bazaar missed even the 30 FPS target and produced 156 long tasks during play. The 2D fallback stayed above 49 FPS on average during every walk. No run sustained a 60 FPS average. Keep the fallback easy to find and reduce backing resolution under load before removing cues that players need to navigate.

Each run held alternating arrow keys for 1.35 seconds at a time until the 45-second clock expired. Twin Gates and Night Bazaar used east and west. Platform Zero used north and south. Both viewport sizes used the same key sequence, with the game choosing a random order outside Twin Gates. The runner verified over 95 tiles of movement, the loss screen and 44–47 seconds elapsed. It measured the first 3.1 seconds of route replay separately.

FPS is the rate of animation callbacks. Frame times are the gaps between callbacks, with the 95th percentile calculated by nearest rank. Long tasks count main-thread tasks of at least 50 ms reported by Chromium while walking. A long gap can also indicate waiting for graphics or the host scheduler. Callback timing cannot confirm presented frames on a physical display.

| View | District | Tiles | Time (s) | Walk FPS | Walk ms, median / p95 / max | Gaps >50 ms | Long tasks | Replay FPS / p95 ms |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 3D desktop | Twin Gates | 132.1 | 45.00 | 32.5 | 26.3 / 49.8 / 286.3 | 72 | 67 | 50.5 / 38.5 |
| 3D desktop | Night Bazaar | 130.9 | 45.01 | 28.1 | 27.8 / 77.8 / 334.1 | 161 | 156 | 27.9 / 65.4 |
| 3D desktop | Platform Zero | 132.4 | 45.03 | 45.8 | 18.6 / 39.8 / 121.8 | 49 | 44 | 52.1 / 39.2 |
| 3D phone | Twin Gates | 133.7 | 45.02 | 57.2 | 16.7 / 24.5 / 86.1 | 6 | 8 | 53.3 / 31.7 |
| 3D phone | Night Bazaar | 134 | 44.98 | 57.5 | 16.6 / 22.3 / 87.1 | 4 | 5 | 50 / 31.7 |
| 3D phone | Platform Zero | 134.4 | 45.01 | 57.3 | 16.7 / 21.9 / 89.4 | 12 | 13 | 57.8 / 17.8 |
| 2D desktop | Twin Gates | 134.4 | 45.05 | 49.5 | 16.7 / 40.3 / 732.1 | 81 | 14 | 53.4 / 39.4 |
| 2D desktop | Night Bazaar | 134.4 | 45.04 | 56.1 | 16.6 / 32.2 / 161.1 | 37 | 6 | 51 / 40.7 |
| 2D desktop | Platform Zero | 134.8 | 45.05 | 58.8 | 16.7 / 21.2 / 134.8 | 14 | 1 | 57.4 / 21 |
| 2D phone | Twin Gates | 134.6 | 46.05 | 56.1 | 16.7 / 25.8 / 422 | 36 | 11 | 17.5 / 236.9 |
| 2D phone | Night Bazaar | 132.8 | 45.01 | 50.7 | 16.7 / 34.4 / 660.1 | 64 | 12 | 58.1 / 17.5 |
| 2D phone | Platform Zero | 134.7 | 45.01 | 58 | 16.7 / 18.5 / 246.5 | 18 | 6 | 58.2 / 21.2 |

**Host load affected these results.** During initial trials with competing jobs, desktop 3D ran at 18.2 FPS on Twin Gates and 15.6 on Night Bazaar. One trial fell short of 95 tiles because the driver released keys while checking the UI. The revised driver holds the key through each check. Some attempts also triggered the game's pause screen in both renderers. The table reports complete trials after rerunning affected cases. The 2D trials still include contention, especially the one-second stall at the start of the Twin Gates phone replay. The 3D trials ran during a quieter interval with CPU affinity. These timings cannot establish a controlled speed ratio between renderers.

### Restart with networking off

All 80 offline restarts accepted movement within 250 ms. The slowest took 145.5 ms. After warm-up, heap usage changed by less than 0.02 MB between restarts ten and twenty in every trial, well below the 64 MB target. Canvas and listener counts stayed constant throughout. Every snapshot had one pending frame and zero live media tracks.

| View | Restart ms, median / p95 / max | Input ms, median / p95 / max | Heap MB after 0 / 10 / 20 restarts | Canvases | Listeners |
|---|---:|---:|---:|---:|---:|
| 3D desktop | 14.1 / 130.9 / 145.5 | 53.1 / 83 / 108 | 5.231 / 5.651 / 5.651 | 11 | 69 |
| 3D phone | 56.5 / 63.9 / 65.2 | 66.3 / 72.2 / 74.7 | 5.241 / 5.688 / 5.691 | 11 | 69 |
| 2D desktop | 13.8 / 29.8 / 41.2 | 22.5 / 25.1 / 28.4 | 2.750 / 3.160 / 3.150 | 6 | 66 |
| 2D phone | 30.9 / 43.6 / 44.4 | 38.7 / 50.5 / 51.3 | 2.799 / 3.249 / 3.230 | 6 | 66 |

After loading Twin Gates, DevTools disconnected the page. Each trial moved once, then used Pause → Restart order and moved again 20 times in the same document. This exercises the same restart function as the result screen. Restart timing runs from click dispatch through the game's acceptance of an actual arrow or tap. It includes a Playwright round trip to send that input. Input timing uses the same next-frame marker as cold starts.

At zero, ten and twenty restarts, the runner forced garbage collection and sampled V8 heap usage, DOM listeners, live canvas elements including detached ones, live media tracks and pending animation callbacks. Only the restart trial wraps the page's animation requests to count pending callbacks. The heap excludes native graphics memory. The test never opened the microphone.

## Repeat the measurements

Use Node 22.12+ and Chromium with WebGL 2 available. These runs used Node 24.22.3, headless Chromium 156.0.8078.79 on Linux x86-64 and software WebGL 2 via SwiftShader. The desktop viewport was 1366 × 768 at scale 1. Phone emulation used 390 × 844 at scale 2 with touch. Both used the same Xeon Platinum 8573C host CPU without DevTools CPU slowdown.

The workspace shared a four-core CPU quota across five logical CPUs. Software rendering alone can exhaust this quota. All X2 comparison trials used `taskset -c 0-3` on Linux to restrict Chromium to four CPUs. I3 used that affinity for 3D motion and offline restarts only.

From the repository root, build the revision being measured. The runner starts and closes its own local preview on port 5189. It tries system Chromium, then Playwright's installed browser. Set `CHROMIUM_PATH` if needed.

```sh
npm ci
npm run build
node tests/performance/measure.mjs
```

For a comparison across revisions, set `RUNNER="$PWD/tests/performance/measure.mjs"` from this revision. Install dependencies and build in each revision's worktree. Run the following commands from the worktree containing the build under test. Use the same runner for both builds.

```sh
taskset -c 0-3 node "$RUNNER" load desktop 3d
taskset -c 0-3 node "$RUNNER" load phone 3d
taskset -c 0-3 node "$RUNNER" motion desktop 3d 'Night Bazaar'
taskset -c 0-3 node "$RUNNER" motion desktop 3d 'Twin Gates'
taskset -c 0-3 node "$RUNNER" motion desktop 2d 'Night Bazaar'
```

The current runner supplies 0.625 for one random draw when selecting Night Bazaar or Platform Zero. This selects the third of four orders through the district menu. The I3 baseline used a random order in each of those districts. Each motion record now includes a `backing` timeline of canvas dimensions in pixels, with times in milliseconds since the first key, and a `settled` summary excluding the first 15 seconds.

Filters are `load`, `motion`, `retry`, `desktop`, `phone`, `3d` and `2d`. Motion also accepts one or more quoted district names. The runner prints a JSON header with the Git revision and one JSON record per sample. It rejects a mistaken fallback, a failed page request or an incomplete walk. Report a new revision and new numbers when the bundle changes.
