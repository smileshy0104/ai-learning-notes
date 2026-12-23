---
slug: l4-importance
title: "Importance sampling: why a current/old policy probability ratio appears"
collection: cme295
lecture: 4
lang: en
description: The model’s chance of answering correctly rose from 50% to 80%. How much should each old answer count when estimating the new average score?
order: 50
kind: lesson
status: published
tags: [Importance sampling, Old policy, Rollout]
---

## 1. The model improved. Can we still use its old answers?

Remember Teddy in the sealed box? Someone carried the box into the kitchen. We’ll award 1 for “kitchen” and 0 for “living room”.

Suppose we saved 10 answers from early in training. Exactly 5 were correct. The model has since trained for several more rounds. For this example, assume we know its true performance today.

<div class="intro-example">
<div><span>Old policy</span><span>When it generated the batch, the model chose “kitchen” with probability <strong>50%</strong>.</span></div>
<div><span>Current policy</span><span>After training, the probability of “kitchen” is <strong>80%</strong>.</span></div>
</div>

The old answers average 5 ÷ 10 = 0.5. Repeated draws from the current model would average 0.8. **Every answer was graded correctly. The proportions of the two answers changed.**

Why bother with the old answers? Generating a long answer means writing one token before deciding what comes next. Sampling a response from scratch is a **rollout**. With the complete answer available, we can feed its text to the current model and compute the probabilities of the chosen tokens across positions in parallel in one forward pass. This is **teacher forcing**. Each position still sees only its own preceding context.

Reusing answers saves repeated generation. We still pay for fresh probability calculations and backpropagation.

## 2. Why divide the current probability by the old one?

Imagine two stacks of answers. In 10 draws the old policy produces 5 kitchen and 5 living room answers on average. Under the current policy we want those answers to count as 8 and 2 respectively.

| Answer | Old count | Desired count | Weight per old answer |
| --- | --- | --- | --- |
| Kitchen | 5 | 8 | 8 ÷ 5 = **1.6** |
| Living room | 5 | 2 | 2 ÷ 5 = **0.4** |

This is **importance sampling**. Keep the samples and adjust their contributions to the average. We call the weight ρ (rho).

```text
ρ = desired proportion ÷ sampling proportion
  = current probability ÷ old probability

Kitchen       0.8 ÷ 0.5 = 1.6
Living room   0.2 ÷ 0.5 = 0.4
```

To check the order of division, ask whether a kitchen answer should count more or less now that the model chooses it more often. It should count more, so its weight must exceed 1. **A weight of 1.6 counts an old answer as 1.6 copies. The reward for being correct remains 1.**

<details><summary>If we know the current probability is 80%, why estimate the average?</summary><p>With only two answers, we can list every probability and reward and use the exact expectation to check our method. A long essay has a huge number of possible versions. We can compute how likely the current model is to write a particular old essay. To find the total probability of all passing essays, we would also have to know which other versions pass. Sampling lets us evaluate a subset.</p></details>

## 3. Will a different batch still give 0.8?

Start with the batch containing 5 correct answers. Multiply each score by its weight, sum the contributions and divide by the original number of answers.

```text
Kitchen       5 answers × 1.6 × 1 point  = 8
Living room   5 answers × 0.4 × 0 points = 0

Estimated mean = (8 + 0) ÷ 10 = 0.8
```

Switch batches. Each tile represents one answer, grouped by correctness. All three batches come from the same old policy with a 50% chance of “kitchen”. Only the observed number of correct answers changes. The probabilities and batches are teaching examples.

<!-- lab:l4-importance -->

- **4 correct** gives 4 × 1.6 ÷ 10 = 0.64. The old policy still assigns probability 0.5 to “kitchen”, so its weight remains 0.8 ÷ 0.5.
- **7 correct** gives 7 × 1.6 ÷ 10 = 1.12. This even exceeds the maximum score on a single answer!

How can the estimate exceed 1? The weights in this batch sum to 7 × 1.6 + 3 × 0.4 = 12.4. Ordinary importance sampling divides by the fixed sample count of 10. The sum of weights varies between batches, so the estimate can exceed 1. The model’s true probability of a correct answer remains 80%.

As we saw in the [previous chapter](l4-baselines.html), an individual estimate can miss the target by a wide margin. The guarantee concerns the **long-run average**. As we independently draw more batches from the old policy and average the estimates, the result converges to 0.8.

## 4. Turn the calculation into a formula

Fix the prompt x. Let y be a complete answer and f(y) the quantity we want to average, such as a score. Omit the common prompt x for clarity. Consider one answer’s contribution.

```text
Old probability × weight × score
= old probability × (current probability ÷ old probability) × score
= current probability × score
```

