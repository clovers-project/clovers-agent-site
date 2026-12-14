# Clovers Agent 网站

Clovers Agent 的中文官网和使用文档。Astro 生成静态站点，Starlight 提供文档导航、页内目录、全文搜索、代码复制和主题切换。

## 本地预览

推荐使用 Node.js 24 和随附的 npm。在仓库根目录安装依赖，启动开发服务器。

```bash
npm ci
npm run dev
```

开发模式支持热更新。Pagefind 在构建时生成搜索索引，需要测试搜索或检查正式页面时，运行以下命令并打开终端打印的地址。

```bash
npm run build
npm run preview
```

## 页面与维护

| 位置                     | 用途                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------- |
| `astro.config.mjs`       | 设置站点地址、中文界面、侧栏分组和阅读顺序。                                           |
| `src/content/docs/`      | Starlight 内容集合。根目录放首页元数据和 404 页面，`docs/` 子目录对应网站的 `/docs/`。 |
| `src/content/docs/docs/` | 快速开始用 MDX 组织操作系统选项卡和可下载示例，其余五篇文档使用 Markdown。             |
| `src/components/`        | `Header.astro` 为全站导航，`Home.astro` 为首页正文。                                   |
| `src/styles/`            | `theme.css` 维护公共主题和文档排版，`home.css` 维护首页布局。                          |
| `public/`                | 静态品牌资源、下载示例、旧链接跳转和域名文件。                                         |

修改 `public/examples/` 下的 `bot.py` 或 `clovers.toml` 即可同步更新快速开始的代码块和下载内容。配置模板只保留占位值。

新增文档时，在 `astro.config.mjs` 的 `sidebar` 中加入页面路径。改动章节标题后，检查文内链接及 `public/docs.html`、`public/quickstart.html` 中的旧锚点映射。内容来源和核对日期记录在[概览](src/content/docs/docs/index.md)。

## 发布到 GitHub Pages

在仓库 **Settings → Pages → Build and deployment** 中选择 **GitHub Actions** 作为发布源，并核对自定义域名 `clovers-agent.karisaya.top`。推送到 `main` 或 `master` 时，`.github/workflows/pages.yml` 会构建并发布 `dist/`，也可以手动运行工作流。

站点使用域名根路径。更换域名时同步更新 `public/CNAME` 和 `astro.config.mjs` 中的 `site`。
