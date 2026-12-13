---
slug: basics
title: "The basic toolbox: how a model learns"
collection: cme295
lecture: 1
lang: en
description: "Follow a teddy bear example from scoring words and measuring loss to adjusting a weight and making a fresh prediction."
order: 20
kind: lesson
status: published
tags: ["Forward pass", "Gradient", "Loss"]
---

<section id="basics" class="switch">
<div class="tag">Lecture 1 supplement · Machine learning basics</div>
<p><strong>“The teddy bear is ___.” What would you put in the blank?</strong> Both “soft” and “cute” make sense. Suppose the training text says “The teddy bear is cute.” We show the model “The teddy bear is” and keep the next word, “cute”, as the <strong>target</strong> to check against. The input and its target form one training example.</p>
<p>The model initially gives “soft” the highest probability. We want it to give “cute” a higher probability next time it sees this prefix. <strong>What exactly has to change inside the model?</strong></p>
<div class="learning-steps">
<a href="#inputs"><strong>① Read the input</strong>Which numbers persist?<span>1–2 · Vectors and weights</span></a>
<a href="#prediction"><strong>② Predict and score</strong>Can a wrong guess improve?<span>3–7 · Probability and loss</span></a>
<a href="#update"><strong>③ Adjust weights</strong>Which way should a weight move?<span>8–10 · Gradients and updates</span></a>
<a href="#practice"><strong>④ Try new examples</strong>Does it work on a new sentence?<span>11–14 · Generalisation</span></a>
</div>
<p><strong>On your first pass, follow “cute”.</strong> Find its probability, score the prediction against the text, then change one weight and see how much the probability rises. After concept 10 you can <a href="#part-16">compare the updates</a>. Curious how an assistant checks stock? Try the <a href="#applications">agent example at the end</a>.</p>
<p class="def"><strong>This is a worked teaching example.</strong> A token is a unit of text that the model predicts. Assume a vocabulary of 4 tokens, “cute”, “soft”, “reading” and “is”, in that order. The tokenisation, weights, vectors and predictions are synthetic. We round only for display. The symbol ≈ means approximately equal.</p>

