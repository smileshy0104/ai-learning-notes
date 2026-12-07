---
slug: l3-pretraining
title: "Pretraining: teacher forcing, cross-entropy and BPB"
collection: cme295
lecture: 3
lang: en
description: Start from one prediction's softmax and gradient, then use shift-by-one, the causal mask and byte normalisation to explain the pretraining objective.
order: 20
kind: lesson
status: published
tags: [Pretraining, Teacher forcing, Cross-entropy, BPB]
---

## 1. What is pretraining actually learning?

PDF pages 8–22. Pretraining uses large amounts of text and code to build a reusable language model, rather than training a fresh set of parameters for every task.

**Next-token prediction** asks the model, given the prefix so far, to put high probability on the real next token. Grammar, common sense and code patterns may all be picked up while solving that task, but that does not mean the model acquired a knowledge base that is guaranteed to be true and complete.

Three easily confused objects are worth separating first; every formula below rests on this distinction:

- At each position the model outputs **a full probability distribution over the vocabulary**, not one answer and not one score.
- Training only checks **how much probability that distribution gave to the real token**; the other candidates affect the loss only by taking probability away from it.
- Parameters move because of the **gradient** of that probability, not because the correct token is written into the weights.

## 2. One prediction: from logits to cross-entropy

Suppose the prefix at some position is `A`. To keep the arithmetic hand-checkable, the vocabulary has only 4 candidates and the model emits these [logits](basics.html#part-7) (raw scores before softmax; lecture 1 concept 6 defines them with a worked example):

| Candidate | logit z |
| --- | --- |
| teddy | 2.0 |
| cute | 1.0 |
| bear | 0.5 |
| [other] | 0.0 |

Softmax turns arbitrary real-valued logits into probabilities that sum to 1:

```text
p_i = exp(z_i) / Σ_j exp(z_j) - softmax 函数的数学表达式
Σ exp(z) = 7.3891 + 2.7183 + 1.6487 + 1.0000 = 12.7561
p = [0.5793, 0.2131, 0.1293, 0.0784]        sums to 1
```

The real next word is teddy, so the loss at this position looks only at the first entry:

```text
−ln p(teddy) = −ln 0.5793 ≈ 0.5460 nats
```

What does this number measure? Vary teddy's probability and watch the loss:

| probability of teddy | loss −ln p | reading |
| --- | --- | --- |
| 1.0 | 0 | fully certain, zero loss |
| 0.9 | 0.1054 | confident, small loss |
| 0.5793 | 0.5460 | the example above |
| 0.1 | 2.3026 | almost missed, large loss |

Notice the step from 0.9 to 0.1: the probability shrinks 9×, yet the loss only grows by about 2.2. The logarithm turns "a ratio of probabilities" into "a difference of losses", which is one reason it works well as a training objective.

Softmax has another property worth remembering: adding the same constant to every logit leaves the probabilities unchanged. **Only the gaps between logits carry information**, which is one reason preference modelling later cares about score differences alone.

## 3. What is teacher forcing?

**Definition:** during training, the real previous token from the data is fed in as the input for the next prediction, even if the model just predicted something else.

```text
raw data:   [BOS] A teddy bear [EOS]
model input:[BOS] A teddy bear
targets:        A  teddy bear [EOS]
```

If the model leans towards cute after A but the training text says teddy, the following positions still receive the real teddy, teaching the model to predict bear from that correct prefix.

<div class="l3-figure-scroll"><svg viewBox="0 0 520 200" role="img" aria-label="Teacher forcing: the input and target sequences are shifted by one position, so each of the four target positions yields one loss term" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">One sequence, input and target shifted by one</text><text x="16" y="69" fill="var(--muted)" font-size="11">input</text><text x="16" y="137" fill="var(--muted)" font-size="11">target</text><rect x="52" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="87" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">[BOS]</text><rect x="132" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="167" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="212" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="247" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="292" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="327" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><rect x="132" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="167" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="212" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="247" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="292" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="327" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><rect x="372" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="407" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">[EOS]</text><path d="M87 82L163.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M159.0 116.9L167 116L162.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M167 82L243.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M239.0 116.9L247 116L242.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M247 82L323.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M319.0 116.9L327 116L322.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M327 82L403.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M399.0 116.9L407 116L402.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="167" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₁</text><text x="247" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₂</text><text x="327" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₃</text><text x="407" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₄</text><text x="260" y="192" fill="var(--muted)" font-size="10.5" text-anchor="middle">one forward pass yields all four loss terms; training then averages them</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): the dashed arrows show each position predicting the next token</p>

