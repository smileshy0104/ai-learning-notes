---
slug: attention
title: "Self-attention"
collection: cme295
lecture: 1
lang: en
description: "Follow one query from the teddy bear example through scores, weights and values. Experiment with queries and read a complete attention matrix."
order: 70
kind: lesson
status: published
tags: ["Attention", "QKV"]
---

<section id="attention" class="switch">
<div class="tag">Lecture 1 · Self-attention · PDF pages 57–62</div>

<h2 id="part-2">How does “teddy bear” read the words around it?</h2>
<p>In “A cute teddy bear is reading”, you know who is cute and who is reading. But if you only had the vector (a list of numbers) for “teddy bear”, how could you tell what the bear is doing in this sentence?</p>
<p><strong>Self-attention lets each position gather information from the same input and produce a new vector that incorporates context.</strong> “Self” means the query and the material it reads come from the same sequence. Each position can read itself and other permitted positions.</p>
<p>Follow pages 58–61 and focus on a single query from “teddy bear”. For easy arithmetic we keep 3 positions and list them in the order <strong>teddy bear, cute, reading</strong>. All three can read one another. Tokenisation, vectors, weights and outputs are teaching examples. Calculations use full precision and round for display.</p>

<h2 id="roles">What do Q, K and V do?</h2>
<p>Imagine looking for books in a library. You have a request, check the labels on books and decide how much material to take from each. You can draw on several books at once.</p>
<div class="attn-roles">
<div><strong>Q · Query</strong>What do I need?<span>The request from “teddy bear”</span></div>
<div><strong>K · Key</strong>What can match?<span>A label for each position</span></div>
<div><strong>V · Value</strong>What do I read?<span>Content from each position</span></div>
</div>
<p>Each position plays all three roles. Multiply its input vector by three different weight matrices to get a query, a key and a value. Each transformation is a <strong>projection</strong>. Training adjusts the matrices. A new input then produces new Q, K and V.</p>
<p class="def"><strong>Q and K determine how much to read. V supplies the content.</strong> Capitals Q, K and V denote whole tables. Lowercase q, k and v refer to individual rows. A subscript indicates position, so k₂ is the key for “cute”.</p>

<h2 id="one-query">Work through one row, from match to output</h2>
<p>Consider one attention head, a single set of matching and mixing operations. Fix the query for “teddy bear” at <strong>q₁ = [1, 0]</strong>. Use the keys for scoring and save the values for the last step.</p>
<div class="table-wrap"><table class="attn-data"><thead><tr><th scope="col">Position</th><th scope="col">Key k</th><th scope="col">Value v</th></tr></thead><tbody>
<tr><th scope="row">1 · teddy bear</th><td>[1, 0]</td><td>[1, 0]</td></tr>
<tr><th scope="row">2 · cute</th><td>[0, 1]</td><td>[0, 2]</td></tr>
<tr><th scope="row">3 · reading</th><td>[1, 1]</td><td>[1, 1]</td></tr>
</tbody></table></div>
<p><strong>① Match. Which keys fit?</strong> Multiply corresponding components and add the products. This <a href="basics.html#part-2">dot product</a> gives one score per key.</p>
<div class="math">teddy bear　[1, 0] · [1, 0] = 1 × 1 + 0 × 0 = 1<br>cute　[1, 0] · [0, 1] = 1 × 0 + 0 × 1 = 0<br>reading　[1, 0] · [1, 1] = 1 × 1 + 0 × 1 = 1</div>
<p><strong>② Scale. Why divide by √2?</strong> Each key has 2 components, so its dimension dₖ = 2. Adding more terms in a dot product tends to increase the spread of the scores. Dividing by √dₖ helps keep softmax from concentrating the weights too sharply too soon.</p>
<div class="math">[1, 0, 1] ÷ √2 ≈ [0.7071, 0, 0.7071]</div>
<p><strong>③ Allocate shares.</strong> Use <a href="basics.html#part-7">softmax</a> to obtain weights that sum to 1. Apply the exponential function exp to each score and divide each result by their sum.</p>
<div class="math">Exponentials　≈ [2.0281, 1, 2.0281]<br>Sum　≈ 2.0281 + 1 + 2.0281 = 5.0562<br>Divide each term　≈ [0.4011, 0.1978, 0.4011]</div>
<p>“Cute” scores 0 but still gets 1 ÷ 5.0562 ≈ 19.78% of the weight because exp(0) = 1. “Teddy bear” and “reading” tie at about 40.11% each.</p>
<p><strong>④ Mix. How do three shares produce two numbers?</strong> Return to the values v. Each has 2 components. First take a weighted sum of component 1 across positions, then reuse the same weights for component 2.</p>
<div class="attn-mix">
<div><strong>teddy bear</strong>0.4011 × [1, 0]<span>≈ [0.4011, 0]</span></div>
<div><strong>cute</strong>0.1978 × [0, 2]<span>≈ [0, 0.3956]</span></div>
<div><strong>reading</strong>0.4011 × [1, 1]<span>≈ [0.4011, 0.4011]</span></div>
</div>
<div class="math">Component 1　0.4011 + 0 + 0.4011 ≈ 0.802<br>Component 2　0 + 0.3956 + 0.4011 ≈ 0.797<br>Head output at “teddy bear”　z₁ ≈ [0.802, 0.797]</div>
<p>The bear’s own value [1, 0] had a 0 in component 2. That component now contains contributions from both “cute” and “reading”. This is exactly how context enters the position. <strong>The 3 weights correspond to 3 positions. The 2 output numbers correspond to the 2 components of a value.</strong> See the basic toolbox for <a href="basics.html#vector-components">what components do and how the next layer combines them</a>.</p>
<details><summary>Try it · What if only the value for “cute” changes from [0, 2] to [0, 4]?</summary><p>The query and keys stay fixed, so the weights stay fixed. Component 1 also stays the same. Component 2 increases by about 0.1978 × (4 − 2) = 0.3956, giving approximately [0.802, 1.192]. A vector component can exceed 1.</p></details>
<details><summary>Optional · Why scale by key dimension rather than position count?</summary><p>Suppose the terms in a dot product are independent, each with mean 0 and variance 1. Summing dₖ terms gives variance dₖ and standard deviation √dₖ. The position count determines how many dot products we compute. The key dimension determines how many terms each sums. Without scaling, the weights here are about [0.4223, 0.1554, 0.4223]. Scaling preserves the ranking while changing the shares.</p></details>

