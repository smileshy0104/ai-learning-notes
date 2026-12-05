---
slug: l2-decoding
title: "Decoding: greedy, beam, temperature and constrained generation"
collection: cme295
lecture: 2
lang: en
description: "Use one line segment and two draws to pin down greedy, beam, Top-k, Top-p, temperature, and why requiring JSON is not the same as being correct."
order: 80
kind: lesson
status: published
tags: [Decoding, Temperature, Top-p, Beam search, JSON, Beginner]
---

## 1. The model gives probabilities; text is chosen

Pages 89–123 of the PDF.

Pick up where the last section left off: the model emits a score (logit) for each vocabulary entry, and softmax turns scores into probabilities. With just two candidates:

```text
reading  : 0.6
sleeping : 0.4
```

This whole section answers one question: <strong>given those probabilities, how does one token actually get produced?</strong>

```text
context → network → logits → probabilities → 【selection】→ token → append → repeat
```

Change what is inside the brackets and the model itself is untouched. That is the most important sentence here, and it explains a common confusion: two different answers to one question often mean a randomised selection strategy, not a changed model.

## 2. Greedy: take the current maximum every step

<div class="l2-figure-scroll"><svg viewBox="0 0 680 125" role="img" aria-label="Decoding pipeline: logits become probabilities, a strategy chooses a token, and the token returns to the context" style="width:100%;max-width:680px"><rect x="15" y="35" width="104" height="42" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="67" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">model</text><text x="67" y="68" fill="var(--ink)" font-size="11" text-anchor="middle">logits</text><path d="M121 56H139" stroke="var(--diagram-arrow)" stroke-width="1.5" marker-end="url(#dec-arrow)"/><rect x="147" y="35" width="104" height="42" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="199" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">softmax</text><text x="199" y="68" fill="var(--ink)" font-size="11" text-anchor="middle">probabilities</text><path d="M253 56H271" stroke="var(--diagram-arrow)" stroke-width="1.5" marker-end="url(#dec-arrow)"/><rect x="279" y="35" width="104" height="42" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="331" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">decoding</text><text x="331" y="68" fill="var(--ink)" font-size="11" text-anchor="middle">strategy</text><path d="M385 56H403" stroke="var(--diagram-arrow)" stroke-width="1.5" marker-end="url(#dec-arrow)"/><rect x="411" y="35" width="104" height="42" rx="7" fill="var(--accent)" stroke="var(--accent)"/><text x="463" y="53" fill="var(--on-accent)" font-size="11" text-anchor="middle">chosen</text><text x="463" y="68" fill="var(--on-accent)" font-size="11" text-anchor="middle">token</text><path d="M517 56H535" stroke="var(--diagram-arrow)" stroke-width="1.5" marker-end="url(#dec-arrow)"/><rect x="543" y="35" width="104" height="42" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="595" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">append to</text><text x="595" y="68" fill="var(--ink)" font-size="11" text-anchor="middle">context</text><path d="M610 83V108H67V79" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="4 4" marker-end="url(#dec-arrow)"/><text x="340" y="121" fill="var(--muted)" font-size="10.5" text-anchor="middle">generate one token, then repeat</text><defs><marker id="dec-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs></svg></div><p class="l2-figure-caption">schematic, redrawn for teaching</p>



<strong>Greedy decoding</strong> is minimal: `argmax`, the highest probability.

For the distribution above, it always takes `reading`.

<strong>Benefits</strong>: simple, deterministic, fast.

<strong>Cost</strong>: a locally best step is not a globally best sequence. Here is a complete two-step counterexample. Step one gives A with 0.6 and B with 0.4; the conditional step two is:

| Chosen prefix | Next is X | Next is Y | Joint probability of two steps |
| --- | --- | --- | --- |
| A | 0.51 | 0.49 | P(AX)=0.6×0.51=0.306 |
| B | 0.99 | 0.01 | P(BX)=0.4×0.99=0.396 |

Greedy takes A first, then X after it, producing AX at 0.306. But BX has 0.396, higher.

The reason is clear: greedy discarded the whole B path at step one, even though B is nearly certain to be followed by X. <strong>Keeping several prefixes avoids this loss</strong> — exactly the idea of beam search.

## 3. Beam search: hold k paths at once

<div class="l2-figure-scroll"><svg viewBox="0 0 680 190" role="img" aria-label="Greedy and Beam Search trees: greedy drops B while Beam keeps two paths" style="width:100%;max-width:680px"><text x="160" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">Greedy: keep one path</text><text x="510" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">Beam width=2: keep two</text><rect x="60" y="70" width="82" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="101" y="88" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">start</text><rect x="150" y="45" width="82" height="28" rx="5" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="191" y="63" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">A (0.6)</text><rect x="150" y="105" width="82" height="28" rx="5" fill="var(--muted)" stroke="var(--diagram-line)"/><text x="191" y="123" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">B (0.4)</text><rect x="245" y="45" width="82" height="28" rx="5" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="286" y="63" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">AX 0.306</text><path d="M142 84L150 59M142 84L150 119M232 59H245" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><text x="155" y="158" fill="var(--muted)" font-size="10.5">B is discarded at step 1</text><rect x="390" y="70" width="82" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="431" y="88" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">start</text><rect x="480" y="40" width="82" height="28" rx="5" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="521" y="58" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">A (0.6)</text><rect x="480" y="100" width="82" height="28" rx="5" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="521" y="118" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">B (0.4)</text><rect x="575" y="25" width="82" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="616" y="43" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">AX 0.306</text><rect x="575" y="75" width="82" height="28" rx="5" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="616" y="93" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">BX 0.396</text><rect x="575" y="125" width="82" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="616" y="143" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">AY 0.294</text><rect x="575" y="160" width="82" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="616" y="178" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">BY 0.004</text><path d="M472 84L480 53M472 84L480 113M562 53L575 38M562 53L575 88M562 113L575 138M562 113L575 173" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.2"/><text x="510" y="188" fill="var(--muted)" font-size="10.5" text-anchor="middle">keep BX and AX</text></svg></div><p class="l2-figure-caption">schematic, redrawn for teaching</p>



<strong>Beam search</strong> does not throw away second-best options; it keeps the k best prefixes at each step (k is the beam width).

With k=2 and the probabilities above:

```text
step one keeps: A(0.6), B(0.4)
step two expands:
  AX = 0.6 × 0.51 = 0.306
  AY = 0.6 × 0.49 = 0.294
  BX = 0.4 × 0.99 = 0.396
  BY = 0.4 × 0.01 = 0.004
keep the top two: BX(0.396), AX(0.306)
```

It recovers the BX that greedy missed.

In practice log-probabilities are summed instead of multiplying probabilities, because long products underflow to zero:

```text
log P = Σ log pᵢ
```

<strong>Boundaries</strong>: beam search is a restricted search, not a global optimum; sequences of different lengths are not directly comparable without length normalisation; a wider beam is slower; and "highest probability" is not "most useful, most truthful or most creative".

## 4. Sampling: draw from the distribution

Back to `[0.6, 0.4]`. <strong>Sampling</strong> draws once according to probability.

Simulate it on paper: draw a unit segment, `reading` occupying the left 0.6 and `sleeping` the right 0.4. A uniform random number decides:

- 0.3 → left segment → `reading`
- 0.7 → right segment → `sleeping`

Averaged over many draws, `reading` appears about 60% of the time, but any single draw may pick any non-zero candidate.

<strong>Why does this matter?</strong> Greedy is deterministic: the same prompt always gives the same answer. The slides note that if you and a friend both type "hello" and receive identical replies, the bot feels mechanical. Humans vary their wording for similar questions.

<strong>Randomness is not always good.</strong> The slides also note when determinism is wanted:

- reproducible experiments and evaluations;
- tasks such as summarisation where stable output is desirable;
- using a model as a judge, where scores should be consistent.

So this is a tunable parameter, not a binary choice.

## 5. Top-k and Top-p: prune, then sample

Sampling from the full vocabulary is risky: with tens or hundreds of thousands of entries, absurd long-tail tokens can be drawn. Two pruning methods:

### Top-k: keep the first k

With k=2, keep the top two, whose mass is 0.65, and renormalise:

```text
[0.40, 0.25] / 0.65 ≈ [0.6154, 0.3846]
```

Then draw from those two.

Note: Top-k is not "force a different word every k steps", nor "join the top k words into a sentence"; it only restricts the candidate set.

### Top-p (nucleus sampling): keep a probability mass

Sort by probability, accumulate, and take the smallest prefix whose cumulative mass <strong>first reaches or exceeds p</strong>.

For `[0.40, 0.25, 0.20, 0.10, 0.05]`:

| p threshold | Kept | Original mass | After renormalisation |
| --- | --- | --- | --- |
| 0.60 | [0.40, 0.25] | 0.65 | [0.6154, 0.3846] |
| 0.80 | [0.40, 0.25, 0.20] | 0.85 | [0.4706, 0.2941, 0.2353] |
| 0.90 | [0.40, 0.25, 0.20, 0.10] | 0.95 | [0.4211, 0.2632, 0.2105, 0.1053] |

The key point: <strong>p=0.8 does not mean "keep words with probability below 0.8"</strong>, and it does not fix the number of words. Adding the third item jumps the total from 0.65 to 0.85, already past 0.8, so it stops there.

When Top-k and Top-p are used together, the order and conventions depend on the serving stack.

## 6. Temperature: controlling the steepness

<div class="l2-figure-scroll"><svg viewBox="0 0 650 190" role="img" aria-label="Temperature: low temperature sharpens the distribution, high temperature flattens it" style="width:100%;max-width:650px"><text x="140" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">T<1: sharper</text><text x="85" y="50" fill="var(--muted)" font-size="10">A</text><text x="225" y="50" fill="var(--muted)" font-size="10">B</text><rect x="85" y="64" width="140" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="85" y="64" width="114.8" height="24" rx="4" fill="var(--accent)"/><text x="142.4" y="80" fill="var(--on-accent)" font-size="10" text-anchor="middle">0.82</text><text x="212.4" y="80" fill="var(--muted)" font-size="10" text-anchor="middle">0.18</text><text x="140" y="125" fill="var(--muted)" font-size="10.5" text-anchor="middle">high score dominates</text><text x="345" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">T=1: original</text><text x="290" y="50" fill="var(--muted)" font-size="10">A</text><text x="430" y="50" fill="var(--muted)" font-size="10">B</text><rect x="290" y="64" width="140" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="290" y="64" width="84.0" height="24" rx="4" fill="var(--accent)"/><text x="332.0" y="80" fill="var(--on-accent)" font-size="10" text-anchor="middle">0.60</text><text x="402.0" y="80" fill="var(--muted)" font-size="10" text-anchor="middle">0.40</text><text x="345" y="125" fill="var(--muted)" font-size="10.5" text-anchor="middle">sampling unchanged</text><text x="550" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">T>1: flatter</text><text x="495" y="50" fill="var(--muted)" font-size="10">A</text><text x="635" y="50" fill="var(--muted)" font-size="10">B</text><rect x="495" y="64" width="140" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="495" y="64" width="70.0" height="24" rx="4" fill="var(--accent)"/><text x="530.0" y="80" fill="var(--on-accent)" font-size="10" text-anchor="middle">0.50</text><text x="600.0" y="80" fill="var(--muted)" font-size="10" text-anchor="middle">0.50</text><text x="550" y="125" fill="var(--muted)" font-size="10.5" text-anchor="middle">lower scores gain chance</text></svg></div><p class="l2-figure-caption">schematic, redrawn for teaching</p>



Temperature T acts inside softmax:

```text
pᵢ(T) = exp(zᵢ / T) / Σⱼ exp(zⱼ / T)
```

- T < 1: a <strong>sharper</strong> distribution, favouring high scores.
- T = 1: unchanged.
- T > 1: a <strong>flatter</strong> distribution, giving low scores more chance.

### Simulate again on the unit segment

Original `[0.6, 0.4]`, now move T from 1 to 0.5. Dividing scores by 0.5 multiplies them by 2, which after exponentiation squares the original probabilities before renormalising:

```text
0.6² = 0.36, 0.4² = 0.16
renormalise: 0.36/(0.36+0.16) = 0.36/0.52 ≈ 0.6923
new distribution ≈ [0.6923, 0.3077]
```

The left segment stretches from 0.6 to 0.6923. A draw of 0.7 <strong>lands right of the boundary before and after</strong>, still `sleeping`. But a draw of 0.65:

- original: 0.65 > 0.6 → `sleeping`
- new: 0.65 < 0.6923 → `reading`

Same random number, different temperature, different result.

<strong>Two frequent misreadings:</strong>

1. Temperature does not reorder candidates. Dividing by a positive number preserves order; it changes probability gaps.
2. Temperature is a continuous dial, not an on/off switch.

<!-- lab:l2-temperature -->

### What T=0 means

Mathematically T=0 divides by zero and is undefined. An API's `temperature=0` is a convention meaning greedy or near-deterministic mode.

"T→0⁺ concentrates on the top item" also assumes the maximum is unique. With ties, tie-breaking rules decide.

## 7. Why T=0 still does not guarantee reproduction

Pages 115–116 address this. Intuitively, fixed weights, fixed input and fixed arithmetic should give a fixed result. One factor is easily overlooked: <strong>batching</strong>.

The inference engine packs your request with others into one batch. Floating-point addition is not associative:

```text
(10¹⁶ + (−10¹⁶)) + 1 = 1
10¹⁶ + ((−10¹⁶) + 1) = 0
```

(under IEEE 754 double precision)

A different summation order changes the result slightly. When two candidates are nearly tied, that tiny difference flips the argmax.

The phenomenon is called the absence of batch invariance. The slides recommend Horace He's post on the topic.

<strong>True reproduction needs more than temperature</strong>: model version, prompt template, tool outputs, random seed, runtime and batching configuration must all be controlled.

## 8. Constrained decoding: only legal continuations

<div class="l2-figure-scroll"><svg viewBox="0 0 650 145" role="img" aria-label="Constrained decoding: the grammar state masks illegal tokens and keeps legal candidates" style="width:100%;max-width:650px"><rect x="20" y="42" width="116" height="38" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="78" y="65" fill="var(--ink)" font-size="11" text-anchor="middle">model logits</text><path d="M138 61H170" stroke="var(--diagram-arrow)" stroke-width="1.4" marker-end="url(#con-arrow)"/><rect x="180" y="42" width="116" height="38" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="238" y="65" fill="var(--ink)" font-size="11" text-anchor="middle">grammar state</text><path d="M298 61H330" stroke="var(--diagram-arrow)" stroke-width="1.4" marker-end="url(#con-arrow)"/><rect x="340" y="42" width="116" height="38" rx="6" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="398" y="65" fill="var(--on-accent)" font-size="11" text-anchor="middle">legal candidates</text><path d="M458 61H490" stroke="var(--diagram-arrow)" stroke-width="1.4" marker-end="url(#con-arrow)"/><rect x="500" y="42" width="116" height="38" rx="6" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="558" y="65" fill="var(--on-accent)" font-size="11" text-anchor="middle">output</text><text x="178" y="112" fill="var(--muted)" font-size="10.5" text-anchor="middle">{"age":</text><text x="338" y="112" fill="var(--muted)" font-size="10.5" text-anchor="middle">mask illegal continuations</text><text x="498" y="112" fill="var(--muted)" font-size="10.5" text-anchor="middle">valid JSON</text><defs><marker id="con-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs></svg></div><p class="l2-figure-caption">schematic, redrawn for teaching</p>



Industrial use often needs structured output such as JSON. Malformed output breaks downstream parsing.

<strong>Approach one</strong>: just ask. "Return JSON." Most current models comply, but not 100%.

<strong>Approach two</strong>: <strong>guided (constrained) decoding</strong>, which restricts legal next tokens by grammar:

```text
model logits → grammar state check → set illegal candidates to −∞
→ renormalise over the legal set → choose
```

For a target `{"age": 33}`, once the prefix is `{"age":`, the grammar state knows an integer must begin, so tokens that cannot start a number are masked.

<div class="flow"><span class="chip">model logits</span><span class="arrow">+ grammar state →</span><span class="chip">mask illegal candidates</span><span class="arrow">→ choose →</span><span class="chip">update state</span></div>

<strong>A boundary worth stating clearly</strong>: characters and tokens are not one-to-one. A token may contain several characters, so an implementation must map tokens to grammar states rather than treat each token as one character.

<strong>The more important boundary</strong>: <strong>syntactically valid is not factually correct.</strong> A schema-conforming `age: 33` may be invented. Correctness requires field validation, source checks and business verification.

## 9. One table to remember the strategies

| Strategy | Random? | Main benefit | Main risk |
| --- | --- | --- | --- |
| Greedy | no | simple, reproducible | local-optimum traps |
| Beam search | no | several prefixes considered | slow; top probability ≠ best output |
| Pure sampling | yes | diverse, natural | absurd tokens possible |
| Top-k | yes | trims the tail | fixed k ignores distribution shape |
| Top-p | yes | adapts to the distribution | threshold needs tuning |
| Temperature | yes (with sampling) | continuous control of diversity | high T drifts off topic |
| Constrained decoding | depends | format guarantees | does not guarantee content |

## 10. Check your understanding

<details><summary>Why can Top-p=0.8 keep a cumulative mass of 0.85?</summary><p>Because candidates cannot be split in half. Adding the third item jumps the total from 0.65 to 0.85, first crossing the threshold, and the kept set is renormalised.</p></details>
<details><summary>Does lowering temperature change the ranking of the most likely token?</summary><p>No. Dividing by a positive temperature preserves logit order and only changes probability gaps. Actual output may still differ through sampling, rounding and tie-breaking.</p></details>
<details><summary>Does constrained decoding guarantee a correct answer?</summary><p>No. It guarantees syntactic or structural validity only; truth still depends on data validation and factual checks.</p></details>

Source: PDF pages 89–123 and the transcript; pages 108 and 112 were visually checked. The beam counterexample, segment sampling simulation, temperature calculation and floating-point example are teaching additions.
