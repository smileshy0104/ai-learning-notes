---
slug: l3-lora
title: "LoRA: learning a weight increment with small matrices"
collection: cme295
lecture: 3
lang: en
description: Follow two computation paths and a gradient step through LoRA. Change rank and input vectors to explore parameter counts, weight updates and outputs.
order: 50
kind: lesson
status: published
tags: [LoRA, PEFT, Low rank]
---

## 1. Why not update every parameter each time?

PDF pages 53–56. Recall [SFT](l3-sft.html). We have the toy record, the demonstration “5 years” and a loss on answer tokens. Once backpropagation gives us gradients, which parameters should the optimiser change?

Full fine-tuning allows updates throughout the model and typically stores gradients and optimiser state for many weights. LoRA (Low-Rank Adaptation) tests whether a few independent directions of change suffice for a particular task. It belongs to parameter-efficient fine-tuning (PEFT).

**Keep W₀ frozen and train two new matrices A and B.** SFT determines the demonstrations and loss. LoRA determines which parameters learn from that loss. Both can be used together.

### What does low rank restrict?

Imagine four lamps. Turning a single master dial one unit changes their brightness by `+2, +4, +6, −1`. Turning it twice as far gives `+4, +8, +12, −2`. The change can be large, but this dial cannot adjust the third lamp alone.

This illustrates rank 1. **Rank counts independent directions of change.** The model learns how the lamps respond together. Once that pattern is fixed, the input determines how far the dial turns. Rank and magnitude are different properties.

## 2. Matrix conventions: why A and B have these shapes

Work backwards from one requirement: the change ΔW must be added to W₀, so it must have the same shape, d_out × d_in. LoRA factors that matrix into two “thin” matrices:

```text
x ∈ R^(d_in)                input
W₀ ∈ R^(d_out × d_in)       frozen base weights
A ∈ R^(r × d_in)            new: squeezes d_in dims down to r
B ∈ R^(d_out × r)           new: expands r dims back to d_out
ΔW = s·B·A, commonly s = α/r  the change, same shape as W₀
output y = W₀x + s·B·(A·x)
```

r is the **rank cap**, usually much smaller than d_in and d_out. The smaller r, the thinner A and B, and the more tightly the change is constrained. α/r is a common scaling convention, not the only one; the hand calculation below takes s = 1.

<figure class="rlhf-map"><figcaption>Figure 1 · Send one column vector along both paths and add the outputs</figcaption><div><span>Input x<br>4 × 1</span><b>→</b><span>Frozen W₀<br>4 × 4</span><b>→</b><strong>Base W₀x<br>4 × 1</strong></div><div><span>Same x<br>4 × 1</span><b>→</b><span>A gives 1 number<br>B expands to 4</span><b>→</b><strong>Change sB(Ax)<br>4 × 1</strong></div></figure>

**Why write BA when A acts first?** Read `B(Ax)` from the inside. Matrix multiplication is associative, so `B(Ax) = (BA)x`. Computing the small vector Ax first avoids materialising the full update matrix during training. We use column vectors here. Row-based implementations transpose accordingly.

## 3. How many fewer parameters, exactly?

For one linear layer without bias, the original matrix has `d_out × d_in` entries. A contributes `r × d_in` and B contributes `d_out × r`, giving `r × (d_in + d_out)` trainable parameters. Take one 4096×4096 matrix and r = 8.

```text
full matrix: 4096² = 16,777,216
LoRA:        8×4096 + 4096×8 = 65,536
ratio:       65,536 / 16,777,216 ≈ 0.39%, about 1/256
```

### What happens when r doubles?

Keep the square matrix fixed and vary r. Watch the shapes of A and B and the total trainable count. Percentages use the original weight count as denominator.

<!-- lab:l3-lora-rank -->

Going from 8 to 16 doubles the count to 131,072. At 64 it reaches 524,288, or 3.125% of the original matrix. These counts cover **one projection**. Two equally sized projections with separate rank-8 adapters also take 131,072 parameters. The same budget can cover different layers and directions.

Which costs change?

| | full fine-tuning | LoRA | saved? |
| --- | --- | --- | --- |
| trainable parameters | all | only A, B | yes (≈1/256) |
| gradients | one per parameter | only for A, B | yes |
| optimiser state for Adam | first and second moments for all trainable weights | only for A, B | yes |
| storage of W₀ | needed | needed | **no** |
| activations for forward/backward | needed | intermediate values still needed for backpropagation | implementation dependent |

So “parameters down to 1/256” **does not mean memory down to 1/256**. What is saved is mainly the “training state”; the model itself is still the same size.

## 4. One LoRA forward pass by hand

Take d_in = d_out = 4 and r = 1. W₀ is the 4×4 identity (16 parameters), A is 1×4, B is 4×1, together 8 parameters — half of full fine-tuning, and still hand-computable.

```text
W₀ = identity          A = [1, −1, 0, 0]         B = [0.2, 0.4, 0.6, −0.1]ᵀ
x = [2, 1, 0, 1]ᵀ
```

Two paths, then add:

```text
base path:   W₀x = [2, 1, 0, 1]ᵀ

LoRA path:
  A·x = 1×2 + (−1)×1 + 0×0 + 0×1 = 1        ← squeeze 4 dims into one number
  B·(A·x) = 1 × [0.2, 0.4, 0.6, −0.1]ᵀ       ← expand back to 4 dims along B
         = [0.2, 0.4, 0.6, −0.1]ᵀ

together: y = [2.2, 1.4, 0.6, 0.9]ᵀ
```

