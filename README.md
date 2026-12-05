# dsh-zrwang-plugin（My DSH）

给 DeepSeek Harness（DSH）用的个人插件。它只做三件事：

1. **ARS 学术研究组件**：按会话注入 5 个论文流水线技能，注册 16 个 `/ars-*` 命令，并提供写作用域护栏；
2. **MATLAB MCP 服务**：按 AgenticToolkits v1 的固定布局注册 `matlab`（`mcp__matlab__*`）；
3. **Windows MCP 服务**：注册 `windows`（`mcp__windows__*`），并做桌面控制健康检查。

插件**不随包分发技能树或 MATLAB 工具包**：技能树（`skills/`）与 Simulink Agentic Toolkit / MATLAB MCP 可执行文件（`mathworks/`）已移除，两个服务所需的可执行文件由用户自己安装；**本机落点写死在 `host/mcp-targets.mjs`**，插件没有任何配置项，也没有设置页。

## 功能

- **侧栏三行开关**：右侧栏「My DSH」页签里只有 ARS、MathWorks 组件、Windows MCP 组件三行，按会话独立保存；开关只决定本会话能不能看到对应技能/工具，服务器本身随 DSH 进程保持。
- **ARS 组件**：勾选后注入 5 个技能（deep-research、academic-paper、academic-paper-reviewer、academic-pipeline、sr-screener）并提供 16 个 `/ars-*` 命令；点「详情」看用法文档，点 **↗** 打开上游仓库。多角色命令会自动打开 DSH 的「智能体团队协作」。
- **写作用域护栏**：ARS 单阶段子代理只能写自己的 `phaseN_*/**`，且不能用 bash / pwsh / terminal_send；任何角色都不能改插件内的 `ars/`。
- **两个 MCP 服务**：注册参数与 DSH 现有的 `mcp-matlab` / `mcp-windows` 行逐字一致；断线按 30 次预算重连，预算用完后插件按 15s/30s/1m/2m/5m 退避自动重建实例，连上即停。
- **控制健康检查**：Windows MCP 连接正常时用只读的 `ControlStatus` 探测桌面控制后端，`unavailable/timeout` 会显示在组件行上。
- **会话隔离**：组件注册是宿主级，工具可见性按会话用 `ctx.tools.restrict` 收窄，并有 `tools/pre-execute` 守卫兜底。

## 安装

在 DSH 的插件管理里启用本插件即可（也可以用 `dsh plugin add dsh-zrwang-plugin` 装进当前 profile）。本插件**不替用户挂 `dsh-better-sidebar`**：装了它就用它的右侧栏页签，没装就自动退回 DSH 原生右侧栏页签。

插件**没有设置页、没有配置项**：两个 MCP 可执行文件的落点写死在 `host/mcp-targets.mjs`，装完不需要填任何路径。换机器或换安装目录时只改这一个文件，重启 DSH 生效：

```js
export const MATLAB_ROOT = 'D:\\AgentRelated\\AgenticToolkits\\v1'
export const WINDOWS_EXE = 'C:\\Users\\17745\\.local\\bin\\windows-mcp.exe'
```

可执行文件不存在时，侧栏组件行显示「未安装」并说明缺哪个文件，不会反复启动。profile 补丁里如果还留着旧版写的 `config:`，插件只会在事件日志里记一条 `stale-config-ignored`，不影响运行。

## 使用

打开右侧栏「My DSH」：

- **学术研究（ARS）**：勾选后本会话获得 5 个技能与 16 个命令；「详情」里是 `/ars-*` 的用法说明。
- **MathWorks 组件**：勾选后按 `--matlab-session-mode=auto` + `--matlab-display-mode=desktop` 自动拉起 MATLAB，不需要手动执行 `shareMATLABSession()`。参数与 DSH profile 里现有的 `mcp-matlab` 行（以及 Copilot 的配置）一致。
- **Windows MCP 组件**：勾选后本会话可用桌面截图、快照、点击、窗口操作；会占用桌面控制权，不勾选时这些工具不会出现在模型上下文里。

MCP 工具是**动态生效**的：组件显示「已启动（N 个工具）」后，当前对话的下一条消息就能看到 `mcp__matlab__*` / `mcp__windows__*`，不需要新开会话。

## 运行期数据与转发

