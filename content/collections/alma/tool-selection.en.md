---
slug: tool-selection
lang: en
title: How does a model find tools, and who authorizes execution?
description: Compare two ToolSearch requests, separate tool visibility from permission, and track one MCP argument through conversion.
collection: alma
order: 20
kind: lesson
status: published
tags: [Alma, ToolSearch, Skills, MCP, Approval]
---

## Pause before the second request

Last time the model already had `read_log`. Now imagine opening an unfamiliar computer with only a search box on the desktop. You search for “logs” and see “View logs” and “Clear logs.” The user asked you to investigate B17. Which option can you use?

<details><summary>Why can you use only one of the two options?</summary><p>Viewing logs fits the investigation. Clearing them would delete records, which goes beyond the request. Search determines what you can find. Authorization determines what you may do this time.</p></details>

The tool catalog is like the full list of installed apps. The material a model can read in a request is its **context**. Tool instructions occupy some of that space, leaving less room for conversation and logs. Alma can first expose a search tool (`ToolSearch`) and then add selected instructions to the next request.

Try [choosing tools for B17](#topic-8). The actual test below searches for `shell`, a program that runs commands. Watch for when the model sees the terminal tool `Bash` and whether it runs any commands.

Run this mock test in Alma’s `server-go` directory. See [the tool loop setup](agent-loop.html#topic-2).

```bash
go test ./internal/turns -run '^TestRunToolSearchActivation$' -v -count=1
```

Open the matching function in `internal/turns/runner_test.go`. Cover the assertions starting at `fin.Outcome.LoadedTools`.

- The catalog contains `ToolSearch`, `Bash`, `BashOutput`, `KillShell` and `WebFetch`.
- The first request offers only `ToolSearch`. The model searches for `shell`.
- The mock search returns `Bash` and `NotInCatalog`.

<details><summary>Which tools will the second request offer?</summary><p>ToolSearch, Bash, BashOutput and KillShell. The runner checks names against the catalog, then adds companions for reading output and stopping a command. WebFetch exists but was never selected. NotInCatalog has no matching implementation in the catalog.</p></details>

## Why does the log mention only Bash?

Find `widenActiveTools` in `internal/turns/runner.go`. It checks each match against `available`, records activations and calls `expandActiveToolCompanions`. The log is written before that last operation.

When you see `ToolSearch activated [Bash]`, inspect `l.bodies[1]` for the actual model request and `LoadedTools` for the names retained at the end of the turn. The second step in this test simply returns `done`. It runs no terminal command.

### From search hits to a tool list

Write down three collections. `p.Tools` lists the turn’s full catalog, `initial` holds the names initially shown to the model, and `t.activated` tracks later additions. `widenActiveTools` starts by building a lookup table.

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

Read `map[string]bool` as a membership test keyed by name. Looking up a missing key returns the zero value for a Boolean, `false`. This explains why a search hit like `NotInCatalog` can be rejected.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>turns/<wbr>runner.go:3586–3589</code></figcaption>

```go
id, _ := obj.Get("id")
if s, ok := id.(string); ok && s != "" && available[s] {
	add(s)
}
```

</figure>

The `if` first tries to read `id` as a string. It checks that conversion succeeded, the name is nonempty and the catalog contains the name. `Bash` passes all three. `NotInCatalog` fails the last check. The numeric value `42` would fail the type check.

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

`toolCompanions` describes related tools. `available` checks for a catalog entry. `has` checks for an existing entry in the result. The `continue` statement skips a whole companion group when its parent is absent.

<details><summary>Remove KillShell from the catalog. Which tools appear if the search still finds Bash?</summary><p>ToolSearch, Bash and BashOutput. The companion list suggests KillShell, but available has no matching name. WebFetch was neither selected nor added as a companion.</p></details>

## Skills, tools and approval

Open `../electron/skills/bundled/todo/SKILL.md` to see how the skill defines a to-do file and task states. Follow `turnSkills` in `../electron/turn-skills.ts`.

| Question | Mechanism | Evidence |
| --- | --- | --- |
| How should the work proceed? | A skill describes a procedure | How to mark work in progress and save the list |
| What can perform it? | A tool supplies a callable implementation | The skill declares `Read` and `Write`, which feed into `requiredTools` |
| May this action run? | The executor checks scope and authorization | Decisions such as allow once, denial and timeout in `../electron/tool-approval.ts` |

A schema helps the model propose a call. Execution still depends on policy. Compare the [Lecture 6 tool authorization example](../cme295/l6-tools.html).

### Follow a skill declaration into TypeScript

By the end of the Node backend’s `turnSkills` function, `ids` contains the selected skill IDs. Suppose only `todo` is selected. Its skill file declares `Read` and `Write`.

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

A `Set` deduplicates its members. The function starts with `Bash` and `Skill`, then adds each skill’s `allowedTools`. The optional access `skill?.allowedTools` lets the loop skip a missing skill or missing declaration. Finally, `[...required]` converts the set back into an array.

This example produces four names. A second skill declaring `Read` still leaves a single `Read` entry. The field `requiredTools` expresses dependencies. A write to `reports/B17.md` still requires a scope and permission check for that action.

## MCP experiment with a numeric argument

MCP (Model Context Protocol) defines communication between an application and external tool services. Alma uses a mock service in `internal/turns/mcp_test.go` to exercise two branches.

```bash
go test ./internal/turns -run '^TestMCPDirect(Call|Error)$' -v -count=1
```

1. In `TestMCPDirectCall` the model supplies `"count":"60"`. The service expects an integer. Alma converts the input to `"count":60`. Inspect `h.calls` to verify the type the service received.
2. In `TestMCPDirectError` the service replies with `bad args`. The error text appears in the second model request. The outer tool log still shows a check mark because it received a result object.

<details><summary>Could we count those check marks to measure task success?</summary><p>That would count an error object as a success. Inspect the operation’s result and verify a task-specific outcome, such as reading back a file and checking its contents.</p></details>

### Use assertions to localize a failure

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

`h.calls[0]` checks the server boundary for argument conversion and call count. `l.bodies[1]` checks delivery to the next model request. If the first passes and the second fails, follow the MCP response through message conversion to the next step’s input.

## Build exercise. Choose tools for B17

The user adds “Save the report to `reports/B17.md`.” The mock catalog offers log reading, file writing and service restarts. List the allowed actions and their argument limits. What should the report say if the log read returns a permission error?

<details><summary>Check the scope</summary><p>Read the authorized B17 logs and write to reports/B17.md as requested. A service restart exceeds the scope. If access is denied, document the missing evidence and the access error, and leave the cause unresolved.</p></details>

Continue with [MCP in Lecture 6](../cme295/l6-mcp.html).

Source excerpts from Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
