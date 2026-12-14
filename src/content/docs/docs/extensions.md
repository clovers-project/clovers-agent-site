---
title: 工具集与扩展
description: 接入工具集、生活化扩展和市场分析插件，配置图像与语音服务、证券查询和研究报告，或编写自己的插件与 Skill。
---

先用[快速开始](/docs/quickstart/)确认核心可以回复，再按需选择[工具集与工作区](#工具集与工作区)、[生活化扩展](#生活化扩展)或[市场分析](#市场分析)。这些插件由 Agent 加载，沿用同一个宿主进程。

在 `clovers-bot` 目录运行下文的 uv 命令。安装后，把对应的**下划线模块名**追加到已有的 `[clovers_agent]` 的 `plugins` 列表，保留其他插件和模型配置。`[clovers]` 的 `plugins` 仍然负责加载 `clovers_agent`。配置好所选插件后，用 `uv run bot.py` 重启宿主。

## 工具集与工作区

`clovers-agent-toolkit` 提供文件工作区、联网搜索、网页正文提取和开发调试功能。

```sh
uv add clovers-agent-toolkit
```

下面以只安装工具集为例。合并配置时避免重复声明同名段。需要联网搜索时替换搜索密钥。

```toml title="clovers.toml"
[clovers_agent]
plugins = ["clovers_agent_toolkit"]
plugin_dirs = []
skill_dirs = []

[clovers_agent_toolkit]
use_categories = ["workspace", "network"]

[clovers_agent_toolkit.workspace]
use_shell = false

[clovers_agent_toolkit.network]
deepseek_search_key = "your-search-api-key"
```

| 能力 | 使用条件与限制 |
| --- | --- |
| 文件工作区 | 默认无需 Docker，提供 `fetch_url`、`ls`、`read_file`、`write_file`。上传文件依赖平台发送能力。 |
| Docker 命令和子代理 | 设置 `workspace.use_shell=true` 且 Docker 初始化成功后，注入 `execute_command`、`subagent`。失败时回退文件模式。 |
| 联网搜索 | 需要 `network.deepseek_search_key`。搜索返回摘要，正文由 `web_extractor` 提取。 |
| 网页提取 | 通过 HTTP 下载并提取正文，不支持浏览器 JS 渲染或登录流程。 |
| 开发调试 | `debug_utils` 默认关闭，需要时再加入 `use_categories`。 |

子代理异步运行。主调用链空闲且已登记任务完成后，由唤醒轮次处理结果。任务依赖当前进程，无法持久化。文件工具不保证与宿主文件系统完全隔离，启用前请按宿主的实际权限安排工作区。

详见[工具集文档](https://github.com/clovers-project/clovers-agent/blob/master/clovers-agent-toolkit/README.md)。

## 生活化扩展

[clovers-agent-life-extensions](https://github.com/clovers-project/clovers-agent-life-extensions) 0.3.9 支持历史召回、用户画像、用户拉黑、图片生成与编辑、贴纸、语音和定向消息。需要 Python 3.12 或更高的 3.x 版本，以及 `clovers-agent>=0.3.11`。

把插件源码放到与 `clovers-bot` 同级的目录，或将下面的路径替换成实际源码路径。

```sh
uv add --editable ../clovers-agent-life-extensions
```

如果使用已激活的 pip 环境，在插件仓库根目录执行 `python -m pip install -e .` 即可。将 `clovers_agent_life_extensions` 加入核心的插件列表。例如，已安装工具集时可将原来的 `plugins` 行改为以下内容。

```toml title="clovers.toml"
# 位于已有的 [clovers_agent] 下
plugins = ["clovers_agent_toolkit", "clovers_agent_life_extensions"]
```

### 历史、画像与拉黑

加载插件即可使用这些功能，无需图像或语音密钥。历史检索和贴纸预筛选复用核心句向量模型。

- **历史按会话隔离**。进入普通聊天 `on_chat` 时，插件结合关键词与语义检索[核心生成的摘要](/docs/sessions/#摘要与每日维护)。最新一条暂留在 `histories/`，等出现更新的摘要后再参与召回。模型先看到编号、时间和概览，可以用 `expand_history(index)` 展开正文，编号从 1 开始。
- **画像按用户共享**。称呼、偏好、印象和星级记忆保存在 `UserProfile/<user_id>.json`。`update_user_profile` 提供维护准则，`edit_user_profile` 才会写入修改。不同会话共享画像，提醒次数分别计数。
- **拉黑在后续路由前生效**。`block_user` 需要显式传入 `block_days`，范围为 1–30 天。它不会中断当前调用链，也不拦截主动插话或主任务期间的旁路回复。限制平台访问时仍需使用平台本身的权限设置。

以下配置位于 `[clovers_agent_life_extensions]` 下，按需修改。

| 字段 | 默认值与作用 |
| --- | --- |
| `histories.keyword_fuzz_threshold` | 85，关键词模糊匹配阈值，范围 0–100。 |
| `histories.recall_limit` | 30，先取候选，再保留分数不低于候选均值的条目。 |
| `histories.max_memory_size` | 120，每日维护时将超出数量的旧条目移至 `histories_archived/YYYYMM/`。 |
| `user_profile.profile_memory_size` | 30，达到阈值后对星级记忆做整体衰减，条数仍可能超过 30。 |
| `user_profile.reminder_cooldown_turns` | 4，更新后计数低于此值时提示减少不必要的修改。 |
| `user_profile.reminder_turns` | 8，计数超过此值时提醒检查画像。 |
| `user_profile.strong_reminder_turns` | 16，计数超过此值时提醒及时更新。 |

归档只处理维护时仍在内存且已建索引的会话。归档文件继续占用磁盘，正文退出召回。画像和历史以明文保存，可能进入模型上下文。请定期备份，尤其在手动编辑画像之前，插件会删除解析失败的画像文件。

### 图像生成与编辑

`image.api_key` 非空时，插件才会在 `image_utils` 分类注册 `text2image` 和 `image2image`。下例使用插件源码中的默认地址和模型名，实际填写时请确认服务支持相应模型和 JSON 请求格式。

```toml title="clovers.toml"
[clovers_agent_life_extensions.image]
url = "https://api.openai.com/v1"
model = "gpt-image-2.6-sunburst"
api_key = "your-image-api-key"
```

`text2image` 向 `/images/generations` 提交描述。`image2image` 向 `/images/edits` 提交编辑指令和最后一条用户消息中的所有 `image_url`。如果核心的独立视觉模型已把原图转为纯文本，编辑和收藏贴纸都可能找不到原图。

省略 `prompt` 时使用当前消息文本。`size` 和 `quality` 默认为 `auto`，`output_format` 默认为 `png`。插件只发送返回的第一张图片。设为 `inspect_result=true` 可让助手在本轮继续查看结果。

### 贴纸、语音与定向消息

`save_sticker` 可收藏当前输入中的图片，编号从 0 开始。使用仓库自带贴纸时，把 `metadata.jsonl` 和对应的 `.b64` 文件一起放入数据根目录的 `StickerPack/`，已有收藏请先备份并合并索引。`send_sticker` 使用核心的 `apis.sticker` 选择贴纸，缺省时回退到默认模型，模型需支持返回包含 `indices` 数组的 JSON 对象。

启用 `send_voice` 需要同时配置 TTS 密钥和参考音频。将可识别的 MPEG、MP3 或 WAV 文件放在数据根目录的 `chat_utils/` 下，例如 `chat_utils/ref_voice.wav`。插件在导入时查找音频，放好文件和填写密钥后请重启。

```toml title="clovers.toml"
[clovers_agent_life_extensions.chat.mimo_tts]
url = "https://api.xiaomimimo.com/v1"
model = "mimo-v2.5-tts-voiceclone"
api_key = "your-tts-api-key"
```

贴纸和语音默认在发送成功后结束本轮。需要继续回复文字时可传 `stop_after_send=false`。语音可用 `style` 描述表达方式，`sing=true` 时忽略 `style`。

`send_direct_message` 从群聊私信当前用户，`send_group_message` 向其他群发送文本。两者依赖适配器，返回 `OK` 只表示已提交后台任务。发送成功后，目标会话的后续模型调用可能看到来源会话、昵称、原始消息和助手回复。

## 市场分析

[clovers-agent-market-analysis](https://github.com/clovers-project/clovers-agent-market-analysis) 0.3.5 提供证券代码查询、盘中行情、多股相对强弱比较和研究报告。**只有个股支持完整分析**。指数还可以查行情、作比较基准。对指数、期货和行业发起分析时，插件返回新闻研究报告。

### 安装与模型配置

需要 Python 3.12 或更高的 3.x 版本、`clovers-agent>=0.3.10`，以及 `akshare==1.20.77`、pandas、NumPy、SciPy 和 TA-Lib。以下命令假设插件源码与 `clovers-bot` 目录同级。

```sh
uv add --editable ../clovers-agent-market-analysis
uv pip check
```

如果已激活宿主的 pip 环境，在插件仓库根目录执行 `python -m pip install -e .` 和 `python -m pip check`。在任一扩展仓库中单独运行 `uv sync` 做开发时，请先将 `pyproject.toml` 的 `[tool.uv.sources]` 中的核心源码路径改为本机路径。

在现有 `[clovers_agent]` 的 `plugins` 数组中追加 `"clovers_agent_market_analysis"`，保留默认模型 `api`。**即使只查行情，也必须配置 `apis.deepseek`**，启动钩子会直接读取它。请替换以下占位值，新闻研究需要服务端支持 `deepseek_web_search` 和 `deepseek_read_url`。

```toml title="clovers.toml"
[clovers_agent.apis.deepseek]
url = "https://your-provider.example/v1"
model = "your-deepseek-model"
api_key = "your-deepseek-api-key"
```

个股报告默认由核心 `api` 撰写，也可以按相同结构单独配置 `[clovers_agent.apis.analyze_security]`。确保核心能加载句向量模型以匹配证券名称，并能在数据根目录下创建和写入 `market_analysis/`。

### 验证与使用

重启宿主，在 `[LOAD TOOLS]` 日志中确认模块已加载。可先询问“查询证券代码 sh000300 对应的名称”，再询问“查看 sh000300 的最新行情”，分别验证证券表和分钟行情接口。

| 工具 | 传给工具的参数示例 |
| --- | --- |
| `query_security_symbol` | `{"column":"symbol","value":"sh600519"}`，也可按 `name` 查代码。 |
| `fetch_realtime_quotes` | `{"symbol":"sh600519"}`，返回数据源最后一个交易日的 15 分钟 K 线。 |
| `compute_stock_relative_features` | `{"stocks":["贵州茅台","五粮液"],"ref_index_symbol":"sh000300"}`，逐只与同一基准比较，不自动排名。 |
| `analyze_security` | `{"name":"贵州茅台","asset_type":"stock"}` 生成个股报告。新闻研究可使用 `index`、`futures` 或 `industry`。 |

证券代码要带交易所前缀。休市时行情可能来自上一个交易日，最后一根 K 线不能用作逐笔成交价。多股比较和个股分析默认以沪深 300（`sh000300`）为基准，基准无法唯一匹配时也回退到沪深 300。名称有歧义时，个股分析会列出候选并停止，多股比较则取首个结果并跳过无匹配项，请核对返回的名单和基准。

### 报告与缓存

默认目录为 `./data/CloversAgent/market_analysis/`。首次查询生成证券表 `security_symbol.csv`。新闻报告按名称和资产类型缓存 4 小时。以 `sh600519` 为例，`sh600519_source.md` 保存提交给分析模型的材料，`sh600519.md` 保存成功生成的个股报告。同名文件会覆盖，复查时请核对修改时间。

新闻请求会将研究对象名称和已有新闻上下文发给 DeepSeek，个股分析模型会收到汇总材料。调用外部模型可能产生费用。遇到只返回新闻或没有附件的情况，请查看[常见问题](/docs/faq/#市场分析只返回新闻或没有附件)。

## 编写插件与 Skill

需要访问宿主对象或第三方库时使用 Python 工具插件。需要组织场景提示、工作流、脚本与参考资料时使用 Markdown Skill。两者都由 Agent 核心加载。

| 扩展方式 | `[clovers_agent]` 下的字段 | 加载内容 |
| --- | --- | --- |
| 已安装的 Python 模块 | `plugins` | 导出 `TOOLS = AgentTools()` 的工具插件。 |
| 本地 Python 工具目录 | `plugin_dirs` | 默认扫描 `./AgentTools`。 |
| Markdown Skill 根目录 | `skill_dirs` | 默认扫描 `./AgentSkills` 和 `~/.agents/skills` 的直接子项，支持 `.md` 文件和带 `SKILL.md` 的目录。 |

```toml title="本地开发示例"
[clovers_agent]
plugins = []
plugin_dirs = ["./my_agent_tools"]
skill_dirs = ["./my_agent_skills"]
```

Skill 使用 UTF-8 Markdown 和 YAML front matter，必须填写 `name` 和 `description`。两类扩展的接口不同，分别参见 [Python 插件开发](https://github.com/clovers-project/clovers-agent/blob/master/AgentTools/README.md)和 [Skill 编写指南](https://github.com/clovers-project/clovers-agent/blob/master/AgentSkills/README.md)。

编写 Python 工具时，请自行校验参数类型并返回字符串。核心按 Python 签名调用工具，未完整验证 JSON Schema 中的值类型。执行异常时，最近 5 条异常会保存在内存的 `tool_failures` 中。

:::caution[只加载可信内容]
Python 工具、Skill 中的 Python 代码与脚本拥有宿主权限。仓库中的测试工具和风格示例可以不加载，快速开始已清空默认扫描目录。
:::
