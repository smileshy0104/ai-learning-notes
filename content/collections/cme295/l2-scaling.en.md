---
slug: l2-scaling
title: "Scaling laws: parameters, data and compute budget"
collection: cme295
lecture: 2
lang: en
description: "Start from what the loss is and how to read the curves, hand-calculate a fixed-budget allocation, compare Kaplan with Chinchilla, and separate training-optimal from inference-optimal."
order: 30
kind: lesson
status: published
tags: [Scaling laws, Chinchilla, FLOPs, Compute, Cross-entropy, Beginner]
---

## 1. The practical decision behind this section

Pages 22–34 of the PDF.

Suppose you have a fixed training budget: a known number of GPUs for a known number of days. You must choose:

- a 70,000,000,000 (70 billion) parameter model trained on 1,000,000,000,000 tokens, or
- a 20,000,000,000 (20 billion) parameter model trained on 10,000,000,000,000 tokens?

The compute is roughly comparable, but the results may differ a lot. Scaling laws are empirical regularities that let you estimate which is the better use of the budget before spending it.

Pages 23–26 show the 2020 Kaplan et al. observation: bigger models, more tokens and more compute lower test loss, following remarkably smooth curves. Pages 27–28 show the 2022 Chinchilla correction: <strong>not simply bigger, but parameters and data kept in proportion.</strong>

## 2. Three quantities, not one word "big"

Beginners collapse three different things into "model size". They differ, and they trade off.

| Name | Symbol | What it is | Metaphor |
| --- | --- | --- | --- |
| Parameter count | N | how many learnable numbers the model has | the size of a student's brain |
| Training tokens | D | how many tokens are read during training | how many exercises were done |
| Compute | C | how many floating-point operations training performed | total study hours |

"Bigger models perform better" must be completed: <strong>on what data, at what budget, measured by what evaluation.</strong> Otherwise it is not actionable.

One unit detail matters:

- <strong>FLOPs</strong>: total floating-point operations, like distance, counted in operations.
- <strong>FLOP/s</strong>: operations per second, like speed, describing hardware.

Large model training sits around 10²⁵ FLOPs, while one GPU may be rated 10¹⁴ to 10¹⁵ FLOP/s. Mixing the two produces the absurd result that a single machine finishes in seconds.

## 3. What the "loss" in those plots actually is

Every curve in the lecture plots <strong>test loss</strong>. A student asks in the Q&amp;A whether it is cross-entropy, and the answer is yes. Make that concrete, or the numbers mean nothing.

At each position the model assigns a probability to every vocabulary entry. If the correct token is `reading` and the model gives it probability 0.5, that position's loss is:

```text
−ln(0.5) ≈ 0.693
```

If the model is confident and gives `reading` 0.9:

```text
−ln(0.9) ≈ 0.105
```

Averaging this over positions produces the number in the paper.

| What you see | What it means |
| --- | --- |
| loss 2.0 | average −ln p ≈ 2.0 per position, so the model is unsure of the right token |
| loss falling | the model assigns more probability to the correct token |
| perplexity e²≈7.4 | loosely, "hesitating between seven or eight candidates" |

Three boundaries:

- It measures <strong>prediction of text</strong>, not "answered correctly" or "followed the instruction".
- It is comparable only on the same held-out text with the same tokeniser.
- Training uses cross-entropy partly because it is differentiable and smooth, which suits optimisation.

## 4. How to read these curves

