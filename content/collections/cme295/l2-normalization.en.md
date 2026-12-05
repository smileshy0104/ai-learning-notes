---
slug: l2-normalization
title: "Normalisation: Pre-Norm and RMSNorm"
collection: cme295
lecture: 2
lang: en
description: "Start from what normalisation is for, then separate 'where it sits' from 'which formula it uses', and hand-calculate LayerNorm and RMSNorm on [1,3]."
order: 70
kind: lesson
status: published
tags: [Pre-Norm, Post-Norm, LayerNorm, RMSNorm, Beginner]
---

## 1. Two independent questions

Pages 84–88 of the PDF. Beginners read "Pre-Norm" and "RMSNorm" as two names for one thing, but they answer completely different questions:

| Question | Options | Concern |
| --- | --- | --- |
| Where does it sit? | Post-Norm / Pre-Norm | gradient flow |
| Which formula? | LayerNorm / RMSNorm | centering, parameters |

The two combine freely. Today's models commonly use Pre-Norm with RMSNorm, but that is a convention, not the claim that "Pre-Norm is RMSNorm".

But before "where" and "which formula", there is a more basic question: <strong>why normalise at all</strong>?

## 2. What normalisation is actually for

Every layer does "weighted sum plus activation", and the scale of its output drifts with depth. Suppose one layer's output is uniformly magnified by 1.5. By layer 20:

```text
1.5²⁰ ≈ 3325
```

Shrink by 0.5 instead and layer 20 is left with:

```text
0.5²⁰ ≈ 0.00000095
```

The first case blows activations up and gradients lose control; the second decays the signal towards zero, so later layers learn nothing. Normalisation <strong>pulls the numbers back into a workable range</strong> (near mean 0, variance 1) at every position, which keeps a deep stack trainable and allows larger learning rates.

Keep it apart from batch normalisation, which beginners often confuse:

| Method | Statistics over | Batch-dependent |
| --- | --- | --- |
| BatchNorm | one channel across samples | yes, results change with batch composition |
| LayerNorm | one sample's own features | no, each token is independent |

Transformers handle variable-length sequences with padding, so they prefer the batch-independent LayerNorm.


## 3. Residual connections first

To understand "which side", you need the shape of a sublayer.

A Transformer sublayer (attention or FFN) takes x and produces f(x). A residual connection does:

```text
output = x + f(x)
```

Why add plainly? Because x is a direct path: gradients travel back along it without passing through all of f. That matters enormously for tens or hundreds of layers.

The placement question then asks: does the Norm wrap the sum, or sit inside the branch?

## 4. Post-Norm and Pre-Norm

```text
Post-Norm: y = Norm(x + f(x))      ← add first, then normalise
Pre-Norm:  y = x + f(Norm(x))      ← normalise first, then enter the sublayer
```

(Dropout is omitted; it does not change the argument.)

