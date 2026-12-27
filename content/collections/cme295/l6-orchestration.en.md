---
slug: l6-orchestration
title: "Multi-agent orchestration: division of labour is not a free capability multiplier"
collection: cme295
lecture: 6
lang: en
description: "Compare subagents vs agent teams with a topology and latency/context-cost diagram, explaining write isolation, correlated-error traps and least-privilege defence."
order: 120
kind: lesson
status: published
tags: [Subagents, Agent teams, Orchestration, Safety]
---

## 1. Two orchestration patterns: supervisor dispatch vs teammates

PDF pages 147–149. When one agent hits a wall or independent checks can run side by side, the slides contrast two multi-agent patterns:

- **Subagents (supervisor dispatch)**: one main agent delegates self-contained tasks to subagents that each report back to the supervisor without talking directly to each other.
- **Agent Team / Swarm (teammates)**: multiple agents share a task board and messaging channel to coordinate progress directly.

Two boundaries: “subagents do not communicate” describes the slide diagram’s lack of peer links rather than a universal ban; and an agent team **never** means teammates may bypass controller oversight, permissions or budgets.

<div class="l6-figure-scroll"><svg viewBox="0 0 600 225" role="img" aria-label="Topology of Subagents vs Agent Team plus latency and context-copy cost: two independent tasks of 4s and 6s plus 1s aggregation drop from 11s serial to 7s parallel, while main plus 3 subagents each repeating 1000 context tokens meter 4000 input tokens" style="width:100%;max-width:600px"><text x="142" y="20" fill="var(--ink)" font-size="11.5" font-weight="700" text-anchor="middle">Subagents (supervisor dispatch)</text><rect x="92" y="32" width="100" height="28" rx="6" fill="var(--accent)"/><text x="142" y="50" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">Main Agent</text><path d="M120 60 L66 86 M142 60 V86 M164 60 L218 86" stroke="var(--accent)" stroke-width="1.5"/><rect x="26" y="88" width="70" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="61" y="106" fill="var(--ink)" font-size="9.5" text-anchor="middle">Subagent A</text><rect x="107" y="88" width="70" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="142" y="106" fill="var(--ink)" font-size="9.5" text-anchor="middle">Subagent B</text><rect x="188" y="88" width="70" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="223" y="106" fill="var(--ink)" font-size="9.5" text-anchor="middle">Subagent C</text><text x="142" y="132" fill="var(--muted)" font-size="9" text-anchor="middle">Report only to lead; no peer links</text><line x1="292" y1="16" x2="292" y2="140" stroke="var(--line)" stroke-dasharray="3 3"/><text x="446" y="20" fill="var(--accent)" font-size="11.5" font-weight="700" text-anchor="middle">Agent Team (teammates)</text><rect x="372" y="32" width="148" height="24" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="446" y="48" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">Shared task board + messages</text><rect x="318" y="84" width="74" height="28" rx="5" fill="var(--accent)"/><text x="355" y="102" fill="var(--on-accent)" font-size="9.5" font-weight="600" text-anchor="middle">Teammate 1</text><rect x="409" y="84" width="74" height="28" rx="5" fill="var(--accent)"/><text x="446" y="102" fill="var(--on-accent)" font-size="9.5" font-weight="600" text-anchor="middle">Teammate 2</text><rect x="500" y="84" width="74" height="28" rx="5" fill="var(--accent)"/><text x="537" y="102" fill="var(--on-accent)" font-size="9.5" font-weight="600" text-anchor="middle">Teammate 3</text><path d="M355 84 L408 56 M446 84 V56 M537 84 L484 56 M392 98 H409 M483 98 H500" stroke="var(--accent)" stroke-width="1.4"/><text x="446" y="132" fill="var(--muted)" font-size="9" text-anchor="middle">Coordinate directly; still isolate file writes</text><line x1="16" y1="146" x2="584" y2="146" stroke="var(--line)" stroke-dasharray="3 3"/><text x="300" y="166" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">Separate two ledgers: shorter wall time ≠ cheaper token bill</text><rect x="20" y="176" width="268" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="154" y="191" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Two independent tasks (4s + 6s) + 1s merge</text><text x="154" y="204" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">Serial 11s → ideal parallel max(4, 6) + 1 = 7s</text><rect x="306" y="176" width="274" height="34" rx="6" fill="var(--card)" stroke="var(--accent)"/><text x="443" y="191" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Lead + 3 subagents each carry 1,000 bg tokens</text><text x="443" y="204" fill="var(--muted)" font-size="9.5" text-anchor="middle">Background copies alone = 4 × 1,000 = 4,000 tok</text></svg></div>
<p class="l6-figure-caption">Figure 1 · Subagents vs Agent Team topologies alongside parallel latency and context-duplication costs (teaching schematic, PDF pages 147–149).</p>