<div class="l2-figure-scroll"><svg viewBox="0 0 665 218" role="img" aria-label="Illustrative panels: test loss falls with training tokens, parameters and compute; the first two show three curves each, the third marks the compute-optimal point" style="width:100%;max-width:665px"><path d="M62 46V160H212" fill="none" stroke="var(--diagram-line)" stroke-width="1.2"/><path d="M272 46V160H422" fill="none" stroke="var(--diagram-line)" stroke-width="1.2"/><path d="M482 46V160H632" fill="none" stroke="var(--diagram-line)" stroke-width="1.2"/><polyline points="62.0,46.0 77.0,58.1 92.0,68.6 107.0,77.7 122.0,85.6 137.0,92.5 152.0,98.4 167.0,103.6 182.0,108.1 197.0,111.9 212.0,115.3" fill="none" stroke="var(--muted)" stroke-width="2"/><text x="209" y="108.3" fill="var(--muted)" font-size="9.5" text-anchor="end">large</text><polyline points="62.0,49.4 77.0,58.4 92.0,66.1 107.0,72.8 122.0,78.7 137.0,83.7 152.0,88.1 167.0,91.9 182.0,95.2 197.0,98.0 212.0,100.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="2"/><text x="209" y="93.5" fill="var(--diagram-arrow)" font-size="9.5" text-anchor="end">mid</text><polyline points="62.0,52.8 77.0,58.6 92.0,63.6 107.0,67.9 122.0,71.7 137.0,74.9 152.0,77.7 167.0,80.2 182.0,82.3 197.0,84.2 212.0,85.8" fill="none" stroke="var(--accent)" stroke-width="2"/><text x="209" y="78.8" fill="var(--accent)" font-size="9.5" text-anchor="end">small</text><polyline points="272.0,46.0 287.0,58.1 302.0,68.6 317.0,77.7 332.0,85.6 347.0,92.5 362.0,98.4 377.0,103.6 392.0,108.1 407.0,111.9 422.0,115.3" fill="none" stroke="var(--muted)" stroke-width="2"/><text x="419" y="108.3" fill="var(--muted)" font-size="9.5" text-anchor="end">many</text><polyline points="272.0,49.4 287.0,58.4 302.0,66.1 317.0,72.8 332.0,78.7 347.0,83.7 362.0,88.1 377.0,91.9 392.0,95.2 407.0,98.0 422.0,100.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="2"/><text x="419" y="93.5" fill="var(--diagram-arrow)" font-size="9.5" text-anchor="end">mid</text><polyline points="272.0,52.8 287.0,58.6 302.0,63.6 317.0,67.9 332.0,71.7 347.0,74.9 362.0,77.7 377.0,80.2 392.0,82.3 407.0,84.2 422.0,85.8" fill="none" stroke="var(--accent)" stroke-width="2"/><text x="419" y="78.8" fill="var(--accent)" font-size="9.5" text-anchor="end">few</text><polyline points="482.0,46.0 497.0,56.6 512.0,65.8 527.0,73.8 542.0,80.7 557.0,86.7 572.0,91.9 587.0,96.4 602.0,100.3 617.0,103.7 632.0,106.6" fill="none" stroke="var(--accent)" stroke-width="2"/><circle cx="628.0" cy="106.6" r="3.6" fill="var(--accent)"/><text x="623.0" y="123.6" fill="var(--accent)" font-size="9.5" text-anchor="end">compute-optimal</text><text x="137.0" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">training tokens</text><text x="137.0" y="34" fill="var(--muted)" font-size="10" text-anchor="middle">one model, more data</text><text x="137.0" y="186" fill="var(--muted)" font-size="11" text-anchor="middle">D grows →</text><text x="347.0" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">parameters</text><text x="347.0" y="34" fill="var(--muted)" font-size="10" text-anchor="middle">same budget, larger model</text><text x="347.0" y="186" fill="var(--muted)" font-size="11" text-anchor="middle">N grows →</text><text x="557.0" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">compute</text><text x="557.0" y="34" fill="var(--muted)" font-size="10" text-anchor="middle">more budget, lower loss</text><text x="557.0" y="186" fill="var(--muted)" font-size="11" text-anchor="middle">C grows →</text><text x="14" y="103" fill="var(--muted)" font-size="11" text-anchor="middle" transform="rotate(-90 14 103)">test loss (log scale)</text></svg></div>

<p class="l2-figure-caption">schematic, redrawn for teaching</p>

Test loss is on a logarithmic vertical axis, which is why the curves look almost straight — the shape of a power law:

