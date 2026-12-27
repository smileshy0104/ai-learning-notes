---
slug: l6-mcp
title: "MCP: one connection standard, not your authorisation"
collection: cme295
lecture: 6
lang: en
description: "Use a USB-C analogy and an M×N→M+N + Host/Client/Server diagram to explain MCP’s three primitives and trust boundaries."
order: 70
kind: lesson
status: published
tags: [MCP, Protocol, Tools, Resources]
---

## 1. Why standardise with MCP? (The “USB-C” of AI tools)

PDF pages 87–90. Suppose `3` different AI apps (desktop client, IDE plugin, internal assistant) must connect to `4` external services (code repo, docs, poetry catalogue, calendar). Without a shared standard, every pair needs custom glue — up to `3 × 4 = 12` connectors to maintain!

**MCP (Model Context Protocol)** acts like USB-C: apps adapt once on one side, services expose once on the other, conceptually shrinking `3 × 4 = 12` pairwise wires to **`3 + 4 = 7`** integration points! (In practice authentication, version drift, feature gaps and deployment still take effort, so real work is not guaranteed to drop strictly from 12 to 7.)

<div class="l6-figure-scroll"><svg viewBox="0 0 600 245" role="img" aria-label="Top compares 12 pairwise connections between 3 apps and 4 services against 3+4=7 via MCP; bottom shows User talking to MCP Host with embedded Client connected over MCP to a Server exposing Tools, Resources and Prompts" style="width:100%;max-width:600px"><text x="142" y="20" fill="var(--ink)" font-size="11.5" font-weight="700" text-anchor="middle">No standard: 3 × 4 = 12 pairwise wires</text><rect x="24" y="34" width="66" height="22" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="57" y="49" fill="var(--ink)" font-size="9.5" text-anchor="middle">App 1</text><rect x="24" y="64" width="66" height="22" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="57" y="79" fill="var(--ink)" font-size="9.5" text-anchor="middle">App 2</text><rect x="24" y="94" width="66" height="22" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="57" y="109" fill="var(--ink)" font-size="9.5" text-anchor="middle">App 3</text><rect x="192" y="28" width="68" height="19" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="226" y="41" fill="var(--muted)" font-size="9" text-anchor="middle">Service 1</text><rect x="192" y="52" width="68" height="19" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="226" y="65" fill="var(--muted)" font-size="9" text-anchor="middle">Service 2</text><rect x="192" y="76" width="68" height="19" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="226" y="89" fill="var(--muted)" font-size="9" text-anchor="middle">Service 3</text><rect x="192" y="100" width="68" height="19" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="226" y="113" fill="var(--muted)" font-size="9" text-anchor="middle">Service 4</text><path d="M90 45 L192 38 M90 45 L192 62 M90 45 L192 86 M90 45 L192 110 M90 75 L192 38 M90 75 L192 62 M90 75 L192 86 M90 75 L192 110 M90 105 L192 38 M90 105 L192 62 M90 105 L192 86 M90 105 L192 110" stroke="var(--muted)" stroke-width="0.9" opacity="0.65"/><line x1="292" y1="16" x2="292" y2="124" stroke="var(--line)" stroke-dasharray="3 3"/><text x="446" y="20" fill="var(--accent)" font-size="11.5" font-weight="700" text-anchor="middle">MCP standard: 3 + 4 = 7 adapters</text><rect x="314" y="34" width="64" height="22" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="346" y="49" fill="var(--ink)" font-size="9.5" text-anchor="middle">App 1</text><rect x="314" y="64" width="64" height="22" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="346" y="79" fill="var(--ink)" font-size="9.5" text-anchor="middle">App 2</text><rect x="314" y="94" width="64" height="22" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="346" y="109" fill="var(--ink)" font-size="9.5" text-anchor="middle">App 3</text><rect x="418" y="34" width="52" height="82" rx="7" fill="var(--accent)"/><text x="444" y="79" fill="var(--on-accent)" font-size="12" font-weight="700" text-anchor="middle">MCP</text><rect x="508" y="28" width="68" height="19" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="542" y="41" fill="var(--ink)" font-size="9" text-anchor="middle">Service 1</text><rect x="508" y="52" width="68" height="19" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="542" y="65" fill="var(--ink)" font-size="9" text-anchor="middle">Service 2</text><rect x="508" y="76" width="68" height="19" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="542" y="89" fill="var(--ink)" font-size="9" text-anchor="middle">Service 3</text><rect x="508" y="100" width="68" height="19" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="542" y="113" fill="var(--ink)" font-size="9" text-anchor="middle">Service 4</text><path d="M378 45 H418 M378 75 H418 M378 105 H418 M470 38 H508 M470 62 H508 M470 86 H508 M470 110 H508" stroke="var(--accent)" stroke-width="1.5"/><line x1="16" y1="136" x2="584" y2="136" stroke="var(--line)" stroke-dasharray="3 3"/><text x="300" y="155" fill="var(--ink)" font-size="11.5" font-weight="700" text-anchor="middle">Three MCP roles and three capability primitives (poetry book example)</text><rect x="18" y="174" width="70" height="46" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="53" y="201" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">User</text><path d="M90 197 H118" stroke="var(--accent)" stroke-width="1.6"/><path d="M112 193 L119 197 L112 201" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="122" y="164" width="174" height="66" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="209" y="182" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">MCP Host (e.g. desktop app)</text><text x="209" y="197" fill="var(--muted)" font-size="9" text-anchor="middle">UI, model, context &amp; policy</text><rect x="148" y="203" width="122" height="20" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="209" y="216" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Embedded MCP Client</text><path d="M298 197 H344" stroke="var(--accent)" stroke-width="1.8"/><path d="M338 192 L346 197 L338 202" fill="none" stroke="var(--accent)" stroke-width="1.8"/><text x="321" y="189" fill="var(--muted)" font-size="8.5" text-anchor="middle">Protocol</text><rect x="348" y="164" width="234" height="66" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="465" y="182" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">MCP Server (capability provider)</text><rect x="358" y="192" width="68" height="28" rx="4" fill="var(--accent)"/><text x="392" y="210" fill="var(--on-accent)" font-size="9.5" font-weight="600" text-anchor="middle">Tools</text><rect x="432" y="192" width="70" height="28" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="467" y="210" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Resources</text><rect x="508" y="192" width="64" height="28" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="540" y="210" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Prompts</text></svg></div>
<p class="l6-figure-caption">Figure 1 · How MCP turns M×N wiring into standard adapters, plus Host / Client / Server roles (teaching schematic, PDF pages 87–90).</p>

