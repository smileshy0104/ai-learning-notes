---
slug: l5-mtp
title: "Distillation and MTP: cheaper drafts that stay close to the target"
collection: cme295
lecture: 5
lang: en
description: "Connect speculative decoding with knowledge distillation, compare separate drafts vs shared-backbone MTP in a diagram, and explain the joint-distribution boundary."
order: 110
kind: lesson
status: published
tags: [Distillation, MTP, Multi-token prediction]
---

## 1. A good draft is not just small — it must closely match the target

PDF pages 147–149. As the previous page showed, a tiny fast draft that keeps getting rejected wastes work and can actually slow decoding down.

How do we push the draft distribution `D` closer to the target `T`? The lecture turns to **knowledge distillation (as in DistillSpec)**: the target acts as a “teacher” supplying next-token soft probabilities `T` on a prefix, and the small draft learns to match them. On a fixed prefix, a common objective is forward KL divergence:

```text
KL(T ∥ D) = Σ_i T_i ln(T_i / D_i)
```

With a frozen teacher, its entropy is constant with respect to the student’s weights, so **minimising `KL(T ∥ D)` is equivalent to minimising cross-entropy against the teacher’s soft labels**.

Important contrast with [Lecture 4’s OPD](l4-opd.html): OPD used reverse `KL(student ∥ teacher)`, whereas here we use forward `KL(T ∥ D)`. “Distillation” does not fix one single KL direction, nor does the word alone tell you which model sampled the training prefixes.

## 2. Small numbers: better alignment raises acceptance

Take teacher `T = [0.75, 0.25]` and initial draft `D = [0.5, 0.5]`:

- **Cross-entropy**: `−(0.75 ln 0.5 + 0.25 ln 0.5) ≈ 0.693147`
- **Forward KL**: `0.75 ln(0.75 / 0.5) + 0.25 ln(0.25 / 0.5) ≈ 0.130812`
- **Speculative acceptance rate**: `min(0.75, 0.5) + min(0.25, 0.5) = 0.75`

When the student matches the teacher (`D = T`), `KL` drops to `0` and acceptance climbs to `1`! This illustrates the motivation; it does not prove that every single gradient step reducing loss raises acceptance monotonically on every prefix. Temperature, prefix coverage, draft architecture and hardware speed all matter too — and “quality” here first means **closeness to the target being accelerated**, not absolute task accuracy.

## 3. MTP (Multi-Token Prediction): can we drop the second model?

PDF pages 150–151. Deploying and maintaining a separate draft model adds memory and operational overhead. **MTP (Multi-Token Prediction)** tries another route: **keep one shared backbone and attach `k` prediction heads at the top to propose tokens `t+1, t+2, …, t+k` at once!**

<div class="l5-figure-scroll"><svg viewBox="0 0 600 205" role="img" aria-label="Separate draft model vs MTP: left runs a small draft LLM serially then verifies with target; right shares one backbone hidden state H across Head 1, Head 2, Head 3 to draft multiple steps and verify via the main head" style="width:100%;max-width:600px"><text x="142" y="22" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Separate Draft LLM (two models)</text><rect x="20" y="42" width="106" height="48" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="73" y="63" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Small Draft LLM</text><text x="73" y="79" fill="var(--muted)" font-size="10" text-anchor="middle">Serial k drafts</text><path d="M128 66 H156" stroke="var(--accent)" stroke-width="1.8"/><path d="M150 61 L158 66 L150 71" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="160" y="42" width="110" height="48" rx="7" fill="var(--accent)"/><text x="215" y="63" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">Large Target LLM</text><text x="215" y="79" fill="var(--on-accent)" font-size="10" text-anchor="middle">Parallel verify</text><text x="145" y="122" fill="var(--muted)" font-size="10" text-anchor="middle">Requires maintaining &amp; distilling a 2nd model</text><text x="145" y="140" fill="var(--muted)" font-size="10" text-anchor="middle">Draft can be tiny &amp; designed independently</text><line x1="290" y1="26" x2="290" y2="188" stroke="var(--line)" stroke-dasharray="3 3"/><text x="446" y="22" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">MTP (shared backbone + multi-heads)</text><rect x="308" y="60" width="96" height="66" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="356" y="88" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">Shared</text><text x="356" y="106" fill="var(--ink)" font-size="10" text-anchor="middle">Hidden H</text><path d="M406 76 L440 52 M406 93 H440 M406 110 L440 134" stroke="var(--accent)" stroke-width="1.6"/><rect x="444" y="38" width="138" height="28" rx="6" fill="var(--accent)"/><text x="513" y="56" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">Head 1 → t+1 (main/verify)</text><rect x="444" y="79" width="138" height="28" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="513" y="97" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Head 2 → t+2 (draft)</text><rect x="444" y="120" width="138" height="28" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="513" y="138" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Head 3 → t+3 (draft)</text><text x="446" y="176" fill="var(--muted)" font-size="10" text-anchor="middle">Extra heads draft in parallel; main head still verifies to preserve target</text></svg></div>
<p class="l5-figure-caption">Figure 1 · Separate draft model vs shared-backbone Multi-Token Prediction (teaching schematic, PDF pages 148–151).</p>

