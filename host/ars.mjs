/**
 * ARS 功能区块：清单与运行说明。
 *
 * 运行说明（`_shared/dsh-runtime.md`）由 `scripts/gen-ars-notes.mjs` 生成并随包提交；
 * 运行期不再往包目录写文件。
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { ARS_DIR, ARS_MANIFEST_FILE } from './config.mjs'

export { ARS_MANIFEST_FILE }

/** ARS 的五个技能目录名（与上游一致，kebab-case）。 */
export const ARS_SKILL_NAMES = [
  'deep-research',
  'academic-paper',
  'academic-paper-reviewer',
  'academic-pipeline',
  'sr-screener',
]

let manifestCache

/** 读 catalog/ars.json：技能目录、命令清单、上游 pin、用法文档位置。 */
export function loadArsManifest() {
  if (manifestCache !== undefined) return manifestCache
  try {
    manifestCache = JSON.parse(readFileSync(ARS_MANIFEST_FILE, 'utf8'))
  } catch {
    manifestCache = undefined
  }
  return manifestCache
}

/** 写进每个 ARS 技能的运行说明；内容与机器无关，构建时生成。 */
export function arsRuntimeNote() {
  return [
    '# DSH 下的 ARS 运行说明（由 dsh-zrwang-plugin 生成，不要手改）',
    '',
    '- Python：直接用 `python` / `python3`。插件会把它们指向本机自动探测到的解释器，不自带 Python，也不安装依赖。',
    '- 依赖缺失时按报错提示在系统 Python 环境里自行补齐，不要另建 venv，也不要改本技能目录里的文件。',
    '- bash：直接用 `bash` 代码块；插件已把 `bash` 指向系统的 Git Bash（Windows）或 `/bin/bash`（macOS/Linux）。',
    '- 写作用域：上游的 `PreToolUse` 护栏在 DSH 里由插件的 `tools/pre-execute` 实现。单阶段（Bucket A）角色作为子代理运行时，只能写 `phaseN_*/**`，且不能用 bash / pwsh / terminal_send；主会话和 inline 角色不受这条硬护栏限制，仍按正文的 Phase Boundary 执行。',
    '- 多角色流程（评审团、十阶段流水线、角色扮演）必须用 DSH 的 Agent Team 工具（`spawn_teammate`、`team_task_*`、`wait_agent`、`send_message`）；当前会话没有这些工具时，先提示用户开启 Agent Team，不要退化成单会话顺序扮演。',
    '- 派发单阶段子代理时，在任务 prompt 的第一行写 `ARS-ROLE: <角色文件 frontmatter 的 name>`；插件据此启用写作用域护栏。没有这个标记时，护栏会尝试从 prompt 开头的 frontmatter `name:` 或 `You are the ...` 角色声明识别，识别不到就只按正文规则执行。',
    '- 路径约定：`references/`、`agents/`、`templates/` 相对本技能目录；`_shared/` 是上游仓库根的 `shared/`；`scripts/` 是上游 `scripts/` 里正文与合同登记表引用到的运行脚本（测试与 fixture 不分发）。',
    '- 跨技能引用写成 `../<技能名>/...`：ARS 区块打开后五个技能一起注入，可以直接互相读到。',
    '- `shared/` 与 `scripts/` 里的上游脚本可能假设仓库根布局，缺文件时按提示降级，不要因此中断流程。',
    '',
  ].join('\n')
}

/** 构建时把说明写进五个 ARS 技能；返回写入数量。 */
export function writeArsRuntimeNotes(root = ARS_DIR) {
  const note = arsRuntimeNote()
  let written = 0
  for (const name of ARS_SKILL_NAMES) {
    const dir = join(root, 'skills', name)
    if (!existsSync(dir)) continue
    const shared = join(dir, '_shared')
    mkdirSync(shared, { recursive: true })
    writeFileSync(join(shared, 'dsh-runtime.md'), note, 'utf8')
    written += 1
  }
  return written
}
