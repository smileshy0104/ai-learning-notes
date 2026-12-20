---
slug: l4-policy-gradient
title: "Policy gradient: why reward times the log-probability gradient?"
collection: cme295
lecture: 4
lang: en
description: Use two answers about Teddy to see how reward weights a gradient and why taking logs lets us estimate the update from samples.
order: 30
kind: lesson
status: published
tags: [Policy gradient, REINFORCE, Log derivative]
---

## 1. A correct answer earns 1. Which parameter should increase?

In the [previous chapter](l4-rl-rewards.html), the model completed “Teddy is in the” with “kitchen” and earned 1. Imagine you are responsible for updating the model. Can you tell from that score alone which parameters to increase and which to decrease?

The model has another clue. It assigned a probability to “kitchen” and can calculate how that probability changes when we nudge each parameter. Collect those rates of change into a vector and we have a **gradient**.

<div class="intro-example">
<div><span>Evaluator</span><span>How good was the answer? Assign a <strong>reward R</strong>.</span></div>
<div><span>Model</span><span>Which way would make it more likely? Compute the <strong>log-probability gradient</strong>.</span></div>
<div><span>Training</span><span>Weight the direction by the score to get a <strong>gradient estimate g</strong>.</span></div>
</div>

The simplest version of REINFORCE multiplies these two pieces of information for one sample.

```text
Estimate = reward × gradient of the answer’s log probability
       g = R × ∇θ ln πθ(y | x)
```

Here x is the question, y the sampled answer and πθ(y | x) its probability. We use ln and log for the natural logarithm. The symbol ∇θ means differentiate with respect to the model parameters θ. Read the direction on the right first, then look at the reward that weights it.

## 2. Try one update

For a small teaching example, reset the model to just two answers, “kitchen” and “living room”, each with probability 50%. A correct answer earns 1 and a wrong answer earns 0. We adjust one parameter θ. Think of it as a dial that favours “kitchen” as we turn it up.

**If we sample “living room”, will “kitchen” become more likely after this step?** Switch among the options. Each starts from the same point.

<!-- lab:l4-policy-step -->

- **Sample kitchen.** The reward of 1 preserves the direction that makes “kitchen” more likely. Its probability rises from 50% to about 52.50%.
- **Sample living room.** The reward is 0. Multiplying by zero removes the contribution of this sample. The probability of “kitchen” stays at 50%.
- **Weight by probability.** Give each possible gradient half the weight and take one step with the resulting average. The probability of “kitchen” becomes about 51.25%. This gives us a check on the sampling method.

This basic algorithm has no baseline. Although sampling “living room” carries no direct penalty here, each increase in the probability of “kitchen” reduces the probability of “living room”. The two probabilities must sum to 1.

## 3. Why multiply by reward?

Imagine answering the same question repeatedly. We want the **long-run average score** to rise. Write p for the probability of “kitchen” and 1 − p for “living room”.

```text
Expected reward J = P(kitchen) × its score + P(living room) × its score
                  = p × 1 + (1 − p) × 0
                  = p
```

On this question we can raise the average score by increasing p. If both answers earn 1, the average stays at 1 however we set the dial. That explains why checking only the final location in the [overview](l4-overview.html) failed to distinguish two explanations.

Expand from two answers to all possible answers. The symbol Σ means to add the terms. Fix the question x. Each particular answer y has a fixed score, while the model parameters determine how often each answer occurs.

```text
Average score    J(θ) = Σ_y πθ(y | x) R(x,y)
Differentiate    ∇θ J = Σ_y R(x,y) ∇θ πθ(y | x)
```

**Reward already weights each answer in the objective.** When we differentiate with respect to the parameters, the fixed score stays in front of the probability gradient. We can leave the grading rule alone.

## 4. Why take the log?

The sum gives the right direction, but computing it requires visiting every answer. We can do that for two answers. A long essay has far too many possible versions. We would like the model to draw a few answers and estimate the direction by averaging.

**Sampling already weights answers by their probabilities.** An answer with probability 50% contributes on about half the draws in the long run.

Take the “kitchen” term. Suppose its probability is 0.5, its probability derivative is 0.25 and its reward is 1. Its contribution to the full sum should be 1 × 0.25 = 0.25.

| Method | Value when sampled | Average contribution from kitchen |
| --- | --- | --- |
| Use the probability gradient directly | 1 × 0.25 = 0.25 | 0.5 × 0.25 = 0.125 |
| Divide by the sampling probability first | 1 × 0.25 ÷ 0.5 = 0.5 | 0.5 × 0.5 = 0.25 |

The second row recovers the contribution we need. Where does the log come in? **The derivative of the log of a positive function equals its derivative divided by its value.**

```text
∇θ ln π = (∇θ π) / π
  ∇θ π = π × ∇θ ln π
```

Substitute the second line into the original sum. Here π stands for πθ(y | x) and R for R(x,y).

```text
∇θ J = Σ_y R × ∇θ π
     = Σ_y π × [R × ∇θ ln π]
     = E_{y ~ πθ} [R × ∇θ ln π]
```

