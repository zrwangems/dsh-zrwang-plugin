/**
 * 固定路径与常量。所有路径都从包根推出来，运行期目录统一走 paths.mjs。
 *
 * 本插件只保留三块：ARS 组件、MATLAB MCP、Windows MCP。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PKG_DIR } from './paths.mjs'

export { PKG_DIR, storageRoot, stateRoot } from './paths.mjs'

/** ARS 功能区块根（技能实体、命令入口、许可）。 */
export const ARS_DIR = join(PKG_DIR, 'ars')

/** ARS 清单：技能、命令、上游 pin 与用法文档位置。 */
export const ARS_MANIFEST_FILE = join(PKG_DIR, 'catalog', 'ars.json')

/** HTTP 路由前缀。 */
export const ROUTE_PREFIX = '/dsh-zrwang-plugin'

const pkg = JSON.parse(readFileSync(join(PKG_DIR, 'package.json'), 'utf8'))

/** 版本号只认 package.json，避免两处漂移。 */
export const VERSION = pkg.version
