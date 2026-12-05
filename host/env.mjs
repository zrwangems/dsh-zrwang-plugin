/**
 * 运行期转发：把 `python` / `bash` 指到本机可用的解释器与 Git Bash。
 *
 * ARS 技能的运行说明要求直接使用 `python` / `bash`。Windows 上系统 `bash`
 * 常常是 WSL 的 `bash.exe`（没装发行版时不可用），而 `python` 可能是应用商店
 * 占位程序。这里沿用插件原有的静态 shim（`host/shim/`），只把两个目标换成
 * 自动探测的结果；不再有「选择解释器」设置，也不注入任何密钥或技能配置。
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { delimiter, join, sep } from 'node:path'
import { PKG_DIR, stateRoot } from './config.mjs'
import { which } from './platform.mjs'

/** 随包分发的静态 shim 目录。 */
const SHIM_ROOT = join(PKG_DIR, 'host', 'shim')
const SHIM_DIRS = {
  python: join(SHIM_ROOT, 'python'),
  bash: join(SHIM_ROOT, 'bash'),
}

const MANAGED_KEYS = ['ZRWANG_SKILL_PYTHON', 'ZRWANG_GIT_BASH', 'PYTHONUTF8', 'PYTHONIOENCODING', 'ARS_VERIFICATION_CACHE_PATH']

let previous = null

function pathKey(env) {
  return Object.keys(env).find(key => key.toLowerCase() === 'path') ?? 'PATH'
}

function pathParts() {
  return String(process.env[pathKey(process.env)] ?? '').split(delimiter).filter(Boolean)
}

function setPathParts(parts) {
  process.env[pathKey(process.env)] = parts.join(delimiter)
}

function isShimPath(part) {
  return part === SHIM_ROOT || part.startsWith(`${SHIM_ROOT}${sep}`)
}

/** 找 Git Bash（Windows）或系统 bash；没有就返回 undefined。 */
export function resolveBash() {
  const explicit = String(process.env.ZRWANG_BASH ?? '').trim()
  if (explicit.length > 0 && existsSync(explicit)) return explicit
  if (process.platform === 'win32') {
    const programFiles = process.env.ProgramFiles ?? 'C:\\Program Files'
    const localAppData = process.env.LOCALAPPDATA ?? ''
    for (const candidate of [
      join(programFiles, 'Git', 'bin', 'bash.exe'),
      join(programFiles, 'Git', 'usr', 'bin', 'bash.exe'),
      ...(localAppData.length > 0 ? [join(localAppData, 'Programs', 'Git', 'bin', 'bash.exe')] : []),
    ]) {
      if (existsSync(candidate)) return candidate
    }
    return undefined
  }
  return which('bash')
}

/** 解释器能不能真的跑起来（应用商店占位程序会失败）。 */
function usablePython(path) {
  try {
    execFileSync(path, ['-c', 'print(1)'], {
      encoding: 'utf8',
      timeout: 5000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return true
  } catch {
    return false
  }
}

/**
 * 自动挑一个能用的 Python：PATH 上的 python / python3，再看常见安装目录。
 * 全部不可用时返回空串，`python` 保持系统原样解析。
 */
export function resolvePython() {
  const candidates = [
    which('python'),
    which('python3'),
    process.platform === 'win32'
      ? [
        join(process.env.USERPROFILE ?? '', 'anaconda3', 'python.exe'),
        join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Python', 'Python312', 'python.exe'),
      ]
      : ['/usr/bin/python3', '/usr/local/bin/python3'],
  ].flat()
  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || candidate.length === 0) continue
    if (!existsSync(candidate)) continue
    if (usablePython(candidate)) return candidate
  }
  return ''
}

/**
 * 把两个静态 shim 放到 PATH 前面，并写好转发目标与 ARS 缓存位置。
 * 幂等：重复调用不会叠加目录。
 */
export function applyShims() {
  if (previous === null) {
    previous = {
      PATH: process.env[pathKey(process.env)],
      values: Object.fromEntries(MANAGED_KEYS.map(key => [key, process.env[key]])),
    }
  }
  const dirs = []
  const python = resolvePython()
  if (python.length > 0) {
    process.env.ZRWANG_SKILL_PYTHON = python
    dirs.push(SHIM_DIRS.python)
  } else {
    delete process.env.ZRWANG_SKILL_PYTHON
  }
  const bash = resolveBash()
  if (bash !== undefined) {
    process.env.ZRWANG_GIT_BASH = bash
    dirs.push(SHIM_DIRS.bash)
  } else {
    delete process.env.ZRWANG_GIT_BASH
  }
  process.env.PYTHONUTF8 = '1'
  process.env.PYTHONIOENCODING = 'utf-8'
  // ARS 的引用核验缓存默认写到 ~/.cache/ars，这里改到插件自己的 state 下。
  process.env.ARS_VERIFICATION_CACHE_PATH = join(stateRoot(), 'ars', 'verification.db')
  setPathParts([...dirs, ...pathParts().filter(part => !isShimPath(part))])
  return { python, bash }
}

/** 卸载/禁用时把进程环境恢复成注入前的样子。 */
export function restoreShims() {
  if (previous === null) return
  if (previous.PATH === undefined) delete process.env[pathKey(process.env)]
  else process.env[pathKey(process.env)] = previous.PATH
  for (const key of MANAGED_KEYS) {
    const value = previous.values[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  previous = null
}
