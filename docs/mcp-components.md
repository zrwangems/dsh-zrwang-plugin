# MCP 组件（MATLAB MCP / Windows MCP）

插件把两个外部 MCP 服务器收进自己的生命周期：DSH 启动时按上次保存的会话门禁并集自动拉起，之后随进程保持、由插件自愈守护；侧栏开关只控制当前对话能不能看到工具。不需要改 profile 补丁、不用重启 DSH。注册走 DSH 0.2.2-rc.2 起提供的 `ctx.mcpManager`（`@deepseek-ai/dsh-mcp-manager`）。

两个组件的**可执行文件不随包分发**，落点写死在 `host/mcp-targets.mjs`（`MATLAB_ROOT`、`WINDOWS_EXE`）：插件没有设置页，也不从 profile 读任何参数。

## MathWorks 组件（`matlab`）

- 触发条件：本会话勾选 MathWorks 组件（可执行文件落点写死在 `host/mcp-targets.mjs`，本机是 `D:\AgentRelated\AgenticToolkits\v1`）。
- 注册的服务器：`matlab`（stdio），工具前缀 `mcp__matlab__*`。
- 固定参数（与 DSH profile 里现有的 `mcp-matlab` 行、以及 Copilot 的 `mcp-config.json` 逐字一致）：
  - 命令 = `<root>\bin\matlab-mcp-server.exe`；
  - 参数 `--matlab-display-mode=desktop`、`--matlab-session-mode=auto`、两个 `--extension-file <tools.json>`（`<root>\toolkits\matlab-agentic-toolkit\tools-catalog\matlab-core\tools.json` 与 `<root>\toolkits\simulink-agentic-toolkit\tools\tools.json`，缺哪个就少带哪个）、`--disable-telemetry`；
  - env `WINDIR=%SystemRoot%`（缺省 `C:\Windows`）；
  - 工具调用超时 120000 ms、启动超时 30000 ms、关闭预算 5000 ms、重连 30 次/10 s 封顶、`failOnStartupError=false`。
- 工具：MATLAB MCP 自带的 5 个基础工具 + 两个扩展文件带来的工具（本机 matlab-core 2 个、simulink 9 个，共 16 个）。
- **MATLAB 侧不需要手动初始化**：`auto` 会话模式会按 `desktop` 显示模式自动拉起/连接 MATLAB，不需要执行 `shareMATLABSession()`。MATLAB 没装好时服务器仍会注册，但状态显示连接失败/重连中。

## Windows MCP 组件（`windows`）

- 手动勾选才注册 `windows`（stdio），工具前缀 `mcp__windows__*`；取消只影响本会话工具可见性，服务器随 DSH 保持。
- 固定参数：
  - 命令 = `host/mcp-targets.mjs` 的 `WINDOWS_EXE`（本机 `C:\Users\17745\.local\bin\windows-mcp.exe`，与 DSH 现有 `mcp-windows` 行一致）；
  - 参数 `serve`；
  - env `ANONYMIZED_TELEMETRY=false`、`WINDOWS_MCP_SCREENSHOT_SCALE=0.5`；
  - 超时与重连策略与 MATLAB 一致。
- 它会占用桌面控制权；不勾选时这些工具不会出现在模型上下文里。

## 工具何时可用（动态生效）

DSH 的 Agent 每走一步都会重新解析工具表，并在工具表变化时自动向会话追加 tool-addition / tool-removal 开发消息。所以插件里的 `mcpManager.register()` 是**纯动态**的：组件显示「已启动（N 个工具）」后，**当前对话的下一条消息**就能看到 `mcp__matlab__*` 这类工具，不需要新开会话。

- 注意时序：勾选后到连接完成前发出的那一轮请求，工具表在该步已经固定，看不到新工具；等状态变成「已启动」再发下一条消息即可。
- 若「已启动」之后仍看不到工具，那才是问题（会话仍在用旧请求/工具被限制），把会话 id 和 `/health` 的 `mcp` 输出给我排查。

## 稳定性：重连、自动恢复、状态面

稳定性分两层，都用 DSH 官方面，没有插件自己维护的重连循环：

