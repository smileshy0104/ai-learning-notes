---
slug: l4-rl-rewards
title: "RL and reward: how does a token become an action?"
collection: cme295
lecture: 4
lang: en
description: Finish “Teddy is in the …” and see how choosing a token changes the context, sequence probability and reward.
order: 20
kind: lesson
status: published
tags: [RL, Policy, RLHF, RLVR]
---

## 1. What does the model do after “Teddy is in the”?

Remember [the sealed box](l4-overview.html)? Someone carried it to the kitchen with Teddy inside. Pause the model just before the last word.

<div class="intro-example">
<div><span>Question</span><span>The box went to the kitchen. Where is Teddy?</span></div>
<div><span>So far</span><span>Teddy is in the <strong>＿＿</strong></span></div>
<div><span>Choices</span><span>kitchen, living room, or something else</span></div>
</div>

Think of a phone keyboard suggesting words. Tap “kitchen” and the word becomes part of your message. A language model assigns a probability to every token in its vocabulary and can sample one according to those probabilities.

**Choosing the next token is one action.** Once appended, that token becomes part of the context for the next decision.

In reinforcement learning (RL), the decision maker is the **agent**. Here the language model chooses, and the environment appends the chosen token and delivers rewards according to the scoring rule. Through repeated attempts and feedback, the agent learns to increase its expected return.

## 2. Choose a token and see what changes

For this teaching example, treat “Teddy”, “is in the” and “kitchen” as individual tokens and stop after three tokens. The token boundaries, probabilities and outputs are invented for this exercise.

After “Teddy is in the”, suppose the model assigns 25% to “kitchen”, 60% to “living room” and 15% to all other options combined. A correct location earns 1 and a wrong one earns 0.

<!-- lab:l4-token-choice -->

Switch to “living room”. The model is more likely to produce this answer, yet it earns zero. **Probability tells us how often the model would write something. Reward tells us how the evaluator scores it.** The model can learn from feedback even when it initially favours a wrong answer.

| Term | Question | Choosing “kitchen” |
| --- | --- | --- |
| State s | What is visible before the choice? | The question and “Teddy is in the” |
| Policy πθ | How likely is each choice in this state? | Kitchen 25%, living room 60%, others 15% combined |
| Action a | What did the model choose? | The token “kitchen” |
| Transition | How does the context change? | Keep the question and extend the answer to “Teddy is in the kitchen” |
| Reward r | What score arrives at this step? | The answer ends with the correct location and earns 1 |

Read `πθ(a | s)` as “Given state s, how likely is the model to choose a?” The symbol θ stands for the model parameters. Here the probability of choosing “kitchen” given the question and “Teddy is in the” is 25%.

## 3. Why do three decisions produce just one score?

Replay the answer from the beginning. Each action extends the text. The evaluator waits until the end to check the location.

<div class="model-pipeline">
<div><strong>Read</strong><span>Empty answer</span></div><b>→</b>
<div><strong>Teddy</strong><span>Reward 0</span></div><b>→</b>
<div><strong>is in the</strong><span>Reward 0</span></div><b>→</b>
<div class="model-pipeline-focus"><strong>kitchen</strong><span>Reward 1</span></div><b>→</b>
<div><strong>Finish</strong><span>Return 1</span></div><b>→</b>
<div><strong>Train</strong><span>Use feedback</span></div>
</div>

The record of states, actions and rewards from the start to the end is a **trajectory (τ)**. The first two zeros mean the evaluator is waiting. They tell us nothing about the correctness of “Teddy” or “is in the”.

Adding up rewards gives the **return (R)** when there is no discounting. Here R = 0 + 0 + 1 = 1. With “living room” at the end, R = 0 + 0 + 0 = 0.

<details><summary>What if rewards arrive along the way or later rewards count less?</summary><p>Number the first step 0. The three-step discounted return is R = r₀ + γr₁ + γ²r₂. In general R(τ) = Σₜ γᵗrₜ. The discount factor γ ranges from 0 to 1. With γ = 1, simply add the rewards. With γ = 0.9 and a single point on the last step, the return from the start is 0 + 0 + 0.9² × 1 = 0.81. The simple examples that follow use γ = 1.</p></details>

## 4. If “kitchen” has a 25% chance, what about the whole answer?

The 25% assumes the model has already written “Teddy is in the”. Starting from the question, the model has to reach that prefix first.

