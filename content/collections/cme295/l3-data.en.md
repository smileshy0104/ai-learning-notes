---
slug: l3-data
title: "Data, mid-training and long context"
collection: cme295
lecture: 3
lang: en
description: From corpus filtering and mixing to repetition, RoPE extension and long-range supervision — separating data volume, quality and task coverage.
order: 30
kind: lesson
status: published
tags: [Data mixture, Mid-training, Long context, YaRN]
---

## 1. The objective is fixed — why does data still decide the result?

PDF pages 23–40. First, a scene: the formulas are right, the code has no bugs, the training loss falls as expected — yet the model simply cannot write Chinese, because the corpus contains no Chinese.

Why? Because the next-token loss only says "match the data"; it says nothing about "what the data is". **Same objective, different data, different thing gets matched.** If the corpus has duplicates, errors, or is missing a language or a kind of code, correct formulas will not fill those gaps. A falling loss says the model fits your data better; it does not say the data is right.

The lecture lists web pages, knowledge text, code, maths and scientific data, and stresses that filtering and mixture ratios are real work in a training run.

<div class="l3-figure-scroll"><svg viewBox="0 0 520 160" role="img" aria-label="Data pipeline: raw sources, cleaning and filtering, mixing and tokenization, then training and evaluation, each with its own failure mode" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">The data pipeline: every stage changes the final distribution</text><rect x="20" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="75" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">raw sources</text><text x="75" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">web, code</text><text x="75" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">math, docs</text><rect x="148" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="203" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">clean & filter</text><text x="203" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">dedupe, quality</text><text x="203" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">rights, privacy</text><rect x="276" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="331" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">mix & tokenize</text><text x="331" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">ratio by token</text><text x="331" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">tokenize, pack</text><rect x="404" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="459" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">train & evaluate</text><text x="459" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">train</text><text x="459" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">held-out eval</text><path d="M130 73H144" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M140 69L148 73L140 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M258 73H272" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M268 69L276 73L268 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M386 73H400" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M396 69L404 73L396 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><text x="75" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">coverage bias</text><text x="203" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">dupes, contamination</text><text x="331" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">ratio & denominator</text><text x="459" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">eval leakage</text><text x="260" y="148" fill="var(--muted)" font-size="10.5" text-anchor="middle">The next-token loss faithfully reflects these choices; it will not flag them for you.</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): each of the four stages can quietly reshape the distribution</p>

The figure is organised by **pipeline stage**: every step can quietly reshape the distribution. From another angle, by **who is responsible**, the work splits into two kinds. Both change the final model, but they fail in different places and need different skills:

| Kind | What it decides | Typical failure |
| --- | --- | --- |
| Data engineering | crawling, cleaning, dedupe, format unification, tokenization, packing | implementation bugs, edge cases |
| Data decisions | which sources, what share each, how many passes, which abilities to keep | distribution bias, coverage gaps |

The next-token loss faithfully reflects both, and reports neither — in the "cannot write Chinese" example above, the cause might be a cleaning step that dropped Chinese by mistake (an engineering problem) or a decision never to collect Chinese at all (a data decision); the loss curve looks identical either way.

The "which sources" entry in the data-decisions row actually contains three concrete questions: **may it be used** (copyright and privacy), **should it be included** (sensitive information), and **will it contaminate evaluation** (test items leaking into the training set). None of these show up in the loss either; they can only be managed by the data pipeline itself.

## 2. How does the mixture ratio change training?

**The mixture decides how often the model sees each kind of data, and therefore which abilities it develops.** With code at 30%, the model spends 30% of its training time learning code patterns; raise code to 60% and it gets better at code, but the common sense and language flow found in web text get less practice — with a fixed budget, practising one thing more means practising something else less. So there is no universal "best ratio"; it is a function of "what you want the model to be good at".

Suppose the total training budget is 1 million tokens and the teaching mixture is 50% web, 30% code, 20% maths: that is 0.5 million, 0.3 million and 0.2 million. These are tokens, not files.

Stating the ratio is the first step; the second is stating **what it is measured over**. If code documents are twice as long on average, "30% of files are code" is not the same as "30% of tokens are code".

<div class="l3-figure-scroll"><svg viewBox="0 0 520 166" role="img" aria-label="Mixture by file count is 70/30 web to code, but by token count it is 53.8/46.2" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">The same ratio, a different denominator</text><text x="112" y="63" fill="var(--muted)" font-size="11" text-anchor="end">by file count</text><rect x="120" y="44" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="44" width="252" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="372" y="44" width="108" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="246" y="64" fill="var(--ink)" font-size="10.5" text-anchor="middle">web 70%</text><text x="426" y="64" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">code 30%</text><text x="112" y="115" fill="var(--muted)" font-size="11" text-anchor="end">by token count</text><rect x="120" y="96" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="96" width="193.8461538461538" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="313.8461538461538" y="96" width="166.1538461538462" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="216.9230769230769" y="116" fill="var(--ink)" font-size="10.5" text-anchor="middle">web 53.8%</text><text x="396.9230769230769" y="116" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">code 46.2%</text><text x="260" y="152" fill="var(--muted)" font-size="10.5" text-anchor="middle">code documents are 2× longer on average: 30% of files become 46.2% of tokens</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): the same 70/30 by file count and by token count</p>

