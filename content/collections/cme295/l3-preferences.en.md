---
slug: l3-preferences
title: "Preference data: how do you say answer A is better than B?"
collection: cme295
lecture: 3
lang: en
description: "Score, compare and rank three teddy bear activities, handle ties and disagreements, then build a preference pair for RLHF and DPO."
order: 60
kind: lesson
status: published
tags: [Preference tuning, Pairwise, Feedback]
---

## 1. Why are demonstrations of good answers not enough?

PDF pages 57–69. Recall [SFT](l3-sft.html). A model can learn a concise, friendly style from demonstrations. A single demonstration leaves one question open. Given another reasonable answer, which would a person choose?

Say the prompt is “suggest an activity to do with a teddy bear”.

- Answer A: “Read your bear a storybook and have it guess what happens next on each page.”
- Answer B: “Stop wasting time with it.”
- Answer C: “Read your bear a story.”

**Pick one yourself.** Choosing between A and B is easy because B offers no activity. Replace B with C. A gives a specific way to play, while C is quick to read. Both meet the request. Which quality matters more?

<figure class="rlhf-map"><figcaption>Figure 1 · Two teaching signals for one prompt</figcaption><div><span>SFT<br>Demonstrate A</span><b>→</b><span>Predict each token of A</span><b>→</b><strong>Learn to write A</strong></div><div><span>Preference pair<br>Keep A and C</span><b>→</b><span>Compare specificity</span><b>→</b><strong>Record A over C</strong></div></figure>

PDF pages 60–63 motivate collecting comparisons because judging existing answers can be easier than writing a demonstration. A vote for A alone leaves the reason unstated. We chose specificity, but a model seeing many examples like this might learn to favour length.

## 2. Three labelling formats

PDF pages 64–67 introduce three formats. For these teaching examples, use a rubric that checks for an activity first and then favours specific instructions. Record the judgement in three ways.

```text
Pointwise: score each answer on its own     A = 4/5, B = 1/5, C = 3/5
Pairwise:  compare two answers, same prompt  A beats B, A beats C, C beats B
Listwise:  rank several answers              A > C > B
```

Each has a cost:

| Format | Upside | Difficulty |
| --- | --- | --- |
| Pointwise | flexible; one datum looks at one answer | annotators use different scales: your 4 is my 3 |
| Pairwise | avoids calibrating a shared scoring scale | requires reading two answers and handling ties |
| Listwise | a full ordering in one go | costly with many candidates, consistency hard to keep |

### How many pairs can one ranking yield?

Split `A > C > B` into A against C, A against B and C against B. That gives `2 + 1 = 3` pairs. In general n candidates yield `n × (n − 1) ÷ 2` unordered pairs. Swapping the display order still gives the same pair, hence the division by two.

The three pairs share one judgement. Counting them as three independent voters would overstate the evidence. Also, `A > C` tells us the order but cannot recover the original scores of 4 and 3 or their gap.

## 3. What does one standard preference pair look like?

Pairwise comparison lands in training data as a triple:

```text
x:    prompt                                  “suggest an activity to do with a teddy bear”
y_w:  preferred answer (chosen)               “Read your bear a storybook and have it guess what happens next on each page.”
y_l:  less preferred answer (loser)           “Stop wasting time with it.”
label: under x, y_w ≻ y_l                     (≻ reads as “preferred over”)
```

`y_w` and `y_l` denote winner and loser, often stored as `chosen` and `rejected`. A, B and C are candidate identifiers. C is chosen against B but rejected against A under the specificity rubric. **The same answer can win one comparison and lose another.**

Keep the prompt and relevant context identical. If one writer was asked for a short phrase and the other for detailed instructions, differences could reflect the assignment. When swapping display positions, keep each label attached to the correct answer.

### What if five voters disagree?

Keep the original prompt and compare A with C. Each simulated voter can choose A, choose C or declare a tie. Predict which answer will be stored as chosen, then switch rubrics.

<!-- lab:l3-preference-votes -->

Our demo requires more than half of all five votes to win, including ties in the denominator. With specificity prioritised, A wins `4 ÷ 5 = 80%` of votes. With brevity prioritised, C wins four votes. In the last group two voters pick A, two pick C and one calls a tie. Keep the votes for review before creating a training pair.

**Individual ties and group disagreement are different.** One voter may find the answers equally good. Two voters choosing opposite answers each have a preference. Both situations can leave us without a winner, for different reasons. PDF page 69 also discusses recording strength, such as a slight or strong preference. A binary label loses that detail.

The 80% describes votes in this simulated group. The generator’s probability of writing A and the reward model’s predicted preference probability are separate quantities.

