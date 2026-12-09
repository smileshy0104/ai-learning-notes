---
slug: l3-lora
title: "LoRA: learning a weight increment with small matrices"
collection: cme295
lecture: 3
lang: en
description: Start from "fine-tuning only adjusts a direction"; use matrix shapes, parameter counts and a d=4 hand calculation to understand Low-Rank Adaptation, separating frozen base weights from waived training costs.
order: 50
kind: lesson
status: published
tags: [LoRA, PEFT, Low rank]
---

## 1. Why not update every parameter each time?

PDF pages 53–56. First, a scene: you have a 7B model and want to fine-tune it for legal Q&A.

Full-parameter fine-tuning means storing gradients and optimiser state for every parameter, which costs several times the parameter memory. But think about it from another angle: **the base model already knows the language; fine-tuning only adjusts a direction, it does not rewrite.** If only a direction is being adjusted, the change ΔW does not need to be arbitrary — it can be approximated by a “low-rank” matrix. That is the starting point of LoRA (Low-Rank Adaptation).

**One simplification to correct:** LoRA does not compress the trained W₀ into two small matrices and throw W₀ away. The usual recipe **keeps W₀ frozen** and trains two new matrices A and B, adding their product back as the change.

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

<div class="flow"><span class="chip">x</span><span class="arrow">→ frozen W₀ →</span><span class="chip">base output</span><span class="arrow">＋</span><span class="chip">x → A squeezes to r dims → B expands back to d_out dims → increment output</span></div>

## 3. How many fewer parameters, exactly?

One 4096×4096 matrix, r = 8:

```text
full matrix: 4096² = 16,777,216
LoRA:        8×4096 + 4096×8 = 65,536
ratio:       65,536 / 16,777,216 ≈ 0.39%, about 1/256
```

But be clear about **what is saved and what is not**:

| | full fine-tuning | LoRA | saved? |
| --- | --- | --- | --- |
| trainable parameters | all | only A, B | yes (≈1/256) |
| gradients | one per parameter | only for A, B | yes |
| optimiser state | one or two per parameter | only for A, B | yes |
| storage of W₀ | needed | needed | **no** |
| activations for forward/backward | needed | needed (plus the A, B path) | **no** |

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

Look at the A·x step: it squeezes the 4-dim input into **one number**. So whatever the input, the increment always points along the single direction B — that is what “rank 1” means. The larger r, the more directions can be squeezed out and the freer the change.

## 5. Initialisation, merging, switching tasks

### Initialisation: start from zero increment

The usual choice is **A random, B zero**. At the start of training s·B·A = 0, so the model behaves exactly like the base, and the change grows gradually.

If **both** A and B are zero-initialised, the gradient of their product is also zero at the start — neither side knows which way to move, and training stalls.

### Merging: fold it back into W₀ after training

Once training is done, compute s·B·A and add it straight into W₀ to get a new matrix. Inference then costs nothing extra and looks exactly like a plain model.

But not every setting allows merging — quantisation, dynamic routing, or serving several adapters at once usually keep W₀ and A, B separate.

### Switching: one base, several adapters

If not merged, W₀ is stored once and each task keeps its own tiny A, B. Switching tasks means swapping A and B.

But “switching” requires something to tell the system which task is current — the model does not automatically know which adapter to load just because several are stored.

## 6. Which layers should LoRA go on?

The original LoRA paper only experimented on the Q and V attention projections; later practice added FFN and other linear layers too. Two judgements:

- **How many layers:** on a tight budget, Q/V only; with more budget, add more layers. More layers means more trainable parameters and closer to full fine-tuning.
- **How large r:** simple tasks use small r (8, 16), complex tasks larger r (64, 128). Start small and let the validation set decide.

Do not treat “Q/V only is always best” or “LoRA necessarily matches full fine-tuning” as conclusions. Fewer parameters means a stronger constraint, and whether the constraint is enough has to be evaluated on the task’s validation set.

## Check your understanding

<details><summary>Does LoRA skip backpropagation?</summary><p>No. Backpropagation still runs to compute the adapter gradients. Freezing the base weights only means they are not updated; the forward pass and the necessary gradient computation do not go away.</p></details>
<details><summary>Is LoRA a training stage or a different objective?</summary><p>It is mainly a parameterisation and update scheme. It can be combined with objectives such as SFT, and is not an alternative to “supervised fine-tuning”.</p></details>
<details><summary>As r grows, what does LoRA approach?</summary><p>Full fine-tuning. When r equals d_in, B·A can represent any d_out×d_in matrix and the constraint disappears. Small r is both why parameters are saved and where the constraint comes from.</p></details>
<details><summary>Parameters at 1/256 — is memory also 1/256?</summary><p>No. Storage of W₀ and the forward/backward activations are not saved; what is saved is the trainable parameters, gradients and optimiser state.</p></details>