<h2 id="inputs">1. Read the input and the weights</h2>
<p>Start with how the model turns text into vectors. Then see how it uses the prefix to score candidate words. Once you can calculate the score for “cute”, move on and save the expandable derivations for later.</p>
<h3 id="part-2">Concept 1: tensors, vectors, matrices and shapes</h3>
<p id="vector-components"><strong>What does each number in a vector do?</strong> Suppose an apple and a banana both score 0.8 for sweetness. Sweetness alone tells us nothing about their difference in texture. Add a score for firmness and we can tell them apart.</p>
<div class="math">Illustrative scores in the order [sweetness, firmness]<br>Apple　[0.8, 0.9]　　Banana　[0.8, 0.2]<br>The first numbers match. The second tells us the apple is firmer.</div>
<p>An ordered list of numbers is a <strong>vector</strong>. Each number is a <strong>component</strong>. We use 2 components per fruit, so each vector is 2-dimensional. Components let us retain different pieces of information and combine them as needed later.</p>
<h4 id="initial-embedding">How do we look up an initial embedding?</h4>
<p>We built the fruit vectors by rating sweetness and firmness. What numbers could represent “The teddy bear” and “is”? The model keeps a row of learnable numbers for each token in its vocabulary. Together these rows form the <strong>embedding table</strong>, E.</p>
<p>Suppose our tokenizer splits “The teddy bear is” into two tokens, “The teddy bear” and “is”, and finds their IDs in the vocabulary. <strong>The ID tells the model which row to fetch. The vector it retrieves is the token’s initial embedding.</strong> The size of the ID tells us nothing about meaning. We use it to select a row without multiplying by it.</p>
<div class="table-wrap"><table class="component-table"><caption>Toy example · Three rows from E, with their values in the last column</caption><thead><tr><th scope="col">ID</th><th scope="col">Token</th><th scope="col">Initial embedding</th></tr></thead><tbody>
<tr><th scope="row">0</th><td>is</td><td>[0.2, −0.2]</td></tr>
<tr><th scope="row">1</th><td>The kitten</td><td>[0.8, 0.2]</td></tr>
<tr><th scope="row">2</th><td>The teddy bear</td><td>[0.8, −0.4]</td></tr>
</tbody></table></div>
<p><strong>Try the lookup.</strong> The IDs for “The teddy bear is” are [2, 0]. Numbering starts at 0, so E[2] selects the row labelled 2. Stack the two vectors in the order the tokens occur.</p>
<div class="math">Position 1　The teddy bear → E[2] = [0.8, −0.4]<br>Position 2　is → E[0] = [0.2, −0.2]</div>
<p><strong>Why “initial”?</strong> This is the starting point for processing this sentence, before the token incorporates information from the other words. When training from scratch, the entries typically start as small random values and change in response to prediction errors. A trained model still begins each input by looking up these learned values. See <a href="embedding.html#learning">how the table learns</a> later in the lecture.</p>
<details><summary>Try it · Which rows do we fetch for “The kitten is”?</summary>
<p>The IDs [1, 0] select E[1] and E[0] in that order. The first vector changes to [0.8, 0.2] for “The kitten”. The second remains [0.2, −0.2] for “is”. As long as the table stays fixed, the same ID retrieves the same vector.</p>
</details>
<h4 id="hidden-state">How can “is” have different hidden states?</h4>
<p>“The teddy bear is ___” and “The kitten is ___” both end with a lookup of E[0]. Scoring from the initial embedding of “is” alone would give identical predictions. How can the model tell which subject we mean?</p>
<p>The model lets the position of “is” read the preceding token and combine that information with its own to compute a new row. Now the row can change with the subject even though the last word stays the same.</p>
<p class="def"><strong>A hidden state is an intermediate vector the model computes at a particular layer and position.</strong> “Hidden” means the vector is internal to the model, between the input text and the output scores. “State” refers to the information that position carries after this layer. Each position can have its own state at every layer. Here <strong>h</strong> denotes the row used to predict the next word, the final layer’s vector at “is”.</p>
<p><strong>Where do the two numbers in h come from?</strong> Use the two rows we just looked up. For this single toy layer, average the row for “is” with the preceding row, one column at a time.</p>
<div class="math">Position 1　The teddy bear　[0.8, −0.4]<br>Position 2　is　[0.2, −0.2]<br><br>At “is”, compute both columns<br>h₁ = (0.8 + 0.2) ÷ 2 = 0.5<br>h₂ = (−0.4 + (−0.2)) ÷ 2 = −0.3<br>Together　<strong>h = [0.5, −0.3]</strong></div>
<p>Both h₁ and h₂ belong to the row for “is”. The subscripts select <strong>components</strong> within that row. Two rows of two numbers give input shape (2, 2). We use just the last position’s result, shape (1, 2), for next-word prediction.</p>
<p class="small muted">Averaging illustrates how earlier words can affect the current position. A Transformer uses <a href="attention.html#one-query">self-attention</a> to weight information from visible positions and performs other computations too. We hold h fixed in the weight update below.</p>
<p>We assigned the meanings “sweetness” and “firmness” ourselves. A model can learn to spread one feature across several components and use a single component in several features. This is a <strong>distributed representation</strong>. The number −0.3 alone cannot tell us whether it represents “soft” or “less cute”.</p>
<h4>How does the hidden state give us candidate scores?</h4>
<p>We used the input IDs to select rows from E. Now we use a separate table W to score candidate words. Each column corresponds to a candidate word and each row to a component of h. Each entry is a <strong>weight</strong> that controls how that component affects the word’s score. Start with the “cute” column.</p>
<div class="table-wrap"><table><thead><tr><th>W</th><th>cute (col 1)</th><th>soft (col 2)</th><th>reading (col 3)</th><th>is (col 4)</th></tr></thead><tbody><tr><th scope="row">row 1 (multiplied by 0.5 of h)</th><td>1.0</td><td>0.5</td><td>−0.5</td><td>0.0</td></tr><tr><th scope="row">row 2 (multiplied by −0.3 of h)</th><td>0.2</td><td>−1.0</td><td>0.3</td><td>0.1</td></tr></tbody></table></div>
<div class="math">Feature 1 × top entry　0.5 × 1.0 = 0.500<br>Feature 2 × bottom entry　(−0.3) × 0.2 = −0.060<br>Add the contributions　0.500 − 0.060 = 0.440</div>
<p>Multiplying matching entries and adding the products gives a <strong>dot product</strong>. The score for “cute” is 0.440. Use the same h for the next column. Collecting all 4 results gives the score vector z.</p>
<details id="hidden-state-check"><summary>Try it · Switch the teddy bear to a kitten. What happens to the hidden state at “is” and the prediction?</summary>
<p>Look up [0.8, 0.2] for “The kitten” and [0.2, −0.2] for “is” in the <a href="#initial-embedding">embedding table</a>. Keep the averaging rule and scoring table W fixed.</p>
<div class="math">Column 1　(0.8 + 0.2) ÷ 2 = 0.5<br>Column 2　(0.2 + (−0.2)) ÷ 2 = 0<br>At the end of “The kitten is”　h = [0.5, 0]</div>
<p>Only h₂ changes, from −0.3 to 0. See how the same W scores the two candidates.</p>
<div class="math">Originally h₂ = −0.3<br>cute　0.5 × 1.0 − 0.3 × 0.2 = 0.440<br>soft　0.5 × 0.5 + (−0.3) × (−1.0) = 0.550<br><br>With h₂ = 0, only component 1 contributes<br>cute　0.5 × 1.0 + 0 × 0.2 = 0.500<br>soft　0.5 × 0.5 + 0 × (−1.0) = 0.250</div>
<p>“Cute” takes the lead. <strong>The new subject changes the hidden state at “is” while its initial embedding stays fixed. The same scoring table can now give a different ranking.</strong> No training took place. We return to “The teddy bear is” below.</p>
</details>
<details id="component-mix"><summary>Self-attention · Why do 3 positions with 2 components each produce just 2 numbers?</summary>
<p>Take the <a href="attention.html#one-query">worked attention example</a>. Write each position’s value vector in one row, beside its attention weight. <strong>Read across a row</strong> to see which components share a weight. <strong>Read down a column</strong> and add the weighted contributions to obtain one output component.</p>
<div class="table-wrap"><table class="component-table"><thead><tr><th scope="col">Position</th><th scope="col">Weight</th><th scope="col">Component 1</th><th scope="col">Component 2</th></tr></thead><tbody>
<tr><th scope="row">teddy bear</th><td>0.4011</td><td>1</td><td>0</td></tr>
<tr><th scope="row">cute</th><td>0.1978</td><td>0</td><td>2</td></tr>
<tr><th scope="row">reading</th><td>0.4011</td><td>1</td><td>1</td></tr>
<tr class="selected"><th scope="row" colspan="2">Weighted sums</th><td>≈ 0.802</td><td>≈ 0.797</td></tr>
</tbody></table></div>
<div class="math">Component 1　0.4011 × 1 + 0.1978 × 0 + 0.4011 × 1 ≈ 0.802<br>Component 2　0.4011 × 0 + 0.1978 × 2 + 0.4011 × 1 ≈ 0.797</div>
<p>One query uses 3 weights to combine 3 rows and keeps the 2 value columns. The shapes are (1, 3) × (3, 2) → (1, 2). An extra position would need another weight. As long as each position supplies 2 components, the result still has 2 numbers.</p>
</details>
<p class="def"><strong>How do you read a shape?</strong> A single number like 0.440 is a scalar, a list like h is a vector, and a two-dimensional table like W is a matrix. All are tensors. Shape records the length of each axis. We lay h out in 1 row and 2 columns, written (1, 2). Here square brackets hold values and parentheses describe shapes.</p>
<h4 id="matrix-shape">How do two components give four scores?</h4>
<p>Start with one cell of the result. The first cell holds <strong>the score for “cute” given this input</strong>. Take the whole row of h and the whole column of W for “cute”. Multiply each component by its own weight, then add the two contributions to get one score.</p>
<div class="math">Pair 1　0.5 × 1.0 = 0.500<br>Pair 2　(−0.3) × 0.2 = −0.060<br>Cell 1　0.500 − 0.060 = <strong>0.440</strong></div>
<p><strong>Why must the two inner 2s match?</strong> The first counts input components in a row. The second counts weights in a column. Each component needs a matching weight. A third row in W would give “cute” an extra weight with no third component in h to multiply it by.</p>
<p><strong>Where did the 2 go?</strong> We added the two products in each column to get a single number. Read down the “cute” column to find the 0.440 we just calculated. Repeat for the other three words.</p>
<div class="table-wrap"><table class="component-table"><caption>One input scores four words. Only the last row is the output z.</caption><thead><tr><th scope="col">Term</th><th scope="col">cute</th><th scope="col">soft</th><th scope="col">reading</th><th scope="col">is</th></tr></thead><tbody>
<tr><th scope="row">From h₁</th><td>0.500</td><td>0.250</td><td>−0.250</td><td>0.000</td></tr>
<tr><th scope="row">From h₂</th><td>−0.060</td><td>0.300</td><td>−0.090</td><td>−0.030</td></tr>
<tr class="selected"><th scope="row">Sum z</th><td>0.440</td><td>0.550</td><td>−0.340</td><td>−0.030</td></tr>
</tbody></table></div>
<p><strong>Why keep the 1 and 4?</strong> One input row gives one row of results. W has four columns, one per word, so that row contains four scores. A second input adds a second row, still with four scores.</p>
<div class="math">h (1, 2) × W (2, 4) → z (1, 4)<br>In general　(m, k) × (k, n) → (m, n)</div>
<p>The dot product of row i on the left and column j on the right goes into row i, column j of the result. <strong>m and n give the number of rows and columns to fill. k counts the pairs to multiply and sum for each cell.</strong></p>
<details><summary>Try it · Why does “soft” score higher? Check all 4 columns</summary>
<p>The bottom weight in the second column is −1.0. Multiplying it by −0.3 adds 0.300, enough for “soft” to take the lead.</p>
<div class="math">z(cute) = 0.5 × 1.0 + (−0.3) × 0.2 = 0.500 − 0.060 = 0.440　← col 1: top 1.0, bottom 0.2<br>z(soft) = 0.5 × 0.5 + (−0.3) × (−1.0) = 0.250 + 0.300 = 0.550　← col 2: top 0.5, bottom −1.0<br>z(reading) = 0.5 × (−0.5) + (−0.3) × 0.3 = −0.250 − 0.090 = −0.340　← col 3: top −0.5, bottom 0.3<br>z(is) = 0.5 × 0.0 + (−0.3) × 0.1 = 0.000 − 0.030 = −0.030　← col 4: top 0.0, bottom 0.1<br>Shape check: 1 row on the left → 1 row in the result; 4 columns on the right → 4 columns in the result, so z is (1, 4)</div>
</details>
<details id="batch-weights"><summary>Optional · Why do 32 inputs in a batch still use just 8 parameters?</summary>
<p>Imagine grading 32 papers with the same marking guide. <strong>More papers do not require more rules.</strong> A batch is a group of inputs processed together. The number of inputs is the batch size. The inputs can differ.</p>
<p><strong>Start with 1 score.</strong> Each input has 2 numbers. To score “cute”, take column 1 of the weight matrix W: 1.0 on top and 0.2 below.</p>
<div class="math">Product 1　0.5 × 1.0 = 0.500<br>Product 2　(−0.3) × 0.2 = −0.060<br>Add the products　0.500 + (−0.060) = <strong>0.440</strong></div>
<p>Each output cell takes <strong>2 multiplications and 1 addition</strong>. The 4 columns of W score “cute”, “soft”, “reading” and “is”. One full row takes 4 × 2 = 8 multiplications and 4 × 1 = 4 additions.</p>
<p><strong>Add input 2.</strong> Its values are [1.0, 0.2]. Use the same weights for “cute”: 1.0 × 1.0 + 0.2 × 0.2 = <strong>1.040</strong>. The first result stays the same.</p>
<div class="table-wrap"><table class="component-table"><caption>Teaching example · Each row uses its own input and the same W. Bold scores are for “cute”.</caption><thead><tr><th scope="col">Sample</th><th scope="col">Input H · 2 columns</th><th scope="col">Output Z · 4 columns</th></tr></thead><tbody>
<tr><th scope="row">1</th><td>[0.5, −0.3]</td><td>[<strong>0.440</strong>, 0.550, −0.340, −0.030]</td></tr>
<tr><th scope="row">2</th><td>[1.0, 0.2]</td><td>[<strong>1.040</strong>, 0.300, −0.440, 0.020]</td></tr>
</tbody></table></div>
<p class="small muted">Notation: h⁽¹⁾ and h⁽²⁾ refer to inputs 1 and 2, each a full row. In contrast, h₁ and h₂ are the two numbers within a single row.</p>
<p><strong>Now use 32 rows.</strong> Stack inputs h into a table H (also written h_batch) and their scores into Z. Read each shape as (rows, columns).</p>
<div class="net-flow">
<div>H (32, 2)<span>32 inputs, 2 numbers each</span></div>
<small>↓ Each row uses the same W (2, 4)</small>
<div>Z (32, 4)<span>32 rows of results, 4 scores each</span></div>
</div>
<p>The 2 input columns match the 2 rows of W. The result keeps the 32 input rows and the 4 columns of W, giving 32 × 4 = <strong>128 scores</strong>.</p>
<div class="table-wrap"><table class="component-table"><caption>Counting only this matrix product, without bias</caption><thead><tr><th>Inputs</th><th>Scores</th><th>Multiplies</th><th>Adds</th><th>Weights</th></tr></thead><tbody>
<tr><th scope="row">1</th><td>4</td><td>8</td><td>4</td><td>8</td></tr>
<tr><th scope="row">2</th><td>8</td><td>16</td><td>8</td><td>8</td></tr>
<tr class="selected"><th scope="row">32</th><td>128</td><td>256</td><td>128</td><td>8</td></tr>
</tbody></table></div>
<p><strong>Why 256 multiplications but only 8 parameters?</strong> Count operations from the output: 128 × 2 = 256 multiplications and 128 × 1 = 128 additions. Count parameters from W: 2 × 4 = 8 entries. Each weight is used 32 times but counts as 1 parameter.</p>
<details><summary>Check every score in row 2</summary>
<div class="math">The 2nd row by hand: 1.0 × 1.0 + 0.2 × 0.2 = 1.040　1.0 × 0.5 + 0.2 × (−1.0) = 0.300<br>1.0 × (−0.5) + 0.2 × 0.3 = −0.440　1.0 × 0.0 + 0.2 × 0.1 = 0.020<br>Shapes: H (2, 2) × W (2, 4) → Z (2, 4); 2 × 4 × 2 = 16 multiplications, 2 × 4 = 8 additions</div>
</details>
</details>
<details><summary>Reference · Counting elements from scalars to 3-D tensors</summary>
<div class="table-wrap"><table><thead><tr><th>Object</th><th>Shape</th><th>Reading</th><th>Elements</th></tr></thead><tbody><tr><th scope="row">learning rate η = 2</th><td>()</td><td>a scalar, no dimensions</td><td>1</td></tr><tr><th scope="row">hidden state h</th><td>(2)</td><td>a length-2 vector; as (1, 2) it means “1 row, 2 columns”</td><td>2</td></tr><tr><th scope="row">weights W</th><td>(2, 4)</td><td>2 rows and 4 columns, one column per word</td><td>8</td></tr><tr><th scope="row">a batch of 32 inputs</th><td>(32, 2)</td><td>dimension 0 is the sample, dimension 1 the features</td><td>64</td></tr><tr><th scope="row">4 scores for each of 32 inputs</th><td>(32, 4)</td><td>one row per sample</td><td>128</td></tr><tr><th scope="row">attention scores</th><td>(32, 4, 4)</td><td>batch 32 × 4 positions × 4 positions</td><td>512</td></tr></tbody></table></div>
<div class="math">Elements = product of the dimensions: () → 1; (2) → 2; (2, 4) → 8; (32, 2) → 64; (32, 4) → 128; (32, 4, 4) → 512<br>Each extra dimension adds one more index and one more factor: a scalar has no index, a vector one, a matrix two, a 3-D tensor three</div>
</details>
<details><summary>Optional · Shape errors, transposes, inner and outer products</summary>
<p><strong>What a wrong shape looks like:</strong> write W as (3, 4) and the first column holds 3 numbers while h has only 2:</p>
<div class="math">0.5 × 1.0 + (−0.3) × 0.2 + <strong>?</strong>　← a third pair of factors should be here, but h has no third number, so the expression cannot even be written down</div>
<p>Conversely, do not write (1, 4) as (4, 1): same numbers, different shape, and multiplying by another matrix gives a completely different result. Take the same z = [0.440, 0.550, −0.340, −0.030]:</p>
<p>The superscript ᵀ means transpose, which swaps rows and columns.</p>
<div class="math">As a column vector, zᵀ (4, 1) = Wᵀ (4, 2) × hᵀ (2, 1): 0.5 × 1.0 + (−0.3) × 0.2 = 0.440<br>same value as z(cute), just stacked vertically; row 1 of Wᵀ is [1.0, 0.2], exactly column 1 of W</div>
<div class="math">Row vector × column vector: (1, 4) × (4, 1) → (1, 1), a single number<br>0.440² + 0.550² + (−0.340)² + (−0.030)² = 0.1936 + 0.3025 + 0.1156 + 0.0009 = 0.6126</div>
<div class="math">Column vector × row vector: (4, 1) × (1, 4) → (4, 4), 16 numbers (an outer product; each cell multiplies two components of z)<br>row 1: 0.1936　0.2420　−0.1496　−0.0132<br>row 2: 0.2420　0.3025　−0.1870　−0.0165<br>row 3: −0.1496　−0.1870　0.1156　0.0102<br>row 4: −0.0132　−0.0165　0.0102　0.0009</div>
<p>The same 4 numbers, and simply swapping the order turns 1 result into 16. A matrix is not “a bag of numbers”: <strong>the shape and the ordering are themselves information</strong>. One aside: the outer product’s diagonal sums to 0.1936 + 0.3025 + 0.1156 + 0.0009 = 0.6126, exactly the inner product.</p>
</details>
<details><summary>Optional · Revisit three-dimensional shapes after studying attention</summary>
<p>In one attention head, queries Q (4, 8) times transposed keys Kᵀ (8, 4) give position scores (4, 4). After scaling, any masking and row-wise softmax, multiply the weights by values V (4, 8) to get (4, 8).</p>
<p>In three dimensions, first name what each index means, then apply the same rule:</p>
<div class="table-wrap"><table><thead><tr><th>shape</th><th>dimension 0</th><th>dimension 1</th><th>dimension 2</th><th>elements</th></tr></thead><tbody><tr><th scope="row">(32, 2)</th><td>32 samples</td><td>2 features</td><td>—</td><td>64</td></tr><tr><th scope="row">(32, 4, 8)</th><td>32 samples</td><td>4 positions</td><td>8-dim representation</td><td>1024</td></tr><tr><th scope="row">(32, 4, 4)</th><td>32 samples</td><td>4 query positions</td><td>4 attended positions</td><td>512</td></tr></tbody></table></div>
<div class="math">(32, 4, 8) × (32, 8, 4) → (32, 4, 4): the inner 8 must match and the two 32s must be equal<br>the batch dimension is not multiplied; it just runs (4, 8) × (8, 4) once per sample<br>multiplications 32 × 4 × 4 × 8 = 4096 — the 512 elements times “8 pairs each”</div>
</details>

