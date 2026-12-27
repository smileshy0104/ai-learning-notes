---
slug: l5-speculative
title: "Speculative decoding: draft first, then keep the target distribution"
collection: cme295
lecture: 5
lang: en
description: "Use an intern-and-editor analogy and a three-candidate bar diagram to show why rejection sampling plus positive-residual resampling recovers the exact target distribution."
order: 100
kind: lesson
status: published
tags: [Speculative decoding, Rejection sampling, Exact sampling]
---

## 1. Core intuition: an intern drafts, the editor verifies in parallel

PDF pages 138–147. Earlier we saw that **serial token-by-token decoding** is slow, whereas **parallel prefill over many tokens** is fast.

**Speculative decoding** puts those two facts together:

1. **A cheap Draft model (the intern) proposes `k` tokens in a row**: it is much smaller, so even running `k` autoregressive steps takes very little time.
2. **The expensive Target LLM (the editor) verifies all `k` draft tokens in one parallel forward pass**: just like prefill (with the causal mask intact, so each position sees only earlier drafts), one forward pass produces target conditional probabilities for all `k` positions at once!

Notice one common misconception: target verification is **not** judging whether the sentence is logically “true” — it accepts or corrects drafts strictly by probability rules.

## 2. The accept/reject rule at a single position

Given the same accepted prefix, draft distribution `D` and target distribution `T`, first sample a candidate `x ~ D`:

```text
acceptance probability a(x) = min(1, T(x) / D(x))
```

Three intuitive cases:

- **If `T(x) ≥ D(x)` (target likes `x` at least as much as draft)**: accept with **100%** probability!
- **If `T(x) < D(x)` (draft over-predicted `x`)**: accept with probability `T(x) / D(x)`, otherwise **reject**.
- **On rejection**: sample one replacement token from the **normalised positive residual `r(x) ∝ max(T(x) − D(x), 0)`**.

Edge cases: the ratio is only evaluated when `D(x) > 0`; a token with `D(x) = 0` is never proposed by the draft, yet still gets emitted via the residual branch whenever `T(x) > 0`. If `T = D`, the rejection rate is `0` and the residual branch is never entered.

## 3. Visual intuition: why not resample straight from T after rejection?

A natural first reaction is: “Once we reject a draft, why not just resample directly from the target `T`?”

Look at the three-candidate teaching chart (`D = [0.6, 0.3, 0.1]`, `T = [0.3, 0.4, 0.3]`) and the answer becomes obvious in seconds:

<div class="l5-figure-scroll"><svg viewBox="0 0 600 225" role="img" aria-label="Three-candidate probability decomposition for D=[0.6,0.3,0.1] and T=[0.3,0.4,0.3]: accepted mass min(D,T)=[0.3,0.3,0.1] totals 0.7; the 0.3 overshoot rejected on A must fill the uncovered gaps on B (+0.1) and C (+0.2) to restore T" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Why the positive residual works: D = [0.6, 0.3, 0.1] vs T = [0.3, 0.4, 0.3]</text><line x1="60" y1="168" x2="560" y2="168" stroke="var(--ink)" stroke-width="1.4"/><line x1="60" y1="42" x2="60" y2="168" stroke="var(--ink)" stroke-width="1.4"/><text x="52" y="172" fill="var(--muted)" font-size="10" text-anchor="end">0.0</text><text x="52" y="112" fill="var(--muted)" font-size="10" text-anchor="end">0.3</text><text x="52" y="52" fill="var(--muted)" font-size="10" text-anchor="end">0.6</text><rect x="96" y="108" width="52" height="60" rx="3" fill="var(--accent)"/><rect x="96" y="48" width="52" height="60" rx="3" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="122" y="82" fill="var(--muted)" font-size="9" text-anchor="middle">Excess 0.3</text><text x="122" y="94" fill="var(--muted)" font-size="9" text-anchor="middle">(rejected!)</text><text x="122" y="142" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">0.3</text><rect x="154" y="108" width="52" height="60" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="180" y="142" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">T=0.3</text><text x="151" y="185" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Token A (D=0.6, T=0.3)</text><rect x="266" y="108" width="52" height="60" rx="3" fill="var(--accent)"/><text x="292" y="142" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">0.3</text><rect x="324" y="108" width="52" height="60" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="324" y="88" width="52" height="20" rx="3" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="350" y="102" fill="var(--accent)" font-size="9" font-weight="700" text-anchor="middle">Gap +0.1</text><text x="350" y="142" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">0.3</text><text x="321" y="185" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Token B (D=0.3, T=0.4)</text><rect x="436" y="148" width="52" height="20" rx="3" fill="var(--accent)"/><text x="462" y="162" fill="var(--on-accent)" font-size="9" font-weight="600" text-anchor="middle">0.1</text><rect x="494" y="148" width="52" height="20" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="494" y="108" width="52" height="40" rx="3" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="520" y="132" fill="var(--accent)" font-size="9" font-weight="700" text-anchor="middle">Gap +0.2</text><text x="520" y="162" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">0.1</text><text x="491" y="185" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Token C (D=0.1, T=0.3)</text><text x="300" y="210" fill="var(--muted)" font-size="10" text-anchor="middle">Dark = accepted min(D, T) totalling 0.7 | Dashed = 0.3 rejected on A | Highlight = residual filling B (1/3) &amp; C (2/3)</text></svg></div>
<p class="l5-figure-caption">Figure 1 · Accepted mass and positive-residual gap filling: A is already full at 0.3, so the rejected 0.3 must go strictly to B (+0.1) and C (+0.2) (teaching schematic, PDF pages 141–144).</p>

