#!/usr/bin/env node
/**
 * 宿主半侧冒烟：不装 DSH，用桩上下文验证三块功能（ARS / MATLAB MCP / Windows MCP）。
 *
 * 覆盖：持久化路径、写死的 MCP 落点、环境转发、会话门禁、MCP 注册与自愈、
 * 工具可见性、ARS 提供方与命令门禁、ARS 文件护栏、状态原子写。
 *
 * 全程在系统临时目录里跑，不写仓库、不碰真实 ~/.dsh。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

const WORK = mkdtempSync(join(tmpdir(), 'dsh-zrwang-smoke-'))
process.env.DSH_HOME = join(WORK, 'home')
process.env.ZRWANG_BASH = ''
const STORAGE = join(WORK, 'storages', 'zrwang-plugin-state')

const { setStorageRootForTests, storageRoot, stateRoot, legacyCacheRoot } = await import('../host/paths.mjs')
setStorageRootForTests(STORAGE)
mkdirSync(STORAGE, { recursive: true })

const { MATLAB_EXE, MATLAB_EXTENSIONS, MATLAB_ROOT, WINDOWS_EXE } = await import('../host/mcp-targets.mjs')
const { applyShims, restoreShims, resolvePython } = await import('../host/env.mjs')
const { stateFile, writeJson } = await import('../host/state.mjs')
const {
  ensureSessionSelection, saveSessionSelection, readSessionSelection,
  sessionGatesOf, listSessionSelections, pruneSessionSelections, normalizeGates, emptyGates, anySessionWithArs, mergeGates,
} = await import('../host/session-selection.mjs')
const { componentWant, installComponentGuard } = await import('../host/session-components.mjs')
const { createToolRestrictions } = await import('../host/tool-restrictions.mjs')
const {
  createMcpController, RECOVER_DELAYS_MS, RECONNECT_POLICY, componentViews,
  resolveMatlabEntry, resolveWindowsEntry, wantOf, fileProblemOf, matlabPaths, SERVER_NAMES, serverNameOf,
} = await import('../host/mcp.mjs')
const { registerSkillProvider } = await import('../host/skill-provider.mjs')
const { runArsCommand } = await import('../host/ars-commands.mjs')
const { guardReason } = await import('../host/skill-guard.mjs')
const { loadArsManifest } = await import('../host/ars.mjs')
const { ARS_DIR, PKG_DIR } = await import('../host/config.mjs')

let failures = 0
let total = 0
function check(name, ok, detail) {
  total += 1
  if (ok) {
    process.stdout.write(`ok   ${name}\n`)
    return
  }
  failures += 1
  process.stderr.write(`FAIL ${name}${detail === undefined ? '' : `：${detail}`}\n`)
}

// ---- 持久化路径 ----
check('持久化根在 DSH storages 下', storageRoot() === STORAGE)
check('状态目录就是持久化根', stateRoot() === STORAGE)
check('插件包内没有 cache', !existsSync(legacyCacheRoot()))

// ---- 写死的 MCP 落点（唯一允许出现本机绝对路径的模块）----
check('MATLAB 落点是 AgenticToolkits v1', /AgenticToolkits[\\/]v1$/.test(MATLAB_ROOT), MATLAB_ROOT)
check('MATLAB 可执行文件按固定布局拼出', MATLAB_EXE === join(MATLAB_ROOT, 'bin', 'matlab-mcp-server.exe'), MATLAB_EXE)
check('MATLAB 两个工具扩展按固定布局拼出', MATLAB_EXTENSIONS.length === 2
  && MATLAB_EXTENSIONS[0] === join(MATLAB_ROOT, 'toolkits', 'matlab-agentic-toolkit', 'tools-catalog', 'matlab-core', 'tools.json')
  && MATLAB_EXTENSIONS[1] === join(MATLAB_ROOT, 'toolkits', 'simulink-agentic-toolkit', 'tools', 'tools.json'),
  JSON.stringify(MATLAB_EXTENSIONS))
check('matlabPaths() 只是同一份固定布局', JSON.stringify(matlabPaths()) === JSON.stringify({
  root: MATLAB_ROOT, exe: MATLAB_EXE, extensions: [...MATLAB_EXTENSIONS],
}))
check('Windows 落点指向 windows-mcp.exe', /windows-mcp\.exe$/.test(WINDOWS_EXE), WINDOWS_EXE)
check('两条落点在插件里都有明确缺失提示', (existsSync(MATLAB_EXE) ? fileProblemOf('mathworks') === undefined : String(fileProblemOf('mathworks')).includes('缺少可执行文件'))
  && (existsSync(WINDOWS_EXE) ? fileProblemOf('windows') === undefined : String(fileProblemOf('windows')).includes('缺少可执行文件')))

// ---- 环境转发 ----
{
  const beforePath = process.env.PATH
  const applied = applyShims()
  check('Git Bash 已定位', typeof applied.bash === 'string' && applied.bash.length > 0, String(applied.bash))
  check('PATH 指向 bash shim 目录', process.env.PATH.split(delimiter).includes(join(PKG_DIR, 'host', 'shim', 'bash')))
  check('ARS 缓存写进插件状态目录', process.env.ARS_VERIFICATION_CACHE_PATH === join(STORAGE, 'ars', 'verification.db'))
  if (resolvePython().length > 0) {
    check('Python 已定位并挂 shim', process.env.ZRWANG_SKILL_PYTHON === applied.python
      && process.env.PATH.split(delimiter).includes(join(PKG_DIR, 'host', 'shim', 'python')))
  }
  restoreShims()
  check('卸载后恢复 PATH 并清掉注入变量', process.env.PATH === beforePath
    && process.env.ZRWANG_SKILL_PYTHON === undefined
    && process.env.ZRWANG_GIT_BASH === undefined
    && process.env.ARS_VERIFICATION_CACHE_PATH === undefined)
}

// ---- 会话门禁 ----
{
  check('默认门禁全关', JSON.stringify(emptyGates()) === JSON.stringify({ ars: false, mathworks: false, 'windows-mcp': false }))
  check('门禁只认三个 id', JSON.stringify(normalizeGates({ ars: true, skills: true })) === JSON.stringify({ ars: true, mathworks: false, 'windows-mcp': false }))
  await ensureSessionSelection('session-a')
  check('首次出现的会话拿全关', (await sessionGatesOf('session-a')).ars === false)
  await saveSessionSelection('session-a', { ars: true, mathworks: true })
  await saveSessionSelection('session-b', { 'windows-mcp': true })
  check('会话之间互不影响', (await sessionGatesOf('session-a')).ars === true
    && (await sessionGatesOf('session-a'))['windows-mcp'] === false
    && (await sessionGatesOf('session-b')).ars === false
    && (await sessionGatesOf('session-b'))['windows-mcp'] === true)
  check('快照带 updatedAt', typeof (await readSessionSelection('session-a')).updatedAt === 'string')
  check('局部开关合并不清掉其它项', JSON.stringify(mergeGates({ ars: true, mathworks: true }, { 'windows-mcp': true }))
    === JSON.stringify({ ars: true, mathworks: true, 'windows-mcp': true }))
  check('局部合并忽略未知 id 与非布尔值', JSON.stringify(mergeGates({ ars: true }, { skills: true, mathworks: 'yes' }))
    === JSON.stringify({ ars: true, mathworks: false, 'windows-mcp': false }))
  await ensureSessionSelection('merge-a')
  await saveSessionSelection('merge-a', mergeGates(await sessionGatesOf('merge-a'), { ars: true }))
  await saveSessionSelection('merge-a', mergeGates(await sessionGatesOf('merge-a'), { mathworks: true }))
  await saveSessionSelection('merge-a', mergeGates(await sessionGatesOf('merge-a'), { 'windows-mcp': true }))
  check('三个开关可以同时选中', JSON.stringify(await sessionGatesOf('merge-a'))
    === JSON.stringify({ ars: true, mathworks: true, 'windows-mcp': true }))
  await saveSessionSelection('merge-a', mergeGates(await sessionGatesOf('merge-a'), { mathworks: false }))
  check('关掉一个不影响其它两个', JSON.stringify(await sessionGatesOf('merge-a'))
    === JSON.stringify({ ars: true, mathworks: false, 'windows-mcp': true }))
  await saveSessionSelection('merge-a', emptyGates())
  check('只要还有会话开着 ARS 就保持命令注册', (await anySessionWithArs()) === true)
  await saveSessionSelection('session-a', { ars: false })
  await saveSessionSelection('session-b', { 'windows-mcp': true })
  check('全部会话关掉 ARS 后才注销命令', (await anySessionWithArs()) === false)
  await saveSessionSelection('prune-a', {})
  await saveSessionSelection('prune-b', {})
  await saveSessionSelection('prune-c', {})
  const removed = await pruneSessionSelections(3)
  check('快照按上限清理', removed.length >= 1 && (await listSessionSelections()).length === 3, `removed=${removed.length}`)
}

// ---- 工具可见性 ----
{
  await saveSessionSelection('tools-on', { mathworks: true, 'windows-mcp': false })
  await saveSessionSelection('tools-off', { mathworks: false, 'windows-mcp': false })
  const windows = process.platform === 'win32'
  check('want 只认门禁与平台', JSON.stringify(wantOf({ gates: { mathworks: true, 'windows-mcp': true } }))
    === JSON.stringify({ mathworks: windows, windows: windows }))
  check('want 忽略路径对象外的任何入参', JSON.stringify(wantOf({ gates: { mathworks: true }, paths: { matlabRoot: '' } }))
    === JSON.stringify({ mathworks: windows, windows: false }))

  const calls = []
  const definitions = [{ name: `mcp__${SERVER_NAMES.mathworks}__evaluate_matlab_code` }, { name: `mcp__${SERVER_NAMES.windows}__snapshot` }, { name: 'read' }]
  const restrictions = createToolRestrictions({
    get: name => (name === 'tools' ? { definitions: () => definitions } : undefined),
    on() {},
  })
  const agent = {
    session: { id: 'tools-on' },
    ctx: { get: () => ({ restrict: filter => { calls.push(filter); return () => {} } }) },
  }
  restrictions.attach(agent)
  await restrictions.refresh('tools-on')
  check('本会话启用的组件工具保留、未启用的被移除', calls[0]?.deny?.includes(`mcp__${SERVER_NAMES.windows}__snapshot`) === true
    && calls[0]?.deny?.includes(`mcp__${SERVER_NAMES.mathworks}__evaluate_matlab_code`) !== true
    && calls[0]?.deny?.includes('read') !== true, JSON.stringify(calls[0]))

  const raceCalls = []
  const race = createToolRestrictions({
    get: name => (name === 'tools' ? { definitions: () => definitions } : undefined),
    on() {},
  })
  const raceAgent = { session: { id: 'tools-off' }, ctx: { get: () => ({ restrict: filter => { raceCalls.push(filter); return () => {} } }) } }
  race.attach(raceAgent)
  await Promise.all([race.refresh('tools-off'), race.refresh('tools-off')])
  await race.refresh('tools-off')
  check('并发刷新只注册一次工具掩码', raceCalls.length === 1, JSON.stringify(raceCalls.map(filter => filter.deny?.length)))
  check('两个组件都关时 MCP 工具全部移除', raceCalls[0]?.deny?.includes(`mcp__${SERVER_NAMES.mathworks}__evaluate_matlab_code`) === true
    && raceCalls[0]?.deny?.includes(`mcp__${SERVER_NAMES.windows}__snapshot`) === true)
  restrictions.disposeAll()
  race.disposeAll()

  const handlers = {}
  installComponentGuard({ on: (name, fn) => { handlers[name] = fn } }, 'tools-off')
  const deny = await handlers['tools/pre-execute']({ name: `mcp__${SERVER_NAMES.windows}__snapshot` }, async () => ({ kind: 'allow' }))
  const pass = await handlers['tools/pre-execute']({ name: 'read' }, async () => ({ kind: 'allow' }))
  check('会话没启用的 MCP 工具会被拒绝', deny.kind === 'deny' && pass.kind === 'allow', JSON.stringify({ deny, pass }))
  check('componentWant 只从门禁推导', JSON.stringify(await componentWant('tools-off'))
    === JSON.stringify({ mathworks: false, windows: false }))
}

// ---- MCP 注册条目：与 DSH 现有静态配置一致 ----
{
  const matlab = resolveMatlabEntry()
  check('服务器名与 DSH 配置一致', SERVER_NAMES.mathworks === 'matlab' && SERVER_NAMES.windows === 'windows')
  check('组件 id 能映射到服务器名', serverNameOf('mathworks') === 'matlab'
    && serverNameOf('windows-mcp') === 'windows'
    && serverNameOf('windows') === 'windows'
    && serverNameOf('nope') === undefined)
  check('MATLAB 条目命令与参数对齐 DSH 配置', matlab.command === MATLAB_EXE
    && JSON.stringify(matlab.args) === JSON.stringify([
      '--matlab-display-mode=desktop',
      '--matlab-session-mode=auto',
      ...MATLAB_EXTENSIONS.filter(file => existsSync(file)).flatMap(file => ['--extension-file', file]),
      '--disable-telemetry',
    ]), JSON.stringify(matlab.args))
  check('MATLAB 条目带 WINDIR 与重连预算', matlab.env.WINDIR !== undefined
    && JSON.stringify(matlab.reconnect) === JSON.stringify(RECONNECT_POLICY)
    && matlab.failOnStartupError === false)
  const windows = resolveWindowsEntry()
  check('Windows 条目与 DSH 配置一致', windows.command === WINDOWS_EXE
    && windows.args.join(',') === 'serve'
    && windows.env.ANONYMIZED_TELEMETRY === 'false'
    && windows.env.WINDOWS_MCP_SCREENSHOT_SCALE === '0.5'
    && windows.toolCallTimeoutMs === 120000)
  check('两个条目每次生成都一致（不接受任何参数）', JSON.stringify(resolveMatlabEntry()) === JSON.stringify(resolveMatlabEntry())
    && JSON.stringify(resolveWindowsEntry()) === JSON.stringify(resolveWindowsEntry()))
}

// ---- MCP 控制器：注册、宿主级保持、自愈 ----
{
  const scheduled = []
  const timers = {
    setTimeout(fn, ms) {
      const id = { fn, ms, unref() {} }
      scheduled.push(id)
      return id
    },
    clearTimeout(id) {
      const index = scheduled.indexOf(id)
      if (index >= 0) scheduled.splice(index, 1)
    },
  }
  let statusHandler
  const registered = []
  const released = []
  const restarted = []
  const events = []
  const manager = {
    register(name) { registered.push(name); return () => { released.push(name) } },
    async restart(name) { restarted.push(name) },
    list() { return [] },
  }
  const controller = createMcpController({
    get: name => (name === 'mcpManager' ? manager : undefined),
    on: (event, handler) => { if (event === 'mcp-manager/status') statusHandler = handler; return () => {} },
  }, {
    timers,
    onEvent: (kind, detail) => events.push({ kind, detail }),
  })

  await controller.reconcile({ mathworks: true }, { sessionId: 'mcp-a' })
  check('勾选后注册 MATLAB MCP', registered.includes('matlab') || String(controller.status().failures.matlab ?? '').includes('缺少可执行文件'), JSON.stringify(registered))
  await controller.reconcile({ mathworks: false }, { sessionId: 'mcp-a' })
  await new Promise(resolve => setTimeout(resolve, 20))
  check('会话关掉后服务器保持（宿主级）', !released.includes('matlab'))

  statusHandler('matlab', { state: 'failed', reason: 'gave-up', attempt: 30, lastError: 'matlab gone' })
  const scheduledNow = scheduled.length === 1 && scheduled[0].ms === RECOVER_DELAYS_MS[0]
  check('预算耗尽后排队自动恢复（或未注册时不排队）', scheduledNow || registered.includes('matlab') === false, JSON.stringify(scheduled.map(item => item.ms)))
  if (scheduledNow) {
    check('自动恢复期间状态里带倒计时', controller.status().servers[0].recover.pendingAt !== undefined)
    scheduled.shift().fn()
    await new Promise(resolve => setTimeout(resolve, 20))
    check('到点后重建 MCP 实例', restarted.includes('matlab'), JSON.stringify(restarted))
    check('自动恢复次数进状态面', controller.status().servers[0].recover.count === 1)
  }
  statusHandler('matlab', { state: 'connected', toolCount: 14 })
  check('连上后重置退避', controller.status().servers[0].recover.attempts === 0)
  statusHandler('matlab', { state: 'failed', reason: 'cleanup', result: { closeConfirmed: false } })
  check('未确认关闭不自动重建', scheduled.length === 0)
  controller.disposeAll()
  check('卸载时清掉自愈计时器', scheduled.length === 0)

  // 没有可执行文件时不注册，并给出原因
  const bare = createMcpController({
    get: name => (name === 'mcpManager' ? manager : undefined),
    on: () => () => {},
  }, { timers })
  await bare.reconcile({ windows: true }, { sessionId: 'mcp-bare' })
  const windowsReady = existsSync(WINDOWS_EXE)
  check('可执行文件不存在时不注册', windowsReady || !registered.includes('windows'))
  check('缺失原因进状态面', windowsReady || String(bare.status().failures.windows).includes('缺少可执行文件'))
  bare.disposeAll()
}

// ---- 组件视图 ----
{
  const view = componentViews({
    gates: { mathworks: false, windows: false },
    status: { available: true, servers: [] },
  })
  const windowsConfigured = existsSync(WINDOWS_EXE)
  check('未安装的组件显示未安装', windowsConfigured
    || (view.components[1].configured === false && view.components[1].statusLabel === '未安装'))
  const running = componentViews({
    gates: { mathworks: true },
    status: { available: true, servers: [{ name: 'matlab', state: 'connected', toolCount: 14 }] },
  }).components[0]
  check('已启动的组件带工具数', running.phase === 'running' && running.toolCount === 14 && running.statusLabel.includes('14'))
  const control = componentViews({
    gates: { 'windows-mcp': true },
    status: { available: true, servers: [{ name: 'windows', state: 'connected', toolCount: 21, control: { state: 'unavailable', error: 'CONTROL_UNAVAILABLE' } }] },
  }).components.find(item => item.id === 'windows-mcp')
  check('组件视图透传控制健康状态', control?.control?.state === 'unavailable' && control.control.error === 'CONTROL_UNAVAILABLE')
  check('组件行不再出现设置入口', !JSON.stringify(view).includes('设置'))
}

// ---- ARS 提供方与命令门禁 ----
{
  await saveSessionSelection('ars-on', { ars: true })
  await saveSessionSelection('ars-off', { ars: false })
  const listed = async sessionId => {
    let provider
    const fake = {
      registerProvider(factory) {
        provider = factory({ invalidate() {} })
        return () => {}
      },
    }
    const dispose = registerSkillProvider({ get: name => (name === 'skills' ? fake : undefined) }, sessionId)
    const items = await provider.list({ cwd: WORK })
    dispose()
    return items
  }
  const onItems = await listed('ars-on')
  const offItems = await listed('ars-off')
  check('ARS 开启时列出 5 个技能', onItems.length === 5, JSON.stringify(onItems.map(item => item.name)))
  check('ARS 关闭时一个都不列', offItems.length === 0, JSON.stringify(offItems))
  check('技能候选带目录与 provider', onItems.every(item => item.provider === 'zrwang-plugin' && item.resourceBase.kind === 'directory' && typeof item.locator.file === 'string'))
  const manifest = loadArsManifest()
  check('清单里的技能名都能列出来', (manifest.skills ?? []).every(skill => onItems.some(item => item.name === skill.name)))

  const denied = await runArsCommand({ name: 'ars-plan' }, { session: { id: 'ars-off' } }, '')
  check('ARS 命令在未开启的会话被拒绝', denied.kind === 'error' && denied.text.includes('本会话'), denied.text)
}

// ---- ARS 文件护栏 ----
{
  check('拦 ARS 技能写入', guardReason(join(ARS_DIR, 'skills', 'deep-research', 'SKILL.md'), WORK) !== undefined)
  check('放行插件代码', guardReason(join(PKG_DIR, 'host', 'index.mjs'), WORK) === undefined)
  check('放行普通文档', guardReason(join(WORK, 'README.md'), WORK) === undefined)
}

// ---- 状态原子写 ----
{
  const file = stateFile('concurrent-writes.json')
  const results = await Promise.allSettled(Array.from({ length: 20 }, (_, index) => writeJson(file, { index })))
  check('并发原子写不互相踩', results.every(result => result.status === 'fulfilled'))
  check('并发写后 JSON 完整', JSON.parse(readFileSync(file, 'utf8')).index === 19)
  check('状态文件在持久化目录', file.startsWith(stateRoot()))
}

// ---- 卸载清理 ----
check('整个冒烟过程没有在插件包里建 cache', !existsSync(legacyCacheRoot()))
rmSync(WORK, { recursive: true, force: true })
check('临时目录已清理', !existsSync(WORK))

process.stdout.write(`\n通过 ${total - failures} 项，失败 ${failures} 项\n`)
process.exit(failures === 0 ? 0 : 1)
