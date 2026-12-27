---
slug: l5-hardware
title: "GPUs and units: fast arithmetic is not fast data movement"
collection: cme295
lecture: 5
lang: en
description: "Separate FLOPs, FLOP/s, capacity and bandwidth with intuitive analogies and a GPU memory-hierarchy diagram."
order: 20
kind: lesson
status: published
tags: [GPU, FLOPs, HBM, SRAM]
---

## 1. Why do LLMs depend on GPUs?

PDF pages 3–12. Open up a decoder-only Transformer and you see two layers stacked again and again: masked multi-head self-attention and the feed-forward network (FFN). Underneath, both layers are dominated by **massive matrix multiplications**.

Matrix multiplication has a natural gift for parallelism: every cell in the output matrix is the dot product of one row on the left with one column on the right, **independent of every other cell**, so thousands of entries can be computed at the same time. A CPU is like a few seasoned generalists built for branching logic; a GPU is like a factory with thousands of parallel workers plus specialised matrix-multiply units (such as Tensor Cores).

Still, a real model is not *only* matrix multiplication — normalisation (LayerNorm / RMSNorm), memory movement, inter-GPU communication and sampling all take time, so compute peaks alone never tell the whole story.

### Quick hand count: how many operations in one matrix product?

Suppose A is `2 × 3` and B is `3 × 2`, so C = AB is `2 × 2`. Each of the 4 output cells computes a length-3 dot product (3 multiplications + 2 additions):

- **Exact scalar count**: `4 × (3 + 2) = 20` operations.
- **Common performance estimate**: for an `m × k` times `k × n` product, people usually write roughly `2mnk` FLOPs (counting each multiply-add / FMA as 2 FLOPs and ignoring the one-fewer-addition boundary term), which gives `2 × 2 × 2 × 3 = 24` FLOPs here.

Different articles use either convention, so always state which count you are quoting.

## 2. Do not mix four hardware metrics

When reading a GPU datasheet, people often confuse *total work* with *speed*, or *capacity* with *bandwidth*. A delivery-truck analogy keeps all four separate:

| Metric | Common units | Delivery analogy | Question it answers |
| --- | --- | --- | --- |
| Compute work | FLOPs (lowercase s) | total kilometres to drive | how many floating-point operations the job requires |
| Compute throughput | FLOP/s (or uppercase FLOPS) | top speed of the truck | how many operations per second hardware can peak at or achieve |
| Memory capacity | bytes, GB, GiB | size of the warehouse | how much data fits in memory at once |
| Memory bandwidth | bytes/s, GB/s, TB/s | loading-dock transfer rate | how many bytes per second move from memory to compute |

Lowercase-s `FLOPs` (a count) and uppercase-S `FLOPS` (per second) are notoriously easy to mix up; `FLOP/s` is the clearest notation for speed. Quoted peak TFLOP/s also depends heavily on precision (FP32 / BF16 / FP8) and sparsity flags — **never treat one headline TFLOP/s number as the achieved speed of every operator**.

## 3. How large are the weights at minimum?

Start with the slides’ back-of-the-napkin calculation (PDF page 9): suppose a model has `100 billion` parameters stored in FP16 or BF16 (16 bits = 2 bytes per parameter).

```text
weight bytes = parameter count P × bytes per parameter
P = 100 × 10^9
2 bytes per parameter → 200 × 10^9 bytes = 200 GB ≈ 186.2645 GiB
```

Keep the two capacity units straight:

- **GB** is decimal: `1 GB = 10^9 bytes` (200,000,000,000 bytes = 200 GB).
- **GiB** is binary: `1 GiB = 2^30 = 1,073,741,824 bytes` (the same data is about 186.2645 GiB).

The slides show a high-end **NVIDIA H200 (141 GB HBM)**: even storing those 100B weights alone takes 200 GB, already more than 141 GB — and that **still excludes** training gradients, optimiser state and activations, as well as serving KV caches and temporary framework workspace.

So “the GPU holds more bytes than the weights” is only one necessary check, far from enough to run full training or high-concurrency serving.

## 4. HBM vs SRAM: big warehouse and small workbench

Inside a GPU, the central data-flow tension sits among three components: **HBM (High Bandwidth Memory)**, **SRAM (on-chip fast memory)** and **Compute Units**.

