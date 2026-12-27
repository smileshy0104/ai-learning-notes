---
slug: l5-review
title: "Lecture 5 review: find the bottleneck, then pick the optimisation"
collection: cme295
lecture: 5
lang: en
description: "Tie Lecture 5 together with a fit-vs-fast matrix, a slow-request diagnosis checklist, nine worked self-test questions and a transcript-correction table."
order: 120
kind: lesson
status: published
tags: [Review, LLM Systems, Bottleneck]
---

## 1. Back to the two opening questions: every method in one table

PDF pages 152–156. After a dense systems lecture, the easiest mistake is lumping every technique together. Placing all of them back under the two opening questions makes every role clear:

| Method | How does it “make it fit”? | How does it “make it fast”? | Key boundary to remember |
| --- | --- | --- | --- |
| FlashAttention | never writes the full n×n attention table to HBM | slashes HBM read/write traffic | does not remove dense attention’s n² arithmetic |
| ZeRO (1 / 2 / 3) | shards long-lived training state across GPUs | enables larger models or larger effective batches | adds communication; activations and temp gathers still peak |
| DP / TP / PP / CP / EP | spreads state, layers, length or experts along 5 axes | runs more compute in parallel across GPUs | bounded by interconnects, load balance and bubbles |
| KV Cache | uses extra memory to store past K and V | avoids re-projecting old prefixes at decode | reading long historical KV still costs bandwidth and compute |
| PagedAttention | removes reservation waste and external fragmentation | raises cache utilisation and concurrent capacity | adds block-table overhead and tail waste; does not compress KV |
| GQA / MLA | stores fewer KV heads or one compact latent | moves fewer KV bytes per decode step | architectural change requiring matching design and training |
| Speculative decoding / MTP | not mainly about shrinking memory | yields multiple tokens from one parallel target check | depends on draft cost, acceptance rate and rollback overhead |

Not every method directly cuts TTFT — some mainly accelerate decode (TPOT) and others mainly lift concurrent throughput. Real user experience also depends heavily on queueing and tail latency.

## 2. Hearing “the model is slow / OOM”: diagnosis order

<div class="flow"><span class="chip">1. Scope (train vs serve)</span><span class="arrow">→</span><span class="chip">2. Symptom (OOM / TTFT / TPOT / throughput)</span><span class="arrow">→</span><span class="chip">3. Bottleneck (memory / bandwidth / compute / comm / queue)</span><span class="arrow">→</span><span class="chip">4. Apples-to-apples benchmark</span></div>

Before changing kernels or cluster flags, answer these 6 questions first:

1. **Training or serving?** Single request or high-concurrency traffic?
2. **What is the actual symptom?** Out of memory (OOM), high TTFT, high TPOT, or low overall throughput?
3. **What is the workload shape?** Input/output lengths, effective batch, precision and model architecture (MHA/GQA/MLA/MoE)?
4. **Who is using the memory?** Weights, Adam training state, activations, or KV cache?
5. **Where is time waiting?** Saturated compute, HBM bandwidth, inter-GPU communication, or queueing?
6. **Is the before/after comparison fair?** Same output quality, same sampling settings (temperature / top-p) and same load?

Match the fix to the symptom: if latency comes from queueing, a faster attention kernel will not clear the line; if weights plus Adam state exceed memory, PagedAttention will not save training.

## 3. Hand-calculation self-test (9 questions)

Work each one out on paper first, then open the answer:

<details><summary>1. 100 billion parameters at 2 bytes each — how much memory do weights alone take?</summary><p>200 GB, about 186.2645 GiB (1 GB = 10⁹ bytes, 1 GiB = 2³⁰ bytes); excludes training state, activations and inference KV cache.</p></details>
<details><summary>2. Scores s = [0, ln 2, ln 4] and values v = [2, 4, 8] — what is the attention output? Does adding 1000 change it?</summary><p>Exponential weight ratios are 1 : 2 : 4, giving (1×2 + 2×4 + 4×8) / (1+2+4) = 42 / 7 = 6. Adding 1000 to every score leaves the result unchanged, and stable online softmax keeps running max m and rescaling α so it still computes 6 without overflowing.</p></details>
<details><summary>3. Does FlashAttention skip unimportant query–key pairs?</summary><p>No. It is exact attention that cuts intermediate materialisation and HBM IO; under standard dense attention every unmasked pair still participates.</p></details>
<details><summary>4. Under 16 bytes of training state per parameter (2P weights + 2P grads + 12P optimiser-related state), P = 1B and 4 GPUs, what is long-lived state per GPU for ZeRO-1 and ZeRO-3?</summary><p>ZeRO-1 gives 2 + 2 + 12/4 = 7 GB; ZeRO-3 gives 16/4 = 4 GB. Both count ideal static state only, excluding activations, temporary all-gathered layers and workspace peaks.</p></details>
<details><summary>5. TTFT = 0.5 s, 11 output tokens and TPOT = 0.03 s — what is TTLT?</summary><p>0.5 + (11 − 1) × 0.03 = 0.8 s. Token 1 is already included in TTFT, so do not multiply by 11 full intervals.</p></details>
<details><summary>6. C = 100 TFLOP/s, W = 1 TB/s and I = 10 FLOPs/byte — what is the roofline bound and which region is it in?</summary><p>min(100, 1 × 10) = 10 TFLOP/s, in the memory-bound region (I &lt; 100); this is an optimistic ceiling, and measurements can be lower.</p></details>
<details><summary>7. Going from 24 KV heads to 2 with GQA — can you say “total model memory drops by 91.67%”?</summary><p>No. 91.67% (1 − 2/24) applies specifically to the KV cache under equal other dimensions, not total GPU memory or total runtime.</p></details>
<details><summary>8. In speculative decoding, is resampling straight from the target T after a rejection correct?</summary><p>Generally no. The accepted branch already allocated part of the mass, so resampling from T over-allocates over-proposed tokens; you must sample from the normalised positive residual max(T − D, 0).</p></details>
<details><summary>9. Why are parallel MTP heads not automatically equivalent to the standard autoregressive model?</summary><p>Parallel future heads condition only on the old prefix rather than the actually sampled previous token, so they need not match the joint distribution P(y₁, y₂ | x) = P(y₁ | x) P(y₂ | x, y₁) without verification/correction or an explicitly different generation definition.</p></details>

## 4. Subtitle errors and spoken simplifications

When reading the raw transcript or re-watching the lecture, keep these corrections in mind:

| Subtitle or spoken phrasing | Accurate reading |
| --- | --- |
| 0 / 0 redundancy optimizer | ZeRO / Zero Redundancy Optimizer |
| image A / multi-attention | MHA / MQA depending on context |
| Laura | LoRA |
| multi-latent attention | standard full name for MLA is Multi-head Latent Attention |
| artificial in analysis | Artificial Analysis (inference benchmark aggregator) |
| “no HBM reads or writes” | fewer HBM reads/writes for large intermediates; input Q/K/V and final output O still move |
| “causal mask multiplies by a triangular matrix” | mask sets future logits to −∞ before softmax, not multiplying logits by 0 |
| “setting underflow to 0 is completely fine” | extreme underflow avoids NaN, yet finite-precision rounding differences remain; not bitwise identical |
| “next token for free” | when all drafts are accepted, one extra distribution from the verified pass is reused; sampling and scheduling still cost time |

## 5. Paper leads and scope

This lecture connects FlashAttention (Dao et al., 2022), ZeRO (Rajbhandari et al., 2019), Megatron-LM, GPipe, Ring Attention, GShard, PagedAttention (Kwon et al., 2023), DeepSeek-V2’s MLA, Speculative Sampling (Chen et al., 2023), DistillSpec and Multi-Token Prediction (Gloeckle et al., 2024).

These notes focus on systems intuition and boundaries rather than CUDA kernel code, production cluster configs or guaranteed speed-ups; hardware specs and API prices reflect the slide snapshot. Real engineering always relies on **profiling and correctness regression**, never on copying a headline speed-up number.
