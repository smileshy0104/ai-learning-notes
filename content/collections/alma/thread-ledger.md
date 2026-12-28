---
slug: thread-ledger
title: 流式消息为什么会“凭空消失”或浮入两次？
description: 从 Alma 的两次 P0/P2 事故复盘出发，用 Go 对账单测验证快照合并、删除凭证与发送身份 SendKey。
collection: alma
order: 60
kind: lesson
status: published
tags: [Alma, 状态对账, Ledger, WebSocket, Go]
---

## 刚发完消息，回复怎么不见了？

前六章我们一直在服务端看 Agent 怎样调工具、改指令和交报告。现在把视角切到用户面前的聊天窗口：你刚发出“查一下 B17”，助手一边流式吐字，页面一边从服务端拉取最新线程快照。

想象下面这段时间线：

1. `t = 100`：前端发出拉取请求 `GET /api/threads/t1`，此时数据库里只有用户消息 `user1`。
2. `t = 200`：WebSocket 实时推来助手消息 `assistant1`（写着 `B17 expected 200, got 500`）。
3. `t = 300`：第 1 步发出的旧快照终于返回，里面仍然只有 `[user1]`。

如果前端直接执行 `setMessages(snapshot.messages)`，屏幕上会发生什么？

<details><summary>展开核对，为什么旧快照会抹掉新消息？</summary><p>刚流式渲染出来的 assistant1 会整条消失，直到用户手动刷新页面才回来。问题不在数据库——数据库里消息一直在，而是前端把一个发起时间更早（t=100）的快照，无条件覆盖到了更新（t=200）的实时状态上。</p></details>

这就是 Alma 历史上反复爆发的 P0 事故家族（复盘见仓库 `postmortem/011-thread-state-snapshot-clobber.md`）。它的根源不是某一行写错，而是聊天列表同时存在多个事实来源：WebSocket 实时流、缓存预热对象、异步拉取快照、乐观插入气泡。只要任意一处做“整包覆盖”，就会把用户正在看的回复吞掉。

## 用一条铁律收口：删除必须出示凭证

Alma 把跨端对账规则收口到了同一份规范：TypeScript 参考实现在 `shared/lib/threadStateLedger.ts`，桌面原生端 Go 移植在 `desktop-native/internal/ledger/ledger.go`。

核心不变量只有一句话：**快照要从屏幕上删掉一条消息，必须出示凭证**——要么这条消息被明确登记了删除/回滚墓碑（`tombstone`），要么快照来自一次**发起时间晚于该消息最后一次实时写入**的服务端拉取（例如用户主动切换了历史版本分支）。其余情况一律只合并不删；来自本地缓存的对象（比如切换 `isGenerating` 状态补丁）更是绝对不能碰消息数组。

