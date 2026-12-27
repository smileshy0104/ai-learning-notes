---
slug: learning-path
lang: en
title: Your first agent — who read the build log?
description: Learn to trace model proposals, tool execution and supporting evidence through a build report. Use the six-chapter route to pick your first source exercise.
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

## A six-chapter learning path

Build one B17 report across the course. Each chapter has three exercises. Follow the chapter links and check your work against the last column with your notes closed.

| Chapter | Three exercises in order | What you can produce |
| --- | --- | --- |
| 01 · This introduction | Identify the actors → trace the log source → read a plain text test | Mark the step that supplied new evidence |
| [02 · Model and tool loop](agent-loop.html) | Predict the second request → find the tool result → explain the stop rule | A message history pairing each call with its result |
| [03 · Tools, skills and permissions](tool-selection.html) | Predict visible tools → distinguish instructions from permission → trace a tool error | A list of allowed reads and permitted write locations |
| [04 · Context and memory](context-memory.html) | Study lost work → repair a summary → simulate a memory query timeout | A B17 checkpoint a colleague can resume |
| [05 · Steering and stopping](steering.html) | Handle new input → pair a skipped call → detect stalled polling | A timeline showing which actions already took place |
| [06 · Delegation and verification](subagents-eval.html) | Delegate log inspection → budget the last step → verify evidence | A report that stands up to stale or missing logs |

**Start with the first two chapters.** Draw the sequence from a user request to a proposed read, tool execution, returned result and final response. Once you can point to the message whose removal would undermine the conclusion, continue to tool selection, memory and collaboration.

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
