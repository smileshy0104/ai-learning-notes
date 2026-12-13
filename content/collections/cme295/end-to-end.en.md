---
slug: end-to-end
title: "End-to-end translation example"
collection: cme295
lecture: 1
lang: en
description: "Can the decoder still read cute after Un ours en peluche? Follow one word through seven decoding rounds, from English input to French prediction and training loss."
order: 110
kind: lesson
status: published
tags: ["Translation", "End-to-end"]
---

<section id="end-to-end">
<div class="tag">Lecture 1 · End-to-end translation · PDF pp. 79–115</div>
<div class="intro-example">
<div><span>English</span><span lang="en">A <strong>cute</strong> <u>teddy bear</u> is reading.</span></div>
<div><span>French</span><span lang="fr">Un <u>ours en peluche</u> <strong>mignon</strong> lit.</span></div>
</div>
<p>Both sentences describe a cute teddy bear reading. Look at the adjective: <strong>cute</strong> comes before the underlined phrase, but <strong>mignon</strong> comes after it. How can the model supply the adjective once it has written <em>Un ours en peluche</em>?</p>
<p>Imagine the English original lying beside a French draft. <strong>The encoder reads the whole original. The decoder can consult it again for every token it writes.</strong> End-to-end means the model learns the mapping from original to translation jointly, without a hand-written rule for where to move each word.</p>

<h2 id="part-2">1. Count the boxes: how many English input positions?</h2>
<p>Each box represents a unit called a token. Here <em>teddy bear</em> shares one box and the period has its own. <code>[BOS]</code> marks the beginning and <code>[EOS]</code> the end. Switch layouts and track the position of <em>cute</em>, counting from 0.</p>
<div class="switch net-demo">
<input type="radio" name="boundary" id="source-seven" checked><input type="radio" name="boundary" id="source-eight">
<div class="controls" role="group" aria-label="English input boundaries"><label for="source-seven">Worked example · 7</label><label for="source-eight">Slides · 8</label></div>
<div class="panel">
<div class="flow"><span class="chip">A</span><span class="chip">cute</span><span class="chip">teddy bear</span><span class="chip">is</span><span class="chip">reading</span><span class="chip">.</span><span class="chip">[EOS]</span></div>
<p>No start marker on the English side. A is at position 0 and <strong>cute at position 1</strong>. The encoder receives 7 rows.</p>
</div>
<div class="panel">
<div class="flow"><span class="chip">[BOS]</span><span class="chip">A</span><span class="chip">cute</span><span class="chip">teddy bear</span><span class="chip">is</span><span class="chip">reading</span><span class="chip">.</span><span class="chip">[EOS]</span></div>
<p>PDF pp. 82, 87 and 93 include the start marker. A is at position 1 and <strong>cute at position 2</strong>. The encoder receives 8 rows.</p>
</div>
</div>
<p>From here on, <strong>m = 7</strong> is the English input length. French still starts with <code>[BOS]</code>. PDF p. 114 groups <em>ours en peluche</em> in one box; we split it into 3 to show successive predictions. Actual boundaries depend on the <a href="tokens.html#token-ids">tokenizer</a>.</p>

