---
slug: l6-selection
title: "Tool selection: more tools is not better"
collection: cme295
lecture: 6
lang: en
description: "Use the teddy-bear vs photo ambiguity and a routing-and-filtering diagram to explain tool conflicts, context bloat, permission boundaries and clarification."
order: 60
kind: lesson
status: published
tags: [Tool selection, Routing, Ambiguity]
---

## 1. Why does one simple prompt make tools collide?

PDF pages 72–86. Dumping dozens or hundreds of tool definitions into the system prompt immediately triggers two kinds of conflict:

- **Benign overlap**: asking for “my teddy bear’s morning routine” may match both `get_drive` and `get_doc` and return the same document. Even when text matches, permissions, provenance, billing and audit trails can still differ, so overlap still needs management.
- **Problematic conflict**: asking **“Can you find me my teddy bear?”** could trigger `list_files` (finding `teddy-profile-pic.jpg` on disk) OR `find_teddy_bear` (locating the physical toy via GPS)! Too many overlapping tools make the model guess the wrong intent.

## 2. How does a tool router lighten the prompt?

Even with zero conflicts, stuffing every tool schema into the prompt creates **context bloat / context rot**: hundreds of JSON schemas eat context on turn 1, inflate bills and degrade tool-calling accuracy.

The fix is **two-step tool selection**: first enforce hard permission/toggle filters, then use a **router** (informed by the query, conversation history, user profile and memory) to pick a small subset (say 3–5 tools) to place into the main LLM’s context:

<div class="l6-figure-scroll"><svg viewBox="0 0 600 195" role="img" aria-label="Tool routing and permission filtering: full tool catalogue passes a hard permission and toggle filter first, then a lightweight router picks 3 to 5 relevant tools using conversation, profile and memory before the main LLM decides to call or clarify" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Two-step tool selection: hard permission filter, then lightweight router</text><rect x="14" y="42" width="110" height="84" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="69" y="64" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Tool library</text><text x="69" y="83" fill="var(--muted)" font-size="9.5" text-anchor="middle">get_drive / get_doc</text><text x="69" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle">list_files / find_bear</text><text x="69" y="114" fill="var(--muted)" font-size="9.5" text-anchor="middle">… (dozens/hundreds)</text><path d="M126 84 H150" stroke="var(--accent)" stroke-width="1.8"/><path d="M144 79 L152 84 L144 89" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="154" y="42" width="122" height="84" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/><text x="215" y="64" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">1) Permission filter</text><text x="215" y="84" fill="var(--ink)" font-size="9.5" text-anchor="middle">Drop disabled or</text><text x="215" y="100" fill="var(--ink)" font-size="9.5" text-anchor="middle">unauthorised tools</text><text x="215" y="117" fill="var(--muted)" font-size="9" text-anchor="middle">(hard security gate)</text><path d="M278 84 H302" stroke="var(--accent)" stroke-width="1.8"/><path d="M296 79 L304 84 L296 89" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="306" y="42" width="134" height="84" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="373" y="64" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">2) Lightweight router</text><text x="373" y="84" fill="var(--ink)" font-size="9.5" text-anchor="middle">Uses chat / profile / mem</text><text x="373" y="100" fill="var(--ink)" font-size="9.5" text-anchor="middle">Picks 3–5 relevant tools</text><text x="373" y="117" fill="var(--muted)" font-size="9" text-anchor="middle">(cuts bloat &amp; conflicts)</text><path d="M442 84 H466" stroke="var(--accent)" stroke-width="1.8"/><path d="M460 79 L468 84 L460 89" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="470" y="42" width="116" height="84" rx="8" fill="var(--accent)"/><text x="528" y="64" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">Main LLM</text><text x="528" y="85" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">Clear → propose call</text><text x="528" y="103" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">Ambiguous → clarify</text><text x="300" y="156" fill="var(--ink)" font-size="10.5" text-anchor="middle">e.g. “Find my teddy bear” → local photo (list_files) vs physical location (find_teddy_bear)</text><text x="300" y="176" fill="var(--muted)" font-size="10" text-anchor="middle">Routing optimises relevance only — never overrides user toggles; temperature 0 does not resolve ambiguity</text></svg></div>
<p class="l6-figure-caption">Figure 1 · Hard permission filtering followed by lightweight tool routing (teaching schematic, PDF pages 74–86).</p>

Keep the separation sharp: **permission filtering is a security boundary; semantic routing is a relevance optimisation.** A router scoring a tool “highly relevant” can never silently enable a disabled tool or bypass authorisation.

## 3. When should the system guess vs clarify?

Context helps: if the user was just sorting photos, favour files; if they were discussing objects in the room, favour physical lookup. Still, **past preference is not irrevocable permission**, especially for location or sensitive files.

When ambiguity remains, asking “Do you mean the photo file on disk or the physical teddy bear?” beats silently guessing a risky tool — and never blame the user for an underspecified prompt.

## 4. The cost of fewer tools, and the “temperature = 0” myth

Trimming the tool set reduces bloat and conflicts, yet risks **missing a tool the task actually needs**. Systems can provide a bounded fallback to fetch additional tools if the initial subset falls short, still under permission and budget caps.

Two classroom clarifications:
- **Routers need not be small LLMs**: rules, classifiers or embedding retrieval can all route tools depending on latency and accuracy goals.
- **Setting temperature to 0 does not fix conflicts!** Zero temperature neither guarantees bitwise determinism across hardware/versions nor resolves ambiguity — it can simply make the model **consistently pick the wrong interpretation every time**.

## 5. How do you evaluate tool selection thoroughly?

Tool-name accuracy alone hides severe mistakes. Measure **correct-tool recall, irrelevant-tool rate, argument accuracy, abstaining when no tool is needed, clarification quality, permission enforcement, end-to-end task success and latency**.

Include synonymous phrasing, overlapping tools, missing permissions, failing tools and adversarial returns in your test suite. The slides’ context-bloat chart motivates careful selection rather than claiming every single added tool monotonically hurts quality.

## Check your understanding

<details><summary>If the router scores a tool highly relevant, but the user disabled it in settings, what should happen?</summary><p>Never silently enable or execute it. Respect the user toggle, ask to enable it if product policy permits, or state clearly that the capability is unavailable.</p></details>
<details><summary>If two tools return identical body text, are they completely interchangeable?</summary><p>Not necessarily. Permissions, freshness, provenance, audit logs and side effects can still differ, so interface semantics must remain explicit.</p></details>

Source: PDF pages 72–86; hard permission filtering, routing schematic and clarification evaluation are engineering additions.