<h3 id="part-3">Concept 2: parameters and hyperparameters</h3>
<p><strong>What changes with the sentence?</strong> Replace “The teddy bear is” with “This book is” and the earlier layers recompute h. We still score the words using the same W. These reusable numbers carry the effect of training.</p>
<ul><li><strong>Parameters</strong> are numbers stored in the model. Here we hold E fixed and train only W, with shape (2, 4) and 2 × 4 = 8 weights. We choose their initial values for easy arithmetic.</li>
<li><strong>Intermediate results</strong> such as h, scores z and probabilities p are computed afresh for each input.</li>
<li><strong>Hyperparameters</strong> control the architecture or training procedure. For example, the learning rate η scales a weight adjustment. It can vary according to a schedule.</li></ul>
<details><summary>Optional · How many parameters does a bias or another layer add?</summary>
<p>A bias b is an extra constant per output. With 1 trainable bias for each of 4 words, there are 8 + 4 = 12 parameters. Here d_model counts the features used to represent a position.</p>
<div class="math">A slightly larger network: 2 inputs → 4 hidden → 4 outputs<br>(2→4): 2×4 + 4 = 12　(4→4): 4×4 + 4 = 20　32 in total<br>Replace the output layer with d_model = 512 and a vocabulary of 32000: 512 × 32000 ≈ 1.64×10⁷, i.e. 16.4 M</div>
</details>

<h2 id="prediction">2. Predict the next word and check it against the text</h2>
<p>Cover the last word and see which candidate gets the highest probability. Now uncover it and see how much probability the model assigned to the word on the page. Only the second step needs the answer.</p>
<h3 id="part-4">Concept 3: the forward pass</h3>
<p>A network consists of layers. Each layer receives a result and passes its own result on to the next layer. Computing a prediction in this direction with the current parameters is a <strong>forward pass</strong>.</p>
<figure class="forward-pass">
<figcaption>One forward pass · Worked example</figcaption>
<div>The teddy bear is ___</div>
<div class="forward-step">Earlier layers process the context</div>
<div>Last position’s representation <b>h = [0.5, −0.3]</b></div>
<div class="forward-step">Linear layer · Each column of W scores one word</div>
<div>Scores z = hW<div class="forward-values"><span>cute<br>0.440</span><strong>soft<br>0.550</strong><span>reading<br>−0.340</span><span>is<br>−0.030</span></div></div>
<div class="forward-step">Softmax · Convert all four scores together into probabilities</div>
<div>Approximate probabilities p<div class="forward-values"><span>cute<br>0.3125</span><strong>soft<br>0.3489</strong><span>reading<br>0.1433</span><span>is<br>0.1953</span></div></div>
</figure>
<p>The second entry, 0.3489 for “soft”, is largest. We have yet to use the target “cute”, and W is unchanged. Let’s unpack these two operations.</p>

