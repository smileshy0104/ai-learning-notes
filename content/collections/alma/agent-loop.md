---
slug: agent-loop
title: 一次工具调用，为什么请求了两次模型？
description: 先用纸笔和 30 行 Go 最小循环建立直觉，再跟着 TestRunToolTurn 读懂 Alma 的并发工具执行与停止条件。
collection: alma
order: 10
kind: lesson
status: published
tags: [Alma, Agent Loop, Go, Function Calling]
---

## 先猜第二次请求里有什么

接着查 B17。很多初学者第一次看到工具调用都会问：**模型说到一半要查日志，为什么不能停在半空中等工具跑完再接着说，非要发第二次请求？**

答案其实很简单：大模型 API 是一次性问答，本身不保存对话状态。第一次请求里，模型吐出“请帮我调用 `read_log`”之后，这次网络请求就已经结束了，模型不会挂在那里等你。要想让它看到工具查回来的日志，程序只能把“原问题 + 模型刚才的提议 + 工具查到的结果”一起打包，再发一次新请求。

把自己当成模型，每次只能读到程序递过来的那张纸。第一张纸上只有“查一下 B17”，你写下“请调用 `read_log`”。程序取到了日志。**第二张纸上要多写什么，你才能给出有依据的答复？**

<details><summary>摊开两张纸，核对多出来的两条消息</summary><p><strong>第一次输入</strong></p><ol><li>用户（user）说“查一下 B17”。</li></ol><p><strong>第二次输入</strong></p><ol><li>用户（user）说“查一下 B17”。</li><li>助手（assistant）提出读取 B17 日志，调用编号为 c1。</li><li>工具（tool）交回 c1 的结果，测试预期 200，实际 500。</li></ol><p>盖住最后一条。现在你知道自己提过查询，但还不知道查询是成功了、被拒绝了，还是返回了别的状态码。第二次请模型回答，就是为了让它用上刚查到的信息。</p></details>

<div class="alma-figure-scroll"><svg viewBox="0 0 640 246" role="img" aria-label="Agent Loop 两次请求消息栈对比图：第一次请求只含用户消息，模型提议调用工具并带编号 c1；运行时执行工具拿到结果并追加到历史；第二次请求带上用户消息、助手提议和工具结果三条记录，模型据此给出最终答复"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">为什么一次工具调用需要两次模型请求：每次输入的消息栈变化</text><rect x="14" y="38" width="182" height="170" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="105" y="58" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">第 1 次请求 l.bodies[0]</text><rect x="26" y="68" width="158" height="32" rx="5" fill="var(--card)" stroke="var(--diagram-line)"/><text x="105" y="88" fill="var(--ink)" font-size="9.5" text-anchor="middle">1. user: 查一下 B17</text><path d="M105 102 V124" stroke="var(--accent)" stroke-width="1.5"/><path d="M101 119 L105 125 L109 119" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="26" y="128" width="158" height="44" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="105" y="146" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">模型响应 (tool-calls)</text><text x="105" y="162" fill="var(--ink)" font-size="9" text-anchor="middle">read_log("B17") · id=c1</text><text x="105" y="196" fill="var(--muted)" font-size="9" text-anchor="middle">还缺日志，未给出结论</text><path d="M196 150 H226" stroke="var(--accent)" stroke-width="1.6"/><path d="M220 146 L228 150 L220 154" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="230" y="76" width="150" height="114" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.6"/><text x="305" y="98" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">运行时执行与拼接</text><text x="305" y="118" fill="var(--ink)" font-size="9.5" text-anchor="middle">1. 执行 read_log</text><text x="305" y="135" fill="var(--ink)" font-size="9.5" text-anchor="middle">2. 收到 200 → 500</text><text x="305" y="152" fill="var(--ink)" font-size="9.5" text-anchor="middle">3. 按 c1 拼进历史</text><text x="305" y="174" fill="var(--muted)" font-size="8.5" text-anchor="middle">nextStepMsgs = 旧 + 新</text><path d="M380 132 H410" stroke="var(--accent)" stroke-width="1.6"/><path d="M404 128 L412 132 L404 136" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="414" y="38" width="212" height="170" rx="8" fill="var(--soft)" stroke="var(--accent)" stroke-width="1.5"/><text x="520" y="58" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">第 2 次请求 l.bodies[1]</text><rect x="426" y="66" width="188" height="24" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="520" y="82" fill="var(--ink)" font-size="9" text-anchor="middle">1. user: 查一下 B17</text><rect x="426" y="94" width="188" height="24" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="520" y="110" fill="var(--ink)" font-size="9" text-anchor="middle">2. assistant: read_log [c1]</text><rect x="426" y="122" width="188" height="26" rx="4" fill="var(--accent)"/><text x="520" y="139" fill="var(--on-accent)" font-size="9" font-weight="700" text-anchor="middle">3. tool [c1]: expected 200, got 500</text><path d="M520 150 V162" stroke="var(--accent)" stroke-width="1.5"/><path d="M516 157 L520 163 L524 157" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="426" y="166" width="188" height="32" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="520" y="186" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">模型响应 (stop): 最终报告</text><text x="320" y="232" fill="var(--muted)" font-size="10" text-anchor="middle">模型本身不记状态；只有运行时把第 2、3 条消息追加到下一次请求里，模型才看得见工具结果</text></svg></div>
<p class="alma-figure-caption">图 2.1 · 两步之间消息栈的增长：第 2 次请求多出的 assistant 提议与 tool 结果通过 c1 配对</p>