<h2 id="part-3">2. Turn cute into a row of numbers</h2>
<p><strong>An ID says which token; a position says where it occurs.</strong> Suppose cute has vocabulary ID 7. Use it to fetch a row from the embedding table. Each row here has 4 numbers, so the width d = 4. Now add the <a href="components.html#part-2">positional encoding</a> for position 1.</p>
<div class="net-flow">
<div>Embedding for ID 7<span>[0.5, 0.3, −0.2, 0.1]</span></div>
<small>＋ Position 1 · [0.84, 0.54, 0.01, 1.00]</small>
<div>Encoder input for cute<span><b>[1.34, 0.84, −0.19, 1.10]</b></span></div>
</div>
<p>Add numbers in matching columns. Column 1 gives 0.50 + 0.84 ≈ 1.34. Each row still has 4 numbers. Stack 7 rows to make a <strong>7 × 4</strong> input matrix.</p>
<details><summary>Check all 7 rows and the effect of restoring [BOS]</summary>
<p>Illustrative IDs and embeddings, with any embedding scaling included. Position p uses [sin(p), cos(p), sin(p/100), cos(p/100)] in radians. Calculate before rounding to 2 decimal places.</p>
<div class="table-wrap"><table class="component-table"><caption>Read down each cell: embedding, position, sum</caption><thead><tr><th>Pos.</th><th>Token<br>ID</th><th>Vector addition</th></tr></thead><tbody>
<tr><th>0</th><td>A<br>31</td><td>[0.20, −0.10, 0.40, 0.00]<br>+ [0.00, 1.00, 0.00, 1.00]<br><strong>= [0.20, 0.90, 0.40, 1.00]</strong></td></tr>
<tr><th>1</th><td>cute<br>7</td><td>[0.50, 0.30, −0.20, 0.10]<br>+ [0.84, 0.54, 0.01, 1.00]<br><strong>= [1.34, 0.84, −0.19, 1.10]</strong></td></tr>
<tr><th>2</th><td>teddy bear<br>412</td><td>[0.60, 0.20, 0.10, −0.30]<br>+ [0.91, −0.42, 0.02, 1.00]<br><strong>= [1.51, −0.22, 0.12, 0.70]</strong></td></tr>
<tr><th>3</th><td>is<br>9</td><td>[0.10, 0.40, 0.30, 0.20]<br>+ [0.14, −0.99, 0.03, 1.00]<br><strong>= [0.24, −0.59, 0.33, 1.20]</strong></td></tr>
<tr><th>4</th><td>reading<br>88</td><td>[0.30, −0.20, 0.60, 0.40]<br>+ [−0.76, −0.65, 0.04, 1.00]<br><strong>= [−0.46, −0.85, 0.64, 1.40]</strong></td></tr>
<tr><th>5</th><td>.<br>5</td><td>[0.10, 0.00, 0.10, 0.00]<br>+ [−0.96, 0.28, 0.05, 1.00]<br><strong>= [−0.86, 0.28, 0.15, 1.00]</strong></td></tr>
<tr><th>6</th><td>[EOS]<br>2</td><td>[0.00, 0.10, 0.00, 0.10]<br>+ [−0.28, 0.96, 0.06, 1.00]<br><strong>= [−0.28, 1.06, 0.06, 1.10]</strong></td></tr>
</tbody></table></div>
<p>If we only restore the English [BOS], cute keeps its ID and embedding but moves to position 2. With the same illustrative values its new input is [1.41, −0.12, −0.18, 1.10].</p>
</details>

<h2 id="part-4">3. What does the encoder keep after reading the sentence?</h2>
<p>The lookup for <em>reading</em> says nothing about who is reading. With <strong>self-attention</strong>, its row can draw information from <em>teddy bear</em> and other positions in the same sentence. Each position can make its own read.</p>
<div class="net-flow">
<div>Input · 7 × 4</div>
<small>↓ Each position can read 7 positions</small>
<div>Weights per attention head · <b>7 × 7</b><span>Row: who is reading? Column: which position?</span></div>
<small>↓ Mix values, combine heads and process each row</small>
<div>Encoder output · <b>7 × 4</b></div>
</div>
<p>The 7 × 7 table holds mixing weights. The 7 × 4 output holds content for the decoder. Each layer also has a row-wise feed-forward network (FFN), residual connections and normalization. After the stack there is still <strong>one row per English position</strong>. The encoder only needs to run once for this translation.</p>

<h2 id="part-5">4. How can decoding start with no French words yet?</h2>
<p>Supply <code>[BOS]</code> as a starting position. It also gets an embedding and a positional encoding. Follow that position through the decoder:</p>
<ol>
<li><strong>Masked self-attention:</strong> read the French prefix. At first there is only [BOS], not Un.</li>
<li><strong>Cross-attention:</strong> the French state supplies a query Q. The 7 English rows project to keys K for matching and values V for content. The query gets 1 × 7 weights to mix the English values. <a href="attention.html#roles">Review Q, K and V</a>.</li>
<li><strong>Prediction:</strong> after the FFN and remaining decoder computations, the final state has shape 1 × 4. A linear layer scores every vocabulary item. Softmax turns the scores into probabilities. We take the highest probability each round (greedy decoding); suppose <strong>Un</strong> wins first.</li>
</ol>
<p>Append Un. The next input is <code>[BOS] Un</code>, and the row for <em>Un</em> predicts the next token. This is <strong>autoregressive</strong> generation: each prediction depends on what the model has written so far.</p>

