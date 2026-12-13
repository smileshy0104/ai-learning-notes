---
slug: components
title: "Core Transformer components"
collection: cme295
lecture: 1
lang: en
description: "Follow one token through an encoder layer, work out multi-head attention, residuals, LayerNorm and the FFN, then compare dropout and label smoothing."
order: 80
kind: lesson
status: published
tags: ["FFN", "LayerNorm", "Dropout"]
---

<section id="components">
<div class="tag">Lecture 1 · Transformer architecture · PDF pages 68–78 and 100–104</div>

<p><strong>Once we have the attention output, what else happens before the next layer?</strong> Attention lets “bear” read information from other positions. The model still needs to combine that information with the original representation of “bear” and process the features in that row.</p>
<p>Look at one <strong>encoder</strong> layer in the original Transformer. It contains two computations called sublayers. Each has a path around it that adds the input back. Add means elementwise addition and Norm means normalisation.</p>
<div class="net-flow" aria-label="Two residual additions and normalisations in an original encoder layer">
<div><strong>Before the first layer</strong><span>Token embeddings + position encodings → X</span></div>
<small>↓　Multi-head self-attention exchanges information across positions</small>
<div><strong>First Add &amp; Norm</strong><span>Y = LayerNorm(X + Attention(X))</span></div>
<small>↓　The feed-forward network processes each row separately</small>
<div><strong>Second Add &amp; Norm</strong><span>Output = LayerNorm(Y + FFN(Y))</span></div>
</div>
<p>Take the two tokens 熊 / 读 (bear / reads) and follow the row for bear. The sequence length is n = 2 and each row has d = 2 components, where d also goes by d_model. Both input and output have shape <strong>2 × 2</strong>. We use hand-picked numbers with dropout off and ignore rounding in the main example. Each switch changes only its local comparison.</p>

<h2 id="part-2">1. Position encodings: where does the bear appear?</h2>
<p>“Children hug bears” and “bears hug children” mean different things. Without position information, if every position can read every other one, swapping children and bears simply swaps their corresponding output rows. The word hug still sees the same set of keys and values. This calculation cannot tell which noun is on the left. When reordering the inputs reorders the outputs in the same way, we call it <strong>permutation equivariance</strong>.</p>
<p>Page 68 gives each position a vector. Keep the vector [1, −1] for bear fixed and change its position. Positions start at 0. Add the two vectors component by component.</p>
<div class="switch net-demo">
<input type="radio" name="position" id="pos-first" checked>
<input type="radio" name="position" id="pos-next">
<div class="controls" role="group" aria-label="Move the bear"><label for="pos-first">Position 0 · main</label><label for="pos-next">Position 1 · compare</label></div>
<div class="panel"><div class="math">Position [sin(0), cos(0)] = [0, 1]<br>[1, −1] + [0, 1] = <strong>[1, 0]</strong></div></div>
<div class="panel"><div class="math">Position [sin(1), cos(1)] ≈ [0.841, 0.540]<br>[1, −1] + [0.841, 0.540] ≈ <strong>[1.841, −0.460]</strong></div></div>
</div>
<p>The numbers change but the width stays at 2. Back in the main example, let reads have vector [0, 1] after adding position. The rows of X are now <strong>[1, 0] and [0, 1]</strong>. Subsequent layers receive the preceding layer’s output without adding this same encoding again.</p>
<details><summary>Optional · How do sin and cos encode positions?</summary>
<p>Picture a rotating clock hand. Cosine and sine give the horizontal and vertical coordinates of its tip. The original encoding stores sine then cosine in neighbouring components, using radians. Write pos for the position and number each pair of components with i starting at 0.</p>
<div class="math">Angle = pos ÷ 10000^(2i/d)<br>PE(pos, 2i) = sin(angle)<br>PE(pos, 2i+1) = cos(angle)</div>
<p>For d = 2 there is only the pair i = 0. With d = 4 the second pair i = 1 rotates more slowly, at angle pos ÷ 100. Combining multiple speeds helps distinguish positions. Our given token vectors already include the original model’s √d scaling before position is added.</p>
<p>The fixed formula works at new positions without guaranteeing understanding at arbitrary lengths. A learned position table instead trains a row per position. Modern alternatives include RoPE, which rotates queries and keys, and ALiBi, which adjusts attention scores by distance.</p>
</details>

