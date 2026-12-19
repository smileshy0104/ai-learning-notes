---
slug: neural-nets
title: "Word2Vec, RNNs and LSTMs"
collection: cme295
lecture: 1
lang: en
description: "Reverse a sentence, trace recurrent states, try three LSTM gate settings and watch translation attention shift between source words."
order: 60
kind: lesson
status: published
tags: ["RNN", "LSTM", "Word2Vec"]
---

<section id="neural-nets">
<div class="tag">Lecture 1 · Word2Vec / RNN / LSTM / Early attention · PDF pages 34–55</div>

<p><strong>我爱你 means “I love you”. 你爱我 means “You love me”. How can a model tell who loves whom?</strong> Treat each Chinese character as a token. The <a href="embedding.html#sequence">embedding lookup</a> retrieves the same three rows in a different order. Adding them together would give exactly the same result for both sentences.</p>
<p>First we will see how Word2Vec learns each row. Then an RNN will read the rows in order. As a sequence grows longer, the model needs to decide which information to keep. An LSTM gives it control over memory, and attention lets a translation model look back at the source.</p>

<h2 id="part-2">1. How does Word2Vec learn from a sentence?</h2>
<p><strong>Last time we looked up a row by ID. Who put the numbers in that row?</strong> Word2Vec starts each word with a row of values, usually small random numbers. It uses those numbers to predict words and adjusts them based on how well it does. The text supplies the answers, so we can give it sentences without specifying the vectors we want.</p>
<p>Start with one kind of exercise, <strong>Skip-gram</strong>. In the sentence from slide 34, pick <strong>teddy</strong> and look one word to either side. This range is the <strong>context window</strong>.</p>
<div class="math" lang="en">A　cute　<strong>[teddy]</strong>　bear　is　reading</div>
<p><strong>Step 1. Make two exercises from the text.</strong> We see the sentence, but the model sees only the centre word. Each neighbour takes a turn as the answer.</p>
<div class="table-wrap"><table class="component-table"><thead><tr><th scope="col">Example</th><th scope="col">Input</th><th scope="col">Target for scoring</th></tr></thead><tbody>
<tr><th scope="row">1</th><td>teddy</td><td>cute</td></tr>
<tr><th scope="row">2</th><td>teddy</td><td>bear</td></tr>
</tbody></table></div>
<p>Both inputs are identical, so the model gives the same probability distribution for both. We check the probability of cute in the first exercise and bear in the second. <strong>Giving both neighbours a little more probability can improve both predictions at once.</strong></p>
<p><strong>Step 2. Use the vector to predict.</strong> Remember the <a href="embedding.html#part-3">embedding table E</a>? Here we call it W₁. Look up the row for teddy in W₁. A second table W₂ uses that row to score every candidate, and <a href="basics.html#part-7">softmax</a> turns the scores into probabilities.</p>
<p><strong>Step 3. Change the row and try again.</strong> In this supplementary example we use the six words in the sentence as our vocabulary. To isolate the effect of the vector, hold the scoring table fixed and adjust only the two numbers for teddy. Take one update using the mean loss of both examples in a single batch.</p>
<div class="table-wrap"><table class="component-table"><caption>Teaching example · The same W₂ scores both predictions</caption><thead><tr><th scope="col">What to check</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>
<tr class="selected"><th scope="row">Row for teddy in W₁</th><td>[0, 0]</td><td>[0.2, 0.2]</td></tr>
<tr><th scope="row">Probability of cute</th><td>16.7%</td><td>19.0%</td></tr>
<tr><th scope="row">Probability of bear</th><td>16.7%</td><td>19.0%</td></tr>
<tr><th scope="row">Mean loss</th><td>1.792</td><td>1.663</td></tr>
</tbody></table></div>
<p><strong>Where is the result of learning stored?</strong> The next lookup of teddy gives [0.2, 0.2]. Those numbers keep changing during training. These two examples gave us one update. Learning how a word is used in different settings takes repeated practice across many sentences.</p>
<details id="word2vec-update"><summary>Work it out · Where did the two 0.2s come from if the text never gave us those numbers?</summary>
<p>Write the vector for teddy as [x, y]. For easy arithmetic, let x score cute and y score bear. Give the other four words a score of 0. In ordinary training W₂ usually learns too, and several components contribute to each score.</p>
<div class="math">Vocabulary order　A, cute, teddy, bear, is, reading<br>Scores　[0, x, 0, y, 0, 0]<br>Shape　(1, 2) × (2, 6) → (1, 6)</div>
<p>Start with [0, 0]. All six scores are zero, so each word gets 1/6. In the two exercises, cute is the answer half the time and bear the other half. As in the <a href="basics.html#batch-feedback">two-example gradient calculation</a>, the gradient for each score is its predicted probability minus its share of the targets.</p>
<div class="math">Gradient for x = 1/6 − 1/2 = −1/3<br>Gradient for y = 1/6 − 1/2 = −1/3<br>With learning rate 0.6, both entries get the same update<br>New value = 0 − 0.6 × (−1/3) = 0.2</div>
<p>Apply softmax again. Two scores are now 0.2 and the other four are still 0. The two neighbours receive equal probabilities, so the two losses are equal as well.</p>
<div class="math">Before　1/6 ≈ 16.7%<br>After　exp(0.2) ÷ (2 × exp(0.2) + 4 × exp(0)) ≈ 19.0%<br>Mean loss　−ln(1/6) ≈ 1.792 → −ln(0.189576…) ≈ 1.663</div>
<p>The value 0.2 depends on the starting vector, scoring rule and learning rate. Different choices can give different values.</p>
</details>
<details><summary>Try it · Move the centre to bear. Which two exercises do we get?</summary>
<p>Look at <strong>teddy [bear] is</strong>. The pairs are bear → teddy and bear → is. We now look up and adjust the row for bear in W₁. The previous target bear has become the input.</p>
</details>
<p><strong>Why can words with similar uses develop similar vectors?</strong> In “I like apples” and “I like pears”, both apples and pears predict the neighbour “like”. They use the same scoring table. If they encounter similar neighbours in many sentences, they repeatedly receive similar signals. Even antonyms can have similar neighbours, so closeness alone cannot establish identical meanings.</p>
<p>This use of prediction to learn vectors is called a <strong>proxy task</strong>. Page 34 also introduces CBOW. Compare which words we give the model and which we ask it to predict in the same window.</p>
<div class="table-wrap"><table class="component-table"><caption>Two directions from page 34 · An illustrative window</caption>
<thead><tr><th scope="col">Method</th><th scope="col">Given</th><th scope="col">Predict</th></tr></thead><tbody>
<tr><th scope="row">CBOW<br>Continuous bag of words</th><td>cute and bear</td><td>teddy in the middle</td></tr>
<tr><th scope="row">Skip-gram</th><td>teddy in the middle</td><td>cute and bear separately</td></tr>
</tbody></table></div>
<p>CBOW adds or averages the surrounding word vectors. Swapping the left and right words leaves the result unchanged, hence “bag of words”.</p>

