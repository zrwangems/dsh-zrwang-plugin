# dsh-zrwang-plugin 0.2.2 适配 DSH 0.3.0-rc.1 实测记录（2026-12-13）

## 一、结论

- 插件已适配当前最新 rc（`0.3.0-rc.1`），并在隔离的 `dsh web` 实例里逐项实测通过：右侧栏页签、两行开关、ARS 16 条命令、MATLAB MCP 真实启动（16 个工具）、按会话工具的掩码、刷新后按会话保持。
- 两条入口都验证过：没装 `dsh-better-sidebar` 时退回 DSH 原生右侧栏页签；装了 `dsh-better-sidebar@0.34.0` 时注册为它的页签。
- Windows MCP 组件已整块删除（代码、界面、自检、冒烟、文档），只剩 ARS 与 MATLAB MCP 两块。
- 桌面 profile 已安装 `0.2.2` 并启用；同时停用了它原来的静态 `mcp-matlab` 行，否则 `mcpManager.register('matlab')` 会因重名被拒。

## 二、根因

插件在 desktop profile 里此前是 `enabled: false`，宿主启动也不写 `host-applied`：不是代码崩，而是被版本门禁拒载。`dsh.engines.dsh` 原来是 `">=0.2.2-rc.2"`，按 semver 的预发布规则，它**不接受** `0.3.0-rc.1`（只有比较器同 major.minor.patch 且带预发布时才放行）。用 DSH 自带 semver 实测：`0.3.0-rc.1` 对 `>=0.2.2-rc.2` 结果是 `REJECT`。

同时发现的 0.3.0 服务面漂移：

| 0.2.x 写法 | 0.3.0 现状 | 处理 |
| --- | --- | --- |
| `ctx.tools.definitions()` | 已移除，新面 `getAll(scope?)` | `host/tool-restrictions.mjs` 已改 |
| `ctx.tools.executable(name)` | 已移除 | 随 Windows MCP 的 `ControlStatus` 探测一起删除 |
| `connection.requestRejection(req)` | 不在 `connection` 服务里 | `host/routes.mjs` 用本地同源栅栏兜底（已有逻辑） |

其余用到的面（`mcpManager.register/restart/probe/list`、`mcp-manager/status`、`skills.registerProvider`、`commands.register`、`tools.restrict/guard`、`tools/pre-execute`、`agent/created` + `agent.ctx`、`webServer.register`、客户端 `__ModuleLoader__.load` 与 `{inject,apply}`、`sidebarRightTabs`/`sidebar.right.pane.tab`、`ctx.betterSidebar.registerTab`）在 0.3.0-rc.1 上保持兼容。

## 三、环境

| 项 | 值 |
| --- | --- |
| DSH | 0.3.0-rc.1（desktop profile 运行版本，`Runtime.getVersion` 实测） |
| 测试实例 | `dsh --profile web --no-open --port 3096`，隔离 `DSH_HOME=AgentsDo/web-test/home` |
| 插件 | `dsh-zrwang-plugin-0.2.2.tgz`（tgz 安装，不用 junction） |
| 浏览器 | ego lite 0.6.4.33（Chromium） |
| npm/pnpm | node 24.22.3 / pnpm 11.28.5 |

## 四、实测结果

### 4.1 原生右侧栏回退路径（web profile 只有 base + web-app）

| 项 | 结果 |
| --- | --- |
| 插件加载 | `events.jsonl` 记录 `host-applied {"version":"0.2.2"}`、`ars-guard-applied`；`/health` 的 `version` 也是 `0.2.2` |
| 页签 | 右侧栏出现「My DSH」，描述「按会话开关 ARS 与 MATLAB MCP 组件」，事件 `native-tab-registered` |
| 面板 | 只有两行：学术研究（ARS）、MathWorks 组件；不再有 Windows MCP |
| ARS 开关 | 勾选后徽标 `0/5` → `5/5`，「未注入」消失 |
| `/ars-*` 命令 | 输入框输入 `/ars` 后命令面板列出 16 条（3w、abstract、cache-invalidate、citation-check、disclosure、format-convert、full、lit-review、mark-read、outline、plan、rebuttal-audit、reviewer、revision、revision-coach、unmark-read） |
| MathWorks 开关 | 勾选后约 3 秒变「已启动（16 个工具）」，新增 `matlab-mcp-server.exe` 子进程，MATLAB 自动拉起 |
| 工具掩码 | 取消勾选 → `mcp-tools-mask apply count=16`；再勾选 → `clear count=0` |
| `/health` | `paths` 只有 `matlabExe`；`mcp.servers` 只有 `matlab`（state=connected，toolCount=16） |
| 刷新后保持 | 刷新页面、重开会话，ARS 仍为 5/5，MathWorks 仍关且显示「全局已启动」 |

### 4.2 better-sidebar 路径（同一隔离 profile 安装 `dsh-better-sidebar@0.34.0`）