<div class="l2-figure-scroll"><svg viewBox="0 0 700 145" role="img" aria-label="Post-Norm and Pre-Norm residual paths: normalisation after addition or before the sublayer" style="width:100%;max-width:700px"><defs><marker id="norm-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs><text x="113" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">Post-Norm: add, then normalise</text><rect x="18" y="55" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="44" y="73" fill="var(--ink)" font-size="11" text-anchor="middle">input x</text><rect x="90" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="116" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">sublayer f</text><path d="M70 69H88V49H90" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><circle cx="168" cy="49" r="14" fill="var(--accent)"/><text x="168" y="54" fill="var(--on-accent)" font-size="16" text-anchor="middle">＋</text><path d="M142 49H152" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><path d="M44 83V104H168V65" fill="none" stroke="var(--muted)" stroke-width="1.3" stroke-dasharray="4 3" marker-end="url(#norm-arrow)"/><rect x="190" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="216" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">Norm</text><path d="M182 49H188" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><rect x="262" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="288" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">output y</text><path d="M242 49H260" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><text x="460" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">Pre-Norm: normalise, then add</text><rect x="365" y="55" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="391" y="73" fill="var(--ink)" font-size="11" text-anchor="middle">input x</text><rect x="437" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="463" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">Norm</text><path d="M417 69H435V49H437" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><rect x="509" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="535" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">sublayer f</text><path d="M489 49H507" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><circle cx="587" cy="49" r="14" fill="var(--accent)"/><text x="587" y="54" fill="var(--on-accent)" font-size="16" text-anchor="middle">＋</text><path d="M561 49H571" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><rect x="609" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="635" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">output y</text><path d="M601 49H607" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><path d="M391 83V104H587V65" fill="none" stroke="var(--muted)" stroke-width="1.3" stroke-dasharray="4 3" marker-end="url(#norm-arrow)"/><text x="350" y="137" fill="var(--muted)" font-size="10.5" text-anchor="middle">residual highway</text></svg></div><p class="l2-figure-caption">schematic, redrawn for teaching</p>

The difference in one line each:

- <strong>Post-Norm</strong>: the residual highway is rewritten by Norm after every sublayer.
- <strong>Pre-Norm</strong>: the highway stays exactly `x`; Norm acts only inside the branch.

The original paper used Post-Norm. Later models moved to Pre-Norm because deep Post-Norm stacks are harder to train: the highway is repeatedly normalised, gradients passing back are constrained, and training often needs carefully tuned learning-rate warmup.

Pre-Norm keeps the highway clean, so gradients reach shallow layers more easily and training is more stable.

<strong>Without overpromising</strong>: Pre-Norm does not guarantee that any depth trains. It improves conditioning; initialisation, optimiser, numeric precision and depth still matter. Also, Pre-Norm leaves the output unnormalised, so magnitudes can grow with depth — some implementations append a final Norm for that reason.

## 5. LayerNorm: subtract the mean, then scale by standard deviation

Now the formula. For a d-dimensional token representation x:

```text
μ = mean(x)
σ² = mean((x − μ)²)
LN(x) = γ ⊙ (x − μ) / √(σ² + ε) + β
```

Term by term:

- `μ`: the average of this list of numbers.
- `x − μ`: subtract the mean, called <strong>centering</strong>, so the result has mean zero.
- `σ²`: variance, how spread out the numbers are.
- `(x − μ)/√(σ² + ε)`: divide by the standard deviation so the result has variance near one, called <strong>scaling</strong>.
- `ε`: a tiny constant preventing division by zero.
- `γ`, `β`: learnable scale and shift; initialised at γ=1, β=0, so training starts from the normalised result and learns whether to restore magnitude or offset.
- `⊙`: element-wise multiplication.

Direction matters: statistics are computed <strong>along the feature dimension</strong>, over one token's own numbers, not across tokens.

<strong>If we normalise, why keep γ and β?</strong> Because normalisation throws away scale information, and some layers may genuinely need larger magnitudes to express something. γ and β hand that decision to the model: learn 1 and 0 to stay standardised, or learn other values to rescale. That is also why RMSNorm keeps γ but often drops β — the offset matters less than the scale.


### Calculate [1, 3]

Take γ=[1,1], β=[0,0] and ignore ε for readability:

```text
μ = (1 + 3) / 2 = 2
x − μ = [1−2, 3−2] = [−1, 1]
σ² = ((−1)² + 1²) / 2 = 1
σ = 1
LN([1,3]) = [−1, 1]
```

Mean zero, variance one — LayerNorm's target.

<div class="l2-figure-scroll"><svg viewBox="0 0 650 210" role="img" aria-label="LayerNorm and RMSNorm applied to vector [1,3]" style="width:100%;max-width:650px"><text x="325" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">LayerNorm: subtract mean / RMSNorm: scale only</text><text x="125" y="43" fill="var(--muted)" font-size="11" text-anchor="middle">输入 [1, 3] →</text><rect x="45" y="55" width="30" height="20" rx="3" fill="var(--diagram-arrow)"/><text x="60" y="50" fill="var(--muted)" font-size="10" text-anchor="middle">1</text><rect x="93" y="15" width="30" height="60" rx="3" fill="var(--diagram-arrow)"/><text x="108" y="10" fill="var(--muted)" font-size="10" text-anchor="middle">3</text><path d="M120 78V128" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm2-arrow)"/><text x="60" y="155" fill="var(--muted)" font-size="10" text-anchor="middle">−1</text><text x="108" y="155" fill="var(--muted)" font-size="10" text-anchor="middle">1</text><rect x="45" y="115" width="30" height="30" rx="3" fill="var(--diagram-arrow)"/><rect x="93" y="115" width="30" height="30" rx="3" fill="var(--accent)"/><text x="125" y="190" fill="var(--muted)" font-size="10.5" text-anchor="middle">均值 0，方差 1</text><text x="435" y="43" fill="var(--muted)" font-size="11" text-anchor="middle">输入 [1, 3] →</text><rect x="355" y="55" width="30" height="20" rx="3" fill="var(--diagram-arrow)"/><text x="370" y="50" fill="var(--muted)" font-size="10" text-anchor="middle">1</text><rect x="403" y="15" width="30" height="60" rx="3" fill="var(--diagram-arrow)"/><text x="418" y="10" fill="var(--muted)" font-size="10" text-anchor="middle">3</text><path d="M430 78V128" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm2-arrow)"/><text x="370" y="155" fill="var(--muted)" font-size="10" text-anchor="middle">0.447</text><text x="418" y="155" fill="var(--muted)" font-size="10" text-anchor="middle">1.342</text><rect x="355" y="133" width="30" height="12" rx="3" fill="var(--diagram-arrow)"/><rect x="403" y="105" width="30" height="40" rx="3" fill="var(--accent)"/><text x="435" y="190" fill="var(--muted)" font-size="10.5" text-anchor="middle">保留 1:3 比例</text><defs><marker id="norm2-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs></svg></div><p class="l2-figure-caption">schematic, redrawn for teaching</p>

