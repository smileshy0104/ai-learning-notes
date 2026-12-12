---
slug: l3-sft
title: "SFT: teaching the model how to answer, and where the loss is counted"
collection: cme295
lecture: 3
lang: en
description: Clarify how SFT relates to instruction tuning, compare the answer-only loss with pretraining, and explain why ignoring the prompt loss still teaches the model to use the prompt.
order: 40
kind: lesson
status: published
tags: [SFT, Instruction tuning, Loss mask]
---

## 1. What is SFT?

SFT = Supervised Fine-Tuning, PDF pages 41–52.

First, a scene. You have a pretrained model; you ask it "explain what a gradient is in one sentence", and it continues into an encyclopaedic paragraph that contains the word "gradient" — that is what it learned to do: keep writing from where the text left off. But you want a one-sentence explanation.

Pair questions with one-sentence answers and train on those demonstrations. The number needed depends on the starting model, task and data quality.

**Definition:** show the model "here is the input, here is the expected output" and update the weights under supervision so the behaviour matches. Using instruction–answer data for SFT is often called instruction tuning.

**Why it is needed:** pretraining is good at continuing a text distribution, but users usually want the model to follow a request and answer it.

### What does a good demonstration include?

Recall the [toy records](l3-data.html). “How old is the bear?” alone lacks the necessary information. Supply evidence and specify the output in this teaching example.

<div class="training-stages"><div><strong>Give evidence</strong>The bear was born on June 1, 2020.</div><div><strong>Give instructions</strong>How old is it on June 1, 2025? Give only the number and unit.</div><div><strong>Demonstrate</strong>5 years</div></div>

Change the birth year to 2021 and the answer should become “4 years”. Ask for a calculation and the demonstration should include it. These variations test whether the model follows the conditions.

## 2. What SFT shares with pretraining, and where it differs

Start with what the data looks like. Pretraining data is a piece of text; SFT data comes in pairs:

```text
pretraining: [BOS] A teddy bear [EOS]
SFT:        (prompt x, answer y) = ("explain what a gradient is in one sentence", "a gradient is …")
```

At training time x and y are concatenated into one sequence and fed in. Every difference in the formula follows from this data shape. Put the two formulas side by side:

```text
pretraining: L_CE (cross-entropy loss) = −(1/T)        Σₜ ln Pθ(xₜ | x_<t)
SFT:         L_SFT (SFT loss)         = −(1/T_answer) Σₜ ln Pθ(yₜ | x, y_<t)
                                        ↑                    ↑      ↑
                                  denominator =        prompt added   sum over answer
                                  answer only          to the condition positions only
```