Look at Token A: the target wants `0.3`, and the accepted branch has **already filled A to 0.3**! If the rejected `0.3` mass were resampled directly from `T`, A would collect an extra `0.3 × 0.3 = 0.09` (jumping to `0.39`), while B and C would remain short!

Normalising the positive residual `max(T − D, 0) = [0, 0.1, 0.2]` to `[0, 1/3, 2/3]` gives A zero share and pours the rejected `0.3` cleanly into the exact gaps on B (`+0.1`) and C (`+0.2`). Toggle between the right and wrong resampling rules below to compare the final column:

<!-- lab:l5-speculative -->

```text
acceptance rates: [0.5, 1, 1]
unconditional accepted mass = min(D, T) = [0.3, 0.3, 0.1]
total acceptance probability = 0.7,  rejection probability = 0.3
positive residual = [0, 0.1, 0.2],  normalised = [0, 1/3, 2/3]
final mass = [0.3, 0.3, 0.1] + 0.3 × [0, 1/3, 2/3] = [0.3, 0.4, 0.3] = T
```

Resampling wrongly from `T` distorts the final distribution to `[0.39, 0.42, 0.19]`.

## 4. Two-line proof by total probability

Following the lecture’s blackboard proof, first express the total rejection probability `Z`:

```text
Z = 1 − Σ_x min(D(x), T(x))
  = Σ_x T(x) − Σ_x min(D(x), T(x))
  = Σ_x max(T(x) − D(x), 0)
```

Notice that `Z` is **identical** to the normalising denominator of `r(x)`! Substituting into total probability for any token `x` cancels `Z` cleanly:

```text
P(output = x)
= D(x) × min(1, T(x) / D(x)) + Z × r(x)
= min(D(x), T(x)) + max(T(x) − D(x), 0)
= T(x)
```

Checking `T(x) ≥ D(x)` and `T(x) < D(x)` shows the identity holds for every `x`! This also shows total acceptance equals the overlapping mass of `D` and `T` (`1` minus total variation distance).

## 5. From one position to a `k`-token draft

Apply the rule sequentially across all `k` drafted tokens:

1. Check each draft in order and keep every accepted token.
2. At the **first rejection**, emit one token from the positive residual and **discard all subsequent drafts** (they conditioned on the rejected token, so their prefix is now invalid).
3. **If all `k` drafts are accepted**, the target’s verification pass has already computed the distribution at position `k + 1`, so you can sample one **bonus token** too (yielding up to `k + 1` tokens from one target pass!).

Engineering details: **roll back the KV cache** for discarded draft positions so future conditioning stays clean, and handle EOS, stop strings and length caps consistently. Also note that the bonus token still runs an output head, sampling and scheduling — it saves a full target forward pass, not zero cost.

## 6. When does “preserving the target distribution” actually hold?

- `D` and `T` must be the **actual normalised sampling distributions** over the same vocabulary and prefix after identical sampling transforms (temperature, top-p, etc.) — you cannot sample from a truncated distribution while computing acceptance with untruncated probabilities.
- Identical mathematical distributions do **not** mean identical token sequences under the same random seed; finite-precision and implementation details still need regression checks.
- Greedy decoding uses exact token-matching rules rather than this stochastic proof.

## 7. How much faster is it?

Real speed-up needs three things together: **a clearly cheaper draft, high enough overlap (acceptance rate) with the target, and a sensible draft length `k`** (early rejections waste later drafts; huge `k` bloats verification and KV cost).

Teaching approximation: assuming a constant independent acceptance probability `α` per position across `k` drafts, and counting either the post-rejection correction or the all-accepted bonus as 1 token, expected tokens per round follow a geometric sum:

```text
E[N] = 1 + α + α² + … + α^k
```

With `α = 0.8` and `k = 3`, `E[N] = 1 + 0.8 + 0.64 + 0.512 = 2.952`; at `α = 1` it reaches `4`. If each draft step takes `2 ms` (6 ms for 3 steps) and target verification takes `20 ms`, one round costs `26 ms`; compared against `20 ms` per single target token, the ideal speed-up is `(2.952 × 20) / 26 ≈ 2.27×`. Real acceptance rates vary and depend on context, and extra overhead applies, so treat this as intuition rather than a benchmark.

## Check your understanding

<details><summary>Why can a drafted token be accepted 100% of the time whenever T(x) ≥ D(x)?</summary><p>Because the draft proposes no more mass for that token than the target wants, accepting it outright never over-allocates; any remaining mass needed for that token is filled later by the positive residual when other tokens are rejected.</p></details>
<details><summary>After draft token 2 is rejected and replaced, why can we not keep draft token 3?</summary><p>Draft token 3 was generated conditioned on the rejected token 2. Once token 2 changes, draft 3 comes from the wrong prefix distribution and must be discarded (unless another proved scheme such as tree verification is used).</p></details>

Source: PDF pages 138–147 and the blackboard total-probability proof in the transcript; the bar chart, expected-token and timing numbers are teaching constructions.
