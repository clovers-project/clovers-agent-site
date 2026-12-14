---
title: Agent 与宿主
description: 了解 Clovers 宿主、平台适配器和 Agent 如何协作，选择适合自己的接入方式。
---

Clovers Agent 是运行在 Clovers 宿主中的异步对话后端。你可以用本地控制台测试模型，也可以让它在已有的聊天平台里接收消息、管理会话和调用工具。

## 一条消息如何被处理

假设你在群里 @ 机器人，请它帮你查一份资料。各个组件会依次参与处理。

| 组件 | 分工 |
| --- | --- |
| Clovers 宿主 | 连接平台、加载插件，管理启动与关闭。本文用 console 作为示例宿主。 |
| 平台适配器 | 将群号、发送者、@ 列表和图片等信息转成统一事件，并把回复发回聊天平台。 |
| `clovers_agent` | 检查消息准入，找到对应会话，选择场景，调用模型并处理工具请求。 |
| 工具插件与 Skill | 提供额外的工具、提示、工作流、脚本和参考资料。联网查询需要先启用相应工具。 |

界面和可用的发送能力取决于宿主与适配器。本站的品牌表情仅用于展示。

## 选择接入方式

- **初次使用**　按[快速开始](/docs/quickstart/)创建本地项目，用浏览器发送第一条消息。
- **已有机器人**　在宿主中加载 `clovers_agent`，配置[模型和群聊准入](/docs/configuration/)。
- **调整回复行为**　了解[续聊与主动插话](/docs/sessions/#续聊与主动插话)，设置回应时间窗口、上下文和人设。
- **添加能力**　按需启用[工具集](/docs/extensions/)、[生活化扩展](/docs/extensions/#生活化扩展)或[市场分析](/docs/extensions/#市场分析)，也可以编写自己的插件和 Skill。

## 相关项目

| 项目 | 适用场景 |
| --- | --- |
| [Clovers](https://clovers-project.github.io/#/) | 了解异步指令与响应插件框架。 |
| [clovers-client](https://clovers-project.github.io/#/clovers-client) | 查阅官方客户端、事件约定和 console 宿主。 |
| [NoneBot Clovers Client](https://clovers-project.github.io/#/nonebot-plugin-clovers) | 在 NoneBot 项目中运行 Clovers。 |
| [Life Extensions](https://github.com/clovers-project/clovers-agent-life-extensions) | 召回历史、维护画像、生成或编辑图片，发送贴纸、语音和定向消息。 |
| [Market Analysis](https://github.com/clovers-project/clovers-agent-market-analysis) | 查询证券和行情、比较多股相对强弱，生成个股分析或新闻研究报告。 |

## 文档来源

2026 年 12 月 14 日根据以下项目的 README 核对了核心和扩展说明。表中版本为源码版本。

| 项目 | 版本 | 核心要求 |
| --- | --- | --- |
| [Clovers Agent](https://github.com/clovers-project/clovers-agent/blob/master/clovers-agent/README.md) | 0.3.11 | 核心插件 |
| [生活化扩展](https://github.com/clovers-project/clovers-agent-life-extensions) | 0.3.9 | `clovers-agent>=0.3.11` |
| [市场分析](https://github.com/clovers-project/clovers-agent-market-analysis) | 0.3.5 | `clovers-agent>=0.3.10` |

宿主接入参考[框架文档](https://clovers-project.github.io/#/)和[客户端说明](https://github.com/clovers-project/clovers-project.github.io/blob/master/docs/clovers-client.md)。环境准备参考 uv 的[安装指南](https://docs.astral.sh/uv/getting-started/installation/)与[项目管理指南](https://docs.astral.sh/uv/guides/projects/)。
