---
slug: l6-caching
title: "Caching and cost: keep stable prefixes first"
collection: cme295
lecture: 6
lang: en
description: "Use a prefix-ordering diagram and a 10-request 64.8%-savings calculation to show why front-loading fixed tool definitions unlocks prompt caching, plus TTL and memory boundaries."
order: 80
kind: lesson
status: published
tags: [Prompt caching, Prefix, Cost]
---

## 1. Tool definitions are long — do we pay full price every turn?

PDF pages 91–101. Detailed schemas and docstrings make tools reliable, yet bloat every prompt. Paying full prefill cost for thousands of identical tool tokens on every query quickly gets expensive.

The solution applies [Lecture 5’s cross-request prefix KV cache](l5-kv-paging.html) (**Prompt Caching**): whenever consecutive requests start with identical leading tokens, the server reuses cached KV blocks at roughly an order-of-magnitude lower read price (10–40× in the slide-date pricing snapshot). This reuses **prefix computation**, not full answers — each request still generates a fresh output.

## 2. Why does block order decide whether caching hits?

Prefix caching follows one strict rule: **matching starts at token 1 and stops at the very first differing token!**

Suppose every request has three blocks: **fixed tool definitions (`T`)**, **per-minute dynamic time/IP context (`C`)**, and a **changing user prompt (`U`)**. Compare the two layouts below:

<div class="l6-figure-scroll"><svg viewBox="0 0 600 205" role="img" aria-label="Prefix caching order comparison: top puts dynamic prompt first so Request 1 and 2 diverge immediately and miss caching on identical tools; bottom puts fixed tools first so Request 2 hits the cached T prefix" style="width:100%;max-width:600px"><text x="16" y="20" fill="var(--muted)" font-size="11.5" font-weight="700">Unfavourable order: dynamic text first → diverges on block 1, tools miss cache</text><text x="16" y="48" fill="var(--ink)" font-size="10" font-weight="600">Req 1</text><rect x="64" y="32" width="150" height="24" rx="5" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="139" y="48" fill="var(--muted)" font-size="10" text-anchor="middle">Dynamic query U1</text><rect x="218" y="32" width="210" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="323" y="48" fill="var(--ink)" font-size="10" text-anchor="middle">Fixed tools T (identical, yet missed!)</text><rect x="432" y="32" width="144" height="24" rx="5" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="504" y="48" fill="var(--muted)" font-size="10" text-anchor="middle">Dynamic time C1</text><text x="16" y="80" fill="var(--ink)" font-size="10" font-weight="600">Req 2</text><rect x="64" y="64" width="150" height="24" rx="5" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="139" y="80" fill="var(--muted)" font-size="10" text-anchor="middle">Dynamic query U2 (diff!)</text><rect x="218" y="64" width="210" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="323" y="80" fill="var(--ink)" font-size="10" text-anchor="middle">Fixed tools T (recomputed!)</text><rect x="432" y="64" width="144" height="24" rx="5" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="504" y="80" fill="var(--muted)" font-size="10" text-anchor="middle">Dynamic time C2</text><line x1="16" y1="102" x2="584" y2="102" stroke="var(--line)" stroke-dasharray="3 3"/><text x="16" y="122" fill="var(--accent)" font-size="11.5" font-weight="700">Recommended order: fixed prefix first → Req 2 hits &amp; reuses cached KV for T</text><text x="16" y="148" fill="var(--ink)" font-size="10" font-weight="600">Req 1</text><rect x="64" y="132" width="234" height="24" rx="5" fill="var(--accent)"/><text x="181" y="148" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">Fixed tools &amp; rules T (cached)</text><rect x="302" y="132" width="128" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="366" y="148" fill="var(--ink)" font-size="10" text-anchor="middle">Dynamic time C1</text><rect x="434" y="132" width="142" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="505" y="148" fill="var(--ink)" font-size="10" text-anchor="middle">User query U1</text><text x="16" y="180" fill="var(--ink)" font-size="10" font-weight="600">Req 2</text><rect x="64" y="164" width="234" height="24" rx="5" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="181" y="180" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">Fixed tools &amp; rules T (cache HIT ✓)</text><rect x="302" y="164" width="128" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="366" y="180" fill="var(--ink)" font-size="10" text-anchor="middle">Dynamic time C2</text><rect x="434" y="164" width="142" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="505" y="180" fill="var(--ink)" font-size="10" text-anchor="middle">User query U2</text></svg></div>
<p class="l6-figure-caption">Figure 1 · Prefix-caching order: front-loading fixed parts lets consecutive requests hit the shared KV prefix (teaching schematic, PDF pages 96–101).</p>

Engineering caveat: reorder only while **preserving message roles and security boundaries** — never disguise untrusted user input as a system instruction just to chase cache hits, and check how your API serialises tool schemas.

Toggle all three orderings in the lab below to watch putting `C` or `U` first drop the shared prefix straight to zero:

<!-- lab:l6-prefix -->

## 3. Work out the savings under stated assumptions

Assume **800 fixed prefix tokens** + **200 dynamic tokens** across **10 requests**, normal input at `2` currency units per million tokens, cache hits at `0.2` (1/10), first prefix billed normally and no separate write fee:

```text
Uncached: 10 × 1000 × 2 / 10^6 = 0.02000
Cached:   first fixed 800×2 + 9 hits 9×800×0.2 + 10 dynamic 10×200×2 (÷ 10^6)
        = 0.00160 + 0.00144 + 0.00400 = 0.00704
Saving:   (0.02000 − 0.00704) / 0.02000 = 64.8%
```

Notice: **a 10× cheaper cache read does not cut the total bill 10× (here it saves 64.8%)!** First-write cold starts, dynamic inputs, output tokens, backend services, routing and any cache-write charges do not receive the 1/10 read rate. The slides’ 10–40× gap compares cached reads against normal input reads only.

## 4. TTL, writes and cache invalidation

- **TTL = Time To Live** (correcting the transcript’s “time to leave”). After TTL expires (e.g. 5 minutes or 1 hour), the prefix leaves cache.
- Editing tool descriptions, switching models or changing config causes a miss — though descriptions change rarely compared with hundreds of requests per minute.
- Some providers charge cache-write fees or enforce a minimum prefix length; verify real billing rules.
- If dynamic tool routing changes prefixes often, grouping common tool sets can help — yet **never stuff irrelevant or over-privileged tools into context just for cache hits**; correctness and isolation always win.

## 5. Caching is not long-term memory

Do not conflate prompt caching with “the model remembers me”:
- **Prompt caching** is low-level compute reuse keyed on exact leading tokens; an unused cached KV entry never makes the model “recall” anything automatically.
- **Long-term memory** is application-level persistent storage retrieved back into context when needed, independent of whether any KV cache has expired.

## Check your understanding

<details><summary>If fixed tool definitions sit after a changing user query, will identical tool text still hit prefix caching?</summary><p>Usually no under standard prefix caching. Prefix matching stops at the first differing token, so an identical middle block is not part of a shared prefix.</p></details>
<details><summary>If cached reads are 10× cheaper, does the total bill drop 10×?</summary><p>No. Cold-start writes, dynamic inputs, output tokens and external services do not share that 10× discount.</p></details>

Source: PDF pages 91–101; ordering diagram, token blocks and 64.8% calculation are teaching examples under explicit assumptions, not live API quotes.
