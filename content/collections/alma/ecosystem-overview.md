---
slug: ecosystem-overview
title: 全景版图：Skill-first、多端客户端与加密中继
description: 把前九章拼回完整的 Alma 工程地图：理解 Skill + CLI 架构、Go+MyGo 跨桌面与浏览器编译，以及手机远程连接的端到端加密协议。
collection: alma
order: 90
kind: lesson
status: published
tags: [Alma, Skill-first, MyGo, E2E 加密, 架构全景]
---

## 为什么 Alma 反对不停地加“内置工具”？

学完前九章，你已经打通了 Agent 循环、工具发现、记忆压缩、状态对账、SQLite 事务和双后端路由。最后这一章我们退后一步，看清 `CLAUDE.md` 里排在最前面的那条架构宣言：

> **Alma must be skill-first architecture! Never depend on or add any built-in tools — this is how it evolves itself.**

传统 Agent 往往每接一个新能力（查日历、控浏览器、发通知）就往代码里硬编码一个新 Tool Schema。工具一多，模型上下文迅速膨胀，改一次参数还得重新发版。Alma 选择了另一条路：

- **底层只保留极少数的通用执行器**（如 `Bash`、`Read`、`Write`）。
- **把领域知识写成自包含的 Skill**（`electron/skills/bundled/*/SKILL.md`），用清晰步骤教 Agent 在什么时候通过 `Bash` 调用 CLI 命令（比如 `alma browser`、`alma send file`）。
- **把客户端与多 Agent 聚合成统一界面**：Alma 不只跑自己的 Agent，还作为 `herdr` 的图形客户端，把本机或远程的 Claude Code、Codex、pi 统一渲染成聊天会话，提醒你哪一个 Agent 正在等你拍板。

## 一份代码库里的五个端

对照仓库根目录的文件夹，整张工程地图其实非常规整：

| 目录 | 技术栈 | 职责 |
| --- | --- | --- |
| `desktop-native/` | Go + MyGo（GPU 绘制） | macOS / Windows / Linux 桌面客户端；同一套代码用 `GOOS=js GOARCH=wasm` 编译出浏览器 Web UI |
| `server-go/` + `electron/` | Go + TypeScript (Node) | 本地 `alma-server` 双后端（23001 端口），负责模型调用、SQLite 持久化、Skills、MCP 与渠道机器人 |
| `shared/` | TypeScript / JSON | 跨端共享契约：多语言文案（`locales`）、线程账本参考规范、主题与中继加密向量 |
| `ios-native/`、`android-native/` | SwiftUI / Jetpack Compose | 手机端客户端，外出时接管审批和回复 |
| `relay-server/` | Cloudflare Workers / Durable Objects | 连接手机与桌面端的公网中继，**只转发密文，看不到对话明文** |

<div class="alma-figure-scroll"><svg viewBox="0 0 640 220" role="img" aria-label="Alma 端到端加密中继握手示意图：手机端发起 P-256 临时公钥和随机数，桌面端计算 ECDH 共享密钥并用配对码作盐经 HKDF 派生双向 AES 密钥与确认标签；中继服务器只转发密文，滑动窗口拦截重放帧"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">手机连桌面端：中继只传密文，密钥由 ECDH + 配对码现场派生</text><rect x="14" y="46" width="152" height="122" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="90" y="68" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">手机端 (Initiator)</text><text x="90" y="90" fill="var(--muted)" font-size="9" text-anchor="middle">iOS / Android App</text><text x="90" y="110" fill="var(--ink)" font-size="8.5" text-anchor="middle">生成临时密钥 epk_i + n_i</text><text x="90" y="130" fill="var(--ink)" font-size="8.5" text-anchor="middle">核验 confirm-r 后回 ok</text><text x="90" y="152" fill="var(--accent)" font-size="8.5" font-weight="600" text-anchor="middle">持有配对码 Code</text><rect x="236" y="54" width="168" height="106" rx="8" fill="var(--card)" stroke="var(--diagram-line)" stroke-dasharray="5 3"/><text x="320" y="78" fill="var(--muted)" font-size="10.5" font-weight="700" text-anchor="middle">relay-server (盲转发)</text><text x="320" y="100" fill="var(--ink)" font-size="9" text-anchor="middle">只凭 RoutingToken 路由</text><text x="320" y="118" fill="var(--muted)" font-size="8.5" text-anchor="middle">无配对码 · 无私钥</text><text x="320" y="138" fill="var(--muted)" font-size="8.5" text-anchor="middle">永远只能看到 AEAD 密文</text><rect x="474" y="46" width="152" height="122" rx="8" fill="var(--accent)"/><text x="550" y="68" fill="var(--on-accent)" font-size="10.5" font-weight="700" text-anchor="middle">桌面端 (Responder)</text><text x="550" y="90" fill="var(--on-accent)" font-size="9" text-anchor="middle">server-go/relaye2e</text><text x="550" y="110" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">ECDH(sk_r, epk_i)</text><text x="550" y="130" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">HKDF → C2S / S2C 密钥</text><text x="550" y="152" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">1024 帧防重放滑动窗</text><path d="M166 86 H234" stroke="var(--accent)" stroke-width="1.5"/><path d="M229 82 L236 86 L229 90" fill="none" stroke="var(--accent)" stroke-width="1.5"/><path d="M404 86 H472" stroke="var(--accent)" stroke-width="1.5"/><path d="M467 82 L474 86 L467 90" fill="none" stroke="var(--accent)" stroke-width="1.5"/><text x="200" y="79" fill="var(--accent)" font-size="8.5" text-anchor="middle">hi</text><text x="438" y="79" fill="var(--accent)" font-size="8.5" text-anchor="middle">hi</text><path d="M474 128 H406" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M411 124 L404 128 L411 132" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M236 128 H168" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M173 124 L166 128 L173 132" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="438" y="143" fill="var(--muted)" font-size="8.5" text-anchor="middle">密文帧</text><text x="200" y="143" fill="var(--muted)" font-size="8.5" text-anchor="middle">密文帧</text><text x="320" y="200" fill="var(--muted)" font-size="9.5" text-anchor="middle">即使公网中继被完全攻破或重放旧报文，也无法解密聊天记录或强行踢断正常会话</text></svg></div>
<p class="alma-figure-caption">图 10.1 · Alma 手机远程访问的端到端加密通道与防重放设计</p>

