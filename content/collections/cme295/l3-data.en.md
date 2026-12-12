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

Overall loss alone cannot tell you whether cleaning dropped Chinese text or collection missed it altogether. Count tokens by language before and after cleaning, then evaluate on independent Chinese samples.

### Why does a larger share matter?

Recall [cross-entropy](l3-pretraining.html). Suppose a fixed model averages 1 nat/token on web text and 3 on code. Change only the evaluation mixture, weighting each scored token equally.

| Teaching set | Web tokens | Code tokens | Mean loss |
| --- | ---: | ---: | --- |
| A | 70 | 30 | (70 × 1 + 30 × 3) ÷ 100 = 1.6 |
| B | 90 | 10 | (90 × 1 + 10 × 3) ÷ 100 = 1.2 |

Loss fell without a parameter update because B contains more of the easier web text. During training, weighting also affects each domain’s contribution to the mean gradient. Compare runs on the same held-out data and check each domain separately.

The "which sources" entry in the data-decisions row actually contains three concrete questions: **may it be used** (copyright and privacy), **should it be included** (sensitive information), and **will it contaminate evaluation** (test items leaking into the training set). None of these show up in the loss either; they can only be managed by the data pipeline itself.

## 2. How does the mixture ratio change training?

**The mixture allocates practice opportunities.** A 30% code token share means about 30 in every 100 tokens come from code on average. Different lengths can share a batch, so this tells us little about elapsed time. With a fixed budget, more code leaves less room for other text. Use unseen tasks to check whether coding improves.

Suppose the total training budget is 1 million tokens and the teaching mixture is 50% web, 30% code, 20% maths: that is 0.5 million, 0.3 million and 0.2 million. These are tokens, not files.

Stating the ratio is the first step; the second is stating **what it is measured over**. If code documents are twice as long on average, "30% of files are code" is not the same as "30% of tokens are code".

<div class="l3-figure-scroll"><svg viewBox="0 0 520 166" role="img" aria-label="Mixture by file count is 70/30 web to code, but by token count it is 53.8/46.2" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">The same ratio, a different denominator</text><text x="112" y="63" fill="var(--muted)" font-size="11" text-anchor="end">by file count</text><rect x="120" y="44" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="44" width="252" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="372" y="44" width="108" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="246" y="64" fill="var(--ink)" font-size="10.5" text-anchor="middle">web 70%</text><text x="426" y="64" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">code 30%</text><text x="112" y="115" fill="var(--muted)" font-size="11" text-anchor="end">by token count</text><rect x="120" y="96" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="96" width="193.8461538461538" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="313.8461538461538" y="96" width="166.1538461538462" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="216.9230769230769" y="116" fill="var(--ink)" font-size="10.5" text-anchor="middle">web 53.8%</text><text x="396.9230769230769" y="116" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">code 46.2%</text><text x="260" y="152" fill="var(--muted)" font-size="10.5" text-anchor="middle">code documents are 2× longer on average: 30% of files become 46.2% of tokens</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): the same 70/30 by file count and by token count</p>

The experiment keeps just web and code. Take 7 web files of 100 tokens each and 3 code files of 200 each. Code contributes `3/10` of files but `600 ÷ (700 + 600) ≈ 46.2%` of tokens. The lab sets mean web length to 1, so a code length of 2 means twice as long.

<!-- lab:l3-mix-ratio -->

**Four different denominators.** File count, byte count, token count and epoch count are four distinct quantities. Saying "30% code" without naming the denominator makes the dataset unreproducible; "30% of tokens are code" has a definite meaning.

With no universal best ratio, how do you find one? The lecture mentions two kinds of attempt. RegMix trains small models under different mixtures and uses the results to predict a better large-scale recipe; DataComp-LM tries to hold architecture fixed while comparing training data. Both show that the mixture needs experiments; neither hands you a fixed ratio that suits every model.

## 3. Is repeated data always useless?

The lecture cites data-constrained scaling work suggesting that limited repetition can still help. Read that as a result under a particular research setting, **not as "every corpus is best repeated four times"**.

- Repeating high-quality material a few times may keep providing training signal.
- Seeing the same data again is not the same as adding independent knowledge, and can overfit.
- The validation set must stay independent; you cannot prove generalisation with repeated training material.
- Total processed tokens, unique tokens and epoch count are different metrics.

**An epoch is one complete pass through a dataset.** Running 4 epochs over 1 billion tokens processes 4 billion tokens. The source corpus still contains 1 billion positions. A word can occur many times. Rereading an exercise book gives more practice without adding new questions.

Intentional repetition differs from accidental leakage. A training question copied into a test under another title may reward memorisation. Group originals with near-duplicates before splitting groups into training and test sets.

## 4. What is mid-training?

Suppose a model completes short code snippets but misuses parameters defined at the start of long files. How can we give it more practice? PDF page 30 starts from an existing model and changes the material it studies next.

**Definition:** a stage division in which training continues after large-scale pretraining with data aimed at specific abilities. The lecture uses it to introduce stronger maths, code and long-context behaviour, usually still under the next-token objective.