```text
L(N) ≈ (Nc / N)^α
```

Kaplan et al. fitted roughly α_N ≈ 0.076 for parameters, α_D ≈ 0.095 for data and α_C ≈ 0.050 for compute.

Substitute the exponent to feel why pushing one factor alone is a poor deal. Doubling N:

```text
2^(−0.076) ≈ 0.949
```

Loss falls only about 5%. Doubling data falls about 6.4%, and doubling compute about 3.4%. <strong>Each doubling is small, but they accumulate</strong> — a handful of doublings opens a wide gap. That is the real value of scaling laws: they turn "how many times bigger" into a predictable engineering estimate.

## 5. Why more parameters and more data both lower loss

### More parameters, more capacity

Parameters are the adjustable knobs inside the model. More knobs mean more complex patterns can be represented. But knobs without data cannot be set correctly, like owning professional paints without ever seeing a painting.

### More data, more patterns seen

More tokens mean more linguistic phenomena, more collocations, more long-tail cases. But data without capacity hits a bottleneck: the model cannot take it all in.

### The two constrain each other

Loss falls with N and with D, with diminishing returns per doubling. Page 24 adds a widely missed point: <strong>at the same target loss, larger models need fewer tokens</strong> — higher token efficiency. That does not mean cheaper overall, because each token costs more to process.

A teaching calculation:

```text
small model: 1000 examples at cost 1 each → 1000 units
large model:  600 examples at cost 3 each → 1800 units
```

Fewer samples, more compute. That is why "larger models are more efficient" is only half a sentence.

## 6. Hand calculation at a fixed budget

A rough estimate for dense Transformer training:

```text
C ≈ 6 × N × D
```

Why 6? Roughly, the forward pass costs about 2 operations per parameter (multiply and add) and the backward pass about 4, totalling about 6. The formula ignores attention growth with sequence length, embeddings and communication, so treat it as an order-of-magnitude tool.

Given `C = 1.2×10²⁰ FLOPs`, how much data fits at different N?

| Parameters N | D solved from C≈6ND | Intuition |
| --- | --- | --- |
| 1×10⁹ (1B) | 2×10¹⁰ (20B tokens) | small model, reads a lot |
| 2×10⁹ (2B) | 1×10¹⁰ (10B tokens) | double parameters, halve data |
| 4×10⁹ (4B) | 5×10⁹ (5B tokens) | double again, halve again |

Writing the exponents in decimal makes the scale concrete: `2×10¹⁰` is 20,000,000,000 tokens and `5×10⁹` is 5,000,000,000. A page of text holds only a few hundred tokens.

Anchor the magnitudes to everyday lengths: one page of course text is about 500 tokens, 2000 tokens is roughly four pages, and 100 thousand tokens approaches a short book. Numbers such as 5 billion and 10 billion belong to training scale, not to one reading.

<strong>Do the first row yourself</strong>:

```text
C = 1.2×10²⁰
D = C / (6N) = 1.2×10²⁰ / (6 × 1×10⁹)
  = 1.2×10²⁰ / 6×10⁹
  = 2×10¹⁰
```

So at fixed budget, doubling parameters requires halving data or overspending. <strong>But this table only says how the budget can be spent, not which spend is better.</strong> Which row wins comes from the experiments in the next section.

## 7. Two opposite recommendations

The same question — how to split a fixed budget — got noticeably different answers in 2020 and 2022. Comparing them is the fastest way to understand the turn this section describes.

| Recommendation | Parameters vs budget | Data vs budget | After 10× budget | Consequence |
| --- | --- | --- | --- | --- |
| Kaplan et al. 2020 | N ∝ C^0.73 | D ∝ C^0.24 | parameters ×5.37, data ×1.74 | parameters race ahead of data |
| Chinchilla 2022 | N ∝ C^0.50 | D ∝ C^0.50 | parameters ×3.16, data ×3.16 | both grow together |

In the second row, ten times the budget gives about 3.16 times each quantity, because 10^0.5 ≈ 3.16.

