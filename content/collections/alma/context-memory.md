---
slug: context-memory
title: 压缩对话后，Agent 怎么知道下一步？
description: 从 Alma 的一次任务中断复盘出发，分别验证未完成工作如何保留，以及长期记忆检索超时后如何继续。
collection: alma
order: 30
kind: lesson
status: published
tags: [Alma, Context Engineering, Compaction, Memory, RAG]
---

## 丢了一句“接下来做什么”

还记得第二章递给模型的那张纸吗？现在纸快写满了，你要把旧内容缩成一句话，留出位置继续写。这叫**上下文压缩**。比较下面两张便条，假设接手的人只看到其中一张。

- A.“我们讨论过 B17 的测试失败和报告格式。”
- B.“B17 测试预期 200，实际 500。日志已读，报告还没写。下一步查对应的服务端日志。”

<details><summary>收到“继续”两个字，拿到哪张便条的人能直接开工？</summary><p>拿到 B 的人可以先查服务端日志。拿到 A 的人甚至不知道上一次查到了什么，可能从头再查一遍。如果另一个本子记着“用户喜欢表格”，它能帮你排版，却无法告诉你 B17 查到哪一步。这个本子就像跨对话保存的长期记忆。</p></details>

先试着[写一张自己的交接便条](#topic-7)。再看 Alma 的实际故障。系统把早期消息压成摘要后，模型仍知道项目背景，却开始从头做，或只回答了最后一个问题。复盘见 `../postmortem/357-compaction-drops-active-task.md`。

旧摘要把未完成项和下一步排在末尾，截断时这些信息容易丢失。模型还可能把摘要当成背景材料。调试时，先把两个问题分开。

| 用户问的话 | 要找的信息 | 优先检查 |
| --- | --- | --- |
| “继续刚才的工作。” | 本线程的进度、下一步和任务标识 | 压缩摘要和持久化任务 |
| “用我平时喜欢的格式。” | 可能来自其他会话的偏好 | 长期记忆检索和相关性 |

前者要尽量保住已知状态，后者要从存储里挑出可能有用的内容。检索命中一条旧偏好，仍要检查它是否符合用户这次的要求。

## 实验一：给有缺口的摘要补字段

按[工具循环一章](agent-loop.html#topic-2)准备好环境，在 Alma 的 `server-go` 目录执行以下命令。

```bash
go test ./internal/compaction -run '^TestActiveWorkVectors$' -count=1 -v
```

在 `internal/compaction/testdata/active_work_vectors.json` 搜索 `todos and persisted`。这是仓库内的固定测试数据。摘要把未完成项写成 `None`，另外几份记录却显示了以下状态。

| 来源 | 内容 |
| --- | --- |
| 当前摘要 | 原始请求 `do X` |
| 已保存的任务区块 | 承诺 `reply on Discord` |
| 任务列表 | `Node side` 已完成，`Port Go` 进行中，`Release` 待办 |

<details><summary>先预测 Done、First next action 和 Not done 各自会写什么。</summary><p>Done 包含 Node side，First next action 指向继续 Port Go，Not done 保留 Release。那条尚未兑现的回复承诺也会保留下来。可以逐项对照样例的 out 字段。</p></details>

打开 `internal/compaction/activework.go` 中的 `EnsureActiveWork`。它逐字段尝试当前摘要、持久化区块和上一份摘要，再利用待办与原始对话补缺。缺少下一步时，优先找进行中的任务。另一个函数 `ResumeHint` 负责把恢复工作的提示交给后续模型请求。

<div class="alma-figure-scroll"><svg viewBox="0 0 640 238" role="img" aria-label="压缩摘要逐字段回填与记忆改写超时兜底示意图：上半部分展示 EnsureActiveWork 按 own、persisted、previous 顺序逐字段补齐，缺下一步时用进行中待办兜底；下半部分展示记忆检索在 50 毫秒改写超时后退回原始查询继续检索"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">两条防断线机制：压缩时逐字段回填，检索时超时退回原话</text><text x="20" y="46" fill="var(--accent)" font-size="10.5" font-weight="700">① 压缩摘要补缺（EnsureActiveWork）</text><rect x="14" y="54" width="120" height="52" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="74" y="75" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">1. own 新摘要</text><text x="74" y="93" fill="var(--muted)" font-size="8.5" text-anchor="middle">原始请求：do X</text><path d="M134 80 H158" stroke="var(--accent)" stroke-width="1.5"/><path d="M153 76 L160 80 L153 84" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="162" y="54" width="136" height="52" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="230" y="75" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">2. persisted 已保存</text><text x="230" y="93" fill="var(--muted)" font-size="8.5" text-anchor="middle">承诺：reply on Discord</text><path d="M298 80 H322" stroke="var(--accent)" stroke-width="1.5"/><path d="M317 76 L324 80 L317 84" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="326" y="54" width="128" height="52" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="390" y="75" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">3. previous / 待办</text><text x="390" y="93" fill="var(--muted)" font-size="8.5" text-anchor="middle">进行中：Port Go</text><path d="M454 80 H478" stroke="var(--accent)" stroke-width="1.6"/><path d="M473 76 L480 80 L473 84" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="482" y="50" width="144" height="60" rx="7" fill="var(--accent)"/><text x="554" y="72" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">可接手的任务区块</text><text x="554" y="90" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">Next: 继续 Port Go</text><text x="554" y="103" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">Not done: Release</text><line x1="14" y1="126" x2="626" y2="126" stroke="var(--line)" stroke-dasharray="4 3"/><text x="20" y="148" fill="var(--accent)" font-size="10.5" font-weight="700">② 长期记忆检索（TestRetrieveRewriteBudget）</text><rect x="14" y="158" width="132" height="46" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="80" y="177" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">用户原话 query</text><text x="80" y="193" fill="var(--muted)" font-size="8.5" text-anchor="middle">测试样例："aaaa"</text><path d="M146 181 H174" stroke="var(--accent)" stroke-width="1.5"/><path d="M169 177 L176 181 L169 185" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="178" y="158" width="166" height="46" rx="7" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/><text x="261" y="177" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">子上下文 rctx 改写查询</text><text x="261" y="193" fill="var(--muted)" font-size="8.5" text-anchor="middle">独立预算 50ms（超时不拖垮主流程）</text><path d="M344 170 H390" stroke="var(--accent)" stroke-width="1.5"/><path d="M385 166 L392 170 L385 174" fill="none" stroke="var(--accent)" stroke-width="1.5"/><text x="367" y="164" fill="var(--accent)" font-size="8.5" text-anchor="middle">按时</text><path d="M344 194 H390" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="4 3"/><path d="M385 190 L392 194 L385 198" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="367" y="208" fill="var(--muted)" font-size="8.5" text-anchor="middle">late</text><rect x="394" y="154" width="232" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="510" y="171" fill="var(--ink)" font-size="9" text-anchor="middle">预算内完成 → 用改写词 q 检索记忆</text><rect x="394" y="185" width="232" height="26" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="510" y="202" fill="var(--ink)" font-size="9" text-anchor="middle">改写超时且外层 ctx 有效 → 退回原话检索</text><text x="320" y="229" fill="var(--muted)" font-size="9.5" text-anchor="middle">压缩保住当前线程的进度与下一步，记忆检索则在有限预算内补充历史偏好</text></svg></div>
<p class="alma-figure-caption">图 4.1 · 本章两组实验的核心路径：上为压缩摘要逐字段优先级回填，下为记忆改写超时退路</p>

这里有个容易忽略的边界。样例里 `In progress` 仍显示 `None recorded.`，而 `First next action` 已包含 `Port Go`。如果界面只读一个字段，就可能把“没有记录”显示成“没有进行中的工作”。

### 源码跟读：为什么同一份摘要里会混合几个来源

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>compaction/<wbr>activework.go:416–423</code></figcaption>

```go
for k := 0; k < awCount; k++ {
	for _, p := range []*awParsed{own, persisted, previous} {
		if p != nil && p.fields.set[k] {
			f.v[k], f.set[k] = p.fields.v[k], true
			break
		}
	}
}
```

</figure>

外层循环的 `k` 是字段编号，例如“原始请求”或“下一步”。内层按 `own → persisted → previous` 找这个字段。命中后复制值和“已经填写”的标记，`break` 只跳出内层循环。因此某个字段可以来自新摘要，另一个字段可以从已保存的记录找回来。

假设新摘要写了“查 B17”，但没有写下一步。持久化区块写了“核实 B17 的服务端日志”，更早的摘要写了“查 B16 的日志”。在这个教学输入下，原始请求采用新摘要，下一步采用持久化区块。这个优先级解释了为什么需要核对旧记录和当前目标的关联。

### 没有下一步时，按什么顺序选任务

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>compaction/<wbr>activework.go:442–456</code></figcaption>

```go
if !f.set[awNext] {
	var current *ActiveWorkTodo
	for i := range open {
		if open[i].Status == "in_progress" {
			current = &open[i]
			break
		}
	}
	if current == nil && len(open) > 0 {
		current = &open[0]
	}
	if current != nil {
		f.v[awNext], f.set[awNext] = "Continue the open todo: "+current.Content, true
	}
}
```

</figure>

跟着 `todos and persisted` 样例走一遍。前面的代码已将完成项移出 `open`，剩下进行中的 `Port Go` 和待办的 `Release`。`current` 初始为 `nil`，表示还没有选中任务。找到状态为 `in_progress` 的项目后，`&open[i]` 让它指向该项目。遍历结束仍未找到进行中任务时，才取第一项。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>compaction/<wbr>activework.go:478–487</code></figcaption>

```go
var missingOpen []string
bt := blockText()
for _, t := range open {
	if !strings.Contains(bt, t.Content) {
		missingOpen = append(missingOpen, todoLine(t))
	}
}
if len(missingOpen) > 0 {
	appendTo(awNotDone, missingOpen)
}
```

</figure>

`blockText()` 在补好下一步之后执行。`Port Go` 已经出现在区块里，因此不会再追加到未完成列表。`Release` 还没有出现，于是进入 `missingOpen`。这就解释了样例中两个任务为什么分居不同字段。

<details><summary>把 Release 排到第一位，Port Go 仍在进行中。下一步会变吗？</summary><p>假定其他来源都没有给出下一步，仍会选 Port Go。循环会继续找进行中项目。只有没有任何进行中项目时，列表顺序才决定这里的兜底选择。</p></details>

## 实验二：查询改写卡住了怎么办

记忆服务可以先把口语问题改写成检索词。多这一步也会增加等待时间。打开 `internal/memories/retrieve_test.go` 的 `TestRetrieveRewriteBudget`，先找模拟改写器里的两个退出分支。

```bash
go test ./internal/memories -run '^TestRetrieveRewriteBudget$' -count=1 -v
```

测试临时把改写预算缩短到 50 毫秒，模拟改写器要等 10 秒才能给出 `too late`。预算耗尽时，检索改用原始查询 `aaaa`。断言同时检查返回的记忆 ID、实际使用的查询词以及总耗时小于等于 2 秒。这里的 50 毫秒只约束测试中的改写步骤。

在 `internal/memories/retrieve.go` 里再找 `byWords`。没有可用的向量模型时，系统可以退回关键词搜索。这和改写超时是两个独立的分支，前者改变检索方法，后者改变输入的查询词。

<details><summary>如果 Agent 在压缩后重复了一次已完成的操作，应该先查向量库吗？</summary><p>先核对这轮操作的回执、摘要中已完成项以及下一次请求实际带了什么。如果任务状态传递正确，再排查是否有过期记忆干扰。检索到“用户希望执行”只能证明曾有需求。</p></details>

### 看清楚到底是哪一个请求超时了

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>memories/<wbr>retrieve.go:231–251</code></figcaption>

```go
query := req.Message
if jsonx.Truthy(memSetting(db, "queryRewriting", true)) && !rewriteResting(req.ToolModel) {
	// The reply waits for the rewrite: past rewriteBudget, search with
	// the user's own words (electron/pre-turn-analysis.ts).
	rctx, cancel := context.WithTimeout(WithRewriteModel(ctx, req.ToolModel), rewriteBudget)
	q, err := s.Rewrite(rctx, query)
	late := rctx.Err() != nil && ctx.Err() == nil
	cancel()
	if late || err == nil {
		rewriteOutcome(req.ToolModel, late) // G404
	}
	switch {
	case late:
		log.Printf("[Memory] Query rewriting took over %s, searching with the original query", rewriteBudget)
	case err != nil:
		return none, errDefer
	default:
		query = q
	}
}
emb, err := s.embed(ctx, query)
```

</figure>

先跟住 `query`。它最初等于用户原话，只有 `default` 分支才把它换成改写结果 `q`。`rctx` 给这次改写单独设了截止时间，`ctx` 则代表外层检索。`late` 检查改写的子上下文是否已经失效，而外层检索仍然有效。注意代码先计算 `late`，再调用 `cancel()` 清理资源。

| 条件 | 代码走向 | 传给向量化的文本 |
| --- | --- | --- |
| 改写在预算内成功 | `default` | 新查询 `q` |
| 改写超时，外层仍有效 | `case late` | 原话 `req.Message` |
| 改写返回其他错误，`late` 为假 | `case err != nil` | 这条路径返回 `errDefer`，交还外层处理 |

Go 的 `switch` 在这里按顺序选第一个匹配项。超时时改写函数也可能返回错误，`late` 排在前面才让原始查询有机会继续执行。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>memories/<wbr>retrieve_test.go:200–202</code></figcaption>

```go
if last := e.f.calls[len(e.f.calls)-1]; last != "aaaa" {
	t.Fatalf("searched with %q, want the original words", last)
}
```

</figure>

这里的 `len(e.f.calls)-1` 取得最后一次调用的位置。即使原始查询和改写后的查询碰巧召回同一条记忆，这条断言仍能发现“搜索词用错了”。

## 贯穿练习：给接手 B17 的人留四行字

假设你已经拿到测试日志，报告还没写。现在对话要压缩了。请按“目标和边界、已确认、仍缺少、下一步”写一份交接记录。另有一条旧记忆说“用户以前的构建经常因数据库超时失败”，你准备把它放在哪里？

<details><summary>对照一份可继续执行的记录</summary><p>目标和边界：调查 B17，项目代码只读。<br>已确认：测试预期 200，实际 500。<br>仍缺少：服务端日志和根因证据，报告尚未写入。<br>下一步：确认能否读取对应日志，把可证实的发现写入 reports/B17.md。</p><p>旧记忆可以提供待验证的猜想。已确认一栏只保留本次构建的证据。</p></details>

对照阅读[第六讲记忆](../cme295/l6-memory.html)和[检索质量](../cme295/l6-retrieval.html)。

源码节选自 Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