<h2 id="part-6">5. Can the decoder still read cute after ours en peluche?</h2>
<p>Yes. <strong>The causal mask hides future French tokens, not English words in the original.</strong> Switch rounds and watch the French input grow to the left of the arrow. All the English positions remain available. Highlights are meaning clues, not measured attention.</p>
<div class="switch decode-steps">
<div class="controls" role="group" aria-label="Select decoding round"><label for="gen-1"><input type="radio" name="gen" id="gen-1">1</label><label for="gen-2"><input type="radio" name="gen" id="gen-2">2</label><label for="gen-3"><input type="radio" name="gen" id="gen-3">3</label><label for="gen-4"><input type="radio" name="gen" id="gen-4">4</label><label for="gen-5"><input type="radio" name="gen" id="gen-5" checked>5</label><label for="gen-6"><input type="radio" name="gen" id="gen-6">6</label><label for="gen-7"><input type="radio" name="gen" id="gen-7">7</label></div>
<div class="panel panel-gen1">
<div>Source clues · <strong>A</strong> / cute / teddy bear / is / reading / . / [EOS]</div>
<p>French input · [BOS] → <strong>Un</strong></p>
<p>The opening A suggests an indefinite article.</p>
<p class="small muted">n = 1 · Self-attention 1 × 1 · Cross-attention 1 × 7</p>
</div>
<div class="panel panel-gen2">
<div>Source clues · A / cute / <strong>teddy bear</strong> / is / reading / . / [EOS]</div>
<p>French input · [BOS] Un → <strong>ours</strong></p>
<p>Begin translating teddy bear. One English box can correspond to several French words.</p>
<p class="small muted">n = 2 · Self-attention 2 × 2 · Cross-attention 2 × 7</p>
</div>
<div class="panel panel-gen3">
<div>Source clues · A / cute / <strong>teddy bear</strong> / is / reading / . / [EOS]</div>
<p>French input · [BOS] Un ours → <strong>en</strong></p>
<p>The prefix ends in ours (bear). Continue with en.</p>
<p class="small muted">n = 3 · Self-attention 3 × 3 · Cross-attention 3 × 7</p>
</div>
<div class="panel panel-gen4">
<div>Source clues · A / cute / <strong>teddy bear</strong> / is / reading / . / [EOS]</div>
<p>French input · [BOS] Un ours en → <strong>peluche</strong></p>
<p>Finish the phrase for teddy bear with peluche. Will cute still be visible next round?</p>
<p class="small muted">n = 4 · Self-attention 4 × 4 · Cross-attention 4 × 7</p>
</div>
<div class="panel panel-gen5">
<div>Source clues · A / <strong>cute</strong> / teddy bear / is / reading / . / [EOS]</div>
<p>French input · [BOS] Un ours en peluche → <strong>mignon</strong></p>
<p>Yes. Even after peluche, cross-attention can still read cute. The adjective follows the noun phrase here.</p>
<p class="small muted">n = 5 · Self-attention 5 × 5 · Cross-attention 5 × 7</p>
</div>
<div class="panel panel-gen6">
<div>Source clues · A / cute / teddy bear / <strong>is</strong> / <strong>reading</strong> / . / [EOS]</div>
<p>French input · [BOS] Un ours en peluche mignon → <strong>lit</strong></p>
<p>Here one verb, lit, expresses is reading.</p>
<p class="small muted">n = 6 · Self-attention 6 × 6 · Cross-attention 6 × 7</p>
</div>
<div class="panel panel-gen7">
<div>Source clues · A / cute / teddy bear / is / reading / <strong>.</strong> / <strong>[EOS]</strong></div>
<p>French input · [BOS] Un ours en peluche mignon lit → <strong>[EOS]</strong></p>
<p>The end marker stops generation. It is not printed in the translation.</p>
<p class="small muted">n = 7 · Self-attention 7 × 7 · Cross-attention 7 × 7</p>
</div>
</div>
<p>The French input length n includes [BOS]. Shapes show per-head weight tables for the full prefix. In round 5 the last input row is <em>peluche</em>; it predicts <em>mignon</em>. Only in round 6 does <em>mignon</em> appear in the input.</p>
<details><summary>Round 5: why is one table 5 × 5 and the other 5 × 7?</summary>
<p>The 5 French rows read one another in a 5 × 5 self-attention table. Row 1 sees only itself, row 2 sees the first 2 rows, and so on. The <a href="mask.html#next-token">causal mask</a> permits 1 + 2 + 3 + 4 + 5 = 15 cells.</p>
<p>Each row can read 7 English positions, giving 5 × 7 = 35 cells in <a href="architecture.html#part-5">cross-attention</a>. With earlier computations cached, only the newest query row is needed, adding just 1 × 7 cross-attention weights.</p>
</details>
<h3 id="read-or-write">Is the weight on cute the probability of writing mignon?</h3>
<p>No. Compare two separate teaching examples for round 5. One distributes weight over English positions; the other distributes probability over French candidates.</p>
<div class="grid translation-bars">
<div><strong>Where to read? Last row of one head</strong>
<div class="bars"><div class="barrow"><span>A</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div><div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:60%"></div></div><span>60%</span></div><div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div><div class="barrow"><span>is</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div><div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div><div class="barrow"><span>.</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div><div class="barrow"><span>[EOS]</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div></div></div>
<div><strong>What to write? Assume 3 candidates</strong>
<div class="bars"><div class="barrow"><span>mignon</span><div class="track"><div class="fill" style="width:70%"></div></div><span>70%</span></div><div class="barrow"><span>lit</span><div class="track"><div class="fill" style="width:20%"></div></div><span>20%</span></div><div class="barrow"><span>[EOS]</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div></div></div>
</div>
<p><strong>60%</strong> means this head mixes in the value at cute with weight 0.60. <strong>70%</strong> comes from the final vocabulary scores. If the 3 scores are ln 7, ln 2 and 0, exponentiation gives 7, 2 and 1. Divide each by the total 10: mignon gets 7/10. Real predictions consider the whole output vocabulary.</p>
<p>Round 7 selects [EOS]. Remove the special markers and add a period for display: <strong lang="fr">Un ours en peluche mignon lit.</strong> No separate French period was predicted here. A separate punctuation token would require another prediction.</p>

