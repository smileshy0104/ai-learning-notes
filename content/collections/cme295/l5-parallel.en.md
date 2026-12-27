---
slug: l5-parallel
title: "Model parallelism: what do TP, PP, CP and EP each split?"
collection: cme295
lecture: 5
lang: en
description: "Distinguish DP, TP, PP, CP and EP at a glance with a 5D overview diagram, a pipeline-bubble diagram and an FFN block hand calculation."
order: 60
kind: lesson
status: published
tags: [TP, PP, CP, EP, Distributed training]
---

## 1. One overview diagram for 5D parallelism

PDF pages 75–88. When data parallelism (DP) alone cannot fit the model or a very long sequence, we split the **model computation itself** across GPUs. Data parallelism plus four model-parallel axes are commonly called **5D Parallelism** — not a ranking of better vs worse algorithms, but five orthogonal ways to slice the work:

<div class="l5-figure-scroll"><svg viewBox="0 0 600 165" role="img" aria-label="5D parallelism overview: DP splits data batches, TP splits layer matrix width, PP splits model layers into stages, CP splits long sequence positions, and EP splits MoE experts" style="width:100%;max-width:600px"><text x="300" y="22" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">5D Parallelism: which axis does each method slice?</text><rect x="12" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="66" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">DP</text><text x="66" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">Data batch</text><text x="66" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">Different samples</text><text x="66" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">Sync grads / step</text><text x="66" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">(pairs with ZeRO)</text><rect x="129" y="38" width="108" height="108" rx="8" fill="var(--selected)" stroke="var(--accent)"/><text x="183" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">TP</text><text x="183" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">Layer width</text><text x="183" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">Split matrices/heads</text><text x="183" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">Comm every layer</text><text x="183" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">Needs fast intra-node</text><rect x="246" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="300" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">PP</text><text x="300" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">Model depth</text><text x="300" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">Layers across GPUs</text><text x="300" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">Pass acts / grads</text><text x="300" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">Watch for bubbles</text><rect x="363" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="417" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">CP</text><text x="417" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">Sequence length</text><text x="417" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">Split long contexts</text><text x="417" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">Ring-pass K/V</text><text x="417" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">Online-softmax merge</text><rect x="480" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="534" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">EP</text><text x="534" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">MoE experts</text><text x="534" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">Experts on GPUs</text><text x="534" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">All-to-all routing</text><text x="534" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">Sensitive to load</text></svg></div>
<p class="l5-figure-caption">Figure 1 · Overview of 5D parallelism (DP / TP / PP / CP / EP) (teaching schematic, PDF pages 75–88).</p>

## 2. Tensor parallelism (TP): split inside one layer

**Everyday analogy**: two accountants each tally half the columns of a giant ledger and add their subtotals at the end.

Look at a two-layer FFN where `X` is `T × d`, `A` is `d × f` and `B` is `f × d`:

```text
Original: Y = GELU(XA),  Z = YB
Column-then-row split:
  A = [A₁  A₂]     split by columns, each GPU holds d × (f/2)
  B = [B₁; B₂]     split by rows, each GPU holds (f/2) × d
  GPU 0 computes GELU(XA₁)B₁,  GPU 1 computes GELU(XA₂)B₂
  Sum once: Z = GELU(XA₁)B₁ + GELU(XA₂)B₂
```

Why is “column-split first, row-split second” so clean? Because `GELU` acts **elementwise**! Splitting `A` by columns keeps each GPU’s hidden channels independent, so both GPUs apply `GELU` locally with **zero communication in the middle**; only after multiplying by `B₁` and `B₂` do they run a **single** All-Reduce sum. Splitting `A` by rows instead would block moving the non-linear `GELU` across the matrix sum.

### Tiny algebra check

Take `X = [1, 2]`, `A` the `2 × 2` identity, and `B = [[1, 2], [3, 4]]` (temporarily replacing `GELU` with identity for arithmetic):

- Direct: `XB = [1×1 + 2×3, 1×2 + 2×4] = [7, 10]`.
- TP across 2 GPUs: GPU 0 uses column 1 of `A` → `[1]` × row 1 of `B` `[1, 2]` = `[1, 2]`; GPU 1 uses column 2 → `[2]` × row 2 `[3, 4]` = `[6, 8]`; summing gives `[1, 2] + [6, 8] = [7, 10]` — exact match! (This verifies block algebra only, not a full FFN.)

Multi-head attention works the same way: place different attention heads on different GPUs, compute independently, then sum after the output projection. Because communication happens **inside every layer**, TP relies heavily on fast intra-node interconnects (such as NVLink).

## 3. Pipeline parallelism (PP): layers as an assembly line

**Everyday analogy**: a car factory — station 1 builds the chassis (early layers), station 2 mounts the body (middle layers), station 3 paints (final layers).

PP places different layers on different GPUs: activations flow forward stage by stage, gradients flow backward stage by stage, and each stage retains its activations until the backward pass arrives.

The catch is the **pipeline bubble (idle wait)**: sending just `1` micro-batch leaves later GPUs waiting at start-up and earlier GPUs waiting for the backward pass. Splitting the batch into multiple **micro-batches** keeps the assembly line busy.

