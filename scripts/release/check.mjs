// Explicitly run with node --test scripts/release/check.mjs. No remote requests.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { clean, packageFiles, release, select } from './release.mjs'

const first = 'a'.repeat(40)
const second = 'b'.repeat(40)
const repo = { full_name: 'mod-hamza/im-outside', id: 1506757352 }
const push = {
  path: '.github/workflows/pages.yml', head_branch: 'main', head_sha: first, event: 'push',
  repository: repo, head_repository: repo, status: 'completed', conclusion: 'success', id: 42, run_attempt: 1,
}
const gate = (sha = first) => () => ({ sha, run: 42, attempt: 1 })

function github(latest, sha = first) {
  return select(url => {
    assert.ok(url.startsWith('https://api.github.com/repos/mod-hamza/im-outside/'))
    if (url.endsWith('/git/ref/heads/main')) return { ref: 'refs/heads/main', object: { type: 'commit', sha } }
    assert.ok(url.endsWith('/actions/workflows/pages.yml/runs?branch=main&event=push&per_page=1'))
    return { workflow_runs: [latest, push] }
  })
}

test('only the current successful push qualifies, including a completed rerun', () => {
  assert.deepEqual(github(push), gate()())
  assert.equal(github({ ...push, run_attempt: 2 }).attempt, 2)
  for (const changed of [
    { event: 'pull_request' }, { event: 'workflow_dispatch' }, { repository: { ...repo, id: 2 } },
    { head_repository: { ...repo, full_name: 'owner/fork' } }, { head_branch: 'fix' },
    { path: '.github/workflows/other.yml' }, { head_sha: second }, { status: 'in_progress' },
    { conclusion: 'failure' }, { conclusion: 'cancelled' }, { run_attempt: 0 }, { id: null },
  ]) assert.throws(() => github({ ...push, ...changed }))
  assert.throws(() => github(null))
  assert.throws(() => github(push, second))
  assert.throws(() => github({ ...push, head_sha: 'main' }, 'main'))
})

function fixture(t) {
  const base = mkdtempSync(join(tmpdir(), 'outside-release-'))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const root = join(base, 'game')
  mkdirSync(root, { mode: 0o700 })
  const hook = join(base, 'hook')
  writeFileSync(hook, `#!/bin/sh
set -e
test -z "$OUTSIDE_RELEASE_TEST"
printf '%s %s %s\\n' "$1" "$2" "$(readlink current || echo absent)" >> events
test ! -f "fail-$1"
`, { mode: 0o700 })
  const events = () => readFileSync(join(root, 'events'), 'utf8').trim().split('\n')
  return { root, hook, events, current: join(root, 'current') }
}

// Real loopback process, deliberately tiny source and build fixture.
function prepare(stage, output, sha, _root, radio = 'local') {
  const source = join(stage, 'source')
  mkdirSync(join(source, 'server/dist'), { recursive: true })
  mkdirSync(join(source, 'dist'))
  writeFileSync(join(source, 'dist/index.html'), '<main>' + sha + '</main>')
  writeFileSync(join(source, 'package.json'), '{"type":"module"}')
  writeFileSync(join(source, '.env'), 'not packaged')
  writeFileSync(join(source, 'server/dist/unrelated.txt'), 'not packaged')
  writeFileSync(join(source, 'server/dist/main.js'), `
    import { createServer } from 'node:http'
    import { readFileSync } from 'node:fs'
    if (process.env.OUTSIDE_RELEASE_TEST) throw Error('inherited environment')
    createServer((req, res) => res.end(req.url === '/api/status'
      ? JSON.stringify({radio:'${radio}'}) : readFileSync('dist/index.html')))
      .listen(+process.env.PORT, '127.0.0.1', () =>
        console.log('Game server listening on loopback port', process.env.PORT))
  `)
  packageFiles(source, output, sha)
}

test('dry run never switches or invokes a hook and an existing lock survives', async t => {
  const { root, current } = fixture(t)
  assert.equal(await release(root, null, gate(), prepare), 'verified ' + first)
  assert.deepEqual(readdirSync(join(root, 'releases')), [])
  assert.equal(existsSync(current), false)
  mkdirSync(join(root, '.updating'))
  await assert.rejects(release(root, null, gate(), prepare), { code: 'EEXIST' })
  assert.ok(existsSync(join(root, '.updating')))
})

