---
slug: l5-flash
title: "FlashAttention: why online softmax needs no full score table"
collection: cme295
lecture: 5
lang: en
description: "Understand online softmax through a rescaling analogy and tiling diagram, work through the three-step hand calculation, and see why FlashAttention moves less data, recomputes on backward and stays mathematically exact."
order: 30
kind: lesson
status: published
tags: [FlashAttention, Online softmax, Tiling, Recompute]
---

## 1. Where does the big matrix live, and why is naive attention slow?

PDF pages 14–29. On the previous page we compared HBM to a big warehouse and SRAM to a small workbench. Now look at the three steps of one self-attention head:

```text
Q, K: n × d_k,  V: n × d_v
1) score table:  S = QKᵀ / √d_k        (shape n × n)
2) weight table: P = softmax(S + mask) (shape n × n)
3) output:       O = PV                (shape n × d_v)
```

The trouble sits in those two `n × n` intermediate tables, `S` and `P`, which blow up quadratically as `n²`:

- At `n = 4096`, one `n × n` table has `16,777,216` entries, or **32 MiB** at 2 bytes per entry.
- At `n = 32768`, one table jumps to **2 GiB** — and that is **one table for one head**, before multiplying by batch size and head count.

Because SRAM cannot hold a full `n × n` table, a naive (unfused) baseline makes repeated round trips to HBM: load `Q, K`, write `S` to HBM → read all of `S` back, compute softmax, write `P` to HBM → read all of `P` and `V` back to produce `O`. The fast chefs spend most of their time waiting on warehouse trips. (Real frameworks may already fuse parts locally; the slides use this naive baseline for contrast.)

<div class="l5-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="Naive attention vs FlashAttention: naive attention writes and reads n by n tables S and P through HBM, whereas FlashAttention tiles Q, K, V into SRAM, updates m, l, u online, and writes only final O back to HBM" style="width:100%;max-width:600px"><text x="16" y="22" fill="var(--ink)" font-size="12" font-weight="700">Naive path (unfused baseline): repeated HBM trips for n×n tables</text><rect x="16" y="34" width="76" height="44" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="54" y="53" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">Load Q, K</text><text x="54" y="69" fill="var(--muted)" font-size="10" text-anchor="middle">HBM</text><path d="M94 56 H116" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M111 52 L117 56 L111 60" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><rect x="120" y="34" width="114" height="44" rx="7" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="177" y="53" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">Write S (n×n)</text><text x="177" y="69" fill="var(--muted)" font-size="10" text-anchor="middle">Store &amp; reload HBM</text><path d="M236 56 H258" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M253 52 L259 56 L253 60" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><rect x="262" y="34" width="114" height="44" rx="7" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="319" y="53" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">Write P (n×n)</text><text x="319" y="69" fill="var(--muted)" font-size="10" text-anchor="middle">Store &amp; reload HBM</text><path d="M378 56 H400" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M395 52 L401 56 L395 60" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><rect x="404" y="34" width="84" height="44" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="446" y="53" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">Load V → O</text><text x="446" y="69" fill="var(--muted)" font-size="10" text-anchor="middle">HBM</text><path d="M490 56 H512" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M507 52 L513 56 L507 60" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><rect x="516" y="34" width="68" height="44" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="550" y="60" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Write O</text><line x1="16" y1="98" x2="584" y2="98" stroke="var(--line)" stroke-dasharray="3 3"/><text x="16" y="120" fill="var(--accent)" font-size="12" font-weight="700">FlashAttention (tiled &amp; fused): S and P stay on-chip, never written to HBM</text><rect x="16" y="134" width="112" height="58" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="72" y="158" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">Load Q, K, V tiles</text><text x="72" y="176" fill="var(--muted)" font-size="10" text-anchor="middle">HBM → SRAM</text><path d="M130 163 H160" stroke="var(--accent)" stroke-width="2"/><path d="M154 158 L162 163 L154 168" fill="none" stroke="var(--accent)" stroke-width="2"/><rect x="164" y="128" width="290" height="70" rx="9" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="309" y="150" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">On-chip SRAM loop (block by block)</text><text x="309" y="169" fill="var(--ink)" font-size="11" text-anchor="middle">Local scores → update (m, ℓ, u) → next K, V tile</text><text x="309" y="187" fill="var(--muted)" font-size="10" text-anchor="middle">Full n×n table never materialises in HBM</text><path d="M456 163 H486" stroke="var(--accent)" stroke-width="2"/><path d="M480 158 L488 163 L480 168" fill="none" stroke="var(--accent)" stroke-width="2"/><rect x="490" y="134" width="94" height="58" rx="8" fill="var(--accent)" stroke="var(--accent)"/><text x="537" y="158" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">Write final O</text><text x="537" y="176" fill="var(--on-accent)" font-size="10" text-anchor="middle">One HBM write</text></svg></div>
<p class="l5-figure-caption">Figure 1 · HBM round trips in naive attention vs FlashAttention (teaching redraw, PDF pages 20–57).</p>