<h2 id="part-7">6. During training, how is each prediction judged?</h2>
<p>Ordinary generation has no answer key and feeds back the model’s own choice. Training has a reference translation. Feeding the decoder the <strong>correct prefix</strong> to predict the next token is called <strong>teacher forcing</strong>. Read each row as a question: given the prefix, predict the target.</p>
<div class="table-wrap"><table class="component-table"><caption>Visible training prefixes. The target in row 5 only becomes visible in row 6.</caption><thead><tr><th>Row</th><th>Visible input</th><th>Target</th><th>Target prob.</th><th>Loss</th></tr></thead><tbody>
<tr><th>1</th><td>[BOS]</td><td>Un</td><td>0.50</td><td>0.693</td></tr>
<tr><th>2</th><td>[BOS] Un</td><td>ours</td><td>0.60</td><td>0.511</td></tr>
<tr><th>3</th><td>[BOS] Un ours</td><td>en</td><td>0.80</td><td>0.223</td></tr>
<tr><th>4</th><td>[BOS] Un ours en</td><td>peluche</td><td>0.90</td><td>0.105</td></tr>
<tr class="translation-focus"><th>5</th><td>[BOS] Un ours en peluche</td><td>mignon</td><td>0.70</td><td>0.357</td></tr>
<tr><th>6</th><td>[BOS] Un ours en peluche mignon</td><td>lit</td><td>0.80</td><td>0.223</td></tr>
<tr><th>7</th><td>[BOS] Un ours en peluche mignon lit</td><td>[EOS]</td><td>0.90</td><td>0.105</td></tr>
</tbody></table></div>
<p>In practice the decoder receives one shifted sequence, <code>[BOS] Un ours en peluche mignon lit</code>, not a separate run per prefix. Each row has its own visibility mask, so all 7 rows in a layer can <a href="mask.html#parallel-training">train in parallel</a>. During generation, the next token must be chosen before it can be fed back.</p>
<p>A <a href="basics.html#part-8">loss</a> is a penalty for a prediction. Here cross-entropy uses the probability p of the correct answer: −ln(p). In row 5, assigning mignon 0.70 gives a penalty of about 0.357. Assigning only 0.20 would raise it to 1.609. Training encourages higher probabilities for correct targets.</p>
<p>Including [EOS], ignoring padding and using no label smoothing, the mean of the unrounded losses per target token is about <strong>0.317</strong>. Ordinary generation does not require this number. Evaluation against a reference can still compute it.</p>
<details><summary>Quick check: what if round 5 chose lit by mistake?</summary>
<p>Free generation sees <em>… peluche lit</em>, so the mistake can affect later predictions. Teacher forcing still gives <em>… peluche mignon</em> so row 6 can practice predicting lit. The English original is unchanged either way.</p>
</details>
<p class="source">Course map (cover = p. 1): PDF pp. 79–83 introduce the example and tokenization, 84–87 embeddings and position, 88–105 attention and encoding, 106–115 decoding and the translation. Supplement: the alternative splits, IDs, vectors, weights, probabilities, stepwise outputs and losses are teaching examples, not a model trace.</p>
</section>
