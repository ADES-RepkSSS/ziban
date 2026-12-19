# 15 · 学习进度迁移文本

> 目的：家里人主要用网页版，没法像桌面版那样“存一个文件”。把学习进度编码成一整段
> 可以复制、粘贴的文本，换浏览器/换电脑时再还原。
>
> 不经过网络、不需要账号、不依赖 Electron 专有接口；Web 和桌面版通用。

## 1. 用户怎么用

入口在 **设置 → 学习记录 → 把学习记录带走**。

### 带走

1. 点 **生成进度文本**；
2. 点 **复制进度文本**；
3. 把整段文本发到微信“文件传输助手”、备忘录或邮件（只发给家里人）。

### 带回来

1. 在另一台设备打开设置页；
2. 把整段文本粘贴到“把另一台设备的进度带回来”；
3. 点 **检查这段进度**；
4. 看清摘要后点 **确认恢复**。

恢复会**替换**当前设备的学习记录；确认前会显示两边各有多少个字。
如果只是想在当前设备继续用，不需要恢复。

## 2. 文本格式

一行纯文本：

```text
ZIBAN-PROGRESS-1.<8位校验>.<base64url(UTF-8 JSON)>
```

示例（只展示开头）：

```text
ZIBAN-PROGRESS-1.0123abcd.eyJ2ZXJzaW9uIjoxLCJvbmJvYXJkZWQiOnRydWUsImNhcmRzIjp7...
```

- `ZIBAN-PROGRESS-1`：格式版本，不是日期或用户 ID；
- 8 位校验：FNV-1a 32-bit，只用来发现复制不全/被改动，**不是密码学签名**；
- 最后一段：完整 `ProgressState` 的 UTF-8 JSON，经 base64url 编码，无填充；
- 复制时夹带的空格、换行会在解析前去掉，聊天软件自动折行不影响；
- 当前格式不加密：**拿到这段文本的人就能看到并恢复里面的学习记录和设置**。文本里没有 API Key、密码、聊天内容或屏幕配置。

### 包含哪些字段

```text
version          格式版本
onboarded        是否看过欢迎引导
cards            每个认过的字：seen / lastSeenAt / dueAt / intervalDays
session          当前会话：cardIds / completedIds / startedAt / finishedAt
lastSessionDate  上次学习日期
settings         语速 / 拼音 / 字号 / 声音名称
stats            sessionsFinished / cardsFinished
```

也就是说：**认过的字、复习排期、当前会话、设置、统计**全部带上；不是只导出卡片 id。

## 3. 设计边界

- **不自动同步**：没有账号/云端；必须用户自己复制。复制到哪里由用户决定；
- **替换，不合并**：确认恢复会把本机进度换成文本里的进度；不提供按时间合并（合并容易制造冲突，先不做）；
- **不依赖 Electron**：只用 `navigator.clipboard`（失败时退回“选中 + `execCommand('copy')`”）、`<textarea>` 和 `localStorage`；
  不改 Electron 主进程/预加载，也不依赖 `zibanDesktop.copyText` 等桌面桥；
- **不落文件**：不生成下载文件、不写临时文件；只在页面内存和 `localStorage` 中；
- **校验失败不覆盖**：缺少开头、校验不对、截断、版本不对都会拒绝，当前进度不动；
- **恢复后立即写 `localStorage`**（key：`ziban.progress.v1`）；如果浏览器不让保存，会明确提示“当前页面已恢复但关掉会丢”；
- **大小**：550 张卡全部学过时，编码文本仍不到 600,000 字符上限；正常只有几 KB；
- **旧卡 id**：会按原样保留在 `cards` 里；当前字库删掉的词不会导致备份打不开，但也不会自动删记录；
- **API Key 不在文本里**：云端 TTS 的 Key 属于设备配置（桌面 `screen-config.json` / 网页 `ziban.cloudTts.v1`），不随学习记录迁移。

## 4. 代码位置

```text
packages/core/src/progressBackup.ts        编解码、校验、摘要、大小限制
packages/core/src/progressBackup.test.ts   7 条往返/损坏/550 卡测试
apps/web/src/app/ProgressProvider.tsx      restore(next) 写内存 + localStorage
apps/web/src/features/settings/ProgressTransferSection.tsx  设置页 UI
apps/web/src/features/settings/SettingsPage.tsx             入口与“学习记录”说明
apps/web/src/styles/settings.css           文本域与预览区样式
```

校验器只做确定性检查；它不判断“这个进度是不是你本人的”，也不验证卡片内容是否仍是当前版本。

## 5. 验收清单

- [x] `pnpm test`：74 个测试通过（新增 7 条进度备份测试）
- [x] `pnpm typecheck` / `pnpm check`：通过
- [x] 网页端端到端：生成 → 复制（剪贴板内容一致）→ 清空 localStorage → 粘贴 → 检查 → 确认恢复 → 卡片/设置/会话/统计一致
- [x] 网页端坏文本：缺开头/改字符/截断 → 拒绝，不覆盖当前进度
- [x] 桌面端端到端（Electron + 临时 userData）：生成 → 复制 → 清空 → 粘贴 → 确认恢复 → 数据一致
- [x] 550 张卡全部学过的长文本往返
- [ ] 真实跨设备（不同浏览器/系统）人工试用（待家里人实际试一次）

## 6. 相关文档

- [README](../README.md)
- [docs/09 部署与使用](09-deploy-and-use.md)
- [docs/13 个人开发者内容边界](13-maintainer-policy.md)
