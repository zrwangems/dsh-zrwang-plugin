/**
 * ARS 文件护栏：禁止模型用写入工具修改插件内置的 ARS 技能。
 *
 * 背景：`ars/` 是上游 academic-research-skills 的同步产物（附 DSH 适配），
 * 模型在跑任务时顺手改了它，下次同步会被覆盖，或者把规则改坏而没人发现。
 * 所以统一在这层硬拦。
 *
 * 覆盖范围：
 *   - `ars/` 目录（含通过符号链接/realpath 指回插件目录的路径）；
 *   - 拦 DSH 的写入工具：write / edit / apply_patch / str_replace_editor；
 *     read/glob/grep 等只读工具不受影响；
 *   - 不改轮询 shell（bash/pwsh）——命令串无法在每次执行前可靠判断读写，
 *     误拦只读命令的代价更大，这一点写进文档说明。
 */
import { isAbsolute, resolve } from 'node:path'
import { ARS_DIR } from './config.mjs'
import { canonicalPath, isInsidePath } from './path-utils.mjs'
import { writeTargets } from './write-targets.mjs'

/** 受保护的根目录：插件内的 ARS 技能实体。 */
export const PROTECTED_ROOTS = [ARS_DIR]

/**
 * 判断一次写入是否命中护栏。纯函数，方便单测。
 * @returns {string|undefined} 拒绝理由；undefined 表示放行。
 */
export function guardReason(rawPath, cwd) {
  if (typeof rawPath !== 'string' || rawPath.trim().length === 0) return undefined
  const target = isAbsolute(rawPath) ? rawPath : resolve(cwd ?? process.cwd(), rawPath)
  const real = canonicalPath(target)
  for (const root of PROTECTED_ROOTS) {
    if (isInsidePath(canonicalPath(root), real)) {
      return `拒绝写入：${rawPath} 属于插件内置的 ARS 技能（由上游同步生成），手改会在下次同步时被覆盖。要调整 ARS 内容，请更新上游副本并重建 catalog/ars.json；要临时开发调试，请让用户先移除这条护栏。`
    }
  }
  return undefined
}

/** 取会话工作目录：护栏是同步的，只能尽力而为，取不到就用进程 cwd。 */
function sessionCwd(execution) {
  const agent = execution?.agent
  return agent?.session?.header?.cwd ?? agent?.session?.cwd ?? agent?.cwd ?? process.cwd()
}

/** 注册到 ctx.tools.guard 的处理器。 */
export function createSkillGuard(ctx) {
  return execution => {
    const name = execution?.name
    const { paths } = writeTargets(name, execution?.arguments ?? {})
    for (const path of paths) {
      const reason = guardReason(path, sessionCwd(execution))
      if (reason !== undefined) return reason
    }
    void ctx
    return undefined
  }
}
