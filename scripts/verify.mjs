#!/usr/bin/env node
/**
 * 全量自检：包清单、ARS 实体、宿主语法与装配、客户端产物、配置单一来源、仓库卫生。
 *
 * 只读：不改仓库里的任何文件，也不要求本机已经装过插件。
 * 任一项失败退出码 1。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { frontValue } from '../host/skill-md.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const passed = []
const problems = []

function check(name, ok, detail) {
  if (ok) {
    passed.push(name)
    return true
  }
  problems.push(`${name}${detail === undefined ? '' : `：${detail}`}`)
  return false
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

function walkFiles(dir, filter, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'cache' || entry.name === 'projects') continue
      walkFiles(full, filter, out)
    } else if (filter(full)) {
      out.push(full)
    }
  }
  return out
}

// ---- 1 包清单 ----
const pkg = readJson(join(ROOT, 'package.json'))
check('package.name', pkg.name === 'dsh-zrwang-plugin')
check('package.main 存在', typeof pkg.main === 'string' && existsSync(join(ROOT, pkg.main)))
check('exports["./client"]', pkg.exports?.['./client'] === './lib/client.js')
check('不再导出 locale', pkg.exports?.['./locale/*.json'] === undefined)
check('dsh.bundle.patch', pkg.dsh?.bundle?.patch === './cordis.patch.yml')
check('dsh.client.platform=web', pkg.dsh?.client?.platform === 'web')
check('dsh.client.inject 含 better-sidebar', (pkg.dsh?.client?.inject ?? []).includes('dsh-better-sidebar'))
check('不再声明 better-sidebar 运行时依赖', pkg.dependencies?.['dsh-better-sidebar'] === undefined, pkg.dependencies?.['dsh-better-sidebar'])
check('dsh.engines.dsh 已适配最新 rc', typeof pkg.dsh?.engines?.dsh === 'string' && pkg.dsh.engines.dsh.includes('0.3.0-rc.1'), pkg.dsh?.engines?.dsh)
const packaged = pkg.files ?? []
check('打包 ARS/宿主/客户端/脚本/文档', ['host', 'client', 'lib', 'ars', 'catalog', 'scripts', 'docs', 'icon.svg', 'cordis.patch.yml', 'README.md', 'SKILL-ADAPTATIONS.md'].every(item => packaged.includes(item)))
check('不再打包 skills/mathworks/vendor/locale', ['skills', 'mathworks', 'vendor', 'locale'].every(item => !packaged.includes(item)))
check('技能实体与 MATLAB 工具包已删除', ['skills', 'mathworks', 'vendor', 'locale'].every(item => !existsSync(join(ROOT, item))))
check('旧宿主模块已删除', ['catalog.mjs', 'selection.mjs', 'presets.mjs', 'workspaces.mjs', 'ui-state.mjs', 'skill-doc.mjs', 'python.mjs', 'gates.mjs', 'migrate.mjs'].every(name => !existsSync(join(ROOT, 'host', name))))
check('旧脚本已删除', ['vendor-skills.mjs', 'gen-catalog.mjs', 'gen-skill-details.mjs', 'audit-skill-config.mjs', 'audit-upstreams.mjs', 'firecrawl-shim.mjs', 'smoke-routes.mjs'].every(name => !existsSync(join(ROOT, 'scripts', name))))
check('不再带 Python 钩子与 firecrawl 转发', !existsSync(join(ROOT, 'host', 'pysite')) && !existsSync(join(ROOT, 'host', 'shim', 'firecrawl')))
check('bash/python 转发脚本随包', ['bash/bash', 'bash/bash.cmd', 'python/python', 'python/python.cmd'].every(name => existsSync(join(ROOT, 'host', 'shim', name))))

// 可分发性：只有本机落点模块可以写死作者机器上的绝对路径
const TARGETS_FILE = join(ROOT, 'host', 'mcp-targets.mjs')
const sourceFiles = [
  ...walkFiles(join(ROOT, 'host'), file => file.endsWith('.mjs')),
  ...walkFiles(join(ROOT, 'client'), file => file.endsWith('.mjs')),
  ...walkFiles(join(ROOT, 'scripts'), file => file.endsWith('.mjs') && !file.endsWith('verify.mjs')),
]
const localPathHits = sourceFiles
  .filter(file => file !== TARGETS_FILE)
  .filter(file => /AgentRelated|[A-Za-z]:\\\\Users\\\\[^\\\\/'"\s]+/i.test(readFileSync(file, 'utf8')))
check('本机落点只写在 host/mcp-targets.mjs', localPathHits.length === 0, localPathHits.map(file => file.slice(ROOT.length + 1)).join(', '))
check('本机落点模块只剩 MATLAB 一条固定路径', /AgenticToolkits/.test(readFileSync(TARGETS_FILE, 'utf8'))
  && !/windows-mcp\.exe|WINDOWS_EXE/.test(readFileSync(TARGETS_FILE, 'utf8')))

// ---- 2 补丁（包补丁不带设置）----
const packagePatch = readFileSync(join(ROOT, 'cordis.patch.yml'), 'utf8')
check('包补丁插入本插件行', packagePatch.includes('id: dsh-zrwang-plugin') && packagePatch.includes("name: 'dsh-zrwang-plugin'"))
check('包补丁不带设置与密钥', !/apiKey|api_key|secret|token/i.test(packagePatch) && !packagePatch.includes('configDir'))
check('包补丁不再提技能实体', !packagePatch.includes('skills/'))
// 回归守卫：补丁里再插一条 dsh-better-sidebar 行会与它自带的双挂守卫互读 disabled 递归爆栈
check('包补丁不再插入 better-sidebar', !/^\s*name:\s*['"]?dsh-better-sidebar/m.test(packagePatch))

// ---- 3 ARS 实体 ----
const arsManifest = readJson(join(ROOT, 'catalog', 'ars.json'))
const arsSkillNames = new Set((arsManifest.skills ?? []).map(skill => skill.name))
check('ARS 清单 5 技能', (arsManifest.skills ?? []).length === 5, String((arsManifest.skills ?? []).length))
check('ARS 清单 16 命令', (arsManifest.commands ?? []).length === 16, String((arsManifest.commands ?? []).length))
check('ARS 上游 pin 完整', typeof arsManifest.upstream === 'string' && /^[0-9a-f]{40}$/.test(String(arsManifest.upstreamSha)) && typeof arsManifest.upstreamVersion === 'string')
const arsProblems = []
for (const skill of arsManifest.skills ?? []) {
  const base = join(ROOT, ...String(skill.dir).split('/').filter(Boolean))
  const skillFile = join(base, 'SKILL.md')
  if (!existsSync(skillFile)) {
    arsProblems.push(`${skill.name}: 缺 SKILL.md`)
    continue
  }
  if (frontValue(readFileSync(skillFile, 'utf8'), 'name') !== skill.name) arsProblems.push(`${skill.name}: frontmatter name 不一致`)
  for (const rel of ['_shared/MODE_REGISTRY.md', '_shared/dsh-runtime.md', 'scripts/ars_phase_scope_manifest.json']) {
    if (!existsSync(join(base, ...rel.split('/')))) arsProblems.push(`${skill.name}: 缺 ${rel}`)
  }
}
check('ARS 技能目录自足', arsProblems.length === 0, arsProblems.slice(0, 5).join('；'))
const commandProblems = (arsManifest.commands ?? []).filter(command => !existsSync(join(ROOT, ...String(command.source).split('/')))).map(command => command.name)
check('ARS 16 个命令源文件齐全', commandProblems.length === 0, commandProblems.join(', '))
const phaseScopeTexts = [...arsSkillNames]
  .map(name => join(ROOT, 'ars', 'skills', name, 'scripts', 'ars_phase_scope_manifest.json'))
  .filter(existsSync)
  .map(file => readFileSync(file, 'utf8'))
check('ARS 写作用域清单五份一致', phaseScopeTexts.length === arsSkillNames.size && new Set(phaseScopeTexts).size === 1, `${phaseScopeTexts.length}/${arsSkillNames.size}`)
check('ARS 写作用域清单含 23 个单阶段角色', (() => {
  if (phaseScopeTexts.length === 0) return false
  try {
    return Object.keys(JSON.parse(phaseScopeTexts[0]).agents ?? {}).length === 23
  } catch {
    return false
  }
})())
check('ARS 许可是 CC-BY-NC', existsSync(join(ROOT, 'ars', 'LICENSE'))
  && /NonCommercial|CC BY-NC|Attribution-NonCommercial/i.test(readFileSync(join(ROOT, 'ars', 'LICENSE'), 'utf8')))
check('ARS NOTICE 随包', existsSync(join(ROOT, 'ars', 'NOTICE.md')))
check('ARS 用法文档存在', existsSync(join(ROOT, 'docs', 'ars-usage.md')))

// ---- 4 宿主装配 ----
const requiredHost = [
  'index.mjs', 'routes.mjs', 'config.mjs', 'paths.mjs', 'platform.mjs',
  'mcp-targets.mjs', 'state.mjs', 'env.mjs', 'mcp.mjs', 'ars.mjs',
  'ars-commands.mjs', 'ars-write-scope.mjs', 'write-targets.mjs', 'path-utils.mjs',
  'skill-provider.mjs', 'session-selection.mjs', 'session-components.mjs',
  'tool-restrictions.mjs', 'legacy-links.mjs', 'skill-guard.mjs', 'skill-md.mjs', 'project.mjs',
]
const missingHost = requiredHost.filter(name => !existsSync(join(ROOT, 'host', name)))
check('宿主模块齐全', missingHost.length === 0, missingHost.join(', '))
const removedHost = ['params.mjs', 'settings.mjs', 'object.mjs', 'runtime.mjs']
check('设置页相关宿主模块已删除', removedHost.every(name => !existsSync(join(ROOT, 'host', name))), removedHost.join(', '))
const syntaxFiles = [...walkFiles(join(ROOT, 'host'), file => file.endsWith('.mjs')), ...walkFiles(join(ROOT, 'scripts'), file => file.endsWith('.mjs'))]
const syntaxErrors = []
for (const file of syntaxFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' })
  } catch (error) {
    syntaxErrors.push(`${file.slice(ROOT.length + 1)}：${String(error.stderr ?? error.message).slice(0, 200)}`)
  }
}
check('宿主/脚本语法', syntaxErrors.length === 0, syntaxErrors.join('；'))

const hostText = walkFiles(join(ROOT, 'host'), file => file.endsWith('.mjs')).map(file => readFileSync(file, 'utf8')).join('\n')
check('宿主不再 import 已删模块', !/from '\.\/(catalog|selection|presets|workspaces|ui-state|skill-doc|python|gates|migrate)\.mjs'/.test(hostText))
check('宿主不再引用技能目录与凭据服务', !hostText.includes('SKILLS_DIR') && !hostText.includes("get('credentials')") && !hostText.includes('shellEnv'))
check('运行期数据只写 DSH storages', hostText.includes("'storages'") && hostText.includes('zrwang-plugin-state'))
check('插件包内不再有 cache 目录', !existsSync(join(ROOT, 'cache')))
check('MCP 落点来自写死模块', hostText.includes('mcp-targets.mjs') && hostText.includes('MATLAB_EXE') && !hostText.includes('WINDOWS_EXE'))
check('Windows MCP 已从宿主删除', !/windows-mcp|ControlStatus|resolveWindowsEntry/.test(hostText))
check('宿主不再读写插件配置', !hostText.includes('configEditor') && !hostText.includes('persistParams') && !hostText.includes('/settings'))
check('MCP 自愈走官方状态事件与重启', hostText.includes('mcp-manager/status') && hostText.includes('mcp.restart') && hostText.includes('RECOVER_DELAYS_MS'))
check('ARS 写作用域护栏挂在 tools/pre-execute', readFileSync(join(ROOT, 'host', 'index.mjs'), 'utf8').includes('installArsWriteScopeGuard')
  && readFileSync(join(ROOT, 'host', 'ars-write-scope.mjs'), 'utf8').includes("'tools/pre-execute'"))
check('ARS 文件护栏覆盖 apply_patch', readFileSync(join(ROOT, 'host', 'skill-guard.mjs'), 'utf8').includes('writeTargets'))

// ---- 5 没有设置页与配置项 ----
const clientSources = walkFiles(join(ROOT, 'client'), file => file.endsWith('.mjs')).map(file => readFileSync(file, 'utf8')).join('\n')
check('客户端源码没有设置视图', !clientSources.includes('ZrSettingsView') && !clientSources.includes('/settings') && !clientSources.includes('zr-input'))
check('客户端源码不再注册插件配置页', !clientSources.includes('plugins.bundle.config') && !clientSources.includes('ZrBundleConfig'))
check('客户端不再有设置页专用样式', !clientSources.includes('zr-card') && !clientSources.includes('zr-save-row'))
check('宿主对外没有设置接口', !hostText.includes("'GET /settings'") && !hostText.includes("'POST /settings'"))

// ---- 6 客户端产物 ----
const clientFile = join(ROOT, 'lib', 'client.js')
if (check('lib/client.js 存在', existsSync(clientFile))) {
  const client = readFileSync(clientFile, 'utf8')
  check('client 包 id', client.includes("id: 'dsh-zrwang-plugin'"))
  check('client 注册右侧栏页签', client.includes('registerTab'))
  check('client 含三区块视图', client.includes('function ZrComponentsView') && client.includes('ZrArsRow') && client.includes('ZrComponentRow'))
  check('client 显示重连与自动恢复', client.includes('重连中') && client.includes('自动恢复'))
  check('client 版本号与 package.json 一致', client.includes(`ZR_VERSION = '${pkg.version}'`))
  check('client 不再含技能树与预设条', !client.includes('zr-presets') && !client.includes('ZrNodeRow'))
  check('client 产物不再含设置视图与接口', !client.includes('ZrSettingsView') && !client.includes('/settings') && !client.includes('plugins.bundle.config'))
  check('client 无 import/export', !/^\s*(import|export)\s/m.test(client))
  let clientSyntax = ''
  try {
    execFileSync(process.execPath, ['--check', clientFile], { stdio: 'pipe' })
  } catch (error) {
    clientSyntax = String(error.stderr ?? error.message).slice(0, 300)
  }
  check('client 语法可解析', clientSyntax.length === 0, clientSyntax)
}

// ---- 7 忽略与密钥 ----
const gitignore = readFileSync(join(ROOT, '.gitignore'), 'utf8')
check('.gitignore 忽略 .env/state/projects/cache', ['**/.env', 'state/', '**/projects/', 'cache/'].every(item => gitignore.includes(item)))
const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n').filter(Boolean)
const secretHits = []
for (const name of tracked) {
  if (!/\.(md|json|mjs|js|py|ya?ml|toml|txt|sh|ps1|cmd)$/.test(name)) continue
  const full = join(ROOT, name)
  if (!existsSync(full) || statSync(full).size > 2 * 1024 * 1024) continue
  const text = readFileSync(full, 'utf8')
  if (/(?<![A-Za-z0-9])sk-[A-Za-z0-9]{20,}/.test(text) || /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text)) secretHits.push(name)
}
check('版本库内没有疑似密钥', secretHits.length === 0, secretHits.slice(0, 5).join(', '))
const absoluteHits = tracked
  .filter(name => name !== 'host/mcp-targets.mjs')
  .filter(name => /\.(mjs|js|py)$/.test(name) && existsSync(join(ROOT, name)) && /[A-Za-z]:\\\\Users\\\\[^\\\\/'"\s]+/.test(readFileSync(join(ROOT, name), 'utf8')))
check('版本库源码不含本机绝对路径', absoluteHits.length === 0, absoluteHits.slice(0, 5).join(', '))
const strayConfig = walkFiles(join(ROOT, 'ars'), file => ['.env', '.env.example', 'config.yaml', 'settings.json', 'credentials.json'].includes(file.split(/[\\/]/).pop()))
check('ARS 目录没有自带配置/凭据文件', strayConfig.length === 0, strayConfig.slice(0, 5).join(', '))

// ---- 8 文档 ----
check('README 存在', existsSync(join(ROOT, 'README.md')))
check('SKILL-ADAPTATIONS.md 存在', existsSync(join(ROOT, 'SKILL-ADAPTATIONS.md')))
const readme = existsSync(join(ROOT, 'README.md')) ? readFileSync(join(ROOT, 'README.md'), 'utf8') : ''
check('README 说明两块功能', readme.includes('ARS') && readme.includes('matlab-mcp') && !readme.includes('windows-mcp'))
check('README 说明 MATLAB 工具包目录与两个扩展文件', readme.includes('AgenticToolkits') && readme.includes('matlab-mcp-server.exe') && readme.includes('tools.json'))
check('README 不再描述技能树', !readme.includes('329') && !readme.includes('三组组织成目录树'))
const mcpDoc = existsSync(join(ROOT, 'docs', 'mcp-components.md')) ? readFileSync(join(ROOT, 'docs', 'mcp-components.md'), 'utf8') : ''
check('MCP 文档说明落点写死、无设置页', mcpDoc.includes('mcp-targets.mjs') && mcpDoc.includes('没有设置页'))

// ---- 9 ARS 对齐审计 ----
if (existsSync(join(ROOT, 'scripts', 'audit-ars-alignment.mjs'))) {
  try {
    execFileSync(process.execPath, [join(ROOT, 'scripts', 'audit-ars-alignment.mjs')], { cwd: ROOT, stdio: 'pipe' })
    check('ARS 对齐审计通过', true)
  } catch (error) {
    const message = String(error?.message ?? error)
    const stdout = String(error?.stdout ?? '')
    check('ARS 对齐审计通过', false, `${message.slice(0, 200)} | stdout 末尾：${stdout.slice(-200)}`)
  }
}

// ---- 输出 ----
process.stdout.write(`通过 ${passed.length} 项\n`)
if (problems.length > 0) {
  process.stdout.write(`失败 ${problems.length} 项\n`)
  for (const item of problems) process.stdout.write(`- ${item}\n`)
  process.exit(1)
}