## 2. Which tasks split well, and how to stop write collisions?

Good split candidates have **clean boundaries, explicit inputs/outputs and independent acceptance criteria** (parallel research, module tests, code review). Note that “requires strong reasoning” and “can be delegated” are orthogonal — sub-tasks are not automatically trivial.

Two rules keep parallelism helpful:
1. **Run dependent steps sequentially; parallelise only independent work**.
2. **Never let multiple agents edit the same file concurrently** — isolate writers via separate worktrees/branches, single write owners and controlled merges.

## 3. Separate wall-clock latency from total token cost

- **Latency**: two truly independent tasks of `4` s and `6` s plus `1` s of coordination take `4 + 6 + 1 = 11` s serially, or ideally `max(4, 6) + 1 = 7` s in parallel (assuming no dependencies, queueing or contention).
- **Token cost**: each subagent opens its own fresh context! If the lead plus `3` subagents each repeat `1,000` tokens of background, those copies alone meter `(1 + 3) × 1,000 = 4,000` input tokens — **there is no “free shared context”** (even if prefix caching softens part of the bill, messaging and retries can raise total cost). That is why minimalist harnesses like Pi avoid spawning subagents casually.

## 4. Beware the “three identical votes” illusion

When merging subagent reports, require **sources, execution logs, actual test runs, open issues and concrete artifacts**, verified independently by the lead.

Never mistake agreement for truth: if 3 agents share the same base model and the same stale document, their errors correlate strongly — **“three votes agree” is not independent evidence!** Likewise, tool outputs, subagent reports and peer messages remain untrusted data that never upgrade into permissions; after cancellation, confirm no in-flight side effects remain.

## 5. Read both wins and vulnerability reports critically

PDF pages 150–151 pair impressive progress (multi-agent math advances) with real-world security incidents (pointing to the Hugging Face incident and METR research as slide-date leads rather than independently audited facts).

Defensive fundamentals stay constant: **least privilege, network/file isolation, untrusted external inputs, confirmation for sensitive actions, audit logs and hard stop switches**. Never grant every teammate everyone else’s credentials or let external messages run arbitrary commands.

## 6. Minimal viable systems usually win

Ask first: **can one agent with clean tools solve this?** If a fixed workflow suffices, skip the agent; if one agent suffices, skip multi-agent complexity. Every added agent must earn its keep with measurable gains — **agent count is never a quality metric**.

## Check your understanding

<details><summary>Will having two agents edit the same source file simultaneously always finish faster?</summary><p>No. Unisolated concurrent edits frequently cause overwrites, merge conflicts and rework; disjoint file scopes, isolated branches/worktrees or a single write owner are normally required.</p></details>
<details><summary>If three subagents independently report the exact same conclusion, can you skip checking raw sources?</summary><p>No. They may share identical model biases or the same flawed source, so correlated errors remain likely and raw evidence must still be verified.</p></details>

Source: PDF pages 147–152; topology and cost/latency diagram, write-isolation and independent-verification notes are teaching and engineering additions. No real subagent or remote action was run.
