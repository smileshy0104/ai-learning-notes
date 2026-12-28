---
slug: learning-path
lang: en
title: Your first agent — who read the build log?
description: Learn to trace model proposals, tool execution and supporting evidence through a build report. Use the ten-chapter route to pick your first source exercise and complete the production architecture.
collection: alma
order: 5
kind: lesson
status: published
tags: [Alma, Agent Basics, Learning Path, Harness, Go]
---

## Start with one question

A user asks, “Find out why build B17 failed. Write a short report and leave the project code alone.”

A build is an automated run that can compile, test and package code. `B17` identifies this particular run. Even if you know a hundred common failures, the request alone leaves out a crucial piece of information. What would you look for first?

<details><summary>Reveal the first clue</summary><p>Look up the log for B17. A previous run may have failed during compilation while this one failed in tests. The run ID ties the evidence to the right build.</p></details>

You can start on paper. The build IDs, logs and tool names in this exercise are fictional. The code exercises use Alma’s own mock tests. Both tracks ask the same question. **Where does the evidence for the model’s answer come from?**

## First exercise. Assign each action to a role

Imagine helping a colleague over the phone. Only your colleague can open the logs. You ask for B17, listen to the result and decide what to write. What if the reply is “Access denied”? Would you ask for access or go ahead and name a cause?

Here an **agent is a program that uses the result of an action to decide what to do next**. The phone call gives us three roles.

- The **model (LLM)** plays your part. It decides what to ask for and how to respond.
- The **tool** is the log lookup your colleague uses. It takes a build ID and returns a record or an error.
- The **harness** coordinates the work. It checks permission, calls the tool and adds the result to the messages the model will read next.

<div class="alma-figure-scroll"><svg viewBox="0 0 640 232" role="img" aria-label="Three-role agent collaboration for B17: the user asks the harness to investigate B17, the harness forwards messages to the LLM, the LLM proposes read_log, the harness checks scope and assigns call ID c1 to run the tool, then returns the log to the LLM for the final report"><text x="320" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Three roles in B17: the model proposes, the harness gates and relays</text><rect x="14" y="126" width="110" height="72" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="69" y="148" fill="var(--ink)" font-size="11.5" font-weight="700" text-anchor="middle">User</text><text x="69" y="167" fill="var(--muted)" font-size="9.5" text-anchor="middle">Goal: check B17</text><text x="69" y="183" fill="var(--muted)" font-size="9.5" text-anchor="middle">Code: read-only</text><rect x="200" y="34" width="218" height="62" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/><text x="309" y="56" fill="var(--accent)" font-size="11.5" font-weight="700" text-anchor="middle">Model (LLM)</text><text x="309" y="74" fill="var(--ink)" font-size="9.5" text-anchor="middle">② Proposes read_log("B17")</text><text x="309" y="88" fill="var(--muted)" font-size="9" text-anchor="middle">⑤ Drafts report after reading log</text><rect x="200" y="126" width="218" height="72" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.8"/><text x="309" y="148" fill="var(--accent)" font-size="11.5" font-weight="700" text-anchor="middle">Harness (Runtime)</text><text x="309" y="166" fill="var(--ink)" font-size="9.5" text-anchor="middle">Prepares input · Checks scope · ID c1</text><text x="309" y="183" fill="var(--muted)" font-size="9" text-anchor="middle">Runs tool · Returns output · Stops loop</text><rect x="496" y="126" width="130" height="72" rx="8" fill="var(--accent)"/><text x="561" y="148" fill="var(--on-accent)" font-size="11.5" font-weight="700" text-anchor="middle">Tool</text><text x="561" y="167" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">read_log("B17")</text><text x="561" y="183" fill="var(--on-accent)" font-size="9" text-anchor="middle">Returns 200 → 500 log</text><path d="M124 149 H198" stroke="var(--accent)" stroke-width="1.6"/><path d="M192 145 L200 149 L192 153" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="161" y="143" fill="var(--accent)" font-size="9.5" font-weight="600" text-anchor="middle">① Request</text><path d="M200 176 H126" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="4 3"/><path d="M132 172 L124 176 L132 180" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="161" y="191" fill="var(--muted)" font-size="9.5" text-anchor="middle">⑤ Report</text><path d="M270 126 V98" stroke="var(--accent)" stroke-width="1.6"/><path d="M266 104 L270 96 L274 104" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="236" y="116" fill="var(--muted)" font-size="9" text-anchor="middle">History</text><path d="M348 96 V124" stroke="var(--accent)" stroke-width="1.6"/><path d="M344 118 L348 126 L352 118" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="387" y="116" fill="var(--accent)" font-size="9" font-weight="600" text-anchor="middle">② Call / ⑤ Reply</text><path d="M418 149 H494" stroke="var(--accent)" stroke-width="1.6"/><path d="M488 145 L496 149 L488 153" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="456" y="143" fill="var(--accent)" font-size="9.5" font-weight="600" text-anchor="middle">③ Run c1</text><path d="M496 176 H420" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M426 172 L418 176 L426 180" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><text x="456" y="191" fill="var(--muted)" font-size="9.5" text-anchor="middle">④ Log line</text><text x="320" y="220" fill="var(--muted)" font-size="10" text-anchor="middle">The model cannot open external logs directly; the harness runs the tool and feeds back evidence</text></svg></div>
<p class="alma-figure-caption">Figure 1.1 · Division of labor between model, harness and tool (steps 1–5 below)</p>