<div class="alma-figure-scroll"><svg viewBox="0 0 640 228" role="img" aria-label="线程状态账本三路分流示意图：收到线程对象先经 DecideSnapshotApplication 判断；只有真拉取才走 ReconcileSnapshot 按 requestedAt 对账；无实时状态且非新聊握手则 Block 拒绝用旧缓存垫底；其余走 ApplyCacheMetadata 只改元数据不碰消息列表"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">收到一个线程快照时，Ledger 如何防止旧数据吞掉实时消息</text><rect x="14" y="82" width="136" height="66" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="82" y="104" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">收到线程对象</text><text x="82" y="121" fill="var(--ink)" font-size="9" text-anchor="middle">拉取响应 / 缓存补丁</text><text x="82" y="136" fill="var(--muted)" font-size="8.5" text-anchor="middle">DecideSnapshotApplication</text><path d="M150 115 H182 M182 56 V174 M182 56 H206 M182 115 H206 M182 174 H206" fill="none" stroke="var(--accent)" stroke-width="1.5"/><path d="M201 52 L208 56 L201 60 M201 111 L208 115 L201 119 M201 170 L208 174 L201 178" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="210" y="36" width="148" height="40" rx="6" fill="var(--accent)"/><text x="284" y="53" fill="var(--on-accent)" font-size="9.5" font-weight="700" text-anchor="middle">① 真拉取 (Reconcile)</text><text x="284" y="68" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">isGenuineFetch == true</text><rect x="210" y="95" width="148" height="40" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="284" y="112" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">② 拦截 (Block)</text><text x="284" y="127" fill="var(--muted)" font-size="8.5" text-anchor="middle">无实时状态且非首次握手</text><rect x="210" y="154" width="148" height="40" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="284" y="171" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">③ 仅元数据 (CacheMeta)</text><text x="284" y="186" fill="var(--muted)" font-size="8.5" text-anchor="middle">状态补丁 / 重复投递快照</text><path d="M358 56 H386 M358 115 H386 M358 174 H386" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M381 52 L388 56 L381 60 M381 111 L388 115 L381 119 M381 170 L388 174 L381 178" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><rect x="390" y="36" width="236" height="40" rx="6" fill="var(--card)" stroke="var(--accent)"/><text x="508" y="53" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">比对 liveWriteTime 与 requestedAt</text><text x="508" y="68" fill="var(--muted)" font-size="8.5" text-anchor="middle">新于拉取则保留，旧于拉取才权威移除</text><rect x="390" y="95" width="236" height="40" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="508" y="112" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">保持加载态，禁止旧缓存冒充历史</text><text x="508" y="127" fill="var(--muted)" font-size="8.5" text-anchor="middle">等待本次进页后的真拉取到达</text><rect x="390" y="154" width="236" height="40" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="508" y="171" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">只更新标题 / isGenerating 等字段</text><text x="508" y="186" fill="var(--muted)" font-size="8.5" text-anchor="middle">原封不动保留 prev.Messages</text><text x="320" y="216" fill="var(--muted)" font-size="9.5" text-anchor="middle">三条路径优先级固定；此外还有 VanishGuard 在提交后兜底恢复无凭证丢失的消息</text></svg></div>
<p class="alma-figure-caption">图 7.1 · DecideSnapshotApplication 的三路分流与 requestedAt 凭证检查</p>

## 本地运行桌面端账本单测

这次我们从 Alma 仓库根目录运行 `desktop-native` 的纯 Go 单测，同样无需模型密钥和桌面界面。

```bash
go -C desktop-native test ./internal/ledger -run '^Test(ApplyCacheMetadataKeepsLive|ReconcileKeepsLaterLiveWrites|ReconcileVersionSwitchDrops|SendKey)$' -count=1 -v
```

| 测试用例 | 模拟场景 | 断言守住的规则 |
| --- | --- | --- |
| `TestApplyCacheMetadataKeepsLive` | 缓存只剩 `user1`，但把 `IsGenerating` 改为 `false` | 必须更新状态标志，同时保住实时列表里的 `assistant1` |
| `TestReconcileKeepsLaterLiveWrites` | `requestedAt` 早于 `assistant1` 的实时写入时间 | 旧快照不含 `assistant1` 也不得删除，合并后两者都在 |
| `TestReconcileVersionSwitchDrops` | `requestedAt` 晚于 `assistant1-v1` 的写入时间 | 服务端权威切换到 `v2`，允许丢弃 `v1` 并记入 `pathDropped` |
| `TestSendKey` | 乐观气泡换成服务端落库行 | 两者共享同一个 `SendKey`，UI 行身份不断裂 |

### 源码跟读：三路决策与时间围栏

先看决策函数。它只有 8 行，但顺序不能颠倒。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>desktop-native/<wbr>internal/<wbr>ledger/<wbr>ledger.go:167–176</code></figcaption>

```go
// DecideSnapshotApplication is THE decision (precedence matters).
func DecideSnapshotApplication(isGenuineFetch, hasLiveState, isNewChatHandshake bool) Application {
	if isGenuineFetch {
		return Reconcile
	}
	if !hasLiveState && !isNewChatHandshake {
		return Block
	}
	return CacheMetadata
}
```

</figure>

再看 `ReconcileSnapshot` 处理“本地有、但快照里没有”的消息时怎么做裁决。留意 `lt > requestedAt` 这道时间围栏。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>desktop-native/<wbr>internal/<wbr>ledger/<wbr>ledger.go:343–360</code></figcaption>

```go
	for k, lm := range prev.Messages {
		if baseIDs[lm.ID] || l.IsTombstoned(lm.ID) {
			continue
		}
		if IsOptimistic(lm.ID) {
			if claims[lm.ID] {
				continue
			}
			if s := lm.Metadata.SlotID; s != "" && slots[s] {
				continue
			}
			cur = l.mergeHeld(cur, lm, prev.Messages, k)
			continue
		}
		if lt, ok := l.LiveWriteTime(lm.ID); ok && lt > requestedAt {
			cur = l.mergeHeld(cur, lm, prev.Messages, k)
		} else {
			dropped = append(dropped, lm.ID)
```

