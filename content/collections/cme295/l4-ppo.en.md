---
slug: l4-ppo
title: "PPO: value, advantage and the two sides of clipping"
collection: cme295
lecture: 4
lang: en
description: A token rises from 50% to 75%. When does PPO stop encouraging the increase, and when does it push back? Explore value, advantage and clipping with Teddy.
order: 60
kind: lesson
status: published
tags: [PPO, Value function, Advantage, GAE, Clipping]
---

## 1. From 50% to 75% in both cases. Keep going?

Teddy is in a sealed box carried into the kitchen. After “Teddy is in the”, the model can choose only “kitchen” or “living room”. The old policy assigns each a 50% chance.

Imagine checking the results of two independent training runs.

<div class="intro-example">
<div><span>Run one</span><span>The probability of <strong>kitchen</strong> rose from 50% to 75%. The model is more likely to be right. Should we keep pushing?</span></div>
<div><span>Run two</span><span>The probability of <strong>living room</strong> rose from 50% to 75%. The model is more likely to be wrong. How do we correct it?</span></div>
</div>

Using the [previous chapter’s calculation](l4-importance.html), both observations give `ρ = 0.75 ÷ 0.50 = 1.5`. The ratio tells us that the choice we are checking has become more frequent. To judge whether that helps, we also need to know how well the choice pays off.

**Proximal Policy Optimization (PPO)** uses advantage to identify which direction helps. Clipping controls how much incentive a batch can keep providing in that direction. This chapter covers the common clipped version of PPO.

## 2. What do value and advantage tell us?

Pause after “Teddy is in the”. Choosing “kitchen” earns 1 and choosing “living room” earns 0. The answer ends there. Use the old policy that generated the batch to work out the expected returns.

| Symbol | Question | Calculation |
| --- | --- | --- |
| State value V(s) | Before choosing, what do we expect to earn if we act as usual? | 0.5 × 1 + 0.5 × 0 = 0.5 |
| Action value Q(s,a) | What if we choose a now and then act as usual? | Kitchen earns 1, living room earns 0 |
| Advantage A(s,a) | How much better than usual is that choice? | Kitchen gives 1 − 0.5 = +0.5, living room gives 0 − 0.5 = −0.5 |

```text
Advantage = expected return after choosing a − expected return before choosing
Aπ(s,a) = Qπ(s,a) − Vπ(s)
```

Here s includes the prompt and prefix, a is the next token and π is the policy followed thereafter. In this example, choosing the final token determines the score. If the model still has to explain its answer, Q also accounts for the possible continuations.

Back to the two runs. “Kitchen” has positive advantage, so we want it more often. “Living room” has negative advantage, so we want it less often. **At the same ρ = 1.5, the first run moved in the desired direction and the second went the wrong way.**

## 3. How can we judge a step before the answer is complete?

Suppose the model is writing a long response and the evaluator waits until the end. We can train a **value model (critic)** to predict the return from the text so far. Each new token lets us see how that prediction changes.

The slides illustrate this with “In the box.” The estimates progress through 0.60, 0.70, 0.95 and 1.00. Focus on the step that adds “box”.

<div class="architecture-map">
<div><strong>Before</strong>In the<small>Predicted return 0.70</small></div>
<div><strong>Action</strong>Choose box<small>Immediate reward 0</small></div>
<div><strong>After</strong>In the box<small>Predicted return 0.95</small></div>
</div>

The immediate reward is zero, but the forecast rose by 0.25. The **temporal difference (TD) residual** combines the reward just received with the new forecast and compares their sum with the previous forecast.

```text
δₜ = immediate reward + discounted next value − current value
   = rₜ + γ V(sₜ₊₁) − V(sₜ)
   = 0 + 1 × 0.95 − 0.70
   = +0.25
```

Here the discount factor γ is 1. We can use +0.25 as a one-step advantage estimate. The critic can be wrong, so this is a clue about the contribution of “box”. A hat in Â indicates an estimate based on samples.

<details><summary>Optional · How does GAE bring later feedback back to this step?</summary><p>Generalized Advantage Estimation (GAE) takes a weighted sum of current and future TD residuals. A larger λ usually gives later feedback more weight. Adjusting λ trades off bias and variance.</p><pre><code>Âₜ = δₜ + γλ δₜ₊₁ + (γλ)² δₜ₊₂ + …</code></pre><p>In a two-step teaching example the rewards are 0 and 1, the state values are 0.6, 0.8 and 0, and γ = 1. The first residual is 0 + 0.8 − 0.6 = 0.2. The second is 1 + 0 − 0.8 = 0.2.</p><p>With λ = 0 each step uses its own residual, giving [0.2, 0.2]. With λ = 1 the first step also receives feedback from the second, giving [0.4, 0.2]. A truly terminal state has zero future value. At a length cutoff, the task determines whether to bootstrap from a remaining value estimate. Mask padding positions.</p></details>

## 4. How does PPO decide when to stop?

[Importance sampling](l4-importance.html) lets us reuse a batch of old answers for several updates. Repeatedly increasing the probability of the same high-scoring response could take us far from the policy that generated the batch.

PPO computes two terms per sampled action. Set the clipping width ε to 0.2, giving ratio thresholds of 0.8 and 1.2.