<div class="l5-figure-scroll"><svg viewBox="0 0 600 205" role="img" aria-label="Pipeline bubble comparison with p=4 stages: m=1 micro-batch gives only 25% utilisation with large idle bubbles, while m=4 fills 16 of 28 slots for roughly 57.14% utilisation" style="width:100%;max-width:600px"><text x="16" y="20" fill="var(--ink)" font-size="12" font-weight="700">Simplified forward-only pipeline (p = 4 stages): m = 1 vs m = 4 time slots</text><text x="16" y="42" fill="var(--muted)" font-size="11" font-weight="600">m = 1 (4/16 = 25% busy; mostly idle bubbles)</text><text x="16" y="66" fill="var(--ink)" font-size="10">GPU 0</text><rect x="64" y="52" width="44" height="20" rx="4" fill="var(--accent)"/><text x="86" y="66" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><rect x="112" y="52" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="160" y="52" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="208" y="52" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><text x="16" y="92" fill="var(--ink)" font-size="10">GPU 1</text><rect x="64" y="78" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="112" y="78" width="44" height="20" rx="4" fill="var(--accent)"/><text x="134" y="92" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><rect x="160" y="78" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="208" y="78" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><text x="16" y="118" fill="var(--ink)" font-size="10">GPU 2</text><rect x="64" y="104" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="112" y="104" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="160" y="104" width="44" height="20" rx="4" fill="var(--accent)"/><text x="182" y="118" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><rect x="208" y="104" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><text x="16" y="144" fill="var(--ink)" font-size="10">GPU 3</text><rect x="64" y="130" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="112" y="130" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="160" y="130" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="208" y="130" width="44" height="20" rx="4" fill="var(--accent)"/><text x="230" y="144" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><text x="290" y="42" fill="var(--accent)" font-size="11" font-weight="600">m = 4 (16/28 ≈ 57.14% busy; much smaller bubble)</text><rect x="290" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="309" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="331" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="350" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="372" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="391" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="413" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><rect x="454" y="52" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="495" y="52" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="536" y="52" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="290" y="78" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="331" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="350" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="372" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="391" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="413" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="454" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="473" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><rect x="495" y="78" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="536" y="78" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="290" y="104" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="331" y="104" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="372" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="391" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="413" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="454" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="473" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="495" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="514" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><rect x="536" y="104" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="290" y="130" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="331" y="130" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="372" y="130" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="413" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="454" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="473" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="495" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="514" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="536" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="555" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><text x="300" y="176" fill="var(--muted)" font-size="10" text-anchor="middle">Solid = active compute, dashed = idle bubble; more micro-batches amortise fill &amp; drain time</text><text x="300" y="194" fill="var(--muted)" font-size="10" text-anchor="middle">Ideal forward model: utilisation = m / (m + p − 1); for p = 4, m = 16 reaches 84.21%</text></svg></div>
<p class="l5-figure-caption">Figure 2 · Idle bubbles in pipeline parallelism (simplified forward-only model, PDF pages 77–78).</p>

In this simplified forward-only model with `p` equal stages and `m` micro-batches, finishing takes `m + p − 1` slots for utilisation `m / (m + p − 1)`. With `p = 4`: `m = 1` yields `25%`, `m = 4` about `57.14%`, and `m = 16` about `84.21%`. Real training schedules (such as 1F1B) also balance backward passes, activation memory and uneven stage times.

## 4. Context parallelism (CP): pass K/V blocks around a ring

**Everyday analogy**: a 100,000-word book too long for one GPU is split across GPUs A and B. Each GPU keeps its own chunk of queries fixed and passes K/V cards around to its neighbour.

With two chunks (as in Ring Attention):
1. Round 1: GPU A scores `Q_A` against `K_A / V_A`; GPU B scores `Q_B` against `K_B / V_B`.
2. Swap K/V blocks.
3. Round 2: GPU A scores `Q_A` against `K_B / V_B`; GPU B scores `Q_B` against `K_A / V_A`.

**Critical pitfall**: **you cannot softmax each block independently and average the outputs!** Each block has a different maximum and softmax denominator, so you must merge blocks with the exact **online-softmax rescaling statistics** from FlashAttention. The causal mask must also stay intact so earlier positions never peek at future tokens. CP spreads long-context memory and compute; it does not break the document into independent samples or eliminate dense attention’s total FLOPs.

## 5. Expert parallelism (EP): tokens travel to specialists

**Everyday analogy**: hospital triage — a router sends each patient (token) to the specialist clinic (expert FFN) it needs instead of putting every clinic in one room.

In a Mixture-of-Experts (MoE) model, different expert FFNs sit on different GPUs. After attention, the router chooses each token’s experts, an **All-to-All Dispatch** sends tokens to those GPUs to compute their FFN, and **Combine** returns results to their original logical positions.

Shared attention can still use other parallel axes. Common EP bottlenecks include **expert load imbalance / hotspots** (many tokens piling onto one GPU while others wait) and All-to-All communication cost. For MoE models, total parameter count alone tells you neither active parameters per step nor real throughput.

## 6. Combining axes: GPU counts multiply, not add

Teaching topology: `DP = 2`, `TP = 2`, `PP = 2` along three independent axes require **`2 × 2 × 2 = 8` GPUs**, not `2 + 2 + 2 = 6`! When adding EP or CP, check whether they reuse existing communication groups rather than blindly multiplying every number again.

Why not parallelise endlessly? More GPUs split work into smaller pieces, lowering utilisation while raising pipeline imbalance and communication waits. Measure cost in **total GPU-hours to finish the job**, not just shorter single-step wall-clock time.

## Check your understanding

<details><summary>What is the essential difference between placing different attention heads on different GPUs vs different layers on different GPUs?</summary><p>Splitting heads is tensor parallelism (TP) inside each layer, requiring frequent intra-layer communication and high-bandwidth interconnects; splitting layers is pipeline parallelism (PP), passing activations and gradients only at stage boundaries while managing pipeline bubbles.</p></details>
<details><summary>In context parallelism (CP), can each block’s local attention outputs simply be averaged?</summary><p>No. Each block has a different softmax maximum and denominator; you must merge running maxima, denominators and numerators via online-softmax rescaling to recover exact global attention.</p></details>

Source: PDF pages 75–88; the block-algebra check, 5D overview and ideal pipeline-bubble model are teaching additions.
