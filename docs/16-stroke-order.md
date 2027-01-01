# 16 · 看笔顺

> 需求：老人正在学写字，只需要**看笔顺**，不需要跟着写、不要新增一排按钮。
>
> 做法：点汉字 → 原插图位置换成该字的笔顺演示并自动读这个字，同时完整播放一遍；
> 点笔顺区域 → 一笔一笔播放。网页版和桌面版同一套代码。

## 1. 交互

### 初始

卡片正常显示插图和汉字。插图上仍可点击“听图”。

### 点一次汉字

1. 自动朗读这个字（沿用 `useCardSpeech.playChar`，并取消尚未开始的整卡自动朗读）；
2. 原 SVG 插图位置替换成该字的 Hanzi Writer 笔顺区域；
3. 自动完整播放一遍笔顺；
4. 方形区域下方用小字显示 `共 N 笔`，不覆盖字形，也不再加提示气泡。

同一个字再点一次：重新完整播放，并重新朗读。
点本词里的另一个字：切换到那个字并完整播放。

### 点笔顺区域（原 SVG 位置）

- 从空白轮廓开始，点一下播放**下一笔**；
- 已画出的笔画保留，区域下方小字显示 `第 X 笔 / 共 N 笔`；
- 全部画完后小字回到 `共 N 笔`；再点一下从第一笔重新逐笔；
- 自动播放途中点区域，会回到第一笔并改为手动逐笔；
- 手动播放某一笔的动画期间重复点会忽略（每笔约半秒），不会乱跳；
- 原来的两个覆盖在字形上的提示框已移除；点击操作说明只保留在按钮的无障碍 `aria-label` 里。

### 切换卡片

学习页点“下一个”或进入另一张卡时，自动回到插图状态。没有新增按钮，没有新增页面或路由。

## 2. 数据

- 运行时库：`hanzi-writer@3.7.3`（MIT，SVG 渲染，浏览器/Electron 通用）；
- 数据源：`hanzi-writer-data@2.0.1` 的按字 JSON（Make Me a Hanzi，Arphic Public License）；
- 仅裁剪当前 550 张卡目标词出现的 **526 个唯一汉字**，共 **1273 KB**，单字中位数约 2 KB；
- 按 Unicode 码点命名：`药` → `apps/web/public/stroke-data/836f.json`；
- 运行时只 `fetch` 当前字的数据，不把 526 个字全部打进首屏；没有 CDN/外网请求；
- 许可证全文和来源说明随数据放在 `apps/web/public/stroke-data/`（`ARPHICPL.TXT`、`HANZI-WRITER-LICENSE.txt`、`README.txt`）；根 [NOTICE](../NOTICE) 已补充归属。

重建/校验：

```bash
pnpm stroke:build
```

`scripts/build-stroke-data.mjs` 读取 `cards.generated.json`，任何一个目标字缺数据或 `strokes/medians` 不一致都会失败。`pnpm dev`、`pnpm build`、`pnpm desktop:build` 已串入 `stroke:build`。

## 3. 代码

```text
scripts/build-stroke-data.mjs                   裁剪数据、manifest、许可证
apps/web/public/stroke-data/                    生成物（526 JSON + manifest + 许可证）
apps/web/src/features/learn/strokeData.ts       当前字加载 + 校验 + 内存缓存
apps/web/src/features/learn/StrokeMedia.tsx     笔顺区域与播放状态机
apps/web/src/features/learn/CardStage.tsx       点字换图、自动朗读、换卡复位
apps/web/src/features/learn/strokeData.test.ts  码点映射 + 526 字覆盖测试
apps/web/src/components/WordText.tsx            点字的无障碍说明
apps/web/src/styles/components.css / learn.css  笔顺区域样式；移动端保证宽度
```

没有改 Electron 主进程、preload、IPC 或桌面桥；`app://` 下用相对路径读取本地 JSON，CSP 的 `connect-src 'self'` 已覆盖。

> 对齐注意：`hanzi-writer@3.7.3` 生成的 `<svg>` 默认没有 `viewBox`，如果直接用 CSS 把 400px 的 SVG 缩到手机宽度，字形会偏移/被裁切。`StrokeMedia.tsx` 给 SVG 补 `viewBox="0 0 400 400"` + `preserveAspectRatio="xMidYMid meet"`，并用 `MutationObserver` 在 `setCharacter()` 重建 SVG 后重新补上；不要删。

## 4. 已知边界

- 不支持“跟着写”、评分、笔顺练习记录；按需求不做；
- 点字后没有单独的“回插图”按钮；切到下一张卡/重新进入卡片会回到插图；
- 不朗读笔画名称（如“横折钩”），只自动读这个字；
- 当前 526 个目标字数据覆盖率 100%；以后新增词卡若缺笔顺，`stroke:build` 会报错，界面也会显示“这个字的笔顺暂时看不了”而不是空白；
- 极慢设备上完整动画约 8–10 秒；点击区域可随时改为逐笔；
- 手机（≤560px 宽）笔顺区域按 `min(100%, 94vw, 440px)` 保持 1:1 尽量占满宽度，390px 视口下按钮 354×354、SVG 340×340（旧的 32vh/300px 上限已不用于笔顺）；桌面按 50vh、上限 480px（1280×900 实测按钮 450px）。

## 5. 验收

- `pnpm test`：76 个测试通过（新增 2 条笔顺数据测试）
- `pnpm typecheck`、`pnpm check`：通过
- 网页端（Edge，1280×900 与 390×844 移动视口）：
  - 点“药” → 插图位置换成笔顺 SVG，自动读字，自动完整播放；
  - 自动播放途中点区域 → 第 1 笔；再点 → 第 2 笔 … 到第 9 笔；再点重新第 1 笔；
  - 再点“药” → 重新完整播放；
  - 点“高血压”的“血” → 只切换并播放“血”，自动读“血”；
  - 点“下一个” → 回到插图；
  - 只有 `stroke-data/836f.json`、`8840.json` 等本地请求，无外部请求、无页面报错；
- `pnpm desktop:build` 后由 Electron 构建加载同一份 dist/public 数据（见当前提交构建验证）。