只用纸笔时，试试[章末的消息排序题](#topic-10)。想先用 30 行代码跑出直觉，直接看[最小循环](#topic-3)。想找 Alma 源码在哪里补上这两条消息，先看[结果怎样进入下一次请求](#topic-7)。

本章会按**“纸笔推演 → 跑通 Alma 单测 → 手写 30 行最小循环 → 对照 Alma 生产源码”**的顺序展开。Alma 自带的测试为了方便核对，把读日志换成了更短的 `echo`（你喊什么它原样回什么）和天气查询样例，背后跑的都是同一套“两步递纸条”机制。

一次用户任务叫一轮（turn），这轮里每次向模型请求下一步决定叫一步（step）。工具由程序执行，发生在两步之间。

<div class="flow"><span class="chip">用户 hi</span><span class="arrow">→</span><span class="chip">模型提议 echo</span><span class="arrow">→</span><span class="chip">程序回填 echoed</span><span class="arrow">→</span><span class="chip">模型回复 done</span></div>

这是 [CME295 第六讲 Harness 与 ReAct](../cme295/l6-harness.html) 的补充实战。全篇使用 Alma 自带的 Go 运行路径。仓库中 `desktop-native/` 负责桌面界面，`electron/` 保留 Node 后端，`server-go/` 实现了 Go 版服务和模型调用循环。沿着测试读，可以暂时跳过界面、路由和两种后端之间的转发。

## 在本地复现这轮对话

从 Alma 仓库根目录进入 `server-go`。本专题按 Alma `0.4.3043`（提交 `e5e84ba58`）和 Go `1.26.2` 验证。首次运行可能需要下载 Go 依赖。测试自己启动本地模拟服务，把模型和工具的回答写死，无需模型密钥。后面各篇都在这个目录执行命令。

```bash
cd server-go
go test ./internal/turns -run '^TestRunToolTurn$' -count=1 -v
```

看到 `PASS` 后，打开 `internal/turns/runner_test.go`。终端只报告测试结果，请在源文件里找请求内容。可以按下面的顺序定位。

```bash
rg -n 'TestRunToolTurn|startTurnWithin|newFakeBridge|echoed' internal/turns/runner_test.go
```

| 观察点 | 在测试里找到什么 | 它回答的问题 |
| --- | --- | --- |
| `startTurnWithin` | `modelMessages` 里有用户消息 `hi` | 谁发起这一轮？ |
| `TestRunToolTurn` | 首段流式响应给出 `echo`、参数和 `call_1` | 模型想做什么？ |
| `b.validates` 和 `b.tools` | 一次校验、一次工具请求，调用 ID 为 `call_1` | 程序实际处理了几次？ |
| `newFakeBridge` | 模拟执行端返回 `{"echoed":"hi"}` | 哪条信息来自工具？ |
| `l.bodies[1]` | 第二次模型请求包含 `echoed` | 结果进入了后续输入吗？ |
| `trace[1]` | 第二步正文为 `done` | 最终回复来自哪里？ |

最后一项很容易误导人。模拟模型按预设脚本返回 `done`，即使运行时忘记传回工具结果，它仍可能说出这句话。所以测试必须检查第二个请求体。

没有在本地打开仓库也没关系，下面把表格里对应的核心代码直接摘出来对照看（`newFakeBridge` 的 3 行定义会在下文源码跟读里展示）：

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:298–303</code>（<code>startTurnWithin</code> 准备的用户输入）</figcaption>

```go
	p := map[string]any{
		"kind": "go", "turnId": "turn1", "threadId": "t1", "messageStorageId": "t1--ui1", "uiMessageId": "ui1",
		"providerId": "p1", "modelId": "m", "systemPrompt": "be brief",
		"modelMessages":   []any{map[string]any{"role": "user", "content": "hi"}},
		"streamTimeoutMs": 5000, "toolTimeoutMs": 5000,
	}
```

</figure>

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:356–366</code>（<code>TestRunToolTurn</code> 的两步模拟脚本）</figcaption>

```go
func TestRunToolTurn(t *testing.T) {
	l := &llm{script: []func(http.ResponseWriter, http.Flusher){
		sse(chunk(`{"role":"assistant","tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"echo","arguments":"{\"text\":\"hi\"}"}}]}`, ""),
			chunk(`{}`, "tool_calls")),
		sse(chunk(`{"role":"assistant","content":"done"}`, ""), chunk(`{}`, "stop")),
	}}
	b, th := newFakeBridge(), &fakeThreads{}
	_, fin := startTurn(t, l, b, th, func(p map[string]any) {
		p["tools"] = []any{map[string]any{"name": "echo", "type": "function", "inputSchema": map[string]any{
			"type": "object", "properties": map[string]any{"text": map[string]any{"type": "string"}}}}}
	})
```