It has no single industry-wide definition, so do not treat "mid-training data must contain no instructions" or "every model must have a separate mid-training phase" as requirements.

| Stage | Focus | Teaching example |
| --- | --- | --- |
| Pretraining | broad language and code patterns | text from many sources |
| Mid-training | strengthening an ability or a length | long code edits, maths material |
| SFT | imitating the expected input–output behaviour | a specified answer to a user question |

To classify a stage, look at what it changes — the data distribution, the objective, or where supervision lands — rather than at its name.

### How could three stages use the same toy records?

<div class="training-stages"><div><strong>Pretraining · Read broadly</strong>Learn common language patterns from passages such as “The care label says…” and many other sources.</div><div><strong>Mid-training · Link distant sections</strong>Define codes early, report inspections by code later, then name the matching toy. Keep these links in one window.</div><div><strong>SFT · Follow instructions</strong>Supply records and a question in the prompt. Demonstrate returning only the name and score the answer tokens in this recipe.</div></div>

For a teaching budget of 1 million more tokens, allocate 0.6 million to long records and 0.4 million to general text. Test unseen code assignments and ordinary short questions before and after. The first checks improvement, the second checks forgetting. These shares illustrate an experiment.

## 5. Why does long context need training too?

Suppose training sequences stopped at 4K. Even if inference accepts 100K, positions 50,000 and 3 are 49,997 positions apart, beyond the distances directly practised. Test whether the model connects them reliably.

You might object: lecture 2 showed that RoPE can compute angles for any new position, so the formula is ready-made, isn't it? Yes, but **being computable is not the same as being usable**. The angles can be computed; the model just never learned, during short-sequence training, how to use information from that far away.

The lecture covers RoPE extension (YaRN, for example) and curriculum-style length training: 4K→32K→128K→1M. That is an illustration of the method and its scale, not a schedule every model follows.

What YaRN does is adjust position frequencies or scaling rules, together with training. Exactly what to adjust and by how much depends on how the base model was trained — which is why inference must use the same position settings as training.

**Why increase length in stages?** Start with shorter distances and gradually introduce longer links. At each stage, check how the model uses evidence near the start, middle and end. Length alone cannot supply missing examples.

### Why is the computation more expensive?

Fix one layer, one head and one sequence with dense causal attention. The first position sees itself, the next sees two positions, and so on. Filled circles below mark allowed query–key pairs.

```text
          Key 1  2  3  4
Query 1       ●  ·  ·  ·
Query 2       ●  ●  ·  ·
Query 3       ●  ●  ●  ·
Query 4       ●  ●  ●  ●
```

`Q` and `K` each have shape `n × d`, giving `QKᵀ` shape `n × n`. The lower triangle including the diagonal has `1 + 2 + … + n = n(n + 1)/2` valid scores. Four positions give 10 scores and 4,096 give 8,390,656. The table uses approximate `n²` scaling per sequence and binary multiples for K and M.

| Context length | Relative to 4K | Attention scores (relative) |
| --- | --- | --- |
| 4,096 | 1× | 1× (about 8.4 million scores) |
| 32,768 | 8× | 64× |
| 131,072 | 32× | 1,024× |
| 1,048,576 | 256× | 65,536× |

**What if we hold total tokens fixed?** Process 32,768 tokens as eight independent 4K sequences or one 32K sequence. The former gives `8 × 8,390,656 = 67,125,248` valid scores, the latter `536,887,296`, about 8 times as many. The 64× figure compares one sequence with one sequence. Independent chunks also lose direct attention across boundaries.

These counts describe allowed pairs. Runtime and memory depend on implementation, parallelism and other operations. The entire score matrix need not occupy memory at once.

## 6. "Long" is not supervision by itself

Two 100000-character documents, each ending with a question:

- Document A opens with "Polar's care label allows tumble drying" and ends with "which plush can be tumble dried?" — the answer has to come from the start.
- Document B opens with "Polar's care label allows tumble drying" and ends with "what is the weather today?" — the answer has nothing to do with the start.

Only the final question in A tests use of the opening evidence. Other parts of B could still contain useful long-range dependencies.

### What evidence is missing from the window?

This teaching record has nine sections. Section 2 assigns blue to Polar and green to Panda. Section 6 says only blue passed inspection. Section 9 asks which toy passed. The rest are unrelated notes.

Keep the last 3, 6 or 9 sections. Can you name the toy from the last six? Equal-sized sections simulate truncation. Real windows count tokens. The lab checks which evidence is available without running a model.

<!-- lab:l3-context-window -->

The last three contain only the question among the relevant items. The last six tell us blue passed but omit the mapping. With all nine, we can link `passed → blue → Polar`. This is a two-hop lookup.

**How can we check for guessing?** Keep the question and section 6 fixed but swap the names in section 2. The answer should change to Panda. Then move the evidence to the middle and compare accuracy. These checks separate evidence availability from the model’s ability to use it.