“Forcing” does not mean skipping the learning or writing the right answer into the weights; the model still has to compute gradients from the loss.

**Why do it this way?** If the model's own predictions were fed back, position 3 could not start until position 2 finished, so the whole sequence would train serially; and once an early prediction is wrong, every later position is learning "what comes after a wrong prefix". Teacher forcing lets all positions share one forward pass, so training parallelises and the gradient concentrates on "pick the right next word given the correct prefix".

The price is that training and inference see different input distributions: at inference time the prefix comes from the model itself. This mismatch is what discussions of exposure bias are about; training on model samples can reduce some of it but does not automatically remove every error. RLHF, GRPO and on-policy distillation later in this lecture all continue training on prefixes the model generated itself, and can be read as partial answers to this problem.

## 4. The whole sentence is in the input — why is this not cheating?

The causal mask ensures the representation at position t can read only positions ≤ t, and that representation is then used to predict position t+1. So one training sequence can be fed in once and many positions scored in parallel.

<div class="l3-figure-scroll"><svg viewBox="0 0 520 244" role="img" aria-label="Causal mask matrix: each row may read only its own column and earlier ones, while future positions above the diagonal are blocked" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">Causal mask: row t may read only columns 1…t</text><text x="134" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">1</text><text x="164" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">2</text><text x="194" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">3</text><text x="224" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">4</text><text x="254" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">5</text><text x="112" y="75" fill="var(--muted)" font-size="10.5" text-anchor="end">1</text><rect x="120" y="56" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="150" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="180" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="210" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="240" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="105" fill="var(--muted)" font-size="10.5" text-anchor="end">2</text><rect x="120" y="86" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="86" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="180" y="86" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="210" y="86" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="240" y="86" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="135" fill="var(--muted)" font-size="10.5" text-anchor="end">3</text><rect x="120" y="116" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="116" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="180" y="116" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="210" y="116" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="240" y="116" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="165" fill="var(--muted)" font-size="10.5" text-anchor="end">4</text><rect x="120" y="146" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="146" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="180" y="146" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="210" y="146" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="240" y="146" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="195" fill="var(--muted)" font-size="10.5" text-anchor="end">5</text><rect x="120" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="180" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="210" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="240" y="176" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="300" y="60" width="18" height="18" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="326" y="74" fill="var(--muted)" font-size="10.5">readable (itself included)</text><rect x="300" y="92" width="18" height="18" rx="3" fill="var(--accent)" stroke="var(--accent)"/><text x="326" y="106" fill="var(--muted)" font-size="10.5">diagonal: predicts the next</text><rect x="300" y="124" width="18" height="18" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><text x="326" y="138" fill="var(--muted)" font-size="10.5">blocked: future tokens</text><text x="260" y="232" fill="var(--muted)" font-size="10.5" text-anchor="middle">the representation at t reads 1…t only, so many positions are scored in one parallel pass</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): rows are predicting positions, columns are the inputs they may read</p>

| Current input position | Can read | Prediction target |
| --- | --- | --- |
| [BOS] | [BOS] | A |
| A | [BOS], A | teddy |
| teddy | [BOS], A, teddy | bear |
| bear | [BOS], A, teddy, bear | [EOS] |

"Parallel" means the forward computations at different positions do not depend on each other; it does not cancel the causal condition. Position 2's representation contains nothing from position 3, so predicting "what position 3 is" is still a genuine prediction rather than a copy.