<h2 id="part-3">2. Why read the same sequence with multiple heads?</h2>
<p>A <strong>head</strong> has its own <a href="attention.html#roles">query, key and value projections</a> and computes a weighted sum. Heads read X in parallel and compute separate weights. They can learn different patterns without anyone assigning grammar to one head and reference resolution to another.</p>
<p>Start with the weights when bear queries both positions. To isolate the effect of the weights, give both heads the same scalar values: 1 for bear and 0 for reads. Switch heads to see which row receives more attention.</p>
<div class="switch net-demo">
<input type="radio" name="heads" id="head-first" checked>
<input type="radio" name="heads" id="head-next">
<div class="controls" role="group" aria-label="Inspect each head"><label for="head-first">Head 1</label><label for="head-next">Head 2</label></div>
<div class="panel">
<div class="barrow"><span>bear</span><div class="track"><div class="fill" style="width:75%"></div></div><span>75%</span></div>
<div class="barrow"><span>reads</span><div class="track"><div class="fill" style="width:25%"></div></div><span>25%</span></div>
<div class="math">Head 1　0.75 × 1 + 0.25 × 0 = <strong>0.75</strong></div>
</div>
<div class="panel">
<div class="barrow"><span>bear</span><div class="track"><div class="fill" style="width:25%"></div></div><span>25%</span></div>
<div class="barrow"><span>reads</span><div class="track"><div class="fill" style="width:75%"></div></div><span>75%</span></div>
<div class="math">Head 2　0.25 × 1 + 0.75 × 0 = <strong>0.25</strong></div>
</div>
</div>
<p>Head 2 attends more to reads, but reads supplies a value of 0, so the result is smaller. <strong>Weights control how much we read. Values supply the content.</strong> The model uses both heads. Concatenate the results at the same position to get [0.75, 0.25], then mix them with the output matrix Wₒ.</p>
<div class="math">Wₒ = [[1, 1], [1, −3]]<br>Component 1　0.75 × 1 + 0.25 × 1 = 1<br>Component 2　0.75 × 1 + 0.25 × (−3) = 0<br>Attention output for bear = <strong>[1, 0]</strong></div>
<details><summary>Work it out · Where do 75% and 25% come from?</summary>
<p>Each key has width 1, so the scale factor is √1 = 1. Give bear a query of 1. Use ln(3) and 0 as the two keys for head 1. The dot products are [ln(3), 0]. Exponentiating gives [3, 1]. Dividing by the total 4 gives [0.75, 0.25]. Swap the keys for head 2.</p>
<p>Pages 100–101 show the concatenation. With h heads, each result is n × dᵥ. Joining columns gives n × (h × dᵥ). The output projection Wₒ has shape (h × dᵥ) × d. In the original base configuration, 8 × 64 = 512. Concatenation adds columns without lengthening the sentence.</p>
</details>

<h2 id="part-4">3. How does the FFN process each position?</h2>
<p>First follow the diagram through Add &amp; Norm. For bear, add the input [1, 0] and attention output [1, 0] to get [2, 0]. The mean is 1. The entries are 1 above and 1 below it. The normalisation in section 5 gives <strong>[1, −1] in Y</strong>.</p>
<p>The <strong>feed-forward network (FFN)</strong> takes this row. Attention has brought in information from other positions. The FFN combines components within the row. All positions in this layer share the same two weight matrices and can run in parallel.</p>
<div class="net-flow">
<div><strong>Input · 1 × 2</strong><span>[1, −1]</span></div>
<small>↓　Multiply by W₁ to expand each row to width 4</small>
<div><strong>Intermediate result · 1 × 4</strong><span>[1, −1, 0, −2]</span></div>
<small>↓　ReLU sets negative entries to 0, giving [1, 0, 0, 0]</small>
<div><strong>Multiply by W₂ to return to 1 × 2</strong><span>FFN output [1, 2]</span></div>
</div>
<details><summary>Expand the matrices · Where did the 4 entries come from?</summary>
<p>Set both biases b₁ and b₂ to 0. The intermediate width d_ff is 4 here. Each output component is a dot product of the input with one column of weights.</p>
<div class="math">FFN(y) = ReLU(yW₁ + b₁)W₂ + b₂<br>W₁ (2 × 4)<br>[ 1, 0, 1, −1 ]<br>[ 0, 1, 1,　1 ]<br>W₂ (4 × 2)<br>[ 1, 2 ]<br>[ 0, 1 ]<br>[ 1, 0 ]<br>[−1, 1 ]</div>
<p>Column 4 gives 1 × (−1) + (−1) × 1 = −2. Only the first entry remains 1 after <a href="basics.html#part-6">ReLU</a>, so multiplying by W₂ selects its first row [1, 2]. Without the nonlinearity the two linear transformations could collapse into one.</p>
</details>

