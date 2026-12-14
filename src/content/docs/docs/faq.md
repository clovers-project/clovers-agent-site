---
title: 常见问题
description: 排查启动与模型连接问题、机器人不回复、工具缺失和记忆丢失。
---

## 启动后没有回复？

1. 确认宿主已加载 `clovers_agent`，并且 `api` 配置有效。
2. 检查[准入规则](/docs/configuration/#群聊准入)是否允许这条消息，群号要写成字符串。
3. @ 机器人或用昵称开头发送定向消息，确认适配器传入了 `to_me`。`console_mode` 只放行消息，定向判断仍然生效。
4. 如果只有某位用户的定向消息没有回复，检查生活化扩展中该用户画像的 `block_until`。

## 为什么没有续聊或主动插话？

先检查 `event.at` 是否为空，主任务和旁路是否都空闲。按默认设置，距上次会话活动不足 180 秒才判断续聊，超过 3600 秒才判断插话，中间时段只记录消息。再检查 `apis.ambient_decision` 是否返回 `YES`，以及 `apis.ambient` 是否生成了非空回复。详见[续聊与主动插话](/docs/sessions/#续聊与主动插话)。

## 启动卡在模型加载？

首次启动会加载 PyTorch 和 sentence-transformers 模型。核对网络、缓存和模型路径。准备好本地模型后，可以调整 `sentence_model` 和 `sentence_model_cache`。

## 没有自动生成 clovers.toml？

console 的最小入口不会保存配置。按[快速开始](/docs/quickstart/#配置模型与消息准入)手动创建文件，从包含该文件的工作目录启动。修改配置后重启宿主。

## 缺少 FastAPI、uvicorn 或 console/page？

在宿主项目目录执行以下命令，确保安装和运行使用同一环境。

```sh
uv add "clovers-client[console]"
uv run bot.py
```

## 安装扩展后找不到工具？

确认插件安装在宿主使用的环境里，模块名已加入 `clovers_agent.plugins`，重启后查看 `[LOAD TOOLS]` 日志。自定义分类还要声明分类描述并同步菜单 `sync_menu()`。工作区的命令和子代理需要 [Docker 初始化成功](/docs/extensions/#工具集与工作区)。

生活化扩展的历史和画像在普通聊天时生效。图像工具属于 `image_utils`，需要非空的 `image.api_key`。`send_voice` 还需要 `chat.mimo_tts.api_key` 和可识别的 `chat_utils/ref_voice.wav` 等参考音频。改动后重启，详见[生活化扩展](/docs/extensions/#生活化扩展)。

## 重启后记忆或旧图片不见了？

短期消息和路由窗口会随重启清空。完成轮次可能已压缩为摘要或被每日维护清理。生活化扩展在普通聊天时按会话检索历史，最新摘要会等待下一份摘要出现后再入索引。无法解析的文件会移到 `histories_unrecognized/`。

图片记录保存在 `sessions/db.sqlite3`，重启不会清除它们。遇到 `is missing` 时，检查会话和编号是否匹配、记录是否过期或已被摘要压缩清除，以及原始地址是否仍可下载。详见[图片记录](/docs/sessions/#图片记录)。

## 为什么图片编辑找不到原图？

检查最后一条用户消息中是否仍含 `image_url`。如果独立视觉模型已把图片转写成文字，`image2image` 和 `save_sticker` 可能取不到原图。若已找到原图但请求失败，核对[图像服务](/docs/extensions/#图像生成与编辑)的地址、密钥、模型和 JSON 请求格式。

## 文件、语音或跨群消息发送失败？

检查[平台适配器](/docs/configuration/#检查适配器能力)是否支持对应的消息类型。私聊和跨群消息依赖 `private_message` 和 `group_message`。工具返回 `OK` 后还要查看后台任务日志，确认是否实际送达。

## 市场分析启动时缺少 deepseek？

出现 `KeyError: 'deepseek'` 时，检查 `[clovers_agent.apis.deepseek]` 是否已配置。[市场分析插件](/docs/extensions/#市场分析)在启动时就读取这个模型，工具集的 `deepseek_search_key` 不能代替它。

## 市场分析只返回新闻或没有附件？

- **只收到新闻**。指数、期货和行业只提供新闻研究报告。个股分析异常时也可能回退到新闻，请检查小时线是否覆盖至少 15 个交易日、报告模型是否可用、报告目录能否写入。
- **缺少量化简报或基准比较**。检查 15 分钟和 1 分钟行情、参考指数小时线的获取日志。
- **有正文但未收到附件**。在[报告目录](/docs/extensions/#报告与缓存)确认文件修改时间，再检查适配器的文件发送能力和异步发送日志。

## 模型请求失败时查什么？

查看宿主日志及会话目录中的 `payload_*.json`，核对 API 根地址、密钥、模型的工具调用支持与响应格式。日志和请求内容可能包含完整对话和工具数据，分享前请先移除敏感信息。
