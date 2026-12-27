---
slug: l5-latency-roofline
title: "Inference bottlenecks: prefill, decode and the roofline"
collection: cme295
lecture: 5
lang: en
description: "Break down TTFT, TPOT and TTLT on a request timeline, plot the roofline model, and see why token-by-token decoding is often bandwidth-bound."
order: 70
kind: lesson
status: published
tags: [Prefill, Decode, TTFT, Roofline]
---

## 1. 10,000 input tokens vs 10,000 output tokens are completely different jobs

PDF pages 89–96 contrast two teddy-bear prompts:

- **Case A**: `10,000` input tokens describing a teddy bear, asking for a `10`-token summary.
- **Case B**: `10` input tokens (“Generate a story for my teddy bear to fall asleep”), asking for a `10,000`-token bedtime story.

Which usually finishes faster? **Case A is typically much faster!** LLM inference splits into two very different phases:

- **Prefill (processing the prompt)**: all `10,000` input tokens are known up front, so the GPU processes them **in parallel** (still applying the causal mask so no position peeks ahead) via big matrix multiplications to build KV states and emit the first token.
- **Decode (generating the answer)**: autoregressive generation must go **one token at a time** — until token 100 is sampled, token 101 cannot even start, forcing nearly ten thousand serial rounds for `10,000` output tokens.

Length alone still does not guarantee which wins in every deployment: queueing, long-context attention, batch size and hardware all affect wall-clock latency.

## 2. Three latency metrics on one timeline

The slides group the initial computation for the first token into prefill, splitting one request cleanly into three parts:

```text
TTFT = T_queue + T_prefill              (Time To First Token)
TTLT ≈ TTFT + (O − 1) × TPOT            (Time To Last Token)
```

Here `O` is the number of output tokens and **TPOT (Time Per Output Token)** is the average interval between successive tokens after the first (for `O = 1` there are no later intervals, so dividing by `O − 1` does not apply).

<div class="l5-figure-scroll"><svg viewBox="0 0 600 175" role="img" aria-label="Request latency timeline: 0.10 s queue plus 0.40 s prefill gives 0.50 s TTFT for token 1, then 10 TPOT intervals of 0.03 s produce tokens 2 to 11 for 0.80 s TTLT" style="width:100%;max-width:600px"><text x="16" y="22" fill="var(--ink)" font-size="12" font-weight="700">Request latency timeline (teaching example: O = 11 output tokens)</text><rect x="16" y="42" width="66" height="42" rx="6" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="49" y="60" fill="var(--muted)" font-size="11" font-weight="600" text-anchor="middle">Queue</text><text x="49" y="75" fill="var(--muted)" font-size="10" text-anchor="middle">0.10 s</text><rect x="86" y="42" width="166" height="42" rx="6" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="169" y="60" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">Prefill (parallel prompt)</text><text x="169" y="75" fill="var(--ink)" font-size="10" text-anchor="middle">0.40 s → emits token 1</text><rect x="256" y="42" width="328" height="42" rx="6" fill="var(--accent)"/><text x="420" y="60" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">Decode (serial generation of 10 more tokens)</text><text x="420" y="75" fill="var(--on-accent)" font-size="10" text-anchor="middle">10 × 0.03 s = 0.30 s (1 TPOT per step)</text><path d="M16 102 H252" stroke="var(--accent)" stroke-width="1.8"/><path d="M16 96 V108 M252 96 V108" stroke="var(--accent)" stroke-width="1.8"/><text x="134" y="120" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">TTFT = 0.50 s</text><path d="M256 102 H584" stroke="var(--diagram-arrow)" stroke-width="1.8"/><path d="M256 96 V108 M584 96 V108" stroke="var(--diagram-arrow)" stroke-width="1.8"/><text x="420" y="120" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">(11 − 1) × TPOT = 0.30 s</text><path d="M16 140 H584" stroke="var(--ink)" stroke-width="1.5"/><path d="M16 134 V146 M584 134 V146" stroke="var(--ink)" stroke-width="1.5"/><text x="300" y="162" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Total TTLT = 0.50 + 0.30 = 0.80 s (at 101 output tokens, holding rates fixed → TTLT = 3.50 s)</text></svg></div>
<p class="l5-figure-caption">Figure 1 · Request latency timeline linking Queue, Prefill and Decode to TTFT, TPOT and TTLT (teaching schematic, PDF pages 92–93).</p>

The lecture highlights a practical infra insight: **infrastructure teams watch TTFT and TPOT closely** rather than judging health from TTLT alone, because TTLT depends heavily on how long the model reasons or how long a story the user asked for. Platforms may also differ in whether they include network overhead, streaming buffers or hidden reasoning tokens — unify measurement conventions first, because the first visible character is not always the model’s internal token 1.

## 3. System throughput is not per-request latency

Batching many users together raises total tokens per second across the GPU (system throughput), yet waiting to form batches can make an individual user’s TTFT worse. Report **system throughput, per-request TTFT, TPOT and tail latency (such as P99)** together instead of a single “tokens/s”.

The slides also show API pricing snapshots where output tokens cost roughly 5× input tokens and cached inputs drop to roughly 1/10. That reflects the extra serving cost of serial decoding, but pricing also reflects product strategy — **do not treat 5× or 10× as a law of physics or invert prices into FLOPs**.

## 4. The roofline model: spot memory-bound vs compute-bound at a glance

PDF pages 97–102 introduce the classic **roofline model** to diagnose whether an operator is limited by arithmetic capacity or memory bandwidth.

Start with **arithmetic intensity `I`**: think of it as **how many operations the chefs perform for every 1 byte fetched from the warehouse**.