<h2 id="try-query">Change the query. Which weight will grow?</h2>
<p>Keep the keys and values fixed. Change only the query at “teddy bear”. Try <strong>[0, 0]</strong>, then <strong>[2, −2]</strong> and <strong>[−2, 2]</strong>. Predict which position will get the most weight each time before checking the bars and output.</p>
<p><strong>Where does the denominator come from?</strong> Apply exp to each scaled score. Add the 3 results to get the total at the bottom of the table. Divide each result by that same total to get its weight. The calculations use full precision, so the rounded percentages on display may add up to 99.99%.</p>
<input type="radio" name="qpreset" id="qpreset-1" checked>
<input type="radio" name="qpreset" id="qpreset-2">
<input type="radio" name="qpreset" id="qpreset-3">
<input type="radio" name="qpreset" id="qpreset-4">
<input type="radio" name="qpreset" id="qpreset-5">
<div class="controls" role="group" aria-label="Choose the query vector"><span>Choose q:</span><label for="qpreset-1">q=[1,0]</label><label for="qpreset-2">q=[2,−2]</label><label for="qpreset-3">q=[0,0]</label><label for="qpreset-4">q=[2,2]</label><label for="qpreset-5">q=[−2,2]</label></div>
<div class="panel panel-p1">
<p class="attn-observation">The second component is 0, so only the first component of each key counts. “Teddy bear” and “reading” tie.</p>
<div class="grid"><div><strong class="attn-label" id="part-3">Share read</strong><div class="bars"><div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:40.11%"></div></div><span>40.1%</span></div><div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:19.78%"></div></div><span>19.8%</span></div><div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:40.11%"></div></div><span>40.1%</span></div></div></div><div><strong class="attn-label" id="part-4">Aggregated output vector</strong><div class="math">0.401 × [1,0] + 0.198 × [0,2] + 0.401 × [1,1] ≈ [0.802, 0.797]</div></div></div>
<div class="table-wrap"><table class="attn-weights"><caption>The full computation for one query: q = [1, 0], d_k = 2</caption>
<thead><tr><th scope="col">Position</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">exp(score)</th><th scope="col">Divide by total</th><th scope="col">Weight</th></tr></thead>
<tbody>
<tr><th scope="row">teddy bear</th><td>[1,0]</td><td>[1,0]</td><td>1.000</td><td>0.7071</td><td>exp(0.7071) ≈ 2.0281</td><td>2.0281 ÷ 5.0562</td><td>40.11%</td></tr>
<tr><th scope="row">cute</th><td>[0,1]</td><td>[0,2]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 5.0562</td><td>19.78%</td></tr>
<tr><th scope="row">reading</th><td>[1,1]</td><td>[1,1]</td><td>1.000</td><td>0.7071</td><td>exp(0.7071) ≈ 2.0281</td><td>2.0281 ÷ 5.0562</td><td>40.11%</td></tr>
</tbody>
<tfoot><tr><th scope="row" colspan="5">Total</th><td><span>Σ exp</span><b>5.0562</b></td><td></td><td><span>Total weight</span>100%</td></tr></tfoot></table></div>
</div>
<div class="panel panel-p2">
<p class="attn-observation">The key for “reading” is [1, 1], so its dot product is 2 − 2 = 0. “Teddy bear” scores 2 and wins. Even the negative score for “cute” gets some weight.</p>
<div class="grid"><div><strong class="attn-label" id="part-5">Share read</strong><div class="bars"><div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:76.79%"></div></div><span>76.8%</span></div><div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:4.54%"></div></div><span>4.5%</span></div><div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:18.67%"></div></div><span>18.7%</span></div></div></div><div><strong class="attn-label" id="part-6">Aggregated output vector</strong><div class="math">0.768 × [1,0] + 0.045 × [0,2] + 0.187 × [1,1] ≈ [0.955, 0.277]</div></div></div>
<div class="table-wrap"><table class="attn-weights"><caption>The full computation for one query: q = [2, −2], d_k = 2</caption>
<thead><tr><th scope="col">Position</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">exp(score)</th><th scope="col">Divide by total</th><th scope="col">Weight</th></tr></thead>
<tbody>
<tr><th scope="row">teddy bear</th><td>[1,0]</td><td>[1,0]</td><td>2.000</td><td>1.4142</td><td>exp(1.4142) ≈ 4.1133</td><td>4.1133 ÷ 5.3564</td><td>76.79%</td></tr>
<tr><th scope="row">cute</th><td>[0,1]</td><td>[0,2]</td><td>-2.000</td><td>-1.4142</td><td>exp(-1.4142) ≈ 0.2431</td><td>0.2431 ÷ 5.3564</td><td>4.54%</td></tr>
<tr><th scope="row">reading</th><td>[1,1]</td><td>[1,1]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 5.3564</td><td>18.67%</td></tr>
</tbody>
<tfoot><tr><th scope="row" colspan="5">Total</th><td><span>Σ exp</span><b>5.3564</b></td><td></td><td><span>Total weight</span>100%</td></tr></tfoot></table></div>
</div>
<div class="panel panel-p3">
<p class="attn-observation">All dot products are 0. Each exponential is 1, so each position gets 1/3. The output is the mean of the three value vectors.</p>
<div class="grid"><div><strong class="attn-label" id="part-7">Share read</strong><div class="bars"><div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:33.33%"></div></div><span>33.3%</span></div><div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:33.33%"></div></div><span>33.3%</span></div><div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:33.33%"></div></div><span>33.3%</span></div></div></div><div><strong class="attn-label" id="part-8">Aggregated output vector</strong><div class="math">0.333 × [1,0] + 0.333 × [0,2] + 0.333 × [1,1] ≈ [0.667, 1.000]</div></div></div>
<div class="table-wrap"><table class="attn-weights"><caption>The full computation for one query: q = [0, 0], d_k = 2</caption>
<thead><tr><th scope="col">Position</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">exp(score)</th><th scope="col">Divide by total</th><th scope="col">Weight</th></tr></thead>
<tbody>
<tr><th scope="row">teddy bear</th><td>[1,0]</td><td>[1,0]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 3.0000</td><td>33.33%</td></tr>
<tr><th scope="row">cute</th><td>[0,1]</td><td>[0,2]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 3.0000</td><td>33.33%</td></tr>
<tr><th scope="row">reading</th><td>[1,1]</td><td>[1,1]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 3.0000</td><td>33.33%</td></tr>
</tbody>
<tfoot><tr><th scope="row" colspan="5">Total</th><td><span>Σ exp</span><b>3.0000</b></td><td></td><td><span>Total weight</span>100%</td></tr></tfoot></table></div>
</div>
<div class="panel panel-p4">
<p class="attn-observation">“Reading” gets 2 from each component for a total of 4. The other two score 2 each, so “reading” gets about two thirds.</p>
<div class="grid"><div><strong class="attn-label" id="part-9">Share read</strong><div class="bars"><div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:16.36%"></div></div><span>16.4%</span></div><div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:16.36%"></div></div><span>16.4%</span></div><div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:67.28%"></div></div><span>67.3%</span></div></div></div><div><strong class="attn-label" id="part-10">Aggregated output vector</strong><div class="math">0.164 × [1,0] + 0.164 × [0,2] + 0.673 × [1,1] ≈ [0.836, 1.000]</div></div></div>
<div class="table-wrap"><table class="attn-weights"><caption>The full computation for one query: q = [2, 2], d_k = 2</caption>
<thead><tr><th scope="col">Position</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">exp(score)</th><th scope="col">Divide by total</th><th scope="col">Weight</th></tr></thead>
<tbody>
<tr><th scope="row">teddy bear</th><td>[1,0]</td><td>[1,0]</td><td>2.000</td><td>1.4142</td><td>exp(1.4142) ≈ 4.1133</td><td>4.1133 ÷ 25.1453</td><td>16.36%</td></tr>
<tr><th scope="row">cute</th><td>[0,1]</td><td>[0,2]</td><td>2.000</td><td>1.4142</td><td>exp(1.4142) ≈ 4.1133</td><td>4.1133 ÷ 25.1453</td><td>16.36%</td></tr>
<tr><th scope="row">reading</th><td>[1,1]</td><td>[1,1]</td><td>4.000</td><td>2.8284</td><td>exp(2.8284) ≈ 16.9188</td><td>16.9188 ÷ 25.1453</td><td>67.28%</td></tr>
</tbody>
<tfoot><tr><th scope="row" colspan="5">Total</th><td><span>Σ exp</span><b>25.1453</b></td><td></td><td><span>Total weight</span>100%</td></tr></tfoot></table></div>
</div>
<div class="panel panel-p5">
<p class="attn-observation">“Cute” has the largest weight. Its value [0, 2] makes the second output component large. A component can exceed 1 even though weights sum to 1.</p>
<div class="grid"><div><strong class="attn-label" id="part-11">Share read</strong><div class="bars"><div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:4.54%"></div></div><span>4.5%</span></div><div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:76.79%"></div></div><span>76.8%</span></div><div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:18.67%"></div></div><span>18.7%</span></div></div></div><div><strong class="attn-label" id="part-12">Aggregated output vector</strong><div class="math">0.045 × [1,0] + 0.768 × [0,2] + 0.187 × [1,1] ≈ [0.232, 1.723]</div></div></div>
<div class="table-wrap"><table class="attn-weights"><caption>The full computation for one query: q = [-2, 2], d_k = 2</caption>
<thead><tr><th scope="col">Position</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">exp(score)</th><th scope="col">Divide by total</th><th scope="col">Weight</th></tr></thead>
<tbody>
<tr><th scope="row">teddy bear</th><td>[1,0]</td><td>[1,0]</td><td>-2.000</td><td>-1.4142</td><td>exp(-1.4142) ≈ 0.2431</td><td>0.2431 ÷ 5.3564</td><td>4.54%</td></tr>
<tr><th scope="row">cute</th><td>[0,1]</td><td>[0,2]</td><td>2.000</td><td>1.4142</td><td>exp(1.4142) ≈ 4.1133</td><td>4.1133 ÷ 5.3564</td><td>76.79%</td></tr>
<tr><th scope="row">reading</th><td>[1,1]</td><td>[1,1]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 5.3564</td><td>18.67%</td></tr>
</tbody>
<tfoot><tr><th scope="row" colspan="5">Total</th><td><span>Σ exp</span><b>5.3564</b></td><td></td><td><span>Total weight</span>100%</td></tr></tfoot></table></div>
</div>
<p class="small muted">The 5 presets work without scripts. With scripts enabled, the independent sliders below let you try other queries.</p>
<div id="slider-demo" hidden>
<strong class="attn-label" id="part-13">Adjust q continuously</strong><p>Keep component 1 at 1 and raise component 2. The dot product for “teddy bear” stays fixed, but its weight falls as the other positions compete for the same total.</p>
<div class="controls"><label for="q1">q dimension 1: <output id="q1-value">1.0</output></label><input id="q1" type="range" min="-2" max="2" step="0.1" value="1"><label for="q2">dimension 2: <output id="q2-value">0.0</output></label><input id="q2" type="range" min="-2" max="2" step="0.1" value="0"><button id="reset" type="button">reset</button></div>
<div class="table-wrap"><table class="attn-weights"><caption>Slider result: d_k = 2</caption>
<thead><tr><th scope="col">Position</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">exp(score)</th><th scope="col">Divide by total</th><th scope="col">Weight</th></tr></thead>
<tbody id="attention-table"></tbody>
<tfoot><tr><th scope="row" colspan="5">Total</th><td><span>Σ exp</span><b id="attention-exp-total"></b></td><td></td><td><span>Total weight</span>100%</td></tr></tfoot></table></div>
<div class="grid"><div><strong class="attn-label" id="part-14">Share read</strong><div id="attention-bars" class="bars"></div></div><div><strong class="attn-label" id="part-15">Aggregated output vector</strong><div id="attention-result" class="math" aria-live="polite"></div></div></div>
</div>