</figure>

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:374–395</code>（核对工具调用、第二次请求与最终回复）</figcaption>

```go
	if len(b.tools) != 1 || b.tools[0].ToolName != "echo" || b.tools[0].ToolCallID != "call_1" || string(b.tools[0].Input) != `{"text":"hi"}` {
		t.Fatalf("tool calls = %+v", b.tools)
	}
	if len(l.bodies) != 2 || !strings.Contains(l.bodies[1], `echoed`) {
		t.Fatalf("second request = %v", l.bodies)
	}
	// Step 1 moves the cache breakpoints to its tail (refreshCacheMarkers);
	// step 0 goes as Node prepared it.
	if strings.Contains(l.bodies[0], `cache_control`) || strings.Count(l.bodies[1], `"cache_control":{"type":"ephemeral"}`) != 2 {
		t.Fatalf("cache markers: %v", l.bodies)
	}
	// Every step reaches Node's trace ledger, tool names included.
	trace := b.traceSteps(t)
	if len(trace) != 2 || len(fin.TraceSteps) != 0 {
		t.Fatalf("trace steps = %v (finish carried %s)", trace, fin.TraceSteps)
	}
	if calls, _ := trace[0]["toolCalls"].([]any); len(calls) != 1 || calls[0].(map[string]any)["toolName"] != "echo" || trace[1]["text"] != "done" {
		t.Fatalf("trace steps = %v", trace)
	}
	if len(b.validates) != 1 || !b.tools[0].Validated {
		t.Fatalf("validates = %+v, tool = %+v", b.validates, b.tools[0])
	}
```

</figure>

初读时可以先略过第 380–384 行的 `cache_control` 缓存标记检查，先盯紧三件事：`script` 里的两步回复、`l.bodies[1]` 包含 `echoed`，以及 `b.tools` / `b.validates` / `trace[1]` 的断言。

## 动手写一个能跑的最小循环

在钻进几百行的 Alma 源码之前，先用 30 行纯 Go 代码把开头的 B17 递纸条过程亲手跑起来。它只依赖 Go 标准库，用最普通的 `for` 循环代替生产代码里的并发与流式协议。

