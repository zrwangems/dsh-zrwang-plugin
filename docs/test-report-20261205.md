# dsh-zrwang-plugin 深度测试与设置页删除记录（2026-12-05）

> 历史记录：0.3.0 起 Windows MCP 组件已删除，本文里它的落点、21 个工具、`ControlStatus` 控制健康检查等描述只对 0.2.x 有效；0.3.0 的实测见 `docs/test-report-20261213.md`。

## 一、结论

- 插件三块功能（ARS 注入与命令、MATLAB MCP、Windows MCP）在 `dsh web`（web profile）上逐项实测通过；改动前后各测一轮，行为一致。
- 设置界面已整块删除：插件详情页不再有配置区，`/dsh-zrwang-plugin/settings` 的 GET/POST 均返回 404，profile 补丁里的 `config:` 不再被读取。
- 两个 MCP 服务器的落点改为写死在 `host/mcp-targets.mjs`，实测启动、连接、工具数、重启、控制健康都正常。
- 插件目录已清干净：`.agents/` 与旧 `AgentsDo/` 共 25 项（7.5 MB）移入回收站；扫描无 `*.bak/tmp/log`、无空目录。

## 二、环境

| 项 | 值 |
| --- | --- |
| 测试实例 | `dsh web --no-open`，web profile，`http://127.0.0.1:3080` |
| 插件版本 | 0.1.3（`file:D:/Projects/dsh-zrwang-plugin`，profile 里是副本） |
| 浏览器 | ego lite 0.6.4.31（Chromium） |
| 系统 | Windows 11 x64，node v24.22.3，pnpm 11.28.5 |
| MCP 落点 | `D:\AgentRelated\AgenticToolkits\v1\bin\matlab-mcp-server.exe`、`C:\Users\17745\.local\bin\windows-mcp.exe` |

## 三、测试结果

### 3.1 脚本级

| 命令 | 改动前 | 改动后 |
| --- | --- | --- |
| `npm run verify` | 通过 64 项 | 通过 68 项 |
| `npm run smoke` | 通过 76 项 | 通过 66 项 |
| `npm run smoke:ars` | 通过 25 项 0 失败 | 通过 25 项 0 失败 |
| `npm run verify:ars` | 通过 | 通过 |

`smoke` 项数下降是删掉了参数归一化、设置卡、`persistParams` 等 11 项设置相关断言，同时新增 6 项写死落点断言；覆盖面未缩小。

### 3.2 运行时（dsh web + ego lite）

| 项目 | 结果 |
| --- | --- |
| 侧栏页签 | 「My DSH」页签可打开，三行：学术研究（ARS）、MathWorks 组件、Windows MCP 组件；刷新按钮正常 |
| ARS 门禁 | 关：`0/5 未注入`；开：`5/5`，`/state` 返回 `injected=5`、`commandCount=16` |
| ARS 详情 | 点「详情」渲染用法文档（1897 字符），再点收起 |
| ARS 上游链接 | `↗` 走 `/open-url`，非 GitHub 地址返回 400「只允许打开 GitHub 仓库页面」 |
| MathWorks 组件 | 勾选/取消：`已启动（16 个工具）` ↔ `全局已启动`；服务器随后保持，符合宿主级生命周期设计 |
| Windows MCP 组件 | `已启动（21 个工具）` ↔ `全局已启动`；`ControlStatus` 探测 `ready`（刚连上是 `checking`，15 秒缓存） |
| 重启按钮 | 点「重启」后状态回到「启动中…」再回到「已启动」，`/health` 里 `connected` |
| 会话隔离 | 新建会话默认三关；`POST /session` 只翻 ARS 时 `gates.ars=true`，别的项目不变；事件写 `gates-changed` + `mcp-tools-mask` |
| 设置接口 | 改动前：`GET /settings` 200（一张卡两字段）、未知卡片 400；改动后：GET/POST 均 404 |
| 插件详情页 | 改动前：底部有「MCP 路径」两个输入框；改动后：没有设置区，页面里只有搜索框 |
| 健康检查 | `/health` 返回写死落点、两个服务器状态、16 个 ARS 命令、最近事件；不再有 `warnings` 字段 |
| 残留 config | 保留旧 `config:` 时日志出现 `stale-config-ignored: {keys:["mcp"]}`；删除后重启不再出现 |
| 运行期目录 | 只在 `$DSH_HOME/storages/zrwang-plugin-state/` 下产生 `session-selection.json`、`events.jsonl`、`ars/`；插件包内无 `cache/` |

## 四、发现的问题与处理

