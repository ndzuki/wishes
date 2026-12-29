/**
 * wishes 交付自检钩子：DSH 的 Stop 等价物。
 *
 * 在 `agent/turn-stopping` 时运行 `wish-check`。工作区缺交付物时，
 * 用一条 steering 消息让模型继续一次；同一回合最多提醒一次。
 */
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

export const name = 'wishes-delivery-guard'

const DEFAULT_WISH_CHECK = join(homedir(), '.local', 'bin', 'wish-check')

function findWorkspace(cwd) {
  let dir = resolve(cwd)
  for (let depth = 0; depth < 4; depth += 1) {
    if (existsSync(join(dir, '.wish-work'))) return dir
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return null
}

function runCheck(command, workspace, timeoutMs) {
  return new Promise((resolvePromise) => {
    execFile(
      command,
      [workspace],
      { encoding: 'utf8', timeout: timeoutMs, maxBuffer: 1024 * 1024 },
      (error, stdout, stderr) => {
        if (!error) {
          resolvePromise({ code: 0, output: '' })
          return
        }
        const numeric = typeof error.code === 'number' ? error.code : -1
        resolvePromise({
          code: numeric,
          output: `${stderr || ''}${stdout || ''}`.trim(),
          error: numeric === -1 ? error : null,
        })
      },
    )
  })
}

export function apply(ctx, config = {}) {
  const enabled = config.enabled !== false
  const checkCommand = config.wishCheck || process.env.WISH_CHECK || DEFAULT_WISH_CHECK
  const timeoutMs = Number.isInteger(config.timeoutMs) && config.timeoutMs > 0 ? config.timeoutMs : 5000
  const nudgedTurns = new WeakMap()

  ctx.on('agent/turn-stopping', async ({ agent, turn, signal }) => {
    if (!enabled || signal?.aborted) return
    if (!agent || typeof agent.steer !== 'function') return
    const cwd = agent.session?.header?.cwd || agent.session?.meta?.cwd || agent.session?.cwd
    if (!cwd) return
    const workspace = findWorkspace(cwd)
    if (!workspace || existsSync(join(workspace, '.archived'))) return
    if (nudgedTurns.get(agent) === turn) return

    const result = await runCheck(checkCommand, workspace, timeoutMs)
    if (result.code === 0) return
    if (result.code !== 1) {
      const reason = result.error ? result.error.message || String(result.error) : `exit ${result.code}`
      ctx.logger?.warn?.(`[wishes-delivery-guard] 无法运行 wish-check：${reason}`)
      return
    }
    if (signal?.aborted || nudgedTurns.get(agent) === turn) return

    const details = result.output || 'wish-check 未给出具体原因'
    nudgedTurns.set(agent, turn)
    try {
      agent.steer({
        role: 'user',
        id: `wish-check-${randomUUID()}`,
        content: [
          {
            type: 'text',
            text: `交付不完整，wish-check 报告：\n${details}\n\n请按 README.WORKSPACE.md 的交付清单补齐；确实做不到的项向用户说明原因，不要伪造。补齐后运行 wish-check，再结束。`,
          },
        ],
        source: { kind: 'plugin:wishes-delivery-guard' },
      })
    } catch (error) {
      nudgedTurns.delete(agent)
      ctx.logger?.warn?.(`[wishes-delivery-guard] 注入续跑消息失败：${error?.message ?? error}`)
    }
  })
}
