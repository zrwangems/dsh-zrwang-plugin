/**
 * 平台差异集中在这里，业务代码不再直接出现 explorer.exe / where.exe。
 *
 * 全部函数都不抛错：探测失败按“没找到”返回，由调用方决定展示文案。
 */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

export const isWindows = process.platform === 'win32'

function read(command, args, timeout = 10_000) {
  try {
    return execFileSync(command, args, {
      encoding: 'utf8',
      timeout,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

/** Windows 上可直接被 CreateProcess 执行的后缀（按 PATHEXT）。 */
const EXECUTABLE_EXT = /\.(?:exe|cmd|bat|com)$/i

/**
 * PATH 里是否有一个可执行命令；返回第一个绝对路径。
 *
 * Windows 的 npm 全局目录同时有无后缀脚本与 `.cmd`，where.exe 会把无后缀的
 * 那个排在最前；直接返回它会让 execFileSync 失败，所以优先挑 PATHEXT 里的后缀。
 */
export function which(name) {
  if (typeof name !== 'string' || name.trim().length === 0) return undefined
  const command = isWindows ? 'where.exe' : 'which'
  const output = read(command, [name])
  const lines = output.split(/\r?\n/).map(line => line.trim()).filter(line => line.length > 0)
  const first = isWindows
    ? (lines.find(line => EXECUTABLE_EXT.test(line)) ?? lines[0])
    : lines[0]
  return first !== undefined && existsSync(first) ? first : undefined
}

function quoteCmdArgument(value) {
  const text = String(value)
  return /[\s"&|<>^]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * 带 UTF-8 输出的同步命令调用。
 *
 * Windows 上 `.cmd` / `.bat` 不能交给 CreateProcess 直接执行，必须经 `cmd.exe /c`
 * 转一层；`.exe` 与 POSIX 命令照常直调。
 */
export function execFileText(command, args = [], options = {}) {
  const base = { encoding: 'utf8', windowsHide: true, ...options }
  if (isWindows && /\.(?:cmd|bat)$/i.test(command)) {
    const comspec = process.env.ComSpec ?? 'cmd.exe'
    const line = [quoteCmdArgument(command), ...args.map(quoteCmdArgument)].join(' ')
    // cmd /s /c 的惯例：整条命令再包一层引号（`cmd /c ""C:\a b\x.cmd" arg"`）。
    return execFileSync(comspec, ['/d', '/s', '/c', `"${line}"`], { ...base, windowsVerbatimArguments: true })
  }
  return execFileSync(command, args, base)
}

/** 用系统默认程序打开一个路径；返回是否成功发起。 */
export function openPath(path) {
  try {
    if (isWindows) return spawnDetached('explorer.exe', [path])
    return spawnDetached(process.platform === 'darwin' ? 'open' : 'xdg-open', [path])
  } catch {
    return false
  }
}

function spawnDetached(command, args) {
  try {
    const child = spawn(command, args, { detached: true, stdio: 'ignore' })
    child.unref()
    return true
  } catch {
    return false
  }
}