1. The **raw term** multiplies the actual ratio by the advantage, giving `ρ × Â`.
2. The **clipped term** first limits the ratio to [0.8, 1.2], then multiplies by the advantage, giving `clip(ρ, 0.8, 1.2) × Â`.
3. **Take the smaller term** as the sample’s contribution to the objective. Training aims to maximise the average contribution.

In both opening runs, ρ is 1.5 and the second term uses the clipped ratio of 1.2.

| Action being checked | Raw term | Clipped term | Minimum |
| --- | --- | --- | --- |
| Kitchen, Â = +0.5 | 1.5 × 0.5 = 0.75 | 1.2 × 0.5 = 0.60 | **0.60** |
| Living room, Â = −0.5 | 1.5 × (−0.5) = −0.75 | 1.2 × (−0.5) = −0.60 | **−0.75** |

“Kitchen” has already moved far enough in the desired direction. Further increases still yield 0.60. “Living room” moved the wrong way. The objective keeps falling as that probability grows, giving the optimiser an incentive to bring it down.

## 5. Why does the flat side switch with the sign?

For readability, the graph uses advantages of +1 and −1. The horizontal axis is the ratio ρ. The vertical axis is one sample’s contribution to the objective. **Follow the solid line uphill** and see which side becomes flat. The dashed line shows where the raw term would continue.

<!-- lab:l4-ppo-clip -->

- **Positive advantage.** Moving right raises the objective. Above 1.2 the line flattens and this sample stops encouraging further increases. If the ratio falls to 0.5, the objective is still 0.5 and moving right helps.
- **Negative advantage.** Moving left raises the objective. Below 0.8 the line flattens and this sample stops encouraging further decreases. If the ratio rises to 1.5, the objective falls to −1.5 and moving left still corrects the mistake.

Look closely at the left end for negative advantage. At ρ = 0.5 and Â = −1, the raw term is −0.5 and the clipped term is −0.8. Of those two numbers, **−0.8 is smaller**, so the solid line stays at −0.8. Multiply before comparing to see how the negative sign reverses the ordering.

<details><summary>Match the graph to the PPO formula</summary><pre><code>ρₜ = πθ(aₜ | sₜ) / π_old(aₜ | sₜ)
J_clip = E_old[min(ρₜ Âₜ, clip(ρₜ, 1−ε, 1+ε) Âₜ)]</code></pre><p>The old policy supplies the samples. For the same prefix and chosen action, divide the current probability by the old sampling probability. Take the smaller term at each position, then average over old samples. With gradient descent, minimise −J_clip. The old probabilities and estimated advantages usually stay fixed during the policy update. Gradients flow through the current probabilities.</p></details>

## 6. Can the probability keep moving on the flat side?

Yes. With an old probability of 50%, a ratio of 1.2 corresponds to a current probability of 60%. In the opening example, the probability already reached 75%. PPO still uses 75% to calculate the actual ratio of 1.5. **The flat line describes this sample’s contribution to the objective.** Other samples and losses can still move the probability through shared parameters.

Gradient clipping directly limits gradient magnitude. PPO clipping acts when computing the objective. Training still requires learning-rate control, limits on updates per batch, fresh samples and monitoring for policy drift. This formula alone gives no fixed bound on KL divergence across multiple updates.

## 7. Who predicts and who evaluates?

| Role | Responsibility | During training |
| --- | --- | --- |
| Current policy (actor) | Assign probabilities to next tokens | Updated through the policy objective |
| Value model (critic) | Predict future return from a prefix | Learns from return targets |
| Reward model (RM) or rule | Evaluate the generated result | Usually fixed during policy updates |
| Old policy | Supply the probabilities used to generate this batch | Fixed within a batch, refreshed for new sampling |
| Reference policy | Provide a long-term comparison | Usually frozen across batches |

The policy and value model may share a backbone or train separately. A common training loss includes value prediction error and sometimes an entropy term to encourage exploration. Training a critic requires memory and computation, and prediction errors affect the advantage estimates. Later, [GRPO](l4-grpo.html) compares multiple responses to one prompt to avoid training this critic.

## Check your understanding

<details><summary>At ρ = 1.5, can we conclude the sample gradient is zero?</summary><p>Check the advantage. With ε = 0.2 a positive advantage puts the sample on the flat right side, where the derivative with respect to the ratio is zero. A negative advantage keeps it on a slope. Raising the ratio makes the objective worse.</p></details>
<details><summary>Does ρ = 1 imply zero advantage?</summary><p>It means the two policies assign the same probability to this action at this prefix. The action could still do better or worse than average.</p></details>
<details><summary>Does a value of 0.95 mean the reasoning is 95% likely to be correct?</summary><p>The critic predicts the return defined for training. If return is a binary indicator and the estimate is well calibrated, it can approximate that event’s probability. A final-location check alone cannot certify every reasoning step.</p></details>

How far can many small updates take us from the starting point? The next chapter introduces [KL divergence and three policies](l4-kl-policies.html) to measure long-term drift.

Based on PDF pages 41–58. The two-choice Teddy scenario, ratio plots and two-step GAE calculation are teaching supplements. Token boundaries and values illustrate the mechanisms.
