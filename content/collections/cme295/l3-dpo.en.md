---
slug: l3-dpo
title: "DPO: training a language model directly on preference pairs"
collection: cme295
lecture: 3
lang: en
description: "Understand the DPO objective through probability ratios against a reference model, and how it differs from SFT, reward modelling and online policy optimisation."
order: 80
kind: lesson
status: published
tags: [DPO, Reference model, Preference optimization]
---

## 1. Why was DPO introduced?

PDF pages 87–90. Classic RLHF often trains an RM and then optimises a policy, which is heavy in engineering and tuning. DPO (Direct Preference Optimization) re-expresses the preference objective so a language model can be optimised directly on preference pairs, without fitting an explicit reward model separately.

Recall [the RLHF chapter](l3-rlhf.html). Asked for a teddy bear activity, a person chose A (“read a storybook together”) over B (“stop wasting time with it”). Can we use that vote directly to teach the writer?

<figure class="rlhf-map"><figcaption>Figure 1 · Two ways to use the same vote</figcaption><div><span>Classic RLHF<br>A wins</span><b>→</b><span>Train a scorer to rate fresh answers</span><b>→</b><strong>Optimise the policy with rewards</strong></div><div><span>Offline DPO<br>A wins</span><b>→</b><span>Compare probability changes for A and B</span><b>→</b><strong>Update the policy with a pairwise loss</strong></div></figure>

“Direct” means we can compute the generator’s loss from preference data. Standard offline DPO skips training a separate scorer and sampling fresh responses during each update. It still needs labels and baseline probabilities from a frozen reference.

### Why look back at the starting point?

Suppose A is now twice as likely as B. If they started equal, A gained ground. If A was originally four times as likely, it lost ground. The same current odds tell two different stories.

## 2. Why do we need four probabilities for one pair?

Use teacher forcing as in pretraining. Both models read the prompt followed by each recorded answer and look up the probability of each target token. Here are synthetic values.

<figure class="rlhf-map"><figcaption>Figure 2 · Read across each answer, then compare the factors</figcaption><div><span>A · chosen<br>Reference 0.2</span><b>→</b><span>Policy 0.4</span><b>→</b><strong>2 × original</strong></div><div><span>B · rejected<br>Reference 0.2</span><b>→</b><span>Policy 0.1</span><b>→</b><strong>0.5 × original</strong></div></figure>

The A/B ratio grew by a factor of `2 ÷ 0.5 = 4`. The reference remains frozen, so its log probabilities can be cached. Both answers contribute gradients through the current policy.

### Where does a whole answer probability come from?

Use a synthetic split `read / together / [EOS]` for a shortened A. Each step sees prompt x and the recorded prefix.

```text
P(A | x) = P(read | x) × P(together | x, read) × P([EOS] | x, read, together)
         = 0.8 × 0.625 × 0.8 = 0.4
```

The prompt supplies context. Only answer tokens enter the product. Long products can underflow, so implementations sum natural log probabilities. Averaging per token changes comparisons across lengths.

### Writing the comparison as a formula

- x: the prompt.
- y_w, y_l: the better and worse answers to the same prompt.
- πθ(y|x): the conditional probability the policy assigns to a complete answer.
- π_ref(y|x): the same quantity for the frozen reference model.
- β>0: a hyperparameter controlling the objective scale and how strongly the reference constrains the model.

```text
m = β [ln(πθ(y_w|x)/π_ref(y_w|x))
       −ln(πθ(y_l|x)/π_ref(y_l|x))]
L_DPO (DPO loss) = −E ln σ(m)
```

Each term inside the brackets takes the natural log of the change factor. Doubling gives a positive value, halving gives a negative value, and no change gives zero. β scales the difference before the sigmoid. The learning rate controls the optimiser’s step size.

Recall how Bradley–Terry subtracts two reward scores before applying a sigmoid. PDF page 87 treats `β ln(πθ/π_ref)` as an **implicit reward**. Subtracting these rewards gives m. Any added term depending only on the shared prompt cancels.

`σ(m)` is the pairwise model’s probability for the label “A wins”. Since A was chosen, a higher probability lowers `−ln σ(m)`. The expectation averages over preference pairs.

## 3. A probability example you can compute by hand

Teaching assumption for the distribution over complete answers:

| Model | winner probability | loser probability | all other answers |
| --- | --- | --- | --- |
| reference | 0.2 | 0.2 | 0.6 |
| policy, initially identical to reference | 0.2 | 0.2 | 0.6 |
| policy, hypothetical state after an update | 0.4 | 0.1 | 0.5 |

