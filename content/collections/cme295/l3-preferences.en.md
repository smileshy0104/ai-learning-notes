---
slug: l3-preferences
title: "Preference data: how do you say answer A is better than B?"
collection: cme295
lecture: 3
lang: en
description: "Define pointwise, pairwise and listwise first, then use one question to show candidate generation, labelling, quality and distribution issues."
order: 60
kind: lesson
status: published
tags: [Preference tuning, Pairwise, Feedback]
---

## 1. Why are demonstrations of good answers not enough?

PDF pages 57–69. SFT teaches the model to imitate a demonstration — here is one answer, learn to write **this one**. But many goals cannot be expressed by SFT at all: you cannot tell the model “be friendly in tone”, “not so long”, or “this answer is better than that one” by demonstrating a single correct answer. Those are **trade-offs between answers**, and they need a different data shape: preference data expresses “under the same prompt, which of two candidates fits the goal better”.

Say the prompt is “suggest an activity to do with a teddy bear”.

- Answer A: “Read a storybook together, or take a themed photo with it.”
- Answer B: “Stop wasting time with it.”

If the goal is a friendly, helpful answer that addresses the request, the annotator probably prefers A. This is not the same as “every preference is a matter of truth” — preference also covers task fit, tone and constraints.

## 2. Three labelling formats

Given one prompt and several answers, how do you write down “which is better”? Three common notations, shown on the same set of answers (A, B, C):

```text
Pointwise: score each answer on its own     A = 4/5, B = 1/5, C = 3/5
Pairwise:  compare two answers, same prompt  A beats B, A beats C, C beats B
Listwise:  rank several answers              A > C > B
```

Each has a cost:

| Format | Upside | Difficulty |
| --- | --- | --- |
| Pointwise | flexible; one datum looks at one answer | annotators use different scales: your 4 is my 3 |
| Pairwise | relative judgement only, so annotators agree more | ties and disagreements to handle; one datum must read two answers |
| Listwise | a full ordering in one go | costly with many candidates, consistency hard to keep |

In practice **pairwise is the most common**, because it swaps “absolute scoring” for “relative judgement”: ask “how many points is this answer” and people disagree; ask “which of these two is better” and they agree far more easily. Pairwise is easier than writing a perfect answer from scratch, but it is not free — collecting preference data does not remove the need for high-quality data.

## 3. What does one standard preference pair look like?

Pairwise comparison lands in training data as a triple:

```text
x:    prompt                                  “suggest an activity to do with a teddy bear”
y_w:  preferred answer (winner)               “Read a storybook together, or …”
y_l:  less preferred answer (loser)           “Stop wasting time with it.”
label: under x, y_w ≻ y_l                     (≻ reads as “preferred over”)
```

One requirement: **both answers must be for the same prompt.** Comparing “an answer to a maths problem” with “an answer to small talk” measures question difficulty, not answer quality. Fix the prompt, and the difference comes only from the answers.

## 4. Where do candidates and labels come from?

A preference pair goes through two steps: first there are candidates, then someone (or something) compares them.

<div class="flow"><span class="chip">prompts from the target distribution</span><span class="arrow">→ sample or rewrite with models →</span><span class="chip">several candidates per prompt</span><span class="arrow">→ human or judge comparison →</span><span class="chip">preference pair</span></div>

**Candidates:** sample the same prompt several times from the model (higher temperature gives more varied answers), generate with a different model, or have humans rewrite. The point is that candidates must **actually differ** — two nearly identical answers cannot be compared.

**Labels:** human annotators, task rules (code passes tests, for example), or another model acting as judge. Different sources have different quality characteristics, and the data should record which was used.

### Pitfalls of a model as judge

Model-labelled data is cheap and fast, but the judge brings its own biases:

- **Length bias:** longer answers are more likely to be judged “better”, even with no extra content.
- **Position bias:** the candidate shown first has an advantage.
- **Style bias:** polite, structured, list-bearing answers score high regardless of correctness.

Similarity metrics such as BLEU and ROUGE are not a substitute for human preference either — they measure “how close to the reference”, not “how good”. Human labels also need a shared rubric and cross-checking.

## 5. The essential difference between preference optimisation and SFT

SFT learns “what an answer looks like”: given one demonstration, raise the probability of that demonstration. Preference optimisation learns “what separates answers”: given two answers and which is better, push them apart.

That difference decides one thing: **you cannot take a bad answer and train on it as an SFT target.** That teaches the model to imitate the bad answer. In preference data the bad answer plays the role of “the one that lost”; its information lives in the **relation**, not in the text itself.

A subtlety: the [softmax cross-entropy](basics.html#part-8) used in SFT does push non-target candidates down through normalisation — raise the real word’s probability and the others fall. So “there was no negative signal at all before” is classroom shorthand, not a strict mathematical fact. What preference optimisation adds is an **answer-level** negative signal, more direct than token-level normalisation.

## 6. Preference data cannot fix every error

When should you reach for preference optimisation, and when should you go back and inspect the SFT data? It depends on what kind of problem the model has:

| Symptom | More likely cause | What to do |
| --- | --- | --- |
| answers are correct, but tone, length or format is off | the model does not know “which is better” | preference optimisation |
| factual errors, answering the wrong question | the model does not know “what is correct” | inspect SFT data: wrong labels, missing coverage |
| over-refusal | too many “I cannot” in the SFT data | inspect SFT data |
| high win rate on the training set, worse in real use | judge bias being exploited | inspect preference labels |

In one line: **preference optimisation tunes trade-offs among good answers; it cannot fix wrong ones.** Factual errors go back to the SFT data. Putting a wrong answer into a preference pair as the loser teaches the model “don’t say it this way”, not “what to say instead”.

That is also why preference training must be evaluated on factuality, helpfulness, format constraints and unseen tasks, not just training-set win rate. An extremely polite but factually wrong answer has not completed the task, however high its win rate.

## Check your understanding

<details><summary>Why should a pair of answers correspond to the same prompt?</summary><p>So the difference being compared comes mainly from the answers rather than from different tasks. Both a reward model and DPO require an explicit prompt condition.</p></details>
<details><summary>Can labels generated by AI still be called human feedback?</summary><p>The label source should be stated. Classic RLHF’s HF comes from human preference; when using AI feedback or verifiable rules, do not hide the difference.</p></details>

Source: PDF pages 58–69 and the matching transcript; the candidate content is a teaching construction.
