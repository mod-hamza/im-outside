# Pull a checked game release

For the owner-authorized operator in [#57](https://github.com/mod-hamza/im-outside/issues/57). This is an on-demand Linux helper. It installs no service, listener, job, workflow or credentials. GitHub Pages continues to publish independently. Follow [the server guide](deployment.md) for the runtime and proxy.

## Prepare once

- Use Node 22.12+ with npm, Git 2.39+, curl and system CA certificates. Allow outbound HTTPS to the public GitHub API, GitHub and npm registry. No GitHub token, deploy key or repository write access is required.
- Keep a reviewed copy of [release.mjs](../scripts/release/release.mjs) outside the writable game root. Pin that helper and the operator hook in administrator-controlled paths. Never replace either from the fetched release.
- Use a dedicated unprivileged release account with **no credentials, runtime environment file access or unrelated service privileges**. A checked commit runs build tools and tests as that account. A fresh directory and clean process environment do not isolate the operating system. Use an isolated builder if the account can reach sensitive files or privileged sockets.
- Supply an existing, dedicated, canonical absolute directory owned by the release account. Mode 0700 is suitable for a local rehearsal. For a separate runtime account use 0750 and a shared read-only service group, with that group as the release user's primary group. Give the runtime no write access. Keep the parent directories protected. The helper refuses root execution and unsafe root permissions.
- Keep production settings available only to the runtime's service manager. These include `PORT`, `PUBLIC_ORIGIN` and optionally `GROQ_API_KEY`. Never put credentials or service environment files in the game root, checkout, command arguments or hook.

## Rehearse without switching

Set `HELPER` to the pinned release.mjs path and `ROOT` to the private game directory. Run these commands as the release user. The examples assume system-installed Node and npm. Adjust the trusted executable path for other installations.

```sh
env -i PATH=/usr/bin:/bin node "$HELPER" "$ROOT"
```

With only the root argument, the helper builds and verifies the candidate, then discards the staging directory. It may create an empty `releases/` directory and retain a private npm cache. A successful run prints `verified` with the SHA. An existing active revision prints `already current` and skips rebuilding. To exercise that revision again use a fresh rehearsal root. An anonymous `HTTPS_PROXY` origin is optional for public downloads in restricted build environments.

The gate reads the **latest push** to the main branch for `.github/workflows/pages.yml` and the current public main ref. It requires this repository and head repository, the expected repository ID, the same 40-character commit hash and a completed successful run. A completed successful rerun of that push qualifies. Missing, pending, failed, cancelled, manual, fork, PR and outdated results cannot activate. API or rate-limit errors stop the operation. Nothing polls or retries a failed deployment automatically.

The helper fetches that exact commit with a shallow sparse checkout, excluding the large media directory. It installs locked dependencies with install scripts disabled, runs `npm run check`, checks server types and lint, then builds the server. Only `dist/`, `server/dist/main.js`, `package.json` and a plain `REVISION` file enter the package. A temporary child serves that package on an ephemeral IPv4 loopback port. It must return the packaged homepage and local-mode `/api/status` without a key. The helper repeats the gate immediately before switching. A change to the head, run ID or attempt discards the candidate.

## Container handoff to an existing service

Use this path when Node is available only in a container and the operator already manages rollback. Use a separate unprivileged Node 22.12+ builder with writable temporary storage and a dedicated staging volume mounted at `ROOT`. Mount the reviewed helper read-only. Keep the live service read-only and keep the container engine socket, host service manager, credentials and active releases outside the builder.

The operator holds an external lock across the entire handoff. Run these commands inside the builder, in order. Check the exact output and exit status after each command.

```sh
node "$HELPER" "$ROOT" --head
node "$HELPER" "$ROOT" --stage
node "$HELPER" "$ROOT" --head
```

1. The first command prints `eligible SHA` only for a successful current main push. Skip already deployed revisions, including the existing service's initial revision. The operator maintains that history outside the builder.
2. The second command performs the build, smoke test and final gate. It prints `staged SHA` after moving the matched package to `ROOT/releases/SHA/`. It never switches `current` or runs a hook. The package root contains exactly `dist/`, `server/dist/main.js`, `package.json` and `REVISION`. The marker contains the full lowercase commit hash and a newline. Stop the builder before transferring files to an operator-owned, read-only candidate.
3. Immediately before activation, run the last command in a fresh builder invocation. Require both eligible hashes, the staged hash and the candidate's revision marker to match exactly. Abort on unexpected output, a nonzero exit, any mismatch or an already deployed revision. Never evaluate output as a shell command. Let the existing operator procedure switch the matched files atomically, restart only the game, verify it as below and restore the previous release on failure.

The helper exits zero on success and nonzero on refusal or failure. A retained directory cannot be restaged automatically. Keep the staging volume separate from the direct hook layout below.

## Direct operator hook

Only after local rehearsal and owner authorization, set `HOOK` to a fixed executable outside the game root. Its path must be absolute, canonical and protected against writes by other accounts. The hook receives a minimal environment, the game root as its working directory and exactly two arguments. It runs directly without a command shell. No service configuration or runtime secret is passed in.

```sh
env -i PATH=/usr/bin:/bin node "$HELPER" "$ROOT" "$HOOK"
```

| Hook arguments | Required behavior |
|---|---|
| `activate SHA` | Confirm `current/REVISION` matches SHA. Restart only the game service with `current` as the working directory and `node server/dist/main.js` as the process. Check the new process and its HTTP responses. |
| `rollback SHA` | The previous link is back. Restart and verify that previous revision with the same checks. |
| `stop SHA` | A first activation failed and no previous release exists. The current link has been removed. Stop only the failed game instance and confirm it stopped. |

The hook must wait for completion, bound its own operations below 60 seconds and return zero **only after verification**. Scope its service-manager authority to the named game unit. Verify that the new process resolved the intended release, that the homepage matches `current/dist/index.html`, that a referenced JavaScript asset loads, and that `/api/status` returns the expected radio mode. With `PUBLIC_ORIGIN`, use the trusted proxy or the [documented loopback header contract](deployment.md). Verify HTTPS at the public origin separately. A configured status alone does not verify a provider call.

## Failure and recovery

The private `.updating` directory is an exclusive lock. A second invocation cannot replace it. A staged candidate moves into `releases/SHA` on the same filesystem. The helper replaces the relative `current` symlink by rename, then runs the hook. If activation fails, it restores the old link and calls `rollback`, or invokes `stop` on a failed first launch. Failed activations return nonzero even after successful recovery. A failed recovery requires operator intervention. The link switch is atomic. The process restart and health checks are separate steps.

Retain the last known-good revision. Existing release directories are never overwritten or automatically reactivated. Inspect a retained failed candidate before any manual recovery. If interrupted, confirm no update is still running, inspect `current`, its revision and the live service, and restore the known-good release if needed before clearing an abandoned lock. No automatic cleanup removes old releases. Keep operational details private. Report only readiness, safe blockers and the short revision.

## Local regression checks

Run `node --test scripts/release/check.mjs` from the repository. Tests use temporary directories, fake public metadata, real loopback children and local fixture hooks. They cover denied provenance, superseded builds, packaging, locking, duplicate requests, failed health checks and rollback. Verify first activation, an intentional failed health check, restoration and actual HTTPS in the intended operator environment before declaring the service live.
