---
slug: agent-loop
title: 一次工具调用，为什么请求了两次模型？
description: 跟着 TestRunToolTurn 看 echo 的结果如何回到模型，再用两份天气查询记录找出循环停止的条件。
collection: alma
order: 10
kind: lesson
status: published
tags: [Alma, Agent Loop, Go, Function Calling]
---

## 先猜第二次请求里有什么

接着查 B17。把自己当成模型，每次只能读到程序递过来的那张纸。第一张纸上只有“查一下 B17”，你写下“请调用 `read_log`”。程序取到了日志。**第二张纸上要多写什么，你才能给出有依据的答复？**

<details><summary>摊开两张纸，核对多出来的两条消息</summary><p><strong>第一次输入</strong></p><ol><li>用户（user）说“查一下 B17”。</li></ol><p><strong>第二次输入</strong></p><ol><li>用户（user）说“查一下 B17”。</li><li>助手（assistant）提出读取 B17 日志，调用编号为 c1。</li><li>工具（tool）交回 c1 的结果，测试预期 200，实际 500。</li></ol><p>盖住最后一条。现在你知道自己提过查询，但还不知道查询是成功了、被拒绝了，还是返回了别的状态码。第二次请模型回答，就是为了让它用上刚查到的信息。</p></details>

只用纸笔时，试试[章末的消息排序题](#topic-10)。想动手时，直接运行[最小循环](#topic-9)。想找 Alma 在哪里补上这两条消息，先看[结果怎样进入下一次请求](#topic-6)。

**换到 Alma 的测试。** 把读日志换成一个更容易核对的工具 `echo`。它会原样返回你说的话，就像对着山谷喊一声“你好”，再听到回声。

用户只发了一条 `hi`。模型先提出调用 `echo`，工具返回 `{"echoed":"hi"}`，最后界面显示 `done`。如果把工具返回值删掉，模型还能知道工具做了什么吗？

这里的回复来自 Alma 的模拟测试。它把模型和工具的回答写死，让我们单独检查 **Agent 运行时（Harness）怎样传递消息**。一次用户任务叫一轮（turn），这轮里每次向模型请求下一步决定叫一步（step）。工具由程序执行，可以发生在两步之间。

<div class="flow"><span class="chip">用户 hi</span><span class="arrow">→</span><span class="chip">模型提议 echo</span><span class="arrow">→</span><span class="chip">程序回填 echoed</span><span class="arrow">→</span><span class="chip">模型回复 done</span></div>

这是 [CME295 第六讲 Harness 与 ReAct](../cme295/l6-harness.html) 的补充实战。全篇使用 Alma 自带的 Go 运行路径。仓库中 `desktop-native/` 负责桌面界面，`electron/` 保留 Node 后端，`server-go/` 实现了 Go 版服务和模型调用循环。沿着测试读，可以暂时跳过界面、路由和两种后端之间的转发。

## 在本地复现这轮对话

从 Alma 仓库根目录进入 `server-go`。本专题按 Alma `0.4.3043`（提交 `e5e84ba58`）和 Go `1.26.2` 验证。首次运行可能需要下载 Go 依赖。测试自己启动本地模拟服务，无需模型密钥。后面各篇都在这个目录执行命令。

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

## 沿源码找到继续条件

先在 `internal/turns/runner.go` 搜索 `ai.StreamText(`。调用方把消息、工具、每步准备函数 `PrepareStep` 和停止规则 `StopWhen` 一起传入。再到 `ai/stream_text.go` 找 `streamStep`，从里面的 `executeToolCall` 一直读到 `allClientAnswered`。

对本地工具而言，进入下一步前，程序要按调用 ID 对齐请求与结果，核对数量，并确认没有命中停止条件。明确拒绝的调用也能得到处理结论。处于等待审批状态的调用还缺一份答复。

<details><summary>同一步提议两个工具，收到两份结果，都属于 call_1。可以继续吗？</summary><p>还缺 call_2 的答复。只比较数量会漏掉这个问题。程序还要逐个查调用 ID，这就是 allClientAnswered 的作用。</p></details>

### 模型提出的调用什么时候进入执行队列？

执行工具前，先找模型的响应进入程序的地方。`streamStep` 按 `c.Type` 分派事件。这里的 `c` 表示当前收到的一条事件，`toExecute` 保存等候执行的调用。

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

读到 `tool-call` 时，先排除标记为无效的调用，再找到工具定义。只有存在可执行函数，且模型服务商没有代为执行时，才把调用放入队列。等本次模型调用结束，`calls` 接过队列，`toExecute` 清空。这个时间差给了第五章的中途改指令机制一个介入点。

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

`go func` 为每个待执行调用启动一个可以并发运行的任务。`results <-` 把结果送进通道，`<-results` 取出一组结果。先完成的调用可能排在后面发出，所以要靠 `ToolCallID` 配对。`executeToolCall` 最终通过 `safeExecute` 调用下面这一行。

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

`tc.Input` 是模型提供的参数。`t.Execute` 是程序注册的函数。若它触发 Go 的 `panic`，这个包装函数会尝试捕获并转成错误。测试里的执行端是模拟对象，返回值由 `newFakeBridge` 提供。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:132–134</code></figcaption>

```go
func newFakeBridge() *fakeBridge {
	return &fakeBridge{finish: make(chan nodebridge.TurnFinishRequest, 1), toolOut: `{"echoed":"hi"}`}
}
```

</figure>

### 工具结果怎样进入下一次请求？

一步结束时，`toResponseMessages` 把本步收集的事件变成模型认识的消息。沿着 `msgs` 这个名字读下面三处。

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

从内向外读两个 `append`。内层先把本步输入复制到新切片，外层再追加本步生成的消息。`...` 表示逐个追加元素。下次进入 `streamStep` 时，`hasNextStepMsgs` 已为真，于是 `stepInput` 采用刚刚准备好的历史。后续 `PrepareStep` 仍可调整这些消息。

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

注意 `r.streamStep(currentStep+1, combined)`。这里函数调用自己，进入下一步。它前面的四项条件必须同时满足。用一次调用、一次成功结果代入，前三项分别为 `1 > 0`、所有 ID 都有答复、`1 == 1 + 0`。最后再问有没有策略要求停止。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:233–236</code></figcaption>

```go
r.stopConditions = opts.StopWhen
if len(r.stopConditions) == 0 {
	r.stopConditions = []StopCondition{IsStepCount(1)}
}
```

</figure>

这段默认值解释了为什么同样执行了工具，有时却看不到第二次请求。没有传入停止规则时，底层默认完成一步就停。Alma 在 `internal/turns/runner.go` 的 `stopConditions` 调用处会另行配置步数预算和新指令检查。

## 实验：把步数上限和实际步数分开

下面两份天气数据是固定的教学样例。先运行回归测试，再用 Node.js 读取仓库保存的预期记录（golden）。第二段命令只读文件，可直接看到请求中的角色顺序。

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

## 动手写一个能跑的最小循环

把下面的完整教学程序保存到一个空目录的 `main.go`，在该目录运行。它使用 Go 标准库。`model` 按最后一条消息的角色模拟决策，`read_log` 返回固定的教学日志。为便于看清历史的变化，这里只处理单个工具，使用普通 `for` 循环。上面的 Alma 源码展示了真实项目还要处理的并发与停止规则。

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

## 贯穿练习：把 B17 的日志送回模型

回到[入门章](learning-path.html)的模拟构建。先在纸上写下用户请求和模型提出的 `read_log("B17")`，给这次调用标上 `c1`。再补一条工具消息。第二次请求应该带上哪三条记录？

<details><summary>核对消息顺序</summary><p>用户要求调查 B17、助手提出调用 c1、工具用 c1 返回 B17 的测试日志。最后一条要保留预期 200、实际 500。最终报告是第二次请求之后才生成的。</p></details>

下一篇追踪[模型在每一步能看到哪些工具](tool-selection.html)。

源码节选自 Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