| Order | Action | Record |
| --- | --- | --- |
| 1 | The user gives a task and a boundary | Investigate B17 with read-only access to code |
| 2 | The model proposes reading a log | `read_log("B17")` |
| 3 | The harness checks scope and invokes the tool | Call ID `c1` |
| 4 | The tool returns the log | `B17 / test / expected 200, got 500` |
| 5 | The harness returns the result to the model, which drafts the report | The test expected 200 and received 500 |

Two IDs appear here. `B17` identifies the build and `c1` identifies this lookup. A second lookup of B17 could use `c2`. Even if the results arrive in reverse order, you can match each one to its request.

In row 4, `test` names the build stage. The test expected `200` (success) and received `500` (internal server error). Which report could you deliver?

- A. B17 failed during testing. The test expected 200 and received 500. We need the corresponding server log to identify the root cause.
- B. A database connection timeout caused B17 to fail. Restart the database immediately.

<details><summary>Which claim goes beyond the evidence?</summary><p>A lists facts you can check and a next step. B promotes a possibility to a definite cause. The log contains no database evidence, and the user requested an investigation and report.</p></details>

Cover row 4 and write the conclusion again. If you change “the test received 500” to “we need the B17 log,” you have identified exactly what information the tool supplied.

## A ten-chapter learning path

Build one B17 report across the course. Chapters 1–6 unpack the agent runtime core, while Chapters 7–10 complete the production stack: client reconciliation, SQLite transactions, dual-backend routing and multi-client architecture. Follow the chapter links and check your work against the last column with your notes closed.

| Chapter | Key exercises in order | What you can produce |
| --- | --- | --- |
| 01 · This introduction | Identify the actors → trace the log source → read a plain text test | Mark the step that supplied new evidence |
| [02 · Model and tool loop](agent-loop.html) | Predict the second request → find the tool result → explain the stop rule | A message history pairing each call with its result |
| [03 · Tools, skills and permissions](tool-selection.html) | Predict visible tools → distinguish instructions from permission → trace a tool error | A list of allowed reads and permitted write locations |
| [04 · Context and memory](context-memory.html) | Study lost work → repair a summary → simulate a memory query timeout | A B17 checkpoint a colleague can resume |
| [05 · Steering and stopping](steering.html) | Handle new input → pair a skipped call → detect stalled polling | A timeline showing which actions already took place |
| [06 · Delegation and verification](subagents-eval.html) | Delegate log inspection → budget the last step → verify evidence | A report that stands up to stale or missing logs |
| [07 · Thread state ledger](thread-ledger.html) | Trace vanished replies → verify recency fences → stabilize bubbles with SendKey | A reconciliation rulebook that protects streamed state |
| [08 · Storage and atomic transactions](storage-schema.html) | Map activePath and savedTails → test atomic replacement rollback → write safe migrations | A crash-safe SQLite persistence model for retries |
| [09 · Dual-backend routing](dual-backend-routing.html) | Verify lazy Node startup → trace cross-runtime stop routing → use route rollbacks | A routing map across port 23001 and nodebridge |
| [10 · Ecosystem and E2E relay](ecosystem-overview.html) | Review skill-first and multi-client layout → verify E2E keys and replay protection | A full architectural map from desktop to mobile relay |

