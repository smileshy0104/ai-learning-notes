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

PDF pages 23–40. The next-token loss only asks the model to match the training distribution. If the corpus itself contains duplicates, errors, or is missing a language or a kind of code, correct formulas will not fill those gaps.

The lecture lists web pages, knowledge text, code, maths and scientific data, and stresses that filtering and mixture ratios are real work in a training run.

<div class="l3-figure-scroll"><svg viewBox="0 0 520 160" role="img" aria-label="Data pipeline: raw sources, cleaning and filtering, mixing and tokenization, then training and evaluation, each with its own failure mode" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">The data pipeline: every stage changes the final distribution</text><rect x="20" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="75" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">raw sources</text><text x="75" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">web, code</text><text x="75" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">math, docs</text><rect x="148" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="203" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">clean & filter</text><text x="203" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">dedupe, quality</text><text x="203" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">rights, privacy</text><rect x="276" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="331" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">mix & tokenize</text><text x="331" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">ratio by token</text><text x="331" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">tokenize, pack</text><rect x="404" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="459" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">train & evaluate</text><text x="459" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">train</text><text x="459" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">held-out eval</text><path d="M130 73H144" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M140 69L148 73L140 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M258 73H272" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M268 69L276 73L268 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M386 73H400" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M396 69L404 73L396 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><text x="75" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">coverage bias</text><text x="203" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">dupes, contamination</text><text x="331" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">ratio & denominator</text><text x="459" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">eval leakage</text><text x="260" y="148" fill="var(--muted)" font-size="10.5" text-anchor="middle">The next-token loss faithfully reflects these choices; it will not flag them for you.</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): each of the four stages can quietly reshape the distribution</p>

Two kinds of work should be separated here. Both change the final model, but they fail in different places and need different skills:

| Kind | What it decides | Typical failure |
| --- | --- | --- |
| Data engineering | crawling, cleaning, dedupe, format unification, tokenization, packing | implementation bugs, edge cases |
| Data decisions | which sources, what share each, how many passes, which abilities to keep | distribution bias, coverage gaps |

The next-token loss faithfully reflects both, and reports neither. A falling loss only says the model is fitting the data you gave it.

Filtering, data rights, sensitive-information handling and contamination control are data-pipeline problems. Plenty of content on the internet is not a licence to collect or publish it.

## 2. How does the mixture ratio change training?

Suppose the total training budget is 1 million tokens and the teaching mixture is 50% web, 30% code, 20% maths: that is 0.5 million, 0.3 million and 0.2 million. These are tokens, not files.

If code documents are twice as long on average, "30% of files are code" is not the same as "30% of tokens are code".

<div class="l3-figure-scroll"><svg viewBox="0 0 520 166" role="img" aria-label="Mixture by file count is 70/30 web to code, but by token count it is 53.8/46.2" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">The same ratio, a different denominator</text><text x="112" y="63" fill="var(--muted)" font-size="11" text-anchor="end">by file count</text><rect x="120" y="44" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="44" width="252" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="372" y="44" width="108" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="246" y="64" fill="var(--ink)" font-size="10.5" text-anchor="middle">web 70%</text><text x="426" y="64" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">code 30%</text><text x="112" y="115" fill="var(--muted)" font-size="11" text-anchor="end">by token count</text><rect x="120" y="96" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="96" width="193.8461538461538" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="313.8461538461538" y="96" width="166.1538461538462" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="216.9230769230769" y="116" fill="var(--ink)" font-size="10.5" text-anchor="middle">web 53.8%</text><text x="396.9230769230769" y="116" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">code 46.2%</text><text x="260" y="152" fill="var(--muted)" font-size="10.5" text-anchor="middle">code documents are 2× longer on average: 30% of files become 46.2% of tokens</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): the same 70/30 by file count and by token count</p>

<!-- lab:l3-mix-ratio -->

**Four different denominators.** File count, byte count, token count and epoch count are four distinct quantities. Saying "30% code" without naming the denominator makes the dataset unreproducible; "30% of tokens are code" has a definite meaning.

The lecture mentions RegMix, which trains small models under different mixtures and uses the results to predict a better large-scale recipe, and DataComp-LM, which tries to hold architecture fixed while comparing training data. Both show that this needs experiments; neither hands you a fixed ratio that suits every model.

## 3. Is repeated data always useless?

The lecture cites data-constrained scaling work suggesting that limited repetition can still help. Read that as a result under a particular research setting, **not as "every corpus is best repeated four times"**.

- Repeating high-quality material a few times may keep providing training signal.
- Seeing the same data again is not the same as adding independent knowledge, and can overfit.
- The validation set must stay independent; you cannot prove generalisation with repeated training material.
- Total processed tokens, unique tokens and epoch count are different metrics.

A numerical feel: 1 billion tokens trained for 4 epochs means 4 billion tokens processed, but still only 1 billion unique tokens. Another recipe using 4 billion unique tokens processes the same amount while showing the model different information.

## 4. What is mid-training?

**Definition:** a stage division in which training continues after large-scale pretraining with data aimed at specific abilities. The lecture uses it to introduce stronger maths, code and long-context behaviour, usually still under the next-token objective.

It has no single industry-wide definition. Do not treat "mid-training data must contain no instructions" or "every model must have a separate mid-training phase" as requirements.