## 5. Where does cross-entropy come from?

Do not memorise the formula. Take a sequence x₁,…,x_T with model parameters θ and walk through four questions, each doing exactly one thing. The single-token cross-entropy `−ln p(real)` is already defined in [lecture 1 concept 7](basics.html#part-8); what is derived here is its form for a whole sequence.

**Step 1: what do we want to maximise?** The probability the model assigns to the training data. The chain rule splits the sequence probability into per-token conditionals:

```text
Pθ(x₁,…,x_T)=∏ₜ Pθ(xₜ | x_<t)
```

**Step 2: products are awkward.** Every P lies in (0, 1), and multiplying a thousand of them underflows floating point. Take the logarithm and the product becomes a sum:

```text
ln Pθ(x₁,…,x_T)=Σₜ ln Pθ(xₜ | x_<t)
```

**Step 3: optimisers minimise.** Add a minus sign so "maximise log-probability" becomes "minimise negative log-likelihood":

```text
−Σₜ ln Pθ(xₜ | x_<t)
```

**Step 4: do not let the number grow with length.** A 100-token sequence naturally has a larger total than a 10-token one, which does not mean the model is worse. Divide by the number of scored tokens T to get the mean loss per token:

```text
L_CE=−(1/T) Σₜ ln Pθ(xₜ | x_<t)
```

Real implementations use a numerically stable log-softmax or an equivalent, not an actual product of the whole sentence that might underflow before the log is taken.

### One sequence worked by hand

Suppose the four real target tokens receive conditional probabilities `[0.5,0.25,0.8,0.5]`:

| Target position | Probability of the target token | Term −ln p |
| --- | --- | --- |
| 1 | 0.5 | 0.6931 |
| 2 | 0.25 | 1.3863 |
| 3 | 0.8 | 0.2231 |
| 4 | 0.5 | 0.6931 |

```text
sequence probability=0.5×0.25×0.8×0.5=0.05
total negative log-likelihood=0.6931+1.3863+0.2231+0.6931≈2.9957 nats
mean loss=2.9957/4≈0.7489 nats/token
```

These numbers come from targets under different prefixes, so they are not required to sum to 1; it is each position's own full vocabulary distribution that must be normalised.

### The loss is a single number — how does the gradient know where to go?

For one position, let z be the logits, p=softmax(z), and y the real token:

```text
∂(−ln p_y)/∂z_i = p_i − 1[i = y]
with p=[0.5793,0.2131,0.1293,0.0784] above and y=t:
gradient = [−0.4207, +0.2131, +0.1293, +0.0784]
```

Read it like this: the real token has a negative gradient, so gradient descent raises its logit; every other candidate has a positive gradient and is pushed down; the components sum to zero, exactly matching "move probability from elsewhere onto the right position". **So although the loss is one scalar, the gradient gives every candidate a direction and a magnitude.**

## 6. Bits per byte: comparing on a different denominator

First, a mistake that is easy to make. You trained a model and its validation loss is 0.75 nats/token; a friend's model shows 1.50. Is yours better?

Not necessarily. If your tokenizer cuts the same text into 4 tokens and your friend's into 2, then for the **same text** and the **same total probability** your model is simply spreading the same loss over more tokens, so the mean is lower. The nats/token denominator depends on the tokenizer, so the number cannot be compared directly across models.

BPB swaps in a denominator that does not depend on the tokenizer — the byte count of the original text:

```text
BPB = L_CE × T / B / ln(2)
T: number of scored tokens; B: bytes of the underlying text
```

<div class="l3-figure-scroll"><svg viewBox="0 0 520 226" role="img" aria-label="Byte normalisation: the same 10-byte text is cut into 4 or 2 tokens, so the mean token loss differs while the per-byte value is identical" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">One 10-byte text, two tokenization granularities</text><text x="112" y="58" fill="var(--muted)" font-size="11" text-anchor="end">bytes</text><rect x="120" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="134" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">A</text><rect x="150" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="164" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">·</text><rect x="180" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="194" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">t</text><rect x="210" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="224" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">e</text><rect x="240" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="254" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">d</text><rect x="270" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="284" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">d</text><rect x="300" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="314" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">y</text><rect x="330" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="344" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">·</text><rect x="360" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="374" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">b</text><rect x="390" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="404" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">e</text><text x="112" y="94" fill="var(--muted)" font-size="11" text-anchor="end">4 tokens</text><rect x="120" y="78" width="58" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="149" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">A</text><rect x="180" y="78" width="88" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="224" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">ted</text><rect x="270" y="78" width="88" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="314" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">dy</text><rect x="360" y="78" width="58" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="389" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">be</text><text x="112" y="128" fill="var(--muted)" font-size="11" text-anchor="end">2 tokens</text><rect x="120" y="112" width="148" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="194" y="128" fill="var(--ink)" font-size="10.5" text-anchor="middle">A ted</text><rect x="270" y="112" width="148" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="344" y="128" fill="var(--ink)" font-size="10.5" text-anchor="middle">dy be</text><text x="20" y="162" fill="var(--muted)" font-size="10.5">fine tokens: 2.9957 / 4 = 0.7489 nats/token</text><text x="20" y="182" fill="var(--muted)" font-size="10.5">coarse tokens: 2.9957 / 2 = 1.4979 nats/token</text><text x="260" y="212" fill="var(--accent)" font-size="11" text-anchor="middle" font-weight="600">divide by the same 10 bytes and ln2 → both give 0.4322 bits/byte</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): one text, two tokenizations, comparable once divided by bytes</p>

If the example above covers 10 bytes: `BPB≈0.7489×4/10/ln2≈0.4322 bits/byte`.

If another tokenizer represents the same text with 2 tokens and the total negative log-likelihood happens to be 2.9957 as well, its mean token loss is 1.4979 but its BPB is still about 0.4322. The total likelihood was deliberately held fixed here to isolate the normalisation effect.

<!-- lab:l3-bpb-normalize -->

**Why divide by ln 2:** cross-entropy is measured in nats (natural log). Converting to base-2 logarithms divides by ln2 and yields bits, so BPB reads as "how many bits per byte of this text, on average". It is a quantity related to compression, not the size of the model file.

**Boundaries:** BPB unifies the unit of measurement; it does not make model distributions, corpus preprocessing, UTF-8 byte conventions or evaluation boundaries identical. Nor is it a direct measurement of "how much storage each token really occupies".

## 7. Which positions get scored?

Positions such as padding usually do not enter the objective, and the averaging denominator is the number of valid scored tokens. Whether document boundaries, BOS/EOS and cross-document attention are isolated depends on the training setup.

The next chapter covers how corpora are concatenated or packed and whether cross-document attention is isolated; SFT then adds a loss mask over the answer, covered in [SFT](l3-sft.html).

## Check your understanding

<details><summary>The whole sentence is in the training input — can every position see the future?</summary><p>No. The causal mask limits what each position can read, and the targets are built by shifting one place. What is parallel is the computation at different positions, not the removal of the causal condition.</p></details>
<details><summary>Why might model A have a lower CE/token without compressing the same text better?</summary><p>Tokenizer granularity changes the denominator. Control the data and the scoring convention, then look at total negative log-likelihood or a per-byte normalised metric.</p></details>
<details><summary>The loss is one number — why can different candidates move in different directions?</summary><p>Because backpropagation yields the partial derivative p−onehot for each logit: the correct token is raised while the others are lowered in proportion to their probability. A scalar loss and per-candidate gradients are not in conflict.</p></details>
<details><summary>What does teacher forcing cost?</summary><p>Training always sees the correct prefix; inference sees a prefix the model produced itself. That distribution gap is where the exposure-bias discussion starts, and training on samples is only one way to soften it.</p></details>

Source: PDF pages 8–22; the formulas on pages 21 and 22 were checked visually. The softmax, probabilities, gradients, byte counts and tokenization comparison are teaching constructions, not measurements of a real model.
