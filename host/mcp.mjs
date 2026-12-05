/**
 * MathWorks / Windows MCP 组件：把侧栏开关对账成 mcp-manager 的服务器注册。
 *
 * - MathWorks 组件：手动勾选后注册 `matlab`（命令与 tools.json 路径写死在 mcp-targets.mjs）。
 * - Windows MCP 组件：手动勾选后注册 `windows`（exe 路径写死在 mcp-targets.mjs）。
 * - 没有 mcpManager 的 profile（headless/sdk）自动降级为“不可用”，不抛错。
 *
 * 注册条目字段按 DSH 官方 @deepseek-ai/dsh-mcp-manager 的条目 schema：
 * transport / command / args / env / cwd / toolCallTimeoutMs / startupTimeoutMs /
 * closeTimeoutMs / reconnect / failOnStartupError。
 *
 * 稳定性分两层，都用 DSH 官方面：
 *   - mcp-client 自己的重连退避（注册条目的 reconnect 预算）；
 *   - 本控制器的自愈守护：订阅 `mcp-manager/status`，预算耗尽（failed: gave-up）
 *     且仍有用组件时，按退避序列调用 `mcpManager.restart()` 重建实例，连上即停。
 */
import { existsSync } from 'node:fs'
import { isWindows } from './platform.mjs'
import { MATLAB_EXE, MATLAB_EXTENSIONS, MATLAB_ROOT, WINDOWS_EXE } from './mcp-targets.mjs'

/**
 * 两个组件注册的服务器名。
 *
 * 与 DSH profile 里现有的静态 MCP 行（`serverName: matlab` / `windows`）一致，
 * 工具前缀也就是 `mcp__matlab__*` / `mcp__windows__*`。
 */
export const SERVER_NAMES = { mathworks: 'matlab', windows: 'windows' }

/**
 * 侧栏组件 id → 服务器名。
 * Windows 组件的门禁 id 是 `windows-mcp`，服务器名是 `windows`，两者不同；
 * 重启/探测接口要两种写法都认。
 */
export function serverNameOf(component) {
  if (component === 'mathworks') return SERVER_NAMES.mathworks
  if (component === 'windows-mcp' || component === 'windows') return SERVER_NAMES.windows
  return undefined
}

/** MATLAB 工具包固定布局（写死在 mcp-targets.mjs，设置页已删除）。 */
export function matlabPaths() {
  return { root: MATLAB_ROOT, exe: MATLAB_EXE, extensions: [...MATLAB_EXTENSIONS] }
}

/** mcp-client 的关闭预算；官方默认 5000。 */
const CLOSE_TIMEOUT_MS = 5000

/** 自愈守护的退避序列（毫秒）：重连预算用完后按这个节奏重建实例，连上即停。 */
export const RECOVER_DELAYS_MS = [15_000, 30_000, 60_000, 120_000, 300_000]

/** 只有这两种终止原因能靠重建实例恢复；cleanup/load 重建也没用。 */
const RECOVERABLE_REASONS = new Set(['gave-up', 'reconnect-disabled'])

/** mcp-client 的重连预算；30 次 × 最长 10s ≈ 4.4 分钟，够 MATLAB 重启一轮。 */
export const RECONNECT_POLICY = { enabled: true, initialDelayMs: 500, maxDelayMs: 10_000, maxAttempts: 30 }

/**
 * 组装 MATLAB MCP 的注册条目（stdio）。
 *
 * 命令与参数与 DSH profile 里现有的静态 `mcp-matlab` 行（以及 Copilot 的配置）
 * 逐字一致：auto 会话 + desktop 显示 + 两个工具扩展文件 + 关闭 telemetry。
 * 两个扩展文件是 v1 包里的 matlab-core 与 simulink 工具清单；缺哪个就少带哪个。
 */
