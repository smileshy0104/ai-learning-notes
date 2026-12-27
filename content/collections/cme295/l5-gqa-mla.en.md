---
slug: l5-gqa-mla
title: "GQA and MLA: fewer KV vectors, and shorter ones"
collection: cme295
lecture: 5
lang: en
description: "Separate head sharing (MHA/GQA/MQA) from latent compression (MLA) with a side-by-side schematic, worked low-dim arithmetic and RoPE caveats."
order: 90
kind: lesson
status: published
tags: [GQA, MQA, MLA, Low rank]
---

## 1. Paging tidies placement — can we shrink the KV data itself?

PDF pages 121–137. PagedAttention packs KV blocks neatly, yet every token still carries a wide stack of K and V vectors. The natural next question is: **can we make the stored KV data itself both fewer and shorter?**

Two architectural families attack different dimensions:

- **GQA (Grouped-Query Attention)**: multiple query heads **share** one K/V group, cutting the **number of vectors** (like sharing one reference book per group instead of buying one per person).
- **MLA (Multi-head Latent Attention)**: compresses all heads’ K and V into **one compact shared latent `c_t`** in the cache, cutting **vector length** (storing one dense cheat-sheet instead of a whole shelf of books, expanding only when needed).

Keep one classroom caveat in mind: PagedAttention combines cleanly with either, whereas **GQA and MLA are usually alternative architectural choices rather than three switches you stack blindly** — always check the specific model design.

## 2. GQA: groups of queries share K/V

With `H_q` query heads and `H_kv` key/value groups (`H_q` usually divisible by `H_kv`):

| Architecture | KV heads `H_kv` | Sharing pattern |
| --- | --- | --- |
| MHA (Multi-Head Attention) | `H_kv = H_q` | one dedicated K/V pair per query head |
| GQA (Grouped-Query Attention) | `1 < H_kv < H_q` | each group of query heads shares one K/V pair |
| MQA (Multi-Query Attention) | `H_kv = 1` | all query heads share a single K/V pair |

Do not misread this as deleting query heads down to `H_kv`! Every query head still keeps its own query projection; it simply reads from shared K/V.

