---
slug: l2-position
title: "Position: sinusoidal encoding, ALiBi and RoPE"
collection: cme295
lecture: 2
lang: en
description: "Start from why position is needed, hand-calculate sinusoidal encodings and rotation matrices to reach RoPE, then separate where position is injected from how context is extended."
order: 50
kind: lesson
status: published
tags: [RoPE, ALiBi, Positional encoding, Rotation matrix, Beginner]
---

## 1. What this section has to settle

Pages 51–74 of the PDF. The whole section answers one question: <strong>how do you tell the model that this word comes fifth</strong>?

The one-sentence version: position encoding is how the index enters the computation, and today's mainstream trick is to <strong>rotate queries and keys by position</strong> so the match score depends only on the gap between two positions. Everything else is derivation and trade-off around that sentence.

Why so many schemes? Because they differ in *where* position is injected, and each placement costs something different:

| Approach | Where it enters | In one line |
| --- | --- | --- |
| learnable absolute | the input vector | one entry per position; length-limited |
| sinusoidal | the input vector | formula, so any position works |
| attention bias | the attention score | touches only who attends to whom |
| RoPE | rotates Q and K | relative distance falls out |

Route of this page: why position is unavoidable, two ways of adding it at the input, then why people moved it into attention, and finally how RoPE is derived and how context is extended. If the matrices lose you on a first pass, keep the third column of that table in mind.

## 2. Why position cannot be omitted

Pages 51–74 of the PDF.

Try a small experiment. Hand a pure-attention model two sentences:

```text
the bear holds the child
the child holds the bear
```

It sees the same set of tokens in a different order. Without position information, attention mixes whatever tokens appear and never learns which came first, so both sentences end up with nearly the same representation.

This property is <strong>permutation equivariance</strong>: reorder the input and the output simply reorders, with relationships inside unchanged. Distinguishing order therefore requires injecting position explicitly.

That is the starting point on pages 52–54. The next question: how should position be represented so it is both accurate and general?

## 3. Option one: learnable absolute positions

The most direct approach: number positions 0, 1, 2… and give each a learnable vector, added to the token vector.

```text
input = token embedding + position embedding
xₘ = e(token) + p(m)
```

<strong>Benefit</strong>: simple, and the model learns how to distinguish positions.

<strong>Problem</strong>: the table has a fixed length. Training covered 0 to 511, so position 1000 has no vector at all. This is the inability to extrapolate.

Engineering workarounds exist — extend the table, interpolate, continue training — but they are patches, not something this method gives for free.

## 4. Option two: sinusoidal encoding, positions as fast and slow clock hands

The 2017 paper proposed a scheme needing no learning: compute each position's vector from a fixed formula.

Start with an analogy. Look at a watch: the hour hand moves slowly, the minute hand faster, the second hand fastest. The combination of readings pins down the time precisely. <strong>A single hand is ambiguous; several hands at different frequencies are unique.</strong>

Sinusoidal encoding gives a position a set of hands at different frequencies.

<strong>Why a sin and a cos per pair?</strong> Because an angle needs two coordinates to pin down. A point on a plane needs x and y; a hand's direction needs a horizontal and a vertical offset. With sine alone, two positions 180° apart in phase would collide on the same value; the cosine breaks the tie.


```text
ωᵢ = 10000^(−2i/d)
PE(m, 2i)   = sin(m · ωᵢ)
PE(m, 2i+1) = cos(m · ωᵢ)
```

- `m`: position index.
- `i`: pair index; each pair occupies two dimensions.
- `d`: total dimension.
- `ωᵢ`: frequency of that pair.

Small i (early dimensions) gives higher frequency and faster change; large i gives lower frequency and slower change. That is the slide's chart: early dimensions oscillate rapidly with position, later ones drift slowly.

### A hand calculation with d=4

With d=4 there are two pairs, i=0 and i=1:

```text
ω₀ = 10000^(−0/4) = 1
ω₁ = 10000^(−2/4) = 10000^(−0.5) = 0.01
```

So position m encodes as `[sin(m), cos(m), sin(0.01m), cos(0.01m)]`.

| Position m | PE(m), approximate |
| --- | --- |
| 0 | [0, 1, 0, 1] |
| 1 | [0.8415, 0.5403, 0.0100, 1.0000] |
| 2 | [0.9093, −0.4161, 0.0200, 0.9998] |