The first row shows the problem at a glance: ten times the budget buys more than five times the parameters but under twice the data. <strong>Models get bigger while reading proportionally less text</strong> — exactly the undertraining the slides describe.

Chinchilla reran the experiments with three independent methods and obtained a parameter exponent in the 0.46–0.50 range and a data exponent in 0.50–0.54, all pointing at roughly equal growth. Why the disagreement? Mostly experimental setup: the scales swept, and whether hyperparameters such as the learning-rate schedule were tuned for every model size. Which is why any scaling claim should be read together with the setting it was fitted in.

## 8. Expanding 20:1 into a budget table

Pages 27–28 cover Hoffmann et al., 2022, whose rule of thumb is:

<strong>About 20 training tokens per parameter.</strong>

```text
70B parameters × 20 ≈ 1.4T training tokens
```

With "D = 20N" and "C = 6ND" you can size any budget directly. Substituting:

```text
C = 6 × N × (20N) = 120 N²
N = √(C / 120)
```

| Budget C (FLOPs) | Recommended N | Recommended D | Training time at 10¹⁵ FLOP/s |
| --- | --- | --- | --- |
| 1.2×10²⁰ | 1×10⁹ | 2×10¹⁰ | about 33 hours |
| 1.2×10²¹ | 3.16×10⁹ | 6.3×10¹⁰ | about 14 days |
| 1.2×10²² | 1×10¹⁰ | 2×10¹¹ | about 139 days |
| 1.2×10²⁴ | 1×10¹¹ | 2×10¹² | about 3.8 years |

<strong>Check the first row</strong>:

```text
N = √(1.2×10²⁰ / 120) = √(1×10¹⁸) = 1×10⁹
D = 20 × 1×10⁹ = 2×10¹⁰
C = 6 × 1×10⁹ × 2×10¹⁰ = 1.2×10²⁰ ✓
```

Now read the pattern: every 10× in budget multiplies N and D by about 3.16, exactly the "equal growth" of the previous section.

A practical aside: the last row shows why thinking in single-GPU throughput is meaningless at this scale. Real training uses thousands of accelerators, and pays for communication and idle time on top.

<!-- lab:l2-scaling -->

## 9. Data quality versus data quantity

A student in the Q&amp;A asks whether data quality matters. The lecturer's answer is worth recording in full:

- at the pretraining stage, <strong>size matters more than quality</strong>;
- attention to quality shifts to later stages of the pipeline, such as the fine-tuning and alignment work in lecture 3;
- many papers have grown out of this question and their conclusions do not agree.

A practical reading for a beginner: do not turn that into "any data will do". Deduplication, filtering and mixture choices all change how much useful information the same D tokens contain. Nominal D and informative D are not the same thing, which sets up the next two subsections.

## 10. Too little data, and deliberate overtraining

The 20:1 rule assumes enough fresh tokens remain. Two real-world pressures push away from it.

### When data runs out: repeated epochs

High-quality text is finite. Once unique tokens are exhausted, the same corpus is reused for several epochs. Repetition does keep lowering loss, but with <strong>diminishing returns</strong>: the second pass is worth much less than the first, and after many passes the added information is negligible. Nominal D then overstates the information actually seen.

### Inference-optimal: deliberate "overtraining"

Chinchilla optimises "given a training budget, how good is the trained model". But if that model will serve enormous request volumes, the dominant bill moves from training to inference.

Hence a practice that looks like it violates 20:1: <strong>train a smaller model on far more than 20 tokens per parameter</strong>. It costs a little more upfront and much less per request, which wins over the lifetime.

A public example: Llama 2's 7B model was trained on 2,000,000,000,000 tokens, about 14 times the 7×10⁹ × 20 = 1.4×10¹¹ that the rule would suggest. The extra training compute buys smaller inference cost.

This is the difference between "training-optimal" and "inference-optimal" (deployment-optimal). The first is the mathematical minimum in a paper; the second is a product decision. It presumes a large enough request volume — with only a few calls, overtraining is pure waste.