把下面的完整教学程序保存到一个空目录的 `main.go`，在该目录运行。`model` 按最后一条消息的角色模拟决策，`read_log` 返回固定的教学日志。

```go
package main

import "fmt"

type Message struct {
	Role, Text, CallID string
}

func model(history []Message) Message {
	last := history[len(history)-1]
	if last.Role == "user" {
		return Message{Role: "assistant", Text: "read_log", CallID: "c1"}
	}
	return Message{Role: "assistant", Text: "B17: " + last.Text}
}

func main() {
	const maxSteps = 2
	history := []Message{{Role: "user", Text: "Check B17"}}
	for step := 1; step <= maxSteps; step++ {
		fmt.Println("step", step, "input:", history)
		reply := model(history)
		history = append(history, reply)
		if reply.CallID == "" {
			fmt.Println("answer:", reply.Text)
			return
		}
		if reply.Text != "read_log" {
			fmt.Println("unknown tool:", reply.Text)
			return
		}
		result := Message{
			Role:   "tool",
			Text:   "test expected 200, got 500",
			CallID: reply.CallID,
		}
		history = append(history, result)
	}
	fmt.Println("step limit reached")
}
```

```bash
go run main.go
```

对照开头的两张纸，程序运行时会打印这些内容。

```text
step 1 input: [{user Check B17 }]
step 2 input: [{user Check B17 } {assistant read_log c1} {tool test expected 200, got 500 c1}]
answer: B17: test expected 200, got 500
```

每对花括号包着一条消息。先看它来自谁（`Role`），再看内容（`Text`），最后看调用编号（`CallID`）。用户提问时还没有工具调用，编号留空。

| 顺着程序找 | 在纸上做什么 |
| --- | --- |
| `reply := model(history)` | 把整张纸递给模型，拿回它的回复 |
| `history = append(history, reply)` | 在纸上添一行，记下模型说了什么 |
| `if reply.CallID == ""` | 如果回复没带调用编号，这个小程序就把它当成最终回答 |
| `history = append(history, result)` | 添上工具交回的结果，再把这张纸送进下一轮循环 |

先预测，再分别改一处运行。每次实验都从原始版本开始。

| 改动 | 想验证的问题 |
| --- | --- |
| 把 `maxSteps` 改为 1 | 工具返回了，模型还有机会总结吗？ |
| 把工具结果的 `500` 改为 `503` | 最终文本到底从哪里取值？ |
| 将 `history = append(history, result)` 换成 `fmt.Println(result)` | 人在终端看到了数据，模型下一步也能看到吗？ |

<details><summary>展开核对三次运行</summary><p>第一次到达步数上限。第二次报告变成 503。第三次终端能看到日志，但模型读到的最后一条消息是自己的提议，输出变成 answer: B17: read_log。这暴露了教学程序的假设：它把用户之外的最后一条消息都当成了工具结果。可以继续补上角色和调用 ID 检查。</p></details>

## 沿源码找到继续条件

看懂了上面的 30 行 `for` 循环，再读 Alma 生产源码就会轻松很多——它做的本质上是同一件事，只是把玩具循环升级成了能扛住并发和异常的生产版本：

| 30 行最小循环 | Alma 生产源码 (`server-go/ai/stream_text.go`) | 为什么要升级？ |
| --- | --- | --- |
| `if reply.Text == "read_log"` | `toExecute` 队列 + `go func` 并发执行 | 模型一步可能同时提议多个工具，需要并行跑并用 `ToolCallID` 配对 |
| 直接构造 `result` | `safeExecute` 包一层 `recover()` | 防止某个工具意外崩溃（panic）把整个服务带挂 |
| `history = append(...)` | `toResponseMessages` 拼进 `nextStepMsgs` | 把流式事件整理成标准消息格式，交给下一步输入 |
| `for step <= maxSteps` | 四道闸门通过后递归调用 `streamStep(step + 1)` | 除了步数上限，还要核对所有调用都拿到答复、未命中停止策略 |

