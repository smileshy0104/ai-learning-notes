---
slug: l5-zero
title: "Data parallelism and ZeRO: sharding data and redundant state"
collection: cme295
lecture: 5
lang: en
description: "See what each GPU stores under DP and ZeRO-1/2/3 with a four-GPU layout diagram, and separate long-lived state from true peak memory."
order: 50
kind: lesson
status: published
tags: [Data parallelism, ZeRO, Sharding]
---

## 1. What does Data Parallelism (DP) actually split?

PDF pages 71–74. When a single GPU is too slow or cannot hold a large batch, the most direct multi-GPU strategy is **Data Parallelism (DP)**: split the batch of training samples evenly across GPUs so each GPU runs forward and backward on its own slice of data simultaneously.

Clear up one common misconception: DP does **not** mean “each GPU trains a separate model and we merge the answers at the end”. In synchronous DP every GPU maintains the **same model** — after computing local gradients, GPUs run a gradient reduction (such as All-Reduce averaging) and apply the identical global gradient so every replica starts the next step with identical weights.

Simple hand check: two GPUs each process the same number of valid samples, yielding local mean gradients `[2, 4]` and `[4, 0]`; averaging gives global gradient `[3, 2]`. Boundary note: if the two GPUs hold different numbers of valid tokens and the loss averages per token, you cannot blindly average the two means by dividing by 2 — you must weight by valid token counts.

## 2. ZeRO’s core insight: stop duplicating the same state on every GPU

Plain DP divides the data, yet creates massive **memory redundancy**: across 4 GPUs in synchronous DP, every GPU keeps a full identical copy of weights, gradients and Adam optimiser state. Under the previous page’s 16-byte budget, 4 GPUs store four identical 16 GB copies — three of them pure duplication!

**ZeRO (Zero Redundancy Optimizer)** asks an obvious question: **since all replicas maintain the same model, why not shard the weights, gradients and optimiser state so each GPU owns 1/D of them, and borrow the missing pieces on demand during computation?**

A student in class asked: “If parameters are sharded across GPUs, why is ZeRO still data parallelism rather than model parallelism?” The rule of thumb is crisp:

- **ZeRO (sharded data parallelism)**: each GPU still runs the **entire model’s forward and backward pass** on its own sub-batch; missing parameter shards are gathered temporarily and freed afterward. ZeRO manages **state redundancy and lifetime**.
- **Tensor parallelism (TP, model parallelism)**: splits matrix operations *inside* a layer so multiple GPUs cooperate on the **same example**.

Large training frameworks routinely combine ZeRO with TP and PP.

## 3. What do the three ZeRO stages each shard?

Keeping the previous page’s explicit assumptions — `2P` bytes of weights, `2P` bytes of gradients and `12P` bytes of optimiser-related state (4P FP32 master weights + 8P Adam `m` and `v`) across `D` GPUs in one DP group:

| Scheme | What is sharded? | Ideal long-lived state per GPU | Per GPU at P = 1B, D = 4 |
| --- | --- | --- | --- |
| Plain DP | Nothing (all replicated) | `2P + 2P + 12P` | 16 GB |
| ZeRO-1 | Optimiser state only (the largest block) | `2P + 2P + 12P / D` | 7 GB |
| ZeRO-2 | Optimiser state + gradients | `2P + (2P + 12P) / D` | 5.5 GB |
| ZeRO-3 | Optimiser + gradients + weights | `(2P + 2P + 12P) / D` | 4 GB |

