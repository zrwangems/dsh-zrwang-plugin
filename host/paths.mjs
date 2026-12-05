/**
 * 插件的持久化路径。
 *
 * 运行期状态放在 DSH 自己的持久化根下的一块独立目录里，插件包内不产生 `cache/`：
 *
 *   <DSH_HOME>/storages/zrwang-plugin-state/
 *   ├── session-selection.json   会话门禁快照
 *   ├── events.jsonl             运行事件日志
 *   └── ars/                     ARS 脚本按注入路径建的核验缓存（按需出现）
 *
 * `$DSH_HOME/storages` 是 DSH 自带 storage-json 后端的 root，所以插件升级不会
 * 把它删掉；插件安装目录只保留插件本体。
 */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'

/** 插件安装目录（本文件在 host/ 下）。 */
export const PKG_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** 插件 id，用于日志与凭据作用域名。 */
export const PLUGIN_ID = 'dsh-zrwang-plugin'

/** 运行期状态目录名（直接挂在 storages 下，不再套插件名与 state/ 两层）。 */
const STATE_DIR_NAME = 'zrwang-plugin-state'

let storageOverride = ''

/** 只给测试用：把持久化根换到临时目录，避免污染真实的 .dsh。 */
export function setStorageRootForTests(dir) {
  storageOverride = typeof dir === 'string' && dir.length > 0 ? resolve(dir) : ''
}

function homedirPath() {
  return process.env.HOME ?? process.env.USERPROFILE ?? homedir()
}

/** DSH 家目录：DSH_HOME 优先，否则 ~/.dsh。 */
export function dshHome() {
  const value = process.env.DSH_HOME
  return typeof value === 'string' && value.trim().length > 0 ? resolve(value.trim()) : join(homedirPath(), '.dsh')
}

/** 运行期状态根。 */
export function storageRoot() {
  return storageOverride.length > 0 ? storageOverride : join(dshHome(), 'storages', STATE_DIR_NAME)
}

/** 状态文件目录：与运行期状态根是同一层，不再有 state/ 子目录。 */
export function stateRoot() {
  return storageRoot()
}

/** 旧位置：插件包内 cache/（升级时一次性迁移，之后不再创建）。 */
export function legacyCacheRoot() {
  return join(PKG_DIR, 'cache')
}

export function ensureDirSync(dir, mode = 0o700) {
  mkdirSync(dir, { recursive: true, mode })
  return dir
}

/**
 * 把旧版插件包里的 cache/ 搬到运行期状态根下，然后删掉旧目录。
 * 目标已有同名文件时不覆盖，失败就保持原样，避免丢数据。
 * @returns {boolean} 是否发生了迁移
 */
export function migrateLegacyCacheSync() {
  const legacy = resolve(legacyCacheRoot())
  const target = resolve(storageRoot())
  if (legacy === target || !existsSync(legacy)) return false
  try {
    mkdirSync(target, { recursive: true, mode: 0o700 })
    cpSync(legacy, target, { recursive: true, force: false, errorOnExist: false })
    rmSync(legacy, { recursive: true, force: true })
    return true
  } catch {
    return false
  }
}

/** 装配早期需要的目录。 */
export function ensureStorageSync() {
  migrateLegacyCacheSync()
  ensureDirSync(storageRoot())
  return storageRoot()
}
