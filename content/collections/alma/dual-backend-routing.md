---
slug: dual-backend-routing
title: 一条消息怎么穿过 Go 与 Node 双后端？
description: 拆解 Alma 从 Node 渐进迁移到 Go 的双后端架构，用单测验证惰性唤醒 Node、内部桥接鉴权与跨端停止路由。
collection: alma
order: 80
kind: lesson
status: published
tags: [Alma, 双后端, NodeBridge, 路由, Go]
---

## 为什么仓库里同时有 `server-go/` 和 `electron/`？

刚打开 Alma 仓库的初学者常会困惑：明明 `electron/` 里已经有一套完整的 TypeScript 后端（`alma-server`），为什么又多出一个 `server-go/`？

答案是**渐进式迁移（Strangler Fig 模式）**。重写整个后端风险太高，Alma 的做法是：

1. 由 `server-go`（`cmd/alma-server`）对外独占默认端口 `23001`，接管客户端的 HTTP 和 WebSocket 连接。
2. 已经移植到 Go 的能力（如对话循环、消息树事务、设置读取、本地空闲停止）直接在 Go 里完成，**甚至根本不启动 Node 子进程**（惰性启动，Lazy Node）。
3. 尚未移植的能力（如部分插件、频道机器人、旧版代理逻辑）再按需唤醒背后的 Node 子进程，通过内部桥接 `nodebridge`（路径前缀 `/__alma_go/`，请求头带每次启动随机生成的 `X-Alma-Go-Secret`）转发。

想一想：如果一个房间里的 Agent 正在跑 B17 调查，用户突然点“停止生成”，这时 Node 可能还没启动，也可能正在跑着另一个任务。Go 应该自己停，还是转发给 Node 停？

<details><summary>展开核对，为什么不能只写一套“如果空闲就 Go 停”的逻辑？</summary><p>一旦 Node 被其他功能唤醒过，系统就不再处于空闲态。如果房间发出的停止指令只调用“空闲停止”，在 Node 已经启动后就会直接返回 false，导致 Go 自己跑的轮次或 Node 接手的轮次继续空转（对应仓库 postmortem/494）。必须先分清当前这一轮归谁管，再决定本地中断还是通过桥接把 stop_generation 发给 Node。</p></details>