| 项 | 结果 |
| --- | --- |
| 页签 | 事件 `tab-registered {"id":"dsh-zrwang-plugin"}`，没有退回原生页签；面板图标与两行内容一致 |
| 状态 | ARS 5/5 保持；MathWorks「未启动」（新宿主进程，门禁是关） |

## 五、桌面 profile 的变更（可回退）

1. `dsh-zrwang-plugin` 由 `^0.2.1`（npm）换成 `file:D:/Projects/dsh-zrwang-plugin/AgentsDo/dist/dsh-zrwang-plugin-0.2.2.tgz`，并启用（`install_bundle` → `applied`，无需重启）。
2. 停用原来的静态行 `include:mcp-matlab`（`@deepseek-ai/dsh-mcp-client`）：插件要用同名 `matlab` 注册，两者不能共存。停用后由插件接管，工具数仍是 16。
   - 回退：`plugin_manager set_plugin target=include:mcp-matlab enabled=true`，同时停用插件。
3. 重新加载插件行以触发 boot 对账：`events.jsonl` 出现 `host-applied` + `mcp-boot{"mathworks":true}`，并新拉起 `matlab-mcp-server.exe`（父进程是桌面宿主）。磁盘与 profile 里是 0.2.2、客户端事件 `client-apply` 报 0.2.2；宿主半侧因为模块已经导入过、同一进程内不重新求值 `package.json`，它记的版本号要等下次启动 DSH 才变成 0.2.2（代码内容与 0.2.2 一致）。

## 六、代码改动清单

- `package.json`：`dsh.engines.dsh` → `^0.3.0-rc.1`；插件版本 `0.2.2`；删除 `dsh-better-sidebar` 运行时依赖（0.33.0 与 profile 的 0.34.0 不相容，会多装一份副本）；保留 `dsh.client.inject` 作为可选排序边。
- `host/tool-restrictions.mjs`：`definitions()` → `getAll()`；掩码收敛到单一 `mcp__matlab__*` 前缀。
- `host/mcp.mjs`：单服务器控制器，删除 Windows 条目、`ControlStatus` 探测与对应视图行。
- `host/mcp-targets.mjs`：只保留 `MATLAB_ROOT` / `MATLAB_EXE` / 扩展清单。
- `host/session-selection.mjs`：`GATE_IDS` → `['ars','mathworks']`（旧快照里的 `windows-mcp` 由 `normalizeGates` 丢弃，ARS/MathWorks 选择不丢）。
- `host/session-components.mjs`、`host/routes.mjs`、`host/index.mjs`、`host/config.mjs`、`cordis.patch.yml`：同步收敛到 MATLAB 单服务。
- `client/components.mjs`、`client/entry.mjs`：删控制健康文案与 Windows 行，文案改「MathWorks 组件」；`lib/client.js` 重新生成。
- `scripts/verify.mjs`、`scripts/smoke-host.mjs`：断言改为两块功能，新增「源码/文档不得再出现 Windows MCP」的反例检查。
- `README.md`、`SKILL-ADAPTATIONS.md`、`docs/mcp-components.md`：改成 ARS + MATLAB MCP；旧测试报告加历史注记。

## 七、校验命令与结果

```text
npm run build      通过（lib/client.js，ZR_VERSION=0.2.2）
npm run verify     通过 70 项
npm run smoke      通过 66 项
npm run smoke:ars  通过 25 项
npm run verify:ars 通过（未提供上游检出，跳过逐文件对照）
```

## 八、证据与遗留

- 截图：`AgentsDo/web-test/shots/01-panel-open.png`（原生页签面板）、`02-ars-commands.png`（16 条命令）、`03-mathworks-status.png`（已启动 16 个工具）、`04-mathworks-off.png`、`05-after-reload.png`（刷新后保持）、`06-better-sidebar.png`。
- 浏览器脚本：`AgentsDo/web-test/ego/round-*.mjs`；宿主事件：`AgentsDo/web-test/home/storages/zrwang-plugin-state/events.jsonl`（隔离实例，收尾已把 `home` 移入回收站，截图与脚本保留）。
- 安装包：`AgentsDo/dist/dsh-zrwang-plugin-0.2.2.tgz`（desktop profile 的依赖指向它，不要删除）。
- 版本号说明：整轮实测先用 0.3.0 打过一次包，随后按要求把版本改成 0.2.2、重新打包并在隔离实例里复跑（`host-applied {"version":"0.2.2"}`、面板两行、勾选 ARS 后 5/5，截图 `07-plugin-0.2.2.png`），代码内容与之前那次完全相同，只差版本字符串。
- 遗留：`^0.3.0-rc.1` 在严格 semver 下会拒绝将来的 `0.3.1-rc.x`，DSH 再发 rc 时把下界改成新版本即可；仓库改动尚未提交、未发 npm。
