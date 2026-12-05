---
slug: l2-attention-cache
title: "Attention efficiency: sliding windows, KV Cache and GQA"
collection: cme295
lecture: 2
lang: en
description: "Recall Q/K/V and the attention formula, then separate three jobs: look at less, reuse history, share keys and values — and compute what the cache costs next to the weights."
order: 60
kind: lesson
status: published
tags: [SWA, KV Cache, GQA, MQA, MHA, Beginner]
---

## 1. What this section has to settle

Pages 75–83 of the PDF. The section answers one question: <strong>how do you make attention affordable on long text</strong>?

The expense in one line: every position compares against every visible position, so n positions give n×n comparisons. The three optimisations cut different pieces:

| Optimisation | Cuts away | Effect |
| --- | --- | --- |
| sliding window | all but the nearest w positions | n×n becomes n×w |
| KV Cache | recomputing historical keys and values | one new token per step |
| GQA / MQA | separate key/value sets per head | smaller cache and projections |

They stack, but each squeezes a different bill: windows cut compute, the cache cuts duplicate work, GQA cuts memory.

Recall first what makes attention expensive. Each position emits a query (Q) and dots it against the keys (K) of all visible positions to get match strength; those strengths weight a sum of the corresponding values (V). With sequence length n:

```text
every position compares against n positions → n × n scores
```

Double n and scores quadruple; multiply n by 10 and scores grow a hundredfold. That is the quadratic growth of attention in sequence length, and the root cause of expensive long contexts.

## 2. Why attention is expensive

The three optimisations below all start from the same problem: every position compares against visible history. If the sequence has n positions, the full attention score matrix has n×n entries. Doubling n makes four times as many comparisons; multiplying n by 10 makes one hundred times as many.

| What grows | What happens | Why it matters |
| --- | --- | --- |
| sequence length n | score entries grow as n² | long context is expensive |
| one more token | it must compare with history | decode gets slower |
| more requests | each keeps its own cache | serving uses more memory |

## 3. A recap: what Q, K and V each do

All three optimisations rest on the same formula, so fix the symbols first. For the current position m:

```text
match score: s(m, n) = qₘ · kₙ / √d
attention weight: α(m, n) = softmax over visible n
output: oₘ = Σₙ α(m, n) · vₙ
```

The division of labour in one line each:

| Symbol | Name | Analogy |
| --- | --- | --- |
| Q (query) | what this position is looking for | your question |
| K (key) | what a position can be found by | the title on a spine |
| V (value) | what that position offers | the text inside the book |

<strong>Why keep keys and values apart?</strong> Because "how I am matched" and "what you take from me" are different jobs: keys are compared, values are carried. Sharing one set would couple matching and content.

A small example (two dimensions, three positions). Say the query is `q = [1, 0]`, two visible positions have keys `k₁ = [1, 0]` and `k₂ = [0, 1]`, and values `v₁ = [1, 2]`, `v₂ = [3, 0]`:

```text
scores: q·k₁ = 1, q·k₂ = 0
weights: softmax([1, 0]) ≈ [0.73, 0.27]
output: 0.73 × [1, 2] + 0.27 × [3, 0] ≈ [1.54, 1.46]
```

Keep that shape: <strong>the query decides whom to look at, weights decide how much, values decide what is carried away</strong>. Sliding windows change who may be looked at, KV Cache changes whether keys and values are recomputed, GQA changes how many copies of them are stored.

## 4. Sliding window: each layer looks only nearby

SWA = Sliding Window Attention. A position may only look at the w positions to its left (w is the window size).

With a left window of 2:

```text
position: 1 2 3 4 5 6
query 6:  × × × ✓ ✓ ✓
query 5:  × × ✓ ✓ ✓ ×
```

Query 6 sees 4, 5 and 6, not 1, 2, 3. Scores drop from n×n to n×w, growing linearly rather than quadratically in n.

<strong>Information does not stop there</strong>, because layers stack:

- Layer 1: position 6 reads position 4.
- Layer 2: position 4's representation already contains position 2, so 6 indirectly knows 2.
- Layer 3: another ring outward.

If each layer reaches r extra positions, L layers reach roughly L×r + 1. With r=2, layers 1, 2 and 3 cover 3, 5 and 6 positions respectively at position 6.

This is structurally identical to the <strong>receptive field</strong> of a convolutional network: a small kernel reads locally, but stacking covers a wide range.