**Start with the first two chapters.** Draw the sequence from a user request to a proposed read, tool execution, returned result and final response. Once you can point to the message whose removal would undermine the conclusion, continue to tool selection, memory and collaboration, then finish the engineering stack in Chapters 7–10.

**You can complete a first pass on paper.** Start with [the two inputs in chapter two](agent-loop.html#topic-1). Each chapter opens with a B17 scenario and a link to the closing exercise. Then return to the source with a question in mind. Once you know the model needs the log, for instance, look for the line that adds it.

## Read your first Go test

Set the lookup aside for a moment and see how a program receives a complete sentence. A small program plays the model and sends two pieces of text in a fixed order. Imagine receiving `Hel` followed by `lo there`. What should the combined message say?

Run this command from the root of your Alma checkout. These notes use Go 1.26.2. Go may download dependencies the first time. The test simulates the model locally and needs no API key.

```bash
go -C server-go test ./internal/turns -run '^TestRunTextTurn$' -count=1 -v
```

Open `server-go/internal/turns/runner_test.go` and search for `func TestRunTextTurn`. If you are new to Go, start by finding three pieces of text.

1. Find `Hel` and `lo there`. The mock returns text in chunks. A client can display them as they arrive, a technique called streaming.
2. Find `Hello there`. The test checks that the final stored message contains the assembled text. A call to `t.Fatalf` reports a failed check and stops the test.
3. Find `l.bodies[0]`. It stores the first model request body. Indexing starts at zero, so `[1]` refers to the second request.

<details><summary>Do two chunks of text imply two model requests?</summary><p>This example has one request with multiple response chunks. In the next chapter the echo example makes another request after a tool runs. Count request records to measure model calls, and inspect chunks to understand streaming.</p></details>

## Source walkthrough. Two chunks become one message

The excerpts come from Alma commit `e5e84ba58`. Paths start at the repository root and line numbers refer to that revision. Jump to the lines in your editor or run the command below at the repository root to check the first excerpt. Use the earlier `go test` command to run the complete test.

```bash
git show e5e84ba58:server-go/internal/turns/runner_test.go | sed -n '318,329p'
```

### Find the mock model in the input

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

Read the function in three parts. `l :=` creates a mock model. Its `script` holds the responses to send. Here `sse(...)` prepares one streaming response containing several chunks. The first two carry text, `"stop"` supplies a finish reason and `usageChunk` provides usage data.

Next, look at `startTurn`. The fake bridge `b` handles operations such as writes, and `th` stands in for thread notifications. Go functions can return several values. `_, fin :=` keeps the second value, the final turn record. The `||` operator means “or”. An error or a missing outcome fails the test.

### One request can produce many writes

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

Each incoming HTTP request triggers `handler`. It reads the request body with `io.ReadAll` and saves it in `l.bodies` using `append`. Before the first append, `n` is zero, so the handler picks `script[0]`. The `min` caps the index at the last scripted response.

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

This `for` loop iterates through response chunks. Each `Flush()` pushes buffered data toward the client. Counting `l.bodies` tells you how many requests the model received. Counting `parts` includes text, finish markers and usage data.

<div class="alma-figure-scroll"><svg viewBox="0 0 640 186" role="img" aria-label="One HTTP request versus multiple SSE chunks: one request recorded in l.bodies[0] yields four flushed chunks on a single stream, and the receiver assembles Hel and lo there into Hello there"><text x="320" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">One request ≠ one chunk: assembling streamed deltas into one message</text><rect x="14" y="48" width="128" height="86" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="78" y="72" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">1 HTTP Request</text><text x="78" y="92" fill="var(--accent)" font-size="10" font-weight="600" text-anchor="middle">l.bodies[0]</text><text x="78" y="112" fill="var(--muted)" font-size="9" text-anchor="middle">len(l.bodies) == 1</text><path d="M142 91 H178" stroke="var(--accent)" stroke-width="1.6"/><path d="M172 87 L180 91 L172 95" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="182" y="38" width="244" height="106" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/><text x="304" y="57" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">Single SSE stream (4 Flush calls)</text><rect x="192" y="68" width="52" height="36" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="218" y="84" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">"Hel"</text><text x="218" y="98" fill="var(--muted)" font-size="8" text-anchor="middle">delta 1</text><rect x="250" y="68" width="60" height="36" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="280" y="84" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">"lo there"</text><text x="280" y="98" fill="var(--muted)" font-size="8" text-anchor="middle">delta 2</text><rect x="316" y="68" width="48" height="36" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="340" y="84" fill="var(--ink)" font-size="9" text-anchor="middle">"stop"</text><text x="340" y="98" fill="var(--muted)" font-size="8" text-anchor="middle">finish</text><rect x="370" y="68" width="46" height="36" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="393" y="84" fill="var(--ink)" font-size="9" text-anchor="middle">usage</text><text x="393" y="98" fill="var(--muted)" font-size="8" text-anchor="middle">tokens</text><text x="304" y="130" fill="var(--muted)" font-size="9" text-anchor="middle">chunk.ID routes deltas to the same slot</text><path d="M426 91 H462" stroke="var(--accent)" stroke-width="1.6"/><path d="M456 87 L464 91 L456 95" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="466" y="48" width="160" height="86" rx="8" fill="var(--accent)"/><text x="546" y="71" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">Assembled Message</text><text x="546" y="93" fill="var(--on-accent)" font-size="11" font-weight="600" text-anchor="middle">"Hello there"</text><text x="546" y="114" fill="var(--on-accent)" font-size="9" text-anchor="middle">state: streaming → done</text><text x="320" y="170" fill="var(--muted)" font-size="10" text-anchor="middle">Count l.bodies for model requests; inspect Flush chunks for incremental streaming</text></svg></div>
<p class="alma-figure-caption">Figure 1.2 · How one request in TestRunTextTurn streams multiple chunks into one saved message</p>

### Where does the receiver put the text?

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

Now follow the UI message consumer. After protocol conversion, a text part has an ID. The `active` map associates that ID with a position in the message. `idx, ok` returns the position and whether it was found. A missing start event can cause `missingPartError`.

`p := &s.Message.Parts[idx]` points at the original entry. On a delta, `growText` updates it with the old and incoming text. On the end event, the code sets `done` and removes the ID. This teaching trace applies the test strings to a single part.

| Incoming event | Old text | Updated text | State |
| --- | --- | --- | --- |
| First text delta | Empty | `Hel` | streaming |
| Second text delta | `Hel` | `Hello there` | streaming |
| End of part | `Hello there` | `Hello there` | done |

### Find the assertion that catches lost text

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

Each matching record replaces `last`. The test checks that the latest one contains the complete sentence. If the receiver kept only the newest delta, the result would be `lo there`. This assertion catches that loss even when the request and stream finish normally.

<details><summary>Replace the second delta with p and keep the assertion. Which line fails?</summary><p>The chunks form Help. The negative check for Hello there on line 348 becomes true, so line 349 reports the final row. Try another pair of chunks on paper.</p></details>

## A repeatable way to read the code

Read the test inputs, cover the assertions and predict the result. Then find the fields the test checks and run it. When your prediction differs, trace the code responsible for just that difference. For example, to explain a second model request, work back from `l.bodies[1]` in `TestRunToolTurn`.

Keep a short record of your reasoning.

| Question | Example from this chapter |
| --- | --- |
| What did I predict? | Two chunks might mean two model requests |
| What could settle it? | The two chunks inside the mock response and the recorded requests |
| What if one condition changed? | If a log lookup has to happen in between, what should the next model request contain? |

Take that question to [the tool loop in Chapter 2](agent-loop.html). For background, see [tool calling](../cme295/l6-tools.html) and [feedback loops](../cme295/l6-harness.html) in CME295.

<details id="source-notice"><summary>Alma source and MIT license · e5e84ba58</summary>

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
