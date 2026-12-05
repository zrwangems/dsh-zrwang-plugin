/**
 * dsh-zrwang-plugin 宿主半侧。
 *
 * 只装配三块：
 *   1. ARS 组件：5 个技能按会话注入 + 16 个 /ars-* 命令 + 写作用域护栏；
 *   2. MATLAB MCP 服务；
 *   3. Windows MCP 服务。
 *
 * 两个 MCP 服务器的落点写死在 host/mcp-targets.mjs，插件不再接受任何配置参数
 * （profile 补丁里若还留着 `config:` 只会记一条事件后被忽略）。
 * 运行期文件全部在 `$DSH_HOME/storages/zrwang-plugin-state/`，插件包内不产生 cache/。
 */
import { MATLAB_EXE, WINDOWS_EXE } from './mcp-targets.mjs'
import { VERSION } from './config.mjs'
import { storageRoot } from './paths.mjs'
import { applyShims, restoreShims } from './env.mjs'
import { registerRoutes } from './routes.mjs'
import { appendEvent, ensureStateDirSync } from './state.mjs'
import { attachArsCommands, detachArsCommands, syncArsCommands } from './ars-commands.mjs'
import { createSkillGuard } from './skill-guard.mjs'
import { installArsWriteScopeGuard } from './ars-write-scope.mjs'
import { registerSkillProvider } from './skill-provider.mjs'
import { componentWant, installComponentGuard } from './session-components.mjs'
import { createToolRestrictions } from './tool-restrictions.mjs'
import { ensureSessionSelection, listSessionSelections, pruneSessionSelections, sessionGatesOf } from './session-selection.mjs'
import { createMcpController, wantOf } from './mcp.mjs'
import { cleanupLegacyLinks } from './legacy-links.mjs'
import { resolveProjectRoot } from './project.mjs'

export const name = 'dsh-zrwang-plugin'

/** ctx.effect 在测试桩里可能不存在；统一薄封装。 */
function effect(ctx, factory, label) {
  if (typeof ctx.effect === 'function') return ctx.effect(factory, label)
  const dispose = factory()
  return typeof dispose === 'function' ? dispose : () => {}
}

export function apply(ctx, config) {
  ensureStateDirSync()
  applyShims()
  effect(ctx, () => () => restoreShims(), 'dsh-zrwang-plugin: runtime env')

  const staleConfig = config !== null && typeof config === 'object' ? Object.keys(config) : []
  void appendEvent('host-applied', {
    version: VERSION,
    storageDir: storageRoot(),
    paths: { matlab: MATLAB_EXE, windows: WINDOWS_EXE },
  })
  if (staleConfig.length > 0) void appendEvent('stale-config-ignored', { keys: staleConfig })

  // 自愈守护：订阅 mcp-manager/status，重连预算用完后自动重建实例（固定开启）。
  const mcpController = createMcpController(ctx, {
    onEvent: (kind, detail) => { void appendEvent(kind, detail) },
  })
  effect(ctx, () => () => mcpController.disposeAll(), 'dsh-zrwang-plugin: mcp registrations')
  const toolRestrictions = createToolRestrictions(ctx)
  effect(ctx, () => () => toolRestrictions.disposeAll(), 'dsh-zrwang-plugin: mcp tool restrictions')

  // DSH 启动即按上次保存的会话门禁把 MCP 服务器与 ARS 命令拉起来，不需要先打开对话；
  // 服务器随本进程保持，侧栏开关只控制“本会话工具表里有没有这些工具”。
  void (async () => {
    try {
      const removed = await pruneSessionSelections(300)
      if (removed.length > 0) await appendEvent('session-snapshots-pruned', { count: removed.length })
      const want = { mathworks: false, windows: false }
      let ars = false
      for (const item of await listSessionSelections()) {
        const gates = await sessionGatesOf(item.sessionId)
        const sessionWant = wantOf({ gates })
        if (sessionWant.mathworks === true) want.mathworks = true
        if (sessionWant.windows === true) want.windows = true
        if (gates.ars === true) ars = true
      }
      if (want.mathworks || want.windows) {
        await mcpController.reconcile(want, {})
        await appendEvent('mcp-boot', { mathworks: want.mathworks, windows: want.windows })
      }
      if (ars) syncArsCommands(true)
    } catch (error) {
      await appendEvent('mcp-boot-failed', { error: String(error?.message ?? error) })
    }
  })()

  // 原生技能注入：每个会话在自己的 agent ctx 里注册 ARS 提供方，门禁互不影响。
  ctx.on?.('agent/created', async ({ agent }) => {
    const sessionId = agent.session?.id
    if (typeof sessionId === 'string' && sessionId.length > 0) {
      await ensureSessionSelection(sessionId)
      const gates = await sessionGatesOf(sessionId)
      if (gates.ars === true) syncArsCommands(true)
      // 项目里可能还留着旧版注入技能用的目录联接，第一次看到该会话时清一次。
      const cwd = agent.session?.header?.cwd ?? agent.session?.cwd
      if (typeof cwd === 'string' && cwd.length > 0) {
        try {
          cleanupLegacyLinks(resolveProjectRoot(cwd))
        } catch {
          // 工作目录不可用时跳过清理，不影响装配
        }
      }
    }
    registerSkillProvider(agent.ctx, sessionId)
    installComponentGuard(agent.ctx, sessionId)
    installArsWriteScopeGuard(agent.ctx, { sessionId, session: agent.session })
    toolRestrictions.attach(agent)
    // 重启 DSH 后，MCP 服务器要靠会话的注册/对账才会重新拉起；打开一个已经开过
    // 组件的会话时也走一次，避免“侧栏不打开就一直没工具”。
    if (typeof sessionId === 'string' && sessionId.length > 0) {
      void componentWant(sessionId)
        .then(want => mcpController.reconcile(want, { sessionId }))
        .catch(() => {})
    }
  })

  ctx.on?.('agent/disposed', ({ agent }) => {
    toolRestrictions.detach(agent?.session?.id)
  })

  // ARS 文件护栏：禁止模型用写入工具改插件里的 ars/。
  ctx.inject?.(['tools'], scope => {
    const guard = createSkillGuard(scope)
    effect(scope, () => scope.tools.guard(guard), 'dsh-zrwang-plugin: ars guard')
    void appendEvent('ars-guard-applied', { roots: ['ars'] })
  })

  // ARS 的 /ars-* 命令：按会话门禁动态注册/注销。
  ctx.inject?.(['commands'], scope => {
    attachArsCommands(scope)
    effect(scope, () => () => detachArsCommands(), 'dsh-zrwang-plugin: ars commands')
  })

  // Web/Desktop：侧栏的 HTTP 接口。
  ctx.inject?.(['webServer'], scope => {
    effect(scope, () => registerRoutes(scope, ctx, mcpController), 'dsh-zrwang-plugin: http routes')
    ctx.logger?.info?.(`dsh-zrwang-plugin ${VERSION}: HTTP 接口已挂到 /dsh-zrwang-plugin`)
  })
}