<div class="l2-figure-scroll"><svg viewBox="0 0 510 160" role="img" aria-label="Sliding window: position 6 reads only its nearest three positions, while stacked layers reach farther indirectly" style="width:100%;max-width:510px"><text x="255" y="22" fill="var(--ink)" font-size="13" font-weight="600" text-anchor="middle">One layer: query 6 sees only 4, 5 and 6</text><rect x="55" y="70" width="48" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="79" y="92" fill="var(--muted)" font-size="13" text-anchor="middle">1</text><rect x="122" y="70" width="48" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="146" y="92" fill="var(--muted)" font-size="13" text-anchor="middle">2</text><rect x="189" y="70" width="48" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="213" y="92" fill="var(--muted)" font-size="13" text-anchor="middle">3</text><rect x="256" y="70" width="48" height="34" rx="6" fill="var(--accent)" stroke="var(--accent)"/><text x="280" y="92" fill="var(--on-accent)" font-size="13" text-anchor="middle">4</text><rect x="323" y="70" width="48" height="34" rx="6" fill="var(--accent)" stroke="var(--accent)"/><text x="347" y="92" fill="var(--on-accent)" font-size="13" text-anchor="middle">5</text><rect x="390" y="70" width="48" height="34" rx="6" fill="var(--accent)" stroke="var(--accent)"/><text x="414" y="92" fill="var(--on-accent)" font-size="13" text-anchor="middle">6</text><path d="M79 122C180 148 315 148 381 112" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.7" stroke-dasharray="5 4"/><path d="M381 112l-7 1 5 5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.7"/><text x="255" y="151" fill="var(--muted)" font-size="11" text-anchor="middle">A second layer reaches older information through position 4</text></svg></div><p class="l2-figure-caption">schematic, redrawn for teaching</p>

<!-- lab:l2-window -->

The slides first present Longformer's sparse pattern, then local/global layer mixtures and Mistral's window. One distinction matters: Longformer keeps a few <strong>global tokens</strong> that see everything, a design not every local-attention model shares.

<strong>Boundary</strong>: having a path is not the same as preserving information. A window changes the computation and normally needs matching training or adaptation; truncating the window of a trained global model does not guarantee unchanged quality.

## 5. KV Cache: stop recomputing the prefix

This is the most important — and most misunderstood — inference optimisation. Start from a concrete scene.

Suppose the prefix is `A teddy bear`, the model has just predicted `is`, and now predicts the next word. Recall autoregressive generation: append the new token, run again.

<strong>Without a cache</strong>: every generated token re-runs the entire sequence (`A`, `teddy`, `bear`, `is`) through all layers. Those earlier positions produce exactly the same values as last time, at full cost.

<strong>With a cache</strong>: during the first pass over the prefix, store each layer's K and V. Each subsequent token computes only its own Q, K and V, then:

- matches the new Q against cached historical K plus the new K;
- weights cached historical V plus the new V.

Two named phases:

| Phase | Work | Character |
| --- | --- | --- |
| Prefill | process the whole prompt at once, writing the cache | highly parallel, compute-bound |
| Decode | process one new position per step | serial, memory-bandwidth-bound |

Put the two predictions side by side and the difference is obvious:

| Round | Positions to process | New K/V to compute | K/V to recompute |
| --- | --- | --- | --- |
| predict is | A, teddy, bear | K/V for 3 positions | none (first pass) |
| predict next | A, teddy, bear, is | K/V for is only | 0 (the first three are cached) |

Without a cache the second row recomputes K/V for four positions; with one it computes a single position. Every extra generated token saves that whole preceding stretch.

<strong>Why is recomputation unnecessary?</strong> Causal attention means old positions never see new ones, and the weights are fixed, so earlier K and V cannot change when later tokens arrive. That is the mathematical precondition.

A common question: <strong>cache Q too?</strong> No. Q is "what this position wants to ask", used once at this step and never again. What gets reread repeatedly is historical K and V.

<div class="l2-figure-scroll"><svg viewBox="0 0 510 155" role="img" aria-label="KV Cache: prefill stores historical keys and values, while decode computes only the new token keys and values" style="width:100%;max-width:510px"><text x="130" y="22" fill="var(--ink)" font-size="13" font-weight="600" text-anchor="middle">Prefill: process the prompt once</text><text x="385" y="22" fill="var(--ink)" font-size="13" font-weight="600" text-anchor="middle">Decode: compute only the new position</text><rect x="45" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="66" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="102" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="123" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="159" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="180" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><path d="M115 108H210" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M205 104l7 4-7 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><text x="130" y="125" fill="var(--muted)" font-size="11" text-anchor="middle">cached K/V</text><rect x="285" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="306" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="342" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="363" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="399" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="420" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><rect x="456" y="63" width="42" height="30" rx="5" fill="var(--accent)" stroke="var(--accent)"/><text x="477" y="83" fill="var(--on-accent)" font-size="11" text-anchor="middle">is</text><text x="480" y="82" fill="var(--accent)" font-size="11" text-anchor="end">new Q/K/V</text><text x="255" y="149" fill="var(--muted)" font-size="11" text-anchor="middle">KV Cache 让历史 K/V 只计算一次</text></svg></div><p class="l2-figure-caption">schematic, redrawn for teaching</p>