<div class="l5-figure-scroll"><svg viewBox="0 0 600 245" role="img" aria-label="Top: MHA 4Q to 4KV, GQA 4Q sharing 2KV, MQA 4Q sharing 1KV; bottom: MLA projects h_t via W_down into one small cached latent c_t, then expands via W_upK and W_upV into distinct per-head K and V" style="width:100%;max-width:600px"><text x="16" y="20" fill="var(--ink)" font-size="12" font-weight="700">1) Fewer KV vectors: MHA vs GQA vs MQA (shown with 4 query heads)</text><rect x="16" y="32" width="176" height="84" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="104" y="49" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">MHA (4 Q → 4 KV)</text><rect x="28" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="44" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q1</text><rect x="68" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="84" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q2</text><rect x="108" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="124" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q3</text><rect x="148" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="164" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q4</text><rect x="28" y="90" width="32" height="18" rx="4" fill="var(--accent)"/><text x="44" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV1</text><rect x="68" y="90" width="32" height="18" rx="4" fill="var(--accent)"/><text x="84" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV2</text><rect x="108" y="90" width="32" height="18" rx="4" fill="var(--accent)"/><text x="124" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV3</text><rect x="148" y="90" width="32" height="18" rx="4" fill="var(--accent)"/><text x="164" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV4</text><path d="M44 76 V90 M84 76 V90 M124 76 V90 M164 76 V90" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="212" y="32" width="176" height="84" rx="8" fill="var(--selected)" stroke="var(--accent)"/><text x="300" y="49" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">GQA (4 Q → 2 KV)</text><rect x="224" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="240" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q1</text><rect x="264" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="280" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q2</text><rect x="304" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="320" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q3</text><rect x="344" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="360" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q4</text><rect x="242" y="90" width="38" height="18" rx="4" fill="var(--accent)"/><text x="261" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV1</text><rect x="322" y="90" width="38" height="18" rx="4" fill="var(--accent)"/><text x="341" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV2</text><path d="M240 76 L256 90 M280 76 L266 90 M320 76 L336 90 M360 76 L346 90" stroke="var(--accent)" stroke-width="1.4"/><rect x="408" y="32" width="176" height="84" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="496" y="49" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">MQA (4 Q → 1 KV)</text><rect x="420" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="436" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q1</text><rect x="460" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="476" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q2</text><rect x="500" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="516" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q3</text><rect x="540" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="556" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q4</text><rect x="474" y="90" width="44" height="18" rx="4" fill="var(--accent)"/><text x="496" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV1</text><path d="M436 76 L488 90 M476 76 L493 90 M516 76 L499 90 M556 76 L504 90" stroke="var(--diagram-arrow)" stroke-width="1.3"/><line x1="16" y1="130" x2="584" y2="130" stroke="var(--line)" stroke-dasharray="3 3"/><text x="16" y="150" fill="var(--accent)" font-size="12" font-weight="700">2) Shorter KV vectors: MLA (cache only one compact shared latent c_t)</text><rect x="16" y="164" width="90" height="54" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="61" y="187" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Hidden h_t</text><text x="61" y="204" fill="var(--muted)" font-size="10" text-anchor="middle">d_model dim</text><path d="M108 191 H158" stroke="var(--accent)" stroke-width="1.8"/><path d="M152 186 L160 191 L152 196" fill="none" stroke="var(--accent)" stroke-width="1.8"/><text x="133" y="182" fill="var(--muted)" font-size="9" text-anchor="middle">W_down</text><rect x="162" y="160" width="144" height="62" rx="8" fill="var(--accent)"/><text x="234" y="183" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">Cached latent c_t</text><text x="234" y="201" fill="var(--on-accent)" font-size="10" text-anchor="middle">Only d_c dim (shared)</text><text x="234" y="215" fill="var(--on-accent)" font-size="9" text-anchor="middle">Store just this vector!</text><path d="M308 179 H364 M308 203 H364" stroke="var(--accent)" stroke-width="1.6"/><path d="M358 175 L365 179 L358 183 M358 199 L365 203 L358 207" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="336" y="172" fill="var(--muted)" font-size="9" text-anchor="middle">W_upK</text><text x="336" y="217" fill="var(--muted)" font-size="9" text-anchor="middle">W_upV</text><rect x="368" y="162" width="216" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="476" y="179" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Expand k_t per head (or absorb into q)</text><rect x="368" y="194" width="216" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="476" y="211" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Expand v_t per head (distinct per head)</text></svg></div>
<p class="l5-figure-caption">Figure 1 · Head sharing (MHA / GQA / MQA) and latent compression (MLA simplified content branch) (teaching redraw, PDF pages 122–134).</p>

With equal layers, sequence length, head dimension and precision, KV cache size scales strictly by `H_kv / H_q`:

- The slides cite Qwen3.8-Flash-Next: `H_q = 24` and `H_kv = 2`, retaining `2 / 24 = 1 / 12` and saving **91.6667%** of the KV cache! That 91.6667% applies specifically to **KV storage**, not total GPU memory or total inference runtime.
- Returning to the previous page’s 32-layer, 4096-token BF16 example (with `H_q = 32`): MHA takes **2 GiB**, GQA (`H_kv = 8`) drops to **512 MiB**, and MQA (`H_kv = 1`) drops to **64 MiB** (KV only, excluding paging slack).

## 3. Can a pretrained MHA model be merged into GQA for free?

Do not assume it is lossless! Sharing K/V alters expressive capacity and normally requires training with GQA from the start or uptraining/fine-tuning after merging. Nor is MQA universally “unusable” — the right `H_kv` is a trade-off among quality, speed and capacity usually chosen by ablation studies.