export function resolveMatlabEntry() {
  const paths = matlabPaths()
  const args = ['--matlab-display-mode=desktop', '--matlab-session-mode=auto']
  for (const file of paths.extensions) {
    if (existsSync(file)) args.push('--extension-file', file)
  }
  args.push('--disable-telemetry')
  return {
    transport: 'stdio',
    command: paths.exe,
    args,
    // DSH 以子进程拉起 MCP server，Simulink 相关工具在 Windows 上依赖 WINDIR。
    env: isWindows ? { WINDIR: process.env.SystemRoot ?? 'C:\\Windows' } : {},
    cwd: '',
    toolCallTimeoutMs: 120000,
    startupTimeoutMs: 30000,
    closeTimeoutMs: CLOSE_TIMEOUT_MS,
    // MATLAB 关掉/共享会话失效时 mcp-client 会按这个预算自动重连；30 次比默认
    // 的 10 次更耐抖，最长间隔 10s，避免 30s 一次等太久。
    reconnect: { ...RECONNECT_POLICY },
    // MATLAB 没开时启动失败只是状态，不让它把插件装配一起拖垮。
    failOnStartupError: false,
  }
}

/** 组装 Windows MCP 的注册条目（stdio）。参数与 DSH 现有 `mcp-windows` 行一致。 */
export function resolveWindowsEntry() {
  return {
    transport: 'stdio',
    command: WINDOWS_EXE,
    args: ['serve'],
    env: { ANONYMIZED_TELEMETRY: 'false', WINDOWS_MCP_SCREENSHOT_SCALE: '0.5' },
    cwd: '',
    toolCallTimeoutMs: 120000,
    startupTimeoutMs: 30000,
    closeTimeoutMs: CLOSE_TIMEOUT_MS,
    reconnect: { ...RECONNECT_POLICY },
    failOnStartupError: false,
  }
}

/** 由门禁推导两个组件的期望状态（路径固定，不再参与判断）。 */
export function wantOf({ gates }) {
  return {
    mathworks: isWindows && gates?.mathworks === true,
    windows: isWindows && gates?.['windows-mcp'] === true,
  }
}

/** 注册前的文件检查：返回跳过原因；undefined 表示可以注册。 */
export function fileProblemOf(key) {
  const command = key === 'mathworks' ? MATLAB_EXE : WINDOWS_EXE
  if (!existsSync(command)) return `缺少可执行文件：${command}（改 host/mcp-targets.mjs 里的本机落点）`
  return undefined
}

/**
 * 单例控制器：维护本插件注册的服务器集合，串行执行对账，并负责断线自愈。
 *
 * @param {object} ctx - 插件上下文（用于 ctx.get('mcpManager') 与卸载清理）
 * @param {object} [options]
 * @param {(kind: string, detail: object) => void} [options.onEvent] - 诊断事件出口
 * @param {{setTimeout: Function, clearTimeout: Function}} [options.timers] - 测试注入
 */