## 本地实验：验证端到端加密向量与重放防护

从 Alma 仓库根目录运行 `relaye2e` 的两组测试。第一组用跨语言固定向量验证 Go 与 TypeScript（WebCrypto）派生的密钥、密文逐字节一致；第二组验证重放旧帧会被安静丢弃而不会断开正常会话。

```bash
go -C server-go test ./internal/relaye2e -run '^Test(CryptoVectors|SessionDropsReplayedFrames)$' -count=1 -v
```

### 源码跟读：配对码如何锁死会话密钥

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>relaye2e/<wbr>crypto.go:99–135</code></figcaption>

```go
func DeriveSessionKeys(p DeriveParams) (*SessionKeys, error) {
	peer, err := ecdh.P256().NewPublicKey(p.PeerPublicRaw)
	if err != nil {
		return nil, err
	}
	shared, err := p.Private.ECDH(peer)
	if err != nil {
		return nil, err
	}
	h := sha256.New()
	h.Write([]byte(Protocol))
	h.Write(p.InitiatorPublicRaw)
	h.Write(p.ResponderPublicRaw)
	h.Write(p.InitiatorNonce)
	h.Write(p.ResponderNonce)
	transcript := h.Sum(nil)
	salt := []byte(p.Code)
	derive := func(label string) []byte {
		k, err := hkdf.Key(sha256.New, shared, salt, label+string(transcript), 32)
		if err != nil {
			panic(err)
		}
		return k
	}
	return &SessionKeys{
		C2S:              derive("c2s|"),
		S2C:              derive("s2c|"),
		ConfirmResponder: derive("confirm-r|"),
		ConfirmInitiator: derive("confirm-i|"),
	}, nil
}

// ReplayWindowSize is how far behind the newest accepted frame a late one
// may still arrive (a DTLS/IPsec-style sliding window). Senders number
// frames 0, 1, 2… per direction; a frame whose number was already accepted,
// or is older than the window, is a replay and is dropped.
const ReplayWindowSize = 1024
```

</figure>

重点看三处细节：

1. **前向保密 + 身份绑定**：双方用临时 P-256 密钥做 ECDH 算出共享秘密 `shared`，再把整段握手记录（双方公钥与随机数）哈希成 `transcript`，最后用配对码 `p.Code` 作 HKDF 盐值。哪怕中继试图冒充中间人，没有配对码也算不出正确的确认标签 `ConfirmResponder` / `ConfirmInitiator`。
2. **双向独立密钥**：手机发往桌面用 `C2S`，桌面发往手机用 `S2C`，避免双向帧号撞车导致 nonce 重用。
3. **不给中继“一键断线”的权力**：收到重放帧时只丢弃该帧（`ErrReplayed`）并继续会话，而不是直接报错断连——否则恶意中继只要重发一帧就能把用户的远程会话踢下线。

<details><summary>中继服务器看不到配对码，那它怎么知道把手机连到哪一台桌面端？</summary><p>两端用单向派生函数 DeriveRoutingToken(code)（HKDF-SHA256）算出一个路由令牌交给中继。中继只按这个令牌配对隧道，无法反推出原始配对码，也无法派生出加密密钥。</p></details>

## 全套十章复盘：从这里开始改你的第一行 Alma 代码

到这里，你已经完整走完了 Alma 的“Agent 内核（01–06）+ 生产工程闭环（07–10）”。如果想立刻上手参与这个仓库，可以按下面三个小任务选一个练手：

1. **写一个自己的 Skill**：参考 `electron/skills/bundled/todo/SKILL.md`，写一份带 `allowedTools` 和清晰验收步骤的 Markdown 技能文件，不改一行核心代码就能让 Agent 学会新工作流。
2. **给账本或消息树补一条边界单测**：在 `desktop-native/internal/ledger/ledger_test.go` 或 `server-go/internal/msgtree/msgtree_test.go` 里构造一个你担心的竞态场景，用 `go test` 验证它是否会被拦住。
3. **读一篇新的 `postmortem/`**：按 `CLAUDE.md` 的习惯，挑一篇你感兴趣的历史事故复盘，顺着里面的 commit 和文件名在代码里找到对应的防回归测试。

回到 [十章学习路线总览](learning-path.html) 随时查缺补漏。

源码节选自 Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
