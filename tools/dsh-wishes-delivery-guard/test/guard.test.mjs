import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.js'

function makeFakeCheck(root, exitCode, output) {
  const file = join(root, `check-${exitCode}.sh`)
  writeFileSync(file, `#!/bin/sh\necho '${output}' >&2\nexit ${exitCode}\n`)
  chmodSync(file, 0o755)
  return file
}

function makeHarness() {
  const handlers = new Map()
  const ctx = {
    on(name, fn) {
      handlers.set(name, fn)
      return () => handlers.delete(name)
    },
    logger: { warn() {} },
  }
  return { ctx, handlers }
}

function makeAgent(workspace) {
  const steered = []
  const agent = {
    session: { header: { cwd: workspace } },
    steer(message) {
      steered.push(message)
    },
  }
  return { agent, steered }
}

test('交付不完整时每个回合只提醒一次', async () => {
  const root = mkdtempSync(join(tmpdir(), 'wish-guard-'))
  try {
    const workspace = join(root, 'anyrouter__model__20260101-000000')
    mkdirSync(workspace)
    writeFileSync(join(workspace, '.wish-work'), 'channel=anyrouter\nmodel=model\n')
    const check = makeFakeCheck(root, 1, '交付不完整：缺 wish.json')
    const { ctx, handlers } = makeHarness()
    apply(ctx, { wishCheck: check, timeoutMs: 1000 })
    const stop = handlers.get('agent/turn-stopping')
    assert.equal(typeof stop, 'function')

    const { agent, steered } = makeAgent(workspace)
    const signal = new AbortController().signal
    await stop({ agent, turn: 1, signal })
    await stop({ agent, turn: 1, signal })
    assert.equal(steered.length, 1)
    assert.equal(steered[0].role, 'user')
    assert.match(steered[0].content[0].text, /缺 wish\.json/)
    assert.equal(steered[0].source.kind, 'plugin:wishes-delivery-guard')

    await stop({ agent, turn: 2, signal })
    assert.equal(steered.length, 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('交付完整或已归档时不提醒', async () => {
  const root = mkdtempSync(join(tmpdir(), 'wish-guard-'))
  try {
    const workspace = join(root, 'anyrouter__model__20260101-000000')
    mkdirSync(workspace)
    writeFileSync(join(workspace, '.wish-work'), 'channel=anyrouter\nmodel=model\n')
    const pass = makeFakeCheck(root, 0, '')
    const { ctx, handlers } = makeHarness()
    apply(ctx, { wishCheck: pass, timeoutMs: 1000 })
    const stop = handlers.get('agent/turn-stopping')
    const { agent, steered } = makeAgent(workspace)
    const signal = new AbortController().signal

    await stop({ agent, turn: 1, signal })
    assert.equal(steered.length, 0)

    writeFileSync(join(workspace, '.archived'), 'archived_at=now\n')
    const fail = makeFakeCheck(root, 1, '交付不完整')
    apply(ctx, { wishCheck: fail, timeoutMs: 1000 })
    await handlers.get('agent/turn-stopping')({ agent, turn: 2, signal })
    assert.equal(steered.length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
