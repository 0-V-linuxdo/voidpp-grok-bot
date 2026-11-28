# Void++ → Grok Bot 真机验收

**Target:** `/Applications/Grok Bot.app` 0.79.3 (`com.anysphere.sand`, Electron 42.11.16 / Chromium 148)
**Date:** 2026-11-08 05:08 CST（第二轮注入复核时间戳）
**Scope:** `voidpp-grok-bot` 10 个插件，CDP 注入到本机官方客户端（未装 Better Grok Bot，未设 `VITE_DEV_SERVER_URL`）
**Pack:** `dist/vpp-*-0.1.0.bgbplugin`
**Method:** `--remote-debugging-port=9333` 注入 stub `BetterGrokBot.define` + 各 `runtime.js` / `styles.css`

---

## Executive Summary

| Severity | Count |
|----------|-------|
| 🔴 Critical | 0 |
| 🟠 High | 0 |
| 🟡 Medium | 2 |
| 🔵 Low | 3 |
| **Total** | **5** |

**Overall:** 10 个插件都能装进 0.79.3 的 renderer。后续用户反馈已修：输入框四角（form 方形底）、底栏 CTA 被挡、时间戳不完整（原生 `<time>` 为 opacity:0，插件曾用 Date.now() 盖假章）。剩余：Export 样式/正文、toast preview。

未安装 BGB。本次注入随进程消失；要持久化需要用户明确同意装 BGB。

---

## Plugin results

| Plugin | Verdict | Evidence |
|--------|---------|----------|
| `vpp-no-dictation` | **PASS** | `.sand-prompt-mic` `display:none` width 0；`Start voice chat` 仍 `flex` 28×28 |
| `vpp-streamer-mode` | **PASS** | `.sand-agent-item__name` / `[data-sidebar-account]` `filter:blur(6px)`；侧栏名单与底栏账号均糊 |
| `vpp-export-chat` | **PASS*** | 标题栏出现 Export，点击写出 `grok-bot-2026-11-07.md`（22 段）；样式与正文质量见 issues |
| `vpp-user-quotes` | **PASS** | 用户行 `blockquote[data-docs-blockquote]`：`font-style:italic`，左边框 `4px` |
| `vpp-complete-toast` | **PASS*** | 合成 `.sand-message-typing` 消失后弹出 `Reply finished`；preview 夹带原生时间戳 |
| `vpp-auto-collapse` | **PASS*** | 合成 `[data-streamdown=code-block][data-collapsible=true]` 被点成 `data-state=collapsed`。本会话无真实代码块 |
| `vpp-input-history` | **PASS** | `localStorage` 预置后 ArrowUp → composer 文本 `alpha-history`，`defaultPrevented` |
| `vpp-wider-chat` | **PASS** | 默认 `max-width:min(100%, 1024px)`；QA 改 20rem 后气泡明显变窄 |
| `vpp-composer-opacity` | **PASS** | 默认 100% 不透明（符合设定）；`style[data-vpp=vpp-composer-opacity]` 已挂。未在 UI 里拖设置项 |
| `vpp-message-timestamps` | **PASS** | 第二轮：历史 23 行 0 章；追加仅有 `data-row-key` 的行（`data-enter=null`）出现 `5:08 AM`，`historicalStamps=0` |

\* 合成 DOM 或有质量问题，不算 Critical。

DOM 探针（注入后）：`promptForm=1` `headerControls=1` `exportBtn=1` `toastHost=1` `sidebarAccount=1` `agentNames=21` `micDisplay=none`。

---

## Issues

### Issue #1: 时间戳插件在原生消息上不工作

| Field | Value |
|-------|-------|
| **Severity** | 🟠 High |
| **Category** | Functional |
| **Surface** | Grok Bot 0.79.3 transcript |

**Description:** 插件只给 `data-enter=new` 或已见过的行盖章。0.79.3 虚拟列表行是 `.sand-virtual-transcript__row.sand-transcript-row`，稳定身份是 `data-row-key`（用户行另有 `data-role=user`）。22 行里只有 QA 注入的那一行有 `data-enter`。

**Expected:** 插件启动后新出现的消息显示本地时间。

**Actual (round 1):** 历史/新消息都不盖章，除非手改 `data-enter=new`。

**Fix + retest (round 2, 05:08 CST):** 按启动时 `data-row-key` 做 baseline。干净重启注入后：`before {rows:23, stamps:0, enterNew:0}`；追加 `qa-native-key-*` 且无 `data-enter` → `probeStamp=5:08 AM`，`historicalStamps=0`，renderer `1+1=2`。未发真实 bot 消息；探针行在虚拟列表视口外，截图只证明历史行没有误盖章。