<h3 id="part-3">How do we get from A to cute?</h3>
<p>Return to pages 35–40 for a separate exercise. The slides use only the right neighbour, giving the model A and asking it to predict cute. The input and scoring weights change. Keep the six words in the order <strong>A, cute, teddy, bear, is, reading</strong>, omitting the full stop. V = 6 gives 6 candidates and d = 2 gives each word 2 numbers.</p>
<div class="net-flow" aria-label="Steps from input to prediction">
<div><strong>Input · One-hot vector for A</strong><span>[1, 0, 0, 0, 0, 0]</span></div>
<small>↓　Look up a row in W₁ (6 × 2)</small>
<div><strong>Hidden layer · Vector for A</strong><span>[0.2, 0.9]</span></div>
<small>↓　Multiply by W₂ (2 × 6), then apply softmax</small>
<div><strong>Output · Probabilities for 6 words</strong><span>[0.2, <b>0.4</b>, 0.1, 0.1, 0.1, 0.1]</span></div>
</div>
<p>We call the middle row a <strong>hidden layer</strong> because the training example specifies the input and target but leaves those two values for the model to learn. With row vectors the shape goes from 1 × 6 to 1 × 2 and back to 1 × 6. The slides give the probabilities and omit the full W₂, so [0.2, 0.9] alone cannot determine the probabilities.</p>

