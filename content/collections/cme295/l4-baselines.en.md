---
slug: l4-baselines
title: "Baselines and credit assignment: a high reward is not automatically better"
collection: cme295
lecture: 4
lang: en
description: A wrong answer earns 100 points. Switch baselines to see why both samples can push the dial the same way, then find the faulty step in Teddy’s story.
order: 40
kind: lesson
status: published
tags: [Baseline, Variance, Credit assignment]
---

## 1. What if every answer gets 100 extra points?

Continue the [two-choice experiment](l4-policy-gradient.html). Teddy is inside a sealed box carried to the kitchen. The model is equally likely to answer “kitchen” or “living room”. Now the teacher adds 100 points to every answer.

<div class="intro-example">
<div><span>Correct</span><span>“Kitchen” goes from 1 to <strong>101 points</strong>.</span></div>
<div><span>Wrong</span><span>“Living room” goes from 0 to <strong>100 points</strong>.</span></div>
</div>

The gap is still one point. Suppose the model samples “living room” and we train on it using the last chapter’s algorithm. Will it be more likely to get the question right or wrong next time?

Recall the dial θ. **Turning right favours the kitchen. Turning left favours the living room.** At θ = 0, the log-probability gradients are +0.5 and −0.5 respectively. Substitute the new scores into the formula.

```text
Sample gradient g = reward × log-probability gradient

Kitchen       101 × (+0.5) = +50.5    right
Living room   100 × (−0.5) = −50      left
```

Sampling “living room” pushes the model towards **making the same mistake more often**. The reward of 100 is positive, so it preserves and amplifies the direction that makes this answer more likely.

If we keep drawing from the same starting policy, each outcome occurs half the time on average. The mean is `0.5 × 50.5 + 0.5 × (−50) = 0.25`. This points the right way, yet either individual estimate lands far from 0.25.

## 2. Is 100 a good score? Choose a reference point

If your usual exam score is 100.5, a score of 100 puts you half a point below your average. In reinforcement learning, a reference value like this is called a **baseline**, written b.

The model currently averages `0.5 × 101 + 0.5 × 100 = 100.5` on this question. Use that as a baseline and see how far above or below average each answer falls.

| Answer | Raw score R | Difference R − b | Interpretation |
| --- | --- | --- | --- |
| Kitchen | 101 | 101 − 100.5 = +0.5 | Above average, encourage |
| Living room | 100 | 100 − 100.5 = −0.5 | Below average, discourage |

Replace the original reward with this difference.

```text
Sample gradient = relative score × log-probability gradient
              g = (R − b) × ∇θ ln πθ(a | s)
```

Here s is the question and text so far, and a is the action taken. When the baseline is the expected return from the current state, subtracting it from the observed return gives an estimate of the action’s **advantage**.

## 3. How can a wrong answer turn the dial to the right?

Choose “Subtract the mean” and watch the arrow beside “living room”. Then try removing just the 100 bonus points. Each run starts at θ = 0 with a 50% chance of each answer. The arrows show which way gradient ascent moves θ.

<!-- lab:l4-baseline -->

Look closely at the two minus signs for “living room”.

- The **relative score** is 100 − 100.5 = −0.5. This answer fell below average.
- The **log-probability gradient** is −0.5. Turning left would make “living room” more likely.

To make “living room” less likely, go the opposite way. That gives `(−0.5) × (−0.5) = +0.25`. For “kitchen” we get `(+0.5) × (+0.5) = +0.25`. **Encouraging the correct answer and discouraging the wrong one point the same way in this two-choice model.**

### How much do individual estimates vary?

Imagine resetting the dial before every draw and recording g. Square each estimate’s distance from the mean and take the average. This is the **variance**. A larger variance means more scatter around the mean.

| Baseline | Kitchen g | Living room g | Mean gradient | Variance |
| --- | --- | --- | --- | --- |
| 0 | +50.5 | −50 | +0.25 | 2525.0625 |
| 100 | +0.5 | 0 | +0.25 | 0.0625 |
| 100.5 | +0.25 | +0.25 | +0.25 | 0 |

<details><summary>Where does 2525.0625 come from?</summary><p>The mean is 0.25. The deviations are 50.5 − 0.25 = 50.25 for the kitchen and −50 − 0.25 = −50.25 for the living room. Each occurs with probability one half. The variance is 0.5 × 50.25² + 0.5 × (−50.25)² = 2525.0625. Subtracting 100.5 makes both estimates exactly equal to their mean, so both deviations are zero.</p></details>