export function createMcpController(ctx, options = {}) {
  /** @type {Map<string, () => void>} 已注册服务器 → 释放函数 */
  const disposers = new Map()
  /** @type {Map<string, string>} 注册失败原因 */
  const failures = new Map()
  /** @type {Map<string, object>} 最近一次 mcp-manager/status 状态 */
  const statuses = new Map()
  /**
   * 自愈记录：重建次数、退避位置、下一次尝试时间。
   * @type {Map<string, {attempts: number, count: number, timer?: object, pendingAt?: number, error?: string}>}
   */
  const recovery = new Map()
  /**
   * 每个会话各自想要的组件状态。组件注册是宿主全局的，取并集：
   * 只要还有一个会话需要，就保持注册，避免切会话把别人的工具注销。
   * @type {Map<string, {mathworks: boolean, windows: boolean, at: number}>}
   */
  const wants = new Map()
  const WANT_LIMIT = 50
  /**
   * 宿主级保持位：组件一旦随 DSH 启动/被勾选过，就保持到进程结束。
   * 侧栏开关只决定“本会话工具表里有没有”，不再注销服务器；服务器状态由插件守护。
   */
  const held = { mathworks: false, windows: false }
  let queue = Promise.resolve()
  const timers = options.timers ?? {
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: id => clearTimeout(id),
  }
  const emit = (kind, detail) => {
    try {
      options.onEvent?.(kind, detail)
    } catch {
      // 诊断事件失败不影响连接。
    }
  }

  const unionWant = () => {
    const merged = { mathworks: held.mathworks, windows: held.windows }
    for (const want of wants.values()) {
      if (want.mathworks === true) merged.mathworks = true
      if (want.windows === true) merged.windows = true
    }
    return merged
  }

  /**
   * 控制健康检查：MCP 连接还在，但 windows-mcp 内部的桌面控制后端可能已经挂了。
   * 用只读的 ControlStatus 探一下，把 ready / user / unavailable 显示到侧栏。
   */
  const CONTROL_TTL_MS = 15000
  const controlChecks = new Map()
  const controlToolName = `mcp__${SERVER_NAMES.windows}__ControlStatus`
  const probeControl = async () => {
    const tools = typeof ctx.get === 'function' ? ctx.get('tools') : undefined
    const definition = typeof tools?.executable === 'function' ? tools.executable(controlToolName) : undefined
    if (definition === undefined || typeof definition.execute !== 'function') {
      return { state: 'unknown', error: '未找到 ControlStatus 工具', at: Date.now() }
    }
    const controller = new AbortController()
    const timer = timers.setTimeout(() => controller.abort(), 5000)
    try {
      const raw = await definition.execute({}, { signal: controller.signal })
      const structured = raw?.structuredContent
      const text = Array.isArray(raw?.content)
        ? raw.content.filter(item => item?.type === 'text').map(item => item.text).join('\n').trim()
        : ''
      let parsed = structured
      if (parsed === undefined) {
        try { parsed = JSON.parse(text) } catch { parsed = undefined }
      }
      let state = typeof parsed?.state === 'string' ? parsed.state : 'unknown'
      if (state === 'unknown' && /CONTROL_UNAVAILABLE|state=unavailable|control (?:backend )?unavailable/i.test(text)) {
        state = 'unavailable'
      }
      const view = { state, at: Date.now() }
      if (parsed?.generation !== undefined) view.generation = parsed.generation
      if (parsed?.wait_seconds !== undefined) view.waitSeconds = parsed.wait_seconds
      return view
    } catch (error) {
      const aborted = controller.signal.aborted
      return {
        state: aborted ? 'timeout' : 'unavailable',
        error: aborted ? 'ControlStatus 超时' : String(error?.message ?? error),
        at: Date.now(),
      }
    } finally {
      timers.clearTimeout(timer)
    }
  }
  const controlOf = () => {
    const cache = controlChecks.get(SERVER_NAMES.windows)
    const now = Date.now()
    if (cache?.value !== undefined && now - cache.at < CONTROL_TTL_MS) return cache.value
    if (cache?.pending === undefined) {
      const entry = cache ?? {}
      entry.pending = probeControl()
        .then(value => {
          const previous = entry.value
          entry.value = value
          entry.at = Date.now()
          if (previous?.state !== value.state) emit('mcp-control', { state: value.state, generation: value.generation })
          return value
        })
        .catch(error => {
          // 探测本身失败（工具表还没挂上/执行抛错）时降级为不可用，不能让健康检查拖垮 /health。
          entry.value = { state: 'unavailable', error: String(error?.message ?? error), at: Date.now() }
          entry.at = Date.now()
          emit('mcp-control', { state: 'unavailable' })
          return entry.value
        })
        .finally(() => { entry.pending = undefined })
      controlChecks.set(SERVER_NAMES.windows, entry)
    }
    return cache?.value ?? { state: 'checking', at: now }
  }

  const pruneWants = () => {
    if (wants.size <= WANT_LIMIT) return
    const ordered = [...wants.entries()].sort((a, b) => a[1].at - b[1].at)
    for (const [key] of ordered.slice(0, wants.size - WANT_LIMIT)) wants.delete(key)
  }

  const manager = () => {
    try {
      return typeof ctx.get === 'function' ? ctx.get('mcpManager') : undefined
    } catch {
      return undefined
    }
  }

  /** 服务器名 → 组件键（mathworks / windows）。 */
  const componentKeyOf = name => Object.keys(SERVER_NAMES).find(key => SERVER_NAMES[key] === name)
  const isWanted = name => {
    const key = componentKeyOf(name)
    return key !== undefined && unionWant()[key] === true
  }

  const clearRecoverTimer = name => {
    const record = recovery.get(name)
    if (record === undefined) return
    if (record.timer !== undefined) timers.clearTimeout(record.timer)
    record.timer = undefined
    record.pendingAt = undefined
  }

  const resetRecover = name => {
    const record = recovery.get(name)
    if (record === undefined) return
    clearRecoverTimer(name)
    record.attempts = 0
  }

  const forgetRecover = name => {
    clearRecoverTimer(name)
    recovery.delete(name)
  }

  function scheduleRecover(name) {
    if (!disposers.has(name) || !isWanted(name)) return
    const record = recovery.get(name) ?? { attempts: 0, count: 0 }
    if (record.timer !== undefined) return
    const delay = RECOVER_DELAYS_MS[Math.min(record.attempts, RECOVER_DELAYS_MS.length - 1)]
    record.pendingAt = Date.now() + delay
    record.timer = timers.setTimeout(() => {
      record.timer = undefined
      record.pendingAt = undefined
      void attemptRecover(name)
    }, delay)
    record.timer?.unref?.()
    recovery.set(name, record)
    emit('mcp-recover-scheduled', { server: name, delayMs: delay, nextAttempt: record.count + 1 })
  }

  async function attemptRecover(name) {
    if (!disposers.has(name) || !isWanted(name)) return
    const mcp = manager()
    if (mcp === undefined || mcp === null || typeof mcp.restart !== 'function') return
    const record = recovery.get(name) ?? { attempts: 0, count: 0 }
    record.attempts += 1
    record.count += 1
    record.error = undefined
    recovery.set(name, record)
    try {
      await mcp.restart(name)
      emit('mcp-auto-recover', { server: name, attempt: record.count, ok: true })
    } catch (error) {
      const message = String(error?.message ?? error)
      record.error = message
      emit('mcp-auto-recover', { server: name, attempt: record.count, ok: false, error: message })
      // 未确认关闭/清理失败会挡住重建，继续重试也没用。
      if (/cleanup|unconfirmed|restart the Host/i.test(message)) return
      scheduleRecover(name)
    }
  }

  const onStatus = (name, status) => {
    if (componentKeyOf(name) === undefined) return
    statuses.set(name, status)
    if (status?.state === 'connected') {
      resetRecover(name)
      return
    }
    if (status?.state === 'failed') {
      if (RECOVERABLE_REASONS.has(status.reason) && disposers.has(name)) scheduleRecover(name)
      else clearRecoverTimer(name)
    }
  }

  // 官方事件：每次状态变化都会推一条；插件卸载时 ctx.on 的返回值负责解绑。
  let offStatus
  try {
    offStatus = ctx.on?.('mcp-manager/status', (name, status) => { onStatus(name, status) })
  } catch {
    offStatus = undefined
  }

  const release = name => {
    forgetRecover(name)
    statuses.delete(name)
    const dispose = disposers.get(name)
    if (dispose === undefined) return
    disposers.delete(name)
    try {
      dispose()
    } catch (error) {
      failures.set(name, `注销失败：${String(error?.message ?? error)}`)
    }
  }

  const register = (name, entry) => {
    const mcp = manager()
    if (mcp === undefined || mcp === null) return
    try {
      disposers.set(name, mcp.register(name, entry))
      failures.delete(name)
    } catch (error) {
      failures.set(name, String(error?.message ?? error))
    }
  }

  const run = async () => {
    const mcp = manager()
    if (mcp === undefined || mcp === null) {
      for (const name of [...disposers.keys()]) release(name)
      failures.clear()
      return
    }
    const targets = [
      { key: 'mathworks', name: SERVER_NAMES.mathworks, entry: () => resolveMatlabEntry() },
      { key: 'windows', name: SERVER_NAMES.windows, entry: () => resolveWindowsEntry() },
    ]
    const wanted = unionWant()
    for (const target of targets) {
      const enabled = wanted[target.key] === true
      if (!enabled) {
        release(target.name)
        continue
      }
      if (disposers.has(target.name)) continue
      // 可执行文件不在时反复启动只会刷重连预算，直接给明确原因。
      const problem = fileProblemOf(target.key)
      if (problem !== undefined) {
        failures.set(target.name, problem)
        continue
      }
      register(target.name, target.entry())
    }
  }

  /** 自愈状态（给状态面和界面用）。 */
  const recoverViewOf = name => {
    const record = recovery.get(name)
    const view = { enabled: true, count: record?.count ?? 0, attempts: record?.attempts ?? 0 }
    if (record?.pendingAt !== undefined) {
      view.pendingAt = record.pendingAt
      view.retryInMs = Math.max(0, record.pendingAt - Date.now())
    }
    if (record?.error !== undefined) view.error = record.error
    return view
  }

  const statusViewOf = (name, status) => {
    const failure = failures.get(name)
    return {
      name,
      state: status.state ?? 'unknown',
      attempt: status.attempt ?? 0,
      ...(status.maxAttempts === undefined ? {} : { maxAttempts: status.maxAttempts }),
      ...(status.toolCount === undefined ? {} : { toolCount: status.toolCount }),
      ...(status.lastError === undefined ? {} : { lastError: status.lastError }),
      ...(status.reason === undefined ? {} : { reason: status.reason }),
      ...(status.nextRetryAtMs === undefined ? {} : { nextRetryAtMs: status.nextRetryAtMs }),
      ...(status.connectedAt === undefined ? {} : { connectedAt: status.connectedAt }),
      ...(failure === undefined ? {} : { error: failure }),
      recover: recoverViewOf(name),
    }
  }

  return {
    /**
     * 对账某个会话的组件状态（多个会话取并集）。
     * @param {{mathworks?: boolean, windows?: boolean}} next - 该会话的目标组件状态
     * @param {{force?: boolean, sessionId?: string}} [options] - force 先注销重建；sessionId 用于按会话记状态
     */
    reconcile(next, options = {}) {
      const key = typeof options.sessionId === 'string' && options.sessionId.length > 0 ? options.sessionId : '(全局)'
      // 一旦需要过就保持到进程结束：这样“关掉本会话”只隐藏工具，不会把别的会话
      // 正在用的服务器（或 DSH 起来时已经拉起的服务器）注销掉。
      if (next?.mathworks === true) held.mathworks = true
      if (next?.windows === true) held.windows = true
      wants.set(key, {
        mathworks: next?.mathworks === true,
        windows: next?.windows === true,
        at: Date.now(),
      })
      pruneWants()
      if (options.force === true) {
        for (const name of [...disposers.keys()]) release(name)
        failures.clear()
      }
      queue = queue.then(run, run)
      return queue
    },
    /** 当前受管服务器的状态（来自 mcpManager.list()，并合并自愈进度）。 */
    status() {
      const mcp = manager()
      const available = mcp !== undefined && mcp !== null
      if (!available) {
        return {
          available: false,
          servers: [SERVER_NAMES.mathworks, SERVER_NAMES.windows].map(name => statusViewOf(name, { state: 'unavailable', attempt: 0 })),
          failures: Object.fromEntries(failures),
        }
      }
      let views = []
      try {
        views = typeof mcp.list === 'function' ? mcp.list() : []
      } catch (error) {
        return { available: true, servers: [], failures: Object.fromEntries(failures), error: String(error?.message ?? error) }
      }
      const withControl = server => (server.name === SERVER_NAMES.windows && server.state === 'connected'
        ? { ...server, control: controlOf() }
        : server)
      const servers = views
        .filter(view => componentKeyOf(view.name) !== undefined)
        .map(view => withControl(statusViewOf(view.name, view.status ?? {})))
      for (const name of [...disposers.keys()]) {
        if (!servers.some(server => server.name === name)) {
          servers.push(withControl(statusViewOf(name, statuses.get(name) ?? { state: 'unknown', attempt: 0 })))
        }
      }
      return { available: true, servers, failures: Object.fromEntries(failures) }
    },
    /** 注册失败原因（路径缺失等），供组件行显示。 */
    failures() {
      return Object.fromEntries(failures)
    },
    /** 重启一个已注册的服务器（手动重启重置重连预算和自愈计数）。 */
    async restart(serverName) {
      const mcp = manager()
      if (mcp === undefined || mcp === null) return { ok: false, detail: '当前 profile 没有 MCP 管理器（仅 Web/桌面端支持）' }
      if (!disposers.has(serverName)) {
        const failure = failures.get(serverName)
        return { ok: false, detail: failure ?? '该组件未启动，先在设置里填好路径并勾选开启' }
      }
      forgetRecover(serverName)
      try {
        await mcp.restart(serverName)
        return { ok: true, detail: `已重启 ${serverName}` }
      } catch (error) {
        return { ok: false, detail: `重启失败：${String(error?.message ?? error)}` }
      }
    },
    /** 探测一个已注册的服务器：单独连一次、列工具、再关闭，不扰动正在运行的实例。 */
    async probe(serverName) {
      const mcp = manager()
      if (mcp === undefined || mcp === null) return { ok: false, detail: '当前 profile 没有 MCP 管理器（仅 Web/Desktop 支持）' }
      if (!disposers.has(serverName)) {
        const failure = failures.get(serverName)
        return { ok: false, detail: failure ?? '该组件未启动，先在设置里填好路径并勾选开启' }
      }
      try {
        const result = await mcp.probe(serverName)
        if (result.ok === true) {
          const identity = result.serverInfo === undefined ? '' : ` ${result.serverInfo.name} ${result.serverInfo.version}`
          return {
            ok: true,
            detail: `连接成功${identity}：${result.toolNames.length} 个工具${result.truncated ? '（已截断）' : ''}，用时 ${result.durationMs}ms`,
          }
        }
        const stage = result.stage === 'connect' ? '连接' : '读取工具列表'
        return { ok: false, detail: `${stage}失败：${result.message}` }
      } catch (error) {
        return { ok: false, detail: `探测失败：${String(error?.message ?? error)}` }
      }
    },
    /** 插件卸载时注销全部服务器并停掉自愈计时器。 */
    disposeAll() {
      for (const name of [...recovery.keys()]) forgetRecover(name)
      for (const name of [...disposers.keys()]) release(name)
      try {
        offStatus?.()
      } catch {
        // ctx 已经拆掉时解绑会失败，忽略。
      }
      statuses.clear()
      failures.clear()
    },
  }
}