### Change only the input

Hold A and B fixed. A computes `x₁ − x₂`, the master dial setting. Predict what happens when the first two entries match, then try the three synthetic inputs.

<!-- lab:l3-lora-vector -->

When `Ax = 1`, add B. At `Ax = 0` the change vanishes. At `Ax = −1` subtract B. **All three inputs use the same ΔW.** A zero change on one input tells us little about what the adapter learned.

### Inspect the full update

```text
       [ 0.2  −0.2   0   0 ]
BA  =  [ 0.4  −0.4   0   0 ]
       [ 0.6  −0.6   0   0 ]
       [−0.1   0.1   0   0 ]
```

The first column is B, the second is its negative and the remaining columns are zero. This `4 × 4` matrix has one independent column, hence rank 1. With r = 2, two coefficients can scale two columns of B before adding them. If the columns lie on one line, the actual rank can still be 1.

## 5. Initialisation, merging, switching tasks

### Initialisation: start from zero increment

The usual choice is **A random, B zero**. At the start of training s·B·A = 0, so the model behaves exactly like the base, and the change grows gradually.

If **both** A and B are zero-initialised, the gradient of their product is also zero at the start — neither side knows which way to move, and training stalls.

### Worked example — who learns first when B starts at zero?

Reuse x and A from section 4, resetting `B = 0`. To isolate one update, take the squared error `L = ½Σ(yᵢ − tᵢ)²` with target `t = [2.2, 1.4, 0.6, 0.9]ᵀ`. This teaching example uses single-layer regression. Language-model SFT can still use cross-entropy.

1. **Forward.** `Ax = 1` but B is zero. Thus `y = W₀x = [2, 1, 0, 1]ᵀ`. The error is `g = y − t = [−0.2, −0.4, −0.6, 0.1]ᵀ` and loss is 0.285.
2. **Backward.** Each element of B multiplies 1, so moving it immediately affects the output. Any change in A still passes through zero B. B receives a gradient while A has zero task gradient initially.
3. **Update.** With learning rate 0.5, ordinary gradient descent gives `new B = 0 − 0.5g = [0.1, 0.2, 0.3, −0.05]ᵀ`. The new output is `[2.1, 1.2, 0.3, 0.95]ᵀ`, loss falls to 0.07125 and W₀ stays fixed.

<details><summary>Why can A learn on the next step?</summary><p>Here s = 1. The gradient for B is g(Ax)ᵀ, with shape (4 × 1)(1 × 1) = 4 × 1. For A it is (Bᵀg)xᵀ, with shape (1 × 1)(1 × 4) = 1 × 4. Initially Bᵀg is zero. Recompute the error after updating B and Bᵀg becomes −0.1425, allowing a gradient to reach A.</p></details>

### Merging: fold it back into W₀ after training

Precompute `W_merge = W₀ + sBA` after training. By distributivity `W_merge x = W₀x + sB(Ax)`. The merged layer needs one linear transformation. Floating-point rounding can introduce tiny differences.

But not every setting allows merging — quantisation, dynamic routing, or serving several adapters at once usually keep W₀ and A, B separate.

### Switching: one base, several adapters

If not merged, W₀ is stored once and each task keeps its own tiny A, B. Switching tasks means swapping A and B.

But “switching” requires something to tell the system which task is current — the model does not automatically know which adapter to load just because several are stored.

## 6. Which layers should LoRA go on?

PDF page 55 highlights attention and page 56 emphasises the feed-forward network (FFN). Attention gathers information across positions while the FFN transforms features at each position. Both modules contain linear layers that can take adapters.

- **Placement.** Compare adapting Q and V alone with including FFN projections too. Sum parameter counts per layer because shapes can differ.
- **Rank.** Fix data, target layers and evaluation tasks before varying r. Track quality, peak memory and training time. Changing both placement and rank makes the cause of any gain harder to identify.

Do not treat “Q/V only is always best” or “LoRA necessarily matches full fine-tuning” as conclusions. Fewer parameters means a stronger constraint, and whether the constraint is enough has to be evaluated on the task’s validation set.

## Check your understanding

<details><summary>How can 8 parameters change a matrix with 16 entries?</summary><p>The entries share A and B. In section 4 the second column must be the negative of the first because A is [1, −1, 0, 0].</p></details>
<details><summary>Does zero change on one input imply B is zero?</summary><p>No. Whenever Ax = 0, B(Ax) vanishes even for nonzero B.</p></details>

<details><summary>Does LoRA skip backpropagation?</summary><p>No. Backpropagation still runs to compute the adapter gradients. Freezing the base weights only means they are not updated; the forward pass and the necessary gradient computation do not go away.</p></details>
<details><summary>Is LoRA a training stage or a different objective?</summary><p>It is mainly a parameterisation and update scheme. It can be combined with objectives such as SFT, and is not an alternative to “supervised fine-tuning”.</p></details>
<details><summary>Does a large enough r reproduce full fine-tuning?</summary><p>Once r reaches the smaller input or output dimension, BA can represent any update to this layer. Optimising A and B still differs from optimising W directly, and other frozen layers stay fixed.</p></details>
<details><summary>Parameters at 1/256 — is memory also 1/256?</summary><p>No. W₀ and necessary activations still require memory. Most savings come from gradients and optimiser state.</p></details>
