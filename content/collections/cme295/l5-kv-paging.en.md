---
slug: l5-kv-paging
title: "KV cache and paging: no recomputation, no wasted space"
collection: cme295
lecture: 5
lang: en
description: "Use an OS virtual-memory paging analogy and a block-table diagram to explain KV cache sizing, three kinds of caching and PagedAttention."
order: 80
kind: lesson
status: published
tags: [KV Cache, PagedAttention, Prefix caching]
---

## 1. Why can past K and V be cached (while old Q is not)?

PDF pages 104–109. Autoregressive decoding produces one new token per step. In a causal decoder, **already-computed prefix positions can never see future tokens** — so as long as weights, positions and prefix stay fixed, each past token’s per-layer K and V never change!

Storing them in a **KV Cache** lets each decode step compute `Q, K, V` for **only the 1 new position**, then attend from the new `Q` over the cached historical `K, V`, avoiding re-projecting the whole prefix every single step.

Two common beginner questions:

- **Why skip caching old Q?** Old positions already produced their outputs; future positions query past `K` and `V` using their *own* new `Q`, never needing old queries again.
- **Does a KV cache make long contexts free?** No! Even without recomputing projections, every decode step still reads all allowed historical `K, V` from HBM to compute dot products and weighted sums, so longer context still costs more bandwidth and compute.

## 2. How much memory does the KV cache consume?

For a simplified model with an equal-length batch and matching K/V dimensions:

```text
KV bytes = 2 × L × B × T × H_kv × d_h × b_elem
```

Every factor has a clear meaning: `2` for K and V, `L` layers, `B` active sequences, `T` cached length, `H_kv` **KV heads** (not query heads!), `d_h` head dimension, and `b_elem` bytes per element (2 for BF16). For varying sequence lengths, replace `B × T` with the sum of effective lengths.

Plug in typical numbers: `L = 32`, `B = 1`, `T = 4096`, `H_kv = 8`, `d_h = 128`, `b_elem = 2`:

```text
2 × 32 × 1 × 4096 × 8 × 128 × 2 = 536,870,912 bytes = 512 MiB
```

Raise concurrency to `B = 4` and the KV cache alone hits **2 GiB** — before paging slack, metadata or weights! Under high concurrency, memory is often exhausted by thousands of requests’ KV caches rather than by the weights.

## 3. Keep three kinds of “cache” separate

| Name | What is stored | Problem it solves |
| --- | --- | --- |
| Within-request KV cache | K/V of the prefix already computed for this generation | avoids recomputing the prefix at every decode step |
| Cross-request / multi-turn prefix cache | KV blocks of an exact matching prefix (e.g. shared system prompt or prior turns) | later requests reuse blocks and skip repeated prefill |
| Answer cache (response cache) | Complete final response text | a hit may skip running the model altogether |

The slides’ “cached input is ~1/10 the price” examples refer mainly to the **second kind (cross-request / multi-turn prefix caching)**, not to billing every internal decode-step KV lookup separately.

Prefix reuse requires an **exact match** on tokens, positions, model version and output-affecting settings — paraphrased text does not produce identical KV. Multi-tenant services must also enforce tenant isolation, invalidation and privacy so user A’s prefix cache can never leak to user B.

## 4. Why does naive contiguous reservation waste so much memory?

Suppose your serving API allows up to 2048 output tokens per request, yet when a prompt arrives you have no idea whether the model will stop after 30 tokens or run all the way to 2048.

If you reserve a **contiguous chunk** up front for the maximum length of every request, three distinct kinds of waste appear:

- **Reservation waste**: the answer stops at 50 tokens, leaving the huge reserved tail locked and unusable while the request runs.
- **External fragmentation**: requests of varying sizes arrive and finish, leaving scattered small holes that add up to plenty of free bytes yet cannot fit a new contiguous request.
- **Internal fragmentation**: even with fixed-size blocks, the partially filled tail of a request’s final block leaves a few unused slots.

## 5. PagedAttention: borrowing OS virtual-memory paging

PDF pages 111–120. Operating systems solved this exact problem decades ago — how to store growing data in RAM without demanding one giant contiguous slab — using **paging**!

**PagedAttention** cuts each request’s logical token positions into fixed-size blocks (say `B` tokens of KV per block) and divides physical memory into matching blocks. Each request keeps a compact **logical-to-physical block table**, physical blocks need not be adjacent, and the attention kernel fetches K/V through the table:

<div class="l5-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="Naive contiguous reservation vs PagedAttention: contiguous reservation leaves reservation waste and external holes, while PagedAttention maps logical blocks 0, 1, 2 to non-contiguous physical blocks 7, 2, 9 for immediate reuse" style="width:100%;max-width:600px"><text x="140" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Naive contiguous: waste &amp; fragmentation</text><rect x="16" y="36" width="248" height="46" rx="7" fill="var(--card)" stroke="var(--diagram-line)"/><rect x="20" y="40" width="54" height="38" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="47" y="63" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Prompt</text><rect x="78" y="40" width="58" height="38" rx="4" fill="var(--accent)"/><text x="107" y="63" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">Output</text><rect x="140" y="40" width="120" height="38" rx="4" fill="var(--soft)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="200" y="57" fill="var(--muted)" font-size="10" text-anchor="middle">Reserved for max len</text><text x="200" y="71" fill="var(--muted)" font-size="9" text-anchor="middle">Unusable (reservation waste)</text><rect x="16" y="96" width="248" height="46" rx="7" fill="var(--card)" stroke="var(--diagram-line)"/><rect x="20" y="100" width="66" height="38" rx="4" fill="var(--soft)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="53" y="123" fill="var(--muted)" font-size="10" text-anchor="middle">Small hole</text><rect x="90" y="100" width="96" height="38" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="138" y="123" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Req B (contig)</text><rect x="190" y="100" width="70" height="38" rx="4" fill="var(--soft)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="225" y="123" fill="var(--muted)" font-size="10" text-anchor="middle">Ext. frag.</text><text x="140" y="168" fill="var(--muted)" font-size="10" text-anchor="middle">New contiguous request cannot fit split holes</text><line x1="282" y1="28" x2="282" y2="196" stroke="var(--line)" stroke-dasharray="3 3"/><text x="442" y="20" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">PagedAttention: logical blocks → physical pool</text><rect x="298" y="40" width="74" height="32" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="335" y="60" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Logical 0</text><rect x="298" y="80" width="74" height="32" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="335" y="100" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Logical 1</text><rect x="298" y="120" width="74" height="32" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="335" y="140" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Logical 2</text><rect x="394" y="48" width="74" height="96" rx="7" fill="var(--card)" stroke="var(--accent)"/><text x="431" y="68" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">Block table</text><text x="431" y="88" fill="var(--ink)" font-size="10" text-anchor="middle">0 → Phys 7</text><text x="431" y="108" fill="var(--ink)" font-size="10" text-anchor="middle">1 → Phys 2</text><text x="431" y="128" fill="var(--ink)" font-size="10" text-anchor="middle">2 → Phys 9</text><path d="M372 56 H392 M372 96 H392 M372 136 H392" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M468 84 L496 116 M468 104 L496 56 M468 124 L496 154" stroke="var(--accent)" stroke-width="1.5"/><rect x="498" y="38" width="84" height="30" rx="5" fill="var(--accent)"/><text x="540" y="57" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">Physical 2</text><rect x="498" y="74" width="84" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="540" y="90" fill="var(--muted)" font-size="9" text-anchor="middle">Other req / free</text><rect x="498" y="104" width="84" height="30" rx="5" fill="var(--accent)"/><text x="540" y="123" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">Physical 7</text><rect x="498" y="140" width="84" height="30" rx="5" fill="var(--accent)"/><text x="540" y="159" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">Physical 9</text><text x="442" y="192" fill="var(--muted)" font-size="10" text-anchor="middle">Appends on demand; freed blocks return to the pool; waste limited to block tails</text></svg></div>
<p class="l5-figure-caption">Figure 1 · Fragmentation under naive contiguous reservation vs PagedAttention block-table mapping (teaching schematic, PDF pages 111–120).</p>

```text
One request: logical blocks 0, 1, 2 → physical blocks 7, 2, 9
Once physical block 2 is freed, it can be allocated to any other request immediately
```

Keep one distinction clear: **PagedAttention does not make attention sparse!** Logically, the new token still attends to every allowed historical token; only physical memory placement and addressing change.

Switch block sizes `4`, `8` and `16` below for three requests of lengths `[5, 9, 13]` (`27` effective tokens) to watch block-tail waste change:

<!-- lab:l5-paging -->

Cross-check: block size `4` allocates `[8, 12, 16]` (`36` slots, `9` wasted at tails); block size `8` allocates `[8, 16, 16]` (`40` slots, `13` wasted). One “token slot” holds that token’s full per-layer K/V tensors, not a single byte.

## 6. Are smaller blocks always better?

No — there is a clear engineering trade-off:

- **Too small**: less tail waste per request, but bigger block tables, more address-lookup overhead and fragmented GPU memory reads that can hurt kernel speed.
- **Too large**: low lookup overhead, but tail waste in every request’s final block grows back.

The slides cite `B = 16` as a typical order of magnitude, not a universal optimum for every backend. Paging unlocks far higher concurrency, yet **neither creates infinite memory nor shrinks the KV vectors themselves** — schedulers still manage concurrency limits, eviction and recomputation. Shrinking the KV data itself is the job of GQA and MLA on the next page.

## Check your understanding

<details><summary>Does turning on KV caching mean attention is no longer computed?</summary><p>No. KV caching avoids re-projecting the old prefix; each new token still reads historical K/V with its new Q to compute dot products, softmax and the weighted sum.</p></details>
<details><summary>Does PagedAttention automatically drop distant historical tokens?</summary><p>No. It only changes physical block layout and addressing; logical attention visibility is still decided solely by the model and causal mask.</p></details>

Source: PDF pages 103–120; the cache sizing, virtual-memory analogy, block-table comparison and fragmentation counts are teaching constructions.