const STATE_LABELS = {
  connected: '已连接',
  ready: '已连接',
  connecting: '连接中',
  reconnecting: '重连中',
  disconnected: '已断开',
  closed: '已关闭',
  disabled: '未运行',
  failed: '连接失败',
  error: '连接失败',
  'waiting-credentials': '等待凭据',
  unavailable: '当前 profile 不支持',
  unknown: '状态未知',
}

/** 由连接状态推导组件阶段：running=启动成功，starting=启动中，failed=启动失败，idle=未启动。 */
function phaseOf(state) {
  if (state === 'connected') return 'running'
  if (state === 'connecting' || state === 'reconnecting') return 'starting'
  if (state === 'failed') return 'failed'
  if (state === 'unavailable') return 'unavailable'
  return 'idle'
}

/** 距离下一次自动重连/自动恢复还有几秒。 */
function retrySecondsOf(server) {
  const at = server?.recover?.pendingAt ?? server?.nextRetryAtMs
  if (at === undefined) return undefined
  return Math.max(1, Math.ceil((at - Date.now()) / 1000))
}

/** 组件行显示的启动结果文案（成功时带工具数，重连/自愈时带剩余秒数）。 */
export function statusLabelOf(server) {
  const phase = phaseOf(server.state)
  const seconds = retrySecondsOf(server)
  const wait = seconds === undefined ? '' : `，约 ${seconds} 秒后重试`
  if (phase === 'running') return server.toolCount === undefined ? '已启动' : `已启动（${server.toolCount} 个工具）`
  if (phase === 'starting') {
    if (server.state === 'reconnecting') {
      const budget = server.maxAttempts === undefined ? '' : `/${server.maxAttempts}`
      return `重连中（第 ${server.attempt + 1}${budget} 次${wait}）`
    }
    return server.attempt > 0 ? `启动中（第 ${server.attempt + 1} 次尝试）` : '启动中…'
  }
  if (phase === 'failed') {
    if (server.recover?.pendingAt !== undefined) {
      const attempt = server.recover.count + 1
      return `连接失败，${seconds === undefined ? '稍后' : `约 ${seconds} 秒后`}自动恢复（第 ${attempt} 次）`
    }
    if (server.reason === 'cleanup') return '上次连接未确认关闭，需要重启 DSH'
    if (server.reason === 'load') return '启动失败（组件加载出错）'
    return '启动失败'
  }
  if (phase === 'unavailable') return '当前 profile 不支持'
  return '未启动'
}

