# ARS 适配记录

这份文档记录 `dsh-zrwang-plugin` 对上游 **Imbad0202/academic-research-skills**（ARS）做了哪些适配，以及升级时怎么重放。

原则只有一条：**`ars/` 是同步产物，不手工修改**。所有适配都是机械改写，升级上游时按同样的规则重新落盘；插件自身的代码与配置另算。

- 当前 pin：**v3.24.4**（`00315df`），2026-11-21 同步；`catalog/ars.json` 是 pin 与清单的唯一来源。
- 范围：5 个技能、16 个 `/ars-*` 命令、35 个模式；许可 CC-BY-NC-4.0（`ars/LICENSE`、`ars/NOTICE.md`）。
- 技能树与 `mathworks/` 已不再随包分发，本记录只覆盖 ARS 与两个 MCP 组件。

## 一、共用的适配规则

1. **技能正文原样复制**：五个技能目录（`SKILL.md`、`agents/`、`references/`、`templates/`、`examples/`、`scripts/`）整目录复制，不删文件、不改方法步骤。
2. **`shared/` 变成技能内的 `_shared/`**：DSH 的技能资源根是技能目录本身，所以每个技能带一份上游根 `shared/`，正文里的 `shared/...` 改成 `_shared/...`。
3. **跨技能引用改相对技能根**：`deep-research/...` 改成 `../deep-research/...`；ARS 区块打开后五个技能一起注入，能互相读到。
4. **根文件随技能分发**：`MODE_REGISTRY.md`、`ARCHITECTURE.md` 复制到每个技能的 `_shared/`；写作用域清单 `scripts/ars_phase_scope_manifest.json` 原样复制到每个技能的 `scripts/`（五份逐字节一致）。
5. **脚本闭包**：扫描技能内 `.md`/`.json` 里点名的 `scripts/*.py`，只带运行时会用到的脚本及其本地 import；测试、fixture、设计文档里的脚本不随包。
6. **顶部运行说明**：`SKILL.md`、`agents/*.md`、`references/*.md` 顶部加 DSH 事实：输出简体中文；多角色流程用 DSH Agent Team 工具；派发单阶段子代理时在 prompt 首行写 `ARS-ROLE: <角色名>`，供写作用域护栏识别。
7. **描述换短版**：DSH 技能目录只显示前 500 字，上游 2–3 KB 的 description 会把触发词挤掉，所以 frontmatter 用双语短描述（已落盘）；原文留档在各技能 `_shared/description-original.md`。
8. **`_shared/dsh-runtime.md`**：构建时由 `npm run notes` 写入，说明 Python/bash 由插件自动转发、写作用域护栏如何生效、路径约定；**不要手改**，会被下次生成覆盖。
9. **命令重新生成**：上游 `commands/ars-*.md` 是 Claude Code 的薄包装（调用 Skill 工具、指向 `${CLAUDE_PLUGIN_ROOT}`）。插件保留模式说明与脚本步骤，开头换成“加载对应技能”，清掉 Claude 占位路径，`python3` 改成 `python`，`$ARGUMENTS` 改成 `<用户输入>`，再加 DSH 运行说明。
10. **工具名对齐 DSH**：`WebSearch`/`WebFetch`/`AskUserQuestion` 改成 DSH 的 `web_search`/`web_fetch`/`ask_user_question`。

## 二、Claude Code 专有能力对照

| Claude Code | DSH 里的替代 | 影响 |
| --- | --- | --- |
| `SessionStart` 钩子 | 不需要；ARS 开关打开后技能由插件提供 | 无 |
| `PreToolUse` 写作用域守卫 | `host/ars-write-scope.mjs` 挂在官方 `tools/pre-execute`：Bucket A 子代理只能写 `phaseN_*/**`，`bash`/`pwsh`/`terminal_send` 全拒绝；角色由 prompt 的 `ARS-ROLE:` 标记识别 | 行为与上游一致；DSH 没有 `agent_type`，用 prompt 标记 + frontmatter/角色声明兜底 |
| 插件市场清单、根 `agents/` 子代理声明 | 五个技能内的 `agents/` 角色提示原样保留；多角色由 DSH Agent Team 拉起 | 角色内容不丢 |
| `/plugin` 安装与更新 | DSH 插件安装/升级 + 手工同步 ARS | 升级后要重跑 `npm run notes` 与 `npm run verify:ars` |