<h3 id="part-4">Why is there still a loss if the right word ranks first?</h3>
<p>The correct answer, cute, occupies slot 2 in the vocabulary. Its target is [0, 1, 0, 0, 0, 0]. The slides give it the highest probability, 40%. <a href="basics.html#part-8">Cross-entropy loss</a> depends on how much probability the answer received. Switch predictions to see the loss change while the rank stays fixed.</p>
<div class="switch net-demo">
<input type="radio" name="w2v" id="w2v-1" checked>
<input type="radio" name="w2v" id="w2v-2">
<div class="controls" role="group" aria-label="Compare predictions"><label for="w2v-1">Slide · 40%</label><label for="w2v-2">What if · 76%</label></div>
<div class="panel panel-w2v1">
<div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:40%"></div></div><span>40%</span></div>
<div class="barrow"><span>All others</span><div class="track"><div class="fill" style="width:60%"></div></div><span>60%</span></div>
<p class="math">Loss = −ln(0.40) ≈ <strong>0.916</strong></p>
</div>
<div class="panel panel-w2v2">
<div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:76%"></div></div><span>76%</span></div>
<div class="barrow"><span>All others</span><div class="track"><div class="fill" style="width:24%"></div></div><span>24%</span></div>
<p class="math">Loss = −ln(0.76) ≈ <strong>0.274</strong></p>
</div>
</div>
<p>ln is the natural logarithm. As the probability of the right word approaches 1, loss approaches 0. The second prediction is hypothetical. Page 41 changes the input to cute, so it cannot show what happened to the prediction for A after training.</p>
<h3 id="part-5">How do the two tables change?</h3>
<p>Even a correct guess can leave room for adjustment. <a href="basics.html#part-10">Backpropagation</a> works up the diagram from the loss to calculate how sensitive it is to the scoring weights W₂ and the embeddings W₁. Here the two tables are separate and the input only looks up A. The gradient through that lookup reaches only the A row of W₁. After an update, looking up A retrieves the adjusted vector.</p>
<h3 id="part-6">What happens when the same word appears again?</h3>
<p>With training complete and parameters fixed, a Word2Vec lookup returns the same row for a word in any sentence. That is a <strong>static word vector</strong>. To tell whether 我 or 你 preceded 爱, we need a way to bring information forward from the previous step.</p>