With β=0.5, initially m=0 and the loss is ln2≈0.6931.

```text
new winner ratio=0.4/0.2=2
new loser ratio=0.1/0.2=0.5
m=0.5[ln2−ln0.5]=ln2≈0.6931
σ(m)=2/3
new loss=−ln(2/3)≈0.4055
```

The generator assigns A probability 0.4 among all possible answers. The pairwise model assigns about 66.67% to the label “A wins” for this pair. These describe different events. The final row is a hypothetical comparison point.

### Supplementary example with one gradient step

Start again at the initial policy. Keep the other answers at a combined 0.6 and share the remaining 0.4 between A and B. Turn one dial z up to move probability from B to A.

```text
P(A) = 0.4 × σ(z)       P(B) = 0.4 × (1 − σ(z))
At z = 0 each gets 0.2
```

The reference assigns equal probabilities and the policy has `ln[P(A)/P(B)] = z`, so `m = 0.5 × z`.

<details><summary>Why turn z up?</summary><p>For this pair L = −ln σ(0.5z). The chain rule gives dL/dz = 0.5 × [σ(0.5z) − 1]. At z = 0 this is −0.25. A small increase in z lowers the loss.</p></details>

With a teaching learning rate of 1, `z = 0 − 1 × (−0.25) = 0.25`. A now gets about 0.2249 and B gets 0.1751. Loss falls from 0.6931 to 0.6326. The human choice supplied the training signal without a separate scorer. Real models update shared parameters, so other answers can move too.

## 4. What change is actually encouraged?

The objective encourages the winner’s log-probability to rise relative to the reference by more than the loser’s does.

**The accurate statement is that the relative gap widens**, not that “the winner’s absolute probability always rises and the loser’s always falls”. Shared parameters and normalisation can make the actual movement more complicated.

### Can A become less likely while loss falls?

Keep both reference probabilities at 20% and β at 0.5. Switch among independent scenarios. Read A first, then A/B, then loss.

<!-- lab:l3-dpo-ratio -->

- **A rises, B falls.** A/B grows from 1 to 4 and loss falls to 0.4055.
- **Both rise.** A and B each reach 30%. A/B stays at 1 and loss stays at 0.6931.
- **Both fall.** A drops to 15%, B to 5%, and other answers take 80%. A/B reaches 3 and loss falls to 0.4557.

Even if this pair’s loss improves, sample fresh answers to see where the remaining probability went.

## 5. Compared with the other methods

| Method | Training data | Main objective | Extra objects |
| --- | --- | --- | --- |
| SFT | desired answers | raise the likelihood of target tokens | no reference needed |
| Reward modelling | preference pairs | learn to rank answers by score | one RM |
| Standard offline DPO | fixed preference pairs | widen the preference log-probability gap relative to reference | reference |
| Classic PPO-RLHF | policy samples + rewards | optimise constrained expected reward | RM, reference, often a value model |

DPO is often trained on fixed offline answers, so it can also suffer a mismatch with the distribution the model actually samples. Iterative or online preference-collection variants exist; not every method with DPO in its name is the same pipeline.

## 6. Is one always better?

Slide 88 stresses that results depend on task and implementation; there is no absolute consensus. Simpler does not guarantee stronger, and the more complex reinforcement-learning route does not guarantee superiority either.

When evaluating, fix data quality, initialisation, compute budget and target task; check length bias, refusal behaviour and regressions in other abilities; do not compare training-loss numbers alone.

## Check your understanding

<details><summary>If both models already favour A but are identical, why is σ(m) still 0.5?</summary><p>Both ratios against the reference equal 1. Their logs are zero, so m is zero. Nothing has changed relative to the starting point.</p></details>
<details><summary>What if we discard B and imitate A?</summary><p>That allows SFT on A but removes the comparison. If both probabilities rise proportionally, imitation loss on A falls while the DPO loss stays fixed.</p></details>

<details><summary>Are DPO’s winner and loser regenerated during training?</summary><p>Standard offline DPO uses fixed preference pairs; online or iterative variants can collect fresh data, and which one is used must be stated.</p></details>
<details><summary>Why can the reference probability not simply be dropped?</summary><p>The standard objective compares probability changes relative to the reference. Dropping it changes the objective and the meaning of the constraint, so it is no longer the recipe described here.</p></details>

Source: PDF pages 87–90; the formula on page 87 was visually checked; the probability example is a teaching construction. The full equivalence derivation belongs to later theory.
