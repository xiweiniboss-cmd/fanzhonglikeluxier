# fanzhonglikeluxier

把可乐站的可露希尔 CRT 皮肤，改一版做到 Google Antigravity 上。界面汉化走同一条 CDP 通道。不修改 `app.asar`，注入不到就当没皮肤。

需要 Node.js 22 或更高版本。

## 在自己电脑上试

1. 用调试端口启动 Antigravity，例如加上 `--remote-debugging-port=9222`。
2. 在本仓库目录执行 `npm start`（先构建，再盯着 9222 / 9223 / 9224）。只扫一轮可用 `npm run once`，没有端口时退出码 2。
3. 找不到调试端口时不会去改安装包，注入挂了就当没皮肤。

本地预览（不是实机）：用浏览器打开 `preview/workbench.html`，可看侧栏、顶栏、对话区的扫线和字。实机效果以你电脑上的 Antigravity 为准。

## 已锁定的方案

- 一条 CDP 通道：先改 DOM、叠皮肤，再跑汉化；纯 CSS 先后无所谓。只向 workbench 主界面打完整注入包（类型可以是 page 或 webview，须通过工作台探测）。DevTools、扩展页、worker、iframe 不打。
- 词库用社区现成词条（见 `vendor/i18n/`），跑在我们自己的注入里，不并别人的补丁脚本。
- 只翻界面文案。代码、终端、用户输入和用户消息不动；对不上就留原文，不让整页挂掉。
- 扫线和强发光只放侧栏、顶栏、对话区的面板根。编辑区只动边和字体。配色用可乐站的紫 `#7e0ee4` 和青 `#35e0d0`。
- 三枚 OFL 字体在 `fonts/`（与可乐站线上同一份），构建时写成 data URI 打进 `inject.js`。
- 中文的字号和行高在 `user/typography.css`。
- 桌宠挂在对话区右下角，默认 0.7 倍、大约 210×177，不越出面板、不进编辑器。气泡只留 Gemini、Claude、GPT 三行，数字用青；读不到的那条不出现，三条都空就藏起气泡，不写假数字。人物还是可露希尔那套动作，由本地守护进程在 `127.0.0.1` 提供 `assets/video/*.webm`，不要把视频打进 `inject.js`（片段不在 MIT 范围内，需自行放到该目录，见 `assets/video/README.md`）。额度优先读本机官方 `agy usage --json`（60 秒缓存），读不到再扫已打开的用量界面。官方是两池：Gemini 一池，Claude 与 GPT 共用一池，所以后两条可能是同一个已读到的数。预览页里的百分数只是排版示例，不是实机额度。
- 工作台淡背景用仓库里的 `assets/bg/wallpaper.webp`（约 197KB），由本地守护进程提供，不打进 `inject.js`。立绘只铺在侧栏、活动栏、顶栏、状态栏和对话区，约 20% 透明度；编辑器和终端保持实色，不挡代码。视频和原图、`workbench.jpg` 都不要进仓。
