---
slug: subagents-eval
lang: en
title: How do you verify a subagent’s completion report?
description: Compare successful and failing tool calls, inspect the last step’s budget and trace how a verifier checks the deliverable.
collection: alma
order: 50
kind: lesson
status: published
tags: [Alma, Sub-Agent, Evaluation, Delegation, Benchmark]
---

## Delegate the log lookup

You own the report and ask a colleague to check B17. They come back and say “All done.” Can you write down the cause of the failure yet?

<details><summary>Turn “Please check” into a task you can verify</summary><p>“Read only the B17 build log. Bring back the build ID, the failing stage and the exact log line. Tell me what is missing if you cannot find it. I will write the report.”</p><p>With B17 / test / expected 200, got 500 you can check the ID and describe the failure. The cause still needs evidence from the server log. A result for B16 calls for another lookup.</p></details>

The colleague plays the role of a subagent. Try [verifying the B17 report](#topic-7). As you read the tests, ask two questions. Did the run end? Did it deliver what I requested?

Here a subagent runs a delegated task with its own input, tools and step budget. Reusing the short `echo` sequence from [the tool loop chapter](agent-loop.html) makes the extra information involved in delegation easier to spot.

Run these two mock tests from Alma’s `server-go` directory. Compare the corresponding functions in `internal/turns/subagent_test.go`.

```bash
go test ./internal/turns -run '^TestSubagent(Run|ToolErrorAndNoProgress)$' -count=1 -v
```

| Observation | `TestSubagentRun` | `TestSubagentToolErrorAndNoProgress` |
| --- | --- | --- |
| Step budget | 2 | 5 |
| First tool result | `echoed hi` | Tool error `boom` |
| Second request | Requires a final report | Includes `boom` and still permits tools |
| Final text | `all done` | `failed` |
| Terminal event | `end` | `end` |

Both tests should pass. The second checks delivery of an error to the model. Progress streaming is disabled, so there are no intermediate tool progress events. The caller still receives the terminal event.

## Why a two-step budget leaves one step for tools

Open `finalReportStep` in `internal/turns/subagent.go`. In the first fixture, the last available step is reserved for reporting. The second request sets `tool_choice: "none"` and asks for work performed, findings and unfinished items. The first step can still propose multiple tools.

<div class="alma-figure-scroll"><svg viewBox="0 0 640 232" role="img" aria-label="Subagent step budget and external verifier diagram: top row shows maxSteps=2 reserving step 1 for final report with tool_choice none; bottom row shows eval/runner.mjs separating waitForTurn finished from independent verify passed"><text x="320" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Subagent budget reservation and independent verification</text><text x="20" y="45" fill="var(--accent)" font-size="10.5" font-weight="700">① Subagent step budget (maxSteps = 2)</text><rect x="14" y="54" width="126" height="48" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="77" y="74" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">Parent delegates</text><text x="77" y="90" fill="var(--muted)" font-size="8.5" text-anchor="middle">Fresh context · budget 2</text><path d="M140 78 H166" stroke="var(--accent)" stroke-width="1.5"/><path d="M161 74 L168 78 L161 82" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="170" y="54" width="176" height="48" rx="7" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/><text x="258" y="74" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">stepNumber = 0 (work)</text><text x="258" y="90" fill="var(--ink)" font-size="8.5" text-anchor="middle">Calls tools · gathers log evidence</text><path d="M346 78 H372" stroke="var(--accent)" stroke-width="1.5"/><path d="M367 74 L374 78 L367 82" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="376" y="54" width="250" height="48" rx="7" fill="var(--accent)"/><text x="501" y="74" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">stepNumber = 1 = maxSteps - 1 (report)</text><text x="501" y="90" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">tool_choice: "none" + wrap-up nudge</text><line x1="14" y1="120" x2="626" y2="120" stroke="var(--line)" stroke-dasharray="4 3"/><text x="20" y="142" fill="var(--accent)" font-size="10.5" font-weight="700">② Evaluator check (eval/runner.mjs)</text><rect x="14" y="152" width="136" height="48" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="82" y="172" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">Isolated container</text><text x="82" y="188" fill="var(--muted)" font-size="8.5" text-anchor="middle">sendInstruction</text><path d="M150 176 H178" stroke="var(--accent)" stroke-width="1.5"/><path d="M173 172 L180 176 L173 180" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="182" y="152" width="194" height="48" rx="7" fill="var(--selected)" stroke="var(--accent)"/><text x="279" y="172" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">waitForTurn → rec.finished</text><text x="279" y="188" fill="var(--ink)" font-size="8.5" text-anchor="middle">On timeout: stopGeneration, still verify</text><path d="M376 176 H404" stroke="var(--accent)" stroke-width="1.6"/><path d="M399 172 L406 176 L399 180" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="408" y="152" width="218" height="48" rx="7" fill="var(--card)" stroke="var(--accent)" stroke-width="1.6"/><text x="517" y="172" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">verify → rec.passed</text><text x="517" y="188" fill="var(--ink)" font-size="8.5" text-anchor="middle">Independent check: reward.txt === "1"</text><text x="320" y="220" fill="var(--muted)" font-size="9.5" text-anchor="middle">A subagent saying “done” reports completion (finished); the independent verifier decides passed</text></svg></div>
<p class="alma-figure-caption">Figure 6.1 · Top: finalReportStep reserves the last step for reporting; bottom: eval/runner.mjs separates finished from passed</p>

<details><summary>Why did the second fixture end in two steps with budget left?</summary><p>The scripted model responded to the error with failed and requested no further tools. The budget sets a ceiling. The response and stopping policy determine whether to continue.</p></details>

### Why a budget of 2 is checked at index 1

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>subagent.go:985–990</code></figcaption>

```go
func finalReportStep(stepNumber, maxSteps int, msgs []ai.ModelMessage) ([]ai.ModelMessage, bool) {
	if maxSteps < 2 || stepNumber != maxSteps-1 {
		return nil, false
	}
	return append(append([]ai.ModelMessage{}, msgs...), ai.UserMessage(finalReportNudge)), true
}
```

</figure>

Read `stepNumber` as a zero-based position and `maxSteps` as the total budget. The function returns early when the budget is too small to reserve a separate reporting step. It also returns early on steps other than the last one.

| Budget | Index | Boolean | What this rule does |
| --- | --- | --- | --- |
| 1 | 0 | false | Reserves no reporting step |
| 2 | 0 | false | Allows work to proceed |
| 2 | 1 | true | Adds the reporting instruction |
| 5 | 1 | false | Has yet to reach index 4 |

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>subagent.go:656–659</code></figcaption>

```go
if msgs, ok := finalReportStep(globalStep, maxSteps, stepMessages); ok {
	lastPreparedMsgs = append([]ai.ModelMessage(nil), msgs...)
	return &ai.PrepareStepResult{ToolChoice: &ai.ToolChoice{Type: "none"}, Messages: msgs}, nil
}
```

</figure>

The returned `msgs` includes a new closing instruction. The caller also sets `ToolChoice.Type` to `"none"`. One change affects what the model reads. The other affects which tools it may select on that request. Watch the test check both.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>subagent_test.go:151–157</code></figcaption>

```go
// The last allowed step is the final report: no tool calls, the nudge.
if len(l.bodies) != 2 || !strings.Contains(l.bodies[1], `"tool_choice":"none"`) || !strings.Contains(l.bodies[1], "You have reached the step limit") {
	t.Fatalf("second request %s", l.bodies[1])
}
if strings.Contains(l.bodies[0], "step limit") || !strings.Contains(l.bodies[0], "be a subagent") {
	t.Fatalf("first request %s", l.bodies[0])
}
```

</figure>

Break the long condition into three questions. Were there two requests? Did the second disable tool calls? Did it carry the step-limit message? Finally, check whether the first request received that message too early. A model that happens to answer `all done` cannot conceal a broken budget rule from these assertions.

### Why a tool error can still pass the test

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>subagent_test.go:179–185</code></figcaption>

```go
last := events[len(events)-1]
if last.Type != "end" || last.Text != "failed" || len(last.Error) > 0 {
	t.Fatalf("end %+v", last)
}
if !strings.Contains(l.bodies[1], "boom") || strings.Contains(l.bodies[1], `"tool_choice":"none"`) {
	t.Fatalf("second request %s", l.bodies[1])
}
```

</figure>

This fixture contains three independent facts. The presence of `boom` proves the tool error reached the model. `last.Text` carries the model’s report on the task. `last.Error` describes whether the subagent run itself ended abnormally. A run can successfully deliver a failure report.

## How the verifier judges a task

Read `../eval/README.md` and `../eval/runner.mjs` from `server-go`. This is a source-reading exercise. The Go tests above use mock data. Real container benchmarks require Docker, task images, a model service and verification scripts.

```bash
rg -n 'waitForTurn|stopGeneration|verifyInContainer|verifyWithPatch|rec.passed' ../eval/runner.mjs
```

For each task the runner prepares an isolated environment, sends the instruction, waits for the turn and invokes the task’s verifier. `finished` records whether the turn ended within the deadline. The verifier determines `passed`. The in-container path reads `reward.txt`. Patch tasks can apply the submitted patch in a separate verification environment and run tests there.

<details><summary>Teaching example. The agent wrote the file but timed out during its report. Can finished and passed differ?</summary><p>Yes. After a timeout the runner attempts to stop generation and proceeds to verification. If the file meets the checks, finished=false and passed=true can coexist. A timely response can also fail verification.</p></details>

### Trace two easily confused fields

<figure class="source-excerpt">
<figcaption>Alma · JavaScript <code>eval/<wbr>runner.mjs:330–340</code></figcaption>

```mjs
await sendInstruction(ids.threadId, instruction);
rec.finished = await waitForTurn(ids.threadId, task.agentTimeoutSec);
rec.agentSeconds = Math.round((Date.now() - agentStart) / 1000);
log(`agent ${rec.finished ? 'finished' : 'TIMED OUT'} after ${rec.agentSeconds}s [${task.id}]`);
if (!rec.finished) {
    await stopGeneration(ids.threadId);
    await sleep(3000);
}
const v = await verify(task, container);
rec.passed = v.passed;
rec.reward = v.reward;
```

</figure>

Each `await` waits for an asynchronous operation to complete. Circle `waitForTurn` and `verify`. They supply the values of `finished` and `passed` respectively. Notice the indentation of `verify`. If the preceding operations return normally, verification also runs after a timeout.

<figure class="source-excerpt">
<figcaption>Alma · JavaScript <code>eval/<wbr>runner.mjs:252–253</code></figcaption>

```mjs
const reward = (await sh('docker', ['exec', container, 'sh', '-c', 'cat /logs/verifier/reward.txt 2>/dev/null'])).stdout.trim();
return { passed: reward === '1', reward: reward || null, verifierLog: (res.stdout + res.stderr).slice(-4000) };
```

</figure>

This is the in-container verifier. `trim()` removes surrounding whitespace. The expression `=== '1'` checks an exact string. A file containing `1` followed by a newline passes. The string `1.0` fails this comparison. Patch verification has its own handling, so first identify the path taken by your task.

<details><summary>Who loses verification if verify moves inside if (!rec.finished)?</summary><p>Every task that ends on time skips verification. Judging only by completion could then reward a report citing the wrong build ID.</p></details>

## Final exercise. Verify a build report

Return to [build B17 from the introduction](learning-path.html). Replay the task from the moment the user specified `reports/B17.md`. Delegate log inspection to a subagent and keep verification and delivery for yourself. Specify what it can read and the evidence it must return. Decide what to inspect in each case.

1. Search finds no logs.
2. The user changes the request to a chat-only response during execution.
3. The subagent claims the report is ready but cites an earlier build.

<details><summary>Compare your plan with a checkable solution</summary><p>Limit reads to the relevant source and current build logs. Restrict writes to the agreed report path. Require a build ID, failing step and matching log excerpt. Mark causes as uncertain when logs are missing. After a change of instructions, check whether a write occurred and deliver according to the new request. Compare the report’s build ID with the logs to catch stale evidence.</p></details>

<details><summary>Final check. A subagent reports “Database timeout in B16. B17 fixed.” How would you revise it?</summary><p>“B17 failed during testing. The test expected 200 and received 500. The database timeout record belongs to B16. We need the matching server log for B17 to confirm the cause. We also lack evidence of a fix and a passing rerun.”</p></details>

Close your notes and draw the B17 sequence from user goal to tool request, result and conclusion. Mark when the user changed the instructions and which record would justify saying a file was written.

Source excerpts from Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