<div class="alma-figure-scroll"><svg viewBox="0 0 640 226" role="img" aria-label="Go 与 Node 双后端分流示意图：客户端连接 23001 端口的 Go 服务端；已移植请求和 Node 空闲态通知直接在 Go 内消化；未迁移能力或 Node 托管轮次通过带密钥头的 nodebridge 唤醒并转发给 Node 子进程"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">双后端如何协作：Go 守住 23001 端口，按需惰性唤醒 Node 子进程</text><rect x="14" y="76" width="122" height="74" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="75" y="100" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">桌面 / 移动端</text><text x="75" y="118" fill="var(--muted)" font-size="9" text-anchor="middle">HTTP /api/*</text><text x="75" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">WS /ws/threads</text><path d="M136 113 H168" stroke="var(--accent)" stroke-width="1.6"/><path d="M162 109 L170 113 L162 117" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="172" y="46" width="198" height="134" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.8"/><text x="271" y="68" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">server-go (:23001)</text><rect x="186" y="80" width="170" height="38" rx="5" fill="var(--card)" stroke="var(--accent)"/><text x="271" y="96" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Go 原生路径</text><text x="271" y="111" fill="var(--muted)" font-size="8.5" text-anchor="middle">Turns · SQLite · LocalHub</text><rect x="186" y="128" width="170" height="38" rx="5" fill="var(--card)" stroke="var(--diagram-line)"/><text x="271" y="144" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">nodebridge (惰性判定)</text><text x="271" y="159" fill="var(--muted)" font-size="8.5" text-anchor="middle">Idle 时跳过纯缓存同步</text><path d="M370 98 H420" stroke="var(--accent)" stroke-width="1.6"/><path d="M414 94 L422 98 L414 102" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="395" y="90" fill="var(--accent)" font-size="8.5" font-weight="600" text-anchor="middle">直接返回</text><rect x="424" y="72" width="202" height="50" rx="7" fill="var(--accent)"/><text x="525" y="94" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">不唤醒 Node（零开销）</text><text x="525" y="110" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">SQLite 直读写 · 本地 WS 广播</text><path d="M370 150 H420" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="4 3"/><path d="M414 146 L422 150 L414 154" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="395" y="142" fill="var(--muted)" font-size="8.5" text-anchor="middle">/__alma_go/</text><rect x="424" y="132" width="202" height="50" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="525" y="153" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">Node 子进程 (electron/)</text><text x="525" y="169" fill="var(--muted)" font-size="8.5" text-anchor="middle">校验 X-Alma-Go-Secret · 兜底未迁移路由</text><text x="320" y="208" fill="var(--muted)" font-size="9.5" text-anchor="middle">对外始终只有一个端口与协议；内部按归属权与是否空闲决定留给 Go 还是桥接给 Node</text></svg></div>
<p class="alma-figure-caption">图 9.1 · Go 前端服务与惰性 Node 子进程的职责划分</p>

## 本地实验：验证“惰性不唤醒”与“跨端停止路由”

从 Alma 仓库根目录依次运行下面两组测试。第一组看 `nodebridge` 如何在 Node 空闲时拦截纯缓存通知；第二组看 `threads` 如何在 Node 空闲或唤醒状态下正确路由停止请求。

```bash
go -C server-go test ./internal/nodebridge -run '^TestIdleNotificationsSkipNode$' -count=1 -v
go -C server-go test ./internal/threads -run '^Test(G181StopIdle|StopWithNodeAwake)$' -count=1 -v
```

| 测试用例 | 模拟状态 | 关键断言 |
| --- | --- | --- |
| `TestIdleNotificationsSkipNode` | `Idle() == true` | 8 类纯缓存通知（设置、密钥、MCP 状态等）全部不触发 Node 命中；但需要写库的 `unindex` 仍命中 Node 1 次 |
| `TestG181StopIdle` | Node 空闲 | Go 自己跑的 `th1` 直接本地停止；无生成的 `th2` 广播带 `reason: "reset"` 的复位帧；Node 认领中的 `th3` 不越权处理 |
| `TestStopWithNodeAwake` | Node 已唤醒 | `StopIdle` 退场，由 `Stop` 接管：Go 独享轮次仍本地停，Node 经手的 `th3` 通过桥接通道发送 `stop_generation` |

### 源码跟读：如何按归属权路由停止请求

先看 `StopIdle`，它只在 Node 空闲（`s.local()`）时出手。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>threads/<wbr>stopidle.go:19–35</code></figcaption>

```go
func (s *Service) StopIdle(threadID string) bool {
	if s == nil || threadID == "" || !s.local() {
		return false
	}
	if s.stopPrep(threadID) {
		return true
	}
	if s.nodeLessTurn(s.goTurnOf(threadID)) {
		return s.localStopTurn(threadID)
	}
	if !TurnEntryInGo() || s.ctl.Gen.Busy(threadID) {
		return false
	}
	ctx, cancel := context.WithTimeout(context.Background(), controlTimeout)
	defer cancel()
	return s.resetStop(ctx, threadID)
}
```

</figure>

再看更通用的 `Stop`，无论 Node 是否已经启动，它都能把停止指令送到真正持有该轮次的一侧。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>threads/<wbr>stopidle.go:43–65</code></figcaption>

```go
func (s *Service) Stop(threadID string) bool {
	if s == nil || s.ctl == nil || threadID == "" {
		return false
	}
	if s.ctl.StopSubagents != nil {
		if ids := s.ctl.StopSubagents(threadID); len(ids) > 0 {
			log.Printf("[threads] thread %s: stop ended subagents %v", threadID, ids)
		}
	}
	if s.StopIdle(threadID) || s.stopPrep(threadID) {
		return true
	}
	if s.nodeLessTurn(s.goTurnOf(threadID)) {
		return s.localStopTurn(threadID) // Go's alone, with Node up too
	}
	if !s.ctl.Gen.Busy(threadID) || s.Channel == nil {
		return false
	}
	// A turn Node has a hand in (its own, a claimed send, a Go turn it
	// prepared): Node's stopGeneration, on the bridge the send went over, so
	// a stop never overtakes its send.
	ctx, cancel := context.WithTimeout(context.Background(), controlTimeout)
	defer cancel()
```

</figure>

注意第 61–63 行的注释：**必须走发送消息时同一条桥接通道把 `stop_generation` 送去 Node**。如果走另外一条 HTTP 捷径，停止信号可能比刚发出的启动请求更早到达 Node，结果停止扑了个空，生成随后才真正开始。

## 内部桥接的安全边界与 `ALMA_GO_ROUTES`

阅读 `server-go/cmd/alma-server/main.go` 顶部注释和 `server-go/internal/nodebridge/nodebridge.go`，还能学到两个很实用的工程设计：

- **单次启动随机密钥（`X-Alma-Go-Secret`）**：Node 的 `/__alma_go/*` 内部接口只校验这枚共享密钥，且外部代理绝不向公网或客户端透传 `/__alma_go/`，避免内部管理面暴露。
- **灰度回退开关（`ALMA_GO_ROUTES`）**：环境变量默认是 `all`；排查迁移期故障时，可以设成 `off`（退回纯代理模式，全部流量交给 Node）或 `-settings`（仅排除某一组路由），随时止损。

## 贯穿练习：追踪一次 B17 设置修改与中途停止

假设你刚启动 Alma，尚未触发任何插件或频道机器人，此时 Node 子进程处于空闲未启动状态：

1. 你在设置里改了一个外观选项，Go 写完 SQLite 后调用 `nodebridge.SettingsWritten`。这时会拉起 Node 进程吗？为什么？
2. 随后你让 Agent 查 B17，这轮任务完全由 Go 驱动（Node-less turn），同时另一个频道插件唤醒了 Node。你在中途点击停止，请求会走 `Stop` 里的哪一条分支？

<details><summary>展开核对</summary><p>1. 不会拉起 Node。因为 c.idle() 为真，纯缓存通知在 Go 侧被短路（仅通知 IdleSettings 检查是否需要启动频道机器人等），等以后真正启动 Node 时它会直接从 SQLite 读最新配置。2. 因为 Node 已唤醒，StopIdle 返回 false，但第 55 行的 s.nodeLessTurn(s.goTurnOf(threadID)) 为真，因此直接走 s.localStopTurn(threadID) 在 Go 内终止，不会多余地转发给 Node。</p></details>

后端的两条腿都看明白了，最后一章我们拉远镜头，看清 [Alma 的 Skill-first 哲学、多端形态与端到端加密中继](ecosystem-overview.html)。

源码节选自 Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
