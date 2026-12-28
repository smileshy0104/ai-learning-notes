---
slug: context-memory
lang: en
title: How does an agent resume after compaction?
description: Reconstruct a lost-task incident, then test how Alma preserves open work and handles a slow memory query rewrite.
collection: alma
order: 30
kind: lesson
status: published
tags: [Alma, Context Engineering, Compaction, Memory, RAG]
---

## Losing the next action

Remember the sheet of paper from chapter two? It is almost full. To make room, you condense the earlier messages into a short note. This is **context compaction**. Imagine a colleague taking over with just one of these notes.

- A. “We discussed the B17 test failure and report format.”
- B. “The B17 test expected 200 and got 500. We read the log. The report is pending. Next, check the corresponding server log.”

<details><summary>Which colleague can act on the word “Continue”?</summary><p>The colleague with B can check the server log. The one with A might repeat the original lookup just to learn what it showed. A separate notebook saying “The user likes tables” could guide formatting but tells us nothing about B17 progress. Think of that notebook as long-term memory across conversations.</p></details>

Try [writing your own handoff note](#topic-7). Alma documented a real incident in `../postmortem/357-compaction-drops-active-task.md`. After compaction the model still had project background, yet it started over or answered only the last question.

The earlier summary put pending work and next actions near the end, where truncation could remove them. The model could also interpret a summary as background reading. Separate two questions when debugging.

| User request | Information needed | Inspect first |
| --- | --- | --- |
| “Continue where we left off.” | Progress, next action and task identifiers in this thread | The checkpoint and saved tasks |
| “Use my usual format.” | A preference from another chat | Long-term retrieval and relevance |

Compaction should preserve known task state. Retrieval selects potentially useful information from storage. An older preference still needs to be checked against the current request.

## Experiment 1. Repair a partial summary

Run this test from Alma’s `server-go` directory using the [tool loop setup](agent-loop.html#topic-2).

```bash
go test ./internal/compaction -run '^TestActiveWorkVectors$' -count=1 -v
```

Search `internal/compaction/testdata/active_work_vectors.json` for `todos and persisted`. This fixed test fixture says `None` under unfinished work, while other records provide the following evidence.

| Source | Content |
| --- | --- |
| Current summary | Original request `do X` |
| Persisted work block | Promise to `reply on Discord` |
| Task list | `Node side` completed, `Port Go` in progress, `Release` pending |

<details><summary>Predict Done, First next action and Not done before reading the output.</summary><p>Done includes Node side. First next action says to continue Port Go. Not done retains Release. The outstanding reply also survives. Compare each field with the fixture’s out value.</p></details>

Find `EnsureActiveWork` in `internal/compaction/activework.go`. For each field it checks the current summary, persisted block and previous summary in order. Tasks and the original transcript help fill gaps. When the next action is missing, it prefers an in-progress task. A separate function, `ResumeHint`, prepares a reminder for a subsequent model request.

<div class="alma-figure-scroll"><svg viewBox="0 0 640 238" role="img" aria-label="Compaction field fallback and memory rewrite timeout diagram: top row shows EnsureActiveWork merging own, persisted, previous and open todos per field; bottom row shows memory retrieval falling back to the raw query when the 50 ms rewrite sub-context times out"><text x="320" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Two continuity safeguards: field-level repair and rewrite timeout fallback</text><text x="20" y="46" fill="var(--accent)" font-size="10.5" font-weight="700">① Compaction repair (EnsureActiveWork)</text><rect x="14" y="54" width="120" height="52" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="74" y="75" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">1. own summary</text><text x="74" y="93" fill="var(--muted)" font-size="8.5" text-anchor="middle">Request: do X</text><path d="M134 80 H158" stroke="var(--accent)" stroke-width="1.5"/><path d="M153 76 L160 80 L153 84" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="162" y="54" width="136" height="52" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="230" y="75" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">2. persisted block</text><text x="230" y="93" fill="var(--muted)" font-size="8.5" text-anchor="middle">Promise: reply Discord</text><path d="M298 80 H322" stroke="var(--accent)" stroke-width="1.5"/><path d="M317 76 L324 80 L317 84" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="326" y="54" width="128" height="52" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="390" y="75" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">3. previous / todos</text><text x="390" y="93" fill="var(--muted)" font-size="8.5" text-anchor="middle">In progress: Port Go</text><path d="M454 80 H478" stroke="var(--accent)" stroke-width="1.6"/><path d="M473 76 L480 80 L473 84" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="482" y="50" width="144" height="60" rx="7" fill="var(--accent)"/><text x="554" y="72" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">Resumable block</text><text x="554" y="90" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">Next: continue Port Go</text><text x="554" y="103" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">Not done: Release</text><line x1="14" y1="126" x2="626" y2="126" stroke="var(--line)" stroke-dasharray="4 3"/><text x="20" y="148" fill="var(--accent)" font-size="10.5" font-weight="700">② Long-term retrieval (TestRetrieveRewriteBudget)</text><rect x="14" y="158" width="132" height="46" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="80" y="177" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">Raw user query</text><text x="80" y="193" fill="var(--muted)" font-size="8.5" text-anchor="middle">Fixture: "aaaa"</text><path d="M146 181 H174" stroke="var(--accent)" stroke-width="1.5"/><path d="M169 177 L176 181 L169 185" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="178" y="158" width="166" height="46" rx="7" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/><text x="261" y="177" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">Rewrite under sub-ctx rctx</text><text x="261" y="193" fill="var(--muted)" font-size="8.5" text-anchor="middle">50 ms budget (isolated from turn)</text><path d="M344 170 H390" stroke="var(--accent)" stroke-width="1.5"/><path d="M385 166 L392 170 L385 174" fill="none" stroke="var(--accent)" stroke-width="1.5"/><text x="367" y="164" fill="var(--accent)" font-size="8.5" text-anchor="middle">in time</text><path d="M344 194 H390" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="4 3"/><path d="M385 190 L392 194 L385 198" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="367" y="208" fill="var(--muted)" font-size="8.5" text-anchor="middle">late</text><rect x="394" y="154" width="232" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="510" y="171" fill="var(--ink)" font-size="9" text-anchor="middle">On time → embed &amp; search with q</text><rect x="394" y="185" width="232" height="26" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="510" y="202" fill="var(--ink)" font-size="9" text-anchor="middle">rctx timed out, ctx alive → search raw query</text><text x="320" y="229" fill="var(--muted)" font-size="9.5" text-anchor="middle">Compaction protects active thread state; retrieval adds past preferences under a latency cap</text></svg></div>
<p class="alma-figure-caption">Figure 4.1 · Core flows for both experiments: per-field checkpoint repair (top) and rewrite timeout fallback (bottom)</p>

Notice that `In progress` still says `None recorded.` while `First next action` mentions `Port Go`. A UI that reads only the first field could mistake a missing record for an idle task.

### Why one summary can combine multiple sources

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

The outer loop variable `k` identifies a field such as the request or next action. The inner loop searches `own → persisted → previous` for that field. On a match it copies the value and presence flag. The `break` exits only the inner loop, so different fields can come from different records.

Suppose a new summary says “investigate B17” and omits the next action. The persisted block says “check the server log for B17” while the earlier summary says “look at B16”. In this teaching example the request comes from the new summary and the next action comes from the persisted block. This precedence makes it important to check older records against the current goal.

### Choose a next action when none was recorded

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

Trace the `todos and persisted` fixture. Earlier code excluded completed tasks from `open`, leaving `Port Go` in progress and `Release` pending. The variable `current` starts at `nil`. When the loop finds an `in_progress` item, `&open[i]` points at it. Only when the search fails does it fall back to the first open item.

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

`blockText()` runs after the next action has been filled. `Port Go` already appears in the block, so it is skipped here. `Release` is missing and goes into `missingOpen`. That explains why the tasks appear in different fields.

<details><summary>Move Release to the front while Port Go stays in progress. Does the next action change?</summary><p>Assuming the other sources supply no next action, Port Go still wins. The loop keeps looking for an in-progress task. The first item is the fallback when none is in progress.</p></details>

## Experiment 2. A slow query rewrite

A memory service can turn conversational language into search terms. This extra operation also adds latency. Open `TestRetrieveRewriteBudget` in `internal/memories/retrieve_test.go` and find the two ways the mock rewriter can exit.

```bash
go test ./internal/memories -run '^TestRetrieveRewriteBudget$' -count=1 -v
```

The test temporarily sets a 50 ms rewrite budget. The mock would take 10 seconds to return `too late`. When time runs out, retrieval falls back to the original query `aaaa`. The assertions check the memory ID, the query actually used and an overall duration of at most 2 seconds. The 50 ms budget applies only to the rewrite in this test.

Find `byWords` in `internal/memories/retrieve.go`. Without an embedding model, the system can use keyword search. This fallback changes the retrieval method. The rewrite timeout changes the query passed to retrieval.

<details><summary>An agent repeated completed work after compaction. Should you inspect the vector store first?</summary><p>Start with the operation receipt, completed items and the next request body. If those agree, check for stale memories. A memory of an earlier request establishes that the user wanted the operation at some point.</p></details>

### Which operation timed out?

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

Follow `query`. It starts as the user’s words. Only `default` replaces it with the rewrite `q`. The child context `rctx` sets a deadline for rewriting, while `ctx` belongs to the outer retrieval. `late` checks that the child context has ended and the parent is still live. Notice that it is computed before `cancel()` releases resources.

| Condition | Branch | Text sent for embedding |
| --- | --- | --- |
| Rewrite succeeds in time | `default` | New query `q` |
| Rewrite times out while the parent remains live | `case late` | Original `req.Message` |
| Another rewrite error with `late` false | `case err != nil` | Returns `errDefer` to the caller before embedding |

This Go `switch` picks the first matching branch. A timed-out rewrite can also report an error. Checking `late` first lets the original query proceed.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>memories/<wbr>retrieve_test.go:200–202</code></figcaption>

```go
if last := e.f.calls[len(e.f.calls)-1]; last != "aaaa" {
	t.Fatalf("searched with %q, want the original words", last)
}
```

</figure>

The expression `len(e.f.calls)-1` indexes the last call. Even if both queries retrieve the same memory by coincidence, this assertion detects a search with the wrong words.

## Build exercise. Hand over B17 in four lines

You have the test log and still need to write the report. Before compaction, record the goal and scope, confirmed facts, missing evidence and next action. An older memory says previous builds often failed due to database timeouts. Where would you put it?

<details><summary>Compare your checkpoint</summary><p>Goal and scope: investigate B17 with read-only access to project code.<br>Confirmed: the test expected 200 and received 500.<br>Missing: server logs and root cause evidence. The report has yet to be written.<br>Next action: check access to the matching log and write verified findings to reports/B17.md.</p><p>The old memory suggests a hypothesis to test. Reserve confirmed facts for evidence from this build.</p></details>

Compare [Lecture 6 on memory](../cme295/l6-memory.html) and [retrieval quality](../cme295/l6-retrieval.html).

Source excerpts from Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