带着这张对照表，先在 `internal/turns/runner.go` 搜索 `ai.StreamText(`。调用方把消息、工具、每步准备函数 `PrepareStep` 和停止规则 `StopWhen` 一起传入。再到 `ai/stream_text.go` 找 `streamStep`，顺着下面四段读即可。

对本地工具而言，进入下一步前，程序要按调用 ID 对齐请求与结果，核对数量，并确认没有命中停止条件。如果某个高风险工具需要用户审批（第 3 章会专门讲审批机制）：被用户明确拒绝（`denied`）也算有了明确结论，可以告知模型继续；但如果还在等用户点确认，循环就必须停下来等待。

<details><summary>同一步提议两个工具，收到两份结果，都属于 call_1。可以继续吗？</summary><p>还缺 call_2 的答复。只比较数量会漏掉这个问题。程序还要逐个查调用 ID，这就是 allClientAnswered 的作用。</p></details>

### 模型提出的调用什么时候进入执行队列？

执行工具前，先找模型的响应进入程序的地方。`streamStep` 按 `c.Type` 分派流式事件。这里的 `c` 表示当前收到的一条事件，`toExecute` 保存等候执行的调用。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:785–798</code></figcaption>

```go
case "tool-call":
	if c.Invalid {
		return
	}
	t := r.opts.Tools.Get(c.ToolName)
	if t != nil && t.Execute != nil && !provider.IsTrue(c.ProviderExecuted) {
		toExecute = append(toExecute, c)
	}
case "model-call-end":
	calls := toExecute
	toExecute = nil
	if len(calls) == 0 || r.closed {
		return
	}
```

</figure>

读到 `tool-call` 时，先排除标记为无效的调用，再找到工具定义。`!provider.IsTrue(c.ProviderExecuted)` 是排除那些已经由模型服务商在云端代为执行好的内置工具（例如部分厂商自带的云端搜索）——只有存在本地可执行函数且云端未代劳时，才放进队列。等本次模型调用结束，`calls` 接过队列，`toExecute` 清空。这个时间差给了第五章的中途改指令机制一个介入点。

### 程序在哪里真正调用工具？

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:823–833</code></figcaption>

```go
results := make(chan []StreamPart, len(calls))
for _, tc := range calls {
	go func(tc StreamPart) {
		results <- r.executeToolCall(tc, stepMessages)
	}(tc)
}
for range calls {
	for _, p := range <-results {
		stepTransform(p)
	}
}
```

</figure>

`go func` 为每个待执行调用启动一个可以并发运行的任务。`results <-` 把结果送进通道，`<-results` 取出一组结果。后启动的调用可能先完成，所以必须靠 `ToolCallID` 配对。`executeToolCall` 最终通过 `safeExecute` 调用下面这一行。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:935–942</code></figcaption>

```go
func safeExecute(t *Tool, tc StreamPart, opts ToolExecutionOptions) (out any, err error) {
	defer func() {
		if rec := recover(); rec != nil {
			err = fmt.Errorf("%v", rec)
		}
	}()
	return t.Execute(tc.Input, opts)
}
```

</figure>

`tc.Input` 是模型提供的参数。`t.Execute` 是程序注册的函数。若它触发 Go 的 `panic`（运行时崩溃），这个包装函数会捕获并转成普通错误返回给模型。测试里的执行端是模拟对象，返回值由 `newFakeBridge` 提供。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:132–134</code></figcaption>

```go
func newFakeBridge() *fakeBridge {
	return &fakeBridge{finish: make(chan nodebridge.TurnFinishRequest, 1), toolOut: `{"echoed":"hi"}`}
}
```

</figure>

### 工具结果怎样进入下一次请求？

一步结束时，`toResponseMessages` 把本步收集的事件变成模型认识的消息。这里对应最小循环里的 `history = append(history, reply, result)`，沿着 `msgs` 这个名字读下面三处即可。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:444–449</code></figcaption>

```go
case "finish-step":
	msgs, err := toResponseMessages(r.content, r.opts.Tools)
	if err != nil {
		r.out.push(StreamPart{Type: "error", Error: err})
		return
	}
```

</figure>

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:480–482</code></figcaption>

```go
r.steps = append(r.steps, step)
r.nextStepMsgs = append(append([]ModelMessage{}, r.currentStepMsgs...), msgs...)
r.hasNextStepMsgs = true
```

