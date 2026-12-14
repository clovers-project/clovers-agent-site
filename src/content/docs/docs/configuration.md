---
title: 模型与平台接入
description: 配置默认模型和场景模型，设置群聊准入，并核对适配器的能力。
---

核心配置位于 `[clovers_agent]`，由宿主读取。console 使用当前工作目录中的 `clovers.toml`，其他宿主以各自的配置约定为准。第一次运行时可直接使用[完整配置模板](/docs/quickstart/#配置模型与消息准入)。

## 模型接入点

默认模型必须支持工具调用（function tool calling）。核心使用 Bearer 鉴权，会去掉 `url` 末尾的斜杠，再追加 `/chat/completions`。当前需要完整的 JSON 响应，不支持逐个 token 的流式响应。

先填写必需的 `api`。下面的第二段演示如何单独指定摘要模型，使用默认模型生成摘要时可以省略。

```toml title="clovers.toml"
[clovers_agent.api]
url = "https://your-provider.example/v1"
model = "your-model"
api_key = "your-api-key"
extra_body = {}

# 可选，用独立模型生成摘要
[clovers_agent.apis.summary]
url = "https://your-provider.example/v1"
model = "your-summary-model"
api_key = "your-api-key"
```

遇到网络异常、HTTP 429 或 5xx 时，核心会重试，**每个模型请求最多尝试 3 次**。`[clovers_agent]` 下的 `httpx_timeout` 默认为 180 秒，部分请求有独立的超时设置。

`extra_body` 会合并到请求体中，可以覆盖 `model`、`messages` 等字段。需要单独识别图片时，在模型配置下添加 `vision` 子表，填写同样的 `url`、`model`、`api_key` 和 `extra_body`。视觉模型会先把图片转成文字，不能再嵌套 `vision`。如果还要[编辑图片或收藏贴纸](/docs/extensions/#图像生成与编辑)，请保留用户消息中的原图。

### 场景与核心配置

`[clovers_agent.apis]` 下的命名模型与 `api` 结构相同。内置用途未指定模型时回退到 `api`。添加配置不会自动创建场景，子代理默认继承创建它的轮次使用的模型。

| 字段 | 用途 |
| --- | --- |
| `apis.router` | 在多个场景入口中选择一个。 |
| `apis.on_chat` | 处理普通聊天。 |
| `apis.ambient_decision` | 判断是否续聊或主动插话，输出 `YES` 或 `NO`。 |
| `apis.ambient` | 决策通过后生成续聊或插话回复。 |
| `apis.aside` | 主任务运行时处理新的定向消息，可直接回复或向主任务补充说明。 |
| `apis.summary` | 压缩已完成的对话，生成历史摘要。 |
| `apis.on_task` | 官方工具集的工作区模型。路由入口名为 `on_workspace`，模型配置键为 `on_task`。 |

自定义场景可以用 `agent.api(key)` 选择模型。纯 Markdown 场景入口默认使用自身归一化后的名称。扩展可以要求专用配置，例如[市场分析](/docs/extensions/#市场分析)在启动时就要读取 `apis.deepseek`。

:::note[从旧版升级]
将旧的 `[clovers_agent.apis.chime_in]` 改为 `[clovers_agent.apis.ambient]`。如果想让另一个模型判断是否回应，再配置 `apis.ambient_decision`。旧版 `BASE.md` 和 `CHIME_IN.md` 的迁移方法见[人设与回复风格](/docs/sessions/#人设与回复风格)。
:::

### 数据目录与句向量

`[clovers_agent]` 下的 `path` 默认是 `./data/CloversAgent/`。相对路径以宿主当前工作目录为准。启动时，核心先打开 SQLite 数据库并补齐缺失的表，再加载句向量模型、提示词、Python 插件和 Skill，随后同步菜单、验证清单并调度启动钩子。

`sentence_model` 默认使用 `BAAI/bge-small-zh-v1.5` 做话题检测。`sentence_model_cache` 默认为 `./data/CloversAgent/sentence_model_cache`，修改 `path` 时需单独调整缓存路径。

更多字段见[核心配置文档](https://github.com/clovers-project/clovers-agent/blob/master/clovers-agent/README.md#配置)。

## 群聊准入

从 console 切换到聊天平台时，先在目标宿主环境里安装 Agent，让宿主加载 `clovers_agent`。更换宿主入口、平台连接与适配器配置，再用下面的内容替换原来的 `check` 段。将 `your-group-id` 换成实际群号，保留引号。

```toml title="clovers.toml"
[clovers_agent.check]
whitelist = ["your-group-id"]
blacklist = []
console_mode = false
```

准入按以下顺序判断，**只采用第一个满足条件的模式**。

1. `whitelist` 非空时，只允许白名单中的群。
2. `blacklist` 非空时，允许黑名单之外的群。
3. `console_mode` 开启时，放行全部事件，包括私聊。控制台由宿主创建。
4. 其余情况拒绝全部消息。

群号必须是字符串。白名单和黑名单模式都只接收群聊消息。通过准入后，是否回复还取决于[消息是否定向和会话状态](/docs/sessions/)。

## 检查适配器能力

- **基础事件**　用户 ID、昵称、群组 ID、@ 列表、`to_me` 与图片列表。
- **消息发送**　文本、图片、文件，以及扩展需要的发送方法。
- **额外能力**　`flat_context` 提供引用消息，`extra_context` 提供额外上下文并让事件进入正式处理路径。群成员查询、指定私聊和跨群发送也取决于适配器。

:::note[不同适配器支持的能力不同]
例如 console 尚未实现 `flat_context` 与群成员查询，语音和视频通常以下载链接发送，定向私聊只允许当前事件的发送者。
:::

需要选择宿主或开发适配器时，可参考[相关项目](/docs/#相关项目)。