## 6. RMSNorm: skip the mean, scale by the root mean square

```text
RMS(x) = √(mean(x²))
RMSNorm(x) = γ ⊙ x / √(mean(x²) + ε)
```

Compared with LayerNorm it drops two things: no centering, and usually no shift β. Only scaling.

Again with [1,3], γ=[1,1], ignoring ε:

```text
mean(x²) = (1² + 3²) / 2 = (1+9)/2 = 5
RMS = √5 ≈ 2.236
RMSNorm([1,3]) = [1/2.236, 3/2.236] ≈ [0.4472, 1.3416]
```

Side by side:

| Aspect | LayerNorm | RMSNorm |
| --- | --- | --- |
| Subtracts the mean? | yes | no |
| Scale basis | standard deviation | root mean square |
| Output mean always zero? | after centering, yes; not with β | never required |
| Learned parameters | γ and β | usually only γ |
| Result for [1,3] | [−1, 1] | [0.4472, 1.3416] |

<strong>Why is RMSNorm's output not zero-mean?</strong> It keeps the overall offset and only adjusts scale. Its goal is controllable magnitude, not symmetry.

<strong>Why is it cheaper?</strong> One fewer mean, one fewer parameter group, one fewer subtraction — meaningful when accumulated across a large model. Empirically it performs comparably, which is why many current models use it.

<div class="l2-figure-scroll"><svg viewBox="0 0 650 190" role="img" aria-label="Effect of a shared shift: LayerNorm stays the same, RMSNorm changes" style="width:100%;max-width:650px"><text x="325" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">add 2 to both: [1,3] → [3,5]</text><rect x="70" y="45" width="210" height="46" rx="6" fill="var(--soft)" stroke="var(--accent)"/><text x="175" y="65" fill="var(--accent)" font-size="11.5" text-anchor="middle">LayerNorm: unchanged</text><text x="175" y="82" fill="var(--muted)" font-size="11" text-anchor="middle">[1,3] → [−1, 1]</text><rect x="370" y="45" width="210" height="46" rx="6" fill="var(--soft)" stroke="var(--diagram-arrow)"/><text x="475" y="65" fill="var(--diagram-arrow)" font-size="11.5" text-anchor="middle">RMSNorm: changes</text><text x="475" y="82" fill="var(--muted)" font-size="11" text-anchor="middle">[1,3] → [0.447, 1.213]</text><text x="325" y="125" fill="var(--muted)" font-size="11" text-anchor="middle">LayerNorm removes the shared shift; RMSNorm keeps it</text><path d="M325 32V42" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm3-arrow)"/><defs><marker id="norm3-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs></svg></div><p class="l2-figure-caption">schematic, redrawn for teaching</p>

