---
slug: subagents-eval
title: 子 Agent 说完成了，怎样验收？
description: 对比成功与工具报错两次子任务，读懂最后一步的预算，再用评测器的判定检查交付结果。
collection: alma
order: 50
kind: lesson
status: published
tags: [Alma, Sub-Agent, Evaluation, 任务委派, Benchmark]
---

## 把查日志的工作交出去

你负责给用户写报告，请同事帮忙查 B17。他回来只说“查完了”。你现在能写出失败原因吗？

<details><summary>试着把“帮我查一下”改成一份能验收的委托</summary><p>“请只读 B17 的构建日志，带回构建编号、失败阶段和对应的日志原文。找不到时告诉我缺什么。报告由我来写。”</p><p>如果同事带回 B17 / test / expected 200, got 500，你可以核对编号和失败现象。要写出根因，还得补查服务端日志。如果他带回的是 B16，就要重新查。</p></details>

这里的同事相当于子 Agent。先做[验收 B17 报告的练习](#topic-7)。回头读测试时，分别问“它结束了吗”和“它交回了我要的东西吗”。

把一部分工作交给另一次有独立输入、工具和步数限制的模型循环，就得到了这里的子 Agent。回想[工具循环一章](agent-loop.html)，`echo` 只需要很短的调用链。用它做对照，可以看清任务委派增加了哪些信息。

在 Alma 的 `server-go` 目录执行两项模拟测试。打开 `internal/turns/subagent_test.go`，把同名函数并排看。

```bash
go test ./internal/turns -run '^TestSubagent(Run|ToolErrorAndNoProgress)$' -count=1 -v
```

| 观察点 | `TestSubagentRun` | `TestSubagentToolErrorAndNoProgress` |
| --- | --- | --- |
| 步数预算 | 2 | 5 |
| 第一步的工具结果 | `echoed hi` | 工具报错 `boom` |
| 第二次请求 | 要求写最终报告 | 包含 `boom`，仍可选工具 |
| 最后文字 | `all done` | `failed` |
| 运行结束事件 | `end` | `end` |

两项测试都应该通过。第二项专门验证错误是否送回模型。它关闭了进度推送，所以没有中途的工具进度事件，最终仍收到结束事件。

## 为什么只给两步就只能用一步做工具工作

打开 `internal/turns/subagent.go` 的 `finalReportStep`。在第一个样例里，最后一个可用步骤专门用于汇报。第二次请求带上 `tool_choice: "none"` 和一条收尾提示，要求交代做了什么、发现了什么、还有什么没做。第一步仍可以提出多个工具调用。

<div class="alma-figure-scroll"><svg viewBox="0 0 640 232" role="img" aria-label="子 Agent 步数预算与外部评测验收示意图：上半部分对比 maxSteps=2 的最后一步预留汇报（禁止工具并追加收尾提示），下半部分展示评测器先用 waitForTurn 得到 finished，再独立运行 verify 读取 reward.txt 得到 passed"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">子 Agent 如何控预算，评测器又如何把“结束”与“通过”分开</text><text x="20" y="45" fill="var(--accent)" font-size="10.5" font-weight="700">① 子 Agent 步数预算（maxSteps = 2）</text><rect x="14" y="54" width="126" height="48" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="77" y="74" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">主 Agent 委派</text><text x="77" y="90" fill="var(--muted)" font-size="8.5" text-anchor="middle">独立上下文 + 预算 2</text><path d="M140 78 H166" stroke="var(--accent)" stroke-width="1.5"/><path d="M161 74 L168 78 L161 82" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="170" y="54" width="176" height="48" rx="7" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/><text x="258" y="74" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">stepNumber = 0（工作步）</text><text x="258" y="90" fill="var(--ink)" font-size="8.5" text-anchor="middle">正常调用工具 · 收集日志证据</text><path d="M346 78 H372" stroke="var(--accent)" stroke-width="1.5"/><path d="M367 74 L374 78 L367 82" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="376" y="54" width="250" height="48" rx="7" fill="var(--accent)"/><text x="501" y="74" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">stepNumber = 1 = maxSteps - 1（汇报步）</text><text x="501" y="90" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">tool_choice: "none" + 收尾汇报提示</text><line x1="14" y1="120" x2="626" y2="120" stroke="var(--line)" stroke-dasharray="4 3"/><text x="20" y="142" fill="var(--accent)" font-size="10.5" font-weight="700">② 评测器验收（eval/runner.mjs）</text><rect x="14" y="152" width="136" height="48" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="82" y="172" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">隔离容器执行任务</text><text x="82" y="188" fill="var(--muted)" font-size="8.5" text-anchor="middle">sendInstruction</text><path d="M150 176 H178" stroke="var(--accent)" stroke-width="1.5"/><path d="M173 172 L180 176 L173 180" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="182" y="152" width="194" height="48" rx="7" fill="var(--selected)" stroke="var(--accent)"/><text x="279" y="172" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">waitForTurn → rec.finished</text><text x="279" y="188" fill="var(--ink)" font-size="8.5" text-anchor="middle">超时先 stopGeneration，不跳过验收</text><path d="M376 176 H404" stroke="var(--accent)" stroke-width="1.6"/><path d="M399 172 L406 176 L399 180" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="408" y="152" width="218" height="48" rx="7" fill="var(--card)" stroke="var(--accent)" stroke-width="1.6"/><text x="517" y="172" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">verify → rec.passed</text><text x="517" y="188" fill="var(--ink)" font-size="8.5" text-anchor="middle">独立校验 reward.txt === "1"</text><text x="320" y="220" fill="var(--muted)" font-size="9.5" text-anchor="middle">子 Agent 汇报“完成了”只是陈述（finished）；是否达标以独立验证器（passed）为准</text></svg></div>
<p class="alma-figure-caption">图 6.1 · 上：finalReportStep 为最后一步锁定汇报；下：eval/runner.mjs 独立记录 finished 与 passed</p>

<details><summary>第二个样例明明还有预算，为什么两步就结束了？</summary><p>模拟模型看到错误后直接回答 failed，没有继续提议工具。预算给出上限，后续是否继续还取决于响应内容和停止规则。</p></details>

### 源码跟读：预算是 2，为什么看见的是 1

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

把 `stepNumber` 理解成从 0 开始的当前位置，把 `maxSteps` 理解成总共可走几步。先读提前返回的两种情况。预算少于两步时，该函数不专门预留汇报步骤。编号还没到最后一步时，也保持原来的工作方式。

| 总预算 | 当前编号 | 返回的布尔值 | 这一条规则做什么 |
| --- | --- | --- | --- |
| 1 | 0 | false | 不预留汇报步骤 |
| 2 | 0 | false | 可以继续安排工作 |
| 2 | 1 | true | 追加汇报提示 |
| 5 | 1 | false | 还未到编号 4 |

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>subagent.go:656–659</code></figcaption>

```go
if msgs, ok := finalReportStep(globalStep, maxSteps, stepMessages); ok {
	lastPreparedMsgs = append([]ai.ModelMessage(nil), msgs...)
	return &ai.PrepareStepResult{ToolChoice: &ai.ToolChoice{Type: "none"}, Messages: msgs}, nil
}
```

</figure>

返回的 `msgs` 里多了一条收尾指令。调用方同时设置 `ToolChoice.Type` 为 `"none"`。一个改变模型读到的任务描述，一个改变本次请求允许选择的工具。观察测试如何分别检查这两件事。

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

把很长的判断拆成三个问题。请求一共发了两次吗？第二次请求体里有禁止工具调用的选项吗？第二次带了步数耗尽的提示吗？最后再检查第一步是否过早出现了这个提示。哪怕模型碰巧回答了 `all done`，错误的预算设置仍会被发现。

### 工具报错，为什么测试还能通过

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

这个样例有三条独立信息。`boom` 表示工具失败，而且这个失败被送回了模型。`last.Text` 是模型对任务的报告。`last.Error` 检查子 Agent 的运行过程本身有没有异常结束。一次运行可以完整地交付一份失败报告。

## 评测器如何判定工作是否完成

留在 `server-go` 目录，从这里读 `../eval/README.md` 和 `../eval/runner.mjs`。下面是源码阅读练习，前面的 Go 测试使用模拟数据，真实容器评测还需要 Docker、任务镜像、模型服务和验证脚本。

```bash
rg -n 'waitForTurn|stopGeneration|verifyInContainer|verifyWithPatch|rec.passed' ../eval/runner.mjs
```

一次任务会创建隔离环境，发送指令，等待这一轮结束，再运行任务提供的验证器。`finished` 记录有没有在期限内结束。`passed` 来自验证器。对容器内执行测试的那条路径，程序读取 `reward.txt` 判断成功。补丁任务还可以在另一个验证环境中应用补丁并运行测试。

<details><summary>教学案例：Agent 已经写好文件，却在汇报时超时。finished 和 passed 能不同吗？</summary><p>可以。评测器超时后会尝试停止生成，然后继续验证。如果文件满足验收脚本，记录可以是 finished=false、passed=true。反过来，按时答复也可能未通过验证。</p></details>

### 追踪两个容易混淆的字段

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

`await` 表示等这一步异步操作完成再往下读。先圈出 `waitForTurn` 和 `verify`，它们分别给 `finished` 和 `passed` 提供值。注意 `verify` 所在行的缩进。只要前面的流程顺利走完，即使发生了超时，程序也会执行验证。

<figure class="source-excerpt">
<figcaption>Alma · JavaScript <code>eval/<wbr>runner.mjs:252–253</code></figcaption>

```mjs
const reward = (await sh('docker', ['exec', container, 'sh', '-c', 'cat /logs/verifier/reward.txt 2>/dev/null'])).stdout.trim();
return { passed: reward === '1', reward: reward || null, verifierLog: (res.stdout + res.stderr).slice(-4000) };
```

</figure>

这是容器内验证分支。读取文件后，`trim()` 去掉两端空白，`=== '1'` 比较精确字符串。假设验证文件里是 `1` 加换行，就会通过。若内容是 `1.0`，这条分支的比较会失败。补丁验证有单独的处理代码，阅读时要先确认任务走了哪个分支。

<details><summary>把 verify 移入 if (!rec.finished) 内，会漏掉谁？</summary><p>所有按时结束的任务都会跳过验证。此时若只检查有没有结束，就可能把一份引用错误构建编号的报告当成成功交付。</p></details>

## 综合练习：验证一份构建报告

回到[入门章的 B17](learning-path.html)。从用户刚指定 `reports/B17.md` 时重新推演。现在你要委派子 Agent 查日志，自己负责验收和交付。先写明它能读取什么、需要带回什么证据，再判断以下三种情况。

1. 搜索工具没有找到日志。
2. 用户中途把输出要求改成“只在聊天里回复”。
3. 子 Agent 说已经写好报告，但报告里引用的是上一次构建。

<details><summary>展开一个可核查的参考答案</summary><p>限定读取本次构建日志和相应源码，写入范围限于约定的报告路径。报告应引用构建 ID、失败步骤和对应日志。缺日志时明确标注无法确定的原因。用户改要求后，先查写入是否发生，再按新指令交付。最后用构建 ID 对照日志和报告，旧构建的证据无法通过本次验收。</p></details>

<details><summary>结课自测：子 Agent 交来“B16 数据库超时，B17 问题已解决”。你会怎样改写？</summary><p>“B17 在测试阶段失败，预期 200，实际 500。当前只有 B16 的数据库超时记录，仍需 B17 对应的服务端日志来确认原因。还缺少修复和复测通过的证据。”</p></details>

合上笔记，按“用户目标 → 工具请求 → 结果 → 结论”画出 B17 的完整流程。最后标明用户改变要求的时间，以及哪一条记录决定你能否说文件已经写入。

源码节选自 Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
