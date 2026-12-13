---
slug: background
title: "Motivation: from counting to learned representations"
collection: cme295
lecture: 1
lang: en
description: "Predict the next word in “dogs like ___” from three sentences, then see why training on cats can change a prediction about dogs."
order: 30
kind: lesson
status: published
tags: ["N-gram", "NNLM"]
---

<section id="background">
<div class="tag">Lecture 1 supplement · From word counts to vectors</div>

<p><strong>Given only these three sentences, what probability would you assign to “naps” after “dogs like ___”?</strong> Put everyday knowledge aside for a moment. What evidence can you find in the rows below?</p>
<div class="table-wrap"><table class="component-table"><caption>The text used for training is called a corpus. Each row is one sentence.</caption><thead><tr><th scope="col">Who</th><th scope="col">Verb</th><th scope="col">Next word</th></tr></thead><tbody>
<tr><td>cats</td><td>like</td><td><strong>naps</strong></td></tr>
<tr><td>cats</td><td>like</td><td>games</td></tr>
<tr class="selected"><td>dogs</td><td>like</td><td>games</td></tr>
</tbody></table></div>
<p>We have seen “naps” after “like”, but only “games” after “dogs like”. Both observations are true. <strong>How much context you keep changes which examples you count.</strong></p>
<p class="small muted">The corpus, token splits, vectors, weights and predictions are synthetic teaching examples. Treat each cell as one token and count sentences separately.</p>

<h2 id="counting">1. Which examples belong in the denominator?</h2>
<p>A language model assigns probabilities to possible next tokens. One simple approach is to find every occurrence of the given context and count how often the target follows it. The resulting fraction is a frequency estimate of a <strong>conditional probability</strong>.</p>
<div class="math">P(naps | like)<br>Read this as “the probability of naps next, given that the previous word was like”.<br>The known context goes on the right of the bar and the prediction on the left.</div>
<ol>
<li><strong>Find the denominator.</strong> Each row contains “like”, so there are 3 chances to observe what follows.</li>
<li><strong>Find the numerator.</strong> Only the first row continues with “naps”, giving 1 match.</li>
<li><strong>Divide.</strong> P(naps | like) = 1/3. The remaining probability is P(games | like) = 2/3.</li>
</ol>
<p>An <strong>N-gram</strong> contains N consecutive tokens, including the one to predict. For instance, “like naps” contains 2 tokens and is called a bigram. With the last slot reserved for the answer, the model can use up to N−1 preceding tokens.</p>
<details><summary>Predict first · Does looking one word further back raise or lower P(naps | dogs like)?</summary>
<p>It drops to 0. Adding “dogs” leaves only the third row. That row ends in “games”, so P(naps | dogs like) = 0/1 = 0. For “cats like”, both of the first two rows count, giving 1/2.</p>
</details>
<div class="table-wrap"><table class="component-table"><caption>Same blank, different amounts of context</caption><thead><tr><th scope="col">Model</th><th scope="col">Context</th><th scope="col">Chance of naps</th></tr></thead><tbody>
<tr><th scope="row">Bigram</th><td>like</td><td>1/3 ≈ 33.3%</td></tr>
<tr><th scope="row">Trigram</th><td>dogs like</td><td>0/1 = 0%</td></tr>
</tbody></table></div>
<p>One extra word distinguishes cats from dogs, but the sample shrinks from 3 rows to 1. The more specific the context, the harder it is to find repeated examples of many combinations in a finite corpus. This is <strong>data sparsity</strong>.</p>
<details><summary>Optional · How does the probability of a whole sentence differ from that of one word?</summary>
<p>Mark the start and end of each sentence with [BOS] and [EOS]. A bigram model uses only the preceding token at each step. Multiply the conditional probabilities along the path for “dogs like naps”.</p>
<div class="math">[BOS] → dogs　1/3<br>dogs → like　1/1<br>like → naps　1/3<br>naps → [EOS]　1/1<br>Whole sentence　1/3 × 1 × 1/3 × 1 = 1/9</div>
<p>The full sentence never appeared, yet the bigram model assigns it positive probability because every adjacent pair appeared. Our earlier 1/3 answered only what comes after “like”.</p>
</details>