| Stage | Focus | Teaching example |
| --- | --- | --- |
| Pretraining | broad language and code patterns | text from many sources |
| Mid-training | strengthening an ability or a length | long code edits, maths material |
| SFT | imitating the expected input–output behaviour | a specified answer to a user question |

To classify a stage, look at what it changes — the data distribution, the objective, or where supervision lands — rather than at its name.

## 5. Why does long context need training too?

Lecture 2 explained that RoPE can compute angles for new positions, but a model trained on short sequences has never seen all the long-distance patterns. **Being computable is not the same as being usable.**

The lecture covers RoPE extension (YaRN, for example) and curriculum-style length training: 4K→32K→128K→1M. That is an illustration of the method and its scale, not a schedule every model follows.

Methods such as YaRN adjust position frequencies or scaling rules together with suitable training. They have concrete design details and cannot be reduced to "divide all the angles by some number and it is equivalent". Inference must use the position settings that match training or adaptation.

**Why a curriculum helps:** jumping from 4K to 1M in one step asks the model to learn a huge range of never-seen relative distances at once, which converges poorly; growing the window in stages gives every step enough sample coverage.

## 6. "Long" is not supervision by itself

A long file whose final sentence does not depend on the opening fact may not teach long-range retrieval at all.

<div class="l3-figure-scroll"><svg viewBox="0 0 520 196" role="img" aria-label="Long-range supervision: the upper question depends on the opening fact, the lower one does not, so length alone carries no signal" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">Length is not supervision: the final question must depend on the opening</text><text x="14" y="52" fill="var(--accent)" font-size="10.5" font-weight="600">useful</text><text x="14" y="66" fill="var(--muted)" font-size="9.5">start matters</text><rect x="110" y="40" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar: tumble dry OK</text><rect x="226" y="40" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="61" fill="var(--muted)" font-size="9.5" text-anchor="middle">…many unrelated paragraphs…</text><rect x="406" y="40" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">Which one dries?</text><path d="M168 72V84H453V78" fill="none" stroke="var(--accent)" stroke-width="1.6"/><path d="M449 86L453 76L457 86" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="305" y="102" fill="var(--muted)" font-size="10" text-anchor="middle">the answer must cite paragraph 1 — remove it and the question fails</text><text x="14" y="142" fill="var(--muted)" font-size="10.5" font-weight="600">useless</text><text x="14" y="156" fill="var(--muted)" font-size="9.5">just long</text><rect x="110" y="130" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar: tumble dry OK</text><rect x="226" y="130" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="151" fill="var(--muted)" font-size="9.5" text-anchor="middle">…many unrelated paragraphs…</text><rect x="406" y="130" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">Weather today?</text><text x="305" y="184" fill="var(--muted)" font-size="10" text-anchor="middle">remove paragraph 1 and the answer is unchanged → no long-range signal</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): length only supplies supervision when the final question depends on the opening</p>

**Teaching sample:** paragraph 1 states "Polar's care label allows tumble drying", and a question far later asks "which plush can be tumble dried?"; add other distinguishable labels and verify the answer must use the earlier fact.

Position, multi-hop relations, distractors and data truthfulness all need control, so the answer cannot be guessed from a repeated keyword. A common practice is to build samples that can only be answered across a distance, and to keep them separate from samples that merely look long while being answerable locally.

### Why is the computation more expensive?

The number of attention-score connections grows with the square of the length. Taking 4096 as the baseline:

| Context length | Relative to 4K | Attention-score connections (relative) |
| --- | --- | --- |
| 4,096 | 1× | 1× |
| 32,768 | 8× | 64× |
| 131,072 | 32× | 1,024× |
| 1,048,576 | 256× | 65,536× |

This compares attention connections only; end-to-end training cost does not necessarily grow by the same factor, because memory algorithms, sparsity patterns, parallelism and other operators all matter.

## 7. Knowledge cut-offs and knowledge editing

The lecture discusses cost, the shelf life of knowledge, the difficulty of modification and the risk of reproducing text. A knowledge cut-off usually describes the time range of the training material and the product documentation; it does not guarantee the model knows every earlier fact, and it does not mean later information can never be reached through prompting or retrieval.

Retrieval supplies current material; it does not update the weights. SFT or continued pretraining can change behaviour and knowledge-related performance, but that is still not the same as precisely editing one database record.

## Check your understanding

<details><summary>Is raising max_context the same as long-context training?</summary><p>No. The position mechanism, genuine long dependencies in the data, compute and memory support, and task evaluation all matter too.</p></details>
<details><summary>Why can "all sources are high-quality sites" still be insufficient?</summary><p>Domain and language coverage may still be missing, duplicates and evaluation contamination may remain, and the mixture may not suit the target task. Source reputation does not replace checking the data itself.</p></details>
<details><summary>What is missing from the sentence "code is 30%"?</summary><p>The denominator. By file count, by byte or by token you get different datasets; when average document lengths differ, 30% of files can be 46% or even 63% of tokens.</p></details>
<details><summary>Is a very long article automatically a good long-context training sample?</summary><p>No. If the final answer does not depend on distant content, the sample only adds length without supplying any long-range dependency signal.</p></details>

Source: PDF pages 23–40 and the transcript; the mixture, epoch and squared-length arithmetic are teaching additions. Product names and training scales in the slides should be read as a snapshot of the original material.