1. **设置页与两个路径参数**（按要求处理）：整块删除，路径写死。
2. **web profile 里装的是插件副本，不是联接**：pnpm 对 `file:` 依赖不做链接，改完源码重启 `dsh web` 不生效。这次用 `robocopy /MIR` 把源码镜像进 `node_modules/dsh-zrwang-plugin` 后生效。以后升级插件必须重新安装或重新镜像，否则测的还是老代码。
3. **客户端重复应用（未修，日志噪声）**：每次页面加载 `tab-registered` 会记 5~6 次、`client-apply` 2 次。界面上只有一个 My DSH 页签（better-sidebar 按 id 去重），功能无影响；改动前后一致，不是本次引入。
4. **重启不能看 `control.generation`**：windows-mcp 换实例后 generation 从 1 重新计数，重启前后都是 1，判断重启成功要看 `state` 从「启动中」回到「已启动」。
5. **`/health` 只回最近 10 条事件**：排查长流程时要直接读 `events.jsonl`（上限 512 KiB，超出截断成最后 200 行）。

## 五、本次改动

新增：

- `host/mcp-targets.mjs`：唯一允许出现本机绝对路径的模块，导出 MATLAB 根目录、可执行文件、两个工具扩展与 Windows 可执行文件。

删除：

- 设置界面：`client/settings.mjs`、`client/page.mjs`（插件详情页配置区）、`host/settings.mjs`（设置卡与保存逻辑）。
- 参数链路：`host/params.mjs`、`host/object.mjs`、`host/runtime.mjs`。
- 路由：`GET/POST /dsh-zrwang-plugin/settings`。
- 样式：`.zr-page/.zr-list/.zr-card*/.zr-field*/.zr-input*/.zr-check-result/.zr-save-row/.zr-saved/.zr-dirty/.zr-btn-primary` 等设置页专用规则。

修改：

- `host/mcp.mjs`：注册条目、`wantOf`、`fileProblemOf`、`componentViews` 去掉 `params` 形参；「未配置路径」改为「未安装」；删除 `checkMcp`、`matlabHint`、`entryOf`。
- `host/index.mjs`：不再建 runtime，直接 `applyShims()` 并用 effect 还原；启动对账只用门禁；对残留 `config` 记 `stale-config-ignored`。
- `host/routes.mjs`、`host/session-components.mjs`、`host/tool-restrictions.mjs`、`host/skill-provider.mjs`：同步去掉参数。
- `client/entry.mjs`：删掉 `plugins.bundle.config` 注册；`client/api.mjs`、`client/style.mjs`、`client/components.mjs`：同步精简与文案。
- `cordis.patch.yml`：不再写 `config`。
- `README.md`、`docs/mcp-components.md`、`SKILL-ADAPTATIONS.md`：删设置章节，说明写死落点与换机改法。
- `scripts/verify.mjs`、`scripts/smoke-host.mjs`：断言同步（本机路径只允许出现在 `mcp-targets.mjs`）。

profile（仅 web，测试用）：

- `C:\Users\17745\.dsh\profiles\web\cordis.patch.yml`：删掉插件条目的 `config:` 段；备份在 `AgentsDo/web-profile-backup-20261205-192813/`。
- `C:\Users\17745\.dsh\profiles\web\node_modules\dsh-zrwang-plugin`：镜像为当前源码。
- `desktop` profile 未改动。

## 六、清理记录（全部进回收站）

| 目标 | 规模 |
| --- | --- |
| `.agents/`（2026-11-16 遗留的 ppt-master 项目） | 17 个文件，0.3 MB |
| `AgentsDo/` 下 15 个旧证据目录、8 个一次性脚本、`upstream-skills.json`、旧 profile 备份 | 72 个文件，7.2 MB |

保留：`AgentsDo/ego-test-20261205-1930/`（本次测试脚本与截图，0.12 MB）、`AgentsDo/web-profile-backup-20261205-192813/`（web profile 配置备份）。

## 七、遗留事项

- git 里仍有 20064 个**已暂存**的 `vendor/`、`skills/` 删除未提交；本次没有动它们。
- `client/components.mjs`、`client/icon.mjs` 仍是未跟踪文件，需要时 `git add`。
- 测试时新建的会话「新会话」（web profile）没有删除，可在会话菜单里归档。
- 插件目录里的 `lib/client.js` 是构建产物（随包分发），每次改 `client/*.mjs` 后要跑 `npm run build`。

## 八、后续：已从 web profile 卸载（2026-12-05 晚）

按要求把插件从 `dsh web` 删干净了，详见当次会话记录：

- 依赖、`dsh.profile.bundles` 条目、`pnpm-lock` 记录、`node_modules/dsh-zrwang-plugin` 副本：已移除（`dsh plugin --profile web remove dsh-zrwang-plugin`）。
- `$DSH_HOME/storages/zrwang-plugin-state/`（会话门禁快照、事件日志）：已进回收站。
- `profiles/web/.plugin-manager/logs/`（全为空日志）：已进回收站。
- 浏览器侧栏里的旧「My DSH」页签状态（localStorage）：已清。
- 备份：`AgentsDo/uninstall-web-20261205/`（package.json、补丁、lock、运行态数据）。
- 实测：卸载后重启 `dsh web` 正常，`/dsh-zrwang-plugin/health` 返回 404，右侧栏没有 My DSH 入口。
- 保留：源码仓库 `D:\Projects\dsh-zrwang-plugin`、工作区名为 `dsh-zrwang-plugin` 的会话历史（属用户数据，不是插件残留）。