## 4. MLA: all heads share one compact latent

MLA stands for **Multi-head Latent Attention** (the slides and speech sometimes drop “head”). Since every head’s K and V stem from the same hidden vector `h_t`, MLA first compresses `h_t` into one tiny shared latent `c_t`, caches **only `c_t`**, and expands per-head K and V through dedicated up-projections when needed.

Here is the **simplified content branch** in column-vector convention:

```text
h_t   : d_model × 1          (token hidden state)
W_down: d_c × d_model        (down-projection into compact d_c dim)
c_t   = W_down h_t : d_c × 1 (shared latent stored in KV cache)
W_upK : (H_q d_k) × d_c      (per-head K up-projection)
W_upV : (H_q d_v) × d_c      (per-head V up-projection)
k_t   = W_upK c_t,  v_t = W_upV c_t
```

Although every head and both K and V share `c_t`, each head has its own `W_upK` and `W_upV`, so **the expanded K and V remain distinct across heads**.

## 5. Tiny hand calculation: one latent producing distinct K and V

Take 2D hidden state `h = [1, 2]ᵀ` and `W_down = [1, 1]`, yielding scalar latent `c = 1×1 + 1×2 = 3`. The cache stores **only the single number `3`**!

When attention runs, take `W_upK = [1, 2]ᵀ` and `W_upV = [2, −1]ᵀ`:

```text
Expanded K: k = W_upK · c = [1, 2]ᵀ × 3 = [3, 6]ᵀ
Expanded V: v = W_upV · c = [2, −1]ᵀ × 3 = [6, −3]ᵀ
```

This shows how one compact latent can generate different K and V vectors; it does **not** prove arbitrary K/V vectors can be compressed losslessly into one dimension — MLA’s low-dimensional bottleneck is a learned architectural constraint, not a general lossless zip algorithm.

Ignoring the positional branch, conventional caching stores `H_q (d_k + d_v)` numbers per token while MLA’s content branch stores `d_c`. Real MLA (as in DeepSeek-V2) also carries a small extra positional cache, so `d_c` alone is not the full model formula.

## 6. Why matrix absorption cannot ignore RoPE

You might wonder: if decoding must multiply every cached `c_t` by `W_upK` at every step, would that not be slow?

MLA uses a neat linear-algebra trick called **matrix absorption**: for an unrotated content term, transpose rules give

```text
qᵀ (W_upK c) = (W_upKᵀ q)ᵀ c
```

So you multiply `W_upKᵀ` into the **single** new query `q` once, then dot it directly with cached short latents `c` — never materialising expanded historical K!

Once **RoPE (Rotary Position Embedding)** inserts position-dependent rotations between `q` and `k`, however, naive absorption breaks. DeepSeek-style MLA therefore uses **decoupled RoPE**, separating a small positional vector from the compressed content latent. Do not mistake full MLA for “just two linear layers”.

Finally, note the class connection to [LoRA](l3-lora.html): both use low-rank down/up projections, yet LoRA factorises **weight updates during fine-tuning**, whereas MLA compresses **per-token KV cache representations** — different goals and different objects.

## Check your understanding

<details><summary>If GQA cuts 24 KV heads down to 2 and saves 92%, do total weights and total GPU memory also shrink by 92%?</summary><p>No. That percentage applies only to the KV cache under equal other dimensions, excluding query projections, FFN weights, embeddings, activations and workspace.</p></details>
<details><summary>Because MLA shares one latent c_t across heads, do all attention heads end up with identical K and V?</summary><p>No. Each head keeps its own up-projection matrices W_upK and W_upV; sharing the compressed code c_t does not force the expanded per-head representations to be identical.</p></details>

Source: PDF pages 121–137; capacity conversions, analogies, schematic diagram and low-dim hand calculation are teaching additions. Model specs reflect the slide snapshot.
