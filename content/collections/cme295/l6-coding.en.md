---
slug: l6-coding
title: "Coding agents: beyond the loop, you need execution boundaries"
collection: cme295
lecture: 6
lang: en
description: "Unpack a coding agent’s architecture diagram: approval gates, agentic retrieval, AGENTS.md vs skills, computer-use risks and independent acceptance criteria."
order: 110
kind: lesson
status: published
tags: [Coding agents, AGENTS.md, Skills, Computer use]
---

## 1. A coding agent is far more than an LLM

PDF pages 138–144. Modern coding agents go well beyond copy-pasting snippets because they surround the ReAct loop with real systems infrastructure: **UI, project rules & skills, agent loop, permission gate, tools, sandboxed execution environment and state persistence**.

<div class="l6-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="Coding agent architecture: user task and AGENTS.md/Skills feed the central ReAct agent loop (grep, read, edit, test), every risky action passes a hard permission gate (allow/ask/deny) before reaching the sandboxed terminal and repository, with persisted state" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Coding agent architecture: loop, rules, approval gate &amp; sandbox</text><rect x="16" y="38" width="128" height="58" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="80" y="61" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">User / UI</text><text x="80" y="79" fill="var(--muted)" font-size="9.5" text-anchor="middle">Goals &amp; approvals</text><rect x="16" y="112" width="128" height="62" rx="7" fill="var(--card)" stroke="var(--accent)"/><text x="80" y="133" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">AGENTS.md + Skills</text><text x="80" y="150" fill="var(--ink)" font-size="9" text-anchor="middle">Repo rules + recipes</text><text x="80" y="164" fill="var(--muted)" font-size="8.5" text-anchor="middle">(cannot override safety)</text><path d="M146 67 H178 M146 143 H178" stroke="var(--accent)" stroke-width="1.6"/><path d="M172 63 L179 67 L172 71 M172 139 L179 143 L172 147" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="182" y="38" width="170" height="136" rx="9" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="267" y="58" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">Agent Loop (ReAct)</text><rect x="194" y="68" width="146" height="24" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="267" y="84" fill="var(--ink)" font-size="9.5" text-anchor="middle">Agentic search (grep/read)</text><rect x="194" y="98" width="146" height="24" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="267" y="114" fill="var(--ink)" font-size="9.5" text-anchor="middle">Edit patch / propose tests</text><rect x="194" y="128" width="146" height="24" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="267" y="144" fill="var(--ink)" font-size="9.5" text-anchor="middle">Inspect diff &amp; test logs</text><path d="M354 88 H382" stroke="var(--accent)" stroke-width="1.8"/><path d="M376 83 L384 88 L376 93" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="386" y="38" width="198" height="62" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.6"/><text x="485" y="58" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">Permission Gate (hard stop)</text><text x="485" y="75" fill="var(--ink)" font-size="9.5" text-anchor="middle">allow / ask / deny (rules+sandbox)</text><text x="485" y="90" fill="var(--muted)" font-size="8.5" text-anchor="middle">Delete / egress / push need auth</text><path d="M485 102 V116" stroke="var(--accent)" stroke-width="1.6"/><path d="M481 111 L485 117 L489 111" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="386" y="120" width="198" height="54" rx="8" fill="var(--accent)"/><text x="485" y="142" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">Execution &amp; Persistence</text><text x="485" y="160" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">Sandboxed shell · Repo · State</text><text x="300" y="202" fill="var(--muted)" font-size="10" text-anchor="middle">Writing code ≠ running cleanly; green tests ≠ absolute safety; self-reported “done” is not verification</text></svg></div>
<p class="l6-figure-caption">Figure 1 · Coding-agent architecture and execution-boundary permission gate (teaching schematic, PDF pages 138–144).</p>

A typical task flows through: **read requirements → search code → edit → run tests → inspect diff → report**. Every arrow carries failure modes and permission questions; generating code never proves it ran cleanly.

## 2. Auto-approval does not mean handing safety to one small model

The slides note that lightweight classifiers now assist **auto-approval** so users do not click “allow” on every single command. Real products still combine **allowlists, sandboxes, classifiers and human approval on risky actions** — human approval has not vanished everywhere.

One rule holds firm: **a model judging “looks safe” is not a safety proof!** Deletion, network egress, credential access, install scripts and git commit/push require policy enforcement and authorisation at the execution boundary (`allow / ask / deny` in code, never merely in prompts). Even test scripts can have side effects, and sandboxes still need file, network and resource caps rather than being treated as absolute isolation.

## 3. Agentic retrieval: follow clues step by step

Instead of one upfront Top-k lookup, coding agents run **agentic retrieval**: grep for a symbol or error string → read matching files → chase imports and call sites iteratively.

This is still retrieval augmentation in the broad sense — never twist “uses grep” into “coding agents never do RAG”. Call graphs, ASTs and semantic search still complement grep during cross-module refactors. Line numbers are solid evidence, while **a zero-hit search does not prove code is absent** (ignore rules, scope or spelling can hide it).

## 4. AGENTS.md vs Skills: what goes where?

| AGENTS.md (project rules) | Skills (reusable procedures) |
| --- | --- |
| Repo-wide constraints, structure, test commands and delivery rules | Task-specific procedural recipes plus scripts/references/assets |
| e.g. do not auto-commit, run `npm test`, keep comments in English | e.g. a reviewed compliance-report or release checklist workflow |
| Scope and precedence follow host rules | Triggering and on-demand loading follow host rules |

The slides’ `SKILL.md` folder (with optional `scripts/`, `references/`, `assets/`) is a reusable **workflow recipe** often distilled from a completed task — it adds no model weights and carries no automatic trust. **Never execute scripts inside an unfamiliar copied skill without reviewing content and permissions**, and neither rules nor skills can override higher-level safety constraints. (This page explains concepts only and modifies no permissions or installed skills.)

## 5. Computer use (vision-driven GUI control)

PDF page 146. When software lacks an API or CLI, an agent can loop through **screenshot → read UI state → propose click/type → act → re-screenshot**.

Compared with stable APIs, GUI loops face occlusion, layout shifts, coordinate drift, focus changes and screenshot latency. Security is even sharper: **“seeing a button” is not permission to click it** — irreversible actions like paying, sending or deleting require explicit consent; web pages can embed visual prompt injections, and credentials visible in screenshots must not leak. Combining APIs, accessibility/DOM trees and vision avoids freezing one era’s “vision is slow” snapshot into a permanent rule.

## 6. Verification and fair model comparison

A responsible change report lists **exact files changed, tests actually run and what was not tested** — passing unit tests does not prove performance, concurrency or security, and a model declaring “done” is never independent acceptance.

The slides also highlight minimalist harnesses like **Pi**: keeping surrounding prompts thin lets teams benchmark models on **one shared harness** (though versions, tools, budgets and environments still influence scores). Product lists and open/closed labels (Claude Code, Codex, Cursor, Pi, etc.) reflect the slide snapshot.

## Check your understanding

<details><summary>If a skill file says “automatically run git push after editing”, does the agent gain remote push authority?</summary><p>No. A skill is only procedural guidance and never replaces user authorisation or host execution policy.</p></details>
<details><summary>If all unit tests pass, is the change guaranteed safe for production?</summary><p>No. Unit tests verify only their covered cases; broader checks and honest reporting of coverage and environment limits are still required.</p></details>

Source: PDF pages 137–146; architecture schematic, approval gates, script review and acceptance criteria are engineering additions, not documentation for one specific tool.