</figure>

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:591–594</code></figcaption>

```go
stepInput := r.nextStepMsgs
if !r.hasNextStepMsgs {
	stepInput = append(append([]ModelMessage{}, r.initialMessages...), r.initialResponse...)
}
```

</figure>

从内向外读两个 `append`。内层先把本步输入复制到新切片（避免误改旧数据），外层再追加本步生成的消息。`...` 表示逐个追加元素。下次进入 `streamStep` 时，`hasNextStepMsgs` 已为真，于是 `stepInput` 采用刚刚准备好的历史。后续 `PrepareStep` 仍可调整这些消息。

| 变量 | echo 样例中的内容，省略系统指令 |
| --- | --- |
| `currentStepMsgs` | 用户 `hi` |
| `msgs` | 助手提出 `echo`，工具返回 `{"echoed":"hi"}` |
| `nextStepMsgs` | 用户消息 → 助手提议 → 工具结果 |
| `l.bodies[1]` | 第二次 HTTP 请求序列化后的正文，可以找到 `echoed` |

实际回归测试就守在最后一步。`||` 会从左向右判断。如果请求数量不等于 2，右侧不会读取可能缺失的 `[1]`。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:377–379</code></figcaption>

```go
if len(l.bodies) != 2 || !strings.Contains(l.bodies[1], `echoed`) {
	t.Fatalf("second request = %v", l.bodies)
}
```

</figure>

### 哪一行触发下一次请求？

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:891–897</code></figcaption>

```go
if clientCalls > 0 && allClientAnswered && clientCalls == clientOutputs+denied && !isStopConditionMet(r.stopConditions, r.steps) {
	if err := r.streamStep(currentStep+1, combined); err != nil {
		r.emit(StreamPart{Type: "error", Error: err})
		r.closeStream()
	}
	return nil
}
```

</figure>

注意 `r.streamStep(currentStep+1, combined)`。这里函数调用自己，进入下一步（相当于最小循环里的下一次 `for` 迭代）。它前面的四项条件必须同时满足。用一次调用、一次成功结果代入，前三项分别为 `1 > 0`、所有 ID 都有答复、`1 == 1 + 0`。最后再问有没有策略要求停止。

<div class="alma-figure-scroll"><svg viewBox="0 0 640 192" role="img" aria-label="streamStep 继续循环的四道闸门示意图：依次检查有本地工具调用、所有调用ID均已应答、调用数等于结果与拒绝数之和、未命中停止策略；全部通过才进入 currentStep+1，否则结束本轮"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">streamStep 进入下一步前必须同时通过的四道检查</text><rect x="14" y="42" width="134" height="64" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="81" y="63" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">① clientCalls &gt; 0</text><text x="81" y="81" fill="var(--ink)" font-size="9" text-anchor="middle">本步提出了至少</text><text x="81" y="95" fill="var(--ink)" font-size="9" text-anchor="middle">一个本地工具调用</text><path d="M148 74 H168" stroke="var(--accent)" stroke-width="1.5"/><path d="M163 70 L170 74 L163 78" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="172" y="42" width="142" height="64" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="243" y="63" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">② allClientAnswered</text><text x="243" y="81" fill="var(--ink)" font-size="9" text-anchor="middle">每个 ToolCallID</text><text x="243" y="95" fill="var(--ink)" font-size="9" text-anchor="middle">都已匹配到答复</text><path d="M314 74 H334" stroke="var(--accent)" stroke-width="1.5"/><path d="M329 70 L336 74 L329 78" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="338" y="42" width="138" height="64" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="407" y="63" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">③ calls == out + denied</text><text x="407" y="81" fill="var(--ink)" font-size="9" text-anchor="middle">总数一致，没有</text><text x="407" y="95" fill="var(--ink)" font-size="9" text-anchor="middle">悬而未决的审批</text><path d="M476 74 H496" stroke="var(--accent)" stroke-width="1.5"/><path d="M491 70 L498 74 L491 78" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="500" y="42" width="126" height="64" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="563" y="63" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">④ !isStopConditionMet</text><text x="563" y="81" fill="var(--ink)" font-size="9" text-anchor="middle">未触达步数上限</text><text x="563" y="95" fill="var(--ink)" font-size="9" text-anchor="middle">或外部停止规则</text><path d="M563 106 V134" stroke="var(--accent)" stroke-width="1.8"/><path d="M559 128 L563 136 L567 128" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="378" y="138" width="248" height="36" rx="7" fill="var(--accent)"/><text x="502" y="160" fill="var(--on-accent)" font-size="10.5" font-weight="700" text-anchor="middle">全部为真 → 递归调用 streamStep(step + 1)</text><path d="M81 106 V122 H243 V106 M243 122 H407 V106 M200 122 V136" fill="none" stroke="var(--muted)" stroke-width="1.3" stroke-dasharray="4 3"/><path d="M196 131 L200 137 L204 131" fill="none" stroke="var(--muted)" stroke-width="1.3"/><rect x="14" y="138" width="330" height="36" rx="7" fill="var(--card)" stroke="var(--diagram-line)"/><text x="179" y="160" fill="var(--muted)" font-size="10" text-anchor="middle">任一为假 → 停止循环，向调用方返回当前结果</text></svg></div>
<p class="alma-figure-caption">图 2.2 · server-go/ai/stream_text.go:891 的四项合取条件（&amp;&amp;）与循环出口</p>

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:233–236</code></figcaption>

