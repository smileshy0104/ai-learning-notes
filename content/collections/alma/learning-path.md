---
slug: learning-path
title: 从零认识 Agent：谁去查了构建日志？
description: 通过一份构建报告，学会分辨模型提议、工具执行和验证证据。用十章学习路线找到第一个适合自己的源码练习，并打通生产工程闭环。
collection: alma
order: 5
kind: lesson
status: published
tags: [Alma, Agent 入门, 学习路线, Harness, Go]
---

## 先试着回答一个问题

用户说：“帮我查一下构建 B17 为什么失败，写一份简短报告，别改项目代码。”

构建是把源码编译、测试、打包的一次自动化过程。`B17` 是这次运行的编号。假设你只看到了用户的这句话，就算你知道一百种常见故障，也还缺一条关键信息。你会先找什么？

<details><summary>看第一条线索</summary><p>先找 B17 本次运行的日志。上一轮可能是编译失败，这一轮却可能卡在测试。编号能帮你确定自己查的是哪一次。</p></details>

这一章可以先用纸笔完成。下文的构建编号、日志和工具名都是教学示例。真实源码练习用 Alma 仓库自带的模拟测试，两条线从同一个问题出发：**模型的回答依据来自哪里？**

## 第一次练习：把每句话交给正确的角色

想象你在电话里帮同事排查问题。只有同事能打开日志。你说“帮我查一下 B17”，他读出结果，你才知道该怎么写报告。假如他说“我没有权限”，你接下来会请他申请访问权限，还是照样写下失败原因？

在这个例子里，**Agent 是一套能根据结果决定下一步的程序**。把电话里的分工拆开，就能认出三个角色。

- **模型（LLM）** 像电话这头的你，决定要问什么、拿到信息后怎么回答。
- **工具（Tool）** 像同事用的日志查询功能，输入构建编号，返回一条记录或一条错误。
- **运行时（Harness）** 负责传话和安排执行。它检查能否查询、调用工具，再把结果放进模型下一次能读到的消息里。

<div class="alma-figure-scroll"><svg viewBox="0 0 640 232" role="img" aria-label="Agent 三角色协作示意图：用户向运行时提出查 B17，运行时把问题交给模型，模型提议调用 read_log，运行时校验权限并标记 c1 后执行工具，拿到日志再送回模型生成最终报告"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">B17 排查中的三角色协作：模型只提议，运行时管执行与传话</text><rect x="14" y="126" width="110" height="72" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="69" y="148" fill="var(--ink)" font-size="11.5" font-weight="700" text-anchor="middle">用户 (User)</text><text x="69" y="167" fill="var(--muted)" font-size="9.5" text-anchor="middle">任务：查 B17 失败</text><text x="69" y="183" fill="var(--muted)" font-size="9.5" text-anchor="middle">约束：代码只读</text><rect x="200" y="34" width="218" height="62" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/><text x="309" y="56" fill="var(--accent)" font-size="11.5" font-weight="700" text-anchor="middle">模型 (LLM)</text><text x="309" y="74" fill="var(--ink)" font-size="9.5" text-anchor="middle">② 提议 read_log("B17")</text><text x="309" y="88" fill="var(--muted)" font-size="9" text-anchor="middle">⑤ 拿到日志后撰写有证据的报告</text><rect x="200" y="126" width="218" height="72" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.8"/><text x="309" y="148" fill="var(--accent)" font-size="11.5" font-weight="700" text-anchor="middle">运行时 (Harness)</text><text x="309" y="166" fill="var(--ink)" font-size="9.5" text-anchor="middle">准备消息 · 检查范围 · 分配编号 c1</text><text x="309" y="183" fill="var(--muted)" font-size="9" text-anchor="middle">执行工具 · 回填结果 · 决定何时停下</text><rect x="496" y="126" width="130" height="72" rx="8" fill="var(--accent)"/><text x="561" y="148" fill="var(--on-accent)" font-size="11.5" font-weight="700" text-anchor="middle">工具 (Tool)</text><text x="561" y="167" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">read_log("B17")</text><text x="561" y="183" fill="var(--on-accent)" font-size="9" text-anchor="middle">返回 200 → 500 日志</text><path d="M124 149 H198" stroke="var(--accent)" stroke-width="1.6"/><path d="M192 145 L200 149 L192 153" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="161" y="143" fill="var(--accent)" font-size="9.5" font-weight="600" text-anchor="middle">① 提问</text><path d="M200 176 H126" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="4 3"/><path d="M132 172 L124 176 L132 180" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="161" y="191" fill="var(--muted)" font-size="9.5" text-anchor="middle">⑤ 交付报告</text><path d="M270 126 V98" stroke="var(--accent)" stroke-width="1.6"/><path d="M266 104 L270 96 L274 104" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="236" y="116" fill="var(--muted)" font-size="9" text-anchor="middle">送入历史</text><path d="M348 96 V124" stroke="var(--accent)" stroke-width="1.6"/><path d="M344 118 L348 126 L352 118" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="386" y="116" fill="var(--accent)" font-size="9" font-weight="600" text-anchor="middle">② 提议 / ⑤ 答复</text><path d="M418 149 H494" stroke="var(--accent)" stroke-width="1.6"/><path d="M488 145 L496 149 L488 153" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="456" y="143" fill="var(--accent)" font-size="9.5" font-weight="600" text-anchor="middle">③ 调用 c1</text><path d="M496 176 H420" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M426 172 L418 176 L426 180" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><text x="456" y="191" fill="var(--muted)" font-size="9.5" text-anchor="middle">④ 日志结果</text><text x="320" y="220" fill="var(--muted)" font-size="10" text-anchor="middle">模型看不见外部日志，必须经由运行时调用工具并把结果送回，才能产出可核对的结论</text></svg></div>
<p class="alma-figure-caption">图 1.1 · 模型、运行时与工具的分工（对应下表第 1–5 步）</p>