## 7. Verify what centering removes

Add 2 to both inputs, turning [1,3] into [3,5]. Which operator changes?

<strong>LayerNorm</strong>:

```text
μ = (3+5)/2 = 4
x − μ = [−1, 1]
σ² = 1
LN([3,5]) = [−1, 1]
```

Identical to the [1,3] result: the overall shift is removed by centering.

<strong>RMSNorm</strong>:

```text
mean(x²) = (9+25)/2 = 17
RMS = √17 ≈ 4.123
RMSNorm([3,5]) = [3/4.123, 5/4.123] ≈ [0.7276, 1.2127]
```

The result changes: RMSNorm keeps the shift and compresses magnitude only.

That is the deepest difference: <strong>LayerNorm is invariant to a shared shift; RMSNorm is not.</strong> Which is better depends on the task and training dynamics; there is no universal answer.

## 8. Do not confuse placement with formula

Using the teaching sublayer `f(u) = 2u`, x=[1,3], same γ and β:

```text
Post-LN: LN(x + f(x)) = LN([1,3] + [2,6]) = LN([3,9])
       = [−1, 1]

Pre-LN:  x + f(LN(x)) = [1,3] + 2×[−1,1]
       = [1,3] + [−2,2]
       = [−1, 5]
```

Different results. This is not arithmetic trivia: <strong>both placement and formula change the numbers, and neither substitutes for the other.</strong>

Real sublayers are not such simple linear maps, so moving a layer around does not preserve the original model.

## 9. Common combinations in modern models

| Era | Common combination | Reason |
| --- | --- | --- |
| original paper | Post-Norm + LayerNorm | the standard at the time |
| later deep models | Pre-Norm + LayerNorm | deep stacks train more easily |
| current mainstream | Pre-Norm + RMSNorm | stable training, less computation |

The subtitle's "pre-surgery / post-surgery normalisation" and similar renderings are mistranslations of Pre/Post-Norm; read the English terms.

## 10. Check your understanding

<details><summary>Does RMSNorm turn every number into 1?</summary><p>No. It divides by a single scale, preserving ratios between components. [1,3] becomes about [0.4472, 1.3416], still 1:3.</p></details>
<details><summary>Are Pre-Norm and the residual connection redundant?</summary><p>No. The residual provides a direct path for x; Pre-Norm decides where normalisation sits in the branch. They cooperate on optimisation but do different jobs.</p></details>
<details><summary>Why do deep models prefer Pre-Norm?</summary><p>It leaves the residual highway unnormalised, so gradients travel back more easily and training is more stable. This does not mean Post-Norm cannot train; it usually needs more careful hyperparameters.</p></details>
<details><summary>How do LayerNorm and BatchNorm differ?</summary><p>Different statistics: BatchNorm pools across samples per channel and therefore depends on batch composition; LayerNorm uses one sample's own features and is batch-independent. Variable lengths and padding make the former awkward.</p></details>
<details><summary>Normalisation removes scale — why keep γ and β?</summary><p>So the model can decide whether to restore magnitude and offset. Initialising γ=1, β=0 starts from the standardised result and adapts during training.</p></details>

## 11. Commonly confused points

- Pre/Post is about <strong>placement</strong>; Layer/RMS is about <strong>formula</strong>.
- RMSNorm is not "LayerNorm without the square root"; it is normalisation without centering.
- Normalisation runs along the feature dimension, not across tokens.
- ε only prevents division by zero and does not affect the concept.
- Because γ and β are learnable, the full formula does not guarantee zero-mean output.

Source: PDF pages 84–88 and the transcript; pages 85–87 were visually checked. Numeric examples omit ε and fix γ, β as teaching additions.
