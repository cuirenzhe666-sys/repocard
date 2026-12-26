<div align="center">

# RepoCard

**把任意 GitHub 仓库变成一张精美名片，贴进你的 README。**

[在线体验](https://cuirenzhe666-sys.github.io/repocard/) · [功能](#功能) · [三步贴进-readme](#三步贴进-readme) · [常见问题](#常见问题)

![RepoCard 示例卡片](assets/demo-card.svg)

<sub>上面的卡片就是 RepoCard 的真实输出（仓库：[cuirenzhe666-sys/github-hot-rank](https://github.com/cuirenzhe666-sys/github-hot-rank)）</sub>

</div>

---

## 这是什么

RepoCard 是一个**纯静态**的 GitHub 仓库名片生成器：输入仓库地址（`owner/repo` 或完整链接），它会通过 GitHub API 读取仓库信息，实时生成一张 800×300 的 SVG 名片。挑一个主题、勾选要展示的字段，下载 SVG / PNG 或复制 Markdown，贴进 README 就能用。

不需要注册，不需要后端，不上传任何数据。

![RepoCard 页面截图](assets/screenshot.png)

## 功能

- **6 套主题**：暗夜、素纸、霓虹、日落、终端、极光，每种都有独立的背景、装饰与字体气质
- **跟随语言配色**：用仓库主语言在 GitHub linguist 里的颜色作为强调色；过暗 / 过亮的颜色会自动与黑 / 白混合，保证在任何主题下都看得清
- **可选字段**：简介、Topics、Stars、Forks、Issues、许可证、更新时间，逐项开关
- **实时预览 + 多种导出**：
  - 下载 `SVG`（矢量、体积小，推荐）
  - 下载 `PNG`（1600×600，2x 高清、透明圆角）
  - `复制图片`（直接粘贴到编辑器或聊天窗口）
  - `复制 Markdown` 片段（自动带上当前仓库名）
- **地址即配置**：仓库、主题、隐藏字段会写进网址参数，把地址发给别人，对方看到的是同一张名片
- **边界情况都处理了**：超长仓库名自动缩字号并在必要时截断；中英文混排自动折行（最多 2 行，超出加省略号）；没有简介、归档仓库、没有语言、没有许可证都有对应的展示
- **可选 GitHub Token**：只保存在你本机浏览器，只发送给 `api.github.com`。匿名限流 60 次/小时 → 5000 次/小时，并支持生成私有仓库的名片
- **最近记录**：本机保存最近 5 个生成过的仓库
- **细节**：中文界面、跟随系统深浅色、响应式布局（手机 / 平板 / 桌面）、键盘可操作、错误提示会说清原因和解决办法

## 三步贴进 README

1. 打开[在线体验](https://cuirenzhe666-sys.github.io/repocard/)，输入仓库地址，挑主题和字段，点 **下载 SVG**。
2. 把下载得到的 `card.svg` 放进你的仓库（根目录或 `docs/` 等任意目录都行），提交。
3. 在 README 里粘贴（点页面上的「复制 Markdown」会自动填好仓库名）：

   ```md
   ![owner/repo 仓库名片](./card.svg)
   ```

> 如果文件放在 `docs/` 里，把路径改成 `./docs/card.svg` 即可。

## 本地运行

纯静态页面，没有构建步骤，克隆后任选一种方式：

```bash
# 方式一：Python
python -m http.server 8080

# 方式二：Node
npx serve .

# 方式三：直接双击 index.html（GitHub API 支持跨域，file:// 也能跑）
```

> 直接双击 `index.html` 也可以正常工作，只是部分浏览器在 `file://` 下会限制剪贴板权限，「复制图片 / 复制 Markdown」可能失败，建议用本地服务器打开。

## 部署

本仓库已启用 GitHub Pages（`main` 分支根目录）。Fork 之后到 **Settings → Pages**，把 Source 设为 `main` / `/ (root)` 即可获得自己的副本。

## 使用 GitHub Token（可选）

- 匿名调用 GitHub API 每小时只有 60 次（按 IP 计算），人多的时候可能触发限流；填写 Token 后为 **5000 次/小时**。
- **私有仓库**需要有 `repo` 权限的 Token 才能生成名片。
- 页面里「使用 GitHub Token」面板有新建 Token 的链接：选 Classic Token 勾 `repo` 即可；只想给公开仓库用的话，Fine-grained Token 不需要勾任何权限。

Token 的存储与安全：

- 只存在浏览器的 `localStorage`（键名 `repocard.token`），不会写进网址、代码或仓库；
- 只随请求发送到 `https://api.github.com`；
- 点「清除」即可删除。公用电脑上用完请清除。

## 主题一览

| 主题 | 风格 | 适合 |
| --- | --- | --- |
| 暗夜 midnight | 深蓝渐变 + 柔光光斑 + 圆环 | 通用，默认 |
| 素纸 paper | 白底 + 同心圆环 | 浅色 README、文档站 |
| 霓虹 neon | 紫黑网格 + 青粉点缀 | 工具、AI、前端项目 |
| 日落 sunset | 暖橙渐变 + 太阳与山丘 | 创意、设计、生活类 |
| 终端 terminal | 墨绿扫描线 + 角标 + 等宽字体 | CLI、系统、脚本工具 |
| 极光 aurora | 深蓝 + 波浪光带 | 数据、基础库、开源组织 |

## 技术细节

- **零依赖、零构建**：原生 HTML + CSS + 三个普通脚本
  - `js/data.js`：主题与 GitHub 语言配色表
  - `js/card.js`：SVG 渲染与导出（不依赖 DOM 结构，可单独复用）
  - `js/app.js`：页面交互（解析输入、GitHub API、Token、URL 同步、历史记录）
- 卡片直接用字符串模板拼 SVG；文字排版（折行、字号自适应、Topics 截断）用离屏 Canvas 的 `measureText` 精确测量
- PNG 导出：把独立 SVG 画进 Canvas 再 `toBlob`（2x 缩放）
- 语言配色取自 GitHub linguist 的常用语言子集，未知语言回退到主题强调色
- 数据来源只有一个接口：`GET https://api.github.com/repos/{owner}/{repo}`

## 目录结构

```
index.html
css/style.css
js/data.js
js/card.js
js/app.js
assets/favicon.svg
assets/demo-card.svg
assets/screenshot.png
```

## 已知限制

- 只读取 GitHub 仓库接口的字段，卡片上没有贡献者、语言占比等更多数据；
- 匿名请求有速率限制，遇到时会提示原因并引导填写 Token；
- README 里的图片会被 GitHub 的 camo 缓存，更新 `card.svg` 后可能需要等一会儿才刷新，改个文件名可以立即生效。

## License

[MIT](LICENSE)