## 4. Where do candidates and labels come from?

A preference pair goes through two steps: first there are candidates, then someone (or something) compares them.

<div class="flow"><span class="chip">prompts from the target distribution</span><span class="arrow">→ sample or rewrite with models →</span><span class="chip">several candidates per prompt</span><span class="arrow">→ human or judge comparison →</span><span class="chip">preference pair</span></div>

**Choose prompts first.** The target distribution describes which requests users make and how often. If people usually want short suggestions, a dataset of elaborate plans misses the trade-offs they face.

**Choose candidates next.** Sample repeatedly, use different models or ask people to rewrite answers. A versus B checks basic responsiveness. A versus C tests a finer stylistic choice. Identical texts offer no content difference to judge.

**Labels:** human annotators, task rules (code passes tests, for example), or another model acting as judge. Different sources have different quality characteristics, and the data should record which was used.

### Pitfalls of a model as judge

A model judge can introduce biases when labelling at scale.

- **Length bias:** longer answers are more likely to be judged “better”, even with no extra content.
- **Position bias:** the candidate shown first has an advantage.
- **Style bias:** polite, structured, list-bearing answers score high regardless of correctness.

Show A on the left and C on the right, then swap them under the same rubric. If the judge always picks the left, flag the pair for review. One reversal could be random. Repeat across many pairs to look for systematic position bias.

BLEU and ROUGE measure overlap with reference text. Human preferences can differ. Save the label source, rubric, raw votes and display order alongside the triple to investigate disagreements.

## 5. The essential difference between preference optimisation and SFT

SFT learns “what an answer looks like”: given one demonstration, raise the probability of that demonstration. Preference optimisation learns “what separates answers”: given two answers and which is better, push them apart.

That difference decides one thing: **you cannot take a bad answer and train on it as an SFT target.** That teaches the model to imitate the bad answer. In preference data the bad answer plays the role of “the one that lost”; its information lives in the **relation**, not in the text itself.

With [softmax cross-entropy](basics.html#part-8), raising the target token probability lowers the **combined** probability of other tokens. Individual alternatives may still rise. A preference pair explicitly identifies the complete answer that lost this comparison.

<figure class="rlhf-map"><figcaption>Figure 2 · Where does the same A ≻ B record go?</figcaption><div><span>Classic RLHF</span><b>→</b><span>Train a scorer on pairs</span><b>→</b><strong>Score new answers and optimise the policy</strong></div><div><span>Offline DPO</span><b>→</b><span>Both models read A and B</span><b>→</b><strong>Compare relative probability changes and update the policy</strong></div></figure>

Next see [how a scorer learns](l3-rlhf.html) and [how DPO uses pairs directly](l3-dpo.html). A voter can choose A without specifying a target reward score.

## 6. Preference data cannot fix every error

When should you reach for preference optimisation, and when should you go back and inspect the SFT data? It depends on what kind of problem the model has:

| Symptom | One possible cause | What to check first |
| --- | --- | --- |
| answers are correct, but tone, length or format is off | the model does not know “which is better” | preference optimisation |
| factual errors, answering the wrong question | the model does not know “what is correct” | inspect SFT data: wrong labels, missing coverage |
| over-refusal | too many “I cannot” in the SFT data | inspect SFT data |
| high win rate on the training set, worse in real use | judge bias being exploited | inspect preference labels |

When A is correct and B is wrong, a fact-checked preference can help correct errors. If both answers contain faulty arithmetic and the judge picks the more fluent one, the pair still lacks a correct solution. Obtain a reliable demonstration or a verifiable answer before deciding how to train.

That is also why preference training must be evaluated on factuality, helpfulness, format constraints and unseen tasks, not just training-set win rate. An extremely polite but factually wrong answer has not completed the task, however high its win rate.

## Check your understanding

<details><summary>If A beats B and C beats B, must A beat C?</summary><p>No. Neither comparison distinguishes A from C. Compare them directly or consult a fuller ranking.</p></details>
<details><summary>If four of five voters pick A, should A receive a reward score of 0.8?</summary><p>There is no such requirement. The fraction describes the votes. A standard pair records who won, and the raw votes can be kept for review.</p></details>

<details><summary>Why should a pair of answers correspond to the same prompt?</summary><p>So the difference being compared comes mainly from the answers rather than from different tasks. Both a reward model and DPO require an explicit prompt condition.</p></details>
<details><summary>Can labels generated by AI still be called human feedback?</summary><p>The label source should be stated. Classic RLHF’s HF comes from human preference; when using AI feedback or verifiable rules, do not hide the difference.</p></details>

Source: PDF pages 58–69 and the matching transcript; the candidate content is a teaching construction.