What did not change: teacher forcing, next-token [cross-entropy](basics.html#part-8), one forward pass over the whole sequence. Three things changed, all about "which positions count, conditioned on what, divided by what". One at a time:

- **The prompt x is added to the condition.** When predicting each word of the answer, the model sees not only the answer written so far y_<t but also the full prompt x — so the answer is written "after reading the question".
- **The sum runs over answer positions only.** Target terms at prompt positions do not enter the loss.
- **The denominator is T_answer.** Divide by the number of answer tokens, not by the whole sequence length.

<div class="l3-figure-scroll"><svg viewBox="0 0 520 178" role="img" aria-label="SFT sequence layout: the first three prompt tokens have loss mask 0 and the last three answer tokens have mask 1, so only the answer positions produce loss terms" style="width:100%;max-width:520px"><text x="260" y="16" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">Prompt and answer form one sequence; only the answer is scored</text><rect x="20" y="44" width="232" height="6" rx="3" fill="var(--diagram-line)" stroke="var(--diagram-line)"/><rect x="260" y="44" width="232" height="6" rx="3" fill="var(--accent)" stroke="var(--accent)"/><text x="136" y="38" fill="var(--muted)" font-size="10" text-anchor="middle">prompt: loss mask = 0</text><text x="376" y="38" fill="var(--accent)" font-size="10" text-anchor="middle">answer: loss mask = 1</text><rect x="20" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="56" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">explain</text><rect x="100" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="136" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">bear</text><rect x="180" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="216" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">'s age</text><rect x="260" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="296" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">5</text><rect x="340" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="376" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">years</text><rect x="420" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="456" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">[EOS]</text><path d="M256 40V136" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="4 4"/><text x="56" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="136" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="216" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="296" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="376" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="456" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="20" y="126" fill="var(--muted)" font-size="9.5">loss mask</text><text x="56" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="136" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="216" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="296" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="376" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="456" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="260" y="168" fill="var(--muted)" font-size="10" text-anchor="middle">the denominator is 3 answer tokens, not 6 positions</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): one sequence, two roles, only the answer positions enter the loss</p>

All three are visible in the figure: three prompt positions with mask = 0, three answer positions with mask = 1, one sequence and one forward pass.

The lecture discusses this response-only loss; other engineering recipes may also score some prompt or role tokens, and each has to state its own convention.

## 3. A worked teaching example

Walk through this example from start to finish; the next section on gradients comes back to it.

The figure abbreviates the prompt to `explain / bear / 's age`, omitting the record and role markers. It splits the answer into `5 / years / [EOS]`. The shortened prompt alone cannot establish the age. These splits and probabilities are synthetic.

### Which row predicts the first answer token?

Recall the [one-token shift in pretraining](l3-pretraining.html). Put `[BOS]` at the start of the inputs. Read each column vertically to see the latest input and the next target.

```text
Row       1        2        3       4        5      6
Input   [BOS]   explain    bear    's age    5    years
Target  explain   bear    's age     5     years  [EOS]
Score     0        0        0       1        1      1
```

Row 3 reads “bear” and predicts the prompt token “'s age”, so we skip its loss. **Row 4 reads the last prompt token and predicts “5”. Scoring starts here.** Once the model reads “5” in row 5, it predicts “years”. The mask follows the targets.

With vocabulary size V and the batch dimension omitted, logits have shape `6 × V`. Gather the six target probabilities. A six-entry mask selects the terms to average.

Take the sequence in the figure above and suppose the model assigns these probabilities to the real tokens at the six positions:

| Position | Target token | Probability p | Term −ln p | Prompt or answer |
| --- | --- | --- | --- | --- |
| 1 | explain | 0.10 | 2.3026 | prompt |
| 2 | bear | 0.20 | 1.6094 | prompt |
| 3 | 's age | 0.25 | 1.3863 | prompt |
| 4 | 5 | 0.50 | 0.6931 | answer |
| 5 | years | 0.80 | 0.2231 | answer |
| 6 | [EOS] | 0.90 | 0.1054 | answer |

These probabilities come from different positions’ distributions, so this column does not sum to 1 — each position’s own full vocabulary distribution does.

<!-- lab:l3-loss-mask -->

Score the last three rows using the original probabilities and round only at the end. `−ln(0.50 × 0.80 × 0.90) ÷ 3 ≈ 0.3406`.
Scoring all six rows: `(2.3026 + 1.6094 + 1.3863 + 0.6931 + 0.2231 + 0.1054) / 6 ≈ 1.0533`.

Prompt losses happen to be higher in this example and could be lower in another. Response-only scoring focuses direct supervision on what the assistant should write.

The two losses average over different target sets with different denominators, so the smaller number does not mean the better model.

### Find the bug that lowers the loss

Keep the six probabilities fixed and move the scoring boundary one row earlier or later. Which setting skips the age? Inspect the highlighted targets before comparing means.

<!-- lab:l3-sft-boundary -->

| First scored row | What receives supervision | Mean loss |
| --- | --- | ---: |
| Row 3, early | Includes the prompt ending “'s age” | 0.6020 |
| Row 4, aligned | Number, unit and end marker | 0.3406 |
| Row 5, late | Unit and end marker only | 0.1643 |

The lowest loss skips the number we care about. Print the first and last scored targets when checking a training example and compare them with the intended answer boundaries.

**Check the denominator too.** With mask `mᵢ` and term `ℓᵢ`, the active-token average is `L = Σ(mᵢ × ℓᵢ) / Σmᵢ`. The answer terms sum to about 1.0217. Zeroing the prompt terms but dividing by 6 gives 0.1703 and halves the gradient. If truncation leaves only prompt tokens, the denominator is zero. Rebuild or skip that sample.

## 4. The prompt is not scored — where do the gradients go?

State the doubt first: if the prompt is not scored, why touch anything on the prompt side? Would that not change nothing in the loss?

It would. The answer is not computed out of thin air; it is computed **by reading the prompt**. An analogy: in a maths exam the question (the prompt) is not marked, only the answer (the response) is. But to get the answer more right, what you change is **how you read the question** — not the question itself.

Back to position 4: it has to predict “5”, and that prediction was made by reading the three prompt tokens through attention. To push p("5") up from 0.5 there are two routes:

```text
① change how the prompt is read — the attention weights, and the parameters that process the prompt
② change how the answer is written — the layers between what was read and the output logits
```

Both routes involve parameters. In a Transformer every position passes through the same set of weights, so “the parameters that process the prompt” are not a separate set — they are this shared set.

<div class="l3-figure-scroll"><svg viewBox="0 0 520 188" role="img" aria-label="Gradient flow: the answer loss flows back through the answer states and then along the attention path into the prompt states" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">The prompt is not scored, yet gradients still reach it</text><rect x="20" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="85" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">prompt states</text><text x="85" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">mask = 0</text><rect x="195" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="260" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">answer states</text><text x="260" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">mask = 1</text><rect x="370" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="435" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">answer loss L</text><text x="435" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">sum of −ln p</text><path d="M150 83H185" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M187 79L195 83L187 87" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M325 83H360" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M362 79L370 83L362 87" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M435 110V140H85V116" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="5 4"/><path d="M80 122L85 112L90 122" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="260" y="158" fill="var(--accent)" font-size="10" text-anchor="middle">gradients flow back along the attention path and can update shared parameters</text><text x="260" y="178" fill="var(--muted)" font-size="10" text-anchor="middle">“not scored” is not the same as “not computed”</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): the loss flows back from the answer positions through attention into the prompt states</p>

Walk the path with position 4. Its loss is −ln 0.5 = 0.693. What backpropagation asks is: “if each parameter moves a tiny bit, how does this 0.693 change?”

```text
Loss for predicting “5”
  ↓ through the output head
Hidden state of “'s age” in row 4
  ↓ through residual connections and attention
Earlier-layer prompt states in rows 2, 3 and 4
  ↓
Trainable parameters producing those states
```

The excluded **targets** are in rows 1, 2 and 3. The prompt **inputs** are in rows 2, 3 and 4. This distinction explains why gradients can reach prompt representations.

### A worked update to a weight that reads the prompt

Use a toy binary classifier. A prompt feature `h = 1` and a trainable weight w give probability `p = σ(w × h)` for “5”. Assume the other two terms are independent of w to isolate this path.

1. Initially `w = 0` and `p = 0.5`. The derivative of the single loss for “5” with respect to w is `(p − 1) × h = −0.5`.
2. Average over three answer targets to get `∂L/∂w = −0.5 ÷ 3 ≈ −0.1667`.
3. With a teaching learning rate of 1, w moves from 0 to about 0.1667 and p rises from 0.5 to about 0.5416.

The model learns to use a prompt feature even though predicting prompt text receives no direct supervision. Real shared weights often affect multiple positions.

### Two masks that must not be confused

Both are called masks, both involve the prompt, both are written as 0/1 — easy to mix up. The most common misreading: “loss mask = 0” means “hide the prompt”, as if the model can no longer see it.

It does not. They are two independent switches that control different things:

| | causal attention mask | loss mask |
| --- | --- | --- |
| what it controls | which positions a position can **read** | which positions’ **target terms** enter the loss |
| for the prompt | the answer can read the prompt (looking back only) | the prompt’s −ln p stays out of the loss |
| if you change it | you change what the model sees | you change only the scope of the loss; what the model sees is unchanged |

In one line: the attention mask controls “what can be seen”, the loss mask controls “what gets scored”. Set the prompt’s loss mask to 0 and the prompt is still visible; only removing the prompt from the attention mask (which nobody normally does) would make it truly invisible.

So the optimiser does not update only the rows that emit the answer. With full-parameter SFT, every trainable weight that took part in the computation may receive a gradient; with LoRA, only the designated incremental parameters are trainable.

## 5. How does prompt length affect the scored share?

Response-only loss has a direct consequence: the forward pass processes every token, but only the answer positions produce loss terms.

<!-- lab:l3-prompt-share -->

This does not mean long prompts cannot be trained. It means:

- The scored share counts targets. It cannot directly measure compute or educational value. A short answer may require reading the entire record.
- Preserve evidence when teaching cross-document reasoning. Truncating the start could remove the birth date and leave an impossible age question.
- For changing records, RAG can supply fresh evidence while SFT teaches how to use it. Packing reduces padding without lengthening individual answers.

## 6. What makes SFT data high quality?

High quality does not mean large volume. The lecture lists human conversations, synthetic instructions, maths and code data, and safety alignment, with sizes from a few examples to large instruction sets — but what decides whether a single sample is good is not quantity; it is the three groups below. Each one says what goes wrong if it is violated.

**Is the content right?**

- Answers correct and factually grounded. A wrong sample teaches the model to say wrong things.
- Balance between refusals and answerable requests. If most samples begin with “I cannot”, the model learns to over-refuse.

**Is the style consistent?**

- Match style to instructions. “Give only the age” and “explain your calculation” can call for different lengths. Check for conflicting demonstrations under identical instructions.
- Length matched to the task. Demonstrating only very long explanations hurts tasks that need short answers.

**Is the data clean?**

- Task coverage and the prompt distribution should match real usage.
- Training and validation must be separated, or the validation score is meaningless.

When behaviour looks wrong, inspect the data first rather than assuming another training stage will fix it — any of the problems above shows up as “the model got dumber”.

One more detail that is easy to miss. **Multi-turn data needs extra labelling:** a multi-turn sample usually contains several assistant turns, and which of them are supervised, plus how tool-call fields are handled, has to be written into the template. Scoring every turn can turn intermediate wrong attempts into targets to imitate.

## 7. How SFT differs from prompting and RAG

In one line: the three change different things.

```text
prompting:  change this one input. Weights unchanged.
RAG:        change this one input (plus retrieved material). Weights unchanged.
SFT:        change the weights. Inputs unchanged; the model’s tendencies change.
```

Which one to use? It depends on what you are missing:

| What you are missing | Use | Why |
| --- | --- | --- |
| the model does not know a specific fact | RAG | facts change; baked into the weights they go stale fast |
| the model does not answer in the required format | prompting | say it once, no training needed |
| the prompt is written but the model still misses the point every time | SFT | the behaviour pattern has to be trained into the weights |
| the model lacks overall ability in a domain | mid-training or continued pretraining | a handful of samples is not enough; it takes a batch of data |

Try prompting to clarify the task, then choose retrieval or tuning based on the failure. If training is needed, [LoRA](l3-lora.html) covers which parameters to update.

<div class="l3-figure-scroll"><svg viewBox="0 0 520 156" role="img" aria-label="Comparison: prompting and RAG change the context while weights stay fixed; SFT changes the weights" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">Three levers: change the context, or change the weights?</text><rect x="20" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="93" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">prompting</text><text x="93" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">system prompt, few-shot</text><text x="93" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">weights unchanged</text><rect x="186" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="259" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">RAG</text><text x="259" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">retrieved text in context</text><text x="259" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">weights unchanged</text><rect x="352" y="38" width="146" height="78" rx="6" fill="var(--soft)" stroke="var(--accent)"/><text x="425" y="60" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">SFT</text><text x="425" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">train on demonstrations</text><text x="425" y="98" fill="var(--accent)" font-size="9.5" text-anchor="middle" font-weight="600">weights change</text><text x="260" y="142" fill="var(--muted)" font-size="10" text-anchor="middle">context changes take effect at once and are reversible; weight changes persist and need training and versioning</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): the first two change only the context; SFT changes the weights</p>

The boundary between mid-training and SFT is not fixed — both are “changing weights with data”; the difference is mainly scale and goal (domain knowledge vs answering behaviour), and the names depend on the recipe.

## Check your understanding

<details><summary>Does the row reading “5” still predict “5”?</summary><p>It predicts “years”. The previous row, reading “'s age”, predicts “5”.</p></details>
<details><summary>Why does “5” remain in the input if scoring starts one row late?</summary><p>The recorded input is unchanged. The model still practises writing “years” after 5 but loses the direct loss term for predicting 5.</p></details>

<details><summary>If prompt tokens are not scored, are their embeddings never updated?</summary><p>They can still be updated. The answer positions depend on the prompt representations through attention, so gradients may flow back along that path. Any trainable parameter involved may move.</p></details>
<details><summary>Why is ranking models by full-text CE versus answer CE unreasonable?</summary><p>They average over different target sets and different denominators, and the prompt itself may be easier or harder. Comparing models requires fixing the scored set and the data.</p></details>
<details><summary>A sample with a 2000-token prompt and a 100-token answer — what does that imply?</summary><p>The forward pass processes 2100 positions but only about 4.8% of them produce loss terms. The compute goes into reading the prompt and the supervision signal is sparse.</p></details>
<details><summary>Is zeroing a loss mask the same as masking it out of attention?</summary><p>No. The former only removes that position's target term from the loss, and later positions can still read it; the latter cuts visibility outright. They control different things.</p></details>

