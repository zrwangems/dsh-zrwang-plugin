/**
 * MATLAB MCP 服务器在本机的位置：写死，不再从设置页或 profile 读取任何参数。
 *
 * 换机器或换安装目录时只改这一个文件；插件其它地方一律从这里取路径，
 * 因此全仓库只有本文件允许出现本机绝对路径（`npm run verify` 会守住这条）。
 *
 * 落点与 DSH profile 里现有的 `mcp-matlab` 静态行、以及 Copilot 的
 * `~/.copilot/mcp-config.json` 完全一致。
 */
import { join } from 'node:path'

/** AgenticToolkits 的 v1 根目录（安装器 `--app-data` 的落点）。 */
export const MATLAB_ROOT = 'D:\\AgentRelated\\AgenticToolkits\\v1'

/**
 * MATLAB MCP 的固定布局：
 *   <root>\bin\matlab-mcp-server.exe
 *   <root>\toolkits\matlab-agentic-toolkit\tools-catalog\matlab-core\tools.json
 *   <root>\toolkits\simulink-agentic-toolkit\tools\tools.json
 */
export const MATLAB_EXE = join(MATLAB_ROOT, 'bin', 'matlab-mcp-server.exe')

/** 两个工具扩展清单；缺哪个就少带哪部分工具。 */
export const MATLAB_EXTENSIONS = [
  join(MATLAB_ROOT, 'toolkits', 'matlab-agentic-toolkit', 'tools-catalog', 'matlab-core', 'tools.json'),
  join(MATLAB_ROOT, 'toolkits', 'simulink-agentic-toolkit', 'tools', 'tools.json'),
]