<h2 id="part-7">2. How does an RNN remember what it just read?</h2>
<p>A <strong>recurrent neural network (RNN)</strong> reads one position at a time. It passes a set of numbers called the <strong>hidden state</strong> to the next step. The same calculation repeats at every position, hence the term “recurrent”.</p>
<div class="net-chain" aria-label="Read three positions and pass the state forward"><div>我<strong>h₁</strong></div><span>→</span><div>爱<strong>h₂</strong></div><span>→</span><div>你<strong>h₃</strong></div></div>
<p>Each arrow carries a state forward. At step t, the network takes the current input vector xₜ and the preceding state hₜ₋₁ to compute a new hₜ. Pages 46–50 unfold this loop over time. Each state can also be used to predict the next word.</p>
<div class="math">hₜ = f(hₜ₋₁, xₜ)<br>New state = same rule applied to old state and current input</div>
<p>Shrink each vector to a single number. Assign 我 the value 1, 爱 the value 0 and 你 the value −1. Start with h₀ = 0. Multiply the old state by 0.5, add the input and use <strong>tanh (hyperbolic tangent)</strong> to squash the result between −1 and 1. The signs are arbitrary teaching choices.</p>
<div class="math">hₜ = tanh(0.5 × hₜ₋₁ + xₜ)</div>
<p><strong>Swap the subject and object.</strong> Watch the middle token, 爱. Its input is 0 both times. Why does its state change?</p>
<div class="switch net-demo">
<input type="radio" name="rnn" id="rnn-forward" checked>
<input type="radio" name="rnn" id="rnn-reverse">
<div class="controls" role="group" aria-label="Choose word order"><label for="rnn-forward">我爱你 · I love you</label><label for="rnn-reverse">你爱我 · You love me</label></div>
<div class="panel">
<div class="net-chain"><div>我 · 1<strong>0.762</strong></div><span>→</span><div>爱 · 0<strong>0.363</strong></div><span>→</span><div>你 · −1<strong>−0.674</strong></div></div>
<div class="math">h₁ = tanh(0.5 × 0 + 1) ≈ 0.762<br>h₂ = tanh(0.5 × h₁ + 0) ≈ 0.363<br>h₃ = tanh(0.5 × h₂ − 1) ≈ −0.674</div>
</div>
<div class="panel">
<div class="net-chain"><div>你 · −1<strong>−0.762</strong></div><span>→</span><div>爱 · 0<strong>−0.363</strong></div><span>→</span><div>我 · 1<strong>0.674</strong></div></div>
<div class="math">h₁ = tanh(0.5 × 0 − 1) ≈ −0.762<br>h₂ = tanh(0.5 × h₁ + 0) ≈ −0.363<br>h₃ = tanh(0.5 × h₂ + 1) ≈ 0.674</div>
</div>
</div>
<p>爱 retrieves the same vector but receives a different h₁, so h₂ changes. This shows sensitivity to order. It does not establish that the model understands who loves whom. Keep full precision between steps and round only the displayed results.</p>
<details><summary>Optional · How do we align shapes with more components?</summary>
<p>Use a 1 × 2 input row and a 1 × 3 hidden state. To align them, multiply the input by a 2 × 3 matrix and the previous state by a 3 × 3 matrix. Both results are 1 × 3. Add them and a 1 × 3 bias row, then apply tanh to each component.</p>
<div class="math">hₜ = tanh(xₜ Wₓ + hₜ₋₁ Wₕ + b)</div>
<p>Every step shares Wₓ, Wₕ and the bias b. Longer sentences take more steps with the same weights.</p>
</details>
<details><summary>Where do the tasks on page 51 read out the result?</summary>
<ul><li><strong>Sentence classification</strong> can use the final state to decide the sentiment of a review.</li><li><strong>Sequence labelling</strong> assigns a label at each step, for instance to identify names of people or places.</li><li><strong>Generation</strong> can predict a new word at each step. Translation reads the source and then produces a target sentence that may differ in length.</li></ul>
</details>
<h3 id="distance">Can an early clue survive many steps?</h3>
<p>Imagine reading “I put the key in the blue box” and being asked several paragraphs later which box contains the key. The clue “blue” has to survive many updates. The current state may lose it. During training the signal travelling back from the final question to early positions can also shrink. This is the <a href="basics.html#part-14">vanishing gradient</a> problem.</p>
<p>In our scalar example each step multiplies the previous state by 0.5, and the slope of tanh is at most 1. After 10 steps backwards, at most 0.5¹⁰ ≈ 0.00098 of the gradient magnitude remains along this path. This bound applies to this example. Other weights can also make gradients grow.</p>