<h3 id="part-5">Concept 4: the linear layer (fully connected layer)</h3>
<p><strong>Where did 0.550 in the previous diagram come from?</strong> Zoom in on the linear layer. The two numbers in h at the top are the input features. The four scores below are the outputs. Each input connects to every output, hence the name <strong>fully connected</strong>. Each line represents a weight in W that multiplies one input. A connection still exists even when its weight is 0.</p>
<figure class="dense-demo">
<figcaption>Fully connected layer · Select a word to trace its two connections</figcaption>
<div class="dense-inputs"><b>h₁ = 0.5</b><b>h₂ = −0.3</b></div>
<svg viewBox="0 0 400 88" aria-hidden="true">
<path d="M100 0L50 88L300 0"/><path d="M100 0L150 88L300 0"/><path d="M100 0L250 88L300 0"/><path d="M100 0L350 88L300 0"/>
</svg>
<div class="dense-outputs" role="radiogroup" aria-label="Inspect a word’s score">
<label><input type="radio" name="dense-word" value="1">cute<br>0.440</label>
<label><input type="radio" name="dense-word" value="2" checked>soft<br>0.550</label>
<label><input type="radio" name="dense-word" value="3">reading<br>−0.340</label>
<label><input type="radio" name="dense-word" value="4">is<br>−0.030</label>
</div>
<div class="dense-work">
<div><b>cute · Column 1 of W</b><br>0.5 × 1.0 = 0.500<br>(−0.3) × 0.2 = −0.060<br><strong>0.500 − 0.060 = 0.440</strong></div>
<div><b>soft · Column 2 of W</b><br>0.5 × 0.5 = 0.250<br>(−0.3) × (−1.0) = 0.300<br><strong>0.250 + 0.300 = 0.550</strong></div>
<div><b>reading · Column 3 of W</b><br>0.5 × (−0.5) = −0.250<br>(−0.3) × 0.3 = −0.090<br><strong>−0.250 − 0.090 = −0.340</strong></div>
<div><b>is · Column 4 of W</b><br>0.5 × 0.0 = 0.000<br>(−0.3) × 0.1 = −0.030<br><strong>0.000 − 0.030 = −0.030</strong></div>
</div>
</figure>
<p>Selecting a word leaves h and W unchanged. The diagram highlights one column at a time. The model can compute all four scores together using <strong>h (1 × 2) times W (2 × 4) → z (1 × 4)</strong>. These outputs are scores, so negative values are allowed.</p>
<p><strong>Why does the same −0.3 lower the score for “cute” and raise it for “soft”?</strong> Find h₂ at the top of the diagram. It is the second number in h = [0.5, −0.3]. Follow its connections to “cute” and “soft”. The two lines use different weights from row 2 of W.</p>
<ul><li><strong>Cute</strong> uses 0.2 from column 1. A negative times a positive gives (−0.3) × 0.2 = −0.060, so subtract 0.060.</li>
<li><strong>Soft</strong> uses −1.0 from column 2. Two negatives multiply to give (−0.3) × (−1.0) = +0.300, so add 0.300.</li></ul>
<p>Each product gives <strong>one connection’s contribution</strong>. Add it to the contribution from feature 1 to get the word’s full score. Read from left to right. Which word takes the lead?</p>
<div class="math">cute　0.500 − 0.060 = 0.440<br>soft　0.250 + 0.300 = 0.550</div>
<p><strong>Why multiply rather than add −0.3 directly to both scores?</strong> Subtracting the same amount from both leaves their ranking unchanged. Multiplying by each word’s weight lets the same input change both the size and the sign of its contribution. Here “soft” overtakes “cute”.</p>
<p>This is the <strong>linear layer</strong> from concept 1. Write all the column dot products together as z = hW. An extra starting score for each word is a <strong>bias</strong> b, giving z = hW + b. Our main example uses b = 0 throughout.</p>
<details><summary>Optional · Both pairs add up to 0.2. Why does “soft” get different scores?</summary>
<p>Earlier we held the input fixed and compared “cute” with “soft”. Now <strong>keep “soft” fixed and change only the input</strong>. A and B are two inputs, each containing two numbers.</p>
<p><strong>Read across each row. Which method gives the same result for both inputs?</strong></p>
<div class="table-wrap"><table class="component-table"><thead><tr><th>Method</th><th>Input A<br>[0.5, −0.3]</th><th>Input B<br>[0.1, 0.1]</th></tr></thead><tbody>
<tr><th scope="row">Plain sum</th><td>0.2</td><td>0.2</td></tr>
<tr class="selected"><th scope="row">Score for “soft”</th><td><strong>0.550</strong></td><td><strong>−0.050</strong></td></tr>
</tbody></table></div>
<p><strong>① Plain sum. The changes cancel.</strong> From A to B, the first number drops from 0.5 to 0.1, down 0.4. The second rises from −0.3 to 0.1, up 0.4. The sum stays the same.</p>
<div class="math">A　0.5 + (−0.3) = 0.2<br>B　0.1 + 0.1 = 0.2</div>
<p><strong>② Score for “soft”. Both contributions decrease.</strong> Use the same weights as in the diagram. Multiplying the first number by 0.5 halves it. Multiplying the second by −1.0 flips its sign. Both inputs use bias 0.</p>
<div class="table-wrap"><table class="component-table"><thead><tr><th>Step</th><th>A</th><th>B</th></tr></thead><tbody>
<tr><th scope="row">First × 0.5</th><td>0.5 × 0.5<br>= 0.250</td><td>0.1 × 0.5<br>= 0.050</td></tr>
<tr><th scope="row">Second × (−1.0)</th><td>−0.3 × (−1.0)<br>= 0.300</td><td>0.1 × (−1.0)<br>= −0.100</td></tr>
<tr><th scope="row">Add both</th><td>0.250 + 0.300<br><strong>= 0.550</strong></td><td>0.050 − 0.100<br><strong>= −0.050</strong></td></tr>
</tbody></table></div>
<p>The second number increased. With its negative weight, its contribution went from adding 0.300 to subtracting 0.100. The first contribution also fell, so the score for “soft” dropped. <strong>Equal sums do not guarantee equal weighted scores.</strong></p>
</details>
<details><summary>Practice · Keep input B fixed. What score does “cute” get?</summary>
<p>Keep [0.1, 0.1] and switch to the weights [1.0, 0.2] for “cute”. The score is 0.1 × 1.0 + 0.1 × 0.2 = 0.120, higher than the −0.050 for “soft”.</p>
</details>
<details><summary>Optional · How does direction affect a dot product?</summary>
<p>Dot product = |h| × |w| × cos θ. The bars denote length and θ is the angle. At fixed lengths a smaller angle gives a larger dot product. Here |h| = √(0.5² + 0.3²) ≈ 0.5831.</p>
<div class="table-wrap"><table><thead><tr><th>word</th><th>w (that column of W)</th><th>dot product</th><th>|w|</th><th>cos θ</th><th>θ</th></tr></thead><tbody><tr><th scope="row">soft</th><td>[0.5, −1.0]</td><td>0.550</td><td>1.1180</td><td>0.8437</td><td>32.5°</td></tr><tr><th scope="row">cute</th><td>[1.0, 0.2]</td><td>0.440</td><td>1.0198</td><td>0.7399</td><td>42.3°</td></tr><tr><th scope="row">is</th><td>[0.0, 0.1]</td><td>−0.030</td><td>0.1000</td><td>−0.5145</td><td>121.0°</td></tr><tr><th scope="row">reading</th><td>[−0.5, 0.3]</td><td>−0.340</td><td>0.5831</td><td>−1.0000</td><td>180.0°</td></tr></tbody></table></div>
<p>The “reading” column points exactly opposite h, at 180°. Attention also uses dot products to measure match quality. Both lengths and directions matter.</p>
</details>
<details><summary>Optional · What happens if we add a bias?</summary>
<p>Add the corresponding entry in b = [0.1, 0, −0.2, 0] to each score.</p>
<div class="math">z = [0.440, 0.550, −0.340, −0.030] + b = [0.540, 0.550, −0.540, −0.030]<br>after softmax p = [0.3430, 0.3465, 0.1165, 0.1940] — “cute” is lifted but still second</div>
</details>

<h3 id="part-6">Concept 5: activation functions (ReLU here)</h3>
<p>Multiplying by 2 and then by 3 is just multiplying by 6. Even a stack of such layers collapses into a single layer. To handle different inputs differently, we can put a rule between layers.</p>
<p>An <strong>activation function</strong> introduces non-linearity. For example, ReLU(x) = max(0, x) takes the larger of 0 and x. It maps −0.7 to 0 and leaves 1.1 at 1.1. No fixed multiplier does both.</p>
<p class="def"><strong>Back to the blank.</strong> This operation can be used inside a network. Our final layer passes z straight to softmax, preserving the difference between −0.340 and −0.030. ReLU would turn both into 0.</p>
<details><summary>Optional · See ReLU in a separate two-layer network</summary>
<p><strong>Example 1 (how layers connect):</strong> a two-layer network with input x = [1.0, 2.0], hidden weights W₁ = [0.5, 0.3] and output weight W₂ = 2.0:</p>
<div class="math">layer 1: z = 1.0×0.5 + 2.0×0.3 = 1.1<br>activation: h = ReLU(1.1) = 1.1<br>layer 2: y = 1.1 × 2.0 = 2.2　← the end of the forward pass: one prediction<br>(if the target is 3.0, loss = (2.2−3.0)²/2 = 0.32, see concept 7)</div>
<div class="table-wrap"><table><thead><tr><th>input x</th><th>z = x·[0.5, 0.3]</th><th>h = ReLU(z)</th><th>y = 2h</th><th>Half squared error (target 3.0)</th></tr></thead><tbody><tr><th scope="row">[1.0, 2.0]</th><td>1.1</td><td>1.1</td><td>2.20</td><td>0.320</td></tr><tr><th scope="row">[0.0, 1.0]</th><td>0.3</td><td>0.3</td><td>0.60</td><td>2.880</td></tr><tr><th scope="row">[1.0, −2.0]</th><td>−0.1</td><td>0 (clipped)</td><td>0.00</td><td>4.500</td></tr></tbody></table></div>
<p>All three rows follow the same flow with different inputs — that is what “the forward pass is a fixed function” means. The third row also shows ReLU: the negative z is clipped to 0, so the output is 0 and the loss jumps to 4.5.</p>
<div class="table-wrap"><table><thead><tr><th>input</th><th>ReLU</th><th>LeakyReLU(0.01)</th><th>sigmoid</th></tr></thead><tbody><tr><th scope="row">−1.1</th><td>0</td><td>−0.0110</td><td>0.2497</td></tr><tr><th scope="row">−0.34</th><td>0</td><td>−0.0034</td><td>0.4158</td></tr><tr><th scope="row">0</th><td>0</td><td>0</td><td>0.5000</td></tr><tr><th scope="row">1.1</th><td>1.1</td><td>1.1</td><td>0.7503</td></tr></tbody></table></div>
<p>Reading the four rows together: ReLU flattens the whole negative half to 0 (hence the “dead unit” problem); LeakyReLU keeps a tiny negative slope; sigmoid squeezes any real number into (0, 1) but has small gradients at both ends.</p>
</details>