| Context | Target token | Conditional probability | Probability from the start |
| --- | --- | --- | --- |
| Question | Teddy | 50% | 50% |
| Question + Teddy | is in the | 80% | 50% × 80% = 40% |
| Question + Teddy is in the | kitchen | 25% | 40% × 25% = 10% |

The probability of generating “Teddy is in the kitchen” from scratch is **10%**. Ending with “living room” gives 40% × 60% = **24%**. Follow the actual tokens in the answer. Even though “living room” is more likely, the “kitchen” path uses 25%.

When only the final outcome matters, we can zoom out and treat **choosing a whole answer** as a single action. The next chapter uses that view to derive the policy gradient.

- Draw a prompt x from distribution D, written `x ~ D`.
- Generate tokens to obtain a complete answer y, written `y ~ πθ(· | x)`.
- Score that answer to obtain `R(x, y)`.

Multiplying many small probabilities can produce a number too small for a computer to represent accurately. Natural logarithms turn multiplication into addition. Here `ln 0.5 + ln 0.8 + ln 0.25 = ln 0.1 ≈ −2.3026`. This negative number records a probability. The answer still earns 1.

<details><summary>What shapes would we see in code?</summary><p>Take B = 2 answers, T = 3 output positions and a toy vocabulary of V = 5 tokens. When scoring known answers, the model supplies 5 raw scores (logits) per position. Softmax over the vocabulary turns scores into probabilities while keeping the shape <strong>2 × 3 × 5</strong>.</p><p>Gather the log probability of the chosen token at each position to get <strong>2 × 3</strong>. Mask any padding and sum each row to obtain <strong>2</strong> sequence log probabilities. The evaluator separately produces one reward per answer, here [1, 0]. Both arrays are indexed by answer. One describes the model’s choices and the other the external evaluation.</p></details>

## 5. Who scores the answer?

### RLHF (reinforcement learning from human feedback)

Human comparisons can address questions such as “Which explanation is clearer and more helpful?” In the overview, both answers ended in the kitchen. A reader may prefer the one that respects the sealed box. A classic approach collects many comparisons, fits a reward model (RM) using [Bradley–Terry preferences](l3-rlhf.html) and lets it score new answers. Its judgements depend on the comparisons and what the model learned from them.

### RLVR (reinforcement learning with verifiable rewards)

This approach works for tasks with explicit checks. A program can check whether the final location is the kitchen or run tests on generated code. A location check alone will miss the claim that Teddy climbed out of a sealed box.

<details><summary>What else matters when designing a scorer?</summary><ul><li>What inputs does the evaluator see? Do answer keys or external state leak to the answering model?</li><li>Does the score apply to each token, a step or a complete sequence?</li><li>Do length, format or tool calls affect the score? What could fool the evaluator?</li><li>Have the model and rules been independently checked? When combining outcome and preference scores, is the KL penalty for policy drift counted twice?</li></ul></details>

## 6. How does the model learn from the score?

The model samples an answer and a rule or frozen reward model scores it. Freezing the reward model means its parameters stay fixed during this policy update. Different answers can still get different scores.

“Kitchen” and “living room” are discrete choices. We cannot nudge the sampled text a tiny distance towards the correct word. We can, however, vary the **probability** of “kitchen” continuously. [Policy gradients and REINFORCE](l4-policy-gradient.html) use this distinction to derive an update. The derivation assumes a fixed prompt distribution and a fixed scoring rule for each prompt and answer.

## Check your understanding

<details><summary>Is “kitchen” an action or part of a state?</summary><p>Choosing it is an action. Once appended, it forms part of the new state. In this example that state is terminal.</p></details>
<details><summary>Can an answer with probability 10% earn full marks?</summary><p>Yes. The model generates it from scratch with probability 10%. The evaluator awards 1 for its content.</p></details>
<details><summary>Is it still RLHF if nobody scores each new sample live?</summary><p>Yes. Human preferences trained the reward model that now scores new answers.</p></details>
<details><summary>Does a repeatable score prove that the verifier checks everything?</summary><p>A location-only check can consistently award both answers full marks while missing the faulty explanation every time.</p></details>

See PDF pages 12–23 for RL and rewards, 24–26 for the transition to policy gradients and 111–134 for Teddy. The three-step generation, discount and tensor examples are teaching supplements.