## 2. Core insight: does softmax really need to store the whole row first?

PDF pages 30–39. Softmax looks like it requires finishing the whole row first because its denominator sums `exp(s_j)` across every key.

FlashAttention’s first insight is strikingly simple: **accumulate the numerator and denominator separately as items stream in, and divide once at the end.** For one query with scores `s₁, …, sₙ` and value vectors `v₁, …, vₙ`:

```text
O = [ Σ_i exp(s_i) v_i ] / [ Σ_i exp(s_i) ]
    └── numerator u (vector) ──┘   └─ denominator ℓ (scalar) ─┘
```

Each time a new `(s_i, v_i)` arrives, add `exp(s_i) v_i` to the **running numerator** and `exp(s_i)` to the **running denominator**. Dividing at the end gives the exact same weighted average without ever holding the entire row of scores or weights in memory. Every allowed key is still processed.

Check with easy numbers: `s = [0, ln 2, ln 4]` and `v = [2, 4, 8]`. Their unscaled exponential weights are `e⁰ = 1`, `e^(ln 2) = 2` and `e^(ln 4) = 4`:

```text
O = (1 × 2 + 2 × 4 + 4 × 8) / (1 + 2 + 4) = 42 / 7 = 6
```

## 3. Numerical trap: why `exp(s)` overflows, and the “unit-rescaling” fix

PDF pages 40–47. In real floating-point arithmetic, a single large score such as `s_i = 1000` makes `exp(1000)` overflow straight to `Infinity`.

Normally we prevent overflow by subtracting the row’s maximum `m`. Yet when streaming items one by one, we do not know the final maximum yet!

The intuition is **rescaling a ledger to a new unit**:

- Multiplying both numerator and denominator by the same positive constant `c` leaves the ratio `u / ℓ` unchanged.
- Keep a **running maximum `m_t`** and record all accumulated terms on the scale `exp(−m_t)`:

```text
m_t = max(s₁, …, s_t)
ℓ_t = Σ_{i ≤ t} exp(s_i − m_t)
u_t = Σ_{i ≤ t} exp(s_i − m_t) v_i
O_t = u_t / ℓ_t
```

When a new score `s_new` arrives and sets `m_new = max(m_old, s_new)`, the old totals sit on the old scale `exp(−m_old)` while the new term uses `exp(−m_new)`. Multiplying the old totals by the **rescaling factor `α = exp(m_old − m_new)`** converts both onto the exact same new scale:

```text
m_new = max(m_old, s_new)
α     = exp(m_old − m_new)            ← converts old scale to new scale (always ≤ 1, never overflows)
ℓ_new = α · ℓ_old + exp(s_new − m_new)
u_new = α · u_old + exp(s_new − m_new) · v_new
```

In class, a student asked whether `exp(−m)` itself would underflow to 0. The key detail is that we **never compute `exp(−m)` directly**: we subtract inside the exponent (`s_new − m_new` and `m_old − m_new`), so every exponent is `≤ 0` and its exponential stays safely in `(0, 1]`.

### Step-by-step hand calculation (`s = [0, ln 2, ln 4]`, `v = [2, 4, 8]`)