<h3 id="part-7">Concept 6: logits, the exponential function and softmax</h3>
<p><strong>Does 0.440 mean 44%?</strong> Look at the other scores. Some are negative. The raw scores, called <strong>logits</strong>, tell us the ranking. To assign probabilities, we need all the candidates together.</p>
<p>Dividing these scores directly by their sum would give “reading” a negative probability. <strong>Softmax</strong> solves this in two steps. First, apply the <strong>exponential function</strong> to each score to get positive numbers. Then divide each number by their sum to find its share.</p>
<p class="def"><strong>What does it mean to exponentiate a score?</strong> Think of 2³ = 2 × 2 × 2 = 8. The base is 2 and the little 3 is the exponent. Read <strong>exp(x) = e<sup>x</sup></strong> as “e to the power of x”. The base e is a constant, approximately 2.71828. Put the score in the exponent where x appears.</p>
<div class="math">exp(2) = e² = e × e ≈ 7.3891<br>exp(1) = e ≈ 2.7183<br>exp(0) = e⁰ = 1<br>exp(−1) = 1 ÷ e ≈ 0.3679</div>
<p>Read down the list. Each time the exponent drops by 1, divide the result by e. Going from exponent 1 to 0 gives e ÷ e = 1. Going down to −1 gives 1 ÷ e. <strong>A negative exponent gives a reciprocal, which is still positive here.</strong> Read upwards and notice how higher scores give larger results, preserving the ranking.</p>
<details><summary>Try it · How does 0.7071 become 2.0281 in attention?</summary>
<p>Exponents can be decimals too. Use the e<sup>x</sup> function on a scientific calculator with x = 0.7071 to get exp(0.7071) ≈ 2.0281. Repeat this for each entry in the synthetic row from the <a href="attention.html">attention example</a>.</p>
<div class="math">Scores　[0.7071, 0, 0.7071]<br>Ends　exp(0.7071) ≈ 2.0281<br>Middle　exp(0) = 1<br>Results　≈ [2.0281, 1, 2.0281]<br>Sum　≈ 2.0281 × 2 + 1 = 5.0562<br><br>Ends　2.0281 ÷ 5.0562 ≈ 0.4011<br>Middle　1 ÷ 5.0562 ≈ 0.1978<br>Weights　≈ [0.4011, 0.1978, 0.4011]</div>
<p>The middle position scores 0 but receives 1 unit after exponentiation, giving it about 19.78% of the attention. Here the shares go to input positions. In our fill-in exercise they go to candidate words.</p>
</details>
<p><strong>Back to “The teddy bear is ___.”</strong> Follow “cute” from a score of 0.440 to a probability of about 31.3%.</p>
<ol>
<li><strong>Shift the highest score to 0.</strong> Subtracting the maximum, 0.550, from all scores keeps the exponentials small and leaves the final proportions unchanged. For “cute” we get 0.440 − 0.550 = −0.110.</li>
<li><strong>Exponentiate each score separately.</strong> On a calculator, exp(−0.110) = 1 ÷ exp(0.110) ≈ 0.89583. The top word “soft” gets exp(0) = 1. We now have 0.89583 units for “cute”. We still need the total to find its percentage.</li>
<li><strong>Sum the results and find each share.</strong> The 4 entries total about 0.89583 + 1 + 0.41066 + 0.55990 = 2.86639 units. The share for “cute” is 0.89583 ÷ 2.86639 ≈ 0.3125, about 31.3%. This step is called <strong>normalisation</strong>. The probabilities sum to 1.</li>
</ol>
<div class="table-wrap"><table><thead><tr><th>Word</th><th>Score z</th><th>z − 0.550</th><th>exp</th><th>Prob. p</th></tr></thead><tbody>
<tr class="selected"><th scope="row">cute</th><td>0.440</td><td>−0.110</td><td>0.89583</td><td>0.3125</td></tr>
<tr><th scope="row">soft</th><td>0.550</td><td>0.000</td><td>1.00000</td><td>0.3489</td></tr>
<tr><th scope="row">reading</th><td>−0.340</td><td>−0.890</td><td>0.41066</td><td>0.1433</td></tr>
<tr><th scope="row">is</th><td>−0.030</td><td>−0.580</td><td>0.55990</td><td>0.1953</td></tr>
</tbody></table></div>
<details><summary>Try it · What if only the score for “soft” rises?</summary>
<p>Raise only “soft” from 0.550 to 1.550. To isolate the change, subtract the original 0.550 both times. The contribution of “soft” grows from exp(0) = 1 to exp(1) ≈ 2.71828.</p>
<div class="math">Before　0.89583 ÷ 2.86639 ≈ 31.3%<br>New total　2.86639 − 1 + 2.71828 ≈ 4.58467<br>After　0.89583 ÷ 4.58467 ≈ 19.5%</div>
<p>“Cute” still scores 0.440 but gets a smaller share. Its probability depends on the other candidates’ scores too. We return to the original prediction below.</p>
</details>
<details><summary>Optional · Why subtract the maximum? What does temperature change?</summary>
<p>Subtracting the same number from all scores multiplies every exponential by the same factor. It cancels in the ratio. Subtracting the maximum keeps exponentials from getting too large.</p>
<div class="table-wrap"><table><thead><tr><th>input logits</th><th>softmax output</th><th>Note</th></tr></thead><tbody><tr><td>[0, 0]</td><td>[0.500, 0.500]</td><td>identical, half each</td></tr><tr><td>[2, 1]</td><td>[0.731, 0.269]</td><td>gap 1, a clear lead</td></tr><tr><td>[4, 1]</td><td>[0.953, 0.047]</td><td>gap 3, almost one-sided</td></tr></tbody></table></div>
<div class="math">Step by step for [2, 1]: subtract the max 2 to avoid overflow<br>exp = [e⁰, e⁻¹] = [1.000, 0.368], total 1.368<br>p = [1.000/1.368, 0.368/1.368] = [0.731, 0.269] — the same as without the shift<br>Without shifting, exp(1000) turns into Infinity, so implementations always subtract the max</div>
<div class="math">Temperature: divide z by T before softmax (equivalent to scaling the logits)<br>T = 0.5 → [0.3513, 0.4377, 0.0738, 0.1372]　sharper; the top item goes from 34.9% to 43.8%<br>T = 2　 → [0.2838, 0.2998, 0.1921, 0.2243]　flatter<br>T = 8　 → [0.2588, 0.2624, 0.2348, 0.2440]　almost uniform (about 25%)</div>
<p>For positive temperatures T, lower values favour high scores and higher values approach a uniform distribution. The ranking stays the same.</p>
</details>

<h3 id="part-8">Concept 7: loss and the loss function</h3>
<p>Return to “The teddy bear is ___.” The model ranks “soft” first, but the text says “cute”. If you marked this answer wrong, how much would that tell you about how close the model came?</p>
<p class="def">A <strong>loss function</strong> is a scoring rule. It takes the model’s prediction and the training target and returns a number called the <strong>loss</strong>, written L. Think of it as a penalty. For the same question and scoring rule, a smaller loss means a closer match to the target.</p>
<p><strong>Two guesses miss. Which is better?</strong> Suppose the first prediction assigns only 1% to “cute”. The second uses the result from the previous section, about 31.3%. Both rank “soft” first, but the second gives the word in the text a much better chance.</p>
<p>We want a scoring rule that captures this improvement. A common choice for next-token prediction is <strong>cross-entropy</strong>. Here each position has a single target word. Use a calculator to score the second prediction in three steps.</p>
<ol>
<li><strong>Find the target.</strong> The text says “cute”, so look up p(cute) ≈ 0.31253063 in the previous table. The text determines which entry to use, even when “soft” is more likely.</li>
<li><strong>Press ln.</strong> The natural logarithm undoes the exp operation from earlier. Here ln(0.31253063) ≈ −1.1631.</li>
<li><strong>Flip the sign.</strong> A probability strictly between 0 and 1 has a negative logarithm. The minus sign gives a loss of 1.1631.</li>
</ol>
<div class="math">Scoring rule　L = −ln p(target word)<br>This prediction　L ≈ −ln(0.31253063) ≈ 1.1631</div>
<p><strong>Can loss exceed 1?</strong> Yes. A probability is at most 1, but cross-entropy has no fixed upper limit. As the target probability approaches 0, loss grows. Each row below is a hypothetical prediction for the same blank. The highlighted row is our worked example.</p>
<div class="table-wrap"><table><thead><tr><th scope="col">p(cute)</th><th scope="col">Top choice</th><th scope="col">Loss L</th></tr></thead><tbody>
<tr><th scope="row">0.01</th><td>soft</td><td>4.605</td></tr>
<tr class="selected"><th scope="row">0.3125</th><td>soft</td><td>1.163</td></tr>
<tr><th scope="row">0.70</th><td>cute</td><td>0.357</td></tr>
<tr><th scope="row">0.99</th><td>cute</td><td>0.010</td></tr>
<tr><th scope="row">1</th><td>cute</td><td>0</td></tr>
</tbody></table></div>
<p>In the first two rows the top choice stays the same while the loss falls from 4.605 to 1.163. In the remaining rows the model already ranks the target first, yet its loss keeps falling as it assigns more probability to that word.</p>
<details><summary>Try it · Keep the prediction fixed. What if the text read “The teddy bear is soft”?</summary>
<p>Look up the probability of “soft”, 0.34887109. The loss is −ln(0.34887109) ≈ 1.0531. Even a correct top choice can have a loss above 0. Both “soft” and “cute” make sense, and this rule scores the probability assigned to the word in this particular text.</p>
</details>
<details><summary>Optional · Why use a logarithm?</summary>
<p>Each 10-fold drop in target probability adds ln 10 ≈ 2.303 to the loss. As the probability falls from 1 to 0.1 to 0.01, the loss rises from 0 to about 2.303 to about 4.605. Even when the target probability is already tiny, pushing it lower still incurs a substantial penalty.</p>
</details>
<details><summary>Optional · How do several positions contribute to one loss?</summary>
<div class="math"><strong>What about several positions:</strong> a sequence has several positions to predict; each gets its own −ln p, and the mean is taken.<br>Example: three positions give the correct word probabilities 0.31, 0.62, 0.85<br>their losses −ln = 1.171, 0.478, 0.163<br>mean = (1.171 + 0.478 + 0.163) / 3 = 0.604<br>taking the <strong>mean</strong> rather than the sum keeps sequences of different length comparable: a 100-token sequence does not look worse merely for being longer</div>
</details>
<details><summary>Optional · What about mean squared error (MSE)?</summary>
<p>Write the target as [1, 0, 0, 0]. Subtract each target entry from its predicted probability, square, then average. That gives (0.4726 + 0.1217 + 0.0205 + 0.0382) ÷ 4 ≈ 0.1633. The two losses use different scales and cannot be compared directly.</p>
</details>
<p><strong>Has the model learned anything by computing 1.1631?</strong> So far we have only scored the prediction. Every entry of W is unchanged. How much would the loss fall if we raised the score of “cute” a little? That question leads us to gradients.</p>

