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

How? Prepare a few hundred samples of the form "(question → one-sentence answer)" and let the model learn from them. That is SFT.

**Definition:** show the model "here is the input, here is the expected output" and update the weights under supervision so the behaviour matches. Using instruction–answer data for SFT is often called instruction tuning.

**Why it is needed:** pretraining is good at continuing a text distribution, but users usually want the model to follow a request and answer it.

## 2. What SFT shares with pretraining, and where it differs

It still uses teacher forcing and next-token [cross-entropy](basics.html#part-8). What changes is the conditioning and the scored positions:

```text
L_SFT (SFT loss) = −(1/T_answer) Σₜ ln Pθ(yₜ | x, y_<t)
x: the full prompt; y: the expected answer; y_<t: the part of the answer already written before token t
```

Reading: for every position in the answer, take "the probability of the next answer word given the prompt plus the answer written so far", apply −ln, then average over the answer positions — the denominator is the answer length T_answer, not the whole sequence length.

The prompt and answer are usually concatenated into one sequence, and **only the answer positions are scored**. The lecture discusses this response-only loss; other engineering recipes may also score some prompt or role tokens, and each has to state its own convention.

<div class="l3-figure-scroll"><svg viewBox="0 0 520 178" role="img" aria-label="SFT sequence layout: the first three prompt tokens have loss mask 0 and the last three answer tokens have mask 1, so only the answer positions produce loss terms" style="width:100%;max-width:520px"><text x="260" y="16" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">Prompt and answer form one sequence; only the answer is scored</text><rect x="20" y="44" width="232" height="6" rx="3" fill="var(--diagram-line)" stroke="var(--diagram-line)"/><rect x="260" y="44" width="232" height="6" rx="3" fill="var(--accent)" stroke="var(--accent)"/><text x="136" y="38" fill="var(--muted)" font-size="10" text-anchor="middle">prompt: loss mask = 0</text><text x="376" y="38" fill="var(--accent)" font-size="10" text-anchor="middle">answer: loss mask = 1</text><rect x="20" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="56" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">explain</text><rect x="100" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="136" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">bear</text><rect x="180" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="216" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">'s age</text><rect x="260" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="296" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">5</text><rect x="340" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="376" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">years</text><rect x="420" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="456" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">[EOS]</text><path d="M256 40V136" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="4 4"/><text x="56" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="136" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="216" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="296" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="376" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="456" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="20" y="126" fill="var(--muted)" font-size="9.5">loss mask</text><text x="56" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="136" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="216" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="296" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="376" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="456" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="260" y="168" fill="var(--muted)" font-size="10" text-anchor="middle">the denominator is 3 answer tokens, not 6 positions</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): one sequence, two roles, only the answer positions enter the loss</p>

Two things happen at once in this picture: the sequence is **one** sequence (prompt and answer share a single forward pass), but only the last three positions are scored. The denominator T_answer is the number of answer tokens, not the sequence length.

## 3. A worked teaching example

Take the sequence in the figure above and suppose the model assigns these probabilities to the real tokens at the six positions:

| Target token | Probability | Prompt or answer |
| --- | --- | --- |
| explain | 0.10 | prompt |
| bear | 0.20 | prompt |
| 's age | 0.25 | prompt |
| 5 | 0.50 | answer |
| years | 0.80 | answer |
| [EOS] | 0.90 | answer |

These are artificial tokens and probabilities, not real tokenizer output; the probabilities come from different prediction positions, so this column is not required to sum to 1.

<!-- lab:l3-loss-mask -->

Look at the last three rows only (the answer): `[−ln0.5−ln0.8−ln0.9]/3≈0.3406`. Scoring all six rows gives about 1.0533. **The two losses average over different target sets with different denominators, so the smaller number does not mean the better model.**

## 4. The prompt is not scored — where do the gradients go?

It is tempting to think "the prompt is not scored, so the prompt is not learned". Those two statements must be separated:

<div class="l3-figure-scroll"><svg viewBox="0 0 520 188" role="img" aria-label="Gradient flow: the answer loss flows back through the answer states and then along the attention path into the prompt states" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">The prompt is not scored, yet gradients still reach it</text><rect x="20" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="85" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">prompt states</text><text x="85" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">mask = 0</text><rect x="195" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="260" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">answer states</text><text x="260" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">mask = 1</text><rect x="370" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="435" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">answer loss L</text><text x="435" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">sum of −ln p</text><path d="M150 83H185" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M187 79L195 83L187 87" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M325 83H360" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M362 79L370 83L362 87" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M435 110V140H85V116" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="5 4"/><path d="M80 122L85 112L90 122" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="260" y="158" fill="var(--accent)" font-size="10" text-anchor="middle">gradients flow back along the attention path and can update shared parameters</text><text x="260" y="178" fill="var(--muted)" font-size="10" text-anchor="middle">“not scored” is not the same as “not computed”</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): the loss flows back from the answer positions through attention into the prompt states</p>

Setting a prompt position's loss mask to 0 only removes that position's **target term** from the loss. The answer positions read the prompt representations through attention, so gradients can flow back along that path and update the shared parameters that process the prompt.

### Two masks that must not be confused

| Mask | What it restricts | Can the prompt still be read? |
| --- | --- | --- |
| causal attention mask | a position cannot see the future | the answer can read the prompt given so far |
| loss mask | which target terms enter the loss | does not change what attention can see |

**The optimiser does not update only the rows that emit the answer.** With full-parameter SFT, every trainable weight that took part in the computation may receive a gradient; with LoRA, only the designated incremental parameters are trainable.

## 5. The longer the prompt, the less of the compute is scored

Response-only loss has a direct consequence: the forward pass processes every token, but only the answer positions produce loss terms.

<!-- lab:l3-prompt-share -->

This does not mean long prompts cannot be trained. It means:

- Long-document Q&A SFT samples have low compute efficiency, so **the same budget buys less supervision signal**.
- Such tasks are often better served by RAG, which puts the long document in the inference-time context, while SFT is spent on answer style and format.
- If you do train on them, common moves are truncating the prompt, raising the answer share, or packing so that fewer positions are padding.

## 6. What makes SFT data high quality?

The lecture lists human conversations, synthetic instructions, maths and code data, and safety alignment. Volume ranges from a few examples to large instruction sets; more is not automatically better.

What to check: answer correctness, factual grounding, style consistency, task coverage, the prompt distribution, separation of training and validation, and the balance between refusals and answerable requests.

If most samples begin with "I cannot", the model may learn to over-refuse. If every demonstration is a very long explanation, tasks that need short answers may suffer. When behaviour looks wrong, inspect the data first rather than assuming another training stage will fix it.

One more detail that is easy to miss. **Multi-turn data needs extra labelling:** a multi-turn sample usually contains several assistant turns, and which of them are supervised, plus how tool-call fields are handled, has to be written into the template. Scoring every turn can turn intermediate wrong attempts into targets to imitate.

## 7. How SFT differs from prompting and RAG

<div class="l3-figure-scroll"><svg viewBox="0 0 520 156" role="img" aria-label="Comparison: prompting and RAG change the context while weights stay fixed; SFT changes the weights" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">Three levers: change the context, or change the weights?</text><rect x="20" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="93" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">prompting</text><text x="93" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">system prompt, few-shot</text><text x="93" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">weights unchanged</text><rect x="186" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="259" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">RAG</text><text x="259" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">retrieved text in context</text><text x="259" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">weights unchanged</text><rect x="352" y="38" width="146" height="78" rx="6" fill="var(--soft)" stroke="var(--accent)"/><text x="425" y="60" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">SFT</text><text x="425" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">train on demonstrations</text><text x="425" y="98" fill="var(--accent)" font-size="9.5" text-anchor="middle" font-weight="600">weights change</text><text x="260" y="142" fill="var(--muted)" font-size="10" text-anchor="middle">context changes take effect at once and are reversible; weight changes persist and need training and versioning</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): the first two change only the context; SFT changes the weights</p>

- Changing the system prompt: weights unchanged, the current condition changes.
- RAG: retrieved material goes into the context, weights usually unchanged.
- SFT: the weights or an adapter are updated, changing the model's tendency for input–output patterns.
- Mid-training: leans towards continued learning of a target domain or a longer sequence; the name and boundaries depend on the recipe.

Which to use depends on evaluation, cost and maintenance; not every application needs fine-tuning.

## Check your understanding

<details><summary>If prompt tokens are not scored, are their embeddings never updated?</summary><p>They can still be updated. The answer positions depend on the prompt representations through attention, so gradients may flow back along that path. Any trainable parameter involved may move.</p></details>
<details><summary>Why is ranking models by full-text CE versus answer CE unreasonable?</summary><p>They average over different target sets and different denominators, and the prompt itself may be easier or harder. Comparing models requires fixing the scored set and the data.</p></details>
<details><summary>A sample with a 2000-token prompt and a 100-token answer — what does that imply?</summary><p>The forward pass processes 2100 positions but only about 4.8% of them produce loss terms. The compute goes into reading the prompt and the supervision signal is sparse.</p></details>
<details><summary>Is zeroing a loss mask the same as masking it out of attention?</summary><p>No. The former only removes that position's target term from the loss, and later positions can still read it; the latter cuts visibility outright. They control different things.</p></details>

Source: PDF pages 42–52 and the accompanying Q&A; the formula on page 46 was checked visually. The loss mask, gradient-flow and compute-share examples are teaching constructions.
