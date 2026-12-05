/**
 * 按会话保存三个区块的门禁：ARS、MathWorks MCP、Windows MCP。
 *
 * 每个对话独立，切回旧对话时恢复它自己的选择；文件在
 * `<DSH_HOME>/storages/zrwang-plugin-state/`，不写项目目录。
 *
 * 版本 2 起不再保存技能选择（技能树已移除）；版本 1 的旧文件读不出来时按空处理。
 */
import { readJson, stateFile, writeJson } from './state.mjs'

const FILE = stateFile('session-selection.json')
const VERSION = 2
const LIMIT = 300

/** 三个区块的固定 id。 */
export const GATE_IDS = ['ars', 'mathworks', 'windows-mcp']

const LABELS = {
  ars: '学术研究（ARS）',
  mathworks: 'MathWorks 组件',
  'windows-mcp': 'Windows MCP 组件',
}

/** 把任意输入归一化成三个布尔值（未列出的一律 false）。 */
export function normalizeGates(raw) {
  const gates = {}
  for (const id of GATE_IDS) gates[id] = raw?.[id] === true
  return gates
}

/** 全关的默认门禁。 */
export function emptyGates() {
  return normalizeGates(undefined)
}

/**
 * 合并一次局部开关：只改传入的 id，其它保持原值。
 * 设置页每次只传被点的那一个，这里不能把它当成整份快照。
 */
export function mergeGates(current, patch) {
  const merged = normalizeGates(current)
  for (const [id, value] of Object.entries(patch ?? {})) {
    if (typeof value !== 'boolean') continue
    if (!GATE_IDS.includes(id)) continue
    merged[id] = value
  }
  return merged
}

/** 区块 id 的中文名（界面与事件共用）。 */
export function gateLabel(id) {
  return LABELS[id] ?? id
}

let cache

async function load() {
  if (cache !== undefined) return cache
  const raw = await readJson(FILE, null)
  cache = raw !== null && raw.version === VERSION && raw.sessions !== null && typeof raw.sessions === 'object'
    ? { version: VERSION, sessions: raw.sessions }
    : { version: VERSION, sessions: {} }
  return cache
}

export async function readSessionSelection(sessionId) {
  if (typeof sessionId !== 'string' || sessionId.length === 0) return undefined
  const store = await load()
  return store.sessions[sessionId]
}

export async function saveSessionSelection(sessionId, gates) {
  if (typeof sessionId !== 'string' || sessionId.length === 0) return undefined
  const store = await load()
  store.sessions[sessionId] = { gates: normalizeGates(gates), updatedAt: new Date().toISOString() }
  await writeJson(FILE, store)
  return store.sessions[sessionId]
}

/** 所有已有快照的 sessionId，按 updatedAt 从新到旧。 */
export async function listSessionSelections() {
  const store = await load()
  return Object.entries(store.sessions)
    .map(([sessionId, snapshot]) => ({ sessionId, updatedAt: String(snapshot?.updatedAt ?? '') }))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

/**
 * 只保留最近 limit 条快照，返回被删掉的 sessionId。
 * 会话删除不会回调插件，快照只能靠上限兜底，否则会无限增长。
 */
export async function pruneSessionSelections(limit = LIMIT) {
  const entries = await listSessionSelections()
  if (entries.length <= limit) return []
  const store = await load()
  const removed = entries.slice(limit).map(item => item.sessionId)
  for (const sessionId of removed) delete store.sessions[sessionId]
  await writeJson(FILE, store)
  return removed
}

/** 会话首次出现时用全关初始化；已有快照则不动。 */
export async function ensureSessionSelection(sessionId) {
  const existing = await readSessionSelection(sessionId)
  if (existing !== undefined) return existing
  return saveSessionSelection(sessionId, emptyGates())
}

/** 某会话当前门禁；没有快照时返回全关。 */
export async function sessionGatesOf(sessionId) {
  const snapshot = await readSessionSelection(sessionId)
  return normalizeGates(snapshot?.gates)
}

/**
 * 是否还有任意会话开着 ARS。
 * 命令是宿主级注册的，只要还有会话需要就不能注销。
 */
export async function anySessionWithArs() {
  const store = await load()
  return Object.values(store.sessions).some(snapshot => normalizeGates(snapshot?.gates).ars === true)
}
