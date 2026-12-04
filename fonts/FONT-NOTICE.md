# 字体说明

本皮肤在 `fonts/` 附带以下字体，构建时由 `scripts/build.mjs` 写成 data URI 打进 `dist-bundle/inject.js`。页面里相对路径加载不了这些文件。

## Fusion Pixel 12px（界面正文）

- `proportional.woff2` — Fusion Pixel 12px Proportional SC
- `monospaced.woff2` — Fusion Pixel 12px Monospaced SC
- 作者：TakWolf（https://takwolf.com）
- 上游：https://github.com/TakWolf/fusion-pixel-font
- 与可乐站线上 `/fonts/*.woff2` 为同一份文件
- 许可证：SIL Open Font License 1.1（全文见 `LICENSE-FONT`）

## Orbitron 900（仅拉丁字标）

- `orbitron-900.woff2` — Orbitron Black，latin 子集
- 作者：Matt McInerney（The League of Moveable Type）
- Copyright 2018 The Orbitron Project Authors (https://github.com/theleagueof/orbitron)
- 上游：https://github.com/theleagueof/orbitron
- 许可证：SIL Open Font License 1.1（全文见 `LICENSE-FONT`）
- 用途：仅 `.cl-latin-wordmark`；不要用在汉化后的中文标题上。