The first pair changes fast (0 → 0.84 → 0.91), the second barely moves (0 → 0.01 → 0.02). Mixing fast and slow lets the code separate nearby positions while staying smooth over long distances.

<div class="l2-figure-scroll"><svg viewBox="0 0 560 190" role="img" aria-label="Sinusoidal encoding: dimensions use different frequencies, low dimensions oscillate fast and high dimensions drift slowly" style="width:100%;max-width:560px"><path d="M44 26V140H530" fill="none" stroke="var(--diagram-line)" stroke-width="1.2"/><path d="M44 83H530" fill="none" stroke="var(--diagram-line)" stroke-width="0.8" stroke-dasharray="3 4"/><polyline points="44.0,83.0 47.2,60.8 50.5,42.1 53.7,29.9 57.0,26.0 60.2,31.2 63.4,44.5 66.7,63.9 69.9,86.3 73.2,108.2 76.4,126.1 79.6,137.2 82.9,139.8 86.1,133.4 89.4,119.0 92.6,98.9 95.8,76.4 99.1,54.8 102.3,37.8 105.6,27.8 108.8,26.6 112.0,34.3 115.3,49.7 118.5,70.3 121.8,92.9 125.0,114.0 128.2,130.2 131.5,138.9 134.7,138.8 138.0,129.9 141.2,113.6 144.4,92.4 147.7,69.8 150.9,49.3 154.2,34.0 157.4,26.5 160.6,28.0 163.9,38.1 167.1,55.3 170.4,76.9 173.6,99.4 176.8,119.4 180.1,133.6 183.3,139.8 186.6,137.1 189.8,125.8 193.0,107.8 196.3,85.8 199.5,63.4 202.8,44.1 206.0,31.0 209.2,26.0 212.5,30.1 215.7,42.5 219.0,61.3 222.2,83.5 225.4,105.7 228.7,124.2 231.9,136.3 235.2,140.0 238.4,134.6 241.6,121.1 244.9,101.6 248.1,79.2 251.4,57.3 254.6,39.5 257.8,28.6 261.1,26.3 264.3,32.9 267.6,47.4 270.8,67.6 274.0,90.1 277.3,111.6 280.5,128.5 283.8,138.3 287.0,139.3 290.2,131.4 293.5,115.9 296.7,95.2 300.0,72.6 303.2,51.6 306.4,35.5 309.7,27.0 312.9,27.3 316.2,36.4 319.4,52.8 322.6,74.1 325.9,96.7 329.1,117.2 332.4,132.2 335.6,139.5 338.8,137.9 342.1,127.6 345.3,110.3 348.6,88.6 351.8,66.1 355.0,46.2 358.3,32.2 361.5,26.1 364.8,29.1 368.0,40.5 371.2,58.7 374.5,80.7 377.7,103.0 381.0,122.2 384.2,135.2 387.4,140.0 390.7,135.8 393.9,123.2 397.2,104.3 400.4,82.0 403.6,59.9 406.9,41.4 410.1,29.5 413.4,26.1 416.6,31.6 419.8,45.2 423.1,64.9 426.3,87.3 429.6,109.1 432.8,126.8 436.0,137.5 439.3,139.7 442.5,132.9 445.8,118.2 449.0,98.0 452.2,75.4 455.5,54.0 458.7,37.2 462.0,27.6 465.2,26.8 468.4,34.8 471.7,50.5 474.9,71.3 478.2,93.9 481.4,114.9 484.6,130.7 487.9,139.1 491.1,138.6 494.4,129.3 497.6,112.7 500.8,91.4 504.1,68.8 507.3,48.4 510.6,33.5 513.8,26.4 517.0,28.2 520.3,38.7 523.5,56.2 526.8,77.9 530.0,100.4" fill="none" stroke="var(--accent)" stroke-width="2"/><polyline points="44.0,83.0 47.2,76.2 50.5,69.5 53.7,62.9 57.0,56.7 60.2,50.8 63.4,45.4 66.7,40.6 69.9,36.3 73.2,32.7 76.4,29.9 79.6,27.8 82.9,26.5 86.1,26.0 89.4,26.3 92.6,27.5 95.8,29.4 99.1,32.2 102.3,35.6 105.6,39.7 108.8,44.5 112.0,49.8 115.3,55.6 118.5,61.8 121.8,68.3 125.0,75.0 128.2,81.8 131.5,88.6 134.7,95.4 138.0,101.9 141.2,108.2 144.4,114.2 147.7,119.7 150.9,124.6 154.2,129.0 157.4,132.7 160.6,135.7 163.9,137.9 167.1,139.3 170.4,140.0 173.6,139.8 176.8,138.8 180.1,137.0 183.3,134.4 186.6,131.1 189.8,127.0 193.0,122.4 196.3,117.2 199.5,111.5 202.8,105.4 206.0,98.9 209.2,92.3 212.5,85.5 215.7,78.6 219.0,71.9 222.2,65.2 225.4,58.9 228.7,52.9 231.9,47.3 235.2,42.2 238.4,37.8 241.6,33.9 244.9,30.8 248.1,28.4 251.4,26.9 254.6,26.1 257.8,26.1 261.1,27.0 264.3,28.6 267.6,31.1 270.8,34.3 274.0,38.2 277.3,42.7 280.5,47.8 283.8,53.5 287.0,59.5 290.2,65.9 293.5,72.5 296.7,79.3 300.0,86.1 303.2,92.9 306.4,99.6 309.7,106.0 312.9,112.1 316.2,117.7 319.4,122.9 322.6,127.5 325.9,131.4 329.1,134.7 332.4,137.2 335.6,138.9 338.8,139.8 342.1,139.9 345.3,139.2 348.6,137.7 351.8,135.4 355.0,132.3 358.3,128.6 361.5,124.1 364.8,119.1 368.0,113.6 371.2,107.6 374.5,101.3 377.7,94.7 381.0,87.9 384.2,81.1 387.4,74.3 390.7,67.6 393.9,61.1 397.2,55.0 400.4,49.3 403.6,44.0 406.9,39.3 410.1,35.2 413.4,31.9 416.6,29.2 419.8,27.3 423.1,26.3 426.3,26.0 429.6,26.6 432.8,28.0 436.0,30.1 439.3,33.1 442.5,36.7 445.8,41.0 449.0,45.9 452.2,51.4 455.5,57.3 458.7,63.6 462.0,70.1 465.2,76.9 468.4,83.7 471.7,90.5 474.9,97.2 478.2,103.7 481.4,109.9 484.6,115.7 487.9,121.1 491.1,125.9 494.4,130.1 497.6,133.6 500.8,136.4 504.1,138.4 507.3,139.6 510.6,140.0 513.8,139.6 517.0,138.3 520.3,136.3 523.5,133.5 526.8,130.0 530.0,125.8" fill="none" stroke="var(--diagram-arrow)" stroke-width="2"/><polyline points="44.0,83.0 47.2,81.2 50.5,79.4 53.7,77.5 57.0,75.7 60.2,73.9 63.4,72.1 66.7,70.3 69.9,68.6 73.2,66.8 76.4,65.1 79.6,63.3 82.9,61.6 86.1,60.0 89.4,58.3 92.6,56.7 95.8,55.1 99.1,53.5 102.3,52.0 105.6,50.4 108.8,49.0 112.0,47.5 115.3,46.1 118.5,44.7 121.8,43.4 125.0,42.1 128.2,40.9 131.5,39.7 134.7,38.5 138.0,37.4 141.2,36.3 144.4,35.3 147.7,34.3 150.9,33.4 154.2,32.5 157.4,31.7 160.6,30.9 163.9,30.2 167.1,29.6 170.4,28.9 173.6,28.4 176.8,27.9 180.1,27.5 183.3,27.1 186.6,26.8 189.8,26.5 193.0,26.3 196.3,26.1 199.5,26.0 202.8,26.0 206.0,26.0 209.2,26.1 212.5,26.2 215.7,26.4 219.0,26.7 222.2,27.0 225.4,27.4 228.7,27.8 231.9,28.3 235.2,28.8 238.4,29.4 241.6,30.1 244.9,30.8 248.1,31.6 251.4,32.4 254.6,33.2 257.8,34.1 261.1,35.1 264.3,36.1 267.6,37.2 270.8,38.3 274.0,39.4 277.3,40.6 280.5,41.9 283.8,43.2 287.0,44.5 290.2,45.9 293.5,47.3 296.7,48.7 300.0,50.2 303.2,51.7 306.4,53.2 309.7,54.8 312.9,56.4 316.2,58.0 319.4,59.7 322.6,61.4 325.9,63.0 329.1,64.8 332.4,66.5 335.6,68.3 338.8,70.0 342.1,71.8 345.3,73.6 348.6,75.4 351.8,77.2 355.0,79.0 358.3,80.9 361.5,82.7 364.8,84.5 368.0,86.3 371.2,88.1 374.5,90.0 377.7,91.8 381.0,93.6 384.2,95.4 387.4,97.1 390.7,98.9 393.9,100.6 397.2,102.4 400.4,104.1 403.6,105.7 406.9,107.4 410.1,109.0 413.4,110.6 416.6,112.2 419.8,113.8 423.1,115.3 426.3,116.8 429.6,118.2 432.8,119.7 436.0,121.0 439.3,122.4 442.5,123.7 445.8,124.9 449.0,126.1 452.2,127.3 455.5,128.4 458.7,129.5 462.0,130.5 465.2,131.5 468.4,132.5 471.7,133.3 474.9,134.2 478.2,134.9 481.4,135.7 484.6,136.3 487.9,137.0 491.1,137.5 494.4,138.0 497.6,138.5 500.8,138.9 504.1,139.2 507.3,139.5 510.6,139.7 513.8,139.9 517.0,140.0 520.3,140.0 523.5,140.0 526.8,139.9 530.0,139.8" fill="none" stroke="var(--muted)" stroke-width="2"/><rect x="44" y="152" width="18" height="3" fill="var(--accent)"/><text x="68" y="158" fill="var(--muted)" font-size="10.5">fast: low dims, large ω</text><rect x="44" y="165" width="18" height="3" fill="var(--diagram-arrow)"/><text x="68" y="171" fill="var(--muted)" font-size="10.5">mid: middle dims</text><rect x="44" y="178" width="18" height="3" fill="var(--muted)"/><text x="68" y="184" fill="var(--muted)" font-size="10.5">slow: high dims, small ω</text><text x="287.0" y="186" fill="var(--muted)" font-size="11" text-anchor="middle">position m (0→60)</text><text x="12" y="83" fill="var(--muted)" font-size="11" text-anchor="middle" transform="rotate(-90 12 83)">value (−1 to 1)</text></svg></div>