<div class="l3-figure-scroll"><svg viewBox="0 0 520 196" role="img" aria-label="Long-range supervision: the upper question depends on the opening fact, the lower one does not, so length alone carries no signal" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">Length is not supervision: the final question must depend on the opening</text><text x="14" y="52" fill="var(--accent)" font-size="10.5" font-weight="600">useful</text><text x="14" y="66" fill="var(--muted)" font-size="9.5">start matters</text><rect x="110" y="40" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar: tumble dry OK</text><rect x="226" y="40" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="61" fill="var(--muted)" font-size="9.5" text-anchor="middle">…many unrelated paragraphs…</text><rect x="406" y="40" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">Which one dries?</text><path d="M168 72V84H453V78" fill="none" stroke="var(--accent)" stroke-width="1.6"/><path d="M449 86L453 76L457 86" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="305" y="102" fill="var(--muted)" font-size="10" text-anchor="middle">the answer must cite paragraph 1 — remove it and the question fails</text><text x="14" y="142" fill="var(--muted)" font-size="10.5" font-weight="600">useless</text><text x="14" y="156" fill="var(--muted)" font-size="9.5">just long</text><rect x="110" y="130" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar: tumble dry OK</text><rect x="226" y="130" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="151" fill="var(--muted)" font-size="9.5" text-anchor="middle">…many unrelated paragraphs…</text><rect x="406" y="130" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">Weather today?</text><text x="305" y="184" fill="var(--muted)" font-size="10" text-anchor="middle">remove paragraph 1 and the answer is unchanged → no long-range signal</text></svg></div>
<p class="l3-figure-caption">Figure (teaching redraw): length only supplies supervision when the final question depends on the opening</p>

So when building long-context training data, concatenating files until they are long is not enough. You have to guarantee that the final question **must** rely on a distant fact, while controlling position, multi-hop relations, distractors and data truthfulness so the answer cannot be guessed from a repeated keyword. A common practice is to separate samples that "can only be answered across a distance" from those that "look long but are answerable locally", and count only the former as long-range supervision.

## 7. Knowledge cut-offs and knowledge editing

Long context is a "can it be used" question; knowledge cut-off is a different one — how fresh is what the model knows.

A **knowledge cut-off** summarises the time coverage of training material. Different sources may have different update schedules. Fixed weights do not automatically incorporate later events. Supply verifiable material when asking about a new fact.

The lecture gives four reasons why you cannot simply "update anytime": the cost of pretraining, the shelf life of knowledge (some facts change on their own), the difficulty of modifying a trained model, and the risk of reproducing text if you retrain.

### Three common misreadings

**Earlier facts may be missing.** A record could be absent from collection, removed during cleaning or difficult for the model to recall reliably.

**It does not mean later information is unusable.** There are two ways around it: put it in the prompt ("here is today’s news…"), or attach a retrieval system (RAG) so the model can look it up. But both routes **put new material into the context**; the weights stay fixed.

**It is not the same as "the weights have been updated".**

| Approach | Weights changed? | Effect |
| --- | --- | --- |
| material in the prompt | no | usable for this conversation |
| RAG retrieval | no | usable whenever retrieval finds it; depends on retrieval quality |
| SFT / continued pretraining | yes | behaviour and knowledge-related performance change, but as a "broad tune", not a precise fix |
| knowledge editing (research topic) | yes | aims to edit a single fact precisely, but may disturb other knowledge; not yet reliable |

The last row is what "knowledge editing" research tries to do: change one record, like "the CEO of X is Y", the way you would edit a database, and leave everything else alone. Current methods either fail to change it cleanly or break something else in the process; it is not yet a dependable tool.

PDF pages 39–40 return to the question of machine washing a teddy bear. A base model may continue with a description of bears. Knowing about care labels and responding to a user’s constraints are different skills. The [next chapter on SFT](l3-sft.html) covers the latter.

## Check your understanding

<details><summary>When length grows eightfold, why do we sometimes count 64 times the scores and sometimes eight?</summary><p>At fixed sequence count, scores grow roughly quadratically. At fixed total tokens, the sequence count also falls by a factor of eight.</p></details>
<details><summary>Does guessing Polar from “blue passed” demonstrate use of distant evidence?</summary><p>Swap the names on the tags and check whether the answer changes accordingly. Compare this with runs where the mapping is unavailable.</p></details>

<details><summary>Is raising max_context the same as long-context training?</summary><p>No. The position mechanism, genuine long dependencies in the data, compute and memory support, and task evaluation all matter too.</p></details>
<details><summary>Why can "all sources are high-quality sites" still be insufficient?</summary><p>Domain and language coverage may still be missing, duplicates and evaluation contamination may remain, and the mixture may not suit the target task. Source reputation does not replace checking the data itself.</p></details>
<details><summary>What is missing from the sentence "code is 30%"?</summary><p>The denominator. By file count, by byte or by token you get different datasets; when average document lengths differ, 30% of files can be 46% or even 63% of tokens.</p></details>
<details><summary>Is a very long article automatically a good long-context training sample?</summary><p>No. If the final answer does not depend on distant content, the sample only adds length without supplying any long-range dependency signal.</p></details>

