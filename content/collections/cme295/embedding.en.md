---
slug: embedding
title: "Token representation"
collection: cme295
lecture: 1
lang: en
description: "Look up three IDs, use a one-hot vector to select a row, work through a training update and see how context changes a representation."
order: 50
kind: lesson
status: published
tags: ["Embedding", "One-hot"]
---

<section id="embedding" class="switch">
<div class="tag">Lecture 1 · Token representations · PDF pages 33–44</div>

<p><strong>If 小狗 (dog) already has ID 1, why replace it with a list of numbers?</strong> In the <a href="tokens.html#token-ids">previous vocabulary</a>, 小猫 (cat) has ID 0, 小狗 has ID 1 and 爱 (like) has ID 2. By numerical distance, dog is equally close to cat and like. Renumber the entries and the distances change even though the meanings stay the same.</p>
<p>We want the model to learn relationships from usage. Give each token a row of adjustable numbers called an <strong>embedding vector</strong>. Together the rows form an <strong>embedding table</strong>. The tokeniser supplies an ID and the model uses it to retrieve the row.</p>

<h2 id="part-2">1. What does an ID look up?</h2>
<p>Give each token 2 numbers. For instance, the row for 小狗 is <strong>[0.4, 0.4]</strong>. The ordered pair forms a two-dimensional vector. Each number is a <a href="basics.html#vector-components">component</a> that can change independently. Components can be negative and need not sum to 1.</p>
<p>Call the embedding table E. With vocabulary size <strong>V = 5</strong> and dimension <strong>d = 2</strong>, E has 5 rows and 2 columns, giving 5 × 2 = 10 learnable numbers, or parameters. The ID and token on the left are labels to help us read the table.</p>
<h3 id="part-3">Try it · How does a one-hot vector select a row?</h3>
<p>Imagine a switch for each row. Set the one you want to 1 and all the others to 0. Read the switches from top to bottom to get a <strong>one-hot encoding</strong>. Before picking 玩球 (play ball), predict where the 1 will move.</p>
<input type="radio" name="emb" id="emb-a" checked>
<input type="radio" name="emb" id="emb-b">
<input type="radio" name="emb" id="emb-c">
<div class="controls" role="group" aria-label="Choose a token in the sentence"><label for="emb-a">小狗</label><label for="emb-b">爱</label><label for="emb-c">玩球</label></div>
<div class="table-wrap emb-lookup"><table class="component-table"><caption>Teaching example · The two component columns form E</caption>
<thead><tr><th scope="col">ID</th><th scope="col">Token</th><th scope="col">Dim 1</th><th scope="col">Dim 2</th><th scope="col">Switch</th></tr></thead>
<tbody>
<tr><th scope="row">0</th><td>小猫</td><td>0.7</td><td>0.3</td><td>0</td></tr>
<tr class="emb-dog"><th scope="row">1</th><td>小狗</td><td>0.4</td><td>0.4</td><td><span>0</span><b>1</b></td></tr>
<tr class="emb-like"><th scope="row">2</th><td>爱</td><td>−0.1</td><td>0.8</td><td><span>0</span><b>1</b></td></tr>
<tr><th scope="row">3</th><td>睡觉</td><td>0.2</td><td>−0.4</td><td>0</td></tr>
<tr class="emb-play"><th scope="row">4</th><td>玩球</td><td>0.5</td><td>−0.3</td><td><span>0</span><b>1</b></td></tr>
</tbody></table></div>
<div class="panel panel-a"><p class="math">小狗 · ID 1 · Row 2<br>[0, <strong>1</strong>, 0, 0, 0] × E<br>= E[1] = <strong>[0.4, 0.4]</strong></p></div>
<div class="panel panel-b"><p class="math">爱 · ID 2 · Row 3<br>[0, 0, <strong>1</strong>, 0, 0] × E<br>= E[2] = <strong>[−0.1, 0.8]</strong></p></div>
<div class="panel panel-c"><p class="math">玩球 · ID 4 · Row 5<br>[0, 0, 0, 0, <strong>1</strong>] × E<br>= E[4] = <strong>[0.5, −0.3]</strong></p></div>
<p><strong>E is the entire embedding matrix.</strong> Only the “Dim 1” and “Dim 2” columns above form E, with 5 rows and 2 columns. <strong>E[2] is one row.</strong> For example, choose 爱. IDs start at 0, so ID 2 selects the third row. The 1 multiplies both entries in that row, while the other four rows get multiplied by 0. Adding down each column leaves [−0.1, 0.8]. E stays fixed when you switch tokens.</p>
<p class="def"><strong>Why do 5 switches retrieve just 2 numbers?</strong> A one-hot vector needs one slot per vocabulary entry, so its length is V. The model designer chooses the embedding dimension d, usually smaller than V. Training adjusts the d values in the row. The ID still determines the switches.</p>
<details><summary>Work it out · Why does multiplication retrieve a row?</summary>
<p>Take 小狗. Multiply the 5 switches by the corresponding 5 entries of the first column of E and add the products. Repeat for the second column.</p>
<div class="math">Component 1<br>0 × 0.7 + <strong>1 × 0.4</strong> + 0 × (−0.1) + 0 × 0.2 + 0 × 0.5 = 0.4<br>Component 2<br>0 × 0.3 + <strong>1 × 0.4</strong> + 0 × 0.8 + 0 × (−0.4) + 0 × (−0.3) = 0.4</div>
<p>Only the selected row contributes to each column. The shapes agree too. Multiplying (1 × 5) by (5 × 2) gives (1 × 2). Implementations generally look up the row by ID directly, avoiding the work of creating and multiplying all those zeros.</p>
</details>
<details><summary>Why learn vectors if we already have one-hot encodings?</summary>
<p>A <strong>dot product</strong> multiplies corresponding components and adds the results. The switches for 小猫 are [1, 0, 0, 0, 0] and those for 小狗 are [0, 1, 0, 0, 0]. The two 1s never line up, so the dot product is 0. Replace 小猫 with 爱 and the result is still 0.</p>
<p>Any two distinct one-hot vectors have this property, called <strong>orthogonality</strong>. They distinguish identities but give no clue which tokens have similar uses. Learned embeddings can share nonzero components, allowing training to adjust their relative directions.</p>
</details>