<h2 id="unseen">2. Does unseen mean impossible?</h2>
<p>Two different things can happen when a trigram model relies on raw counts.</p>
<ul>
<li><strong>Familiar context, unseen continuation.</strong> We saw “dogs like” but it was followed by “naps” 0 times. The result is 0/1 = 0. This reflects the record in this corpus.</li>
<li><strong>Unseen context.</strong> We know both “cats” and “dogs”, but they never occur together as “cats dogs”. Looking up what follows would give 0/0, which provides no estimate.</li>
</ul>
<details><summary>Can counts alone help? Try backoff and smoothing</summary>
<p><strong>Backoff</strong> shortens the context. For the unseen “cats dogs”, look up just “dogs”. Its only recorded successor is “like”.</p>
<p><strong>Smoothing</strong> reserves some probability for unseen continuations. Restrict the choice to “naps” and “games”. Adding 1 to each count after “dogs like” changes [0, 1] to [1, 2]. Now “naps” gets 1/3. This matches the bigram estimate for a different reason.</p>
</details>
<p>Suppose we add one more record of “cats like naps”. Does the “dogs like” row of the raw trigram table change? <strong>No.</strong> Each row keeps separate counts. We would like a model that can reuse patterns across contexts.</p>

<h2 id="part-2">3. What does it mean to learn a representation?</h2>
<p>A model needs a numerical way to represent context. A short list of adjustable numbers representing a word is its <strong>word vector</strong>. During training the model adjusts these numbers based on prediction errors. Many examples together determine which features help prediction.</p>
<p>For example, the neural network language model (NNLM) described by Bengio and colleagues in 2003 trained word vectors together with a prediction network. Here is a simplified view.</p>
<ol>
<li><strong>Look up the words.</strong> One embedding table holds a row per word. With 5 words and 2 numbers per row, its shape is 5 × 2.</li>
<li><strong>Combine them.</strong> Place the rows for “dogs” and “like” side by side in order to form a 1 × 4 input. A feedforward network transforms the numbers into prediction scores.</li>
<li><strong>Check against the text.</strong> Convert scores to probabilities and compute the <a href="basics.html#part-8">loss</a>. Backpropagation gives gradients that the optimiser can use to update the word vectors involved and the network weights.</li>
</ol>
<p>“Cats” and “dogs” have their own vectors. The key is that <strong>the same scoring rule processes both.</strong> Changing it can affect more than one context. Applying a learned pattern to a new combination is an example of <strong>generalisation</strong>.</p>

<h2 id="shared-update">4. Why does training on cats change a prediction about dogs?</h2>
<p>Focus on the last layer. Hold two context vectors fixed and restrict the options to “naps” and “games”. To isolate the effect of shared weights, we choose the vectors by hand and <strong>train once on the first row, “cats like naps”</strong>. The numbers illustrate a single step and do not come from fitting the three sentences.</p>
<div class="math">“cats like”　[1, 0]<br>“dogs like”　[0.8, 0.6]<br>Each context is 1 × 2. The scoring matrix W is 2 × 2.<br>The product gives 1 × 2 scores in the order naps, games.</div>
<p>Initially W is all zeros, so both contexts get scores [0, 0] and split the probability evenly. After one update on cats, a unit of the first feature adds 0.5 to the score for “naps” and subtracts 0.5 from the score for “games”. The second feature still has weights of 0.</p>
<div class="table-wrap"><table class="component-table"><caption>The shared scoring matrix W after the update</caption><thead><tr><th scope="col">Feature</th><th scope="col">naps</th><th scope="col">games</th></tr></thead><tbody>
<tr><th scope="row">1</th><td>+0.5</td><td>−0.5</td></tr>
<tr><th scope="row">2</th><td>0</td><td>0</td></tr>
</tbody></table></div>
<p>Multiply [0.8, 0.6] for “dogs like” by the same matrix. Its first entry is also positive, so the update affects it too.</p>
<div class="math">naps　0.8 × 0.5 + 0.6 × 0 = 0.4<br>games　0.8 × (−0.5) + 0.6 × 0 = −0.4<br>Exponentials　≈ [1.4918, 0.6703]<br>P(naps)　≈ 1.4918 ÷ (1.4918 + 0.6703) ≈ 69.0%</div>
<div class="bars"><strong>Probability of “naps” before and after one update</strong>
<div class="barrow"><span>Before</span><div class="track"><div class="fill" style="width:50%"></div></div><span>Both 50%</span></div>
<div class="barrow"><span>Cats</span><div class="track"><div class="fill" style="width:73.1%"></div></div><span>73.1%</span></div>
<div class="barrow"><span>Dogs</span><div class="track"><div class="fill" style="width:69.0%"></div></div><span>69.0%</span></div>
</div>
<p>Dogs never appeared in the training step and their context vector stayed fixed. The shared W changed. <strong>We need fresh data to tell whether the new prediction is better.</strong> The 69.0% here illustrates the effect of one update.</p>
<details><summary>Optional · Where do +0.5 and −0.5 come from?</summary>
<p>Use <a href="basics.html#part-10">backpropagation</a> and gradient descent from the toolbox. The first row targets “naps”, written [1, 0]. Subtract the target from the initial probabilities to get the score gradient [0.5, 0.5] − [1, 0] = [−0.5, 0.5].</p>
<p>The first feature of “cats like” is 1, so the first row of the gradient for W is 1 × [−0.5, 0.5]. The second feature is 0, so the second gradient row is all zeros. At learning rate 1, subtracting the gradient gives [0.5, −0.5] in the first row. These are also the scores for cats. <a href="basics.html#part-7">Exponentiating and normalising</a> gives “naps” about 73.1%.</p>
</details>
<details><summary>Try it · Would a context vector of [0, 1] also favour “naps” more?</summary>
<p>No. Its first entry is 0, so multiplying the changed row by 0 removes its contribution. The second row stayed fixed. Scores remain [0, 0] and “naps” still gets 50%. The effect of sharing a matrix depends on how we represent each context.</p>
</details>

