/**
 * 旧版本用 <项目根>/.agents/skills 下的目录联接注入技能。
 *
 * 技能树已从插件移除；这里在每个项目第一次被本插件看到时，把仍指向插件内
 * `ars/` 或旧 `skills/` 的联接摘掉，避免 DSH 的文件系统技能发现继续列出
 * 已经被删掉的技能。只删除指向插件目录的链接/联接，不碰用户自己的目录。
 *
 * 旧联接的目标可能已经不存在（skills/ 被移除后会变成悬空链接），所以先看
 * readlink 的原始目标，再退回 realpath。
 */
import { existsSync, lstatSync, readdirSync, readlinkSync, realpathSync, rmdirSync, unlinkSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { ARS_DIR, PKG_DIR } from './config.mjs'

const LEGACY_ROOTS = [join(PKG_DIR, 'skills'), ARS_DIR]
const cleaned = new Set()

function insideRoot(root, target) {
  const rel = relative(resolve(root), resolve(target))
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

function linkTarget(path) {
  try {
    if (lstatSync(path).isSymbolicLink()) {
      const raw = readlinkSync(path)
      return isAbsolute(raw) ? raw : resolve(dirname(path), raw)
    }
  } catch {
    // 不是链接，继续用 realpath 判断
  }
  try {
    return realpathSync.native(path)
  } catch {
    return undefined
  }
}

function isPluginPath(target) {
  return target !== undefined && LEGACY_ROOTS.some(root => insideRoot(root, target))
}

function removeLink(path) {
  try {
    if (lstatSync(path).isDirectory() && !lstatSync(path).isSymbolicLink()) return false
    unlinkSync(path)
    return true
  } catch {
    try {
      rmdirSync(path)
      return true
    } catch {
      return false
    }
  }
}

/** 清理一个项目里的旧联接；每个项目每个进程只扫一次。 */
export function cleanupLegacyLinks(projectRoot) {
  if (typeof projectRoot !== 'string' || projectRoot.length === 0 || cleaned.has(projectRoot)) return 0
  cleaned.add(projectRoot)
  const dir = join(projectRoot, '.agents', 'skills')
  if (!existsSync(dir)) return 0
  let removed = 0
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      // 悬空联接的 dirent 可能报成普通文件/目录，按名字逐条判断。
      if (!isPluginPath(linkTarget(full))) continue
      if (removeLink(full)) removed += 1
    }
    for (const path of [dir, join(projectRoot, '.agents')]) {
      try {
        if (readdirSync(path).length === 0) rmdirSync(path)
      } catch {
        // 目录非空或已被删除
      }
    }
  } catch {
    // 权限不足时保留旧链接，不影响本次技能列表
  }
  return removed
}