<h2 id="part-8">3. How does an LSTM decide what to keep, write and read?</h2>
<p>The <strong>long short-term memory (LSTM)</strong> network on page 52 is a type of RNN first proposed in 1997. It passes two sets of numbers forward. The <strong>cell state c</strong> carries content that can persist, and the <strong>hidden state h</strong> is the representation exposed for use at this step. Both go to the next step.</p>
<p>Think of a gate as an adjustable valve. A common LSTM uses the current input and previous hidden state to compute gate values between 0 and 1 for each component. A value closer to 1 lets more through.</p>
<div class="table-wrap"><table class="component-table"><thead><tr><th scope="col">Gate</th><th scope="col">Controls</th><th scope="col">Near 1</th></tr></thead><tbody>
<tr><th scope="row">Forget f</th><td>How much old content to keep</td><td>Keep most</td></tr>
<tr><th scope="row">Input i</th><td>How much of the candidate to write</td><td>Write most</td></tr>
<tr><th scope="row">Output o</th><td>How much to expose now</td><td>Expose most</td></tr>
</tbody></table></div>
<p>The candidate g is the new content proposed by the network. Follow one component. First add the old content retained and the new content written. Then decide how much to expose.</p>
<div class="net-flow">
<div><strong>Update the cell state</strong><span>cₜ = f × cₜ₋₁ + i × g</span></div>
<small>↓　Apply tanh, then the output gate</small>
<div><strong>Compute the hidden state</strong><span>hₜ = o × tanh(cₜ)</span></div>
</div>
<p>Start with old content 0.8, candidate 0.4 and a fixed input gate of 0.25. Each case writes 0.25 × 0.4 = 0.1. Compare each change with the baseline. <strong>Which change shrinks h while preserving c?</strong></p>
<div class="switch net-demo">
<input type="radio" name="lstm" id="lstm-base" checked>
<input type="radio" name="lstm" id="lstm-forget">
<input type="radio" name="lstm" id="lstm-output">
<div class="controls" role="group" aria-label="Compare gate settings"><label for="lstm-base">Baseline</label><label for="lstm-forget">Keep less</label><label for="lstm-output">Expose less</label></div>
<div class="panel">
<div class="math">f = 0.9　i = 0.25　o = 0.8<br>cₜ = 0.9 × 0.8 + 0.1 = <strong>0.82</strong><br>hₜ = 0.8 × tanh(0.82) ≈ <strong>0.540</strong></div>
<p>We keep 0.72 from the old content and add 0.1. The gates control separate operations, so their values need not sum to 1.</p>
</div>
<div class="panel">
<div class="math">f = 0.1　i = 0.25　o = 0.8<br>cₜ = 0.1 × 0.8 + 0.1 = <strong>0.18</strong><br>hₜ = 0.8 × tanh(0.18) ≈ <strong>0.142</strong></div>
<p>Reducing only the forget gate leaves 0.08 of the old content. Both states change. The forget gate value measures the fraction kept.</p>
</div>
<div class="panel">
<div class="math">f = 0.9　i = 0.25　o = 0.1<br>cₜ = 0.9 × 0.8 + 0.1 = <strong>0.82</strong><br>hₜ = 0.1 × tanh(0.82) ≈ <strong>0.068</strong></div>
<p>Reducing only the output gate leaves c at 0.82 in this step while h shrinks. A clue can remain in the cell even if the current output uses little of it.</p>
</div>
</div>
<details><summary>Who adjusts the gates in practice?</summary>
<p>We set the values by hand to see their effects. A common LSTM combines the current input and previous h. Each gate uses its own learned weights to score that combination and applies the sigmoid function to the scores. A score of 0 gives a gate value of 0.5. Higher scores open the gate further. Training learns the weights, and the gate values vary with the input at each step.</p>
</details>
<p>With a forget gate near 1 and little new content written, old content can travel many steps along c. This also provides a path for gradients to pass more easily. An LSTM can still forget. Like a basic RNN it needs the preceding state to complete each step, although separate samples and matrix operations within a step can run in parallel.</p>