<h2 id="update">3. Trace the loss back to a weight</h2>
<p>First nudge a score and watch the loss. Then trace the path “weight → score → loss” backwards to work out how to adjust the weight. Only the last step writes a new value into the table.</p>
<h3 id="part-9">Concept 8: gradients</h3>
<p><strong>Try a small change.</strong> Hold the other 3 scores fixed and raise “cute” from 0.440 to 0.450. Recompute probabilities and loss. This is a hypothetical change to a score. W stays fixed.</p>
<div class="math">Score change　0.450 − 0.440 = +0.010<br>Target probability　0.3125 → 0.3147<br>Loss change　1.1562 − 1.1631 ≈ −0.0069<br>Average rate　−0.0069 ÷ 0.010 ≈ −0.69</div>
<p>The negative sign tells us that nudging the score upwards lowers the loss. As the nudge shrinks towards zero, we get the slope at the current point. A slope for one quantity with the others fixed is a <strong>partial derivative</strong>. Read ∂L/∂z₁ as “how fast loss L changes with the first score”.</p>
<p class="def">Collect the partial derivatives for all scores in order to get the <strong>gradient</strong> with respect to the scores. Likewise, one derivative per weight gives a gradient table shaped just like W. A positive entry suggests decreasing the weight a little, a negative entry suggests increasing it. This is local advice.</p>
<p>Probing entries individually is expensive. Next we compute the slope directly, about −0.6875, and trace it to one entry in W.</p>

<h3 id="part-10">Concept 9: backpropagation</h3>
<p><strong>Backpropagation</strong> starts at the loss and follows the forward computations in reverse. How does a score affect the loss? How does a weight affect that score? This step computes gradients and leaves W unchanged.</p>
<p><strong>From loss to scores.</strong> In vocabulary order, mark “cute” with 1 and the others with 0. This gives the one-hot target [1, 0, 0, 0]. For softmax and cross-entropy at this position, each score gradient equals <strong>predicted probability minus target</strong>.</p>
<div class="table-wrap"><table><thead><tr><th>word</th><th>prediction p</th><th>target</th><th>gradient dL/dz</th></tr></thead><tbody><tr><th scope="row">cute</th><td>0.3125</td><td>1</td><td>-0.6875</td></tr><tr><th scope="row">soft</th><td>0.3489</td><td>0</td><td>0.3489</td></tr><tr><th scope="row">reading</th><td>0.1433</td><td>0</td><td>0.1433</td></tr><tr><th scope="row">is</th><td>0.1953</td><td>0</td><td>0.1953</td></tr></tbody></table></div>
<p>For “cute” we get roughly 0.3125 − 1 = −0.6875, close to our estimate of −0.69. For “soft” we get about 0.3489 − 0 = 0.3489, so lowering its score slightly would also reduce the loss.</p>
<p><strong>From scores to weights.</strong> Follow the 1.0 at the top left of W. Call it W₁₁, where the indices mean row 1 and column 1. It affects the score of “cute”, which affects the loss through probabilities.</p>
<div class="math">Forward　z₁ = 0.5 × W₁₁ + (−0.3) × 0.2<br>Raising W₁₁ by 0.01 raises z₁ by 0.5 × 0.01 = 0.005<br>Estimated loss change　−0.6875 × 0.005 ≈ −0.0034</div>
<p>Multiplying the two rates gives the rate at which loss changes with this weight. This is the <strong>chain rule</strong>. We keep a few extra digits for the next calculation.</p>
<div class="math">∂L/∂W₁₁ = (∂L/∂z₁) × (∂z₁/∂W₁₁)<br>≈ (−0.68746937) × 0.5 ≈ −0.34373468</div>
<details><summary>Try it · Should we also raise the 0.2 just below it?</summary>
<p>Decrease it. Its input is −0.3, so the gradient is about (−0.68746937) × (−0.3) ≈ +0.2062. Multiplication by a negative input means that lowering this weight raises the score of “cute”.</p>
</details>
<details><summary>Optional · Why probability minus target? Uses basic calculus</summary>
<p>Let S sum all exp(zⱼ). The target is in column 1, so L = −ln(exp(z₁) / S) = ln S − z₁. Differentiating with respect to zⱼ gives exp(zⱼ) / S = pⱼ from the first term. The second contributes −1 only when j = 1. Together they give p minus the target vector.</p>
</details>
<details><summary>Optional · How does one backward pass give gradients for all weights and inputs?</summary>
<p>Let g be the score gradient of shape (1, 4). Transpose h into a column. Then hᵀg has shape (2, 1) × (1, 4) → (2, 4), matching W. The table displays one word per row. Products use unrounded values.</p>
<div class="table-wrap"><table><thead><tr><th>word</th><th>W row 1 gradient (component 1 of h ≈ 0.5)</th><th>W row 2 gradient (component 2 of h ≈ −0.3)</th></tr></thead><tbody><tr><th scope="row">cute</th><td>0.5 × -0.6875 ≈ -0.3437</td><td>−0.3 × -0.6875 ≈ 0.2062</td></tr><tr><th scope="row">soft</th><td>0.5 × 0.3489 ≈ 0.1744</td><td>−0.3 × 0.3489 ≈ -0.1047</td></tr><tr><th scope="row">reading</th><td>0.5 × 0.1433 ≈ 0.0716</td><td>−0.3 × 0.1433 ≈ -0.0430</td></tr><tr><th scope="row">is</th><td>0.5 × 0.1953 ≈ 0.0977</td><td>−0.3 × 0.1953 ≈ -0.0586</td></tr></tbody></table></div>
<p class="small muted">Component 2 of h is negative, so row 2’s gradients have the opposite sign to row 1 — the two rows for the same word move in different directions. Note that “row 1/2” here means a row of W (tied to a component of h), not “sample 1/2” as in concept 1.</p>
<p>To train earlier layers we also need the effect of h on the loss. Each component influences 4 scores, so we add contributions from 4 paths. The input gradient is gWᵀ with shape (1, 4) × (4, 2) → (1, 2). The transpose ᵀ swaps rows and columns.</p>
<div class="table-wrap"><table><thead><tr><th>Quantity</th><th>Term by term</th><th>Result</th></tr></thead><tbody><tr><th scope="row">dL/dh₁</th><td>(−0.6875×1.0) + (0.3489×0.5) + (0.1433×−0.5) + (0.1953×0)</td><td>−0.5847</td></tr><tr><th scope="row">dL/dh₂</th><td>(−0.6875×0.2) + (0.3489×−1.0) + (0.1433×0.3) + (0.1953×0.1)</td><td>−0.4239</td></tr></tbody></table></div>
</details>