<h2 id="part-5">4. Why does a residual connection add the input back?</h2>
<p>A sublayer can learn a correction or addition. A <strong>residual connection</strong> carries the input around the sublayer and adds it to the result component by component. For the second Add, the shortcut carries the FFN input Y.</p>
<div class="switch net-demo">
<input type="radio" name="residual" id="res-on" checked>
<input type="radio" name="residual" id="res-off">
<div class="controls" role="group" aria-label="Compare residual paths"><label for="res-on">Add the input</label><label for="res-off">No shortcut</label></div>
<div class="panel">
<svg viewBox="0 0 320 126" role="img" aria-label="The upper path carries the input directly to the plus sign. The lower path goes through the FFN. Adding gives [2, 1]." style="display:block;width:100%;max-width:480px;margin:auto">
<g fill="none" stroke="var(--accent)" stroke-width="2"><path d="M36 64 H66 V25 H244 V49 M66 64 V99 H105 M203 99 H244 V79 M259 64 H276"/><path d="M239 43 L244 49 L249 43 M99 94 L105 99 L99 104 M239 85 L244 79 L249 85 M270 59 L276 64 L270 69"/></g>
<rect x="105" y="82" width="98" height="34" rx="6" fill="var(--selected)"/><circle cx="244" cy="64" r="15" fill="var(--soft)" stroke="var(--accent)"/>
<g fill="var(--ink)" text-anchor="middle" font-size="14"><text x="25" y="54">[1, −1]</text><text x="154" y="17">[1, −1]</text><text x="154" y="104">FFN → [1, 2]</text><text x="244" y="69">+</text><text x="297" y="69">[2, 1]</text></g>
</svg>
<div class="math">[1, −1] + [1, 2] = <strong>[2, 1]</strong><br>After normalisation ≈ [1, −1]</div></div>
<div class="panel">
<svg viewBox="0 0 320 126" role="img" aria-label="Without the shortcut the input passes only through the FFN, producing [1, 2]." style="display:block;width:100%;max-width:480px;margin:auto">
<path d="M49 64 H105 M99 58 L105 64 L99 70 M203 64 H271 M265 58 L271 64 L265 70" fill="none" stroke="var(--accent)" stroke-width="2"/>
<rect x="105" y="47" width="98" height="34" rx="6" fill="var(--selected)"/>
<g fill="var(--ink)" text-anchor="middle" font-size="14"><text x="25" y="69">[1, −1]</text><text x="154" y="69">FFN</text><text x="297" y="69">[1, 2]</text></g>
</svg>
<div class="math">FFN alone <strong>[1, 2]</strong><br>After normalisation ≈ [−1, 1]</div></div>
</div>
<p>If the FFN outputs zeros, the addition still returns Y. The shortcut also gives gradients a route around the sublayer. The following normalisation and subsequent layers can still change the result.</p>
<details><summary>Quick check · Why not add the input halfway through the FFN?</summary><p>The intermediate row has 4 columns and the shortcut has only 2. The second matrix restores width 2 so we can add matching components.</p></details>

