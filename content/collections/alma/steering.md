---
slug: steering
title: 用户改了主意，正在执行的 Agent 怎么办？
description: 沿着待执行、已完成和重复调用三种状态，判断什么时候该跳过工具、接收新指令或停止循环。
collection: alma
order: 40
kind: lesson
status: published
tags: [Alma, Steering, 可靠性, 死循环, Tool Call ID]
---

## “先别改文件，只给我方案”

用户原先让你把 B17 报告保存为文件。现在聊天里出现了两条记录，按发生顺序读一遍。

1. 模型提出“把报告写进 `reports/B17.md`”，调用编号为 `c2`。
2. 用户说“先别改文件，只给我方案”。

现在能直接回复“放心，文件还没写”吗？

<details><summary>还需要看哪条记录？</summary><p>先查程序有没有启动 c2。模型刚提出写入时，文件可能还没动。等你读到用户消息，工具也可能已经写完了。即便暂时没收到执行结果，也要查工具状态和文件现状。</p></details>

| 新消息到达时 | 运行时可以做什么 | 需要核查的证据 |
| --- | --- | --- |
| 工具尚未启动 | 跳过这次执行，记录原因 | 执行函数是否被调用 |
| 工具已经启动 | 请求中断，确认实际进度 | 进程状态和已产生的副作用 |
| 工具已经结束 | 保留真实结果，再处理新要求 | 文件现状、工具回执 |

中途把新指令带进正在进行的任务，称为 Steering。下列模拟测试覆盖接收新指令和跳过待执行工具。已经写入的文件需要另外检查，跳过后续调用无法撤回先前的写入。

<div class="alma-figure-scroll"><svg viewBox="0 0 640 226" role="img" aria-label="Steering 中途改指令三条状态分支示意图：新指令到达时先看工具 c2 处在哪一阶段；尚未启动则跳过执行并补入配对的 tool-result 说明；正在执行则发取消并查副作用；已经结束则保留真实回执并核查文件现状"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">新指令中途到达时，先判断工具调用 c2 走到了哪一步</text><rect x="14" y="84" width="136" height="66" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="82" y="106" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">新指令入队</text><text x="82" y="123" fill="var(--ink)" font-size="9" text-anchor="middle">“先别写文件”</text><text x="82" y="139" fill="var(--muted)" font-size="8.5" text-anchor="middle">steeringPending = true</text><path d="M150 117 H182 M182 58 V176 M182 58 H206 M182 117 H206 M182 176 H206" fill="none" stroke="var(--accent)" stroke-width="1.5"/><path d="M201 54 L208 58 L201 62 M201 113 L208 117 L201 121 M201 172 L208 176 L201 180" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="210" y="38" width="142" height="40" rx="6" fill="var(--accent)"/><text x="281" y="55" fill="var(--on-accent)" font-size="9.5" font-weight="700" text-anchor="middle">① 工具尚未启动</text><text x="281" y="70" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">DeferToolCalls → skip=true</text><rect x="210" y="97" width="142" height="40" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="281" y="114" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">② 工具正在执行</text><text x="281" y="129" fill="var(--muted)" font-size="8.5" text-anchor="middle">进程已跑起来</text><rect x="210" y="156" width="142" height="40" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="281" y="173" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">③ 工具已经结束</text><text x="281" y="188" fill="var(--muted)" font-size="8.5" text-anchor="middle">副作用可能已落盘</text><path d="M352 58 H382 M352 117 H382 M352 176 H382" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M377 54 L384 58 L377 62 M377 113 L384 117 L377 121 M377 172 L384 176 L377 180" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><rect x="386" y="38" width="240" height="40" rx="6" fill="var(--card)" stroke="var(--accent)"/><text x="506" y="55" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">不启动工具，用原 ID 补一条“已跳过”回执</text><text x="506" y="70" fill="var(--muted)" font-size="8.5" text-anchor="middle">AttemptCompletion 例外，不被跳过</text><rect x="386" y="97" width="240" height="40" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="506" y="114" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">发出取消信号，再核查实际进度与副作用</text><text x="506" y="129" fill="var(--muted)" font-size="8.5" text-anchor="middle">不能假设文件一定没动</text><rect x="386" y="156" width="240" height="40" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="506" y="173" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">保留真实执行结果，如实告知文件现状</text><text x="506" y="188" fill="var(--muted)" font-size="8.5" text-anchor="middle">停止继续写入，改按新指令交付</text><text x="320" y="216" fill="var(--muted)" font-size="9.5" text-anchor="middle">跳过只能阻止“尚未启动”的调用；无论是否执行，原 ToolCallID 都必须有配对结果</text></svg></div>
<p class="alma-figure-caption">图 5.1 · 新指令到达时的三种调用状态与对应处理路径（深绿高亮为 DeferToolCalls 拦截点）</p>