## 三、两个 MCP 组件

插件不随包分发 MATLAB MCP 可执行文件或 Simulink Agentic Toolkit；两个服务器的落点写死在 `host/mcp-targets.mjs`（没有设置页、没有配置项），注册参数与 DSH 现有 `mcp-matlab` / `mcp-windows` 行逐字一致：

| 组件 | 命令来源 | 关键参数 | 说明 |
| --- | --- | --- | --- |
| `matlab` | `MATLAB_ROOT\bin\matlab-mcp-server.exe`（本机 `D:\AgentRelated\AgenticToolkits\v1`） | `--matlab-display-mode=desktop`、`--matlab-session-mode=auto`、两个 `--extension-file <tools.json>`、`--disable-telemetry` | auto 模式自动拉起 MATLAB，不需要 `shareMATLABSession()`；两个扩展文件缺哪个就少带哪个 |
| `windows` | `WINDOWS_EXE`（本机 `C:\Users\17745\.local\bin\windows-mcp.exe`） | `serve`；env `ANONYMIZED_TELEMETRY=false`、`WINDOWS_MCP_SCREENSHOT_SCALE=0.5` | 勾选后占用桌面控制权；插件不捆绑、不固定版本 |

断线重连与自愈的细节见 [docs/mcp-components.md](docs/mcp-components.md)。

## 四、升级 ARS 的步骤

1. 按 pin 拉上游仓库（`catalog/ars.json` 里的 `upstream` / `upstreamSha`）。
2. 把上游 5 个技能目录覆盖到 `ars/skills/`，根 `shared/`、`MODE_REGISTRY.md`、`ARCHITECTURE.md`、`scripts/ars_phase_scope_manifest.json` 按上面第 2、4 条落盘；`commands/` 按第 9 条重写。
3. 更新 `catalog/ars.json` 的 `upstreamVersion`、`upstreamSha`、`syncedAt`；如技能或命令有增减，同步改 `skills` / `commands` 数组。
4. 重跑 `npm run notes` 写入 `_shared/dsh-runtime.md`。
5. 跑完整检查：

```text
npm run verify
npm run smoke
npm run smoke:ars
npm run verify:ars
node scripts/audit-ars-alignment.mjs --upstream=<ARS 检出> --strict
```

有上游检出时最后一条会做逐文件对照：先把已知适配还原，再逐字节比较，还原不了才算漂移。没有上游检出时只做离线检查（pin、目录、命令正文、脚本引用）。

## 五、验证记录

- 当前 pin 的离线结果：5 个技能自足、16 个命令源文件齐全、五份写作用域清单一致（23 个 Bucket A 角色）。
- 最近一次上游对照（v3.24.4，`00315df`）：975 个文件，原样 657、已知适配 318、缺失 0、漂移 0。
- 插件自身：`npm run verify` 覆盖包清单、ARS 实体、宿主语法与装配、客户端产物、仓库卫生；`npm run smoke` 覆盖写死的 MCP 落点、会话门禁、MCP 注册与自愈、工具可见性、护栏；`npm run smoke:ars` 覆盖写作用域判定。

## 六、已知限制

- **输出语言固定简体中文**：上游默认 `zh-TW` 语言对与繁体示例，插件在技能顶部声明与命令正文里统一改成简体；`zh-tw-en` 等代码保留为上游参数名。
- **Agent Team 自动开启**：多角色命令执行前插件会替用户打开 DSH 的「智能体团队协作」；无法改开关时（例如子会话）才提示手动开。
- **Python 依赖自行补齐**：插件自动探测解释器并转发 `python`/`bash`，但不安装任何包；缺依赖时按技能报错提示在系统 Python 里补。
- **ARS 技能不能手改**：`skill-guard` 会拦下对 `ars/` 的写入；需要临时调试时先移除护栏，调试完恢复。
