---
slug: agent-loop
lang: en
title: Why does one tool call take two model requests?
description: Trace the echo result in TestRunToolTurn, then compare two weather fixtures to find the loop’s stopping condition.
collection: alma
order: 10
kind: lesson
status: published
tags: [Alma, Agent Loop, Go, Function Calling]
---

## Predict the second request

Back to B17. Imagine you are the model. You can read only the sheet of paper the program hands you. The first sheet says “Check B17.” You write “Call `read_log`.” The program fetches the log. **What should it add to the second sheet so you can give an answer backed by evidence?**

<details><summary>Compare the two sheets and find the two new messages</summary><p><strong>First input</strong></p><ol><li>The user says “Check B17.”</li></ol><p><strong>Second input</strong></p><ol><li>The user says “Check B17.”</li><li>The assistant proposes reading the B17 log with call ID c1.</li><li>The tool returns the result for c1. The test expected 200 and received 500.</li></ol><p>Cover the last line. You know you requested a lookup. Did it succeed, get denied or return a different status code? The second model request lets you use the evidence the program just obtained.</p></details>

On paper, try [putting the messages in order](#topic-10). To run the example, jump to [the minimal loop](#topic-9). To find the lines in Alma that add those two messages, start with [how results reach the next request](#topic-6).

**Now try Alma’s test.** It replaces the log lookup with a tool called `echo` that repeats what you say, like a voice echoing across a valley.

A user sends `hi`. The model proposes `echo`, the tool returns `{"echoed":"hi"}`, and the chat shows `done`. If the runtime dropped the tool output, how would the model know what happened?

Alma scripts both responses in this test so we can examine **how the agent harness moves messages**. A turn covers one user task. Each request for a model decision is a step. The program can execute tools between steps.

<div class="flow"><span class="chip">User says hi</span><span class="arrow">→</span><span class="chip">Model proposes echo</span><span class="arrow">→</span><span class="chip">Runtime adds echoed</span><span class="arrow">→</span><span class="chip">Model says done</span></div>

This is a practical companion to [Harnesses and ReAct in CME295 Lecture 6](../cme295/l6-harness.html). We follow Alma’s Go runtime. The desktop UI lives in `desktop-native/`, the Node backend in `electron/`, and the Go service and model loop in `server-go/`. Starting from a test lets us skip UI routing and the bridge between backends.

## Reproduce the turn

Start at the root of the Alma checkout. These lessons use Alma `0.4.3043` at commit `e5e84ba58` and Go `1.26.2`. Go may download dependencies on the first run. The test starts a local mock service and needs no model API key. Run subsequent commands from `server-go`.

```bash
cd server-go
go test ./internal/turns -run '^TestRunToolTurn$' -count=1 -v
```

When you see `PASS`, open `internal/turns/runner_test.go`. The terminal reports the verdict. The assertions show what went over the wire.

```bash
rg -n 'TestRunToolTurn|startTurnWithin|newFakeBridge|echoed' internal/turns/runner_test.go
```

| Where to look | Evidence | Question |
| --- | --- | --- |
| `startTurnWithin` | `modelMessages` contains the user’s `hi` | Who initiated this turn? |
| `TestRunToolTurn` | The first stream supplies `echo`, its input and `call_1` | What did the model propose? |
| `b.validates` and `b.tools` | One validation and one tool request with ID `call_1` | How many calls did the runtime process? |
| `newFakeBridge` | The fake executor returns `{"echoed":"hi"}` | What came from the tool? |
| `l.bodies[1]` | The second request contains `echoed` | Did the result reach the model? |
| `trace[1]` | The second step contains `done` | Who produced the final text? |

The scripted model could still say `done` if the runtime dropped the tool output. That is why this test inspects the second request body directly.

## Find the continuation rule

Search for `ai.StreamText(` in `internal/turns/runner.go`. The caller supplies messages, tools, a `PrepareStep` hook and `StopWhen` rules. In `ai/stream_text.go`, follow `streamStep` from `executeToolCall` to `allClientAnswered`.

For local tools, the runtime matches results to call IDs, checks the counts and evaluates stop conditions before requesting another step. Explicit denial can settle a call. A pending approval still needs an answer.

<details><summary>Two tools were requested. Both results belong to call_1. Can we proceed?</summary><p>There is still no answer for call_2. Counting results alone would miss the gap. The runtime checks every call ID in allClientAnswered.</p></details>

### When does the proposed call enter the queue?

Find where the model’s response enters the runtime. `streamStep` dispatches events by `c.Type`. Here `c` is the incoming event and `toExecute` holds pending calls.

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

A `tool-call` first passes the invalid-call check. The runtime queues it only if a local executor exists and the provider has not already executed it. At the end of the model call, `calls` takes the queue and `toExecute` is cleared. That gap gives steering in Chapter 5 a chance to intervene.

### Where does the tool actually run?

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

Each `go func` launches a task that can run concurrently. `results <-` sends results into a channel and `<-results` receives one batch. A later call may finish first, so the runtime pairs results with `ToolCallID`. The path from `executeToolCall` leads to `safeExecute`.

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

`tc.Input` holds the model’s arguments. `t.Execute` is the registered function. If it panics, the wrapper attempts to recover and return an error. The test uses a fake executor with an output supplied by `newFakeBridge`.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:132–134</code></figcaption>

```go
func newFakeBridge() *fakeBridge {
	return &fakeBridge{finish: make(chan nodebridge.TurnFinishRequest, 1), toolOut: `{"echoed":"hi"}`}
}
```

</figure>

### How does a result reach the next request?

At the end of a step, `toResponseMessages` converts collected events into model messages. Follow `msgs` through these three excerpts.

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

Read the nested `append` calls from the inside out. The inner call copies the current input into a fresh slice. The outer call adds the messages produced by this step. The `...` expands a slice into individual elements. On the next entry to `streamStep`, `hasNextStepMsgs` is true, so `stepInput` uses that history. `PrepareStep` can adjust it later.

| Variable | Echo fixture with system instructions omitted |
| --- | --- |
| `currentStepMsgs` | User says `hi` |
| `msgs` | Assistant proposes `echo`, tool returns `{"echoed":"hi"}` |
| `nextStepMsgs` | User message, assistant proposal, tool result |
| `l.bodies[1]` | The serialized second HTTP request contains `echoed` |

The regression test checks that final boundary. Go evaluates `||` from left to right. If the count differs from 2, the right side never reads a potentially missing `[1]`.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:377–379</code></figcaption>

```go
if len(l.bodies) != 2 || !strings.Contains(l.bodies[1], `echoed`) {
	t.Fatalf("second request = %v", l.bodies)
}
```

</figure>

### Which line triggers the next request?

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

The call to `r.streamStep(currentStep+1, combined)` re-enters the same function for the next step. All four conditions have to hold. With one call and one successful result, the first three are `1 > 0`, every ID answered and `1 == 1 + 0`. The last check asks whether a policy requires stopping.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:233–236</code></figcaption>

```go
r.stopConditions = opts.StopWhen
if len(r.stopConditions) == 0 {
	r.stopConditions = []StopCondition{IsStepCount(1)}
}
```

</figure>

This default explains why some tool executions yield no second request. Without explicit rules the lower layer stops after one step. Alma’s call to `stopConditions` in `internal/turns/runner.go` supplies its own step budget and steering checks.

## Experiment with a step limit

These weather examples use fixed teaching data. Run the regression tests, then use Node.js to inspect the expected records, called golden files. The second command only reads files and shows the order of message roles.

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

| Fixture | Requests | Finish reasons |
| --- | --- | --- |
| `tool-loop` | 2 | `tool-calls` → `stop` |
| `tool-stop-default` | 1 | `tool-calls` |

Open `ai/testdata/cases/core/tool-loop.json`. It sets a limit of 3. The second request carries the question, the proposed lookup and a temperature of 18 in `user → assistant → tool` order. The second step answers the question and the loop ends. The other fixture omits `stopWhen`, so the underlying `StreamText` defaults to one step. Alma’s runner supplies its own policy.

<details><summary>Why is there no third request in the first fixture?</summary><p>The limit sets a ceiling. The second step returned ordinary text with no further tool calls to resolve, so there was no reason to request another step.</p></details>

## Run a minimal loop yourself

Save this complete teaching program as `main.go` in an empty directory and run it there. It uses Go’s standard library. `model` makes a scripted decision based on the last message role, and `read_log` returns a fixed teaching log. This example uses one tool and a simple `for` loop so you can follow the history. The Alma excerpts above handle concurrency and stopping policies.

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

Compare the two sheets from the opening exercise with the program’s output.

```text
step 1 input: [{user Check B17 }]
step 2 input: [{user Check B17 } {assistant read_log c1} {tool test expected 200, got 500 c1}]
answer: B17: test expected 200, got 500
```

Each pair of braces encloses one message. Read the sender (`Role`), the contents (`Text`) and the call ID (`CallID`) in order. The original question has a blank ID because the model has yet to propose a call.

| Find this line | What to do on paper |
| --- | --- |
| `reply := model(history)` | Hand the whole sheet to the model and collect its reply |
| `history = append(history, reply)` | Add one line recording what the model said |
| `if reply.CallID == ""` | In this small program, a reply with an empty call ID is the final answer |
| `history = append(history, result)` | Add the tool result and pass the updated sheet into the next iteration |

Predict each outcome before running. Start each experiment from the original program.

| Change | Question |
| --- | --- |
| Set `maxSteps` to 1 | Does the model get to summarize the tool result? |
| Change `500` in the tool response to `503` | Where does the answer get its value? |
| Replace `history = append(history, result)` with `fmt.Println(result)` | Does printing the result make it available to the model? |

<details><summary>Check all three runs</summary><p>The first hits the step limit. The second reports 503. The third prints the log but the last message the model sees is its own proposal, so it returns answer: B17: read_log. This exposes a shortcut in the teaching model. It treats any final message from someone other than the user as a tool result. Try adding role and call ID checks.</p></details>

## Build exercise. Return the B17 log to the model

Revisit the mock build in [the introduction](learning-path.html). Write down the user request and the proposed `read_log("B17")` call with ID `c1`. Add a tool message. Which three records should the second request carry?

<details><summary>Check the message order</summary><p>The user asks about B17, the assistant proposes call c1 and the tool returns the B17 test log under c1. Keep the expected 200 and actual 500 in that result. The final report comes after the second request.</p></details>

Next, trace [which tools the model can see at each step](tool-selection.html).

Source excerpts from Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