<h2 id="part-19">From one row to a full attention map</h2>
<p>Return to q₁ = [1, 0]. Give “cute” and “reading” their own queries, q₂ = [0, 1] and q₃ = [2, 2]. All three rows use the same keys and values. Repeating the calculation for each row produces the <strong>attention weight matrix A</strong>.</p>
<div class="table-wrap"><table class="attn-data attn-map"><caption>Rows are queries. Columns are positions read. Stronger shading indicates a larger weight.</caption>
<thead><tr><th scope="col">Query ↓</th><th scope="col">teddy bear</th><th scope="col">cute</th><th scope="col">reading</th></tr></thead>
<tbody>
<tr><th scope="row">teddy bear</th><td class="attn-mid">40.11%</td><td>19.78%</td><td class="attn-mid">40.11%</td></tr>
<tr><th scope="row">cute</th><td>19.78%</td><td class="attn-mid">40.11%</td><td class="attn-mid">40.11%</td></tr>
<tr><th scope="row">reading</th><td>16.36%</td><td>16.36%</td><td class="attn-high">67.28%</td></tr>
</tbody></table></div>
<p>The 40.11% in row 1, column 3 is the weight “teddy bear” gives “reading”. Looking the other way, row 3, column 1 is only 16.36%. <strong>Direction matters.</strong> Softmax operates on each row separately. Rows sum to 1. Columns have no such constraint.</p>
<div class="math">Multiply each row by the same V to get three outputs<br>teddy bear　z₁ ≈ [0.802, 0.797]<br>cute　z₂ ≈ [0.599, 1.203]<br>reading　z₃ ≈ [0.836, 1.000]</div>
<p>We still have 3 positions, each with its own contextual information. Attention weights distribute a share across input positions. Next-token probabilities come later, when the output layer scores the vocabulary.</p>

