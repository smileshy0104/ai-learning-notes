---
slug: l3-rlhf
title: "RLHF: learn a reward first, then optimise the answer policy"
collection: cme295
lecture: 3
lang: en
description: "Understand the reward model through the Bradley–Terry pairwise loss, then separate policy, reference model, KL constraint and reward hacking."
order: 70
kind: lesson
status: published
tags: [RLHF, Reward model, Bradley-Terry, KL]
---

## 1. What are the two steps of RLHF?

PDF pages 70–86. Reuse the preference-data example: for the same prompt, people prefer A (“read a storybook together”) to B (“stop wasting time with it”). But that label alone does not tell the generator how to change. Classic RLHF has two steps:

<div class="flow"><span class="chip">human preference pairs</span><span class="arrow">→ train →</span><span class="chip">reward model RM</span><span class="arrow">→ freeze, score samples →</span><span class="chip">update the generation policy</span></div>

**Why train a reward model first?** Human comparisons take time and money. Train a scorer (Reward Model, RM) on the preferences already collected, then use it to score newly sampled answers without asking a person to compare every one. This lets us reuse human judgements at scale, but the scorer is only an approximation and can be wrong.

**The two models have different jobs.** The RM takes a complete prompt–answer pair and outputs a score. The policy (generation strategy) takes a prompt and outputs next-token probabilities to generate an answer. Step one trains the RM; step two freezes it, scores new policy samples, and updates the policy.

## 2. Reward model: turn a complete answer into a score

Section 1 said a scorer is trained on preferences first. Now feed it the two answers from that example:

```text
(prompt x, answer A) → 2.0
(prompt x, answer B) → 0.0

input:  (prompt x, complete candidate answer y)
output: one real number rφ(x,y)
```

`φ` denotes the RM’s own parameters. The RM can be a language model with a scalar output head, or use an encoder-style backbone. Its score is not a probability of factual correctness, not a vocabulary distribution, and has no fixed 0–1 range.

**Read scores comparatively.** Suppose the RM scores A as 2 and B as 0 for the same prompt. “2” is not a score out of 2; the pairwise model below uses the gap. Add 100 to both, making them 102 and 100, and the predicted preference stays the same.

## 3. Bradley–Terry: how does a preference become a loss?

A person labelled “A is better than B”, but the RM outputs scores. The Bradley–Terry model connects the two in three steps.

**Step 1: look only at the gap.** Let `y_w` be the preferred answer (winner) and `y_l` the other answer (loser). A partly trained RM may well score `y_w` lower. What matters is `d = r_w − r_l`, not how close each score is to some scale.

**Step 2: turn the gap into a probability.** Let `p` be the predicted probability that a person chooses `y_w`. Bradley–Terry assumes the odds of choosing it over the other answer equal `exp(d)`:

```text
p / (1 − p) = exp(d)

solve for p:
  p = exp(d) / (1 + exp(d))
    = 1 / (1 + exp(−d)) = σ(d)      ← divide numerator and denominator by exp(d)
```

That is why a sigmoid appears: at `d = 0`, `p = 0.5`, an even chance either way; swap the two answers and `d` flips sign, so `p` flips to `1 − p`. This is a modelling assumption; it does not mean people literally choose according to this formula.

**Step 3: score the prediction against the human label.** Treat “A or B” as a two-way classification. Step 2 gives the predicted probability that the person picks `y_w`; take its negative logarithm and you have the cross-entropy for this preference label. Averaging over many pairs gives:

```text
L_RM (reward-model loss) = −E[ln σ(r_w − r_l)]
E: average over many preference pairs in the training set
```
**One pair worked by hand (teaching numbers):** the person chose A as winner. If the RM scores A and B both 0, the gap is 0, `P(A preferred to B)=0.5`, and the loss is `−ln(0.5)≈0.6931`. If A later scores 2 and B stays at 0, `σ(2)≈0.8808`, and the loss falls to about `0.1269`. This updates the RM to better fit the labelled choice; the generator has not been updated yet.

<!-- lab:l3-preference-gap -->

Switch the lab presets to change the gap and see the preference probability and loss change. Add 100 to both A and B and the gap stays 2, so the probability and loss stay the same: **pairwise preferences identify relative scores, not an absolute zero point.**

## 4. Why is the reward model not ground truth?

First answer “then why use it at all”. Humans have labelled only finitely many answers, while the policy keeps generating new ones — answers nobody has labelled still need a score. The RM is the only signal source that extends finite labels to an unbounded stream of samples; without it the next step has nowhere to start.

But it is only an approximation:

- **It picks up shortcuts.** Learning patterns from limited labels, it may learn “longer is better” or “certain polite words score higher”.
- **It misjudges unfamiliar tasks.** When labels disagree or coverage is thin, it may score new problems badly.

So validation must check ranking quality and failure modes, not just training loss. And precisely because it can be wrong, the next step needs a KL constraint to keep the policy near the reference policy.

## 5. Step two: train the answer policy

The word "policy" here is not a new object: it is **the model you are training**. Give it a prompt and it emits answers according to some probability distribution. The three symbols each point at one thing:

- `πθ`: the model currently being updated (`θ` are its parameters).
- `π_ref`: a snapshot from before training, frozen.
- `rφ`: the reward model from step one, also frozen.

The loop is: give a prompt to `πθ`, let it sample answers, score them with `rφ`, and update `πθ` from those scores.

It helps to read the objective as two parts:

**Part one: raise average reward.** For a prompt `x`, sample a complete answer `y` from `πθ`, score it with `rφ`, and average the scores: `E_x E_y~πθ [rφ(x,y)]`.

What does that double expectation average over? Take a small case: suppose this batch has 2 prompts and 3 sampled answers per prompt, giving 2 × 3 = 6 scores. Add them and divide by 6 — that is this term. Real training uses hundreds or thousands of prompts; the arithmetic is identical.

Note the goal is not "find one high-scoring answer" — that is just decoding. The goal is to bake the score into the parameters so the policy **generates** high-scoring answers more often in future.

**Part two: charge a cost for drifting from the reference policy.** As the previous section explained, the RM may favour verbosity. If the policy chases only reward, it may learn "say whatever is long" and drift far from the language ability it started with.

So keep a frozen reference policy `π_ref` (often a snapshot from before training), compare the two answer distributions for the same prompt with KL, and treat "how far it drifted" as a cost.

**Note that KL does not know it is penalising verbosity.** It only measures "how far from `π_ref`". It suppresses verbosity because the reference model is not verbose — drifting from it costs money. Put another way, KL penalises "change", not "getting worse"; "getting worse" is the reward term's job.

Subtracting that drift cost from the average reward gives a maximisation objective:

Together, these form a conceptual maximisation objective:

```text
J(θ) = average reward − β × KL cost for drifting from the reference policy

     = E_x E_{y~πθ}[rφ(x,y)] − β E_x KL(πθ(·|x) || π_ref(·|x))
```

This expresses “seek high reward while staying reasonably close to the reference”; it is not a complete PPO update. Actual training also involves sampling, probability ratios, advantage estimation, clipping, and sometimes a value model, covered in lecture 4.

| Object | Updated in the classic second step? | Role |
| --- | --- | --- |
| policy `πθ` | yes | generate answers and learn to raise reward |
| RM `rφ` | no, frozen | score newly sampled answers |
| reference `π_ref` | no, usually frozen | baseline for the KL constraint |
| value model | depends on the algorithm | estimate return or a baseline; not every algorithm has one |

**The sampled string is not simply backpropagated through the RM.** Generated tokens are discrete samples, so ordinary supervised backpropagation directly through them does not work. Policy-gradient methods use token probabilities and related quantities to construct the update signal; the derivation is for lecture 4.

## 6. What does KL measure here?

First, one clarification: **KL is not itself a penalty; it is just a number** measuring how far apart two probability distributions are. The penalty comes from how the objective is written — `J = reward − β × KL`: the reward term wants to grow, the subtracted term wants to shrink, so β becomes the “price of drifting”.

Now what does it measure? The question is not “how much did the weights change?” but **“for the same prompt, which answers are now more likely?”** For one prompt, sample answers under the current policy `πθ`, calculate `ln[πθ(y|x) / π_ref(y|x)]`, then average under the current policy. That is the `KL(πθ || π_ref)` used here. If the distributions are identical, every term is `ln 1 = 0`. The order matters: the weights in front of each log term come from the current policy, not the reference.

A two-answer teaching example: the reference gives each answer probability 0.5; the policy gives the first answer 0.8 and the second 0.2:

```text
KL(policy || reference)
= 0.8 ln(0.8/0.5) + 0.2 ln(0.2/0.5)
≈ 0.1927 nats
```

Suppose the two answers have rewards `[1, 0]`. If policy and reference are identical, expected reward is 0.5, KL is 0, and the objective is 0.5. After policy raises the first answer’s probability to 0.8, expected reward rises to 0.8. With `β=0.5`, subtract the drift cost: `0.8 − 0.5×0.1927 ≈ 0.7036`. **The new objective is still above 0.5**: KL does not require the policy to stay unchanged; it asks that the reward gain be worth the drift.

## 7. Reward hacking: a high score is not a good answer

The policy may find a form the RM favours while bypassing the real task — for example, long repetition that scores highly but does not answer the question. KL constraints can suppress some drift, but **they do not guarantee that reward loopholes disappear**.

Combine independent task evaluation, human spot checks, reward-data maintenance and constraint checks. The better a model becomes at optimising a proxy score, the more it can expose weaknesses in that score.

## Check your understanding

<details><summary>Do reward-model training and policy optimisation update the same parameters?</summary><p>No. Step one trains the RM; step two usually freezes the RM and the reference and updates the policy. Some algorithms also train a value model.</p></details>
<details><summary>If r_w and r_l both increase by 10, does the pairwise preference change?</summary><p>No, because the Bradley–Terry probability depends only on their difference. That is also why absolute scores cannot be used directly as a universal quality scale.</p></details>

