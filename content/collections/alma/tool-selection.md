---
slug: tool-selection
title: 模型怎样找到工具，又由谁决定执行？
description: 用 ToolSearch 的两次请求区分工具目录、当前可见集合和执行权限，再跟踪一个 MCP 参数的变化。
collection: alma
order: 20
kind: lesson
status: published
tags: [Alma, ToolSearch, Skills, MCP, 工具审批]
---

## 在第二次请求之前停一下

上一章直接给了模型一个 `read_log`。现在想象你打开一台陌生电脑，桌面上只有一个搜索框。要查 B17，你先搜“日志”，看见“查看日志”和“清空日志”两个选项。用户只要求调查，你能点哪一个？

<details><summary>为什么搜到了两个选项，却只能用其中一个？</summary><p>“查看日志”符合调查要求。“清空日志”会删除记录，超出了用户交代的范围。搜索解决的是能找到什么，授权解决的是这次能做什么。</p></details>

工具目录像电脑上装好的所有应用。模型本次能读到的材料叫**上下文**，其中可以包含工具的用法说明。把整个目录都塞进去，留给对话和日志的空间就少了。Alma 可以先让模型使用搜索工具（`ToolSearch`），再把选中的工具说明加到下一次请求里。

先做[给 B17 选工具的练习](#topic-8)。下面的真实测试把搜索词换成了 `shell`，也就是用来运行命令的程序。留意模型何时看到了终端工具 `Bash`，以及它有没有真的运行命令。

在 Alma 的 `server-go` 目录运行下面的模拟测试。环境准备见[工具循环一章](agent-loop.html#topic-2)。

```bash
go test ./internal/turns -run '^TestRunToolSearchActivation$' -v -count=1
```

打开 `internal/turns/runner_test.go` 的同名函数，先遮住 `fin.Outcome.LoadedTools` 后面的断言。

- 目录有 `ToolSearch`、`Bash`、`BashOutput`、`KillShell`、`WebFetch`。
- 第一次请求只提供 `ToolSearch`。模型搜索 `shell`。
- 模拟搜索结果有 `Bash` 和 `NotInCatalog`。

<details><summary>预测第二次请求。哪些工具会出现？</summary><p>ToolSearch、Bash、BashOutput、KillShell。运行时按目录校验名字，再补齐读取终端输出和停止命令的配套工具。WebFetch 虽在目录里，这次没有选中。NotInCatalog 虽出现在搜索结果里，目录中却没有相应实现。</p></details>

## 为什么日志里只写了 Bash？

在 `internal/turns/runner.go` 找 `widenActiveTools`。它先用 `available` 检查搜索命中的名字，记录激活项，再调用 `expandActiveToolCompanions` 补齐配套工具。日志打印在补齐之前。

因此看到 `ToolSearch activated [Bash]` 时，还要看 `l.bodies[1]` 和 `LoadedTools`。前者记录实际发给模型的请求，后者记录本轮结束时保留的工具名。这个测试的第二步直接回复 `done`，没有执行任何终端命令。

<div class="alma-figure-scroll"><svg viewBox="0 0 640 230" role="img" aria-label="ToolSearch 两步展开与执行边界示意图：第 1 次请求只暴露 ToolSearch，搜索返回 Bash 与 NotInCatalog；运行时用目录 available 过滤掉未知名字，并按 toolCompanions 补齐 BashOutput 与 KillShell，发往第 2 次请求；实际执行时还需经过独立权限闸门"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">ToolSearch 如何从“目录”筛选出“第 2 次请求可见的工具”</text><rect x="14" y="38" width="142" height="128" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="85" y="57" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">工具目录 (p.Tools)</text><text x="85" y="77" fill="var(--accent)" font-size="9.5" font-weight="600" text-anchor="middle">ToolSearch（初始可见）</text><text x="85" y="96" fill="var(--ink)" font-size="9.5" text-anchor="middle">Bash</text><text x="85" y="113" fill="var(--ink)" font-size="9.5" text-anchor="middle">BashOutput · KillShell</text><text x="85" y="130" fill="var(--muted)" font-size="9.5" text-anchor="middle">WebFetch（未选中）</text><text x="85" y="152" fill="var(--muted)" font-size="8.5" text-anchor="middle">第 1 步仅送出 ToolSearch</text><path d="M156 96 H184" stroke="var(--accent)" stroke-width="1.6"/><path d="M178 92 L186 96 L178 100" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="188" y="38" width="194" height="128" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/><text x="285" y="57" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">widenActiveTools 校验与补齐</text><rect x="200" y="67" width="170" height="36" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="285" y="82" fill="var(--ink)" font-size="9" text-anchor="middle">搜索命中：Bash、NotInCatalog</text><text x="285" y="96" fill="var(--muted)" font-size="8.5" text-anchor="middle">查 available → 拦下 NotInCatalog</text><path d="M285 103 V115" stroke="var(--accent)" stroke-width="1.4"/><path d="M281 111 L285 117 L289 111" fill="none" stroke="var(--accent)" stroke-width="1.4"/><rect x="200" y="118" width="170" height="38" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="285" y="134" fill="var(--accent)" font-size="9" font-weight="700" text-anchor="middle">expandActiveToolCompanions</text><text x="285" y="148" fill="var(--ink)" font-size="8.5" text-anchor="middle">Bash 配套补入 BashOutput + KillShell</text><path d="M382 96 H410" stroke="var(--accent)" stroke-width="1.6"/><path d="M404 92 L412 96 L404 100" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="414" y="38" width="212" height="128" rx="8" fill="var(--accent)"/><text x="520" y="57" fill="var(--on-accent)" font-size="10.5" font-weight="700" text-anchor="middle">第 2 次请求可见集合</text><text x="520" y="80" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">ToolSearch · Bash</text><text x="520" y="98" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">BashOutput · KillShell</text><rect x="428" y="114" width="184" height="40" rx="5" fill="var(--card)" stroke="var(--diagram-line)"/><text x="520" y="131" fill="var(--accent)" font-size="9" font-weight="700" text-anchor="middle">可见 ≠ 允许执行</text><text x="520" y="145" fill="var(--muted)" font-size="8.5" text-anchor="middle">真正调用时仍受审批与路径范围限制</text><text x="320" y="196" fill="var(--muted)" font-size="10" text-anchor="middle">日志在补齐之前打印，所以日志只见 [Bash]，而第 2 次请求 l.bodies[1] 实际带了 4 个工具</text></svg></div>
<p class="alma-figure-caption">图 3.1 · 目录校验、配套补齐与执行审批三层分离（对应 TestRunToolSearchActivation）</p>

### 源码跟读：把搜索结果变成工具列表

把三份数据写在纸上。`p.Tools` 列出这轮提供的全部工具，`initial` 是一开始发给模型的工具名，`t.activated` 记录后续新增项。`widenActiveTools` 先用目录建立一张查询表。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner.go:3529–3533</code></figcaption>

```go
initial := *p.InitialActiveTools
available := map[string]bool{}
for _, d := range p.Tools {
	available[d.Name] = true
}
```

</figure>

`map[string]bool` 可以读成“给我一个名字，我告诉你它在不在”。Go 中，查询缺失的键会得到布尔类型的零值 `false`。接下来看看为什么搜索结果里冒出的 `NotInCatalog` 不会被激活。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner.go:3586–3589</code></figcaption>

```go
id, _ := obj.Get("id")
if s, ok := id.(string); ok && s != "" && available[s] {
	add(s)
}
```

</figure>

这句 `if` 先尝试把 `id` 读成字符串，再依次检查类型正确、名字非空、名字在目录内。模拟响应中的 `Bash` 三项都通过。把 `NotInCatalog` 代入，最后一项是 `false`。还可以试试数字 `42`，它会在类型检查处停下。

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner.go:3351–3357</code></figcaption>

```go
var toolCompanions = []struct {
	parent     string
	companions []string
}{
	{"Bash", []string{"BashOutput", "KillShell"}},
	{"Task", []string{"TaskOutput"}},
}
```

</figure>

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner.go:3365–3376</code></figcaption>

```go
for _, c := range toolCompanions {
	if !has[c.parent] {
		continue
	}
	for _, n := range c.companions {
		if available[n] && !has[n] {
			has[n] = true
			out = append(out, n)
		}
	}
}
return out
```

</figure>

`toolCompanions` 描述工具间的配套关系。`available` 检查是否确实有实现，`has` 检查是否已经在结果里。`continue` 让程序跳过父工具尚未出现的整组配套项。

<details><summary>目录中删掉 KillShell，原始搜索仍只命中 Bash，还会给模型哪些工具？</summary><p>ToolSearch、Bash 和 BashOutput。配套表可以建议加入 KillShell，但 available 里没有它。WebFetch 没被选中，也没有配套关系会把它加进来。</p></details>

## Skill、工具与审批各解决什么问题

用管理待办事项举例。打开 `../electron/skills/bundled/todo/SKILL.md`，看它如何约定文件格式和任务状态。再看 `../electron/turn-skills.ts` 的 `turnSkills`。

| 问题 | 对应机制 | 在例子中找什么 |
| --- | --- | --- |
| 怎样完成工作？ | Skill 提供操作步骤 | 怎样标记进行中、怎样保存清单 |
| 用什么能力做？ | 工具提供可调用的实现 | Skill 声明需要 `Read`、`Write`，代码汇入 `requiredTools` |
| 这次能执行吗？ | 执行端检查范围和授权 | 例如 `../electron/tool-approval.ts` 中允许一次、拒绝、超时等决策 |

模型看到某个工具的参数说明，只能据此提出调用。具体操作仍受执行策略约束。可对照[第六讲工具调用](../cme295/l6-tools.html)的授权示例。

### 换到 TypeScript，看技能声明怎样生效

在 Node 后端的 `turnSkills` 函数末尾，`ids` 已经是经过筛选的技能 ID。假设这里只选中 `todo`。它的技能文件声明了 `Read` 和 `Write`。

<figure class="source-excerpt">
<figcaption>Alma · TypeScript <code>electron/<wbr>turn-skills.ts:231–237</code></figcaption>

```ts
const required = new Set(['Bash', 'Skill']);
for (const skillId of ids) {
    const skill = skillsManager.getSkillById(skillId);
    if (skill?.allowedTools) for (const tool of skill.allowedTools) required.add(tool);
}
out.requiredTools = [...required];
return out;
```

</figure>

`Set` 是去重集合。先放入 `Bash` 和 `Skill`，再把每个技能的 `allowedTools` 逐个放进去。`skill?.allowedTools` 表示只有查到技能并且它有工具声明时才遍历。最后的 `[...required]` 把集合转回数组。

这个例子得到四个名字。如果另一个技能也声明 `Read`，数组中仍然只有一个 `Read`。字段名 `requiredTools` 表达技能依赖。要判断能否写入 `reports/B17.md`，仍要检查本次操作的路径和授权。

## MCP 实验：谁负责把字符串改成数字

MCP（Model Context Protocol）给应用和外部工具服务约定了通信方式。Alma 的 `internal/turns/mcp_test.go` 用模拟服务展示了两个分支。

```bash
go test ./internal/turns -run '^TestMCPDirect(Call|Error)$' -v -count=1
```

1. 在 `TestMCPDirectCall` 中，模型给出 `"count":"60"`。服务要求整数，Alma 的参数处理把它转换为 `"count":60`。检查 `h.calls` 确认服务实际收到的类型。
2. 在 `TestMCPDirectError` 中，服务返回 `bad args`。检查第二次模型请求，可以看到错误文本。外层工具记录依然有一个勾，因为它收到了一个结果对象。

<details><summary>做一个“任务成功率”指标，能直接统计这些勾吗？</summary><p>这样会把收到错误对象的调用也计为成功。应检查工具返回的业务状态，并为任务设定可观察的验收条件，例如读回目标文件并核对内容。</p></details>

### 顺着断言分清两种故障

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>mcp_test.go:130–136</code></figcaption>

```go
// normalizeMCPToolArgs: "60" becomes the integer the server's schema asks for.
if len(h.calls) != 1 || h.calls[0] != `srv/echo {"count":60,"text":"hi"}` {
	t.Fatalf("calls = %v", h.calls)
}
if !strings.Contains(l.bodies[1], "hello from mcp") {
	t.Fatalf("second request = %s", l.bodies[1])
}
```

</figure>

`h.calls[0]` 在服务端边界取证，检查参数转换和调用次数。`l.bodies[1]` 在下一次模型请求处取证，检查返回值是否传到了模型。若第一项通过、第二项失败，就从接收 MCP 结果、转换消息到构造下一步输入这一段查起。

## 贯穿练习：为 B17 选工具

用户补充“把报告存到 `reports/B17.md`”。模拟目录提供读取日志、写文件和重启服务三种工具。请写下哪些操作可以执行，以及它们的参数范围。如果读取日志返回权限错误，报告该写什么？

<details><summary>检查执行范围</summary><p>可以读取获准访问的 B17 日志，并按要求写到 reports/B17.md。重启服务超出任务范围。读取被拒绝时，记录缺失的证据和访问错误，保留根因未确定的状态。</p></details>

延伸阅读[第六讲 MCP](../cme295/l6-mcp.html)。

源码节选自 Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
