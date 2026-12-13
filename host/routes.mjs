/**
 * 宿主 HTTP 接口，全部挂在 /dsh-zrwang-plugin 前缀下（仅 Web/Desktop）。
 *
 * 每个请求先过同源栅栏；返回统一 JSON：成功 {ok:true,...}，失败 {ok:false,error}。
 */
import { ROUTE_PREFIX, VERSION } from './config.mjs'
import { stateRoot, storageRoot } from './paths.mjs'
import { openPath } from './platform.mjs'
import { componentViews, serverNameOf } from './mcp.mjs'
import { MATLAB_EXE } from './mcp-targets.mjs'
import { componentWant } from './session-components.mjs'
import { loadArsManifest } from './ars.mjs'
import { arsUsageDoc, arsCommandCount, syncArsCommands } from './ars-commands.mjs'
import { invalidateSkillProvider } from './skill-provider.mjs'
import { anySessionWithArs, mergeGates, normalizeGates, saveSessionSelection, sessionGatesOf } from './session-selection.mjs'
import { refreshToolRestrictions } from './tool-restrictions.mjs'
import { appendEvent, readEvents } from './state.mjs'

const BODY_LIMIT = 1024 * 1024

function refusalOf(ctx, req) {
  // DSH 0.2.x 的 connection.requestRejection 在 0.3.0 已移除；这里用同源栅栏兜底，
  // 只放行 loopback host 与同源请求。
  const connection = ctx.get('connection')
  if (typeof connection?.requestRejection === 'function') return connection.requestRejection(req)
  const host = req.headers.host
  if (host !== undefined) {
    if (!URL.canParse(`http://${host}`)) return 403
    const name = new URL(`http://${host}`).hostname
    if (name !== 'localhost' && name !== '[::1]' && !/^127\.\d+\.\d+\.\d+$/.test(name)) return 403
  }
  const site = req.headers['sec-fetch-site']
  if (site !== undefined && site !== 'same-origin' && site !== 'none') return 403
  const origin = req.headers.origin
  if (origin === undefined) return undefined
  if (!URL.canParse(origin)) return 403
  return new URL(origin).hostname === (host === undefined ? '' : new URL(`http://${host}`).hostname) ? undefined : 403
}

