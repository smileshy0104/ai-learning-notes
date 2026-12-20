---
slug: l4-overview
title: "Lecture 4 overview: from reward to policy update"
collection: cme295
lecture: 4
lang: en
description: Score two answers about Teddy and see how the scoring rule changes what the model learns.
order: 10
kind: lesson
status: published
tags: [Lecture 4, RL, PPO, GRPO]
---

## Both answers get the location right. Why check the reasoning?

> Teddy is in a sealed box. Someone carries the box to the kitchen without opening it. Where is Teddy now?

<div class="intro-example">
<div><span>Answer A</span><span>Teddy <strong>stayed inside</strong> the box and went with it to the kitchen.</span></div>
<div><span>Answer B</span><span>Teddy <strong>climbed out</strong> of the box and walked to the kitchen.</span></div>
</div>

Would you give both answers full marks? Both end with “the kitchen”. Read the question again and you’ll see the problem with B. How could Teddy climb out of a sealed box?

Recall Lecture 3. Pretraining teaches a model to predict the next token, a small piece of text, given the text so far. In supervised fine-tuning (SFT), we can give the model A as a demonstration. In reinforcement learning (RL), the model tries an answer first. A rule or a model trained on human preferences then gives it a score called a **reward**.

**How can a score make the model more likely to write A next time?**

## What happens when you change the scoring rule?

Suppose the model can choose only A or B, with equal chances at first. The way it assigns probabilities to answers for a given question is its **policy**. Drawing an answer at random according to those probabilities is **sampling**.

Switch the scoring rule and watch the green bars. Both runs start from the same point. The answers and probabilities are teaching examples.

<!-- lab:l4-teddy -->

- **Check the location alone** and both answers earn 1. The average score stays at 1 however often the model chooses A. The rule gives it no reason to prefer A.
- **Also check the sealed box condition** and A earns 1 while B earns 0. As the probability of A rises from 50% to about 55%, the long-run average score rises from 0.50 to about 0.55. That average is the **expected reward**.

Here we use the probabilities of both answers to calculate the average update direction. Training on a finite sample introduces noise, so even equally rewarded answers can produce a change on a single step.

<details><summary>Where does 55% come from?</summary><p>Use the two-choice model from the policy gradient chapter. Think of the parameter θ as a dial. Turning it up makes A more likely. The sigmoid function converts the setting to a probability p = 1 / (1 + e<sup>−θ</sup>). Initially θ = 0, so p = 0.5.</p><p>With location alone, the expected reward is always 1 and its gradient is zero. With the extra check, the expected reward is p and its gradient is p(1 − p) = 0.25. For a visible change, choose a learning rate of 0.8. One gradient ascent step gives θ = 0 + 0.8 × 0.25 = 0.2, so p ≈ 0.5498. The learning rate sets the step size.</p></details>

## How does the score reach the model?

A language model writes one token at a time. After “Teddy”, it assigns probabilities to possible continuations. Choosing “stayed” or “climbed” changes the context for everything that follows.

<div class="model-pipeline">
<div><strong>Read</strong><span>Sealed box</span></div><b>→</b>
<div><strong>Generate</strong><span>Sample text</span></div><b>→</b>
<div><strong>Score</strong><span>Get reward</span></div><b>→</b>
<div class="model-pipeline-focus"><strong>Gradient</strong><span>Find direction</span></div><b>→</b>
<div><strong>Update</strong><span>Adjust weights</span></div><b>→</b>
<div><strong>Try again</strong><span>New probabilities</span></div>
</div>

Focus on the **gradient**. The training program can look back at the probability the model assigned to each token it chose. How would the log probability of that answer change if we nudged the parameters? Its gradient describes that sensitivity. Weight these gradients by reward and average over many samples to estimate which way to move the parameters to raise expected reward. This is the idea behind **policy gradients**.

Now give B a zero. Can the score alone tell you whether “climbed out” or “kitchen” caused the problem? Working out which steps contributed to the outcome is called **credit assignment**. The lecture returns to Teddy to show how a teacher can give more detailed feedback where “climbed” appears.

## Questions to follow through Lecture 4

The chapters follow the slides. Physical PDF page numbers count the cover as page 1.

| Question | Reading | PDF pages |
| --- | --- | --- |
| How does feedback change when the model tries its own answers? | Introduction and recap | 1–11 |
| Who scores the answer? | [RL and reward](l4-rl-rewards.html) | 12–23 |
| How can we make high-scoring answers more likely? | [Policy gradients and REINFORCE](l4-policy-gradient.html) | 24–33 |
| How much better than usual? Which step helped? | [Baselines and credit assignment](l4-baselines.html) | 34–40 |
| How can we reuse costly samples and avoid large updates? | [Importance sampling](l4-importance.html) · [PPO](l4-ppo.html) | 41–58 |
| How far can small steps take us from the starting point? How does this connect to DPO? | [KL and three policies](l4-kl-policies.html) | 59–66 |
| Can the average score on several attempts replace a learned value baseline? | [GRPO](l4-grpo.html) | 67–94 |
| How do length, difficulty and exploration affect training? | [DAPO and Dr. GRPO](l4-grpo-refinements.html) | 95–110 |
| Where can a teacher help as the student writes? | [On-policy distillation](l4-opd.html) | 111–134 |
| Can you explain one update? | [Review and self-test](l4-review.html) | 135 |

## Notation to look up as you read

The **current policy** learns, the **old policy** generated this batch, and the **reference policy** provides a long-term comparison.

| Symbol | Meaning | How to read it |
| --- | --- | --- |
| x, y | Prompt, complete answer | x is the box question and y is the full text of A or B |
| s, a | State, action | s includes the question and text so far, a is the next token |
| R, r | Return, step reward | With only a final reward and no discounting, the return equals the final score |
| πθ | Current policy | Parameters θ determine how likely A is now |
| π_old | Old policy | Fixed within a batch and refreshed for new sampling |
| π_ref | Reference policy | Usually frozen across batches to measure drift |
| ρ | Probability ratio | Current divided by old probability for the same choice in the same context |
| A | Advantage | How much better than the baseline, unrelated to the label on answer A |
| J | Objective to maximise | For example, expected reward. To minimise a loss, use L = −J |

Slides 8–10 point out that papers may use r for a ratio and L for an objective to maximise. **Who sampled the answer? What stays fixed? Which parameters are we differentiating with respect to? Are we maximising or minimising?**

For background, see [the basic toolbox](basics.html) and [Lecture 3 on RLHF](l3-rlhf.html).

These notes follow the slides and English transcript. Teddy appears on pages 111–134. The two-choice calculation is a teaching supplement. Later chapters use discrete sums to explain trajectory integrals. Generalised advantage estimation (GAE) is optional.