```text
F: total floating-point operations (FLOPs)
M: total bytes moved across the memory hierarchy under study
I = F / M: arithmetic intensity (FLOPs / byte)
C: peak compute throughput (FLOP/s)
W: memory bandwidth (bytes/s)

reachable throughput ≤ min(C, W × I)
ideal runtime ≥ max(F / C, M / W)
```

Plotting intensity `I` on the horizontal axis and reachable throughput on the vertical axis draws the characteristic “ramp + flat roof” curve:

<div class="l5-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="Roofline chart with C = 100 TFLOP/s and W = 1 TB/s, ridge point at I = 100 FLOPs/byte; I = 10 sits on the bandwidth slope at 10 TFLOP/s and I = 200 sits on the compute roof at 100 TFLOP/s" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Roofline model schematic (teaching GPU: C = 100 TFLOP/s, W = 1 TB/s)</text><rect x="76" y="36" width="234" height="134" fill="var(--soft)" opacity="0.65"/><rect x="310" y="36" width="254" height="134" fill="var(--selected)" opacity="0.45"/><line x1="76" y1="170" x2="564" y2="170" stroke="var(--ink)" stroke-width="1.5"/><line x1="76" y1="170" x2="76" y2="34" stroke="var(--ink)" stroke-width="1.5"/><line x1="310" y1="56" x2="310" y2="170" stroke="var(--muted)" stroke-dasharray="4 3"/><polyline points="76,170 310,56 558,56" fill="none" stroke="var(--accent)" stroke-width="3"/><circle cx="100" cy="158" r="5" fill="var(--accent)"/><circle cx="310" cy="56" r="5.5" fill="var(--ink)"/><circle cx="480" cy="56" r="5" fill="var(--accent)"/><text x="172" y="68" fill="var(--muted)" font-size="11" font-weight="700" text-anchor="middle">Memory-bound region</text><text x="172" y="84" fill="var(--muted)" font-size="10" text-anchor="middle">Typical of small-batch decode</text><text x="438" y="80" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">Compute-bound region</text><text x="438" y="96" fill="var(--muted)" font-size="10" text-anchor="middle">Typical of optimised prefill</text><line x1="106" y1="158" x2="124" y2="158" stroke="var(--accent)" stroke-width="1.2"/><text x="128" y="162" fill="var(--ink)" font-size="10" font-weight="600">I = 10 → cap 10 TFLOP/s</text><text x="310" y="45" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">Ridge Point: I = 100</text><text x="480" y="45" fill="var(--accent)" font-size="10" font-weight="600" text-anchor="middle">I = 200 → cap 100 TFLOP/s</text><text x="70" y="60" fill="var(--ink)" font-size="10" text-anchor="end">100</text><text x="70" y="174" fill="var(--muted)" font-size="10" text-anchor="end">0</text><text x="310" y="186" fill="var(--ink)" font-size="10" text-anchor="middle">100</text><text x="480" y="186" fill="var(--ink)" font-size="10" text-anchor="middle">200</text><text x="320" y="205" fill="var(--muted)" font-size="11" text-anchor="middle">Arithmetic intensity I = F / M (FLOPs / byte) | Vertical axis: reachable throughput (TFLOP/s)</text></svg></div>
<p class="l5-figure-caption">Figure 2 · Roofline curve: slope W × I meets flat ceiling C at the ridge point (linear-scale teaching schematic starting at the origin, PDF pages 101–102).</p>

- **Slope (Memory-bound)**: when `I < C / W` (the kink is the **ridge point**), too little arithmetic happens per byte moved, so compute units wait on memory.
- **Flat roof (Compute-bound)**: when `I ≥ C / W`, data reuse is high enough to saturate peak compute `C`.

Switch between `I = 10`, `100` and `200` below to verify each ceiling:

<!-- lab:l5-roofline -->

Keep two points straight: first, the slope is `bandwidth W × intensity I` — **never** multiply memory capacity (GB) by intensity; second, the roofline is an **optimistic upper bound** assuming perfect overlap and ignoring scheduling or communication overheads, so real benchmarks often fall below it.

## 5. Why is decode often memory-bound?

One short calculation exposes the cause: consider a weight-dominated linear layer with `P` BF16 weights (`2P` bytes). If `b` concurrent sequences share that single read of the weights, each sequence performs roughly `2P` FLOPs:

```text
Total compute F ≈ 2Pb,  total weight traffic M_weights ≈ 2P
→ Weight arithmetic intensity I_weights = F / M_weights ≈ b FLOPs / byte
```

At `b = 1` (decoding a single request), **you stream hundreds of gigabytes of weights out of HBM only to multiply-add each weight once!** With `I ≈ 1` — far below a modern GPU’s ridge point in the hundreds — the compute units sit idle roughly 99% of the time.

Raising concurrent `batch size b` reuses every loaded weight `b` times, pushing arithmetic intensity and throughput upward; prefill naturally reuses weights across hundreds or thousands of prompt tokens at once, so optimised prefill more easily reaches the compute-bound roof. Still, long-context KV reads and other operators shift the balance, so never recite “decode is always memory-bound and prefill always compute-bound” without measuring.

## Check your understanding

<details><summary>If the roofline predicts a 10 TFLOP/s ceiling, will you necessarily measure 10 TFLOP/s?</summary><p>No. The roofline is an optimistic upper bound under ideal overlap; real kernel efficiency, synchronisation, scheduling and non-matmul overheads often produce lower achieved throughput.</p></details>
<details><summary>Since prefill runs in parallel, is growing the prompt from 1000 to 10000 tokens almost free?</summary><p>Not at all. Both compute (especially quadratic attention) and KV storage grow substantially; parallelism only means prefill avoids waiting serially for one sampled token at a time like autoregressive decode.</p></details>

Source: PDF pages 89–102; the timeline example, roofline schematic and `I ≈ b` derivation are teaching additions.