用上表完成[两条时间线练习](#topic-7)。读下面的代码时，先只追一个值 `skip`。它为真时，程序跳过这次调用。

## 实验一：追踪新指令

从 Alma 的 `server-go` 目录运行。环境见[工具循环一章](agent-loop.html#topic-2)。

```bash
go test ./internal/turns -run '^TestRunSteering$' -count=1 -v
go test ./ai -run '^TestStreamTextDeferToolCalls$' -count=1 -v
```

第一项测试在 `internal/turns/runner_test.go`。模拟模型先输出 `first`，用户追加入队的消息是 `also this`。测试要求第二次请求同时包含这两段文字，还检查新回复是否有自己的消息 ID。这样可以同时验证模型读到了什么、用户看到了哪条回复。

第二项测试在 `ai/steer_defer_test.go`。模拟模型同一步提出 `Bash` 和 `AttemptCompletion`。测试给出一条跳过规则，普通调用被跳过，完成信号例外。对应的标准对话逻辑见 `internal/turns/steerfold.go` 的 `deferToolCallsForSteer`。

<details><summary>Bash 没有运行，为什么仍要补一条 tool-result？</summary><p>上一条 assistant 消息已经提出了调用。补入带原调用 ID 的“因用户改变指令而跳过”结果，后续模型才能把请求和处理结果配对。测试分别检查 Bash 执行标记为假，以及 call_1 得到跳过说明。</p></details>

### 源码跟读：把“现在先别做”翻译成一个判断

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>steerfold.go:159–170</code></figcaption>

```go
func (t *turn) deferToolCallsForSteer(isACP bool) func(string) (bool, any) {
	if isACP {
		return nil
	}
	return func(toolName string) (bool, any) {
		if toolName == attemptCompletionTool || t.isAborted() || !t.steeringPending() {
			return false, nil
		}
		log.Printf("[turns] turn %s: skipping pending %s tool launch due to queued steering message", t.p.TurnID, toolName)
		return true, steerSkippedToolOutput
	}
}
```

</figure>

这个函数的返回值也是函数。外层先决定是否安装这条规则，`isACP` 表示走外部 Agent 协议的路径。内层在每次准备启动工具时才读取 `t.steeringPending()`。这样，模型生成参数期间新到达的指令也能影响决定。

读 `(bool, any)` 时，把两个位置命名为“是否跳过”和“给模型的替代结果”。对一个仍在运行的普通对话，假设现在有新要求等待处理，那么 `!t.steeringPending()` 为假。一个普通写入工具会走到最后，返回 `true` 和跳过说明。`AttemptCompletion` 有独立的例外。已经中止的任务走自己的取消流程，这个回调返回 `false` 只表示它本身没有要求跳过。

### 去调用处确认布尔值的含义

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:800–817</code></figcaption>

```go
if r.opts.DeferToolCalls != nil {
	for _, tc := range calls {
		if skip, output := r.opts.DeferToolCalls(tc.ToolName); skip {
			stepTransform(StreamPart{
				Type:             "tool-result",
				ToolCallID:       tc.ToolCallID,
				ToolName:         tc.ToolName,
				Input:            tc.Input,
				Output:           output,
				Dynamic:          tc.Dynamic,
				Title:            tc.Title,
				ProviderMetadata: tc.ProviderMetadata,
				ToolMetadata:     tc.ToolMetadata,
			})
		} else {
			runCalls = append(runCalls, tc)
		}
	}
```

</figure>

`if skip, output := ...; skip` 同时取得两个返回值，用第一个选择分支。若要跳过，程序用原来的 `ToolCallID` 和替代说明生成 `tool-result`。只有另一条分支才把工具加入 `runCalls`，交给第二章看到的执行循环。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>steer_defer_test.go:76–84</code></figcaption>

```go
if bashExecuted {
	t.Fatal("deferred Bash Execute was called")
}
if !completionExecuted {
	t.Fatal("exempt AttemptCompletion Execute was not called")
}
if r := results["call_1"]; r.Output != skipMsg {
	t.Fatalf("got synthetic tool-result for call_1 = %+v, want output %q", r, skipMsg)
}
```

</figure>

这三组断言分别捕捉三种缺陷。若只写了“已跳过”但仍启动 Bash，第一个检查会失败。若把完成信号也拦住，第二个检查会失败。若工具没有启动，却丢掉了对应的说明，第三个检查会失败。

## 实验二：重复轮询还是卡住了

假设模型连续查询构建状态。每次调用都有新的 ID，耗时也略有不同。只看 ID 会漏掉重复行为，只看命令名又会误伤正常轮询。

```bash
go test ./internal/turns -run '^TestRepeatGuard' -count=1 -v
```

读 `internal/turns/repeatcall.go` 中的 `check` 和 `repeatCallKey`。前者用调用 ID 去除同一事件的重复上报，只统计已有结果或错误的调用。后者比较工具名、输入、状态和结果，忽略结果对象顶层以 `Ms` 或 `At` 结尾的字段。这一版本的连续重复阈值是 20 次。

下面是教学记录。每行代表运行时看到的一条事件，工具和输入相同。

| 调用 ID | 状态输出 | 耗时 | 连续计数 |
| --- | --- | --- | --- |
| a | building | 10 ms | 1 |
| a（重复上报） | building | 10 ms | 1 |
| b | building | 12 ms | 2 |
| c | testing | 12 ms | 1 |

<details><summary>假如构建真的很慢，连续 20 次都返回 building，保护机制能分辨原因吗？</summary><p>这个判断只观察输入和结果。达到阈值会停止这一轮，即使远端仍在工作。设计轮询工具时，可以返回真实阶段和进度，按合理间隔查询，并为等待设置时间预算。</p></details>

### 两种“重复”为什么需要两个判断

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>repeatcall.go:45–60</code></figcaption>

```go
if g.seen == nil {
	g.seen = map[string]bool{}
}
if g.seen[p.ToolCallID] {
	continue
}
g.seen[p.ToolCallID] = true
key := repeatCallKey(p)
if key == g.last {
	g.run++
} else {
	g.last, g.run = key, 1
}
if g.run >= repeatCallMax {
	return repeatCallError(repeatCallTool(p))
}
```

</figure>

对照上面的四行事件，把 `seen` 想成已经签收的回执编号，把 `last` 想成上一次实际做的事。第二行的编号 `a` 已经存在，`continue` 跳过了整行，连计数都不更新。第三行的编号 `b` 是新的，才会计算 `key`。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>repeatcall.go:84–93</code></figcaption>

```go
	if json.Unmarshal(out, &obj) == nil && obj != nil {
		for k := range obj {
			if strings.HasSuffix(k, "Ms") || strings.HasSuffix(k, "At") {
				delete(obj, k)
			}
		}
		out, _ = json.Marshal(obj)
	}
}
return repeatCallTool(p) + "\x00" + string(in) + "\x00" + p.State + "\x00" + string(out)
```

</figure>

`repeatCallKey` 把工具名、输入、状态和处理后的结果拼在一起。`durationMs` 会被删除，`stdout` 会保留。因此耗时从 10 变成 12 不会打断连续计数，而输出从 `building` 变成 `testing` 会把连续计数重置为 1。

<details><summary>如果删掉 seen 检查，用户可能遇到什么问题？</summary><p>流式界面可能多次送来包含同一次调用的快照。程序会把同一个已经完成的调用反复计数，甚至提前触发停止。TestRepeatGuard 特意把相同快照再送一次来防止这种回归。</p></details>

## 贯穿练习：报告写到一半，用户改变了要求

用户发来“只在聊天里告诉我，别写报告文件”。在纸上画两条时间线。一条里 `reports/B17.md` 的写入还在等待，另一条里工具已经返回写入成功。分别写出你要执行的下一步和给用户的回复。

<details><summary>两条时间线的回复有什么不同？</summary><p>尚未启动时，跳过写入并配对调用结果，在聊天里给出发现。已写入时，核查文件现状，如实说明文件和路径，再在聊天里给出发现。两种情况下都停止追加写入。用户改变交付方式后，之前的回执仍是任务记录的一部分。</p></details>

源码节选自 Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