| 顺序 | 谁做了什么 | 留下的记录 |
| --- | --- | --- |
| 1 | 用户给出任务和范围 | 查 B17，项目代码只读 |
| 2 | 模型提出读取请求 | `read_log("B17")` |
| 3 | 运行时检查读取范围，调用工具 | 调用编号 `c1` |
| 4 | 工具返回本次日志 | `B17 / test / expected 200, got 500` |
| 5 | 运行时把结果交回模型，模型撰写报告 | 测试预期收到 200，实际收到 500 |

先分清两个编号。`B17` 标明查哪次构建，`c1` 标明这次查询。再查一遍 B17，可以把新查询编号写成 `c2`。这样即使两份结果先后顺序颠倒，也能找到各自对应的请求。

第 4 步的 `test` 表示测试阶段。测试希望服务返回 `200`（请求成功），实际收到了 `500`（服务器内部错误）。你会交付下面哪份报告？

- A. B17 在测试阶段失败，预期 200，实际 500。还需查看对应的服务端日志才能定位根因。
- B. B17 失败是因为数据库连接超时，建议马上重启数据库。

<details><summary>展开核对，哪句话超出了证据？</summary><p>A 给出了能逐项核对的记录和下一步。B 把一种可能性写成了确定原因。日志里没有数据库相关信息，用户也只要求调查和报告。</p></details>

在纸上遮住第 4 行，再写一次你能交付的结论。如果你会把“测试失败，收到 500”改成“需要先取得 B17 的日志”，你就找到了工具给模型增加的那份信息。

## 十章学习路线

把一份 B17 报告从头做到尾。前六章拆解 Agent 运行时内核，后四章补齐状态对账、SQLite 事务、双后端路由与多端架构。点章名进入正文，最后一列是合上笔记后可以自己检查的成果。

