/**
 * DSH 原生技能提供方：只提供 ARS 的 5 个技能。
 *
 * 技能树已移除；每个会话在 `gates.ars === true` 时由本提供方列出 ARS 技能，
 * `get()` 按需读取插件包内的 SKILL.md。插件包只读，不往项目目录写文件。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PKG_DIR } from './config.mjs'
import { loadArsManifest } from './ars.mjs'
import { sessionGatesOf } from './session-selection.mjs'

export const PROVIDER_NAME = 'zrwang-plugin'
export const PROVIDER_RANK = 300

const invalidators = new Set()

/** 门禁变化后让 DSH 重新发现技能目录。 */
export function invalidateSkillProvider() {
  for (const invalidate of invalidators) invalidate()
}

function candidateOf(skill) {
  const dir = join(PKG_DIR, ...String(skill.dir).split('/').filter(Boolean))
  const file = join(dir, 'SKILL.md')
  return {
    name: skill.name,
    description: skill.description || skill.name,
    invocation: { modelInvocable: true, userInvocable: true },
    source: 'custom',
    provider: PROVIDER_NAME,
    rank: PROVIDER_RANK,
    path: existsSync(file) ? file : undefined,
    resourceBase: { kind: 'directory', path: dir },
    locator: { dir, file },
  }
}

/** ARS 区块是否在本会话开启。 */
export async function arsEnabledFor(sessionId) {
  const gates = await sessionGatesOf(sessionId)
  return gates.ars === true
}

/**
 * @param {object} ctx
 * @param {string} sessionId
 */
export function registerSkillProvider(ctx, sessionId) {
  const skills = ctx.get?.('skills')
  if (skills === undefined || typeof skills.registerProvider !== 'function') return () => {}
  let invalidate
  const dispose = skills.registerProvider(control => {
    invalidate = () => control.invalidate()
    invalidators.add(invalidate)
    return {
      name: PROVIDER_NAME,
      async list() {
        if ((await arsEnabledFor(sessionId)) !== true) return []
        const manifest = loadArsManifest()
        return (manifest?.skills ?? []).map(candidateOf)
      },
      async get(candidate) {
        const file = candidate?.locator?.file
        if (typeof file !== 'string' || !existsSync(file)) return undefined
        return {
          ...candidate,
          content: readFileSync(file, 'utf8'),
        }
      },
    }
  })
  return () => {
    if (invalidate !== undefined) invalidators.delete(invalidate)
    dispose?.()
  }
}
