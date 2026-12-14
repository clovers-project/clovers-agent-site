---
title: 会话与记忆
description: 了解定向回复、续聊和主动插话的触发条件，管理历史摘要、SQLite 图片记录和提示词。
---

群聊按 `group_id` 隔离会话，私聊使用 `private-<user_id>`。通过[准入检查](/docs/configuration/#群聊准入)后，Agent 先记录短期消息，再根据消息是否定向、会话是否忙碌选择处理方式。

## 路由与任务

定向消息和带有 `extra_context` 的事件进入正式处理路径。核心先等待该会话的数据库任务完成，再根据主任务的状态处理输入。

- **主任务空闲时**，核心检查是否需要摘要。只有内置入口时直接进入普通聊天，有多个入口时由路由模型选择。路由异常时回退到 `on_chat`。
- **主任务运行时**，新的定向消息通常由旁路模型 `apis.aside` 处理。它可以直接回复，也可以调用 `inject_prompt` 给主任务补充说明。如果旁路正忙，本次消息可能只留在短期窗口。

场景确定后，核心加载内置工具和场景对应的工具。同一次响应中的多个工具调用会并发执行，结果回到上下文后继续请求模型，直到响应里没有工具调用。`max_call_depth` 默认限制每条调用链最多请求模型 40 次。

带工具调用的响应也会发送其中的非空文本。`ChatAgent.send()` 在同一会话内串行发送，最多 4 个非空行时逐行发送，更多行则整段发送。每次等待最多 8 秒，分行发生在模型返回完整响应之后。

## 续聊与主动插话

对于其他消息，如果 `event.at` 非空，或主任务、旁路有任一正在运行，核心只记录消息。否则，按当前消息与 `session.last_active_time` 的间隔 `t` 判断。

| 默认间隔 | 处理方式 |
| --- | --- |
| `t < 180` 秒 | **续聊**。结合短期消息和最近一轮完成的对话，判断对方是否还期待回应。仅凭话题延续无法确定。 |
| `180 ≤ t ≤ 3600` 秒 | **仅记录**。不调用决策或回复模型。 |
| `t > 3600` 秒 | **主动插话**。根据短期消息判断此时参与讨论是否合适。默认允许加入，语境显示可能打扰时拒绝。 |

在 `[clovers_agent]` 下用 `followup_cooldown` 和 `chime_in_cooldown` 调整两个阈值，单位为秒。两种判断都用 `apis.ambient_decision`，去掉首尾空白后，结果以 `YES` 开头才调用 `apis.ambient` 生成回复，大小写不限。

例如，上次正式输入在 10:00，10:04 的普通消息只会被记录。如果随后没有新的正式输入或非空回复，11:01 的消息就可以进入插话判断。仅记录和决策未通过都不会重置计时。正式轮次开始时按输入时间更新计时，续聊或插话则在生成非空回复后按触发消息的时间更新。

## 记忆与数据目录

默认数据根目录为 `./data/CloversAgent/`。只有最终回复非空才会写入完成记录，每轮包含输入、最终回复和时间戳。普通群聊消息可能合并进后续轮次的输入，工具过程和中途回复不会单独存成一轮。

```text
data/CloversAgent/
├── sessions/
│   ├── db.sqlite3
│   └── <session_id>/
│       ├── recorder.jsonl
│       ├── payload_*.json
│       └── histories/
├── prompts/
│   ├── STYLE.md
│   └── CHAT.md
├── usages/
└── workspace/
```

### 摘要与每日维护

正式输入到来时，如果已有完成记录且没有待唤醒任务，满足下列任一条件就会尝试压缩。

- 完成轮数严格超过 `memory_size`。
- 最早的记录已超过 `memory_timeout`。
- 累计字符数达到 `decouple_length`，并且检测到了话题切换。

压缩会删除 `recorder.jsonl` 和该会话的图片记录，重置路由窗口与字符计数。核心将摘要放入短期窗口，并在 `histories/` 中写入带 `overview`、`keywords` 和 `timestamp` 的 Markdown 文件。重启后要检索旧摘要，可启用[生活化扩展](/docs/extensions/#生活化扩展)。

每天 **02:00**（调度器时区），核心按最后活动时间和 `memory_timeout` 清理过期缓存会话，删除其 `recorder.jsonl`、取消待唤醒任务并执行清理钩子。历史摘要和工作区文件保留。`usages/<日期>.json` 按模型名累计用量，用量日期也在维护时切换。

### 图片记录

图片保存在共享的 `sessions/db.sqlite3` 中，按会话 ID 和图片编号查找。历史中的 `[image:<id>]` 可由 `read_image_by_id` 在当前会话内读取。若只存了原始地址，首次成功下载后会写回图片数据，并随下一次模型请求发送。

支持 PNG、JPEG、WebP 和 GIF，默认上限 10 MiB。来源可以是 HTTP(S)、受支持的 base64 data URI 或本地 `file://` 地址。

- **重启**后沿用数据库中的记录，从已有最大编号继续分配。
- **记录短期消息**时异步删除该会话中已达到 `memory_timeout` 的图片。每日维护不会直接删除数据库里的图片。
- **摘要压缩**时清除该会话全部图片记录，编号从 0 重新开始。

### 会话参数

以下字段均位于 `[clovers_agent.session]`。短期消息和路由窗口只保存在内存中。

| 字段 | 默认值 | 用途 |
| --- | --- | --- |
| `memory_size` | 240 | 完成轮数阈值。 |
| `memory_timeout` | 86400 秒 | 记忆超时、图片保留与会话清理。 |
| `silence_size` | 10 | 短期消息窗口容量。 |
| `silence_timeout` | 3600 秒 | 记录新消息时淘汰过期项。 |
| `decouple_length` | 3000 字符 | 开始检测话题切换的字符数。 |
| `decoupler_alpha` | 0.8 | 话题向量的指数衰减系数。 |
| `router_size` | 3 | 路由参考的最近完成轮数。 |
| `id_maxlen` | 24 | 图片记录中会话 ID 的最大长度，私聊要算上 `private-` 前缀。 |

## 人设与回复风格

在数据根目录的 `prompts/` 中手动创建需要覆盖的文件。文件缺失或为空时，使用 `[clovers_agent.prompts]` 中的对应字段。

| 文件 | 回退字段 | 用途 |
| --- | --- | --- |
| `STYLE.md` | `style_prompt` | 人设和风格 |
| `BASE_INPUT.md` | `base_input_prompt` | 输入标签与消息解读 |
| `BASE_OUTPUT.md` | `base_output_prompt` | 回复格式与输出规则 |
| `CHAT.md` | `chat_prompt` | 聊天回复规则 |
| `ROUTER.md` | `router_prompt` | 场景选择 |
| `ASIDE.md` | `aside_prompt` | 旁路处理，保留代表任务输出的 `{}` 占位符 |
| `FOLLOWUP_DECISION.md` | `followup_decision_prompt` | 判断是否续聊 |
| `CHIME_IN_DECISION.md` | `chime_in_decision_prompt` | 判断是否主动插话 |

普通聊天、续聊和插话按表中前四项的顺序组合提示词。任务场景通常使用前三项。续聊和插话决策只用 `BASE_INPUT` 作系统提示，并在输入中附加对应决策规则，要求模型只输出 `YES` 或 `NO`。

升级时把旧 `BASE.md` 拆成 `BASE_INPUT.md` 和 `BASE_OUTPUT.md`。核心已停止读取 `CHIME_IN.md`，请把插话判断规则写入 `CHIME_IN_DECISION.md`。

修改后可重启宿主，或在宿主代码中调用 `AGENT.reload_prompts()`。使用生活化扩展时建议重启，单独重载核心提示词不会重新追加插件启动时的聊天提示。