### KV Cache is not "model memory"

Keep them apart:

- The cache holds intermediate numbers, valid only for the current conversation and current weights.
- It is not a saved chat summary, not a retrieval index, and it does not change parameters.
- Change the prefix or update the weights and the old cache is stale.

## 6. How much the cache actually saves

Two numbers make it concrete. Take length 4096, 32 layers, 8 KV heads, head dimension 128, FP16:

| Approach | Attention work per generated token | Relative cost |
| --- | --- | --- |
| no cache | reprocess 4096 positions × 32 layers | about 4096× |
| with cache | process 1 new position × 32 layers | 1× |

The gap comes from "every position compares against all history": without a cache the history is recomputed over and over; with one it is computed once.

The cost moves to memory. The cache stays resident and grows with length and concurrency. The next section measures exactly how much, then shows how GQA squeezes it.

## 7. Multi-head attention: why there are many K and V

"Multi-head" means several projection sets run in parallel in one layer, each called a head, each attending to different patterns. Let the number of query heads be h_q.

In standard multi-head attention (MHA), each head has its own K and V, so cache size scales with head count.

Here is the tension: <strong>Q is used once, K and V are kept forever.</strong> More heads means a bigger cache. That motivates GQA.

| Scheme | KV heads | Sharing | Relative cache |
| --- | --- | --- | --- |
| MHA | 8 | each query head has its own K/V | 100% |
| GQA | 2 | every 4 query heads share one K/V | 25% |
| MQA | 1 | all 8 query heads share one K/V | 12.5% |

(The table assumes h_q = 8.)

```text
MHA:  Q₁→K₁V₁  Q₂→K₂V₂  Q₃→K₃V₃  … Q₈→K₈V₈
GQA:  Q₁Q₂Q₃Q₄→K₁V₁      Q₅Q₆Q₇Q₈→K₂V₂
MQA:  Q₁…Q₈→K₁V₁
```

GQA sits between: cheaper than MHA, more expressive than MQA. MHA and MQA are the two extremes of "how many sharing groups".

<strong>Note</strong>: sharing K/V does not make query outputs identical. Each Q still has its own content; they simply read the same keys and values.

One boundary: GQA became popular for empirical reasons — most reports show quality close to MHA at cache cost close to MQA. That is an observation, not a theorem; change the head count, model size or task and the best compromise moves.

<div class="l2-figure-scroll"><svg viewBox="0 0 570 150" role="img" aria-label="MHA, GQA and MQA: how query heads share keys and values" style="width:100%;max-width:570px"><text x="88" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">MHA: one per head</text><rect x="28" y="35" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="51" y="50" fill="var(--ink)" font-size="10" text-anchor="middle">Q₁</text><path d="M77 46H110" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M106 42l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="115" y="35" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="138" y="50" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><rect x="28" y="65" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="51" y="80" fill="var(--ink)" font-size="10" text-anchor="middle">Q₂</text><path d="M77 76H110" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M106 72l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="115" y="65" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="138" y="80" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><rect x="28" y="95" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="51" y="110" fill="var(--ink)" font-size="10" text-anchor="middle">Q₃</text><path d="M77 106H110" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M106 102l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="115" y="95" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="138" y="110" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><rect x="28" y="125" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="51" y="140" fill="var(--ink)" font-size="10" text-anchor="middle">Q₄</text><path d="M77 136H110" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M106 132l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="115" y="125" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="138" y="140" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><text x="258" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">GQA: grouped sharing</text><rect x="198" y="35" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="221" y="50" fill="var(--ink)" font-size="10" text-anchor="middle">Q₁ Q₂</text><path d="M247 46H280" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M276 42l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="285" y="35" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="308" y="50" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><rect x="198" y="65" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="221" y="80" fill="var(--ink)" font-size="10" text-anchor="middle">Q₃ Q₄</text><path d="M247 76H280" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M276 72l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="285" y="65" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="308" y="80" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><text x="428" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">MQA: one shared group</text><rect x="368" y="35" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="391" y="50" fill="var(--ink)" font-size="10" text-anchor="middle">Q₁ Q₂ Q₃ Q₄</text><path d="M417 46H450" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M446 42l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="455" y="35" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="478" y="50" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><text x="285" y="142" fill="var(--muted)" font-size="11" text-anchor="middle">KV groups: 4 → 2 → 1, so the cache shrinks</text></svg></div><p class="l2-figure-caption">schematic, redrawn for teaching</p>

## 8. Compute the cache size yourself

The formula (unquantised, K and V only):

```text
bytes = 2 × B × n × L × h_kv × d_head × bytes_per_value
         ↑K,V ↑batch ↑length ↑layers ↑KV heads ↑head dim ↑bytes per value
```