<!-- lab:l3-mix-ratio -->

**Four different denominators.** File count, byte count, token count and epoch count are four distinct quantities. Saying "30% code" without naming the denominator makes the dataset unreproducible; "30% of tokens are code" has a definite meaning.

With no universal best ratio, how do you find one? The lecture mentions two kinds of attempt. RegMix trains small models under different mixtures and uses the results to predict a better large-scale recipe; DataComp-LM tries to hold architecture fixed while comparing training data. Both show that the mixture needs experiments; neither hands you a fixed ratio that suits every model.

## 3. Is repeated data always useless?

The lecture cites data-constrained scaling work suggesting that limited repetition can still help. Read that as a result under a particular research setting, **not as "every corpus is best repeated four times"**.

- Repeating high-quality material a few times may keep providing training signal.
- Seeing the same data again is not the same as adding independent knowledge, and can overfit.
- The validation set must stay independent; you cannot prove generalisation with repeated training material.
- Total processed tokens, unique tokens and epoch count are different metrics.

A numerical feel: 1 billion tokens trained for 4 epochs means 4 billion tokens processed, but still only 1 billion unique tokens. Another recipe using 4 billion unique tokens processes the same amount while showing the model different information.

## 4. What is mid-training?

First, a scene: pretraining is done, general ability is there, but maths is weak and the model cannot handle long code files. Run another pass over the general corpus? Wasteful — the general corpus never had much maths or long code in the first place. Continue on a batch concentrated with maths and long code instead: that is what mid-training does.

**Definition:** a stage division in which training continues after large-scale pretraining with data aimed at specific abilities. The lecture uses it to introduce stronger maths, code and long-context behaviour, usually still under the next-token objective.

It has no single industry-wide definition, so do not treat "mid-training data must contain no instructions" or "every model must have a separate mid-training phase" as requirements.

| Stage | Focus | Teaching example |
| --- | --- | --- |
| Pretraining | broad language and code patterns | text from many sources |
| Mid-training | strengthening an ability or a length | long code edits, maths material |
| SFT | imitating the expected input–output behaviour | a specified answer to a user question |

To classify a stage, look at what it changes — the data distribution, the objective, or where supervision lands — rather than at its name.

## 5. Why does long context need training too?

First, the problem: during training the model saw sequences of at most 4K; at inference you hand it 100K. The relation between position 50,000 and position 3 is something the model has never seen — it will go wrong.

You might object: lecture 2 showed that RoPE can compute angles for any new position, so the formula is ready-made, isn't it? Yes, but **being computable is not the same as being usable**. The angles can be computed; the model just never learned, during short-sequence training, how to use information from that far away.

The lecture covers RoPE extension (YaRN, for example) and curriculum-style length training: 4K→32K→128K→1M. That is an illustration of the method and its scale, not a schedule every model follows.

What YaRN does is adjust position frequencies or scaling rules, together with training. Exactly what to adjust and by how much depends on how the base model was trained — which is why inference must use the same position settings as training.

**Why a curriculum helps:** jumping from 4K to 1M in one step asks the model to learn a huge range of never-seen relative distances at once, which converges poorly; growing the window in stages gives every step enough sample coverage.

### Why is the computation more expensive?

There is also a cost reason not to go straight to the maximum length. Attention computes **one score between every position and every earlier position**, so for length n the number of scores is roughly n² — 8× the length means 64× the scores. Taking 4096 as the baseline:

| Context length | Relative to 4K | Attention scores (relative) |
| --- | --- | --- |
| 4,096 | 1× | 1× (about 8.4 million scores) |
| 32,768 | 8× | 64× |
| 131,072 | 32× | 1,024× |
| 1,048,576 | 256× | 65,536× |

This compares attention-score counts only; end-to-end training cost does not necessarily grow by the same factor, because memory algorithms, sparsity patterns, parallelism and other operators all matter. But the order of magnitude is clear: long-context training is expensive, so each stage has to spend that cost on enough samples to be worth it.

## 6. "Long" is not supervision by itself

Two 100000-character documents, each ending with a question:

- Document A opens with "Polar's care label allows tumble drying" and ends with "which plush can be tumble dried?" — the answer has to come from the start.
- Document B opens with "Polar's care label allows tumble drying" and ends with "what is the weather today?" — the answer has nothing to do with the start.

Both are equally long. Document A teaches the model to "find information across a distance"; document B only teaches it to "write a long piece of text". **Length is not supervision; dependency is.**