## 11. Three bills to consider in practice

| Bill | Driven by | When it dominates |
| --- | --- | --- |
| Training compute | C ≈ 6ND | one-off, usually the largest |
| Training memory and communication | parameters, parallelism, batch size | determines whether you can train at all |
| Inference cost | model size × requests × sequence length | paid continuously after launch |

Chinchilla optimises the effect of the first bill at fixed budget. Real engineering needs all three: a training-optimal model may be too expensive per request to be the commercial optimum.

## 12. What scaling laws cannot tell you

This is the section most often over-generalised, so state the boundaries.

- <strong>It predicts cross-entropy on text</strong>, not downstream accuracy, instruction following, long-context retrieval or factual correctness. Lower loss does not guarantee a more obedient assistant.
- <strong>A different architecture needs a new fit.</strong> MoE total versus activated parameters, different attention designs and different tokenisers all change the coefficients. The lecture Q&amp;A also suggests a small-scale check when your setting differs from the paper's.
- <strong>Smooth does not mean nothing jumps.</strong> A straight line on log axes does not imply every capability arrives evenly.
- <strong>The fit depends on the data distribution.</strong> The same exponents can be off after changing corpora or language mixtures.

One sentence is enough: scaling laws tell you roughly what another doubling of money buys; they do not tell you whether the thing you bought is the capability you needed.

## 13. What "large language model" means

A language model assigns probability to a token sequence, that is, it predicts the next token. "Large" usually refers to parameters, training data and compute all being big, and today it almost always means a decoder-only Transformer.

Two cautions:

- "Large" has no universal threshold; the bar moves over time.
- LLM is not a synonym for decoder-only. For MoE models, keep total and activated parameters separate — see [expert routing](l2-moe.html).

## 14. Check your understanding

<details><summary>Using C≈6ND: if N goes from 1B to 3B at fixed budget, what happens to D?</summary><p>D = C/(6N), so tripling N leaves one third of the data. This is a direct consequence of the same estimate, not evidence that either option performs better.</p></details>
<details><summary>Does "larger models are more token-efficient" imply "cheaper to train"?</summary><p>No. Token efficiency means fewer tokens for the same loss; cost also depends on per-token compute. In the example, samples drop from 1000 to 600 while unit cost rises from 1 to 3, so the total rises.</p></details>
<details><summary>Why can't 20:1 be applied to every model?</summary><p>It depends on architecture, data distribution and training setup. Changing to MoE, other sequence lengths or different data quality changes the coefficients. The lecture Q&amp;A also recommends a small-scale check for your own setting.</p></details>
<details><summary>Loss drops from 2.0 to 1.9 — what does that show, and what does it not?</summary><p>It shows the model assigns higher average probability to the correct token on held-out text (−ln p is smaller). It does not show that downstream tasks, instruction following or factual accuracy improved in step.</p></details>
<details><summary>With 10× the budget, how do the Kaplan and Chinchilla allocations differ?</summary><p>Kaplan: parameters ×5.37 and data ×1.74 — badly imbalanced. Chinchilla: both ×3.16, keeping the ratio roughly fixed, which avoids "a huge model that read too little".</p></details>
<details><summary>Why would a model deliberately train on far more than 20 tokens per parameter?</summary><p>To cut inference cost. Training is a one-off expense while inference is paid per request; at high volume, a smaller model that read more wins. At low volume it is simply waste.</p></details>

Source: PDF pages 22–34 with the matching transcript and Q&amp;A; Kaplan et al. 2020 (α_N≈0.076, α_D≈0.095, α_C≈0.050; N ∝ C^0.73, D ∝ C^0.24), Hoffmann et al. 2022 (three methods giving a≈0.46–0.50, b≈0.50–0.54; about 20 tokens per parameter). The 6ND estimate, budget table, time estimates, cross-entropy examples and Llama 2 comparison are teaching additions, with numbers recomputed by script.
