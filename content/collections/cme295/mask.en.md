---
slug: mask
title: "Causal masking"
collection: cme295
lecture: 1
lang: en
description: "Read a triangular mask one row at a time, compute masked attention by hand and see why training can run in parallel."
order: 100
kind: lesson
status: published
tags: ["Mask", "Causal"]
---

<section id="mask" class="switch">
<div class="tag">Lecture 1 · Decoder self-attention · PDF page 75</div>

<p><strong>How would you complete “I like ___”?</strong> Bears, cats and music all make sense. Now imagine seeing the full sentence “I like bears.” and being asked what follows “like”. You could simply look one word to the right.</p>
<p>The computer really does have the full sentence during training. We want the model to predict the next token (a unit of text) from the prefix. Think of a <strong>causal mask</strong> as a separate sheet of paper for each position, covering everything to its right. “Causal” means information can come only from the past and present.</p>

<h2 id="next-token">Why can a position see itself without seeing the answer?</h2>
<p>Suppose we split the sentence into 4 tokens and append an end marker [EOS]. Offset two copies of the text by one position to pair inputs with targets. The tokenisation, scores and vectors here are synthetic teaching examples.</p>
<div class="mask-pairs" role="group" aria-label="Each input is paired with its next token. Position 2 reads like and predicts bears.">
<div><span>Position 1</span><strong>I</strong>↓<b>like</b></div>
<div class="mask-focus"><span>Position 2</span><strong>like</strong>↓<b>bears</b></div>
<div><span>Position 3</span><strong>bears</strong>↓<b>.</b></div>
<div><span>Position 4</span><strong>.</strong>↓<b>[EOS]</b></div>
</div>
<p>Read each column downwards. <strong>The top word is the current input and the bottom word is the next token to predict.</strong> Position 2 has already read “like” and must predict “bears” at position 3. It can read itself. We use “bears” to check this prediction and keep it hidden from this row.</p>

<h2 id="read-the-mask">Read the triangle one row at a time</h2>
<p>In <a href="attention.html">self-attention</a>, each position queries the sequence for information. <strong>Pick a row to see who is asking, then read across to see which columns it can use.</strong> Switch from “like” to “bears”. When does column 3 change from hidden to readable?</p>
<input type="radio" name="mask-pos" id="mask-1">
<input type="radio" name="mask-pos" id="mask-2" checked>
<input type="radio" name="mask-pos" id="mask-3">
<input type="radio" name="mask-pos" id="mask-4">
<div class="controls" role="group" aria-label="Pick a query position"><label for="mask-1">1 · I</label><label for="mask-2">2 · like</label><label for="mask-3">3 · bears</label><label for="mask-4">4 · .</label></div>
<div class="table-wrap"><table class="mask"><caption>The middle 4 columns show visibility. The last column gives the target.</caption>
<thead><tr><th scope="col">At</th><th scope="col">I</th><th scope="col">like</th><th scope="col">bears</th><th scope="col">.</th><th scope="col">Target</th></tr></thead>
<tbody>
<tr><th scope="row">I</th><td class="allowed">read</td><td class="blocked">hidden</td><td class="blocked">hidden</td><td class="blocked">hidden</td><td>like</td></tr>
<tr><th scope="row">like</th><td class="allowed">read</td><td class="allowed">read</td><td class="blocked">hidden</td><td class="blocked">hidden</td><td>bears</td></tr>
<tr><th scope="row">bears</th><td class="allowed">read</td><td class="allowed">read</td><td class="allowed">read</td><td class="blocked">hidden</td><td>.</td></tr>
<tr><th scope="row">.</th><td class="allowed">read</td><td class="allowed">read</td><td class="allowed">read</td><td class="allowed">read</td><td>[EOS]</td></tr>
</tbody></table></div>
<p class="mask-desc desc-1"><strong>I → predict “like”</strong><br>Row 1 can read only column 1, even if other words would earn high matching scores.</p>
<p class="mask-desc desc-2"><strong>I / like → predict “bears”</strong><br>Row 2 can read the first 2 columns. The full sentence contains “bears”, but this row cannot see it yet.</p>
<p class="mask-desc desc-3"><strong>I / like / bears → predict “.”</strong><br>Row 3 can read the first 3 columns. “Bears” is now an input and the full stop is the new target.</p>
<p class="mask-desc desc-4"><strong>I / like / bears / . → predict [EOS]</strong><br>Row 4 can read all 4 columns. In this example the end marker follows the full stop and appears only as a target.</p>
<p>Let i be the row and j the column. <strong>Read if j ≤ i and hide if j &gt; i.</strong> The diagonal is the present, the lower left is the past and the upper right is the future. Each successive row can see one more position, forming the lower triangle on the slide.</p>

<p>What does “look only to the left” mean? From the <strong>target</strong> “bears”, the words to the left are “I like”. From the <strong>input position</strong> “like”, that same prefix includes the current word.</p>

