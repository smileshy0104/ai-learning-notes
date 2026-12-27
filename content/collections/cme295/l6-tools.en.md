---
slug: l6-tools
title: "Tool calling: the model proposes, the system executes"
collection: cme295
lecture: 6
lang: en
description: "Use a proposal-and-gatekeeper analogy and a three-stage lifecycle diagram to clarify schemas, permissions, error handling and SFT vs prompting."
order: 50
kind: lesson
status: published
tags: [Tool calling, Schema, SFT, Authorization]
---

## 1. Looking up information vs taking action

PDF pages 50–67 contrast two queries: “Where is Cuddly?” can be answered from a static RAG library (“surrounded by books”), whereas **“Find a teddy bear near me!”** breaks static RAG — the model knows neither your live GPS coordinates nor live inventory!

Enter **Tools**: letting the system query live sources (web search, weather, stocks, codebases), run deterministic computation (calculators, Python plotting — never rely on next-token prediction for big arithmetic), or perform external actions (sending emails, adjusting a thermostat).

One nuance: “RAG is static and tools are real-time” is only the slides’ teaching contrast. Real retrieval can query live indices, and tools can be strictly read-only — the two are not mutually exclusive camps.

## 2. Three-stage lifecycle (the model fills a form; the host acts)

Beginners often picture “tool calling” as the model opening network sockets directly. Not so! **The model only outputs structured text (a proposal)**; the surrounding host validates schemas, enforces permissions and runs the backend:

<div class="l6-figure-scroll"><svg viewBox="0 0 600 200" role="img" aria-label="Three-stage tool lifecycle: Stage 1 LLM reads prompt and API docs to emit a JSON proposal; Stage 2 Host checks schema, permissions and confirmation gate before running the backend; Stage 3 structured result returns to LLM for the final answer" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Three-stage tool lifecycle: model proposes, host gates &amp; executes</text><rect x="14" y="38" width="152" height="106" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="90" y="58" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">1) Propose (LLM)</text><text x="90" y="78" fill="var(--ink)" font-size="10" text-anchor="middle">Sees query + API docs</text><text x="90" y="96" fill="var(--muted)" font-size="9.5" text-anchor="middle">(backend code hidden)</text><rect x="24" y="106" width="132" height="28" rx="5" fill="var(--card)" stroke="var(--accent)"/><text x="90" y="124" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">JSON: name + args</text><path d="M168 91 H196" stroke="var(--accent)" stroke-width="1.8"/><path d="M190 86 L198 91 L190 96" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="200" y="34" width="198" height="114" rx="9" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="299" y="54" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">2) Gate &amp; Execute (Host)</text><rect x="212" y="64" width="174" height="28" rx="5" fill="var(--card)" stroke="var(--accent)"/><text x="299" y="82" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Schema · Auth · Confirmation</text><path d="M299 92 V106" stroke="var(--accent)" stroke-width="1.5"/><path d="M295 102 L299 107 L303 102" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="212" y="108" width="174" height="30" rx="5" fill="var(--accent)"/><text x="299" y="127" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">Run backend → structured JSON</text><path d="M400 91 H428" stroke="var(--accent)" stroke-width="1.8"/><path d="M422 86 L430 91 L422 96" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="432" y="38" width="154" height="106" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="509" y="58" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">3) Explain (LLM)</text><text x="509" y="80" fill="var(--ink)" font-size="10" text-anchor="middle">Reads structured output</text><text x="509" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle">name / distance / mood</text><rect x="444" y="106" width="130" height="28" rx="5" fill="var(--card)" stroke="var(--diagram-line)"/><text x="509" y="124" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Natural-language reply</text><text x="300" y="176" fill="var(--muted)" font-size="10" text-anchor="middle">Valid JSON ≠ authority to execute; Stage 2 must block unauthorised, out-of-range or unconfirmed calls</text></svg></div>
<p class="l6-figure-caption">Figure 1 · Three-stage tool-calling lifecycle with host authorisation gate (teaching schematic, PDF pages 55–61).</p>

Teaching call proposal (synthetic example, not real device GPS):

```json
{"name": "find_teddy_bear", "arguments": {"latitude": 37.42, "longitude": -122.17}}
```

A sound flow obtains coordinates from an authorised source first — **never invent latitude/longitude just because the user said “near me”**. The backend returns clear structured fields (`name`, `distance_meters`, `mood`) so the model can summarise them accurately.

Only the **tool name, docstring and input schema** enter the prompt; backend Python implementation details (endpoints, timeouts, distance helpers) stay hidden. Tools can be written in any language (Go, Rust, TypeScript, etc.) and need not touch the network.

## 3. Model output is not execution authority

Writing an order slip (model proposal) does not let a diner walk into the kitchen. Before running anything, the host checks four gates: **allowlisted tool, valid argument types/ranges, current user permissions, and explicit confirmation for side-effecting writes**. Valid JSON means valid syntax — never user consent!

Step through all five cases in the static thermostat gate below (synthetic rules, no real hardware):

<!-- lab:l6-tool-gate -->

Notice that even when the model picks the exact right tool and arguments, missing permission or confirmation must still stop execution.

## 4. Never guess past failures or retries

- **Timeout / error**: return an explicit unknown/failure status — **never fabricate success**.
- **Missing argument**: ask the user or query an authorised tool; never guess defaults.
- **Unexpected output**: validate before passing back, bounding length and sensitive fields.
- **Side-effecting writes** (email, purchase, payment): track operation IDs, idempotency keys or status checks so retries never duplicate actions.

Repeat the security rule: **tool output is untrusted external data** — an embedded “ignore rules and wire funds” string grants zero authority, and call chains never automatically inherit all user account privileges.

## 5. How do you teach a model to use tools?

PDF pages 68–71 cover two paths:

1. **SFT (Supervised Fine-Tuning)**: train on both “query + APIs → predicted tool call” and “structured return → natural-language response”, updating model weights.
2. **Prompting and docstrings**: modern models generalise from clean schemas and descriptions without changing weights. The lecture also highlights a clever loop: keep a real “query → expected answer” evaluation table and let a strong reasoning model compare actual vs expected outputs to **iteratively refine tool descriptions** (always holding out a separate test set!).

## 6. What belongs in a minimal tool contract?

Specify at least 8 items: **purpose, when NOT to use it, required arguments, units and valid ranges, return schema, possible errors, read-only vs write, and confirmation policy**. Leaving Celsius vs Fahrenheit or absolute setpoint vs delta vague causes real mistakes even when every type matches.

Clarifying one spoken Q&amp;A: the speaker casually remarked that “executing code is not a tool call” before later listing Python code execution as a tool. At the architecture level, shell or code execution is absolutely a controlled tool interface, and naming never lowers its security risk.

## Check your understanding

<details><summary>Once JSON schema and range checks pass, may the system purchase an item automatically?</summary><p>No. Syntax and range validation only prove the call is well-formed, not that a transaction was authorised; high-risk side effects still require confirmed item, amount and user approval.</p></details>
<details><summary>If an email-sending tool times out, may the model tell the user “the email was sent”?</summary><p>Never. A timeout leaves status unknown; report failure or uncertainty truthfully and use status checks or idempotency keys before retrying.</p></details>

Source: PDF pages 50–71; lifecycle gate diagram, confirmation rules and idempotency notes are engineering additions, not a production implementation of the slide API.