Subtracting 100 recovers the previous chapter’s rewards of 1 and 0. Subtracting 100.5 gives zero variance here because the two outcomes are equally likely and their log-probability gradients have equal magnitude and opposite signs. In real models, the mean return is a common baseline, though other choices may yield lower variance. A poor baseline can even increase it.

## 4. Why does the mean gradient stay the same?

In this example, subtracting the same b from both scores removes the following amount from the mean gradient.

```text
0.5 × b × (+0.5) + 0.5 × b × (−0.5) = 0
```

Does the cancellation still work for unequal probabilities? The probabilities of all possible answers always sum to 1. Any increases must be balanced by decreases elsewhere. The gradients of those probabilities therefore sum to zero.

<details><summary>See the proof for unequal probabilities</summary><p>Fix the state s. The baseline b(s) can vary by prompt or prefix, but the comparison point must be the same whichever action we draw next. Use the previous chapter’s identity π ∇θ ln π = ∇θ π.</p><pre><code>E_{a ~ πθ}[b(s) ∇θ ln πθ(a | s)]
= b(s) Σ_a πθ(a | s) ∇θ ln πθ(a | s)
= b(s) Σ_a ∇θ πθ(a | s)
= b(s) ∇θ 1
= 0</code></pre></details>

Subtracting such a baseline changes individual estimates while preserving the expected gradient. During the policy update, we usually treat the computed baseline as a constant.

**Could we use this draw’s own reward as the baseline?** Subtract 101 for “kitchen” and 100 for “living room”, and R − b is always zero. The learning signal disappears. When estimating a baseline from the same batch, check whether a sampled action influences its own comparison point.

## 5. Can a steadier score identify the faulty step?

Return to the two explanations in the [overview](l4-overview.html). The evaluator now awards 1 for the correct final location. At which words can you tell that one answer violates the question?

<div class="intro-example">
<div><span>Answer A</span><span>Teddy <strong>stayed inside</strong> the sealed box and went with it to the kitchen.</span></div>
<div><span>Answer B</span><span>Teddy <strong>climbed out</strong> of the sealed box and walked to the kitchen.</span></div>
</div>

<details><summary>Compare what you saw with what the evaluator saw</summary><p>You can spot the conflict between “climbed out” and the sealed box. The evaluator sees “kitchen” twice and awards 1 to each answer. Subtracting a common baseline leaves their relative scores identical.</p></details>

Working out which actions deserve credit or blame for an outcome is called **credit assignment**. With one terminal score and a common baseline, every position in this answer shares a weight.

<div class="architecture-map">
<div><strong>Opening</strong>Teddy<small>Weight R − b</small></div>
<div><strong>Explanation</strong>climbed out of the sealed box<small>Weight R − b</small></div>
<div><strong>Location</strong>kitchen<small>Weight R − b</small></div>
</div>

If the weight is positive, even “climbed out” receives a signal encouraging it to recur. Each position can still have a different log-probability gradient. The diagram groups words by meaning. Actual token boundaries may be finer.

To locate the problem, pause after “Teddy” and ask whether “climbed out” would fit the question. This requires more detailed feedback. Estimating the value of different prefixes, checking intermediate steps or asking a teacher model to assess the next choice can help. Each depends on the quality of the evaluator.

## 6. What do the next chapters address?

| Challenge for REINFORCE | Approach |
| --- | --- |
| Individual estimates fluctuate | [PPO](l4-ppo.html) learns a value estimate. [GRPO](l4-grpo.html) compares several answers to one prompt. |
| One score gives little evidence about where things went wrong | Estimate advantages at each step, check the process or use [token-level teacher feedback](l4-opd.html). |
| Repeated updates can move the policy too far | [PPO clipping](l4-ppo.html) limits some incentives to move further. [KL divergence](l4-kl-policies.html) measures drift from a reference. |

## Check your understanding

<details><summary>When does a wrong answer worth 100 push the model to produce it less often?</summary><p>In this example, a baseline above 100 makes the relative score negative. The sample then pushes down the probability of “living room”. At a baseline of 100, its contribution is zero.</p></details>
<details><summary>Does zero variance mean every future answer will be correct?</summary><p>The variance here measures differences between gradient estimates. The model still starts with a 50% chance of being wrong, but either draw gives the same estimate of +0.25.</p></details>
<details><summary>Can a common baseline distinguish answers with equal scores?</summary><p>Subtracting the same value from equal scores leaves them equal. To flag “climbed out”, we need feedback that can evaluate the process.</p></details>

Long answers are expensive to generate. Can we train on the same batch several times? What happens to old samples when the model’s probabilities change? The next chapter introduces [importance sampling](l4-importance.html).

See PDF pages 34–40 and the Teddy example on pages 111–134. The dial, three-baseline comparison and variance arithmetic are teaching supplements.