<h2 id="sequence">2. How do three IDs become a matrix?</h2>
<p>Look up <strong>[1, 2, 4]</strong> for the sentence 小狗爱玩球 in order and stack the vectors from top to bottom. The leftmost column shows the position in the sentence. The two columns on the right hold the numbers the model receives.</p>
<div class="table-wrap"><table class="component-table emb-sequence"><caption>Input matrix X · One row per position</caption>
<thead><tr><th scope="col">Position</th><th scope="col">Lookup</th><th scope="col">Dim 1</th><th scope="col">Dim 2</th></tr></thead>
<tbody>
<tr><th scope="row">1 · 小狗</th><td>E[1]</td><td>0.4</td><td>0.4</td></tr>
<tr><th scope="row">2 · 爱</th><td>E[2]</td><td>−0.1</td><td>0.8</td></tr>
<tr><th scope="row">3 · 玩球</th><td>E[4]</td><td>0.5</td><td>−0.3</td></tr>
</tbody></table></div>
<p><strong>Why is E 5 × 2 while X is 3 × 2?</strong> E has one row per vocabulary entry, giving V × d. X has one row per input position, giving n × d. With sequence length n = 3, we retrieve 6 numbers. The embedding table still has its original 10 parameters.</p>
<details><summary>Guess first · Does 小狗爱小狗 need one fewer row?</summary>
<p>It still needs 3 rows. For [1, 2, 1], rows 1 and 3 both retrieve E[1], so both contain [0.4, 0.4]. One row of parameters can serve several positions.</p>
<p>Stack the 3 one-hot vectors in order to write all the lookups as a single multiplication. A (3 × 5) matrix times a (5 × 2) matrix gives a (3 × 2) matrix.</p>
</details>