The E means to average under the model distribution. **Sampling frequency accounts for π outside the brackets. The expression inside tells us what to compute on each draw.** That gives the formula we started with.

<details><summary>Which assumptions did we use?</summary><p>For a fixed question and answer, reward has no explicit dependence on θ. We use the log identity where probabilities are positive and assume that differentiation and summation can be exchanged. For finitely many answers we can differentiate term by term. Across questions, take another average over prompts x from a fixed distribution D. Implementations usually compute log probabilities with a numerically stable log-softmax.</p></details>

## 5. Work through the numbers

The sigmoid function maps the dial setting θ to a probability p between 0 and 1 for “kitchen”. This two-outcome model is a Bernoulli policy.

```text
p = σ(θ) = 1 / (1 + e^(−θ))
At θ = 0, p = 0.5
dp/dθ = p(1 − p) = 0.5 × 0.5 = 0.25
```

Increasing θ makes “kitchen” more likely and “living room” less likely. That gives the two log-probability gradients opposite signs.

| Sample | Probability derivative | Log-probability derivative | Weighted estimate g |
| --- | --- | --- | --- |
| Kitchen | +0.25 | 0.25 ÷ 0.5 = +0.5 | 1 × 0.5 = +0.5 |
| Living room | −0.25 | −0.25 ÷ 0.5 = −0.5 | 0 × (−0.5) = 0 |

Weight the rows by how often they occur. We get `E[g] = 0.5 × 0.5 + 0.5 × 0 = 0.25`. We found J = p earlier, and differentiating it directly also gives 0.25. An estimate whose expectation equals the true quantity is **unbiased**.

To decide how far to move, choose a learning rate η = 0.2 and take one gradient ascent step using `new θ = old θ + η × g`. Follow a sample of “kitchen”.

<div class="model-pipeline">
<div><strong>Sample</strong><span>Kitchen</span></div><b>→</b>
<div><strong>Score</strong><span>R = 1</span></div><b>→</b>
<div><strong>Gradient</strong><span>1 × 0.5</span></div><b>→</b>
<div><strong>Scale</strong><span>0.2 × 0.5</span></div><b>→</b>
<div><strong>Update θ</strong><span>0 to 0.1</span></div><b>→</b>
<div class="model-pipeline-focus"><strong>New chance</strong><span>≈ 52.50%</span></div>
</div>

The sigmoid gives σ(0.1) ≈ 0.52498. Using the average gradient of 0.25 gives θ = 0.05 and σ(0.05) ≈ 0.51250. The overview used a larger learning rate of 0.8, so the same average gradient took the probability to about 55%.

## 6. How does a single score reach all the tokens?

Return to the three steps in the previous chapter. Multiply conditional probabilities to get the probability of the whole answer. Logs turn the product into a sum, so the gradients add too. Each term conditions on the question and the text so far.

```text
Answer probability = 0.5 × 0.8 × 0.25 = 0.1
Log probability    = ln 0.5 + ln 0.8 + ln 0.25
Log-prob gradient  = ∇θ ln πθ(Teddy | x)
                   + ∇θ ln πθ(is in the | x, Teddy)
                   + ∇θ ln πθ(kitchen | x, Teddy is in the)
```

Keep the dependence of each probability on the model parameters and multiply the sum of the three gradients by the same final reward R. Different contexts and actions can produce different gradients at each step.

REINFORCE repeats this procedure, sampling from the current policy, scoring the answers and averaging the resulting estimates to update the parameters. Estimating an average with random samples is called **Monte Carlo estimation**. A single draw can yield zero, and in real training some samples can even point in opposite directions.

<details><summary>How does one score multiply a gradient with many parameters?</summary><p>Flatten P trainable parameters into a vector of length P. Each token’s log-probability gradient has P components. Stack three such rows into a 3 × P array and sum over time to obtain a vector of length P. The scalar reward R scales every component. This shape illustrates the arithmetic. Backpropagation can accumulate gradients directly.</p></details>
<details><summary>Why a plus sign when most code uses gradient descent?</summary><p>We want to increase expected reward, so we move uphill. With a loss-minimising optimiser, use L = −stopgrad(R) × ln πθ(y | x) for the sampled answer. Treat the reward as constant, hold the sampled tokens fixed and backpropagate through the model’s log probabilities. Gradient descent gives the same update direction.</p></details>

## Check your understanding

<details><summary>Why does sampling “kitchen” give g = 0.5 when the full gradient is only 0.25?</summary><p>We get 0.5 on draws of “kitchen”. Initially this happens half the time. The other half yield zero for “living room”, so the average is 0.25.</p></details>
<details><summary>After sampling from the policy, should we multiply by the answer probability again?</summary><p>Sampling directly from the current policy already represents that probability through frequency. Compute R × ∇θ ln πθ(y | x) on each draw. An extra probability factor would change the weights.</p></details>

What happens to each sample gradient if we change the rewards from 1 and 0 to 101 and 100? A correct answer still earns one more point. The next chapter uses this question to introduce [baselines and credit assignment](l4-baselines.html).

Based on PDF pages 24–33 and the board derivation. The two-choice Teddy model, sampling comparison and numerical updates are teaching examples.