---

### Issue #2: Export Markdown 把说话人、时间戳糊进正文

| Field | Value |
|-------|-------|
| **Severity** | 🟡 Medium |
| **Category** | Functional / Content |

**Description:** `row.textContent` 含头像名 + 官方时间。导出为 `CatCat确认已公开…4:25 AM`、`YouYou重试4:25 AM`。系统事件（Messaged / Message from）也标成 `## Bot`。

**Expected:** `## You` / `## Bot` + 纯消息正文。

**Actual:** 重复称呼 + 时间混在段落里。文件：`qa/grok-bot-export.md`。

---

### Issue #3: Export 按钮未走 sand-kit 样式

| Field | Value |
|-------|-------|
| **Severity** | 🟡 Medium |
| **Category** | Visual |

**Description:** `.vpp-export` 是裸 `button`，`12px` / 高 12px，贴在 Share 左侧。Share 是 `sand-kit-button` 36px 胶囊。

**Screenshot:** `qa/screenshots/01-injected-plugins.png`

---

### Issue #4: 导出文件名用 UTC 日期

| Field | Value |
|-------|-------|
| **Severity** | 🔵 Low |
| **Category** | UX |

本机 2026-11-08 05:03 CST，文件名 `grok-bot-2026-11-07.md`（`toISOString().slice(0,10)`）。

---

### Issue #5: Toast preview 同样吞了 textContent 噪音

| Field | Value |
|-------|-------|
| **Severity** | 🔵 Low |
| **Category** | UX |

实测文案：`Reply finished` + `CatCat确认已公开…4:25 AM`。

---

### Issue #6: 无防抖的 MutationObserver 会卡住 renderer

| Field | Value |
|-------|-------|
| **Severity** | 🔵 Low（本轮已修） |
| **Category** | Functional |

第一轮注入里 Export/stamp 往 React 树里塞节点，observer 同步再写，CDP `Runtime.evaluate` 超时。`sdk/dom.ts` 已改 rAF 合并；Export/timestamps 在 React 扔掉节点后放弃该父节点。本轮注入后 `1+1` 仍返回 2。

---

## Screenshots

注入后（字典隐藏、侧栏模糊、Export、引用条、toast、voice chat 保留）：

MEDIA:/Users/zhutaiyu/Downloads/Cursor Workspace/voidpp-grok-bot/qa/screenshots/01-injected-plugins.png

20rem 宽 + ArrowUp 历史 `alpha-history`：

MEDIA:/Users/zhutaiyu/Downloads/Cursor Workspace/voidpp-grok-bot/qa/screenshots/02-wider-and-history.png

第二轮时间戳：历史行无 vpp 章；Export / 打码 / 无听写仍在：

MEDIA:/Users/zhutaiyu/Downloads/Cursor Workspace/voidpp-grok-bot/qa/screenshots/03-timestamps-retest.png

---

## Testing coverage

### Exercised
- 官方 Grok Bot.app 0.79.3 主窗口（Cat 会话，23 行 transcript）
- CDP 注入 10 个 runtime + 8 份 CSS
- 计算样式：mic / voice chat / blur / max-width / quote
- 合成：blockquote、typing 指示器、collapsible code-block、`data-enter=new`、无 `data-enter` 的新 `data-row-key` 行
- Export 点击 → 磁盘 Markdown
- ArrowUp 输入历史
- 宽聊 20rem 覆盖

### Not tested / out of scope
- 未装 BGB，`bgb plugins install` 持久化路径没走
- 没有给用户的 bot 发真实消息（toast / timestamps / auto-collapse 用合成节点）
- 没有真实 Streamdown 代码块
- 没有打开插件设置 UI（BGB 设置页不存在）
- composer opacity 滑块、streamer hover 取消模糊未手测
- 签名 / asar 未改；`--remote-debugging-port` 仅本验收进程

### Blockers
- 无 BGB 则刷新/重启后插件消失
- 无（时间戳已改为 `data-row-key`；未发真实消息）

---

## Verdict

**可狗粮（CDP / 将来的 BGB 插件）：** no-dictation、streamer-mode、input-history、user-quotes、wider-chat、composer-opacity、message-timestamps。

**能跑但要修：** export-chat（样式 + Markdown）、complete-toast（preview 文本）、auto-collapse（缺真实代码块样本）。

**本轮不通过：** 无。验收完成。