<h2 id="learning">3. Where do the numbers come from?</h2>
<p>Training from scratch usually starts with small random values in the table. The model uses them to predict an answer. A <strong>loss</strong> measures the error against the target. Working backwards through the calculation tells us how each parameter affects the loss. We then adjust the parameters by a small amount.</p>
<p>Pages 36–40 use a different vocabulary with 6 English words to predict <strong>cute</strong> after <strong>A</strong>. Each of these three lists answers a different question.</p>
<div class="table-wrap"><table class="component-table"><caption>Slide example · V = 6, d = 2</caption><thead><tr><th scope="col">Question</th><th scope="col">Values</th></tr></thead>
<tbody>
<tr><th scope="row">Which word went in?</th><td>[1, 0, 0, 0, 0, 0]</td></tr>
<tr><th scope="row">What vector did A retrieve?</th><td>[0.2, 0.9]</td></tr>
<tr><th scope="row">Which word might come next?</th><td>[0.2, <strong>0.4</strong>, 0.1, 0.1, 0.1, 0.1]</td></tr>
</tbody></table></div>
<p>A second weight matrix turns the middle pair of numbers into scores, and softmax converts those to probabilities. The target cute is the 2nd entry, with probability 0.4. <strong>The vector [0.2, 0.9] alone cannot determine 0.4.</strong> The slides omit the full scoring weights.</p>
<p>A prediction exercise used to learn word vectors is a <strong>proxy task</strong>. Page 34 gives two directions for Word2Vec. CBOW uses nearby words to predict the centre word. Skip-gram uses the centre word to predict nearby words. Predicting the next word simplifies the demonstration.</p>
<details><summary>Optional · Update the row for 小狗 by hand</summary>
<p>Return to the Chinese table. After 小狗, choose only between 爱 (like) and 睡觉 (sleep). For this exercise, fix the scoring rule so component 1 scores 爱 and component 2 scores 睡觉 directly.</p>
<ol>
<li>Both scores equal 0.4. Applying <a href="basics.html#part-7">softmax</a> gives [0.5, 0.5]. The correct answer is 爱, giving the target [1, 0].</li>
<li>With softmax and cross-entropy loss, the gradient with respect to the scores equals the probabilities minus the target. The scores here are the row itself, so its gradient is [0.5, 0.5] − [1, 0] = [−0.5, 0.5].</li>
<li>Use a learning rate of 0.2 for <a href="basics.html#part-11">gradient descent</a>. The new row is [0.4, 0.4] − 0.2 × [−0.5, 0.5] = <strong>[0.5, 0.3]</strong>.</li>
</ol>
<p>Recompute the probability of 爱 to get exp(0.5) ÷ (exp(0.5) + exp(0.3)) ≈ 55.0%. The ID is still 1. Future lookups in the updated table retrieve the new vector. In practice many components typically contribute to a score, and individual dimensions rarely have assigned meanings.</p>
</details>