<h2 id="part-9">4. Can a translator look back at the source?</h2>
<p>Pages 54–55 introduce translation attention proposed by Bahdanau and colleagues in 2014. An <strong>encoder</strong> reads the source and a <strong>decoder</strong> writes the translation. Some early models passed only one fixed-length representation of the whole sentence to the decoder. Long sentences made details harder to retain.</p>
<p>Keep the encoder states from all positions. For each new target word, the decoder scores the source positions according to its current needs, applies softmax to get weights and sums the weighted states. The result is a <strong>context vector</strong>.</p>
<p>The slides show 5 source positions, grouping teddy bear in one box. The translation is <span lang="fr">Un ours en peluche mignon lit</span>. Switch the target word to see which row gets the largest weight. These weights are illustrative.</p>
<div class="switch net-demo">
<input type="radio" name="align" id="align-cute" checked>
<input type="radio" name="align" id="align-read">
<div class="controls" role="group" aria-label="Choose the French target word"><label for="align-cute">mignon · cute</label><label for="align-read">lit · reads</label></div>
<div class="panel">
<div class="barrow"><span>A</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div>
<div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:70%"></div></div><span>70%</span></div>
<div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div>
<div class="barrow"><span>is</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div>
<div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div>
<p>For mignon, cute receives the largest weight. The English adjective comes before the bear, while the French adjective can follow it.</p>
</div>
<div class="panel">
<div class="barrow"><span>A</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div>
<div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div>
<div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div>
<div class="barrow"><span>is</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div>
<div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:70%"></div></div><span>70%</span></div>
<p>For lit, reading receives the largest weight. The 70% tells us how heavily the model reads this source position. It cannot tell us the probability of generating lit.</p>
</div>
</div>
<details><summary>Work it out · How do weights become a context vector?</summary>
<p>Take the same component from each source state and assign [0.2, 0.8, 0.4, 0.2, −0.6] in source order. Keep these numbers fixed and change only the weights.</p>
<div class="math">mignon<br>0.05 × 0.2 + 0.70 × 0.8 + 0.10 × 0.4 + 0.05 × 0.2 + 0.10 × (−0.6) = 0.56<br>lit<br>0.05 × 0.2 + 0.05 × 0.8 + 0.10 × 0.4 + 0.10 × 0.2 + 0.70 × (−0.6) = −0.31</div>
<p>Repeat for each component. With d numbers per source state, a 1 × 5 weight row times a 5 × d matrix gives a 1 × d context vector.</p>
</details>
<p>The target side reads the source side here, an example of <strong>cross-attention</strong>. When positions read other positions in the same sequence, we arrive at the next topic, <a href="attention.html#part-2">self-attention</a>.</p>

<h2 id="recap">Recap · What information is available at 爱?</h2>
<div class="table-wrap"><table class="component-table"><caption>Extending the comparison on page 53</caption><thead><tr><th scope="col">Method</th><th scope="col">Available information</th></tr></thead><tbody>
<tr><th scope="row">Static lookup</th><td>Both occurrences of 爱 retrieve the same row</td></tr>
<tr><th scope="row">Basic RNN</th><td>Current vector and previous h</td></tr>
<tr><th scope="row">LSTM</th><td>Current vector and previous h and c</td></tr>
<tr><th scope="row">Translation attention</th><td>The decoder can also read source positions as needed</td></tr>
</tbody></table></div>
<h3 id="part-10">Optional · What do we keep after training Word2Vec?</h3>
<p>For tasks that only need static word vectors, a common choice is to save the input embedding table W₁. In the single-word example the selected row gives the hidden vector. Continuing the original prediction task also requires the corresponding output weights.</p>
<h3 id="part-11">Optional · How does negative sampling save work?</h3>
<p>A full softmax scores every vocabulary entry. Skip-gram with <strong>negative sampling</strong> changes the training question. Take (teddy, bear) from a real window as a positive pair. Sample words from a noise distribution to form negatives, say (teddy, apple) and (teddy, train). Score the 3 pairs separately to learn to distinguish observed pairs from sampled ones.</p>
<p>A sampled word can happen to be related to teddy. Its label comes from the sampling process. The separate binary scores are unnormalised across the vocabulary, so we cannot read them directly as next-word probabilities.</p>
<details><summary>How else can we learn static word vectors?</summary>
<p><strong>GloVe</strong> aggregates word co-occurrences across a corpus and fits their log counts with vector dot products and biases. <strong>fastText</strong> also uses contiguous character fragments, allowing similar spellings to share information and helping represent unseen words. The usual static vectors from both methods stay fixed across sentences.</p>
</details>
<p class="source">Lecture 1 PDF pages 34–44 cover Word2Vec, 45–51 RNNs, 52 LSTMs, 53 a comparison and 54–55 translation attention, counting the cover as page 1. The 76% comparison, Chinese recurrence, gate settings and translation weights are teaching examples. Negative sampling, GloVe and fastText are supplementary.</p>
</section>
