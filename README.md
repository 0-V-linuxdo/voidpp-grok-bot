# Void++ for Grok Bot

Void++ 功能用 [Better Grok Bot](https://github.com/Unravl/better-grok-bot) 插件重写，跑在 **Grok Bot.app** 上。不改 `/Applications/Grok Bot.app`，不把 grok.com 油猴打进 Electron。

GPL-3.0-or-later。选择器对着本机 Grok Bot **0.79.3** 的 `sand-*` / `data-*`。

## 怎么用

1. 先装 Better Grok Bot（未签名第三方注入，见其 Safety）。
2. 本仓库 `bun run build`。
3. `bgb plugins install dist/vpp-<id>-<version>.bgbplugin`

不要 `asar` 补丁官方包。

## 已移植

| 插件 | Void++ 来源 | 做法 |
|---|---|---|
| Wider Chat | WiderChat | 限制 `.sand-transcript-row` 气泡宽度 |
| Composer Opacity | ComposerOpacity | form 透明，圆角 shell 上色 |
| Streamer Mode | StreamerMode | 糊侧栏头像/名、Settings 账号卡、文件夹名、bot 名与聊天标题；悬停暂时取消 |
| No Dictation | NoDictation | 藏听写麦，不动语音通话 |
| Auto Collapse | AutoCollapse | 点开 `data-streamdown=code-block` 折叠头 |
| User Quotes | UserQuotes | 用户气泡 `blockquote` / `data-docs-blockquote` |
| Complete Toast | CompleteToast | 另一个 bot 回复完成时 toast，点击打开该对话；正在看的对话不弹 |
| Message Timestamps | MessageTimestamps | 读原生 `<time datetime>` 画在气泡下 |
| Input History | InputHistory | ↑/↓ 翻历史；输入框上方 `n / N` HUD（点开列表）；Esc 回草稿；只在首/末行拦截方向键 |
| Export Chat | ExportChat | 对话右键菜单导出 JSON / Markdown / 纯文本 / HTML；可选顶栏按钮 |
| No Share Link | NoShareLink | 藏顶栏 Share |
| No Sidebar Identity | NoSidebarIdentity | 藏底栏账号名，留头像和 Connect apps |
| Custom Sidebar Identity | CustomSidebarIdentity | 设置里替换侧栏头像和显示名；空值保留官方内容；与藏侧栏名称共存；折叠 88px 轨道头像保持 36px |
| Response Notification | ResponseNotification | 回复完成时系统通知（点击打开对应对话）+ 默认完成提示音，可自定义 URL；默认仅窗口在后台时提醒 |
| Better Links | BetterLinks | 消息链接着色、可选已访问色，并把裸域名收成链接 |
| Cleaner | Cleaner | 菜单里藏升级 nag / 手机端推广；默认藏 Settings → General 统一套餐卡片 |
| Settings Flyout | SettingsFlyout | 顶栏 Plugins 面板（BGB 设置页在 0.79.3 不可用） |

## 不移植（以及原因）

Grok Bot 没有的表面：BetterImagine、BetterCanvas、BetterModeSelect、NoBuildStarters、NoGrokBot、AccountSwitcher、AvatarPluginsFlyout、CustomGreeting、Experiments、Icons.dev。

BGB 0.2.0 自带功能在 0.79.3 上 patch-failed，不要当成已有：Chat Search、Weekly Usage、Bot Instructions、Sidebar Folders、语音相关。

还要重做 client hook 的：BetterQuotes、BetterNavigator、MessageStars、CloneChats、BetterQueue、RecentTopics、ChatListStatus、UsageDisplay、CustomInstructions、Incognito、DownloadTTS、StableComposer、Starry、Oneko、NoTelemetry、SkillBlocker、BetterSidebar。

## 开发

```
bun run build
```

`dist/<id>/` 是解开的包，`dist/<id>-<version>.bgbplugin` 给 `bgb plugins install`。