<p class="l2-figure-caption">schematic, redrawn for teaching</p>

All three curves are the same sin(mω) with different ω. Low dimensions (large ω) complete a cycle every few positions, which separates neighbours; high dimensions (small ω) drift only slightly over dozens of positions, which is what distinguishes the rough region of the text. Together the dimensions pin the position down — the point of the multiple clock hands.

## 5. Why the dot product reveals relative distance

What matters is that the dot product of two position encodings depends only on their separation.

Recall one identity:

```text
cos(a − b) = cos a · cos b + sin a · sin b
```

For each pair i:

```text
sin(mωᵢ)sin(nωᵢ) + cos(mωᵢ)cos(nωᵢ) = cos((m − n)ωᵢ)
```

Summing over pairs:

```text
PE(m) · PE(n) = Σᵢ cos((m − n)ωᵢ)
```

Only `m − n` survives on the right, which is the distance. That is the property behind pages 58–65.

<strong>Compute the dot product for positions 0 and 1</strong> using unrounded values:

```text
first pair:  0×0.8415 + 1×0.5403 = 0.5403
second pair: 0×0.0100 + 1×0.99995 ≈ 0.99995
total ≈ 1.5403
```

Positions 10 and 11 give about 1.5403 as well, because the distance is also 1. Shifting both positions leaves the dot product unchanged.

