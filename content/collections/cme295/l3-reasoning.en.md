---
slug: l3-reasoning
title: "Reasoning training: verifiable rewards and GRPO intuition"
collection: cme295
lecture: 3
lang: en
description: "Use care constraints and within-group rewards to understand reasoning training, separating checkable results, explanatory text, advantage and a full policy update."
order: 90
kind: lesson
status: published
tags: [Reasoning, GRPO, Verifiable rewards, Advantage]
---

## 1. What does “reasoning” mean in this course?

PDF pages 91–124 use an operational definition: solving problems that need computation or combining conditions. That differs from merely recalling “what is the course code”, though real tasks often require both knowledge and reasoning.

Lecture 2’s CoT prompting tried to improve results by demonstrating step-by-step output; this lecture discusses training to improve such tasks, rather than writing “please think” in the prompt every time.

In [DPO](l3-dpo.html) we already had two answers and a human choice. Suppose instead we know how to check a solution but have no worked demonstration. **Can the model try several times and learn from the differences between successes and failures?**

**Verifiable rewards** answer “How do we score an attempt?” **GRPO** addresses “How do we use scores from several attempts at the same problem to update the model?” They can be used together or separately.

## 2. Start with a verifiable task

Fixed rules: Brown may only be hand-washed; Panda may be machine washed but not tumble dried; Polar allows both. Machine wash takes 15 minutes, tumble drying 15 minutes, and the owner leaves in 30 minutes. Ignore handling time and require **machine wash plus tumble dry**.

| Toy | Machine washable | Tumble dry allowed | Satisfies the request within 30 minutes? |
| --- | --- | --- | --- |
| Brown | no | not stated | no |
| Panda | yes | no | no |
| Polar | yes | yes | yes, 15+15=30 |

A short checkable explanation: “only Polar satisfies both equipment conditions, and the total time is 30 minutes”. The classroom example is a logic-constraint puzzle, not general laundry advice.

<figure class="rlhf-map"><figcaption>Figure 1 · Checking the conditions on PDF pages 123–124</figcaption><div><span>Brown</span><b>→</b><span>Hand wash only</span><b>→</b><strong>Fails the first check</strong></div><div><span>Panda</span><b>→</b><span>Washer only</span><b>→</b><strong>Fails the dryer check</strong></div><div><span>Polar</span><b>→</b><span>Both allowed<br>15 + 15 = 30</span><b>→</b><strong>Finishes just in time</strong></div></figure>

Move departure one minute earlier. Even Polar now misses the deadline. Keep a variant like this for evaluation to see whether the model uses the time constraint.

## 3. What is a verifiable reward?

**Definition:** feedback on a candidate output that can be re-checked through explicit rules, answer comparison or program tests. For example:

- an age calculation compared against fixed years.
- code passing hidden tests.
- output satisfying the conditions stated in the problem.

### How would you grade these four answers?

Sample four complete answers independently from the same model for this prompt. Each attempt is a **rollout**. These synthetic examples include a final choice and a short justification.

| ID | Final choice | Justification |
| --- | --- | --- |
| 1 | Polar | Both machines are allowed and 15 + 15 = 30 minutes. |
| 2 | Polar | Both machines are allowed and 15 + 15 = 20 minutes. |
| 3 | Panda | Polar can use the dryer, so I choose Panda. |
| 4 | Brown | Hand washing counts as machine washing. |

If a program searches the whole response for `Polar`, what happens to answer 3? Try checking just the final choice, then checking the justification as well. A pass earns 1 and a failure earns 0.

<!-- lab:l3-verifier -->

Keyword matching rewards answer 3 by mistake. Checking the choice catches that but still gives answer 2 full credit for faulty arithmetic. The last check accepts only answer 1. The demo uses pre-labelled constraints and arithmetic checks to simulate grading a justification. It cannot interpret arbitrary prose. **The verifier can only certify what it checks.**

For the next example, check only the final choice. Answers 1 and 2 tie. Keep that loophole in mind as we work out the advantages.

**Verification has limits too:** thin test coverage, a wrong answer parser, or a program exploiting a test loophole can all produce high reward with wrong behaviour. Using a program does not remove the need to check the reward.

The slides list HumanEval, CodeForces, SWE-bench, AIME and GSM8K, representing different tasks; a single benchmark is not the whole of real-world reasoning ability.

## 4. Keep explanations, internal computation and billing apart

A model may emit intermediate tokens used for computation, while a product may show only a summary. A visible explanation is not necessarily a faithful record of the internal causal process, and fluency does not prove the reasoning is correct.

The slides show `<think>…</think>` as one format example; not every API uses the same tokens, and demanding specific tags is no guarantee of a genuine internal trace. In practice, ask for conclusions, short justifications, citations and independent verification.

Whether reasoning tokens count towards budget, context and billing depends on the specific service version. Product screenshots and their years are only a snapshot of the slides.

## 5. What does GRPO do?

GRPO = Group Relative Policy Optimization. Slides 110–122 give the intuitive pipeline:

<figure class="rlhf-map"><figcaption>Figure 2 · Follow one group through scoring</figcaption><div><span>One prompt<br>Four attempts</span><b>→</b><span>Check final choices</span><b>→</b><strong>Rewards<br>1, 1, 0, 0</strong></div><div><span>Group mean<br>0.5</span><b>→</b><span>Subtract mean and divide by standard deviation</span><b>→</b><strong>Advantages<br>+1, +1, −1, −1</strong></div></figure>

