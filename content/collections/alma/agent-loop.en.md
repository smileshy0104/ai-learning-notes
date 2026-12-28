---
slug: agent-loop
lang: en
title: Why does one tool call take two model requests?
description: Build intuition on paper and with a 30-line Go loop first, then trace Alma's concurrent tool execution and stopping gates in TestRunToolTurn.
collection: alma
order: 10
kind: lesson
status: published
tags: [Alma, Agent Loop, Go, Function Calling]
---

## Predict the second request

Back to B17. Many beginners ask the same first question about tool calling: **if the model needs a log halfway through, why can't it pause in midair until the tool finishes instead of taking a second request?**

The reason is simple: an LLM API is a stateless, one-shot request and response. Once the model emits “call `read_log`,” that HTTP request is over — the model does not stay open waiting for your program. To let it read the log your program fetched, the runtime has to pack the original question, the model's proposal and the tool output into a brand-new request.

Imagine you are the model. You can read only the sheet of paper the program hands you. The first sheet says “Check B17.” You write “Call `read_log`.” The program fetches the log. **What should it add to the second sheet so you can give an answer backed by evidence?**

<details><summary>Compare the two sheets and find the two new messages</summary><p><strong>First input</strong></p><ol><li>The user says “Check B17.”</li></ol><p><strong>Second input</strong></p><ol><li>The user says “Check B17.”</li><li>The assistant proposes reading the B17 log with call ID c1.</li><li>The tool returns the result for c1. The test expected 200 and received 500.</li></ol><p>Cover the last line. You know you requested a lookup. Did it succeed, get denied or return a different status code? The second model request lets you use the evidence the program just obtained.</p></details>

<div class="alma-figure-scroll"><svg viewBox="0 0 640 246" role="img" aria-label="Message history growth across two model requests: request 1 sends only the user prompt, the model proposes read_log with call ID c1, the harness runs the tool and appends both proposal and result, and request 2 sends all three messages so the model can write the final report"><text x="320" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Why one tool call takes two requests: how the message stack grows</text><rect x="14" y="38" width="182" height="170" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="105" y="58" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">Request 1 · l.bodies[0]</text><rect x="26" y="68" width="158" height="32" rx="5" fill="var(--card)" stroke="var(--diagram-line)"/><text x="105" y="88" fill="var(--ink)" font-size="9.5" text-anchor="middle">1. user: Check B17</text><path d="M105 102 V124" stroke="var(--accent)" stroke-width="1.5"/><path d="M101 119 L105 125 L109 119" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="26" y="128" width="158" height="44" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="105" y="146" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">Model reply (tool-calls)</text><text x="105" y="162" fill="var(--ink)" font-size="9" text-anchor="middle">read_log("B17") · id=c1</text><text x="105" y="196" fill="var(--muted)" font-size="9" text-anchor="middle">No log yet, no final answer</text><path d="M196 150 H226" stroke="var(--accent)" stroke-width="1.6"/><path d="M220 146 L228 150 L220 154" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="230" y="76" width="150" height="114" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.6"/><text x="305" y="98" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">Harness runs &amp; appends</text><text x="305" y="118" fill="var(--ink)" font-size="9.5" text-anchor="middle">1. Run read_log</text><text x="305" y="135" fill="var(--ink)" font-size="9.5" text-anchor="middle">2. Get 200 → 500</text><text x="305" y="152" fill="var(--ink)" font-size="9.5" text-anchor="middle">3. Pair output with c1</text><text x="305" y="174" fill="var(--muted)" font-size="8.5" text-anchor="middle">nextStepMsgs = old + new</text><path d="M380 132 H410" stroke="var(--accent)" stroke-width="1.6"/><path d="M404 128 L412 132 L404 136" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="414" y="38" width="212" height="170" rx="8" fill="var(--soft)" stroke="var(--accent)" stroke-width="1.5"/><text x="520" y="58" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">Request 2 · l.bodies[1]</text><rect x="426" y="66" width="188" height="24" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="520" y="82" fill="var(--ink)" font-size="9" text-anchor="middle">1. user: Check B17</text><rect x="426" y="94" width="188" height="24" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="520" y="110" fill="var(--ink)" font-size="9" text-anchor="middle">2. assistant: read_log [c1]</text><rect x="426" y="122" width="188" height="26" rx="4" fill="var(--accent)"/><text x="520" y="139" fill="var(--on-accent)" font-size="9" font-weight="700" text-anchor="middle">3. tool [c1]: expected 200, got 500</text><path d="M520 150 V162" stroke="var(--accent)" stroke-width="1.5"/><path d="M516 157 L520 163 L524 157" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="426" y="166" width="188" height="32" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="520" y="186" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">Model reply (stop): final report</text><text x="320" y="232" fill="var(--muted)" font-size="10" text-anchor="middle">The model keeps no hidden memory; it sees the tool output only because the harness appends messages 2 and 3</text></svg></div>
<p class="alma-figure-caption">Figure 2.1 · Message stack growth across two steps: proposal and tool result share call ID c1</p>