<h2 id="masked-softmax">Why use −∞ instead of 0?</h2>
<p>Visibility tells us which positions may contribute. <strong>Attention weights</strong> determine how much they contribute. Focus on “like”. Suppose its matching scores for “I”, “like”, “bears” and “.” are <strong>[0, 1, 3, 0]</strong>. We deliberately give the future word “bears” the highest score to test the mask.</p>
<p>Mask the scores <strong>before</strong> applying <a href="basics.html#part-7">softmax</a>. Softmax applies the exponential function exp to each score and divides by the row’s sum of exponentials. The key is that <strong>exp(0) = 1</strong>. A score of 0 still takes a share. Setting a score to negative infinity (−∞) makes its exponential 0.</p>
<div class="mask-comparison"><table><caption>Three treatments of the same row. Entries are attention weights.</caption>
<thead><tr><th scope="col">Treatment</th><th scope="col">I</th><th scope="col">like</th><th scope="col">bears</th><th scope="col">.</th></tr></thead>
<tbody>
<tr><th scope="row">No mask</th><td>4.0%</td><td>11.0%</td><td>81.0%</td><td>4.0%</td></tr>
<tr><th scope="row">Future = 0</th><td>17.5%</td><td>47.5%</td><td>17.5%</td><td>17.5%</td></tr>
<tr class="selected"><th scope="row">Future = −∞</th><td>26.9%</td><td>73.1%</td><td>0%</td><td>0%</td></tr>
</tbody></table></div>
<div class="math">① Hide the future　[0, 1, 3, 0] → [0, 1, −∞, −∞]<br>② Exponentiate　≈ [1, 2.718, 0, 0], sum ≈ 3.718<br>③ Divide by the sum　≈ [0.269, 0.731, 0, 0]</div>
<p>Now add the contents of each position (its value V) using these weights. Row 2 gives approximately <strong>0.269 × V₁ + 0.731 × V₂</strong>. The last two coefficients are 0, so neither “bears” nor the full stop contributes.</p>
<p class="def"><strong>With zero attention on “bears”, can the model still predict “bears”?</strong> Yes. This softmax distributes attention over input positions. A separate softmax at the output assigns probabilities across the vocabulary. The model can read just “I like” and still select “bears” from its vocabulary.</p>
<details><summary>Optional · How do we write all 4 rows as matrices?</summary>
<p>Consider one attention head with 2 numbers per query Q and key K. Each row of Q describes what to look for. Each row of K describes what can match. Transpose K (swap rows and columns) to compute a score for every pair of positions.</p>
<div class="math">Scores S = QKᵀ / √2, shape (4, 2) × (2, 4) → (4, 4)<br>Additive mask M also has shape (4, 4). Add 0 where visible and −∞ in the future.<br>Weights A = softmax(S + M), normalising each row separately<br>With V of shape (4, 2), the output AV has shape (4, 2)</div>
<p>Check row 2 of M, which is [0, 0, −∞, −∞]. <strong>Adding 0</strong> preserves the first two scores. Adding −∞ to the last two gives the worked example above.</p>
</details>

<h2 id="parallel-training">Why can training run in parallel while generation waits?</h2>
<p><strong>In training, the text supplies the next input.</strong> Even if row 2 guesses “cats”, row 3 receives “bears” from the original sentence. Using the actual prefix this way is called <a href="l3-pretraining.html">teacher forcing</a>. All 4 rows of a layer can run together, each respecting its own visibility boundary.</p>
<p><strong>In free generation, the next step uses the token actually chosen.</strong> If the model selects “cats”, the next prefix is “I like cats”. Until that choice is made, the next input is unknown. We can process the existing prompt in parallel, then ordinary autoregressive generation continues one token at a time.</p>
<details><summary>Why mask every decoder self-attention layer?</summary><p>If “I” reads “bears” in the first layer, its new representation could carry information about “bears”. In the next layer “like” could indirectly see the answer even if it reads only “I” and “like”. Every layer must preserve the boundary.</p></details>
<details><summary>How do causal, padding and loss masks differ?</summary><p>A causal mask hides future positions. A padding mask lets attention ignore filler positions added to match lengths. A <a href="l3-sft.html">loss mask</a> determines which predictions count towards the training loss. For example, the answer can attend to the question even when only answer tokens are scored.</p></details>
<details><summary>Check yourself · If “I like bears.” becomes “I like cats.”, does row 2 change?</summary><p>With unchanged token boundaries and parameters and randomness disabled, row 2 still sees “I like”. Its probability distribution stays the same. The target changes from “bears” to “cats”, so the loss may differ. The visible text first changes at row 3.</p></details>
<p class="source">Based on Lecture 1, PDF page 75 (cover counted as page 1), and the closing discussion of triangular masks and softmax. The alignment diagram, numerical comparison and self-check are supplementary.</p>
</section>
