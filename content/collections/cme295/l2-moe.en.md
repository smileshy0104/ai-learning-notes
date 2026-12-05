---
slug: l2-moe
title: "MoE: which experts does each token use?"
collection: cme295
lecture: 2
lang: en
description: "Walk one concrete routing step first, then read the formulas: what an expert is, total versus activated parameters, routing collapse, and the capacity and communication costs of sparsity."
order: 40
kind: lesson
status: published
tags: [MoE, Router, Top-k, Load balancing, Beginner]
---

## 1. Three sentences to hold on to

Pages 35–50 of the PDF. This section has many terms, but its skeleton is three sentences:

1. **Big models waste compute**: if every token passes through every parameter, answering a simple question still does a lot of useless work.
2. **Sparsity**: prepare many "expert" sub-networks and send each token through only a few. The parameter total is large while per-step compute follows the few selected.
3. **The cost moves**: compute is saved, but memory, cross-device communication and scheduling complexity are paid instead — and you must stop every token from crowding into the same expert.

Everything below explains those three sentences. Use them as signposts: when a new term appears, ask which sentence it belongs to.

## 2. Where the problem comes from

The previous section left a tension: bigger models perform better, but bigger models also cost more compute per forward pass.

The lecture's analogy works well: a room holds people with mathematics, physics and biology backgrounds. You have a maths question. Do you ask everyone? Obviously you ask the maths experts.

Mixture of Experts (MoE) turns this into architecture: prepare many sub-networks (experts) and send each token through only a few of them.

## 3. What happens inside one layer

Before any formula, follow a single token through. The figure below shows exactly these steps:

<div class="l2-figure-scroll"><svg viewBox="0 0 660 246" role="img" aria-label="Three steps of one MoE layer: the router scores four experts and keeps the top two, both compute a vector, and the results are combined by weight" style="width:100%;max-width:660px"><text x="110" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">1. score and select</text><text x="330" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">2. run only the selected</text><text x="550" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">3. add by weight</text><rect x="40" y="34" width="140" height="34" rx="6" fill="none" stroke="var(--diagram-line)"/><text x="110" y="56" fill="var(--ink)" font-size="12" text-anchor="middle">x = [1, 2]</text><path d="M110 68V84" stroke="var(--diagram-line)" stroke-width="1.4" marker-end="url(#moe-arrow)"/><rect x="40" y="86" width="140" height="30" rx="6" fill="none" stroke="var(--diagram-line)"/><text x="110" y="106" fill="var(--ink)" font-size="12" text-anchor="middle">router</text><path d="M110 116V132" stroke="var(--diagram-line)" stroke-width="1.4" marker-end="url(#moe-arrow)"/><text x="34" y="148" fill="var(--muted)" font-size="10">expert 1</text><rect x="96" y="136" width="56" height="19" rx="4" fill="none" stroke="var(--accent)"/><text x="124" y="150" fill="var(--accent)" font-size="11" text-anchor="middle">0.55</text><text x="162" y="150" fill="var(--accent)" font-size="11">✓</text><text x="34" y="174" fill="var(--muted)" font-size="10">expert 2</text><rect x="96" y="162" width="56" height="19" rx="4" fill="none" stroke="var(--accent)"/><text x="124" y="176" fill="var(--accent)" font-size="11" text-anchor="middle">0.25</text><text x="162" y="176" fill="var(--accent)" font-size="11">✓</text><text x="34" y="200" fill="var(--muted)" font-size="10">expert 3</text><rect x="96" y="188" width="56" height="19" rx="4" fill="none" stroke="var(--muted)"/><text x="124" y="202" fill="var(--muted)" font-size="11" text-anchor="middle">0.15</text><text x="162" y="202" fill="var(--muted)" font-size="11">✗</text><text x="34" y="226" fill="var(--muted)" font-size="10">expert 4</text><rect x="96" y="214" width="56" height="19" rx="4" fill="none" stroke="var(--muted)"/><text x="124" y="228" fill="var(--muted)" font-size="11" text-anchor="middle">0.05</text><text x="162" y="228" fill="var(--muted)" font-size="11">✗</text><text x="330" y="42" fill="var(--muted)" font-size="10.5" text-anchor="middle">top two only</text><rect x="258" y="56" width="146" height="40" rx="6" fill="none" stroke="var(--accent)"/><text x="268" y="72" fill="var(--ink)" font-size="11.5">expert 1</text><text x="268" y="88" fill="var(--muted)" font-size="11">[2, 0]</text><text x="396" y="81" fill="var(--accent)" font-size="11" text-anchor="end">× 0.6875</text><rect x="258" y="108" width="146" height="40" rx="6" fill="none" stroke="var(--accent)"/><text x="268" y="124" fill="var(--ink)" font-size="11.5">expert 2</text><text x="268" y="140" fill="var(--muted)" font-size="11">[0, 4]</text><text x="396" y="133" fill="var(--accent)" font-size="11" text-anchor="end">× 0.3125</text><rect x="258" y="164" width="146" height="22" rx="6" fill="none" stroke="var(--diagram-line)" stroke-dasharray="4 3"/><text x="331" y="179" fill="var(--muted)" font-size="10.5" text-anchor="middle">expert 3 not run</text><rect x="258" y="190" width="146" height="22" rx="6" fill="none" stroke="var(--diagram-line)" stroke-dasharray="4 3"/><text x="331" y="205" fill="var(--muted)" font-size="10.5" text-anchor="middle">expert 4 not run</text><text x="550" y="42" fill="var(--muted)" font-size="10.5" text-anchor="middle">weighted sum</text><text x="550" y="62" fill="var(--ink)" font-size="11.5" text-anchor="middle">0.6875×[2,0]</text><text x="550" y="82" fill="var(--ink)" font-size="11.5" text-anchor="middle">+ 0.3125×[0,4]</text><rect x="470" y="100" width="160" height="38" rx="6" fill="none" stroke="var(--accent)"/><text x="550" y="124" fill="var(--accent)" font-size="12.5" text-anchor="middle">y = [1.375, 1.25]</text><path d="M196 150H246" stroke="var(--diagram-line)" stroke-width="1.4" marker-end="url(#moe-arrow)"/><path d="M412 150H462" stroke="var(--diagram-line)" stroke-width="1.4" marker-end="url(#moe-arrow)"/><defs><marker id="moe-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs></svg></div>

<p class="l2-figure-caption">schematic, redrawn for teaching</p>

### Step 1: score

Let the token's representation be the 2-D vector `x = [1, 2]`. The router (also called the gate) turns x into four scores and softmax turns them into probabilities. For easy arithmetic this page simply takes:

```text
expert 1  0.55
expert 2  0.25
expert 3  0.15
expert 4  0.05
```

The four numbers sum to 1: think of it as how the token's budget is split across four experts.

### Step 2: keep only the top k

Top-2 keeps the two highest, experts 1 and 2. Experts 3 and 4 are not computed at all at this step.

The two survivors are renormalised so their weights sum to 1:

```text
retained mass = 0.55 + 0.25 = 0.8
expert 1 weight = 0.55 / 0.8 = 0.6875
expert 2 weight = 0.25 / 0.8 = 0.3125
```

### Step 3: each computes, then they are added by weight

The two experts each map the same x to a new vector (explained next), and those vectors are added with the weights.

<strong>Notice what this step does</strong>: the four routing probabilities decide *who works and how much*; the values passed to the next layer come from the experts' computation. The probabilities themselves do not enter the output.

## 4. What an expert actually is

Beginners often picture four separate small models. More accurately: **an expert is a feed-forward network (FFN)**, usually linear layer → activation → linear layer.

A toy version makes it concrete. This page defines each expert as a minimal linear map:

| Expert | Rule | Output for x = [1, 2] |
| --- | --- | --- |
| expert 1 | double the first coordinate, zero the second | [2, 0] |
| expert 2 | zero the first coordinate, double the second | [0, 4] |

The weighted sum is then coordinate by coordinate:

```text
dim 1: 0.6875 × 2 + 0.3125 × 0 = 1.375
dim 2: 0.6875 × 0 + 0.3125 × 4 = 1.25
y = [1.375, 1.25]
```

Real experts are not hand-written rules but trained weight matrices as wide as the token representation. The shape of the computation is identical: **input x, output a vector of the same dimension, through a few linear transforms and an activation**.

One common misreading: experts **are not human-assigned subject roles**. There is no "maths expert" or "grammar expert" label; what each specialises in emerges from training.

<!-- lab:l2-routing -->

## 5. Writing that process as formulas

Now the formulas are just the figure's three steps written short:

```text
score:  g(x) = softmax(W x)
select: S(x) = TopK(g(x))
output: y = Σ_{i∈S} wᵢ · Eᵢ(x)
```

Line by line, mapped to the figure:

| Formula | Step | What it does |
| --- | --- | --- |
| `W x` | 1 | a matrix turns x into one score per expert |
| `softmax` | 1 | squashes scores into probabilities summing to 1 |
| `TopK` | 2 | keeps the top k; the rest are not computed |
| `wᵢ` | 2 | the renormalised weights of the survivors |
| `Eᵢ(x)` | 3 | expert i maps x to a new vector |
| `Σ` | 3 | adds those vectors with their weights |

<strong>Dense versus sparse turns on that TopK step:</strong>

| Type | Which experts | Benefit | Cost |
| --- | --- | --- | --- |
| dense MoE | all, weighted differently | smooth | grows with experts |
| sparse MoE | Top-k only | more parameters | routing overhead |

The lecture stresses that sparse MoE is the useful form.

## 6. Two concepts first: attention and the FFN

This section keeps saying "replace the FFN with experts". Without a firm grip on what those two sublayers do, the trade-offs make no sense, so a short primer first.

A Transformer block holds two sublayers side by side, each with its own residual and normalisation:

| Sublayer | Does what | Positions talk? | Parameters |
| --- | --- | --- | --- |
| attention | matches queries against visible keys, sums values | yes | four `d×d` |
| FFN | linear → activation → linear, per position | no | `d×d_ff`, `d_ff×d` |

In one line: **attention exchanges information between positions; the FFN processes what a single position holds.**

The FFN's inner width d_ff is usually larger than the model width d, commonly 2.7 to 4 times. Its parameters are `2 × d × d_ff`, while attention uses about `4 × d²`. Put real numbers in (the GPT-3 configuration: d = 12288, d_ff = 49152, 96 layers):

```text
FFN per layer = 2 × 12288 × 49152 ≈ 1.2×10⁹, about 116B over 96 layers
attention per layer = 4 × 12288² ≈ 6.0×10⁸, about 58B over 96 layers
together about 174B
```

So <strong>the FFN holds roughly two thirds of the parameters</strong>. That is why swapping the FFN for experts inflates the parameter count so quickly: what gets replaced is the part that already dominated.

## 7. Why the FFN and not attention

With that distinction in hand the placement is settled: the usual MoE move is to **replace the FFN in some blocks with a set of FFN experts plus a router**; attention layers normally stay as they are.

The lecture asks this live: if you put experts into the architecture, which layer gets them? The answer lands where the previous section's distinction points: attention must let every token see every other, so slicing it into exclusive experts would cut the all-to-all communication; the FFN is already per-position, so splitting it leaves other positions untouched.

A frequent follow-up: can attention heads be experts? The lecture says that direction is worth trying, but current practice instead lets several query heads share keys and values, that is GQA, because heads extract different match patterns rather than carrying interchangeable computation. See [attention and cache](l2-attention-cache.html).

Two consequences follow:

- Different tokens in the same sentence may go to different experts.
- The same token may choose differently at different layers.

So it is wrong to say "this request used one fixed model": routing happens per token and per layer.

## 8. Total versus activated parameters

This is the easiest number to misread on an MoE spec sheet. Suppose:

- shared parts (attention, embeddings, normalisation) total 1B parameters;
- 4 experts, 0.5B each;
- each token selects 2 experts.

Then:

```text
total parameters = 1 + 4 × 0.5 = 3B
per-token activated parameters (simplified) = 1 + 2 × 0.5 = 2B
```

So a "3B parameter" MoE model uses about 2B per token in the forward pass. That is sentence 2 of section 1 made concrete: capacity grows, per-step compute does not.

Three cautions:

- **Memory must still hold the total parameters**, or manage them through distributed placement and offloading.
- **Different tokens in a batch route differently**, so together they may touch every expert.
- **Activated parameters are not FLOPs**: they describe participating parameter scale, while real compute also depends on sequence length and batch size.

Reading the open-model snapshot on the slides makes it concrete: 384 or 256 experts, with about 8 activated per forward pass. 8 ÷ 384 ≈ 2%, so each token uses roughly two percent of the routing experts. But all 384 experts still have to fit in memory.

## 9. The training trouble: routing collapse

Everything so far assumed each token can be routed fairly. In practice training often is not fair.

Early in training, one expert happens to do slightly better, so more tokens go to it; it receives more updates and improves; so it attracts even more tokens. The others barely learn.

This is **routing collapse**. Its harm: you think you have N experts, but only a few are effective, so capacity is wasted.

Page 45 explains the remedy with Switch Transformer's auxiliary loss. Start with the intuition: <strong>if a whole batch floods one expert, penalise it.</strong>

```text
L_aux = α · N · Σᵢ fᵢ · Pᵢ
```

| Symbol | Meaning |
| --- | --- |
| `fᵢ` | fraction of tokens actually routed to expert i (real assignment) |
| `Pᵢ` | mean router probability for expert i (model preference) |
| `N` | number of experts |
| `α` | weight of this term in the main loss |

The product only grows when both sides skew together: an expert that is *preferred* (high P) and *actually filled* (high f). That is the signature of collapse.

<strong>Hand calculation: N=4, α=0.01.</strong>

| Situation | f | P | L_aux |
| --- | --- | --- | --- |
| fully balanced | [0.25, 0.25, 0.25, 0.25] | [0.25, 0.25, 0.25, 0.25] | 0.0100 |
| leaning on one | [0.75, 0.25, 0, 0] | [0.7, 0.2, 0.05, 0.05] | 0.0230 |

Check the first row: `0.01 × 4 × (0.25×0.25 × 4) = 0.01 × 4 × 0.25 = 0.01`. The skewed case more than doubles the loss, so the term really does penalise imbalance.

<strong>Why is N in the formula?</strong> When balanced, `fᵢ` and `Pᵢ` both equal 1/N, so the product sum is 1/N; multiplying by N gives exactly 1, normalising the perfectly balanced case, and scaling by α gives the 0.01 in the table.

<strong>Routing is per token; the statistics are per batch.</strong> Each token decides for itself where to go, while `fᵢ` averages assignments over a whole batch. A choice that is best for one token can leave the batch badly skewed — which is why balance is measured over batches rather than token by token.

### Hard selection is not differentiable — so how does the router learn

`TopK` is a hard decision and not differentiable. The common approach: gradients flow through routing probabilities and the selected experts' outputs, while the assignment fractions `fᵢ` are treated as statistics that carry no gradient. Details differ between papers, but they share the principle of **not pushing gradients through the hard index choice**.

## 10. The cost of sparsity: capacity, dropped tokens and communication

Back to sentence 3 of section 1: the saved compute is paid for elsewhere.

<strong>Expert capacity</strong>: implementations cap how many tokens each expert accepts, set by a capacity factor:

```text
capacity per expert = capacity factor × tokens in batch ÷ experts
```

Example: 4096 tokens in a batch, 8 experts, capacity factor 1.25:

```text
4096 ÷ 8 = 512
capacity per expert = 1.25 × 512 = 640
total slots = 8 × 640 = 5120
```

Balanced routing needs only 512 × 8 = 4096, so the extra 1024 is headroom. But if routing leans on one expert and sends it 900 tokens, then 900 − 640 = 260 tokens are dropped or forwarded elsewhere. That is why balance is not merely a training trick; it directly affects inference quality.

<strong>Communication</strong>: experts usually live on different devices. Each token must be sent to the device holding its expert and brought back, an all-to-all exchange. More experts, sliced finer, makes this step heavier.

<strong>Memory</strong>: every expert stays resident, as in section 7.

## 11. Current practice: shared and fine-grained experts

Pages 49–50 describe two recent trends.

**Shared experts**: some experts always run regardless of routing, because certain general computation is needed by every token and there is no point letting each routed expert relearn it.

**Fine-grained experts**: instead of 8 or 16 large experts, use tens to hundreds of small ones and activate several each time. Experts become narrower and more specialised, and the combination space grows. The slide's chart shows better results with more experts at similar activated size, the same trend as the 384-expert snapshot in section 7.

The model specifications on pages 49–50 are a dated snapshot, useful for orders of magnitude, not a permanent ranking.

## 12. MoE and scaling laws

Someone in the Q&amp;A asks whether MoE obeys scaling laws too. The answer is that the fit cannot be reused directly: Chinchilla's was fitted on dense models. The usual practice is to rerun a small sweep — smaller models, fewer tokens — on your own architecture and data, see what the regularity looks like, and size from that.

So the 20:1 in [scaling laws](l2-scaling.html) is a starting point, not a verdict for MoE.

## 13. Check your understanding

<details><summary>After softmax, why still apply TopK?</summary><p>Softmax only turns scores into probabilities; all four experts receive non-zero weight. TopK decides which ones actually execute and removes the rest of the computation. Without TopK it is dense MoE.</p></details>
<details><summary>Does Top-2 mean only two parameter sets run in the whole model?</summary><p>No. Routing only happens in layers converted to MoE; attention, embeddings and normalisation run as usual. Shared experts may participate inside those layers too.</p></details>
<details><summary>Are the expert names "maths expert" or "grammar expert"?</summary><p>No. Experts are trained weight sub-networks with no human labels. Readable divisions of labour are our after-the-fact interpretation.</p></details>
<details><summary>Why does MoE save compute but not memory?</summary><p>Total parameters must still be stored; they simply do not all participate in each forward pass. Saving compute raises throughput, but memory and communication costs do not vanish.</p></details>
<details><summary>What happens with capacity factor 1.0 and skewed routing?</summary><p>Tokens above the cap are dropped or forwarded, so fewer representations are processed and quality suffers. Production setups often raise the factor above 1.25 for stability, paying in memory and communication.</p></details>
<details><summary>Can an MoE model reuse the 20 tokens per parameter rule?</summary><p>No. That fit came from dense models. After changing architecture, rerun a small sweep in your own setting before fixing the parameter/data split.</p></details>

## 14. Commonly confused points

- Experts are learned sub-networks, not assigned subjects.
- Routing happens per token and per layer, not once per request.
- Routing probabilities only allocate work; the output values come from expert computation.
- Activated parameters are fewer than total, but memory does not shrink accordingly.
- The auxiliary loss is added to the main loss, not a replacement.
- A capacity factor above 1 is headroom, not a guarantee that nothing is dropped.
- Sparse means few experts run per step, not that the model as a whole is simple.

Source: PDF pages 35–50 and the matching Q&amp;A. The Top-2 values, auxiliary-loss calculation, parameter split and capacity-factor example are teaching additions; the formula was checked against page 45.
