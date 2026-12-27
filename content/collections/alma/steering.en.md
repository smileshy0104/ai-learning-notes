---
slug: steering
lang: en
title: What happens when the user changes direction?
description: Track pending, completed and repeated calls to decide when to skip a tool, incorporate new input or stop the loop.
collection: alma
order: 40
kind: lesson
status: published
tags: [Alma, Steering, Reliability, Loop Detection, Tool Call ID]
---

## “Hold the edits. Show me a plan first.”

The user originally asked you to save the B17 report. Read these two events in order.

1. The model proposes writing the report to `reports/B17.md` with call ID `c2`.
2. The user says, “Hold the edits. Show me a plan first.”

Can you already promise that the file is untouched?

<details><summary>What other record do you need?</summary><p>Check whether the program started c2. The file might still be untouched when the model proposes the write. By the time you read the user’s message, the tool may already have finished. Even if the result is still missing, check the tool status and the file itself.</p></details>

| When the message arrives | Possible response | Evidence to check |
| --- | --- | --- |
| Before launch | Skip execution and record why | Whether the executor ran |
| During execution | Request cancellation and check progress | Process state and side effects |
| After completion | Keep the actual result and handle the new instruction | File contents and the tool receipt |

Steering brings new instructions into an ongoing task. The mock tests below cover receiving new input and skipping pending calls. A write that already happened needs separate inspection. Skipping later calls cannot undo it.

Use the table for [the two timelines exercise](#topic-7). In the code below, start with one value, `skip`. When it is true, the program skips that call.

## Experiment 1. Trace the new instruction

Run these commands in Alma’s `server-go` directory. See [the tool loop setup](agent-loop.html#topic-2).

```bash
go test ./internal/turns -run '^TestRunSteering$' -count=1 -v
go test ./ai -run '^TestStreamTextDeferToolCalls$' -count=1 -v
```

The first test in `internal/turns/runner_test.go` scripts a response of `first` and queues the user message `also this`. It checks that the second request contains both strings and that the new reply has a separate message ID. This accounts for what the model reads and which reply the user sees.

The second test in `ai/steer_defer_test.go` proposes `Bash` and `AttemptCompletion` in one step. Its skip rule defers the ordinary call and exempts the completion signal. Find the corresponding standard chat policy in `deferToolCallsForSteer` in `internal/turns/steerfold.go`.

<details><summary>If Bash never ran, why supply a tool-result?</summary><p>The assistant already proposed a call. A skipped result with the original ID lets the model pair the request with its disposition. The test checks both that the Bash execution flag stays false and that call_1 receives a skip explanation.</p></details>

### Turn “hold off” into a decision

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

This function returns another function. The outer function decides whether to install the rule. `isACP` identifies the external agent protocol path. The inner function reads `t.steeringPending()` when each tool is about to start. A message arriving while the model streams arguments can still affect that choice.

Read the pair `(bool, any)` as “skip this call?” and “what should the model receive instead?” In a live standard turn with a queued instruction, `!t.steeringPending()` is false. An ordinary write reaches the final return, yielding `true` and a skip explanation. `AttemptCompletion` has its own exception. An aborted turn has separate cancellation handling. A `false` here only means this callback did not ask to skip.

### Check the Boolean at the call site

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

`if skip, output := ...; skip` captures both values and branches on the first. When skipping, the runtime emits a `tool-result` with the original `ToolCallID` and the substitute explanation. Only the other branch adds the call to `runCalls` for the execution loop in Chapter 2.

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

Each assertion catches a different defect. A fake skip that still launches Bash fails the first. Blocking the completion signal fails the second. Skipping the tool but losing the explanation fails the third.

## Experiment 2. Polling or stuck?

Suppose a model repeatedly checks a build. Each request has a new ID and a slightly different duration. IDs alone hide repeated work. Command names alone can make normal polling look like a loop.

```bash
go test ./internal/turns -run '^TestRepeatGuard' -count=1 -v
```

Read `check` and `repeatCallKey` in `internal/turns/repeatcall.go`. The first deduplicates reports by call ID and counts only calls with results or errors. The second compares tool name, input, state and result, ignoring top-level output fields ending in `Ms` or `At`. This version stops at 20 consecutive repetitions.

In this teaching example each row is one observed event. The tool and its input stay the same.

| Call ID | Output | Duration | Consecutive count |
| --- | --- | --- | --- |
| a | building | 10 ms | 1 |
| a (reported twice) | building | 10 ms | 1 |
| b | building | 12 ms | 2 |
| c | testing | 12 ms | 1 |

<details><summary>What if a slow build really returns building 20 times in a row?</summary><p>The guard only sees inputs and results. It stops the turn at the threshold even if the remote job is still running. A polling tool can expose actual stages and progress, use a reasonable interval and set a waiting budget.</p></details>

### Why two checks for repetition?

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

Trace the four events above. Think of `seen` as the IDs already processed and `last` as the previous operation’s signature. Row two repeats ID `a`, so `continue` skips even the counter update. Row three introduces `b`, which triggers a fresh `key` computation.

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

`repeatCallKey` combines tool name, input, state and normalized result. It drops `durationMs` and keeps `stdout`. A duration change from 10 to 12 preserves the streak. An output change from `building` to `testing` resets it to 1.

<details><summary>What could a user see if we dropped the seen check?</summary><p>Several stream snapshots can contain the same completed call. Counting it on every snapshot might stop a turn prematurely. TestRepeatGuard submits the same snapshot again to catch this regression.</p></details>

## Build exercise. The user changes the delivery request

The user says, “Just tell me in chat. Skip the report file.” Draw two timelines. In one, the write to `reports/B17.md` is pending. In the other, the tool already reported a successful write. For each timeline, write the next action and a reply.

<details><summary>How should the replies differ?</summary><p>Before launch, skip the write, pair the skipped result with the call and report findings in chat. After a write, check the file, disclose its status and path, and give the findings in chat. Stop further writes in both cases. The earlier receipt remains part of the record.</p></details>

Source excerpts from Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