**Why use the same problem?** A lower score on a different task could reflect its difficulty. GRPO samples several attempts from the same policy on one prompt and uses their mean reward as a baseline. This avoids training a separate value model for the baseline. We still need a way to score the attempts.

### From rewards to advantages in three steps

1. **Find the baseline.** The mean is `(1 + 1 + 0 + 0) ÷ 4 = 0.5`. Half of this sample passed. Future success rates may differ.
2. **Measure spread.** The deviations are `+0.5, +0.5, −0.5, −0.5`. They cancel when added, so square them, average and take a square root. The population standard deviation is `√[(0.25 + 0.25 + 0.25 + 0.25) ÷ 4] = 0.5`.
3. **Use a common scale.** Answer 1 is `0.5 ÷ 0.5 = 1` standard deviation above average. Answer 3 is one below. Its reward is zero and its advantage is negative.

**Advantage** says how much better a candidate is than a baseline. A common teaching normalisation is `Aᵢ=(rᵢ−group mean)/(group std+ε)`. Variants differ in whether they standardise, and in sequence-level versus token-level treatment.

This demo uses the population standard deviation, ignores the tiny ε for non-zero groups, and sets the advantage to 0 when the variance is 0:

<!-- lab:l3-group-advantage -->

Try “all correct” and “all wrong”. Their means are 1 and 0 respectively, yet every advantage is zero. **Track pass rates too**, since advantages alone conceal how well the group did.

Return to answer 2. With only the choice checked it gets advantage +1. Checking the justification gives rewards `[1,0,0,0]`, mean 0.25 and standard deviation about 0.4330. Its advantage becomes `−0.25 ÷ 0.4330 ≈ −0.5774`. Changing the verifier reverses the learning signal.

## 6. How can an advantage change the next answer?

**Supplementary example for the first update only.** Reduce the task to one binary action, choosing Polar or any other toy. One parameter z sets the probability of Polar to `p = σ(z)`. Start at `z = 0`, so `p = 0.5`. Keep the four advantages from grading final choices fixed.

Recall [the RLHF policy gradient](l3-rlhf.html). A simplified sample loss is `−advantage × ln P(sampled action)`. Positive advantage encourages that choice and negative advantage discourages it. **If the advantages sum to zero, do the updates cancel?**

<details><summary>Why do all four attempts push z up?</summary><p>Attempts 1 and 2 chose Polar. Each loss is −ln p with derivative p − 1 = −0.5 with respect to z. Attempts 3 and 4 chose other toys. Each has advantage −1 and loss ln(1 − p), whose derivative is −p = −0.5. The mean gradient is −0.5. With teaching learning rate 1, z becomes 0 − 1 × (−0.5) = 0.5 and p = σ(0.5) ≈ 0.6225.</p></details>

Encouraging Polar and discouraging the alternative point the same way in this binary example. Polar rises from 50% to about 62.25%. Whether the model can add the times correctly still needs testing.

### What changes in real training?

| Role | Question | What changes? |
| --- | --- | --- |
| Sampling policy π_old | How likely was this token at collection time? | Fixed for this batch, refreshed for later samples |
| Current policy πθ | How likely is that token now? | The optimiser updates its parameters |
| Reference π_ref | How far have we drifted from a chosen starting point? | Usually frozen when reference KL is used |

Before the first update the current and sampling policies coincide, giving a probability ratio of 1. Reusing the batch after an update introduces differences. Clipping limits the objective’s incentive for certain large changes. Reference KL controls drift relative to a separate baseline.

The single-action example omits token aggregation, clipping and reference KL. See [GRPO in Lecture 4](l4-grpo.html) for the full objective.

The slide diagram uses a generic “Reward Model” box, but verifiable tasks can be scored directly by rules or tests without training a human-preference RM. Do not conclude from the diagram that every reasoning RL setup trains a separate reward model.

## 7. The difficulty of sparse rewards

A whole answer being right or wrong often gives one reward, which cannot say which step went wrong. If the whole group is correct or all wrong, the within-group signal may also be insufficient.

It is not true that “reasoning training can only use a final reward”: process supervision, tool feedback, other dense signals and mixed objectives are all options. What is described here is the outcome-reward, within-group comparison approach the slides focus on.

Longer outputs may appear in particular experiments, but **longer is not more correct**. Watch accuracy, token cost, stability and generalisation to new tasks together.

Answer 2 got the toy right and the arithmetic wrong. One overall score gives little guidance about which part to keep. In [on-policy distillation](l3-distillation.html), the student writes its own answer and a teacher offers finer guidance at each position it reaches.

## Check your understanding

<details><summary>Why does answer 3 receive a negative advantage for a zero reward?</summary><p>The reward records whether it passed. The advantage compares it with the mean. Zero falls below 0.5, giving −1 after standardisation.</p></details>
<details><summary>Can we keep the same answer key with a 29-minute deadline?</summary><p>Both steps require 30 minutes in total. The verifier must allow “none of the toys” instead of always accepting Polar.</p></details>

<details><summary>Why are all advantages 0 in the demo when the whole group is correct?</summary><p>Every reward equals the mean, so within-group comparison has no variation. This demo handles zero standard deviation safely; real training may skip the group, resample or use another objective, and must state its convention.</p></details>
<details><summary>With a final-answer reward, can independent testing be dropped?</summary><p>No. The training reward itself can have loopholes, and models adapt to them. Unseen problems, hidden tests and human review are still needed.</p></details>

Source: PDF pages 91–124; pages 100, 110 and 118–120 were visually checked. No operation to extract hidden chains of thought was reproduced. The numeric advantages are teaching additions.
