---
slug: l5-training-memory
title: "Training memory: what is stored besides the weights?"
collection: cme295
lecture: 5
lang: en
description: "Break down memory across initialisation, forward, backward and update with a mixed-precision Adam breakdown diagram."
order: 40
kind: lesson
status: published
tags: [Training memory, Adam, Activations]
---

## 1. Why can a 200 GB GPU not train 200 GB of weights?

PDF pages 64–70. Even with FlashAttention, a single GPU still runs out of memory (OOM) quickly during training. The reason is simple: **inference only reads weights on a forward pass, whereas training must compute, keep notes for backprop, and update every weight**.

Walk through one training loop to see the four buckets sitting in memory at once:

| Stage | Main storage added | What its size depends on |
| --- | --- | --- |
| 1. Initialisation | **Model weights** (parameters) | parameter count P, data type |
| 2. Forward pass | **Activations** and loss intermediates | layers, hidden size, batch size, sequence length |
| 3. Backward pass | **Gradients** and operator workspace | parameter scale, computation graph, kernel implementation |
| 4. Weight update | **Optimiser states** | optimiser algorithm (e.g. Adam) and state precision |

FlashAttention removes the huge `n × n` attention intermediates, but it does **not** automatically eliminate FFN activations, gradients or optimiser state.

## 2. Why does Adam need two extra parameter-sized arrays?

Plain SGD could subtract each gradient immediately. Modern LLMs mostly train with **Adam / AdamW** variants, which keep two “running histories” per parameter so each weight adapts its own direction and step size:

- **First moment `m` (momentum / direction)**: exponential moving average of past gradients to smooth out noisy steps.
- **Second moment `v` (scale / variance)**: exponential moving average of squared gradients so volatile parameters take smaller steps and steady ones take larger steps.

```text
m_t = β₁ m_{t−1} + (1 − β₁) g_t
v_t = β₂ v_{t−1} + (1 − β₂) g_t²
θ   ← θ − η · m̂_t / (√v̂_t + ε)
```

Key intuition: **`m` and `v` are not two single numbers — each is a full array with the exact same shape as `θ`!** If `θ` has `P` parameters, `m` holds `P` numbers and `v` holds `P` more. `m̂` and `v̂` are bias-corrected versions (often omitted in slide sketches), and AdamW adds decoupled weight decay.

## 3. A transparent mixed-precision budget (16 bytes / parameter)

To save memory while preserving numerical stability, mixed-precision training commonly runs forward/backward in BF16 while keeping master weights and Adam states in FP32 (4 bytes). Here is a **teaching budget with explicit assumptions**:

- **BF16 weights**: 2 bytes (12.5%)
- **BF16 gradients**: 2 bytes (12.5%)
- **FP32 master weights**: 4 bytes (25%, so tiny updates are not rounded away in low precision)
- **FP32 Adam `m` and `v`**: 4 bytes each, 8 bytes total (50%)