Three boundaries:

- The property concerns <strong>the position encodings themselves</strong>, not full attention scores, which also depend on token content and projections.
- Cosine is periodic, so greater distance does not always mean less similarity; it can bounce back.
- The formula evaluates any new position, but "can be computed" is not "the model handles arbitrary lengths reliably".

## 6. Putting position into the attention score

Sinusoidal encoding is added at the input and then flows through the network. The lecture then asks a deeper question: does position really need to appear at every layer?

Looked at carefully, position matters in exactly one place — the attention layer, where the model decides how relevant two tokens are to each other. Inside the FFN each position is processed independently and does not care whether it is the 5th or the 12th token. Adding a position vector at the input makes it flow through every layer and every FFN computation, which is unnecessary and consumes representation space.

So later designs modify only the attention match, or the queries and keys themselves, so that position influences nothing but *who attends to whom*.

```text
score(m, n) = qₘ · kₙ / √dₖ + b(m, n)
```

The slides list several ways to add `b`:

| Method | How it enters | Character |
| --- | --- | --- |
| T5 relative bias | bucket the distance, learn per head | discretised gaps |
| ALiBi | linear penalty for distant past | no table; per-head slope |
| RoPE | rotate Q and K | enters the match itself |

<strong>ALiBi in teaching form</strong>: for n ≤ m, `b(m,n) = −sₕ · (m − n)`, with a per-head slope `sₕ`. If `sₕ=0.5`, the current and three previous positions get 0, −0.5, −1, −1.5.