```go
r.stopConditions = opts.StopWhen
if len(r.stopConditions) == 0 {
	r.stopConditions = []StopCondition{IsStepCount(1)}
}
```

</figure>

这段默认值解释了为什么同样执行了工具，有时却看不到第二次请求。没有传入停止规则时，底层默认完成一步就停（就像前面把 `maxSteps` 改成 1 一样）。Alma 在 `internal/turns/runner.go` 的 `stopConditions` 调用处会另行配置步数预算和新指令检查。

## 实验：把步数上限和实际步数分开

最后用仓库里的两份“黄金快照（golden）”文件再验证一次步数上限。所谓 golden 文件，就是测试提前录制好、存成 JSON 的标准输入输出记录。下面两份样例用天气查询替代 `echo`，先跑 Go 回归测试，再借一小段 Node.js 脚本直接把 JSON 里的 `messages` 打印出来，省去手动翻文件。

```bash
go test ./ai -run '^TestStreamTextGolden$/^tool-(loop|stop-default)$' -count=1 -v
```

```bash
node <<'JS'
for (const name of ['tool-loop', 'tool-stop-default']) {
  const run = require('./ai/testdata/golden/core/' + name + '.json')
  console.log(name, run.requests.length, run.steps.map(s => s.finishReason))
  for (const req of run.requests) {
    console.log(JSON.parse(req.body).messages)
  }
}
JS
```

| 样例 | 请求次数 | 各步结束原因 |
| --- | --- | --- |
| `tool-loop` | 2 | `tool-calls` → `stop` |
| `tool-stop-default` | 1 | `tool-calls` |

打开 `ai/testdata/cases/core/tool-loop.json`，它把上限设为 3。第二次请求按 `user → assistant → tool` 携带了原问题、天气查询提议和温度 18。模型第二步已回答，循环就此结束。另一个样例省略 `stopWhen`，底层 `StreamText` 默认只走一步。Alma 的运行时会传入自己的策略。

<details><summary>第一个样例为什么没有第三次请求？</summary><p>步数上限限制最多能走多远。第二步已经给出普通文本，没有新工具调用需要回填，所以没有触发第三步。</p></details>

## 贯穿练习：把 B17 的日志送回模型

回到[入门章](learning-path.html)的模拟构建。先在纸上写下用户请求和模型提出的 `read_log("B17")`，给这次调用标上 `c1`。再补一条工具消息。第二次请求应该带上哪三条记录？

<details><summary>核对消息顺序</summary><p>用户要求调查 B17、助手提出调用 c1、工具用 c1 返回 B17 的测试日志。最后一条要保留预期 200、实际 500。最终报告是第二次请求之后才生成的。</p></details>

下一篇追踪[模型在每一步能看到哪些工具](tool-selection.html)。

源码节选自 Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