<h3 id="part-11">Concept 10: gradient descent and the learning rate</h3>
<p><strong>Now we actually write to W.</strong> An optimiser is an algorithm that updates parameters using gradients. Here we use simple gradient descent. The gradient points locally uphill, so take a small step in the opposite direction to lower the loss.</p>
<div class="math">New weight = old weight − learning rate η × its gradient<br>New W₁₁ ≈ 1.0 − 2 × (−0.34373468) ≈ 1.6875</div>
<p>Subtracting a negative increases the weight. The learning rate η scales the gradient. We chose 2 for visibility. The appropriate value depends on the model and optimiser.</p>
<p><strong>What if only this entry changes?</strong> Leave the other 7 unchanged. The score of “cute” becomes 0.5 × 1.6875 − 0.060 ≈ 0.784. Other scores stay fixed, but recomputing the probabilities raises “cute” to 39.1% and gives a loss of about 0.940.</p>
<p><strong>What if all 8 change together?</strong> Start from the same original W, update the entries simultaneously using their respective gradients from that backward pass and give the model the same h.</p>
<div class="math">New scores z ≈ [0.907, 0.313, −0.437, −0.163]<br>New probabilities p ≈ [0.4640, 0.2560, 0.1209, 0.1591]<br>New loss L ≈ 0.768, down about 34.0%</div>
<details><summary>Optional · Compare all 8 entries of W</summary>
<div class="table-wrap"><table><thead><tr><th>word</th><th>W row 1 (old → new)</th><th>W row 2 (old → new)</th></tr></thead><tbody><tr><th scope="row">cute</th><td>1.0000 → 1.6875</td><td>0.2000 → -0.2125</td></tr><tr><th scope="row">soft</th><td>0.5000 → 0.1511</td><td>-1.0000 → -0.7907</td></tr><tr><th scope="row">reading</th><td>-0.5000 → -0.6433</td><td>0.3000 → 0.3860</td></tr><tr><th scope="row">is</th><td>0.0000 → -0.1953</td><td>0.1000 → 0.2172</td></tr></tbody></table></div>
</details>
<details><summary>Try it · Is a higher learning rate always better?</summary>
<p>Try the simple loss L = w². At w = 3 the loss is 9 and slope 2w = 6. With η = 0.1 the new w = 3 − 0.1 × 6 = 2.4 and loss falls to 5.76. With η = 2 the new w = 3 − 2 × 6 = −9 and loss jumps to 81. Even a step in the right direction can overshoot.</p>
</details>

<p class="def"><strong>Check your prediction.</strong> Both updates put 1.6875 in the top left. Why does “cute” get 39.1% in one case and 46.4% in the other? <a href="#part-16">Switch between the updates</a> and look for other scores that changed.</p>

<h2 id="practice">4. Repeat training and try new examples</h2>
<p>One example ends in “cute”. The next might say “The teddy bear is soft.” How do we account for both, and how do we tell if the model improves on fresh sentences?</p>
<h3 id="part-12">Concept 11: batch, epoch and iteration</h3>
<p>One update gives the model feedback from this example. How do we organise a whole training set? Take 4 examples A, B, C and D, processing 2 together with one update per batch.</p>
<div class="math">A, B → mean loss → backward → update 1<br>C, D → mean loss with new weights → backward → update 2</div>
<ul><li>A <strong>batch</strong> is a group processed together. A and B form a batch of size 2.</li><li>A <strong>step</strong> counts one parameter update. Here there are 2 steps.</li><li>An <strong>epoch</strong> covers the entire training set. Seeing each of the 4 examples once completes 1 epoch.</li></ul>
<p>Processing all 4 together gives 1 update per epoch. Accumulating gradients across several batches before updating also makes the batch and step counts differ.</p>
<details id="batch-feedback"><summary>Try it · A ends in “cute” and B in “soft”. Do the gradients cancel?</summary>
<p>Both examples share the prefix and the old W, so each gives “cute” the same probability p ≈ 0.31253063. Focus on W₁₁. As in concept 9, subtract the target for “cute” from p and multiply by the first input component, 0.5.</p>
<div class="math">A　Target “cute”, gradient = (p − 1) × 0.5 ≈ −0.3437<br>B　Target “soft”, gradient = (p − 0) × 0.5 ≈ +0.1563<br>Equal weights, mean gradient = (p − 0.5) × 0.5 ≈ −0.093735<br>Update this entry alone　1 − 2 × (−0.093735) ≈ 1.1875</div>
<p>The gradients point in opposite directions but differ in size. Half the batch ends in “cute” and the model gives it only about 31.3%. The weight still increases, by less than it would for A alone. The gradients for this entry would cancel if “cute” had probability 0.5.</p>
</details>
<details><summary>Try it · How many steps for 1000 examples in batches of 32, keeping the last batch and updating once per batch?</summary>
<div class="math">At another scale: 1000 samples with batch = 32<br>→ each epoch needs ⌈1000 / 32⌉ = 32 steps (31 full batches + 1 with only 8 samples)<br>→ 10 epochs of training = 320 parameter updates<br>with batch = 1000 (full batch) an epoch has just 1 step, but each step is slower and uses more memory</div>
</details>

<h3 id="part-13">Concept 12: training versus inference</h3>
<p>Training and chatting both begin by predicting the next token after “The teddy bear is”. What happens next differs.</p>
<div class="grid"><div class="layer"><strong>Training</strong><br>Compare with “cute”, compute loss and gradients, then update the parameters. The next batch uses the new parameters.</div><div class="layer"><strong>Inference</strong><br>Choose a token using the probabilities, append it and predict again. The weights stay fixed during ordinary generation.</div></div>
<p>A model can respond to what you just said because your words are part of its input. Even with W fixed, a new context can change h and the prediction.</p>
<details id="adam"><summary>Optional · Why does Adam keep two extra numbers per weight?</summary>
<p>Suppose one weight receives gradients +2 and −2 in consecutive steps. The direction flips, yet both steps have sizeable gradients. Adam tracks the recent tendency with a moving average m of gradients and estimates scale with a moving average v of squared gradients.</p>
<div class="math">For illustration, start both at 0 and weight old and new equally<br>Step 1　m = (0 + 2) ÷ 2 = 1, v = (0 + 2²) ÷ 2 = 2<br>Step 2　m = (1 − 2) ÷ 2 = −0.5, v = (2 + (−2)²) ÷ 2 = 3</div>
<p>The gradients partly cancel in m. Both contribute a square of 4 to v. This shows only the state calculation. For the weight update, Adam corrects the bias from starting at zero, divides the corrected m by the square root of the corrected v plus a small constant, and scales the result by the learning rate. See the <a href="l5-training-memory.html">Adam formula in Lecture 5</a>.</p>
</details>
<details><summary>Optional · Why does training usually need more memory for parameters?</summary>
<p>The Adam optimiser keeps moving averages of gradients and squared gradients per parameter. Each fp16 or fp32 value takes 2 or 4 bytes respectively. This mixed-precision example assumes no extra master copy of the weights.</p>
<div class="table-wrap"><table><thead><tr><th>Item</th><th>Training</th><th>Inference</th></tr></thead><tbody><tr><th>parameters</th><td>1×</td><td>1×</td></tr><tr><th>gradients</th><td>1×</td><td>not needed</td></tr><tr><th>Adam first/second moments</th><td>1× each</td><td>not needed</td></tr><tr><th>total memory</th><td>about 4× (about 3× with mixed precision)</td><td>about 1×</td></tr><tr><th>dropout</th><td>on</td><td>off</td></tr></tbody></table></div>
<div class="math">Estimate with 10⁹ parameters and a few bytes per number:<br>inference fp16: 2 B × 10⁹ = 2 GB<br>training (fp32 parameters + gradients + Adam first and second moments): (4 + 4 + 4 + 4) B × 10⁹ = 16 GB<br>mixed precision (parameters and gradients fp16, optimiser state fp32): (2 + 2 + 4 + 4) B = 12 GB</div>
<p>The table’s “about 4×” is relative to fp32 inference (4 B per parameter); against fp16 inference (2 B) it is 8×. Only parameter-related memory is counted; activations, temporary buffers and fragmentation are extra (covered in lecture 5).</p>
</details>

<h3 id="part-14">Concept 13: vanishing and exploding gradients</h3>
<p>Recall the chain rule. A weight affects a score and the score affects the loss, so we multiply two rates. If each layer halves a gradient along one path back, how much signal reaches the earliest layers?</p>
<div class="math">Start at 1 and multiply by 0.5 at each of 10 layers　0.5¹⁰ ≈ 0.001<br>Start at 1 and multiply by 2 at each of 10 layers　2¹⁰ = 1024</div>
<p>The first illustrates <strong>vanishing gradients</strong>. Early weights may barely move. The second illustrates <strong>exploding gradients</strong>. An update can go too far. This simplified example follows one path. In a network, several paths may contribute.</p>
<p>A residual connection adds a layer’s input back to its output, providing a direct route for gradients. Gradient clipping scales down excessively large gradients to limit the risk of large updates.</p>
<details><summary>Optional · How do small differences accumulate?</summary>
<div class="table-wrap"><table><thead><tr><th>factor per layer</th><th>1 layer</th><th>5 layers</th><th>10 layers</th></tr></thead><tbody><tr><th scope="row">0.5</th><td>0.500</td><td>0.031</td><td>0.0010</td></tr><tr><th scope="row">0.9</th><td>0.900</td><td>0.590</td><td>0.349</td></tr><tr><th scope="row">1.1</th><td>1.100</td><td>1.611</td><td>2.594</td></tr><tr><th scope="row">2.0</th><td>2</td><td>32</td><td>1024</td></tr></tbody></table></div>
<p>Two concrete 6-layer networks: 0.6 per layer → 0.6⁶ = 0.0467, only 4.7% of the gradient survives; 1.5 per layer → 1.5⁶ = 11.39, amplified more than tenfold. Note that 0.9 looks “very close to 1” yet after 10 layers only a third remains.</p>
</details>

