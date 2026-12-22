# Release checklist

LARPATHON · Tuesday 22 December 2026 · Gulf Standard Time (UTC+4)

## Ready for review

- [x] [Public repository](https://github.com/mod-hamza/im-outside) created on the event date. The [README](../README.md) covers local setup, controls, technologies, models and credits.
- [x] [Static game](https://mod-hamza.github.io/im-outside/) published by the existing GitHub Pages workflow. Only the browser build goes to Pages. See the [workflow history](https://github.com/mod-hamza/im-outside/actions) for the current commit.
- [x] [Three authored districts, 12 orders and 40 generated challenges](browser-qa.md) exercised through local browser automation. Quick Search and Daily Delivery include retry, scoring and stored results.
- [x] [Node server and proxy example](deployment.md) prepared. Local HTTP checks cover missing credentials, quota responses, malformed replies, duplicates and timeouts. The [VM operator verified HTTPS, a keyboard delivery and rollback](https://github.com/mod-hamza/im-outside/issues/57#issuecomment-7950095651). Check that issue for the confirmed running revision.
- [x] [75-second video](media/demo.mp4?raw=true) shows real gameplay and the play URL. Local Chromium playback and FFmpeg decode passed. See [recording notes](media/recording.md).
- [x] [Submission draft](submission.md) credits Hamza and Urooj and includes the story, thumbnail and [15 numbered images](media/gallery.zip?raw=true).

## Checks still requiring an owner or an external device

- [x] The [independent signed-out check](https://github.com/mod-hamza/im-outside/pull/55#issuecomment-7946124807) confirmed the public game after reload at desktop and emulated phone sizes, plus the demo and its audio track.
- [ ] Repeat on a physical phone and laptop. Check the directional cues with headphones.
- [ ] Run a real provider exchange on a protected server with an owner-approved free quota. Check a spoken turn, the transcript preview, and both outcomes of a conditional. Leave the entry clear about local radio on Pages.
- [ ] Review [QA](qa.md), [performance](performance.md) and [security](security.md). Confirm current sponsor and submission rules before making any domain or prize claim.
- [ ] Obtain Hamza's express approval before submitting to Devpost. Record the receipt only after an approved submission.

## Known limits

- The public game supports fixed phrases, tap controls and all deliveries. Open-ended speech needs the separate Node runtime. Provider fixtures demonstrate the adapter and validation flow. They cannot establish transcription accuracy, quota availability or latency.
- WebGL is software-rendered in the test environment. Some 3D first inputs miss the 100 ms target. Adaptive resolution can soften detail under load. Pixel view is available while loading and in Pause.
- Phone dimensions and touch are emulated. Firefox, WebKit, physical microphones, screen readers, speaker placement and real handset performance need independent checks. The Web Audio output has no Dolby certification or Atmos encoding.
- With a known destination, sprinting there beat the best call in [39 of 52 timed starts](qa.md). The call still costs two seconds and the scooter travels four tiles per second. The best turn saves time against ordinary walking on all 52 starts.
- Progress is local to this browser. A blocked or corrupt store can lose records. A changed map version starts a fresh competition for that map. Daily retries keep the original UTC order for that session.
- Play continues after a loaded game loses connectivity. A first visit or hard reload needs the game assets. No offline installer is provided.

## Schedule

All features by 14:00. Feature freeze at 14:30. Only fixes until 15:00. Code, video, README and write-up close at 15:00. Submission target and hard stop at 15:30. Event close at 16:30. These times supersede the older design schedule.