test('a container can stage and recheck without service privileges or changing the live link', async t => {
  const { root, current } = fixture(t)
  assert.equal(await release(root, '--head', gate(), assert.fail), 'eligible ' + first)
  assert.deepEqual(readdirSync(root), [])
  assert.equal(await release(root, '--stage', gate(), prepare), 'staged ' + first)
  assert.equal(readFileSync(join(root, 'releases', first, 'REVISION'), 'utf8'), first + '\n')
  assert.equal(existsSync(current), false)
  assert.equal(existsSync(join(root, 'events')), false)
  assert.equal(await release(root, '--head', gate(second), assert.fail), 'eligible ' + second)
  await assert.rejects(release(root, '--stage', gate(), assert.fail), /Already staged/)
})

test('reject a stale head, a changed attempt, or a nonlocal smoke result before switching', async t => {
  const { root, hook, current } = fixture(t)
  for (const changed of [{ sha: second }, { attempt: 2 }, { run: 43 }]) {
    let n = 0
    await assert.rejects(release(root, hook, () => ({ ...gate()(), ...(n++ && changed) }), prepare), /changed/)
  }
  await assert.rejects(release(root, hook, gate(), (...args) => prepare(...args, 'configured')), /local radio/)
  assert.equal(existsSync(current), false)
  assert.equal(existsSync(join(root, 'events')), false)
  assert.deepEqual(readdirSync(join(root, 'releases')), [])
})

test('matched package, deduplication, atomic switch and failed health check restore the previous release', async t => {
  const { root, hook, events, current } = fixture(t)
  process.env.OUTSIDE_RELEASE_TEST = 'do not pass to children'
  t.after(() => { delete process.env.OUTSIDE_RELEASE_TEST })
  assert.deepEqual(Object.keys(clean(root)).sort(), ['CI', 'HOME', 'LANG', 'PATH'])
  assert.equal(await release(root, hook, gate(), prepare), 'activated ' + first)
  assert.equal(readlinkSync(current), 'releases/' + first)
  assert.deepEqual(readdirSync(current).sort(), ['REVISION', 'dist', 'package.json', 'server'])
  assert.deepEqual(readdirSync(join(current, 'server/dist')), ['main.js'])
  assert.equal(readFileSync(join(current, 'REVISION'), 'utf8'), first + '\n')
  assert.equal(await release(root, hook, gate(), assert.fail), 'already current ' + first)
  writeFileSync(join(root, 'fail-activate'), '')
  await assert.rejects(release(root, hook, gate(second), prepare), /restored/)
  assert.equal(readlinkSync(current), 'releases/' + first)
  assert.deepEqual(events(), [
    'activate ' + first + ' releases/' + first,
    'activate ' + second + ' releases/' + second,
    'rollback ' + first + ' releases/' + first,
  ])
  await assert.rejects(release(root, hook, gate(second), assert.fail), /Already staged/)
})

test('a failed first start stops the service and a rollback failure is reported', async t => {
  const { root, hook, current, events } = fixture(t)
  writeFileSync(join(root, 'fail-activate'), '')
  await assert.rejects(release(root, hook, gate(), prepare), /restored/)
  assert.equal(existsSync(current), false)
  assert.equal(events().at(-1), 'stop ' + first + ' absent')
  writeFileSync(join(root, 'fail-stop'), '')
  await assert.rejects(release(root, hook, gate(second), prepare), /Hook stop failed/)
})

test('reject links to unrelated paths and do not touch an unmanaged current', async t => {
  const { root, hook, current } = fixture(t)
  mkdirSync(join(root, 'dist'))
  symlinkSync(hook, join(root, 'dist/unexpected'))
  assert.throws(() => packageFiles(root, join(root, 'pack'), first), /Unexpected package entry/)
  symlinkSync('/tmp', current)
  await assert.rejects(release(root, hook, gate(), assert.fail), /Unmanaged/)
  assert.equal(readlinkSync(current), '/tmp')
})