## 2. What do the three roles each do?

| Role | Responsibility |
| --- | --- |
| **Host** | User-facing application (e.g. Claude Desktop, IDE) managing the model, connections, context and permission policy |
| **Client** | Protocol component inside the host speaking to one specific server |
| **Server** | Exposes tools, resources and prompt templates, backed by its own databases or APIs |

Remember: model weights never open network connections directly — the host/client communicates on their behalf. Connecting 5 MCP servers does not mean you have 5 autonomous agents.

## 3. Three primitives: Tools, Resources and Prompts

Using the slides’ **poetry-book recommendation** server for a teddy bear:

- **Tools (callable actions)**: `find` (look up a title) or `recommend` (suggest new books).
- **Resources (readable data)**: the user’s authorised personal book collection or top-books list, read by the host into context.
- **Prompts (reusable templates)**: workflow shortcuts such as “recommend based on the teddy bear’s taste”.

Keep boundaries clear: a Resource is not “another side-effecting tool”, and a server-provided Prompt gains no higher instruction privilege than host rules; actual control depends on the client and protocol version.

## 4. What does standardisation NOT solve? (Compatibility ≠ Trust)

Just as a USB-C plug does not make a random USB stick safe to plug in, MCP does **not** automatically solve:

- **Tool-description quality**: writing and evaluating clear docstrings still matters just as much.
- **Trust and least privilege**: authentication, source review, least-privilege scopes, input/output checks and auditing remain essential.
- **Secret and data boundaries**: never hand backend secrets to the model or stuff them into ordinary tool returns; treat all remote output as untrusted external data and send out only authorised fields.

This page explains roles conceptually — no real server is installed, no account is touched, and slide snippets are not promised to run unchanged on current SDKs.

## 5. MCP vs Function Calling vs A2A

The three sit on separate layers rather than competing:

- **Function calling**: how the **model** emits a structured call request.
- **MCP**: how the **host app** connects to external tools and data providers (translating MCP tools into function-calling schemas for the model).
- **A2A (Agent2Agent)**: covered on the [harness page](l6-harness.html), coordinating task delegation **between agents**.

## Check your understanding

<details><summary>Does attaching an MCP server automatically add an autonomous AI agent?</summary><p>No. An MCP server can simply be a stateless query or data service with no LLM or autonomous loop inside.</p></details>
<details><summary>If a remote service follows the MCP standard strictly, is it automatically trustworthy?</summary><p>No. Protocol compatibility only means speaking the same wire format; provenance review, authentication, least privilege and confirmation gates are still required.</p></details>

Source: PDF pages 87–90; connector counts, USB-C analogy, architecture diagram and trust boundaries are teaching additions.