On paper, try [putting the messages in order](#topic-10). To build intuition with a 30-line program first, jump to [the minimal loop](#topic-3). To find the lines in Alma that add those two messages, start with [how results reach the next request](#topic-7).

This chapter follows the path **paper trace → run Alma's test → write a 30-line minimal loop → read Alma's production source**. Alma's built-in tests swap the log lookup for shorter fixtures (`echo` and a weather lookup) so assertions stay compact, but all of them exercise the exact same two-step handoff.

A turn covers one user task. Each request for a model decision is a step. The program executes tools between steps.

<div class="flow"><span class="chip">User says hi</span><span class="arrow">→</span><span class="chip">Model proposes echo</span><span class="arrow">→</span><span class="chip">Runtime adds echoed</span><span class="arrow">→</span><span class="chip">Model says done</span></div>

This is a practical companion to [Harnesses and ReAct in CME295 Lecture 6](../cme295/l6-harness.html). We follow Alma’s Go runtime. The desktop UI lives in `desktop-native/`, the Node backend in `electron/`, and the Go service and model loop in `server-go/`. Starting from a test lets us skip UI routing and the bridge between backends.

## Reproduce the turn

Start at the root of the Alma checkout. These lessons use Alma `0.4.3043` at commit `e5e84ba58` and Go `1.26.2`. Go may download dependencies on the first run. The test starts a local mock service with scripted model and tool responses, so it needs no model API key. Run subsequent commands from `server-go`.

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

If you do not have the repository open right now, match each row in the table directly against these three excerpts (the 3-line `newFakeBridge` helper appears in the source walkthrough below):

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:298–303</code> (user input in <code>startTurnWithin</code>)</figcaption>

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
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:356–366</code> (two-step mock script in <code>TestRunToolTurn</code>)</figcaption>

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
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:374–395</code> (assertions on tool execution, request 2 and final reply)</figcaption>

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

On a first pass, skip the `cache_control` check on lines 380–384 and focus on three items: the two scripted responses in `script`, `l.bodies[1]` containing `echoed`, and the assertions on `b.tools`, `b.validates` and `trace[1]`.

## Run a minimal loop yourself

Before reading hundreds of lines of production Go, run the opening B17 handoff in 30 lines of standard-library Go. A plain `for` loop makes the message growth obvious without streaming or concurrency getting in the way.

Save this complete teaching program as `main.go` in an empty directory and run it there. `model` makes a scripted decision based on the last message role, and `read_log` returns a fixed teaching log.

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

## Find the continuation rule

With that 30-line `for` loop in mind, Alma’s production source is much easier to read. It runs the exact same loop, upgraded for concurrency and fault isolation:

| 30-line minimal loop | Alma production source (`server-go/ai/stream_text.go`) | Why upgrade? |
| --- | --- | --- |
| `if reply.Text == "read_log"` | `toExecute` queue + `go func` concurrency | One step may propose multiple tools that run in parallel and match by `ToolCallID` |
| Build `result` directly | `safeExecute` with `recover()` | Prevents a panicking tool from crashing the whole server |
| `history = append(...)` | `toResponseMessages` into `nextStepMsgs` | Converts streamed events into model messages for the next step |
| `for step <= maxSteps` | Recurse `streamStep(step + 1)` after four gates | Checks answered IDs and stop rules in addition to the step budget |

Keep this map handy as you search for `ai.StreamText(` in `internal/turns/runner.go`. The caller supplies messages, tools, a `PrepareStep` hook and `StopWhen` rules. In `ai/stream_text.go`, follow `streamStep` through the four excerpts below.

For local tools, the runtime matches results to call IDs, checks counts and evaluates stop conditions before requesting another step. When a sensitive tool requires user approval (covered in detail in Chapter 3), an explicit denial (`denied`) still settles the call so the model can continue; a pending approval must pause the loop until the user decides.

<details><summary>Two tools were requested. Both results belong to call_1. Can we proceed?</summary><p>There is still no answer for call_2. Counting results alone would miss the gap. The runtime checks every call ID in allClientAnswered.</p></details>

### When does the proposed call enter the queue?

Find where the model’s response enters the runtime. `streamStep` dispatches streamed events by `c.Type`. Here `c` is the incoming event and `toExecute` holds pending calls.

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

A `tool-call` first passes the invalid-call check. `!provider.IsTrue(c.ProviderExecuted)` skips built-in tools that the model provider already ran in the cloud (such as provider-hosted web search) — the runtime queues a call only when a local executor exists and the provider did not already execute it. At the end of the model call, `calls` takes the queue and `toExecute` is cleared. That gap gives steering in Chapter 5 a chance to intervene.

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

`tc.Input` holds the model’s arguments. `t.Execute` is the registered function. If it triggers a Go `panic` (runtime crash), the wrapper recovers and returns an ordinary error to the model. The test uses a fake executor with an output supplied by `newFakeBridge`.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner_test.go:132–134</code></figcaption>

```go
func newFakeBridge() *fakeBridge {
	return &fakeBridge{finish: make(chan nodebridge.TurnFinishRequest, 1), toolOut: `{"echoed":"hi"}`}
}
```

</figure>

### How does a result reach the next request?

At the end of a step, `toResponseMessages` converts collected events into model messages. This is the production counterpart of `history = append(history, reply, result)` — follow `msgs` through these three excerpts.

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

Read the nested `append` calls from the inside out. The inner call copies the current input into a fresh slice (so older history is never mutated in place). The outer call adds the messages produced by this step. The `...` expands a slice into individual elements. On the next entry to `streamStep`, `hasNextStepMsgs` is true, so `stepInput` uses that history. `PrepareStep` can adjust it later.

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

The call to `r.streamStep(currentStep+1, combined)` re-enters the same function for the next step (like the next `for` iteration in our minimal loop). All four conditions have to hold. With one call and one successful result, the first three are `1 > 0`, every ID answered and `1 == 1 + 0`. The last check asks whether a policy requires stopping.

<div class="alma-figure-scroll"><svg viewBox="0 0 640 192" role="img" aria-label="Four continuation gates in streamStep: local tool calls exist, every call ID is answered, call count equals outputs plus denials, and no stop condition is met; only when all four pass does streamStep recurse to currentStep+1"><text x="320" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Four gates streamStep must clear before starting the next step</text><rect x="14" y="42" width="134" height="64" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="81" y="63" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">① clientCalls &gt; 0</text><text x="81" y="81" fill="var(--ink)" font-size="9" text-anchor="middle">At least one local</text><text x="81" y="95" fill="var(--ink)" font-size="9" text-anchor="middle">tool call proposed</text><path d="M148 74 H168" stroke="var(--accent)" stroke-width="1.5"/><path d="M163 70 L170 74 L163 78" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="172" y="42" width="142" height="64" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="243" y="63" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">② allClientAnswered</text><text x="243" y="81" fill="var(--ink)" font-size="9" text-anchor="middle">Every ToolCallID</text><text x="243" y="95" fill="var(--ink)" font-size="9" text-anchor="middle">has a matching reply</text><path d="M314 74 H334" stroke="var(--accent)" stroke-width="1.5"/><path d="M329 70 L336 74 L329 78" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="338" y="42" width="138" height="64" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="407" y="63" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">③ calls == out + denied</text><text x="407" y="81" fill="var(--ink)" font-size="9" text-anchor="middle">Counts match, none</text><text x="407" y="95" fill="var(--ink)" font-size="9" text-anchor="middle">waiting on approval</text><path d="M476 74 H496" stroke="var(--accent)" stroke-width="1.5"/><path d="M491 70 L498 74 L491 78" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="500" y="42" width="126" height="64" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="563" y="63" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">④ !isStopConditionMet</text><text x="563" y="81" fill="var(--ink)" font-size="9" text-anchor="middle">Step limit or policy</text><text x="563" y="95" fill="var(--ink)" font-size="9" text-anchor="middle">has not triggered</text><path d="M563 106 V134" stroke="var(--accent)" stroke-width="1.8"/><path d="M559 128 L563 136 L567 128" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="378" y="138" width="248" height="36" rx="7" fill="var(--accent)"/><text x="502" y="160" fill="var(--on-accent)" font-size="10.5" font-weight="700" text-anchor="middle">All true → recurse streamStep(step + 1)</text><path d="M81 106 V122 H243 V106 M243 122 H407 V106 M200 122 V136" fill="none" stroke="var(--muted)" stroke-width="1.3" stroke-dasharray="4 3"/><path d="M196 131 L200 137 L204 131" fill="none" stroke="var(--muted)" stroke-width="1.3"/><rect x="14" y="138" width="330" height="36" rx="7" fill="var(--card)" stroke="var(--diagram-line)"/><text x="179" y="160" fill="var(--muted)" font-size="10" text-anchor="middle">Any false → stop the loop and return the turn outcome</text></svg></div>
<p class="alma-figure-caption">Figure 2.2 · The four conjunctive checks at server-go/ai/stream_text.go:891 and loop exit</p>

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>ai/<wbr>stream_text.go:233–236</code></figcaption>

```go
r.stopConditions = opts.StopWhen
if len(r.stopConditions) == 0 {
	r.stopConditions = []StopCondition{IsStepCount(1)}
}
```

</figure>

This default explains why some tool executions yield no second request. Without explicit rules the lower layer stops after one step (just like setting `maxSteps = 1` in the minimal loop above). Alma’s call to `stopConditions` in `internal/turns/runner.go` supplies its own step budget and steering checks.

## Experiment with a step limit

Finish by verifying the step limit against two “golden” snapshots in the repository. A golden file is simply a pre-recorded JSON snapshot of expected requests and outputs. These two fixtures use a weather lookup instead of `echo`; run the Go regression test first, then use a short Node.js one-liner just to pretty-print the `messages` array inside each JSON file.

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

## Build exercise. Return the B17 log to the model

Revisit the mock build in [the introduction](learning-path.html). Write down the user request and the proposed `read_log("B17")` call with ID `c1`. Add a tool message. Which three records should the second request carry?

<details><summary>Check the message order</summary><p>The user asks about B17, the assistant proposes call c1 and the tool returns the B17 test log under c1. Keep the expected 200 and actual 500 in that result. The final report comes after the second request.</p></details>

Next, trace [which tools the model can see at each step](tool-selection.html).

Source excerpts from Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