The intuition: farther is less relevant, so it is penalised; content scores can still overcome the penalty, so it is a soft preference rather than a hard block.

## 7. RoPE: rotating vectors

RoPE = Rotary Position Embeddings, from RoFormer (2021), covered on pages 68–74.

### Two-dimensional rotation first

A 2-D vector can be written as length plus angle:

```text
[x, y] = [r·cosθ, r·sinθ]
```

Multiplying by a rotation matrix adds φ to the angle:

```text
R(φ) = [[cosφ, −sinφ],
        [sinφ,  cosφ]]
```

Check it:

```text
x' = r cosθ cosφ − r sinθ sinφ = r cos(θ+φ)
y' = r cosθ sinφ + r sinθ cosφ = r sin(θ+φ)
```

That is the angle-sum identity. <strong>Multiplying by the rotation matrix turns the vector by φ and preserves its length.</strong>

Example: `[1, 0]` rotated 90° becomes `[0, 1]`, still length 1. Degrees are used here only for readability; real computation uses radians.

<svg viewBox="0 0 520 210" role="img" aria-label="2-D vector rotation: pointing right, rotated ninety degrees to point up" style="width:100%;max-width:520px"><defs><marker id="rope-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--accent)"/></marker></defs><g stroke="var(--diagram-line)" stroke-width="1.2"><path d="M80 175H455M110 195V20"/></g><g stroke="var(--accent)" stroke-width="3" marker-end="url(#rope-arrow)"><path d="M110 175H285"/><path d="M110 175V55"/></g><path d="M185 175A75 75 0 0 0 110 100" fill="none" stroke="var(--diagram-arrow)" stroke-dasharray="5 3"/><g fill="var(--ink)" font-size="14"><text x="295" y="180">[1,0], original</text><text x="122" y="48">[0,1], rotated</text></g><text x="182" y="118" fill="var(--muted)" font-size="13">90°</text></svg>

### What RoPE does

Instead of adding a position vector, rotate the query and key by position. Position m rotates its query by mθ, position n rotates its key by nθ:

```text
q̃ₘ = R(mθ) qₘ
k̃ₙ = R(nθ) kₙ
```

Then take the usual dot product:

Read the three steps, each doing one thing:

```text
step 1: q̃ₘᵀ k̃ₙ = qₘᵀ R(mθ)ᵀ R(nθ) kₙ     substitute the rotations into the dot product
step 2:        = qₘᵀ R(−mθ) R(nθ) kₙ      transpose = reverse rotation: R(φ)ᵀ = R(−φ)
step 3:        = qₘᵀ R((n − m)θ) kₙ       angles in the same direction add: −mθ + nθ
```

What survives is that each side's absolute angle cancels and only the <strong>difference</strong> of rotations remains — which is exactly the gap between the positions.

Only `n − m` survives. <strong>The two absolute angles cancel, leaving the relative angle</strong>, exactly what is wanted.

### A hand calculation

Take θ=30°, m=1, n=3, and q=k=[1,0]:

```text
q̃ = rotate 30° → [cos30°, sin30°] ≈ [0.8660, 0.5]
k̃ = rotate 90° → [cos90°, sin90°] = [0, 1]
dot = 0.8660×0 + 0.5×1 = 0.5
```

And `cos((3−1)×30°) = cos60° = 0.5`, matching.

Now test the shift: add 5 to both m and n, giving 6 and 8. The distance is still 2 and the dot product is still 0.5. Position affects the result only through relative distance.

Again the caveat: q and k were frozen so only the position term varies. Real models also change the content vectors by position, so two words two steps apart do not always receive the same score.

## 8. Higher dimensions and long distances

High-dimensional RoPE groups coordinates in pairs — `[x₀,x₁]`, `[x₂,x₃]` — rotating each pair at a different frequency. This keeps multiple scales and makes the computation blockwise and cheap.

Usually only Q and K are rotated; V is not, because position only needs to affect *matching*, not the *content being retrieved*.

Page 74 discusses a relative bound at long distances. The point: <strong>a theoretical bound exists, but that does not mean actual attention weights decrease monotonically with distance.</strong> Multiple frequencies, content directions and softmax competition all matter.

## 9. Beyond the training length

Whichever encoding you use, one scenario recurs: training saw only 8000 positions, and deployment wants 32000 tokens.

The formula evaluates new positions, but the model never trained at those distances, so attention patterns distort and quality usually drops. Engineering practice has a family of context-extension techniques:

| Method | Idea | Watch for |
| --- | --- | --- |
| position interpolation | squeeze long positions into the trained range | high frequencies blur |
| NTK-aware scaling | scale frequencies per dimension | must match the base setting |
| YaRN-style methods | add attention-scale and temperature tuning | tune per model |
| ALiBi | only a linear distance penalty | still degrades when very long |

Concretely: position interpolation maps 32000 back into 8000 or so, at the cost of crowding neighbours until high-frequency dimensions can no longer separate them. NTK-aware and YaRN avoid compressing every dimension equally, scaling frequencies separately and then adjusting attention scale so long-distance distributions resemble training. ALiBi has no position table and extends fairly naturally, but its slopes still bound it.

All of them need continued training or at least calibration at the new length; changing a formula alone does not fix it. Judge them on long-context tasks such as needle-in-a-haystack, not on average perplexity alone.

## 10. Why almost every current model uses RoPE

Putting the options side by side:

| Method | Enters | Longer contexts | Status |
| --- | --- | --- | --- |
| learnable absolute | at input | no, table-limited | early models |
| sinusoidal | at input | computable, unfamiliar | rare today |
| ALiBi | attention score | fairly flexible | some models |
| RoPE | rotates Q and K | built in; interpolates | mainstream |

Three reasons RoPE won:

1. <strong>Relative position appears automatically</strong>, with no extra bias design.
2. <strong>No added parameters</strong>, just a coordinate transform.
3. <strong>It touches only attention</strong>, leaving layers that do not care about order untouched — exactly the motivation on pages 66–67: position should affect *who attends to whom*, not contaminate every layer's features.

## 11. Check your understanding

<details><summary>Does RoPE add a position vector to the token embedding?</summary><p>No. Classic RoPE rotates queries and keys inside attention so the dot product reflects a relative angle. That differs from adding a position vector at the input.</p></details>
<details><summary>No learnable table means unlimited context, right?</summary><p>No. The formula evaluates any position, but whether the model trained at that length, whether the frequencies suit it, whether memory suffices and whether the task stays reliable are all separate questions.</p></details>
<details><summary>Why rotate Q and K but not V?</summary><p>Position needs to affect how much two positions attend to each other, which the Q–K match decides. V carries the content being retrieved and needs no position offset.</p></details>
<details><summary>Why does position not need to appear in every layer?</summary><p>Only attention needs to decide who attends to whom; the FFN processes positions independently and does not care which index it holds. Injecting position only into attention is sufficient and less intrusive.</p></details>
<details><summary>The formula evaluates position 32000 — can the model therefore handle that length?</summary><p>No. Being computable is not the same as having trained at that distance. You need interpolation, frequency scaling or continued training, verified with long-context tasks.</p></details>

Source: RoFormer (2021), ALiBi (2021). Numeric examples and the rotation diagram are teaching additions.