| 章节 | 关键练习，依次完成 | 学完能交付什么 |
| --- | --- | --- |
| 01 · 本章，认识 Agent | 分清模型和程序 → 给日志标来源 → 读一次纯文本测试 | 标出哪一步取得了新证据 |
| [02 · 模型和工具的循环](agent-loop.html) | 预测第二次请求 → 找到工具结果 → 解释停止条件 | 一份能配对调用和结果的消息记录 |
| [03 · 工具、技能和权限](tool-selection.html) | 预测可见工具 → 区分操作说明和执行权限 → 追踪外部工具报错 | 一份允许读日志、限制写入范围的工具清单 |
| [04 · 上下文与记忆](context-memory.html) | 复盘任务遗失 → 补全任务摘要 → 模拟记忆查询超时 | 一份别人能接手的 B17 进度记录 |
| [05 · 中途改要求和停止](steering.html) | 处理新指令 → 配对跳过的调用 → 识别无进展的轮询 | 一张说明哪些动作已经发生的时间表 |
| [06 · 子任务与验收](subagents-eval.html) | 委派查日志 → 分配最后一步 → 用证据验收 | 一份经得起旧日志和缺失日志检验的报告 |
| [07 · 线程状态对账](thread-ledger.html) | 排查旧快照吞消息 → 验证时间围栏 → 用 SendKey 防二次浮入 | 一套保护实时流式消息不丢失、不重播的对账规则 |
| [08 · 存储模型与原子事务](storage-schema.html) | 拆解主路径与分支尾巴 → 验证单事务替换与崩溃回滚 → 写无损迁移 | 一份经得起重试和崩溃考验的 SQLite 持久化方案 |
| [09 · Go 与 Node 双后端](dual-backend-routing.html) | 验证惰性不唤醒 Node → 追踪跨端停止路由 → 用环境变量灰度回退 | 一张分清端口归属与内部桥接边界的路由图 |
| [10 · 全景版图与加密中继](ecosystem-overview.html) | 理解 Skill-first 与多端分工 → 验证 E2E 密钥派生与防重放 | 一张覆盖桌面、移动端与中继的完整工程地图 |

**第一次学，先完成前两章。** 先能画出“用户提问 → 模型提出读取 → 程序执行 → 结果返回 → 模型答复”的顺序。等你能指出删除哪条消息会让结论失去依据，再进入工具、记忆与多 Agent 协作，最后通过 07–10 章把项目工程全貌拼完整。