<div class="l5-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="Per-GPU long-lived state across 4 GPUs for plain DP, ZeRO-1, ZeRO-2 and ZeRO-3: dropping from 16 GB to 7 GB, 5.5 GB and 4 GB per GPU" style="width:100%;max-width:600px"><text x="16" y="22" fill="var(--ink)" font-size="12" font-weight="700">1B parameters on 4 GPUs (D = 4): long-lived state stored on each GPU</text><text x="16" y="54" fill="var(--ink)" font-size="11" font-weight="700">Plain DP</text><rect x="92" y="38" width="44" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="114" y="54" fill="var(--ink)" font-size="10" text-anchor="middle">W 2</text><rect x="140" y="38" width="44" height="24" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="162" y="54" fill="var(--ink)" font-size="10" text-anchor="middle">G 2</text><rect x="188" y="38" width="264" height="24" rx="4" fill="var(--accent)"/><text x="320" y="54" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">Optimiser-related state 12 GB (replicated ×4)</text><text x="466" y="54" fill="var(--ink)" font-size="11" font-weight="700">16 GB / GPU</text><text x="16" y="96" fill="var(--ink)" font-size="11" font-weight="700">ZeRO-1</text><rect x="92" y="80" width="44" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="114" y="96" fill="var(--ink)" font-size="10" text-anchor="middle">W 2</text><rect x="140" y="80" width="44" height="24" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="162" y="96" fill="var(--ink)" font-size="10" text-anchor="middle">G 2</text><rect x="188" y="80" width="66" height="24" rx="4" fill="var(--accent)"/><text x="221" y="96" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">Opt 3</text><rect x="258" y="80" width="194" height="24" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="355" y="96" fill="var(--muted)" font-size="10" text-anchor="middle">Other 3/4 of Opt held on other 3 GPUs</text><text x="466" y="96" fill="var(--ink)" font-size="11" font-weight="700">7 GB / GPU</text><text x="16" y="138" fill="var(--ink)" font-size="11" font-weight="700">ZeRO-2</text><rect x="92" y="122" width="44" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="114" y="138" fill="var(--ink)" font-size="10" text-anchor="middle">W 2</text><rect x="140" y="122" width="16" height="24" rx="4" fill="var(--selected)" stroke="var(--accent)"/><rect x="160" y="122" width="66" height="24" rx="4" fill="var(--accent)"/><text x="193" y="138" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">Opt 3</text><rect x="230" y="122" width="222" height="24" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="341" y="138" fill="var(--muted)" font-size="10" text-anchor="middle">Only 0.5 GB grads kept; rest sent to owners</text><text x="466" y="138" fill="var(--ink)" font-size="11" font-weight="700">5.5 GB / GPU</text><text x="16" y="180" fill="var(--accent)" font-size="11" font-weight="700">ZeRO-3</text><rect x="92" y="164" width="16" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="112" y="164" width="16" height="24" rx="4" fill="var(--selected)" stroke="var(--accent)"/><rect x="132" y="164" width="66" height="24" rx="4" fill="var(--accent)"/><text x="165" y="180" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">Opt 3</text><rect x="202" y="164" width="250" height="24" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="327" y="180" fill="var(--muted)" font-size="10" text-anchor="middle">W(0.5)+G(0.5)+Opt(3); temp all-gather per layer</text><text x="466" y="180" fill="var(--accent)" font-size="11" font-weight="700">4 GB / GPU</text><text x="300" y="210" fill="var(--muted)" font-size="10" text-anchor="middle">W = weights, G = grads, Opt = optimiser-related state (GB); static state only, excluding activations &amp; peak buffers</text></svg></div>
<p class="l5-figure-caption">Figure 1 · Long-lived state per GPU under plain DP vs ZeRO-1/2/3 (teaching schematic, PDF pages 71–74).</p>

Click through the four stages below to see why sharding just the optimiser state (ZeRO-1) already slashes more than half of the 16 GB budget:

<!-- lab:l5-zero -->

Watch out for one misreading: **4 GB** under ZeRO-3 does **not** mean “the whole cluster needs only 4 GB”. The four GPUs together still hold `4 × 4 = 16 GB` of static state — ZeRO simply removes the fourfold duplication.

## 4. Why is 4 GB not the true memory peak?

The table counts only persistent static state. During an actual training step, several dynamic items sit on top:

- **Forward activations**: each GPU still computes and stores (or recomputes) activations for its own sub-batch.
- **Temporarily gathered full layers**: when ZeRO-3 executes layer L, it **All-Gathers** the remaining shards of layer L, uses them, and frees them; on the backward pass, **Reduce-Scatter** reduces gradients and leaves each GPU only the slice it updates.
- **Communication buckets, prefetch buffers and operator workspace**: to overlap communication with compute, frameworks prefetch the next layer’s shards early.

So ZeRO-3 neither means “this GPU only ever touches one quarter of the parameters”, nor “memory drops toward zero without bound as D grows”.

## 5. What does saving memory cost?

Deeper sharding requires more inter-GPU communication, synchronisation and scheduling. Over slow interconnects, frequent parameter all-gathers can hurt throughput. Yet as the lecture notes, when a model does not fit on one GPU at all, the real choice is between **not being able to train at all** and **paying communication overhead so it can run** — making it fit comes first.

Nor are DP/ZeRO, TP and PP mutually exclusive buttons. Production clusters often run TP over fast intra-node links (such as NVLink) and DP + ZeRO or PP across nodes, tuned to the model, cluster topology and measured budget.

## Check your understanding

<details><summary>Does ZeRO-1 shard the model weights across GPUs as well?</summary><p>No. ZeRO-1 shards only the bulky optimiser state; adding gradient sharding is ZeRO-2; permanently sharding weights (with on-demand gathering) is ZeRO-3.</p></details>
<details><summary>If ZeRO-3 calculates 4 GB per GPU for 1B parameters on 4 GPUs, is a 4 GB GPU enough to run training?</summary><p>No. 4 GB covers only ideal long-lived static state and omits activations, temporarily gathered full-layer parameters, communication buckets and operator workspace that drive peak memory.</p></details>

Source: PDF pages 71–74 and the classroom ZeRO Q&amp;A; the 16 GB budget and gradient vectors are teaching constructions.