</figure>

逐条拆解这段循环：

1. 快照里已经有这条消息，或它已被打上删除墓碑（`IsTombstoned`），直接跳过。
2. 如果它是前端先画出来的乐观占位气泡（`optimistic-...`），先看快照里有没有真实消息通过 `claims[lm.ID]`（即回传的 `optimisticId`）认领了它，或者占了同一个槽位 `SlotID`。已被认领就自然退场，否则继续留在原位。
3. 对真实消息，拿最后一次实时写入时间 `lt` 与本次拉取的发起时间 `requestedAt` 比较。`lt > requestedAt` 说明消息是拉取开始之后才到的，快照当然不会有它，必须保留在原位置；反之说明服务端在拉取时完全有机会返回它却没返回，才算权威移除。

<details><summary>如果把 requestedAt 改成“收到响应的时间”而不是“发起请求的时间”，会出什么问题？</summary><p>在 t=100 发起、t=300 返回的例子里，如果用 t=300 当时间戳，它比 t=200 的实时写入更大，程序就会误以为这份旧快照更新，直接把刚流式到达的 assistant1 删掉。时间围栏必须在请求发出前捕获。</p></details>

## 另一个高频坑：气泡为什么会“浮入两次”？

解决了消息消失，前端还有一类反复回归的视觉故障（复盘见 `postmortem/364-sent-bubble-floats-in-twice.md`）：用户发完消息，气泡浮入上屏，半秒后又从底部跳上来一次。

原因在于**身份选错了**：发送瞬间气泡的 ID 是客户端生成的 `optimistic-1700000`，半秒后服务端落库回传真实 ID `msg-981`。如果列表行 key 或入场动画都按 `m.ID` 记，换行时界面就会把它当成一条从未见过的新消息，重新挂载并再播一遍动画。

Alma 的解法是引入跨替换周期不变的 `SendKey`：

<figure class="source-excerpt">
<figcaption>Alma · Go <code>desktop-native/<wbr>internal/<wbr>ledger/<wbr>ledger.go:65–70</code></figcaption>

```go
func SendKey(m *api.Message) string {
	if oid := m.Metadata.OptimisticID; oid != "" {
		return oid
	}
	return m.ID
}
```

</figure>

发送时客户端把 `optimisticId` 带给服务端，服务端存进数据库行的 `metadata` 里。之后无论是 WebSocket 回传还是重新拉取快照，`SendKey` 返回的都是同一个 `optimistic-...`，气泡的高度、展开态和入场动画全部平滑延续，不会重播。

除此之外，广播事件也要避免语义复用（见 `postmortem/012-ambiguous-broadcast-semantics.md`）：例如解卡用的空闲复位必须带上 `reason: 'reset'`，不能和“一轮生成真正结束”共用裸事件，否则重试过程中的界面状态会被假完成信号误清空。

## 贯穿练习：排查 B17 报告消失事故

假设你在窗口里提交了“查一下 B17”，时间线如下：

- `t = 10`：客户端放上乐观气泡 `optimistic-b17`。
- `t = 20`：切页触发一次线程拉取，捕获 `requestedAt = 20`。
- `t = 30`：服务端广播 `message_added`，真实用户消息 `u-b17` 带 `optimisticId: "optimistic-b17"`，随后 `t = 40` 流式到达助手报告 `a-b17`（`MarkLiveWrite` 记录为 `40`）。
- `t = 50`：`t = 20` 那次拉取终于返回，只含 `[u-b17]`。

请问对账后列表里有哪些消息？`u-b17` 的 `SendKey` 是什么？

<details><summary>展开核对</summary><p>列表同时保留 u-b17 和 a-b17：u-b17 已在快照中，a-b17 的实时写入时间 40 大于 requestedAt=20，受时间围栏保护不会被删。u-b17 的 SendKey 是 "optimistic-b17"，与乐观气泡一致，不会触发二次浮入。</p></details>

前端稳住了，下一章我们钻进数据库，看看[对话历史、重试分支和崩溃回滚怎样原子落库](storage-schema.html)。

源码节选自 Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