<h3 id="part-15">Concept 14: overfitting and regularisation</h3>
<p><strong>Does the rise from 31.3% to 46.4% for “cute” prove that the model fills blanks better?</strong> We only repeated a sentence it just practised. A <strong>validation set</strong> contains examples held out from parameter updates. Applying what was learned to fresh examples is called <strong>generalisation</strong>.</p>
<div class="math">Training loss　2.0 → 0.3　better on practised examples<br>Validation loss　2.1 → 2.6　worse on unseen examples</div>
<p>If that gap keeps growing, suspect <strong>overfitting</strong>. You can keep the version with better validation performance or use <strong>regularisation</strong> to reduce dependence on training details. For instance, dropout randomly zeros some intermediate results during training so later layers rely less on any particular feature.</p>
<details><summary>Optional · How do dropout and label smoothing work?</summary>
<div class="math">Dropout with p = 0.1, concretely (during training):<br>activations a = [2.0, 0.5, 1.2, 3.0], drawn mask [1, 0, 1, 1]<br>kept values divided by (1 − p) = 0.9: a′ = [2.222, 0, 1.333, 3.333]<br>at inference nothing is dropped and nothing is scaled, because 2.222 × 0.9 ≈ 2.0 keeps the expectation</div>
<p>Label smoothing spreads some target mass across the vocabulary. Split 0.1 into 4 shares of 0.025. The target gets 0.9 + 0.025 = 0.925. Loss is now the sum of each −ln p weighted by these targets. The two predictions below are [0.99, 0.005, 0.003, 0.002] and [0.05, 0.9, 0.03, 0.02].</p>
<div class="math">Label smoothing ε = 0.1, K = 4: the correct class targets 0.925 and the rest 0.025 each<br>a confident correct prediction (p(correct) = 0.99): cross-entropy rises from 0.010 to 0.442 — smoothing deliberately lowers the “full marks” reward to prevent overconfidence<br>when wrong (p(correct) = 0.05): it falls slightly from 2.996 to 2.959</div>
</details>

<h2 id="part-16">Compare predictions after one update</h2>
<p>Keep the input fixed and compare three cases. Both updates start from the original W and take one step each. Follow “cute”, then see why the probability of “soft” also changes.</p>
<input type="radio" name="upd" id="upd-before" checked>
<input type="radio" name="upd" id="upd-single">
<input type="radio" name="upd" id="upd-after">
<div class="controls" role="group" aria-label="Before and after the update"><span>View:</span><label for="upd-before">before update</label><label for="upd-single">Only top left</label><label for="upd-after">Update all 8</label></div>
<div class="panel panel-upd-before">
<p id="part-17"><strong>Before · “cute” ranks second</strong></p>
<div class="bars"><div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:31.3%"></div></div><span>31.3%</span></div><div class="barrow"><span>soft</span><div class="track"><div class="fill" style="width:34.9%"></div></div><span>34.9%</span></div><div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:14.3%"></div></div><span>14.3%</span></div><div class="barrow"><span>is</span><div class="track"><div class="fill" style="width:19.5%"></div></div><span>19.5%</span></div></div>
<p>W₁₁ = 1.0000, the score of “cute” is 0.440 and loss is 1.163. Computing gradients alone leaves the prediction unchanged.</p>
</div>
<div class="panel panel-upd-single">
<p><strong>Only the top left changes · “cute” takes the lead</strong></p>
<div class="bars"><div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:39.1%"></div></div><span>39.1%</span></div><div class="barrow"><span>soft</span><div class="track"><div class="fill" style="width:30.9%"></div></div><span>30.9%</span></div><div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:12.7%"></div></div><span>12.7%</span></div><div class="barrow"><span>is</span><div class="track"><div class="fill" style="width:17.3%"></div></div><span>17.3%</span></div></div>
<p>W₁₁ ≈ 1.6875, the score of “cute” is about 0.784 and loss is about 0.940. “Soft” still scores 0.550, but its share falls because the softmax denominator grew.</p>
</div>
<div class="panel panel-upd-after">
<p id="part-18"><strong>Update all 8 · “cute” rises to 46.4%</strong></p>
<div class="bars"><div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:46.4%"></div></div><span>46.4%</span></div><div class="barrow"><span>soft</span><div class="track"><div class="fill" style="width:25.6%"></div></div><span>25.6%</span></div><div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:12.1%"></div></div><span>12.1%</span></div><div class="barrow"><span>is</span><div class="track"><div class="fill" style="width:15.9%"></div></div><span>15.9%</span></div></div>
<p>W₁₁ is again about 1.6875. The other weight for “cute” now changes too, lifting its score to about 0.907. The score of “soft” falls to about 0.313. Loss is about 0.768.</p>
</div>
<details><summary>Check yourself · If we skip the update after backpropagation, will the prediction change?</summary>
<p>No. Here the same h and W give the same scores. <a href="#part-10">Backpropagation</a> computes gradients. The <a href="#part-11">optimiser step</a> writes to W.</p>
</details>
<details><summary>Check yourself · What if the text continued with “soft”?</summary>
<p>The prefix and W are the same, so the probabilities stay fixed. The target is now [0, 1, 0, 0]. The score gradient for “soft” is about 0.3489 − 1 = −0.6511. The direction reverses. This is why we train on many examples.</p>
</details>

<p>If you jumped here from concept 10, return to <a href="#practice">part 4</a> to see how another training example changes the update.</p>

<h2 id="part-19">How this relates to the Transformer</h2>
<p>We used <a href="#hidden-state">column averages</a> to compute h at “is”. The rest of Lecture 1 explores how a Transformer computes hidden states at each position, layer by layer. During language model training, many positions can take part in this fill-in exercise, each using only its permitted context.</p>
<div class="table-wrap"><table><thead><tr><th>Here</th><th>A real Transformer</th></tr></thead><tbody><tr><td>h = [0.5, −0.3] (2 dimensions)</td><td>the hidden representation at the current position (e.g. 4096 dimensions), produced by attention and a feed-forward network (FFN)</td></tr><tr><td>W is 2×4</td><td>the output projection d_model × V, where V can exceed a hundred thousand</td></tr><tr><td>softmax over 4 words</td><td>softmax over the whole vocabulary</td></tr><tr><td>target “cute”</td><td>the real next token in the training data</td></tr><tr><td>−ln p</td><td>the same cross-entropy, averaged over positions included in the loss</td></tr></tbody></table></div>
<p>When earlier layers are trainable, backpropagation passes the gradient with respect to h back through them. This connects learning a better representation to raising the target token’s probability.</p>
<h2 id="applications">Optional practice with LLMs and agents</h2>
<p>Keep the teddy bear but change the question. So far we checked which word came next in a text. Now try two new tasks. All probabilities and tool responses below are synthetic. No store is connected.</p>
<details id="reward"><summary>Example 1 · What is the average score if either answer can appear?</summary>
<p>Ask for one word describing how the bear feels to the touch. Sample from just two complete answers. “Soft” occurs with probability 80% and earns 1 point for describing texture. “Cute” occurs with probability 20% and earns 0 under this rule.</p>
<p>Call the score R. Its value depends on the draw, so R is a <strong>random variable</strong>. Weight each possible score by its probability and add to get the <strong>expectation</strong>. To measure spread, average the squared deviations from that mean using the same probabilities. This is the <strong>variance</strong>.</p>
<div class="math">Mean E[R] = 0.8 × 1 + 0.2 × 0 = 0.8<br>Variance Var(R) = 0.8 × (1 − 0.8)² + 0.2 × (0 − 0.8)² = 0.16</div>
<p>One draw earns 0 or 1. The long-run average is 0.8. Awarding a fixed 0.8 every time would give the same mean and zero variance. Increasing expected reward is the starting point for <a href="l4-policy-gradient.html">policy gradients in Lecture 4</a>.</p>
<details><summary>One step further · How far have we moved from equal probabilities?</summary>
<p>In the order “soft”, “cute”, the current distribution is P = [0.8, 0.2] and the reference is Q = [0.5, 0.5]. For <strong>KL divergence</strong>, take the natural log of each answer’s probability ratio and average using the current probabilities.</p>
<div class="math">KL(P ‖ Q) = 0.8 ln(0.8 ÷ 0.5) + 0.2 ln(0.2 ÷ 0.5) ≈ 0.1927<br>KL(Q ‖ P) = 0.5 ln(0.5 ÷ 0.8) + 0.5 ln(0.5 ÷ 0.2) ≈ 0.2231</div>
<p>Reversing the order also changes the averaging weights. KL measures how the distributions differ. The scoring rule tells us which answers meet the request. See <a href="l3-rlhf.html">rewards and KL in Lecture 3</a>.</p>
</details>
</details>
<details id="agent"><summary>Example 2 · Can the assistant promise that two teddy bears are available?</summary>
<p>A customer asks, “Do you have two brown teddy bears in stock?” The model generates a request using a product code from our mock catalogue.</p>
<div class="math"><code>{"name":"check_stock","arguments":{"sku":"bear-brown"}}</code></div>
<p><strong>Can we tell yet?</strong> The request identifies the product. The host must check the tool, arguments and permissions before executing the query. Open each possible outcome for the same request.</p>
<details><summary>Success with <code>{"available":3}</code></summary>
<p>3 ≥ 2, so we can say “There were 3 in stock when I checked, enough for two.” The query neither reserved the items nor placed an order.</p>
</details>
<details><summary>Timeout with <code>{"error":"timeout"}</code></summary>
<p>“I couldn’t confirm availability this time.” A timeout leaves the count unknown. Treating it as zero would invent a result.</p>
</details>
<p>The weights are identical in both cases. The host puts different tool results into the context and the model uses them to generate its reply. This is how <a href="#part-13">inference</a> fits into <a href="l6-tools.html">tool calling in Lecture 6</a>.</p>
</details>
<p class="source">Supplementary machine learning background with synthetic examples for practice, outside the numbered slide sections.</p>
</section>
