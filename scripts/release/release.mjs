// Run this pinned copy from outside the checkout. No branch or artifact overrides.
import { spawn, spawnSync } from 'node:child_process'
import {
  accessSync, constants, cpSync, existsSync, lstatSync, mkdirSync, readFileSync,
  readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync,
} from 'node:fs'
import { createServer } from 'node:net'
import { get } from 'node:http'
import { once } from 'node:events'
import { dirname, isAbsolute, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const repo = 'mod-hamza/im-outside'
const api = 'https://api.github.com/repos/' + repo
const shaPattern = /^[0-9a-f]{40}$/
const path = dirname(process.execPath) + ':/usr/bin:/bin:/usr/local/bin'
const requireState = (ok, message) => { if (!ok) throw new Error(message) }

// Build, smoke and hook processes get a fresh environment, never the operator's.
export function clean(home) {
  return { PATH: path, HOME: home, LANG: 'C.UTF-8', CI: 'true' }
}

function network(home) {
  const env = clean(home)
  // Some build environments have mandatory anonymous egress proxies.
  if (process.env.HTTPS_PROXY) {
    const proxy = new URL(process.env.HTTPS_PROXY)
    requireState(['http:', 'https:'].includes(proxy.protocol) && !proxy.username && !proxy.password &&
      proxy.pathname === '/' && !proxy.search && !proxy.hash, 'Anonymous HTTPS proxy required')
    env.HTTPS_PROXY = proxy.origin
  }
  return env
}

function run(cwd, env, cmd, args, label, timeout = 120000) {
  const result = spawnSync(cmd, args, {
    cwd, env, timeout, killSignal: 'SIGKILL', encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 2 * 1024 * 1024,
  })
  requireState(result.status === 0, label + ' failed')
  return result.stdout.trim()
}

export function select(read) {
  // Read the latest push, never filter for success and fall back to an older run.
  const runs = read(api + '/actions/workflows/pages.yml/runs?branch=main&event=push&per_page=1')
  const run = runs.workflow_runs?.[0]
  const ref = read(api + '/git/ref/heads/main')
  const sha = ref.object?.sha
  requireState(ref.ref === 'refs/heads/main' && ref.object?.type === 'commit' &&
    typeof sha === 'string' && shaPattern.test(sha), 'Invalid main reference')
  const ours = r => r?.id === 1506757352 && r.full_name === repo
  requireState(run?.path === '.github/workflows/pages.yml' && run.event === 'push' &&
    run.head_branch === 'main' && run.head_sha === sha && ours(run.repository) && ours(run.head_repository) &&
    run.status === 'completed' && run.conclusion === 'success' &&
    Number.isSafeInteger(run.id) && run.id > 0 && Number.isSafeInteger(run.run_attempt) && run.run_attempt > 0,
    'No successful Pages push for current main')
  return { sha, run: run.id, attempt: run.run_attempt }
}

function checked(home) {
  return select(url => JSON.parse(run(home, network(home), 'curl', [
    '-q', '--fail', '--silent', '--max-time', '20', '--proto', '=https',
    '-H', 'Cache-Control: no-cache', '-H', 'Accept: application/vnd.github+json', url,
  ], 'Public GitHub metadata', 25000)))
}

function checkout(src, home, sha) {
  const env = {
    ...network(home), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_TERMINAL_PROMPT: '0', GIT_ALLOW_PROTOCOL: 'https',
  }
  const git = (...args) => run(src, env, 'git', ['-c', 'http.followRedirects=false', ...args], 'Git ' + args[0])
  git('init', '--quiet')
  git('remote', 'add', 'origin', 'https://github.com/' + repo + '.git')
  git('config', 'remote.origin.promisor', 'true')
  git('config', 'remote.origin.partialclonefilter', 'blob:none')
  git('sparse-checkout', 'set', '--cone', 'api', 'public', 'server', 'src', 'tests')
  git('fetch', '--depth=1', '--filter=blob:none', '--no-tags', 'origin', sha)
  git('checkout', '--detach', sha)
  requireState(git('rev-parse', 'HEAD') === sha && !existsSync(join(src, '.npmrc')), 'Unexpected checkout')
}

export function packageFiles(src, output, sha) {
  mkdirSync(join(output, 'server', 'dist'), { recursive: true, mode: 0o750 })
  for (const item of ['dist', 'package.json', 'server/dist/main.js']) {
    const source = join(src, item)
    requireState(realpathSync(source) === source, 'Unexpected package path')
    cpSync(source, join(output, item), { recursive: true, filter(file) {
      const info = lstatSync(file)
      requireState(info.isDirectory() || info.isFile(), 'Unexpected package entry')
      return true
    } })
  }
  writeFileSync(join(output, 'REVISION'), sha + '\n', { flag: 'wx' })
}

function build(stage, output, sha, root) {
  const src = join(stage, 'source')
  const home = join(stage, 'home')
  mkdirSync(src)
  mkdirSync(home)
  checkout(src, home, sha)
  const cache = join(root, '.npm-cache')
  if (!existsSync(cache)) mkdirSync(cache, { mode: 0o700 })
  privateDirectory(cache)
  const env = {
    ...clean(home), npm_config_globalconfig: '/dev/null', npm_config_ignore_scripts: 'true',
    npm_config_update_notifier: 'false', npm_config_cache: cache,
  }
  const install = { ...env, ...network(home) }
  const ca = '/etc/ssl/certs/ca-certificates.crt'
  if (existsSync(ca)) install.NODE_EXTRA_CA_CERTS = ca
  run(src, install, 'npm', ['ci', '--include=dev', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline'], 'npm ci', 300000)
  run(src, env, 'npm', ['run', 'check'], 'Game checks', 300000)
  run(src, env, 'node_modules/.bin/tsc', ['-p', 'server'], 'Server types')
  run(src, env, 'node_modules/.bin/eslint', ['server/*.ts'], 'Server lint')
  run(src, env, 'npm', ['run', 'build', '--', '--ssr', 'server/main.ts', '--outDir', 'server/dist'], 'Server build')
  packageFiles(src, output, sha)
}

export async function smoke(output) {
  const probe = createServer()
  probe.listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const { port } = probe.address()
  await new Promise(resolve => probe.close(resolve))
  const server = spawn(process.execPath, ['server/dist/main.js'], {
    cwd: output, env: { ...clean('/nonexistent'), PORT: String(port) }, stdio: ['ignore', 'pipe', 'ignore'],
  })
  const closed = once(server, 'close')
  const timeout = setTimeout(() => server.kill('SIGKILL'), 10000)
  try {
    // Wait for this child to bind the port. A competing listener must never pass.
    const ready = await Promise.race([once(server.stdout, 'data'), closed.then(() => [])])
    requireState(ready[0]?.toString().trim() === 'Game server listening on loopback port ' + port, 'Boot failed')
    const local = async route => {
      // A fresh direct connection avoids global proxy agents and redirects.
      const request = get({ host: '127.0.0.1', port, path: route, agent: false, signal: AbortSignal.timeout(3000) })
      const [response] = await once(request, 'response')
      request.on('error', error => response.destroy(error))
      let body = ''
      for await (const part of response.setEncoding('utf8')) body += part
      requireState(response.statusCode === 200, 'Smoke HTTP failure')
      return body
    }
    requireState(JSON.parse(await local('/api/status')).radio === 'local', 'Expected local radio')
    requireState(await local('/') === readFileSync(join(output, 'dist/index.html'), 'utf8'), 'Homepage mismatch')
  } finally {
    server.kill('SIGTERM')
    await closed
    clearTimeout(timeout)
  }
}

function privateDirectory(root) {
  const stat = lstatSync(root)
  requireState(isAbsolute(root) && realpathSync(root) === root && stat.isDirectory() &&
    stat.uid === process.getuid() && !(stat.mode & 0o027), 'Expected a private operator-owned directory')
}

function current(root) {
  const link = join(root, 'current')
  if (!lstatSync(link, { throwIfNoEntry: false })) return
  const target = readlinkSync(link)
  const sha = target.slice('releases/'.length)
  requireState(shaPattern.test(sha) && target === 'releases/' + sha, 'Unmanaged current link')
  privateDirectory(join(root, target))
  requireState(readFileSync(join(root, target, 'REVISION'), 'utf8') === sha + '\n', 'Revision mismatch')
  return sha
}

function activate(root, stage, hook, sha, previous) {
  const invoke = (operation, revision) => run(root, clean('/nonexistent'), hook, [operation, revision], 'Hook ' + operation, 60000)
  const switchTo = revision => {
    const link = join(stage, 'next')
    symlinkSync('releases/' + revision, link)
    renameSync(link, join(root, 'current'))
  }
  switchTo(sha)
  try { invoke('activate', sha) }
  catch {
    if (previous) {
      switchTo(previous)
      invoke('rollback', previous)
    } else {
      unlinkSync(join(root, 'current'))
      invoke('stop', sha)
    }
    throw new Error('Activation failed, prior state restored')
  }
}

// Injection points are for local tests only. The CLI accepts no source or SHA overrides.
export async function release(root, hook, gate = checked, prepare = build) {
  privateDirectory(root)
  const staged = hook === '--stage'
  const head = hook === '--head'
  if (hook && !staged && !head) {
    const info = lstatSync(hook)
    requireState(isAbsolute(hook) && realpathSync(hook) === hook && !hook.startsWith(root + '/') &&
      info.isFile() && [0, process.getuid()].includes(info.uid) && !(info.mode & 0o022),
      'Invalid operator hook')
    accessSync(hook, constants.X_OK)
  }
  const stage = join(root, '.updating')
  mkdirSync(stage, { mode: 0o700 }) // Also the exclusive lock. Never reclaim another invocation's lock.
  try {
    const candidate = gate(stage)
    const { sha } = candidate
    if (head) return 'eligible ' + sha
    const releases = join(root, 'releases')
    if (!existsSync(releases)) mkdirSync(releases, { mode: 0o750 })
    privateDirectory(releases)
    const previous = current(root)
    if (previous === sha) return 'already current ' + sha
    const destination = join(releases, sha)
    requireState(!lstatSync(destination, { throwIfNoEntry: false }), 'Already staged, inspect retained release')
    const output = join(stage, 'package')
    prepare(stage, output, sha, root)
    await smoke(output)
    const latest = gate(stage)
    requireState(latest.sha === sha && latest.run === candidate.run && latest.attempt === candidate.attempt,
      'Main or workflow run changed, discarding candidate')
    if (!hook) return 'verified ' + sha
    requireState(current(root) === previous, 'Current release changed')
    renameSync(output, destination)
    if (staged) return 'staged ' + sha
    activate(root, stage, hook, sha, previous)
    return 'activated ' + sha
  } finally { rmSync(stage, { recursive: true, force: true }) }
}

if (process.argv[1] && existsSync(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  process.umask(0o027)
  const [, , root, hook] = process.argv
  try {
    requireState(process.getuid() !== 0, 'Run as the unprivileged release user')
    requireState(root && [3, 4].includes(process.argv.length) && hook !== '', 'Usage: node release.mjs ROOT [--head|--stage|HOOK]')
    console.log(await release(root, hook))
  } catch (error) {
    console.error(error.constructor === Error && !error.code ? error.message : 'Release failed, inspect local state')
    process.exitCode = 1
  }
}