**只用纸笔也能走完前六章。** 从[第二章的两次输入](agent-loop.html#topic-1)开始，每章先读开头的 B17 情境，按链接跳到章末练习。做完再回来看源码。例如，你已经知道“必须把日志交给模型”，接下来就能带着“哪一行把日志加进去了”去找代码。

## 第一次读 Go 测试

先把查日志这一步拿掉，看看程序怎样收齐一句话。测试会让一个小程序扮演模型，按事先写好的顺序发出两段文字。想象你依次收到两条短信 `Hel` 和 `lo there`，收件箱里最终应该显示什么？

从 Alma 仓库根目录运行下面的命令。这里用 Go 1.26.2 验证，首次运行可能下载依赖。测试会在本机模拟模型响应，无需配置模型密钥。

```bash
go -C server-go test ./internal/turns -run '^TestRunTextTurn$' -count=1 -v
```

打开 `server-go/internal/turns/runner_test.go`，搜索 `func TestRunTextTurn`。即使刚开始学 Go，也可以先找三处文字。

1. 找 `Hel` 和 `lo there`。模拟模型分两次发回文字片段，界面可以边收边显示，这叫流式输出。
2. 找 `Hello there`。测试检查最后保存的消息里能否读到拼好的文字。`t.Fatalf` 表示一旦条件不满足，测试就在这里报告失败。
3. 找 `l.bodies[0]`。这里存放发给模型的第一个请求体。下标从 0 开始，`[1]` 才指第二个请求。

<details><summary>模型分两次返回文字，是否表示程序请求了两次模型？</summary><p>这条样例只有一次模型请求，响应里有多个片段。下一章的 echo 样例会在执行工具之后再次请求模型。要数请求就找请求记录，要看流式显示就找响应片段。</p></details>

## 源码跟读：从两个片段到一条消息

下面的代码直接摘自 Alma `e5e84ba58`。文件路径从仓库根目录算起，标注的是该提交的行号。可以在编辑器中打开文件跳到对应行，或者在仓库根目录运行下面的命令对照第一段。节选用于跟读，完整测试由上面的 `go test` 命令运行。

```bash
git show e5e84ba58:server-go/internal/turns/runner_test.go | sed -n '318,329p'
```

### 先读输入，找到模拟模型

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:318–329</code></figcaption>

```go
func TestRunTextTurn(t *testing.T) {
	l := &llm{script: []func(http.ResponseWriter, http.Flusher){sse(
		chunk(`{"role":"assistant","content":"Hel"}`, ""),
		chunk(`{"content":"lo there"}`, ""),
		chunk(`{}`, "stop"),
		usageChunk,
	)}}
	b, th := newFakeBridge(), &fakeThreads{}
	_, fin := startTurn(t, l, b, th, nil)
	if fin.Error != nil || fin.Outcome == nil {
		t.Fatalf("finish = %+v, want an outcome", fin)
	}
```

</figure>

把函数分成三段读。`l :=` 创建模拟模型，`script` 是它将要发送的响应脚本。`sse(...)` 在这里准备一次流式响应，里面有多个 `chunk`。前两个带文字，`"stop"` 给出结束原因，`usageChunk` 补上用量信息。

然后看 `startTurn`。`b` 是代替后端处理写入等操作的测试对象，`th` 代替线程通知服务。Go 的函数可以返回多个值，`_, fin :=` 表示只保留第二个返回值，即这轮的结束记录。最后的 `||` 表示“或”，只要有错误或缺少结果，测试就报告失败。

### 一次请求可以对应多次写入

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:248–258</code></figcaption>

```go
func (l *llm) handler(w http.ResponseWriter, r *http.Request) {
	b, _ := io.ReadAll(r.Body)
	l.mu.Lock()
	n := len(l.bodies)
	l.bodies = append(l.bodies, string(b))
	fn := l.script[min(n, len(l.script)-1)]
	l.mu.Unlock()
	w.Header().Set("Content-Type", "text/event-stream")
	f := w.(http.Flusher)
	fn(w, f)
}
```

</figure>

每次模拟模型收到 HTTP 请求都会进入 `handler`。`io.ReadAll` 把请求体读出来，`append` 把它存入 `l.bodies`。`n` 是追加之前已有的请求数，第一次为 0，于是选中 `script[0]`。`min` 让后续请求最多选到脚本最后一项。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:260–265</code></figcaption>

```go
func sse(parts ...string) func(w http.ResponseWriter, f http.Flusher) {
	return func(w http.ResponseWriter, f http.Flusher) {
		for _, p := range parts {
			io.WriteString(w, p)
			f.Flush()
		}
```

</figure>

这里的 `for` 才是在遍历响应片段。每次 `Flush()` 都把已写入的内容向客户端发送。数 `l.bodies` 可以知道程序问过模型几次，数 `parts` 会把正文、结束标记、用量等片段一起算进去。

<div class="alma-figure-scroll"><svg viewBox="0 0 640 186" role="img" aria-label="一次模型请求与流式分片示意图：程序发出 1 次 HTTP 请求记录为 l.bodies[0]，服务端在同一条 SSE 响应流里依次 Flush 四个片段，接收方按 chunk.ID 把 Hel 和 lo there 拼成 Hello there"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">一次请求 ≠ 一个片段：SSE 流式响应如何拼成一条完整消息</text><rect x="14" y="48" width="128" height="86" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="78" y="72" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">1 次 HTTP 请求</text><text x="78" y="92" fill="var(--accent)" font-size="10" font-weight="600" text-anchor="middle">l.bodies[0]</text><text x="78" y="112" fill="var(--muted)" font-size="9" text-anchor="middle">len(l.bodies) == 1</text><path d="M142 91 H178" stroke="var(--accent)" stroke-width="1.6"/><path d="M172 87 L180 91 L172 95" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="182" y="38" width="244" height="106" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/><text x="304" y="57" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">同一条 SSE 响应流（4 次 Flush）</text><rect x="192" y="68" width="52" height="36" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="218" y="84" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">"Hel"</text><text x="218" y="98" fill="var(--muted)" font-size="8" text-anchor="middle">delta 1</text><rect x="250" y="68" width="60" height="36" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="280" y="84" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">"lo there"</text><text x="280" y="98" fill="var(--muted)" font-size="8" text-anchor="middle">delta 2</text><rect x="316" y="68" width="48" height="36" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="340" y="84" fill="var(--ink)" font-size="9" text-anchor="middle">"stop"</text><text x="340" y="98" fill="var(--muted)" font-size="8" text-anchor="middle">结束</text><rect x="370" y="68" width="46" height="36" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="393" y="84" fill="var(--ink)" font-size="9" text-anchor="middle">usage</text><text x="393" y="98" fill="var(--muted)" font-size="8" text-anchor="middle">用量</text><text x="304" y="130" fill="var(--muted)" font-size="9" text-anchor="middle">按 chunk.ID 命中同一消息槽位，逐段拼接</text><path d="M426 91 H462" stroke="var(--accent)" stroke-width="1.6"/><path d="M456 87 L464 91 L456 95" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="466" y="48" width="160" height="86" rx="8" fill="var(--accent)"/><text x="546" y="71" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">接收方拼接结果</text><text x="546" y="93" fill="var(--on-accent)" font-size="11" font-weight="600" text-anchor="middle">"Hello there"</text><text x="546" y="114" fill="var(--on-accent)" font-size="9" text-anchor="middle">state: streaming → done</text><text x="320" y="170" fill="var(--muted)" font-size="10" text-anchor="middle">数模型请求看 l.bodies 长度；看边打字边显示看 SSE 里的多次 Flush 片段</text></svg></div>
<p class="alma-figure-caption">图 1.2 · TestRunTextTurn 中一次请求如何经由多个流式片段拼成最终消息</p>

### 接收方怎样知道往哪里加文字

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>process_ui_message_stream.go:245–255</code></figcaption>

```go
idx, ok := active[chunk.ID]
if !ok {
	return missingPartError(chunk.Type, chunk.ID, kind, start)
}
p := &s.Message.Parts[idx]
if chunk.Type == ChunkTextDelta || chunk.Type == ChunkReasoningDelta {
	p.Text = growText(&s.textGrowers, idx, p.Text, chunk.Delta)
} else {
	p.State = "done"
	delete(active, chunk.ID)
}
```

</figure>

现在换到接收界面消息的代码。原始响应经过协议转换后，每段文字都有一个 ID。`active` 记录这个 ID 对应消息中的哪个位置。`idx, ok` 同时取出位置和是否命中。缺少开始事件时，程序会通过 `missingPartError` 报告问题。

`p := &s.Message.Parts[idx]` 取得原位置的地址。收到增量时，`growText` 用旧文本和新片段更新这个位置。收到结束事件时，程序把状态改为 `done`，清掉这个 ID。下面是把测试文本送入同一段落的教学推演。

| 到达的事件 | 原文本 | 更新后 | 状态 |
| --- | --- | --- | --- |
| 第一段文字 | 空 | `Hel` | streaming |
| 第二段文字 | `Hel` | `Hello there` | streaming |
| 段落结束 | `Hello there` | `Hello there` | done |

### 回到测试，找丢字时会报错的那一行

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:342–350</code></figcaption>

```go
var last string
for _, r := range b.rows {
	if r.Op == nodebridge.RowStream || r.Op == nodebridge.RowFirst {
		last = string(r.Message)
	}
}
if !strings.Contains(last, "Hello there") {
	t.Fatalf("last row = %s", last)
}
```

</figure>

`last` 每次都被最新一条符合条件的记录覆盖。测试最后检查它是否含有完整句子。如果接收方只保留最新片段，最后就只剩 `lo there`。即使请求成功、流也正常结束，这个断言仍会抓住丢字问题。

<details><summary>把第二段从 lo there 改成 p，保留原断言，哪一行会失败？</summary><p>两段会拼成 Help。第 348 行的 strings.Contains 找不到 Hello there，返回 false。前面的感叹号将它取反，于是程序进入第 349 行，报告最后一条记录。</p></details>

## 以后每章怎样读源码

先读测试准备了什么输入，盖住后半段，写下你预期会发生什么。再找测试实际检查的字段，运行命令核对。遇到预测和结果不一致时，只追决定这个差异的那段实现。例如，想知道为何又请求了一次模型，就从 `TestRunToolTurn` 里的 `l.bodies[1]` 往回找。

每次可以用这张小表留下自己的判断。

| 问题 | 本章示范 |
| --- | --- |
| 我原先怎么猜？ | 两段文字可能来自两次模型请求 |
| 哪条记录能验证？ | 模拟响应里的两个片段和模型请求记录 |
| 换一个条件呢？ | 如果中间必须查日志，下一次请求需要带上什么？ |

带着最后一个问题进入[第二章的工具调用实验](agent-loop.html)。若想先补原理，可以读 [CME295 的工具调用](../cme295/l6-tools.html)和[反馈循环](../cme295/l6-harness.html)。

<details id="source-notice"><summary>Alma 源码出处与 MIT 许可 · e5e84ba58</summary>

```text
MIT License

Copyright (c) 2025-2026 yetone

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

</details>