Term by term:

- `2`: one K and one V.
- `B`: concurrent requests (batch size).
- `n`: sequence length.
- `L`: layers, each stored separately.
- `h_kv`: key/value heads, the variable GQA changes.
- `d_head`: dimension per head.
- `bytes_per_value`: 2 for FP16.

### Build up from the smallest unit

One layer, one position, one head:

```text
2 (K and V) × 128 (dim) × 2 (bytes) = 512 bytes
```

Eight KV heads:

```text
512 × 8 = 4096 bytes per position per layer
```

4096 positions:

```text
4096 × 4096 = 16,777,216 bytes = 16 MiB per layer
```

32 layers:

```text
16 MiB × 32 = 512 MiB
```

That is full MHA with B=1, n=4096, L=32, d_head=128, FP16.

With GQA (h_kv=2) every step divides by 4:

| Scheme | h_kv | Bytes | Readable |
| --- | --- | --- | --- |
| MHA | 8 | 536,870,912 | 512 MiB |
| GQA | 2 | 134,217,728 | 128 MiB |
| MQA | 1 | 67,108,864 | 64 MiB |

Note 1 MiB = 1,048,576 bytes, not 1,000,000.

<strong>These numbers cover K/V only.</strong> Weights, activations, workspace, fragmentation and concurrent requests are extra, so real memory is larger.

<strong>Try another</strong>: if batch goes from 1 to 4 with everything else fixed, the cache quadruples, because each request stores its own copy.

### Compare with the weights

A single 128 MiB cache looks harmless until both bills sit side by side:

```text
7B parameters in FP16 ≈ 7×10⁹ × 2 bytes = 14 GB
one 4K-context GQA cache ≈ 128 MiB
```

Weights load once; the cache grows with requests × length. Thirty-two concurrent 4K requests need 32 × 128 MiB = 4 GiB, close to a third of the weights, and doubling either the context or the concurrency doubles it again.

That is the real bottleneck of long-context serving: <strong>what does not fit is usually not the weights but the caches of the requests currently running</strong>. GQA, windows and shorter context limits all squeeze this line.

## 9. How the three fit together

They address different layers of the problem and stack:

```text
sliding window → fewer K/V to compare per step (n becomes w)
KV Cache       → no recomputation of historical K/V
GQA            → fewer K/V copies stored per position
```

A model with GQA and a 4096 window on long text needs all three: the window limits work per step, the cache avoids re-running the prefix, and shared KV heads keep memory affordable.

One interaction is easy to miss: <strong>the window puts a ceiling on the cache</strong>. If each position keeps only the last w keys and values, cache length stops growing with the context and settles at w. So "the long context does not fit" may be fixed by a window or by shared KV heads — two factors of the same bill.

Also separate the two phases: prefill processes the prompt in parallel and is compute-bound; decode handles one token per step and is memory-bandwidth-bound. A long prompt mainly costs prefill compute; a long conversation mainly costs decode bandwidth and cache.

## 10. Check your understanding

<details><summary>With a KV Cache, is history still read each step?</summary><p>Yes. The new Q still matches visible historical K and sums historical V. The cache removes regeneration of historical K/V, not all reads.</p></details>
<details><summary>Does GQA make end-to-end speed 4× faster?</summary><p>Not guaranteed. Cache capacity does shrink 4×, but speed also depends on bandwidth, other operators, batch size and kernel implementation. A smaller cache mainly improves how long a context fits and how many requests run concurrently.</p></details>
<details><summary>Does a sliding window lose distant information?</summary><p>Per layer, yes; stacked layers propagate it indirectly, like a receptive field. The cost is that exact distant detail may be compressed or lost, so it is not lossless.</p></details>
<details><summary>Why can't keys and values be merged into one set?</summary><p>Because "how I am matched" and "what is taken from me" are different jobs: keys are compared, values are summed. Merging them couples matching with content.</p></details>
<details><summary>Weights are 14 GB for a 7B model — why does long-context serving still run out of memory?</summary><p>Weights are one fixed copy while the KV cache grows with requests and context length. Thirty-two 4K requests already need 4 GiB, and doubling length or concurrency doubles it again.</p></details>

## 11. Commonly confused points

- KV Cache stores K and V, not Q, and not "the semantics of the conversation".
- Prefill is parallel prompt processing; decode is token-by-token generation; their time profiles differ.
- GQA reduces KV heads, not query heads.
- Sliding windows and GQA both cut cost, but one cuts positions and the other cuts copies; neither replaces the other.
- MiB and MB differ by about 4.8%, which matters at large sizes.

Source: PDF pages 75–83 and the transcript's KV Cache explanation. The cache formula, byte calculations and window reach analysis are teaching additions; page 82 was visually checked.