Sum over all possible answers to get the expectation identity from the lecture. The subscript on E tells us which policy supplies the samples.

```text
ρ(y) = πθ(y) / π_old(y)

E_{y ~ πθ}[f(y)]
= Σ_y πθ(y) f(y)
= Σ_y π_old(y) × ρ(y) × f(y)
= E_{y ~ π_old}[ρ(y) f(y)]
```

Every answer possible under the current policy must also be possible under the old one. This is the **support condition**. The relevant expectations must also exist.

- If the old policy could never choose “kitchen”, its probability was zero. We could never draw that answer or divide by its probability.
- If the old probability was just 1% and the current one is 80%, the weight is 0.8 ÷ 0.01 = 80. A single lucky draw can change the estimate dramatically. That limits how long we can reuse old samples.

## 5. How do we weight an answer with many tokens?

Compare the two policies on **the same prefix and the same chosen token**. Here is a fixed-length teaching example with two token choices.

| Context | Chosen token | Old probability | Current probability | Ratio |
| --- | --- | --- | --- | --- |
| Prompt | in the | 0.50 | 0.60 | 1.2 |
| Prompt + in the | kitchen | 0.50 | 0.45 | 0.9 |

The model is now more likely to start with “in the”, but slightly less likely to follow it with “kitchen”. Has the whole answer “in the kitchen” become more common?

```text
Old answer probability       0.50 × 0.50 = 0.25
Current answer probability   0.60 × 0.45 = 0.27
Whole-answer ratio           0.27 ÷ 0.25 = 1.08
Product of token ratios      1.2 × 0.9 = 1.08
```

The probability rose from 25% to 27%, a relative increase of 8%. Conditional probabilities multiply, so the ratios **multiply** too. Averaging them would give 1.05, which disagrees with the direct calculation.

<details><summary>Why does the code subtract log probabilities?</summary><p>Let sₜ contain the prompt and all text before step t, and let yₜ be the chosen token. Natural logs turn division into subtraction and products into sums.</p><pre><code>ln ρₜ = ln πθ(yₜ | sₜ) − ln π_old(yₜ | sₜ)
ln ρ_sequence = Σₜ ln ρₜ
ρ_sequence = exp(ln ρ_sequence)</code></pre><p>With B answers and T positions each, both arrays of chosen-token log probabilities have shape B × T. Elementwise subtraction keeps that shape. Mask padding and sum over time to get B sequence log ratios.</p></details>

The next chapter on [PPO](l4-ppo.html) uses local ratios ρₜ to track how the model’s preference for an action changed at a prefix sampled earlier. PPO combines those ratios with advantages to build a **surrogate objective**, a convenient approximation for training. The exact whole-answer identity above does not carry over to a token-level clipped objective.

## 6. What do we recompute during training?

<div class="model-pipeline">
<div><strong>Old policy</strong><span>Sample a batch</span></div><b>→</b>
<div><strong>Save</strong><span>Old probabilities and rewards</span></div><b>→</b>
<div><strong>Current policy</strong><span>Score again</span></div><b>→</b>
<div class="model-pipeline-focus"><strong>Ratio</strong><span>Current ÷ old</span></div><b>→</b>
<div><strong>Update</strong><span>Repeat small steps</span></div><b>→</b>
<div><strong>Refresh</strong><span>Sample again</span></div>
</div>

Initially the policies coincide and ρ = 1. After a parameter update, recompute the current probabilities for the same text while keeping the denominator at the recorded sampling probabilities. Replacing both with current values would always give 1 and hide the change.

Within a batch, we usually hold prompts, sampled tokens, old log probabilities, rewards and precomputed advantages A fixed. When minimising `−ρA`, gradients flow through the current probability in the numerator. The old policy identifies the source of the batch. The reference policy π_ref serves as a longer-term comparison. Both stay fixed during this loss update.

## Check your understanding

<details><summary>The old policy chose kitchen with probability 50%. Only 4 of 10 samples say kitchen. Should the denominator be 0.5 or 0.4?</summary><p>Use 0.5, the probability at sampling time. The 0.4 is the frequency observed in this particular batch.</p></details>
<details><summary>Can the model learn when ρ = 1 before the first update?</summary><p>Yes. The numerator comes from the current model and the denominator is a fixed record. Even when their values coincide, a parameter change can move the numerator, so the ratio can have a nonzero gradient.</p></details>
<details><summary>Does the exact identity still hold after clipping large ratios?</summary><p>Clipping changes the contributions of some samples and generally introduces bias. The next chapter shows how the sign of the advantage determines when PPO stops encouraging movement in a particular direction.</p></details>

Based on PDF pages 33 and 51–55 and the board derivation. The batches, extreme weights and two-token split are teaching examples.