<div class="l5-figure-scroll"><svg viewBox="0 0 600 185" role="img" aria-label="GPU memory and compute hierarchy: roughly 100 GB HBM warehouse linked via roughly 1 TB/s bandwidth to roughly 100 MB on-chip SRAM workbench feeding roughly 1000 TFLOP/s compute units" style="width:100%;max-width:600px"><rect x="14" y="28" width="152" height="112" rx="10" fill="var(--soft)" stroke="var(--diagram-line)" stroke-width="1.5"/><text x="90" y="54" fill="var(--ink)" font-size="13" font-weight="700" text-anchor="middle">HBM (Warehouse)</text><text x="90" y="76" fill="var(--accent)" font-size="12" font-weight="600" text-anchor="middle">~100 GB capacity</text><text x="90" y="96" fill="var(--muted)" font-size="11" text-anchor="middle">Weights, KV &amp; large tables</text><text x="90" y="116" fill="var(--muted)" font-size="11" text-anchor="middle">Large, relatively slow</text><path d="M168 74 H238" stroke="var(--accent)" stroke-width="2"/><path d="M232 69 L240 74 L232 79" fill="none" stroke="var(--accent)" stroke-width="2"/><path d="M240 96 H170" stroke="var(--diagram-arrow)" stroke-width="1.8"/><path d="M176 91 L168 96 L176 101" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.8"/><text x="204" y="64" fill="var(--accent)" font-size="11" font-weight="600" text-anchor="middle">~1 TB/s</text><text x="204" y="113" fill="var(--muted)" font-size="10" text-anchor="middle">Transfer pipe</text><text x="204" y="126" fill="var(--muted)" font-size="10" text-anchor="middle">(bottleneck)</text><rect x="244" y="42" width="144" height="84" rx="10" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="316" y="68" fill="var(--ink)" font-size="13" font-weight="700" text-anchor="middle">SRAM (Workbench)</text><text x="316" y="88" fill="var(--accent)" font-size="12" font-weight="600" text-anchor="middle">~100 MB capacity</text><text x="316" y="108" fill="var(--muted)" font-size="11" text-anchor="middle">On-chip, very fast I/O</text><path d="M390 84 H444" stroke="var(--accent)" stroke-width="2"/><path d="M438 79 L446 84 L438 89" fill="none" stroke="var(--accent)" stroke-width="2"/><text x="417" y="73" fill="var(--muted)" font-size="10" text-anchor="middle">Fast feed</text><rect x="448" y="34" width="138" height="100" rx="10" fill="var(--accent)" stroke="var(--accent)" stroke-width="1.5"/><text x="517" y="62" fill="var(--on-accent)" font-size="13" font-weight="700" text-anchor="middle">Compute Units</text><text x="517" y="84" fill="var(--on-accent)" font-size="12" font-weight="600" text-anchor="middle">~1,000 TFLOP/s</text><text x="517" y="104" fill="var(--on-accent)" font-size="11" text-anchor="middle">Matrix multiply-add</text><text x="517" y="120" fill="var(--on-accent)" font-size="10" text-anchor="middle">Idles if data stalls</text><text x="300" y="168" fill="var(--muted)" font-size="11" text-anchor="middle">Slide orders of magnitude (NVIDIA H200 scale); SRAM is far too small for full large tables</text></svg></div>
<p class="l5-figure-caption">Figure 1 · GPU memory and compute hierarchy (teaching redraw matching PDF pages 16 and 100).</p>

Picture a high-speed kitchen:

- **HBM (High Bandwidth Memory)** is the **big warehouse** out back: around 100 GB (141 GB on H200), big enough for weights and large tensors. Despite “High Bandwidth” in its name (high relative to CPU RAM), moving data in and out of HBM is roughly an order of magnitude slower than on-chip memory (around TB/s).
- **SRAM** is the **small workbench** right next to the stove: on-chip and blazingly fast (tens of TB/s), yet tiny — around 100 MB in aggregate. Real GPUs further divide on-chip storage into registers, shared memory and caches; no single thread block owns the whole chip’s SRAM.
- **Compute Units** are the **ultra-fast chefs**: once ingredients sit on the workbench, they finish thousands of TFLOPs per second. If runners from the warehouse cannot keep up, the chefs stand around idle.

A core systems idea is therefore not trying to cram the warehouse onto the workbench, but **fetching smart batches, fusing multiple steps on the workbench, and making far fewer trips to HBM** — which leads straight to FlashAttention on the next page.

## 5. “Too slow” can mean completely different bottlenecks

When a model feels slow, four very different bottlenecks may be to blame:

1. **Compute-bound**: the compute units are already saturated doing arithmetic.
2. **Memory-bandwidth-bound**: the compute units spend most of their time waiting for HBM to deliver weights or KV.
3. **Communication-bound**: in multi-GPU runs, inter-GPU synchronisation of gradients or activations dominates.
4. **Queueing**: under high concurrency, requests simply wait in line before even reaching a GPU.

So the first rule of systems work is always **measure the bottleneck first**, then choose whether to fuse kernels, raise the batch size, shard across GPUs, or cut serial decoding steps. The GPU specs cited in the slides illustrate orders of magnitude only and are not a live product catalogue.

## Check your understanding

<details><summary>If GPU memory capacity doubles, does per-token generation speed necessarily double?</summary><p>No. Capacity decides how much fits; if the bottleneck is compute or memory bandwidth, extra capacity alone does not directly speed up each step (though it may allow a larger batch and raise overall throughput).</p></details>
<details><summary>With 200 GB of BF16 weights, can a 200 GB GPU train the full model directly?</summary><p>Usually not. Training also needs memory for activations (stored or recomputed), gradients, optimiser state and temporary communication/operator workspace, requiring far more than 200 GB.</p></details>

Source: PDF pages 3–12 and 100; the matrix count, kitchen/delivery analogies and GB/GiB conversion are teaching additions.