<h2 id="cosine">5. How similar are the vectors?</h2>
<p>Plot a pair of numbers as a point on a plane and draw an arrow from the origin to it. <strong>Cosine similarity</strong> compares the directions of two such arrows. For nonzero vectors the result is 1 for the same direction, 0 for perpendicular arrows and −1 for opposite directions.</p>
<svg viewBox="0 0 320 170" role="img" aria-label="The cats vector points right. The dogs vector goes 0.8 right and 0.6 up. Both have length 1." style="display:block;width:100%;max-width:420px;margin:auto">
<path d="M36 16V133H298 M36 37H164V133" fill="none" stroke="var(--muted)" stroke-dasharray="3 4"/>
<path d="M36 133H196L187 129M196 133L187 137" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
<path d="M36 133L164 37L154 39M164 37L159 46" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
<g fill="var(--muted)" font-size="12"><text x="18" y="147">0</text><text x="5" y="41">0.6</text><text x="154" y="152">0.8</text><text x="192" y="152">1</text></g>
<g font-size="13" font-weight="600"><text x="173" y="41" fill="var(--accent)">dogs like [0.8, 0.6]</text><text x="206" y="125" fill="var(--ink)">cats like [1, 0]</text></g>
</svg>
<div class="math">Cosine = dot product ÷ product of lengths<br>Dot product　1 × 0.8 + 0 × 0.6 = 0.8<br>Length for cats　√(1² + 0²) = 1<br>Length for dogs　√(0.8² + 0.6²) = 1<br>Similarity　0.8 ÷ (1 × 1) = 0.8</div>
<p>The 0.8 describes how closely these two example vectors align. It does not give “naps” an 80% probability. Our 69.0% came from the scoring matrix and softmax. Cosine similarity alone cannot establish that two words are synonyms either.</p>
<details><summary>Optional · Try the word vectors in the embedding chapter</summary>
<p>In the <a href="embedding.html#part-4">three-dimensional teaching table</a>, “teddy bear” is [0.9, 0.8, −0.2] and “cute” is [0.7, 0.9, −0.1]. Their dot product is 1.37, their lengths are about 1.2207 and 1.1446, and the cosine is about 0.981. Their directions are close in this table even though one names an object and the other describes a quality.</p>
<p>The same table gives about 0.985 for “reading” and “book”, −0.333 for “teddy bear” and “reading”, and −0.784 for “cute” and the full stop. Scaling one vector by 2 multiplies both the dot product and the denominator by 2, leaving the cosine unchanged.</p>
</details>
<p><strong>Return to the opening question.</strong> Counting asks what followed exactly the same context. Learned representations let us ask whether a scoring rule learned elsewhere can help here too. Both methods first need a choice of text units. Next, try <a href="tokens.html">different ways to split the same sentence</a>.</p>
<p class="source">Supplementary reading based on sections 1.1–1.3 of the repository’s LLM foundations reference. For the related course material see Lecture 1 PDF pages 24–31 on tokenisation and 33–44 on word representations, counting the cover as page 1.</p>
</section>