<h2 id="part-4">4. How can we compare vector directions?</h2>
<p>Page 33 illustrates the move from one-hot encodings to learned embeddings with teddy bear, soft and book. Here we revisit the three-dimensional teaching table from the <a href="background.html#cosine">motivation section</a>, using cute as the adjective. These values were chosen by hand to compare directions.</p>
<div class="table-wrap"><table class="component-table"><caption>Separate example · V = 5, d = 3</caption>
<thead><tr><th scope="col">Token</th><th scope="col">Dim 1</th><th scope="col">Dim 2</th><th scope="col">Dim 3</th></tr></thead><tbody>
<tr><th scope="row">teddy bear</th><td>0.9</td><td>0.8</td><td>−0.2</td></tr>
<tr><th scope="row">cute</th><td>0.7</td><td>0.9</td><td>−0.1</td></tr>
<tr><th scope="row">reading</th><td>−0.3</td><td>0.1</td><td>0.8</td></tr>
<tr><th scope="row">book</th><td>−0.2</td><td>0.2</td><td>0.7</td></tr>
<tr><th scope="row">.</th><td>0.0</td><td>−0.4</td><td>0.1</td></tr>
</tbody></table></div>
<p>Picture each vector as an arrow starting at the origin. We can compare directions using <strong>cosine similarity</strong>. First find the length of each arrow, then use those lengths to remove the effect of scale from the dot product.</p>
<h4 id="vector-length">Where do the numbers 1.49, 1.31 and 0.74 under the square roots come from?</h4>
<p><strong>Read across one row.</strong> Multiply each number by itself and add the results to get the squared length. As in the Pythagorean theorem, take the square root to get the length. For a three-dimensional vector [x, y, z], the length is √(x² + y² + z²).</p>
<div class="math"><strong>Teddy bear</strong>　[0.9, 0.8, −0.2]<br>Squared length = 0.9² + 0.8² + (−0.2)²<br>= 0.81 + 0.64 + 0.04 = 1.49<br>Length = <strong>√1.49 ≈ 1.2207</strong></div>
<p>The last term is (−0.2) × (−0.2) = 0.04. A negative number times itself is positive. Repeat for the other two rows.</p>
<div class="math"><strong>Cute</strong>　[0.7, 0.9, −0.1]<br>0.7² + 0.9² + (−0.1)² = 0.49 + 0.81 + 0.01 = 1.31<br>Length = <strong>√1.31 ≈ 1.1446</strong><br><br><strong>Reading</strong>　[−0.3, 0.1, 0.8]<br>(−0.3)² + 0.1² + 0.8² = 0.09 + 0.01 + 0.64 = 0.74<br>Length = <strong>√0.74 ≈ 0.8602</strong></div>
<h4>Why multiply the two lengths in the denominator?</h4>
<p>Doubling the length of the teddy bear arrow doubles its dot product with another vector even though its direction stays fixed. To compare directions alone, divide each nonzero vector by its own length. This gives two arrows of length 1. In their dot product, each pair of components carries both divisors, so we get <strong>the original dot product ÷ (first length × second length)</strong>.</p>
<div class="math"><strong>Teddy bear and cute</strong><br>Dot product = 0.9 × 0.7 + 0.8 × 0.9 + (−0.2) × (−0.1) = 1.37<br>Length product = √1.49 × √1.31 ≈ 1.3971<br>Cosine similarity ≈ 1.37 ÷ 1.3971 ≈ <strong>0.981</strong><br><br><strong>Teddy bear and reading</strong><br>Dot product = 0.9 × (−0.3) + 0.8 × 0.1 + (−0.2) × 0.8 = −0.35<br>Length product = √1.49 × √0.74 ≈ 1.0500<br>Cosine similarity ≈ −0.35 ÷ 1.0500 ≈ <strong>−0.333</strong></div>
<p>Both comparisons use teddy bear, so both denominators contain √1.49. The lengths are positive. The negative sign in the second result comes from the dot product.</p>
<p>Teddy bear and cute point in more similar directions here. They can occur together without being interchangeable. Similarity also gives no direct probability for the next word.</p>

<h2 id="part-5">5. Which row do we use for a word with two meanings?</h2>
<p>Suppose <code>bank</code> has the same ID in both sentences and we keep the model parameters fixed. Look for clues to the meaning using only the text up to that word.</p>
<div class="table-wrap"><table class="component-table"><thead><tr><th scope="col">Text so far</th><th scope="col">Lookup</th><th scope="col">Likely meaning</th></tr></thead><tbody>
<tr><td>I deposited cash at the <strong>bank</strong></td><td>Same row</td><td>Financial institution</td></tr>
<tr><td>We sat on the river <strong>bank</strong></td><td>Same row</td><td>River’s edge</td></tr>
</tbody></table></div>
<p>The ID retrieves exactly the same <strong>initial embedding</strong> both times. Layers that combine information across positions can use deposited cash in one case and river in the other to produce different <strong>contextual representations</strong>. The encoder diagram on page 104 shows the step from adding position information to incorporating context.</p>
<p><strong>Return to 小狗爱小狗.</strong> Both occurrences of 小狗 retrieve the same row, but their positions and preceding words differ, so later representations may differ too. Next, explore <a href="neural-nets.html#part-2">how Word2Vec learns vectors and how networks handle order</a>.</p>
<p class="source">Lecture 1 PDF page 33 compares two token representations, pages 34–44 cover Word2Vec and page 104 illustrates contextual representations, counting the cover as page 1. The Chinese lookup, matrix multiplication, two-choice update, three-dimensional comparisons and bank sentences are teaching examples, independent of real model outputs.</p>
</section>