<h2 id="part-6">5. Which numbers does LayerNorm average?</h2>
<p><strong>Stay within one row.</strong> Layer normalisation (LayerNorm) helps stabilise the scale of the features at each position. For [2, 1], the row for reads contributes nothing to these statistics.</p>
<ol>
<li>Find the mean μ = (2 + 1) ÷ 2 = 1.5. Subtract it to get [0.5, −0.5].</li>
<li>Average the squared deviations to get the variance, (0.5² + (−0.5)²) ÷ 2 = 0.25. Its square root is the standard deviation, 0.5.</li>
<li>Divide the deviations by the standard deviation to get [1, −1]. Implementations add a tiny ε to the variance to avoid division by 0 when every entry is identical.</li>
</ol>
<div class="math">LayerNorm(x) = γ × (x − μ) ÷ √(variance + ε) + β</div>
<p>Each component has a learnable scale γ and shift β. For both applications we use γ = [1, 1], β = [0, 0] and neglect the tiny ε. Actual outputs need not have mean 0 or variance 1. LayerNorm allows negative values. Softmax instead turns a row into probabilities.</p>
<details><summary>Why did both normalisations give [1, −1]?</summary>
<p>With just two components, subtracting the mean leaves deviations of equal magnitude and opposite sign. Ignoring ε with the default scale and shift, we get [1, −1] whenever the first entry is larger. This limitation of the two-dimensional example tells us little about the usefulness of the FFN.</p>
<p>The lecture uses the original <strong>Post-Norm</strong> order, LayerNorm(x + f(x)). A common modern alternative, <strong>Pre-Norm</strong>, computes x + f(LayerNorm(x)). Here f is attention or the FFN and we omit dropout. Pre-Norm normalises the sublayer input while the shortcut still carries x.</p>
</details>

<h2 id="part-7">6. Does a longer sentence need more weights?</h2>
<p>The layer reuses the same matrices at every position. More words increase computation and intermediate storage without requiring new attention or FFN weights. Count just these matrices, ignoring biases and normalisation.</p>
<div class="table-wrap"><table class="component-table"><caption>Each of Q, K and V has width d across all heads</caption><thead><tr><th scope="col">Matrices</th><th scope="col">Here d = 2, d_ff = 4</th><th scope="col">If d_ff = 4d</th></tr></thead><tbody>
<tr><th scope="row">Q, K, V, output</th><td>4 × 2 × 2 = 16</td><td>4d²</td></tr>
<tr><th scope="row">Two FFN matrices</th><td>2 × 4 + 4 × 2 = 16</td><td>8d²</td></tr>
<tr><th scope="row">Layer total</th><td>32</td><td>12d²</td></tr>
</tbody></table></div>
<p>Our FFN expands to 2d, giving each part half the parameters. Expanding to 4d makes the FFN share 8/12 = 2/3. At fixed total width, splitting into more heads need not add parameters.</p>
<details><summary>Optional · How do we estimate 175B?</summary>
<p>Use a GPT-3-sized configuration for a rough count, with B meaning billion. Assume d = 12288, 96 layers, 50257 vocabulary entries and shared input and output embeddings.</p>
<div class="math">Per layer　12 × 12288² ≈ 1.81B<br>96 layers　96 × 12 × 12288² ≈ 173.95B<br>Embeddings　50257 × 12288 ≈ 0.62B<br>Add before rounding　about 174.56B</div>
<p>This counts the main matrices and omits smaller items such as the position table. Cross-attention, shared keys and values across heads or a gated FFN would change the count.</p>
</details>

<h2 id="part-8">7. Which values does dropout temporarily switch off?</h2>
<p>Our encoder layer is complete. The final two techniques concern training. <strong>Dropout</strong> temporarily sets some intermediate values (activations) to 0 at random. This can reduce reliance on a fixed combination of features. The weights themselves remain intact.</p>
<p>Use inverted dropout with a drop probability p = 0.5 per component. During training, multiply retained values by 1 ÷ (1 − p) = 2. Compare two draws with ordinary inference.</p>
<div class="switch net-demo">
<input type="radio" name="drop" id="drop-first" checked>
<input type="radio" name="drop" id="drop-next">
<input type="radio" name="drop" id="drop-eval">
<div class="controls" role="group" aria-label="Select a training draw or inference"><label for="drop-first">Train A</label><label for="drop-next">Train B</label><label for="drop-eval">Inference</label></div>
<div class="panel"><div class="math">Input [1.2, −0.5, 0.8, 2.0]<br>Keep [1, 0, 1, 0]<br>Output <strong>[2.4, 0, 1.6, 0]</strong></div></div>
<div class="panel"><div class="math">Input [1.2, −0.5, 0.8, 2.0]<br>Keep [0, 1, 1, 1]<br>Output <strong>[0, −1.0, 1.6, 4.0]</strong></div></div>
<div class="panel"><div class="math">Input [1.2, −0.5, 0.8, 2.0]<br>No sampling or scaling<br>Output <strong>[1.2, −0.5, 0.8, 2.0]</strong></div></div>
</div>
<p>A half chance of dropping each entry need not drop exactly half each time. The first entry has expected value 0.5 × 0 + 0.5 × 2.4 = 1.2. This explains the scaling. Use evaluation mode for ordinary evaluation and inference. The <a href="mask.html">causal mask</a> on page 75 serves another purpose: hiding future positions according to their order.</p>