- 插件不写 profile、不写项目目录，也没有配置文件：会话门禁快照、事件日志与 ARS 核验缓存全部在 `$DSH_HOME/storages/zrwang-plugin-state/`；插件升级不会删这里，插件包内不会产生 `cache/`。
- `host/shim/` 里的 `python` / `bash` 转发脚本是随包分发的静态文件：插件自动探测本机可用的 Python 与 Git Bash（Windows 上系统 `bash` 常指向不可用的 WSL），把两个 shim 目录前置到 PATH，让 ARS 技能直接写 `python` / `bash` 就能跑。

## ARS 组件

- 技能与命令来自上游 [academic-research-skills](https://github.com/Imbad0202/academic-research-skills) **v3.24.4**（`00315df`），pin 记录在 `catalog/ars.json`。
- 5 个技能与 16 个命令只做 DSH 路径/工具名/语言适配；逐文件口径见 [docs/ars-alignment.md](docs/ars-alignment.md)，写作用域护栏见 [docs/ars-write-scope.md](docs/ars-write-scope.md)。
- 许可 **CC-BY-NC-4.0**，随内容放在 `ars/LICENSE` 与 `ars/NOTICE.md`；插件自身代码仍是 MIT（根目录 `LICENSE`）。
- 每个会话的 ARS 开关独立；勾选后五个技能一起注入，跨技能引用 `../<技能名>/...` 可直接读到。

## MCP 服务

- **MATLAB MCP**（`serverName: matlab`）：stdio，命令 = `host/mcp-targets.mjs` 的 `MATLAB_EXE`（`<root>\bin\matlab-mcp-server.exe`）；参数 `--matlab-display-mode=desktop`、`--matlab-session-mode=auto`、两个 `--extension-file <tools.json>`、`--disable-telemetry`；env `WINDIR`；工具调用超时 120 s、启动超时 30 s、重连 30 次/10 s 封顶、启动失败不拖垮插件。与 DSH profile 里现有 `mcp-matlab` 行逐字一致。
- **Windows MCP**（`serverName: windows`）：stdio，命令 = `host/mcp-targets.mjs` 的 `WINDOWS_EXE`；参数 `serve`；env `ANONYMIZED_TELEMETRY=false`、`WINDOWS_MCP_SCREENSHOT_SCALE=0.5`；其余与 `mcp-windows` 行一致。
- 服务器名与 DSH 现有静态 MCP 行相同（`matlab` / `windows`）。如果某个 profile 里已经有同名静态行，装插件前先删掉，避免重复注册。
- 详细行为与边界见 [docs/mcp-components.md](docs/mcp-components.md)。

## 开发

```bash
npm run notes        # 重新生成 ars/skills/*/_shared/dsh-runtime.md
npm run build        # 生成 ARS 运行说明并拼装 lib/client.js
npm run verify       # 静态自检（包清单、ARS 实体、宿主语法、客户端产物、仓库卫生）
npm run smoke        # 宿主冒烟（固定落点、会话门禁、MCP 注册与自愈、工具可见性、护栏）
npm run smoke:ars    # ARS 写作用域护栏冒烟
npm run verify:ars   # ARS 与上游的对齐审计（可加 --upstream=<ARS 检出>）
```

目录：

```text
host/      宿主半侧：装配、HTTP 接口、参数、MCP 控制器、ARS 提供方与护栏
client/    浏览器半侧源码（构建后拼成 lib/client.js）
lib/       构建产物
ars/       ARS 技能、命令、许可
catalog/   ARS 清单（ars.json）
scripts/   构建、自检、审计脚本
docs/      ARS 与 MCP 说明
```

## 卸载

1. 在 DSH 里卸载本插件：会注销两个 MCP 服务器与全部 `/ars-*` 命令，并恢复注入前的 PATH。
2. 运行期数据在 `$DSH_HOME/storages/zrwang-plugin-state/`，需要清理时手动删除。
3. 旧版本留下的 `$DSH_HOME/zrwang-plugin-config/`、`state/` 里的旧选择态文件不会被新版本读取，可以自行清理。

## 许可

- 插件代码：MIT（根目录 `LICENSE`）。
- ARS 技能与命令：CC-BY-NC-4.0（`ars/LICENSE`、`ars/NOTICE.md`），仅限非商业使用。