1. **mcp-client 自己重连**。断线或首次启动失败后按注册条目的 `reconnect` 预算退避重连。插件把两个组件固定成 **30 次、500ms 起步、10s 封顶**（官方默认是 10 次、30s 封顶），一轮预算约 4.4 分钟，够 MATLAB 完整重启一次。
2. **插件的自愈守护（固定开启）**。控制器订阅官方 `mcp-manager/status` 事件；当某个组件变成 `failed: gave-up`（或 `reconnect-disabled`）且当前还有会话在用它时，按 **15s → 30s → 1m → 2m → 5m** 的间隔调用 `ctx.mcpManager.restart()` 重建实例。重建成功、状态回到 `connected` 就清空退避；MATLAB 自动拉起后会自动接上，不需要守着屏幕点「重启」。

界面上能看到整个过程：

- 「启动中…」→「已启动（N 个工具）」；重连期间显示「重连中（第 N/30 次，约 X 秒后重试）」。
- Windows MCP 连接正常时还会用只读的 `ControlStatus` 做控制健康检查：`ready` 显示「已启动」、`user` 显示「已启动 · 你正在操作」、`unavailable/timeout` 显示「已启动 · 控制不可用」，悬停可看原因并提示点「重启」；探测失败只影响这一行文案，不影响 `/health` 和工具调用。
- 预算用完时显示「连接失败，约 X 秒后自动恢复（第 K 次）」，连上后回到绿字。
- 只有以下情况不自动重建，组件行会直接说明原因：
  - `failed: cleanup`：上一次连接没有确认关闭，DSH 要求重启 Host 才能换实例；
  - `failed: load`：组件加载本身出错（例如配置的 exe 路径不对），重建也不会好；
  - 组件已被所有会话关掉，或手动点了「重启」（手动重启会重置预算和自愈计数）。
- 面板轮询会一直跟到有明确结论（重连/自愈期间约 4 秒一次），不再 20 次后停掉。

**手动重启 / 探测**：组件行右侧「重启」重建实例并重置预算；`POST /dsh-zrwang-plugin/mcp` 的 `probe` 会单独连一次、列工具再关闭，不扰动正在运行的实例。完整状态面（`state/attempt/maxAttempts/toolCount/lastError/nextRetryAtMs/recover`）可从 `GET /dsh-zrwang-plugin/health` 的 `mcp` 字段查；自愈的每次排队、重建也会写进运行事件日志。

## 会话隔离

组件开关按会话保存。DSH 启动时插件把已保存会话的组件需求取并集，直接把需要的服务器拉起来（不用先打开对话）；服务器一旦启动就随本进程保持，由插件守护状态，侧栏关掉只影响对应会话的工具可见性。

为了做到“每个对话只用自己勾选的组件”，插件在每个 agent 作用域调用 DSH 官方的 `ctx.tools.restrict({ deny })`：本会话没启用的 `mcp__matlab__*` / `mcp__windows__*` 会从该会话的工具列表、提示词上下文和执行里一起移除，别的会话不受影响。工具表因 MCP 重连变化时会重新计算限制。另有 `tools/pre-execute` 守卫作为第二层兜底。要彻底停掉服务器，重启 DSH。

## 边界

- 只在 Web / 桌面端 profile 有效：headless、sdk profile 没有 `ctx.mcpManager`，组件行显示「当前 profile 不支持」，不影响其它功能。
- 可执行文件不存在时不注册，组件行显示「未安装」并给出缺失的文件；装好后重启 DSH 即重试。
- 非 Windows 平台两个组件都显示「仅 Windows 可用」。
- `serverName` 固定为 `matlab` / `windows`，与 DSH 现有静态 MCP 行一致。如果 profile 的 `cordis.patch.yml` 里还留着同名的静态 MCP 行（`mcp-matlab` / `mcp-windows`），注册会报冲突，组件行会显示原因；装到该 profile 前先删掉静态行。
- 自动重建有一个短暂的「工具暂时消失」窗口：`restart()` 会先卸旧实例再挂新实例，期间该组件的工具不在工具表里，连上后会以 tool-addition 开发消息重新出现。这是 mcp-manager 的重建语义，不是插件额外造成的。