The slide depicts parallel linear heads conceptually (real designs such as DeepSeek-V3 may chain sequential modules for conditioning). If shared hidden state `H` has shape `B × T × d` and the `j`-th linear head `W_j` has shape `d × V`, then `logits_j` has shape `B × T × V` against labels shifted `j` steps ahead:

```text
Supplementary training loss: L = Σ_j λ_j CE(logits_j, shifted_target_j)
```

Heads may carry different weights `λ_j` and valid-position masks; boundary positions lacking future labels must be masked out, and ground-truth future tokens must never leak into inference inputs.

## 4. Crucial pitfall: multiple heads ≠ valid joint sampling

A beginner naturally asks: “If Head 1 predicts `t+1` and Head 2 predicts `t+2`, why not just emit both directly and skip verification?”

One tiny sentence reveals the catch: after “My teddy bear is”, Head 1 might sample either “very” or “not”. Predicting token 2 from the same prefix *without* knowing which word Head 1 actually picked can stitch together contradictory or misweighted pairs!

By the chain rule, the true autoregressive joint distribution requires token 2 to condition on the **actually sampled `y₁`**:

```text
P(y₁, y₂ | x) = P(y₁ | x) · P(y₂ | x, y₁)
```

Sampling parallel heads independently does **not** automatically equal the joint autoregressive distribution. That is why the slides use extra heads for **drafting** and the main head path for **verification and correction**; simply concatenating every head’s argmax is not lossless acceleration.

## 5. Trade-offs vs a separate draft model

- **Pros**: sharing the backbone removes a second model to serve and avoids duplicating prefix feature computation; training with MTP heads can also strengthen backbone representations beyond serving speed alone.
- **Cons**: extra heads add training/memory overhead and complicate inference scheduling, so real gains still require measurement.

“Same draft and target model” in the slides means self-drafting and self-verifying inside one model — not that parallel multi-step heads naturally match the standard next-token distribution without correction.

## Check your understanding

<details><summary>Since Head 2 already predicts two steps ahead, can we skip verification and concatenate its output directly?</summary><p>You can define such a generator, but it does not automatically preserve the original autoregressive joint distribution P(y₁, y₂ | x) = P(y₁ | x) P(y₂ | x, y₁); preserving the target distribution still needs verification and correction.</p></details>
<details><summary>If the distillation KL divergence is tiny, can we ignore the draft model’s own runtime cost?</summary><p>No. Real end-to-end speed-up requires all three together: a cheap draft, a high enough acceptance rate, and manageable verification and KV-rollback overhead.</p></details>

Source: PDF pages 147–151; the cross-entropy numbers, comparison diagram, tensor shapes and training loss are teaching additions, not a replica of one specific MTP codebase.