<div class="l5-figure-scroll"><svg viewBox="0 0 600 185" role="img" aria-label="16 bytes per parameter training state breakdown: BF16 weights 2 B (12.5%), BF16 gradients 2 B (12.5%), FP32 master weights 4 B (25%), FP32 Adam m and v 8 B (50%), plus dynamic activations scaling with batch and length" style="width:100%;max-width:600px"><text x="16" y="24" fill="var(--ink)" font-size="12" font-weight="700">Static training state (teaching mixed-precision setup: 16 bytes / param)</text><rect x="16" y="38" width="54" height="52" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="43" y="61" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Weights</text><text x="43" y="78" fill="var(--muted)" font-size="10" text-anchor="middle">2 B</text><rect x="74" y="38" width="54" height="52" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="101" y="61" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Grads</text><text x="101" y="78" fill="var(--muted)" font-size="10" text-anchor="middle">2 B</text><rect x="132" y="38" width="108" height="52" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="186" y="61" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">FP32 master</text><text x="186" y="78" fill="var(--accent)" font-size="10" text-anchor="middle">4 B (25%)</text><rect x="244" y="38" width="216" height="52" rx="6" fill="var(--accent)" stroke="var(--accent)"/><text x="352" y="61" fill="var(--on-accent)" font-size="12" font-weight="700" text-anchor="middle">FP32 Adam m + v</text><text x="352" y="78" fill="var(--on-accent)" font-size="10" text-anchor="middle">8 B (50% — half the state!)</text><text x="43" y="108" fill="var(--muted)" font-size="10" text-anchor="middle">12.5%</text><text x="101" y="108" fill="var(--muted)" font-size="10" text-anchor="middle">12.5%</text><text x="294" y="108" fill="var(--accent)" font-size="10" font-weight="600" text-anchor="middle">← 12 B (75%) often grouped as optimiser-related state →</text><rect x="472" y="38" width="112" height="52" rx="6" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="528" y="60" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">+ Activations</text><text x="528" y="77" fill="var(--muted)" font-size="10" text-anchor="middle">Scales with B, T</text><text x="300" y="140" fill="var(--ink)" font-size="11" text-anchor="middle">1B params → 16 GB state | 100B params → 1600 GB = 1.6 TB state (excluding activations)</text><text x="300" y="162" fill="var(--muted)" font-size="10" text-anchor="middle">Note: precision policies vary by framework; 16 bytes is a teaching assumption, not a universal constant</text></svg></div>
<p class="l5-figure-caption">Figure 1 · Breakdown of the 16-byte mixed-precision Adam state per parameter alongside dynamic activations (teaching schematic).</p>

```text
training state per parameter: 2 + 2 + 4 + 8 = 16 bytes (8× the 2-byte weights alone!)
P = 1 × 10^9   → 16 GB
P = 100 × 10^9 → 1600 GB = 1.6 TB
```

Now it is obvious why 200 GB of weights can demand over 1.6 TB of memory: **optimiser-related state (12 bytes) alone accounts for 75% of the static training state**. Keep the boundary in mind: some trainers omit FP32 master weights or keep FP32 gradients, so **16 bytes is not a universal constant for every training run** — always state the assumptions first.

## 4. Why do activations depend on batch size and sequence length?

The 16 bytes above depend only on parameter count `P`, regardless of how many examples you feed at once. During the forward pass, however, the model must save intermediate outputs (activations) so the backward pass can apply the chain rule.

One BF16 hidden-state tensor of shape `B × T × d` takes `2BTd` bytes. Plugging in `B = 2`, `T = 4096` and `d = 4096`:

```text
2 × 2 × 4096 × 4096 = 67,108,864 bytes = 64 MiB
```

That is **just one tensor in one layer**. Real Transformers retain multiple tensors per layer (attention, FFN, norms), so simply multiplying 64 MiB by the layer count does not give an exact peak; activation checkpointing, fusion, tensor lifetimes and parallelism all change what stays resident simultaneously.

Smaller micro-batches, activation recomputation, sharding and model parallelism each cut one kind of memory, at the price of extra compute, communication or lower throughput.

## 5. Gradient accumulation: four trips with a smaller tray

Suppose your GPU can only fit `2` examples per forward/backward pass (micro-batch = 2), yet you want each optimiser update to reflect `8` examples for stable training.

Split “collecting gradients” from “updating weights”: **run 4 micro-batch forward/backward passes of size 2, accumulate their gradients (with consistent loss scaling), and call the optimiser once after the 4th pass.** That yields an effective batch of `2 × 4 = 8`; paired with `2` data-parallel replicas, the global batch reaches `2 × 4 × 2 = 16`.

Boundary: gradient accumulation mainly shrinks **single-step activation memory** — it does **not** eliminate weights, gradients or optimiser state, and due to dropout, batch statistics or floating-point summation order it is not guaranteed to match a true large batch bit for bit.

## Check your understanding

<details><summary>Are m and v in Adam just two scalar numbers?</summary><p>No. Every parameter keeps its own first and second moments, so both m and v are full arrays the size of the entire parameter set.</p></details>
<details><summary>Can activation checkpointing directly remove the Adam optimiser state?</summary><p>No. Activation checkpointing targets forward intermediates kept for backprop; shrinking optimiser state requires measures like ZeRO sharding, lower-precision optimisers or a different algorithm.</p></details>

Source: PDF pages 63–70; the 16-byte mixed-precision budget, hidden-state size and accumulation example are teaching additions, not measured memory of a specific framework.