<h2 id="part-16">Read the matrix formula on the slide</h2>
<p>Stack the queries as rows of Q and the keys and values as rows of K and V. Each table has 3 rows and 2 columns. The transpose ᵀ turns each row of K into a column, so one multiplication gives all query–key dot products.</p>
<div class="math">QKᵀ　(3, 2) × (2, 3) → (3, 3)　one score per pair<br>A = softmax(QKᵀ / √2)　(3, 3)　weights by row<br>Z = AV　(3, 3) × (3, 2) → (3, 2)　one output per position</div>
<p>Page 62 combines these operations. Read from the inside out. Compute scores, divide by the square root of the key dimension, allocate weights by row and multiply by V.</p>
<div class="def"><strong>Attention(Q, K, V) = softmax(QKᵀ / √dₖ) V</strong></div>
<details><summary>Optional · How does one input X produce all three tables?</summary>
<p>Here is one set of teaching matrices that reproduces the map. Each inner bracket holds a row. X has 3 rows, each containing 3 input features. Every projection matrix has shape (3, 2), turning 3 features into 2 numbers.</p>
<div class="math">X = [[1,0,0], [0,1,0], [1,1,1]]<br>W_Q = [[1,0], [0,1], [1,1]]<br>W_K = [[1,0], [0,1], [0,0]]<br>W_V = [[1,0], [0,2], [0,−1]]</div>
<p>Take the input [1, 1, 1] for “reading”. All three components are 1, so multiplying by each matrix just adds its three rows.</p>
<div class="math">q₃ = [1, 0] + [0, 1] + [1, 1] = [2, 2]<br>k₃ = [1, 0] + [0, 1] + [0, 0] = [1, 1]<br>v₃ = [1, 0] + [0, 2] + [0, −1] = [1, 1]</div>
<p>For all positions together, Q = XW_Q, K = XW_K and V = XW_V. The W matrices are stored parameters learned in training. A is computed afresh from the current input. Adjusting q by hand isolates its effect.</p>
</details>
<details><summary>Optional · General shapes and combining heads</summary>
<p>n counts positions, d_model is the input width, d_k the query and key width, and d_v the value width. Queries and keys need matching components. Values can have a different width. Steps 1–5 compute one head. Step 6 combines multiple heads.</p>
<div class="table-wrap"><table><thead><tr><th>Step</th><th>What happens</th><th>Shape</th></tr></thead><tbody>
<tr><td>①</td><td>Multiply the input X by three learnable matrices to get Q, K, V</td><td>X: n×d_model → Q,K: n×d_k；V: n×d_v</td></tr>
<tr><td>②</td><td>Multiply Q by transposed K to get a score for every query–key pair</td><td>QKᵀ: n×n</td></tr>
<tr><td>③</td><td>Divide by √d_k to control scale (with large dimensions dot products grow and softmax becomes too sharp)</td><td>n×n</td></tr>
<tr><td>④</td><td>Softmax each row so every row sums to 1</td><td>n×n weight matrix A</td></tr>
<tr><td>⑤</td><td>Multiply A by V to aggregate information by weight</td><td>n×d_v</td></tr>
<tr><td>⑥</td><td>With multiple heads, concatenate the heads and multiply by W_O to return to d_model</td><td>n×d_model</td></tr>
</tbody></table></div>
<p>Each of n queries compares against n keys, giving n × n pair scores for full attention. Apply any causal mask before softmax. Each head has its own projections and weights. Concatenate the heads’ outputs at each position and mix with W_O. See <a href="components.html#part-3">multi-head attention</a>.</p>
</details>
<details><summary>Advanced example · 5 positions with key dimension 3</summary>
<p>Take a fresh example, “A / cute / teddy bear / is / reading”. Position 5, “reading”, has q = [1, 0, 1]. K and V are given for practice. Divide the dot products by √3, then subtract the largest score from each before exponentiation. The shift multiplies all exponentials by a common factor that cancels during normalisation.</p>
<div class="table-wrap"><table><caption>dot product → scale → subtract max → exp → normalise</caption><thead><tr><th>position</th><th>K</th><th>V</th><th>q · k</th><th>÷√3</th><th>− max</th><th>exp</th><th>weight</th></tr></thead><tbody><tr><th scope="row">A</th><td>[1, 1, 0]</td><td>[0.6, 0.2, 0.1]</td><td>1.000</td><td>0.577</td><td>-0.577</td><td>0.561</td><td>0.152</td></tr><tr><th scope="row">cute</th><td>[1, 0, 1]</td><td>[0.5, 0.1, 0.3]</td><td>2.000</td><td>1.155</td><td>0.000</td><td>1.000</td><td>0.271</td></tr><tr><th scope="row">teddy bear</th><td>[0, 1, 1]</td><td>[0.1, 0.7, 0.4]</td><td>1.000</td><td>0.577</td><td>-0.577</td><td>0.561</td><td>0.152</td></tr><tr><th scope="row">is</th><td>[1, 1, 1]</td><td>[0.2, 0.2, 0.2]</td><td>2.000</td><td>1.155</td><td>0.000</td><td>1.000</td><td>0.271</td></tr><tr><th scope="row">reading</th><td>[0, 0, 1]</td><td>[0.1, 0.3, 0.8]</td><td>1.000</td><td>0.577</td><td>-0.577</td><td>0.561</td><td>0.152</td></tr></tbody></table></div>
<div class="grid"><div><strong class="attn-label" id="part-17">Share read</strong><div class="bars"><div class="barrow"><span>A</span><div class="track"><div class="fill" style="width:15.2%"></div></div><span>15.2%</span></div><div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:27.1%"></div></div><span>27.1%</span></div><div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:15.2%"></div></div><span>15.2%</span></div><div class="barrow"><span>is</span><div class="track"><div class="fill" style="width:27.1%"></div></div><span>27.1%</span></div><div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:15.2%"></div></div><span>15.2%</span></div></div></div><div><strong class="attn-label" id="part-18">Weighted sum</strong><div class="math">0.152 × [0.6, 0.2, 0.1] + 0.271 × [0.5, 0.1, 0.3] + 0.152 × [0.1, 0.7, 0.4] + 0.271 × [0.2, 0.2, 0.2] + 0.152 × [0.1, 0.3, 0.8]<br>≈ [0.312, 0.264, 0.334]</div></div></div>
<p>Position 5 has its own value [0.1, 0.3, 0.8] and a mixed output of about [0.312, 0.264, 0.334]. The weights sum to 1 before rounding. The table shows three decimal places.</p>
</details>
<details><summary>Map practice · Which position gives “cat” the most weight?</summary><p>Here is a separate synthetic bidirectional attention map. Find the “cat” column and read downwards. Entries of 0.00 represent near-zero weights after rounding.</p>
<div class="table-wrap"><table><thead><tr><th>query ↓ / looked at →</th><th>The</th><th>cat</th><th>sat</th><th>on</th><th>the</th><th>mat</th><th>row sum</th></tr></thead><tbody>
<tr><th>The</th><td>0.85</td><td>0.10</td><td>0.00</td><td>0.00</td><td>0.05</td><td>0.00</td><td>1.00</td></tr>
<tr><th>cat</th><td>0.15</td><td>0.45</td><td>0.25</td><td>0.05</td><td>0.05</td><td>0.05</td><td>1.00</td></tr>
<tr><th>sat</th><td>0.05</td><td>0.50</td><td>0.20</td><td>0.15</td><td>0.05</td><td>0.05</td><td>1.00</td></tr>
<tr><th>on</th><td>0.00</td><td>0.05</td><td>0.55</td><td>0.15</td><td>0.05</td><td>0.20</td><td>1.00</td></tr>
<tr><th>the</th><td>0.05</td><td>0.00</td><td>0.00</td><td>0.15</td><td>0.70</td><td>0.10</td><td>1.00</td></tr>
<tr><th>mat</th><td>0.00</td><td>0.05</td><td>0.05</td><td>0.30</td><td>0.45</td><td>0.15</td><td>1.00</td></tr>
</tbody></table></div>
<p>“Sat” gives “cat” a weight of 0.50. In the reverse direction “cat” gives “sat” a weight of 0.25. Swapping the query and key changes which number you read.</p></details>