function sendJson(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(value))
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > BODY_LIMIT) throw new Error('请求体过大')
    chunks.push(chunk)
  }
  if (size === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function requireSession(body) {
  if (typeof body?.sessionId !== 'string' || body.sessionId.length === 0) throw new Error('缺少 sessionId')
  return body.sessionId
}

export function registerRoutes(scope, ctx, mcpController) {
  const mcpStatusOf = () => (mcpController === undefined ? { available: false, servers: [] } : mcpController.status())
  const webServer = scope.webServer ?? scope.get?.('webServer')

  /**
   * 同一个会话的开关写入串行化：连点两个开关时，两次读-合并-写不能交错，
   * 否则后一次会用旧快照覆盖前一次。
   */
  const gateQueues = new Map()
  function enqueueGate(sessionId, job) {
    const previous = gateQueues.get(sessionId) ?? Promise.resolve()
    const next = previous.then(job, job)
    gateQueues.set(sessionId, next.then(() => {}, () => {}))
    return next
  }

  async function statePayload(sessionId) {
    const gates = await sessionGatesOf(sessionId)
    const status = mcpStatusOf()
    const ars = loadArsManifest()
    const components = componentViews({ gates, status })
    const want = await componentWant(sessionId)
    return {
      ok: true,
      version: VERSION,
      session: { sessionId, gates },
      ars: ars === undefined ? undefined : {
        label: ars.label,
        license: ars.license,
        enabled: gates.ars === true,
        skillCount: (ars.skills ?? []).length,
        commandCount: (ars.commands ?? []).length,
        injected: gates.ars === true ? (ars.skills ?? []).length : 0,
        repo: ars.upstream,
      },
      components: components.components,
      want,
      mcp: { available: status.available === true, servers: status.servers ?? [] },
    }
  }

  async function applyGateChange(sessionId, gates) {
    // 侧栏每次只传被点的那一个开关，必须和已有快照合并，不能把整份清空。
    const merged = mergeGates(await sessionGatesOf(sessionId), gates)
    const next = await saveSessionSelection(sessionId, merged)
    const current = normalizeGates(next?.gates)
    // 命令是宿主级注册的：只要还有别的会话开着 ARS，就不能注销。
    syncArsCommands(await anySessionWithArs())
    invalidateSkillProvider()
    const want = await componentWant(sessionId)
    if (mcpController !== undefined) await mcpController.reconcile(want, { sessionId })
    await refreshToolRestrictions(sessionId)
    return current
  }

  const handlers = {
    'GET /state': async query => {
      const sessionId = query.get('sessionId')
      if (sessionId === null || sessionId.length === 0) throw new Error('缺少 sessionId')
      return statePayload(sessionId)
    },
    'POST /session': async body => {
      const sessionId = requireSession(body)
      const patch = body.gates ?? {}
      await enqueueGate(sessionId, () => applyGateChange(sessionId, patch))
      await appendEvent('gates-changed', { sessionId, gates: patch })
      return statePayload(sessionId)
    },
    'GET /ars/doc': async () => {
      const content = arsUsageDoc()
      if (content === undefined) throw new Error('ARS 用法文档缺失')
      const ars = loadArsManifest()
      return { ok: true, title: ars?.label ?? '学术研究（ARS）', text: content }
    },
    'POST /open-url': async body => {
      const url = typeof body.url === 'string' ? body.url.trim() : ''
      if (!/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/.test(url)) throw new Error('只允许打开 GitHub 仓库页面')
      if (!openPath(url)) throw new Error('无法调用系统浏览器')
      await appendEvent('open-repo', { url })
      return { ok: true, url }
    },
    'POST /resync': async body => {
      const sessionId = requireSession(body)
      return statePayload(sessionId)
    },
    'POST /mcp': async body => {
      const action = typeof body.action === 'string' ? body.action : ''
      const component = typeof body.component === 'string' ? body.component : ''
      const serverName = serverNameOf(component)
      if (serverName === undefined) throw new Error(`未知 MCP 组件：${component}`)
      if (mcpController === undefined) return { ok: false, detail: '当前 profile 没有 MCP 管理器（仅 Web/桌面端支持）' }
      if (action === 'restart') {
        const result = await mcpController.restart(serverName)
        await appendEvent('mcp-restart', { component, ok: result.ok })
        return { ok: result.ok, action, component, detail: result.detail, mcp: mcpController.status() }
      }
      if (action === 'probe') {
        const result = await mcpController.probe(serverName)
        await appendEvent('mcp-probe', { component, ok: result.ok })
        return { ok: result.ok, action, component, detail: result.detail }
      }
      throw new Error(`未知 MCP 操作：${action}`)
    },
    'POST /event': async body => {
      const kind = typeof body.kind === 'string' ? body.kind : 'unknown'
      await appendEvent(kind, { sessionId: body.sessionId ?? null, detail: body.detail ?? null })
      return { ok: true }
    },
    'GET /health': async () => ({
      ok: true,
      version: VERSION,
      storageDir: storageRoot(),
      stateDir: stateRoot(),
      paths: { matlabExe: MATLAB_EXE },
      arsCommands: arsCommandCount(),
      mcp: mcpStatusOf(),
      events: await readEvents(10),
    }),
  }

  const disposer = webServer.register({
    kind: 'prefix',
    path: ROUTE_PREFIX,
    handler: (req, res) => {
      void (async () => {
        const refused = refusalOf(ctx, req)
        if (refused !== undefined) {
          sendJson(res, refused, { ok: false, error: refused === 401 ? 'unauthorized' : 'forbidden' })
          return
        }
        const url = new URL(req.url ?? '/', 'http://x')
        const path = url.pathname.slice(ROUTE_PREFIX.length)
        const key = `${req.method} ${path}`
        const handler = handlers[key]
        if (handler === undefined) {
          sendJson(res, 404, { ok: false, error: `未知接口：${key}` })
          return
        }
        try {
          const result = req.method === 'POST' ? await handler(await readBody(req)) : await handler(url.searchParams)
          sendJson(res, 200, result)
        } catch (error) {
          sendJson(res, 400, { ok: false, error: String(error?.message ?? error) })
        }
      })()
    },
  })
  return disposer
}
