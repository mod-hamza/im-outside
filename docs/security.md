# Radio security review

Reviewed 22 December 2026 in the isolated development checkout. The tests used synthetic browser audio, local sockets and simulated provider responses. No live speech, real credential, third-party target or hosted server was tested. See [the deployment guide](deployment.md) for the Node listener and trusted proxy configuration.

## What can cross the boundary

| Path | Data and controls |
|---|---|
| Local radio and static Pages | Quick calls use local map facts. The provider transport and microphone capture skip GitHub Pages. |
| `POST /api/interpret` | Accept up to 2 KiB of JSON and 140 message characters. Require the exact request fields, a valid order and content version, and a parked stop and heading reachable in the claimed turns. Build the prompt, view and schema on the server. Send the message, authored options and current view to the fixed Groq endpoint. |
| `POST /api/hear` | Accept one multipart audio file up to 512 KiB with up to 2 KiB of overhead. Check MIME, extension, container and audio markers, then replace the filename. The editable transcript requires a separate user action to become an instruction. |
| Replies | Require JSON, cap the provider response at 64 KiB and stop waiting after 2.7 seconds. Return short transcripts or validated decisions. Hide provider errors, reject unexpected fields and mark API responses `no-store`. Only the game can spend time or move the scooter. |

Keep `GROQ_API_KEY` in the server runtime. Use fictional landmarks only. Local progress records preferences, clear dates and summaries. The radio handlers do not persist speech or message bodies. Provider processing has its own [data controls](https://console.groq.com/docs/your-data). Cancelling a request cannot recall data already sent.

## What was checked

Run `npm run check` from the root. For the focused fixtures, run `npm test -- src/radio src/voice server/http.test.ts`.

- A model proposal could previously move the scooter on a question, a contradictory direction or a compass mismatch. The new tests compare both possible exits against actual road geometry for 14 stops, four rider headings and three ways to request each turn. All 672 combinations passed at review. The check uses simulated model mistakes to measure the validator. Live model accuracy remains unknown.
- With the same conditional turn at the two tea stalls, the scooter at the tank reached the bakery after one charge. The scooter near the fish stayed put with zero charges. Headless Chromium at 390 × 844 used the real browser recorder with a synthetic device and local handlers. Both upstream responses were simulated.
- A four-byte header could previously reach transcription. Truncated and video-marked fixtures now fail before the provider call. FFmpeg-generated silent WebM, Ogg and MP4 clips passed the format gates. Capture tests cover ignored permission, late grants, cancellation and ended tracks.
- Tests reject cross-origin requests, untrusted state, malformed or oversized replies, duplicate calls and stale results. A second client finishing an upload after a quota response must also honor the new cooldown.
- A pattern scan of the R2 checkout and build outputs found no common GitHub, Groq, OpenAI or AWS access key formats or private key headers. The static output and separately bundled radio and voice client modules contained no provider endpoint, authorization header or server key name. Repeat on the final release. This scan excludes Git history and cannot detect every credential.

## Remaining limits

- Browser origin checks leave clients unauthenticated. A client can construct a plausible game state. Use only the documented single-proxy trust boundary. One pending request per address, six calls per address and ten per endpoint per sliding minute protect a single process. Addresses, stage, turn IDs and timestamps remain in memory until old records are pruned on later calls. Restarts clear counters. Keep the provider disabled until the owner confirms quota and spending controls.
- Container checks cannot verify media duration or decode the file. The five-second limit is enforced by the browser. Strict server-side duration limits would require additional media validation.
- The model can still misunderstand language. The validator checks specific words, signs and geometry. Unusual phrasings may need a quick call instead. Test live paraphrases, noise and device-specific codecs before claiming speech accuracy.