<div class="l3-figure-scroll"><svg viewBox="0 0 520 196" role="img" aria-label="Long-range supervision: the upper question depends on the opening fact, the lower one does not, so length alone carries no signal" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">Length is not supervision: the final question must depend on the opening</text><text x="14" y="52" fill="var(--accent)" font-size="10.5" font-weight="600">useful</text><text x="14" y="66" fill="var(--muted)" font-size="9.5">start matters</text><rect x="110" y="40" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar: tumble dry OK</text><rect x="226" y="40" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="61" fill="var(--muted)" font-size="9.5" text-anchor="middle">…many unrelated paragraphs…</text><rect x="406" y="40" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">Which one dries?</text><path d="M168 72V84H453V78" fill="none" stroke="var(--accent)" stroke-width="1.6"/><path d="M449 86L453 76L457 86" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="305" y="102" fill="var(--muted)" font-size="10" text-anchor="middle">the answer must cite paragraph 1 — remove it and the question fails</text><text x="14" y="142" fill="var(--muted)" font-size="10.5" font-weight="600">useless</text><text x="14" y="156" fill="var(--muted)" font-size="9.5">just long</text><rect x="110" y="130" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar: tumble dry OK</text><rect x="226" y="130" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="151" fill="var(--muted)" font-size="9.5" text-anchor="middle">…many unrelated paragraphs…</text><rect x="406" y="130" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">Weather today?</text><text x="305" y="184" fill="var(--muted)" font-size="10" text-anchor="middle">remove paragraph 1 and the answer is unchanged → no long-range signal</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): length only supplies supervision when the final question depends on the opening</p>

So when building long-context training data, concatenating files until they are long is not enough. You have to guarantee that the final question **must** rely on a distant fact, while controlling position, multi-hop relations, distractors and data truthfulness so the answer cannot be guessed from a repeated keyword. A common practice is to separate samples that "can only be answered across a distance" from those that "look long but are answerable locally", and count only the former as long-range supervision.

## 7. Knowledge cut-offs and knowledge editing

Long context is a "can it be used" question; knowledge cut-off is a different one — how fresh is what the model knows.

**What a knowledge cut-off is:** the date up to which the training data was collected. Open any model card and you will see it, e.g. "training data up to 30 April 2026". It is a description, not a promise.

Why does this date exist? Because the model’s knowledge comes from the training data: the data stops at some date, so the knowledge stops there too. Once training is finished the weights are fixed — **knowledge is frozen in time**. Ask about something that happened after the cut-off and the model has never seen it; it can only guess.

The lecture gives four reasons why you cannot simply "update anytime": the cost of pretraining, the shelf life of knowledge (some facts change on their own), the difficulty of modifying a trained model, and the risk of reproducing text if you retrain.

### Three common misreadings

**It does not guarantee the model knows every earlier fact.** The cut-off says when the material was collected, not what is in it. What was never in the material is unknown, cut-off or not.

**It does not mean later information is unusable.** There are two ways around it: put it in the prompt ("here is today’s news…"), or attach a retrieval system (RAG) so the model can look it up. But both routes **put new material into the context**; the weights stay fixed.

**It is not the same as "the weights have been updated".**

| Approach | Weights changed? | Effect |
| --- | --- | --- |
| material in the prompt | no | usable for this conversation |
| RAG retrieval | no | usable whenever retrieval finds it; depends on retrieval quality |
| SFT / continued pretraining | yes | behaviour and knowledge-related performance change, but as a "broad tune", not a precise fix |
| knowledge editing (research topic) | yes | aims to edit a single fact precisely, but may disturb other knowledge; not yet reliable |

The last row is what "knowledge editing" research tries to do: change one record, like "the CEO of X is Y", the way you would edit a database, and leave everything else alone. Current methods either fail to change it cleanly or break something else in the process; it is not yet a dependable tool.

So in real systems, "making the model know something new" relies mainly on RAG, not on changing the weights.

## Check your understanding

<details><summary>Is raising max_context the same as long-context training?</summary><p>No. The position mechanism, genuine long dependencies in the data, compute and memory support, and task evaluation all matter too.</p></details>
<details><summary>Why can "all sources are high-quality sites" still be insufficient?</summary><p>Domain and language coverage may still be missing, duplicates and evaluation contamination may remain, and the mixture may not suit the target task. Source reputation does not replace checking the data itself.</p></details>
<details><summary>What is missing from the sentence "code is 30%"?</summary><p>The denominator. By file count, by byte or by token you get different datasets; when average document lengths differ, 30% of files can be 46% or even 63% of tokens.</p></details>
<details><summary>Is a very long article automatically a good long-context training sample?</summary><p>No. If the final answer does not depend on distant content, the sample only adds length without supplying any long-range dependency signal.</p></details>