/**
 * 侧栏两个组件行的视图数据。
 * @param {{gates: object, status: object}} input
 */
export function componentViews({ gates, status }) {
  const want = wantOf({ gates })
  const servers = status?.servers ?? []
  const failures = status?.failures ?? {}
  const viewOf = (name, enabled) => {
    const server = servers.find(item => item.name === name)
    return {
      name,
      enabled,
      state: server?.state ?? (status?.available === true ? (enabled ? 'connecting' : 'disabled') : 'unavailable'),
      attempt: server?.attempt ?? 0,
      ...(server?.toolCount === undefined ? {} : { toolCount: server.toolCount }),
      ...(server?.maxAttempts === undefined ? {} : { maxAttempts: server.maxAttempts }),
      ...(server?.error === undefined ? {} : { error: server.error }),
      ...(server?.lastError === undefined ? {} : { lastError: server.lastError }),
      ...(server?.reason === undefined ? {} : { reason: server.reason }),
      ...(server?.nextRetryAtMs === undefined ? {} : { nextRetryAtMs: server.nextRetryAtMs }),
      ...(server?.connectedAt === undefined ? {} : { connectedAt: server.connectedAt }),
      ...(server?.recover === undefined ? {} : { recover: server.recover }),
      ...(server?.control === undefined ? {} : { control: server.control }),
      ...(failures[name] === undefined ? {} : { error: failures[name] }),
    }
  }
  const componentOf = (id, label, enabled, configured, desc, hint, serverName) => {
    const server = viewOf(serverName, enabled)
    const phase = phaseOf(server.state)
    // 只在真的排了自动恢复时算“自愈中”；cleanup 时不挂轮询。
    const recovering = phase === 'failed' && server.recover?.pendingAt !== undefined
    return {
      id,
      label,
      kind: 'manual',
      enabled,
      configured,
      desc,
      hint,
      phase,
      recovering,
      ...(server.recover?.retryInMs === undefined ? {} : { retryInMs: server.recover.retryInMs }),
      // 本会话没开、但别的会话还在用：界面上要能看出来，别让人以为工具没了。
      globallyActive: enabled !== true && (server.state === 'connected' || server.state === 'connecting' || server.state === 'reconnecting'),
      statusLabel: configured !== true && enabled !== true ? '未安装' : statusLabelOf(server),
      stateLabel: STATE_LABELS[server.state] ?? '状态未知',
      ...(server.toolCount === undefined ? {} : { toolCount: server.toolCount }),
      ...(server.attempt === undefined ? {} : { attempt: server.attempt }),
      ...(server.control === undefined ? {} : { control: server.control }),
      restartable: enabled && phase !== 'unavailable' && phase !== 'idle',
      server,
    }
  }
  return {
    available: status?.available === true,
    components: [
      componentOf(
        'mathworks',
        'MathWorks 组件',
        want.mathworks,
        existsSync(MATLAB_EXE),
        'MATLAB MCP：auto 会话 + desktop 显示 + 两个工具扩展',
        isWindows
          ? `本机固定落点 ${MATLAB_EXE}；服务器按 auto 模式自动拉起 MATLAB，不需要手动共享会话`
          : '仅 Windows 可用（MATLAB MCP 服务器是 Windows 可执行文件）',
        SERVER_NAMES.mathworks,
      ),
      componentOf(
        'windows-mcp',
        'Windows MCP 组件',
        want.windows,
        existsSync(WINDOWS_EXE),
        '桌面截图、快照、点击、窗口操作',
        isWindows
          ? `本机固定落点 ${WINDOWS_EXE}；勾选后会占用桌面控制权`
          : '仅 Windows 可用',
        SERVER_NAMES.windows,
      ),
    ],
  }
}