<h2 id="part-9">8. Label smoothing: why does loss change for a fixed prediction?</h2>
<p>Reuse the <a href="basics.html#part-8">four-word example</a>. Hold the predicted probabilities for cute, soft, reading and is at [0.3125, 0.3489, 0.1433, 0.1953]. The text says cute. Label smoothing changes the <strong>target distribution used for scoring</strong> so that training no longer asks for all probability to go to one word.</p>
<p>Page 78 mixes the original target with another distribution u. Set the smoothing amount ε = 0.1. Keep 90% of the original target and distribute 10% according to u. Compare sharing it among all 4 words with sharing it among the other 3.</p>
<div class="switch net-demo">
<input type="radio" name="smooth" id="smooth-off" checked>
<input type="radio" name="smooth" id="smooth-all">
<input type="radio" name="smooth" id="smooth-other">
<div class="controls" role="group" aria-label="Choose a target distribution"><label for="smooth-off">Hard target</label><label for="smooth-all">All words</label><label for="smooth-other">Others only</label></div>
<div class="panel"><p>The correct word receives all the target probability.</p><div class="math">Target [1, 0, 0, 0]<br>Cross-entropy ≈ <strong>1.163</strong><br>Score gradient for cute = 0.3125 − 1 = −0.6875</div></div>
<div class="panel"><p>Each word receives 0.1 ÷ 4 = 0.025, including the correct word.</p><div class="math">Target [0.925, 0.025, 0.025, 0.025]<br>Cross-entropy ≈ <strong>1.192</strong><br>Score gradient for cute = 0.3125 − 0.925 = −0.6125</div></div>
<div class="panel"><p>Only the other words share 0.1. We use the exact 0.1 ÷ 3 for each.</p><div class="math">Target ≈ [0.9, 0.0333, 0.0333, 0.0333]<br>Cross-entropy ≈ <strong>1.201</strong><br>Score gradient for cute = 0.3125 − 0.9 = −0.5875</div></div>
</div>
<details><summary>Work it out · Why do all words matter with a soft target?</summary>
<p>Cross-entropy weights each negative log probability by its target value. For the uniform mixture over all words, using ln for the natural logarithm, we obtain:</p>
<div class="math">−0.925 × ln(0.3125)<br>−0.025 × ln(0.3489)<br>−0.025 × ln(0.1433)<br>−0.025 × ln(0.1953) ≈ 1.192</div>
<p>With softmax and cross-entropy each score gradient is its predicted probability minus its target. Here the correct word’s gradient remains negative, encouraging a higher score with a smaller push. Losses measured against different targets cannot directly rank models.</p>
</details>
<p>Uniform smoothing cannot tell which alternative is more plausible. Distillation can use a teacher model to give an uneven target. Dropout changes activations, label smoothing changes training targets and weight decay changes parameter updates.</p>
<p><strong>Back to the diagram.</strong> Attention reads across positions, the FFN processes each row and both Add &amp; Norm steps preserve row count and width. Next see <a href="architecture.html#part-2">how encoders and decoders combine these sublayers</a>.</p>
<p class="source">Lecture 1 PDF pages 68–72 introduce positions and architecture, 73–78 cover residuals, normalisation, masking and training techniques, and 100–104 show multi-head attention and the encoder, counting the cover as page 1. The worked numbers, parameter estimates, modern variants and smoothing comparisons are supplementary examples, independent of real model outputs.</p>
</section>
