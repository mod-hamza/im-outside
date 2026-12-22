# Running the game and radio together

GitHub Pages serves the static game with local radio. Its existing workflow publishes only the top-level `dist/` directory. The optional Node process serves that same game plus the two same-origin radio handlers. It requires no database. No hosting changes are part of this setup.

## Build and test locally

Use Node 22.12+ and npm in the repository root. Build without credentials.

```sh
npm ci
npm run check
node_modules/.bin/tsc -p server
node_modules/.bin/eslint server/*.ts
npm run build -- --ssr server/main.ts --outDir server/dist
node server/dist/main.js
```

The check command runs the HTTP tests and builds the browser. The second Vite build puts the server and its copy of the order data in a separate directory. Build both outputs from the same commit. Restart the process after each build because it reads the static files once at startup.

For managed environments with an outbound HTTP proxy, use a Node release supporting `node --use-env-proxy server/dist/main.js` (tested on Node 24.22). Keep the supplied proxy and CA settings. Use the numeric loopback address and the selected port for the browser and for this local readiness check.

```sh
curl -fsS http://127.0.0.1:5181/api/status
```

With no key, expect `{"radio":"local"}`. Open the root page, start a search, ask for a clue, honk and walk. The two POST handlers return 503 for correctly formed requests in local mode. Run `node_modules/.bin/vitest run server/http.test.ts` to exercise the HTTP server with simulated provider answers, including a conditional turn at both tea stalls. These tests use local sockets and never need real provider access.

## Runtime settings

| Setting | Use |
|---|---|
| `PORT` | Optional loopback port. Defaults to 5181 on 127.0.0.1. |
| `PUBLIC_ORIGIN` | Leave unset for direct loopback use. For a trusted local TLS proxy, set the exact HTTPS origin without trailing slash, path, credentials or query. |
| `GROQ_API_KEY` | Optional server process secret supplied through a secret manager at runtime. Allow HTTPS to `api.groq.com` for live radio. Never set a browser-prefixed variable or put the value in build inputs, logs or command arguments. |

The status response changes to `{"radio":"configured"}` when a binding is present. A separate successful end-to-end exchange is needed to verify provider authorization, connectivity and quota.

## Release configuration for owner review

- Retain `package.json` for ESM and run `node server/dist/main.js` from the directory containing that file, `dist/` and `server/dist/main.js`. Use an unprivileged process. Send SIGTERM for a graceful stop. Keep the previous matched outputs for rollback.
- The Node listener is loopback-only. [The optional NGINX example](../server/proxy.example.conf) assumes a single local proxy receiving HTTPS directly and a dedicated origin. Keep the Node listener private. The proxy must preserve the browser host and origin, overwrite `X-Real-IP` with the actual connecting IP, and set `X-Forwarded-Proto` from the TLS connection. Never pass through user-supplied client IPs. An extra CDN or proxy requires a separate trust review.
- Permit microphone access only in a secure context. Keep prompts and transcripts out of analytics and logs. The browser sends one clip of at most 512 KiB plus multipart overhead, or one text request of at most 2 KiB. The server sets no-store for API replies. The example disables request buffering, access logging and proxy retries.
- One process shares a ten-call sliding minute per provider endpoint, with at most six calls per address per endpoint and one in flight per address. The provider deadline is 2.7 seconds. Throttling, duplicate protection and cooldowns are in memory. Restarts clear them. Use shared enforcement before scaling out. These limits do not enforce a spending cap. Keep local mode until the owner enables an appropriate quota.
- Before public use, validate the selected proxy configuration in its intended environment, confirm HTTPS origin and status, and retest gameplay with microphone denial and loss of connectivity. The proxy example is uninstalled. Local checks exercise its header contract directly in Node. Live provider behavior and public TLS are separate release checks.