<h2 id="part-20">Can attention tell us what a pronoun refers to?</h2>
<p>Compare these sentences.<br>The animal didn’t cross the street because <strong>it</strong> was too <strong>tired</strong>.<br>The animal didn’t cross the street because <strong>it</strong> was too <strong>wide</strong>.</p>
<p>The first “it” likely means the animal, the second the street. Bidirectional self-attention lets the position “it” use the later adjective. In a causal decoder both prefixes are identical at “it”, so the position cannot yet use that difference.</p>
<p>Even a large weight on “animal” only shows that one head multiplied its value by a large coefficient in this computation. The value itself, other heads and later layers also affect the result. One weight cannot establish why a prediction was made.</p>

<h2 id="part-21">Self-attention, causal masking and cross-attention</h2>
<p>Ask where the query and key–value pairs come from, then which positions are visible.</p>
<ul><li><strong>Bidirectional self-attention</strong> can use valid positions on either side within the same sequence. The teddy bear example works this way.</li>
<li><strong>Causal self-attention</strong> also takes Q, K and V from the same sequence, but only current and earlier positions are visible. See how a <a href="mask.html">triangular mask</a> gives future positions weight 0.</li>
<li><strong>Cross-attention</strong> lets one sequence query another. In translation, for instance, the decoder supplies Q and the encoded source supplies K and V.</li></ul>
<details><summary>Check yourself · What shape results when 3 queries read 5 keys and each value has 2 components?</summary><p>Each query assigns weights to 5 positions, so A has shape (3, 5). Each mixture has 2 components, giving AV shape (3, 5) × (5, 2) → (3, 2). Query count sets the number of output rows and value width sets the number of columns.</p></details>
<p class="source">Lecture 1 PDF (cover counted as page 1). Pages 58–61 illustrate a single query, page 62 gives scaled dot-product attention, and pages 93–101 develop the matrix and multi-head calculations. Page 98 uses an unscaled product to show the structure. The worked examples apply scaling and softmax as on page 99. Numbers, experiments and checks are supplementary.</p>
</section>