- **Step 1 (`s₁ = 0, v₁ = 2`)**: running max `m₁ = 0`; initialise `ℓ₁ = 1`, `u₁ = 2` (so `u₁ / ℓ₁ = 2`).
- **Step 2 (`s₂ = ln 2, v₂ = 4`)**: new max `m₂ = ln 2`, factor `α = exp(0 − ln 2) = 0.5`. Rescale old totals and add: `ℓ₂ = 0.5 × 1 + 1 = 1.5`, `u₂ = 0.5 × 2 + 1 × 4 = 5` (so `u₂ / ℓ₂ = 3.3333`).
- **Step 3 (`s₃ = ln 4, v₃ = 8`)**: new max `m₃ = ln 4`, factor `α = exp(ln 2 − ln 4) = 0.5`. Rescale again: `ℓ₃ = 0.5 × 1.5 + 1 = 1.75`, `u₃ = 0.5 × 5 + 1 × 8 = 10.5`. Finally `O = 10.5 / 1.75 = 6`.

Try toggling “all scores +1000” in the lab below: even when `m` exceeds `1000`, the stable algorithm never evaluates `exp(1000)` and still lands on `6`:

<!-- lab:l5-online -->

Implementation boundary: the first item can initialise `m = s₁, ℓ = 1, u = v₁` directly. A fully masked row cannot compute `−∞ − (−∞)` (which yields `NaN`), so real kernels handle that boundary explicitly.

## 4. From one element to GPU tiling

Processing one key at a time wastes GPU parallelism. Real FlashAttention splits `Q, K, V` into **tiles (blocks)** sized to fit in SRAM:

<div class="flow"><span class="chip">read a small Q, K, V tile from HBM</span><span class="arrow">→</span><span class="chip">on-chip scores and rescaled merge</span><span class="arrow">→ next tile →</span><span class="chip">write final O</span></div>

Each tile computes its local max and local `ℓ, u`, then merges into the running totals using the exact same rescaling rule. It **greatly cuts HBM traffic**; it does not eliminate HBM or cram the entire `n × n` matrix into SRAM, and tile sizes remain bounded by on-chip resources, scheduling and precision.

## 5. Counter-intuitive speed-up: why recomputation speeds up the backward pass

PDF pages 58–60. Training’s backward pass needs attention quantities to compute gradients. Intuitively, saving forward results should be faster than computing them twice — so why does FlashAttention discard `S` and `P` on the forward pass and **recompute them on the fly** during backward?

Because **moving data costs far more than arithmetic**: writing and re-reading gigabytes of `S` and `P` through HBM takes far longer than saving tiny per-row statistics (such as maxima and normalisation factors) and rebuilding tiles inside SRAM during the backward pass. Spending a little extra compute to slash HBM traffic finishes much sooner overall.

Slide 60 gives one historical benchmark snapshot:

| Metric | Standard attention | FlashAttention | Direction |
| --- | --- | --- | --- |
| Compute | 66.6 GFLOPs | 75.2 GFLOPs | More FLOPs (backward recompute) |
| HBM traffic | 40.3 GB | 4.4 GB | Roughly 9× less movement |
| Runtime | 41.7 ms | 7.3 ms | About 5.71× faster |

These numbers reflect one historical setup, not a promise for every sequence length, precision or GPU. The trade targets large, easily rebuilt intermediates — it does not mean recomputing every operator is faster; it shares intuition with general activation checkpointing, though scope and implementation differ.

## 6. What does “exact” mean here?

FlashAttention is called *exact* because it **does not** approximate attention with sparse windows or low-rank projections: in real-valued mathematics the output is identical to standard dense attention. Under finite floating-point precision, tiling changes summation order and can cause tiny rounding differences, so bitwise identity is not guaranteed.

Dense attention’s arithmetic still grows as `n²`. FlashAttention removes the large intermediate tables and cuts IO rather than making dense attention linear in sequence length. Later versions — FlashAttention 2, 3 (Hopper) and 4 (Blackwell) — build on this same core with hardware-specific scheduling and pipelining.

## Check your understanding

<details><summary>When the running max m grows, why must both numerator u and denominator ℓ be multiplied by α?</summary><p>Both were recorded on the old exp(−m_old) scale and must move to the new exp(−m_new) scale together. Rescaling only one side, or only the new term, mixes different scales and gives the wrong result.</p></details>
<details><summary>Without storing the full n×n weight table, are distant keys ignored?</summary><p>No. Every unmasked key still participates; the difference is accumulating into (m, ℓ, u) tile by tile instead of materialising the entire table in HBM.</p></details>

Source: PDF pages 13–62; the three-element walk-through, rescaling analogy and memory conversions are teaching additions.
