---
slug: architecture
title: "Encoder and decoder"
collection: cme295
lecture: 1
lang: en
description: "Follow a teddy bear from English to French. Switch cross-attention queries and watch the decoder write a translation from [BOS] to [EOS]."
order: 90
kind: lesson
status: published
tags: ["Encoder", "Decoder"]
---

<section id="architecture">
<div class="tag">Lecture 1 · Encoder–Decoder · PDF pages 64–78 and 102–115</div>

<p><strong>Why can the model read all the English but not all the French?</strong> Imagine an English-to-French translation exercise. The question is on your desk and you have just written <em>Un</em>. You can reread the question and check your own work. The answer you must avoid peeking at is the next French word.</p>
<div class="net-flow" aria-label="Step two of English-to-French translation">
<div><strong>Question · English source</strong><span>A cute teddy bear is reading.</span></div>
<small>↓　The source is complete, the translation is in progress</small>
<div><strong>Answer · French so far</strong><span lang="fr">Un ___</span></div>
</div>
<p>The original 2017 Transformer divides the work between two networks. The <strong>encoder</strong> turns the source into vectors that can be queried. The <strong>decoder</strong> uses these vectors and the translation so far to predict the next token. The original text is the <strong>source sequence</strong> and the translation is the <strong>target sequence</strong>.</p>

<h2 id="part-2">1. How many rows does the encoder produce?</h2>
<p>Consider the Chinese sentence “苹果发布了新产品” (Apple launched a new product). The verb after 苹果 helps identify a company rather than a fruit. The original encoder uses <strong>bidirectional self-attention</strong>. Each position can read valid positions to its left, itself and those to its right. Permission to read a position does not guarantee a high weight.</p>
<p>Return to the English sentence. Follow the teaching split in the <a href="end-to-end.html">end-to-end example</a>. Count <em>teddy bear</em> together, the full stop and end marker separately, and no additional source start marker. Each box corresponds to one encoder output row.</p>
<div class="flow"><span class="chip">A</span><span class="chip">cute</span><span class="chip">teddy bear</span><span class="chip">is</span><span class="chip">reading</span><span class="chip">.</span><span class="chip">[EOS]</span></div>
<p>Look up embeddings, add positions and run the <a href="components.html#part-3">multi-head self-attention</a> and feed-forward network (FFN) from the previous section. After several layers, <strong>each source position still has a row</strong>. The row for teddy bear can now carry information about cute and reading.</p>
<div class="math">Source length m = 7, row width d = 4<br>Encoder input 7 × 4 → output 7 × 4<br>7 rows containing 28 numbers</div>
<details><summary>Why does page 106 draw the encoder output as a small block?</summary>
<p>It condenses the representations from pages 104–105 into an icon to make room for the decoder. The icon stands for a table of individually accessible rows. Different tokenisation rules can change the number of positions actually sent to the encoder.</p>
</details>

<h2 id="part-3">2. What can the decoder read after writing Un?</h2>
<p>The decoder starts with the <a href="tokens.html#part-4">[BOS] marker</a>. Once it chooses Un, the input becomes <strong>[BOS] Un</strong>. The text so far is the <strong>prefix</strong>. To predict the next word, the decoder answers two questions in order.</p>
<ol>
<li><strong>What have I written?</strong> Masked self-attention lets the Un position read [BOS] and Un itself. The next word, ours, is hidden.</li>
<li><strong>Which clues does the source offer?</strong> Cross-attention lets this position query all 7 English rows, including the later word reading.</li>
</ol>
<p>Both use <a href="attention.html#roles">queries Q, keys K and values V</a>. A query expresses what we seek, keys help find matches and values supply content. Ask who is querying and who supplies the material.</p>
<div class="table-wrap"><table class="component-table"><caption>Three ways to read</caption><thead><tr><th scope="col">Attention</th><th scope="col">Q from</th><th scope="col">K, V and readable positions</th></tr></thead><tbody>
<tr><th scope="row">Encoder self-attention</th><td>Source</td><td>All valid source positions</td></tr>
<tr><th scope="row">Decoder self-attention</th><td>Target</td><td>Current and earlier target positions</td></tr>
<tr class="selected"><th scope="row">Cross-attention</th><td>Target</td><td>All valid source positions</td></tr>
</tbody></table></div>
<details><summary>Quick check · Why is seeing Un not cheating?</summary><p>The input here is Un, but its target is the following word, ours. Inputs and answers are offset by one position. Even when the full translation is available during training, the causal mask hides later French words from this row. The English sentence is part of the question.</p></details>

<h2 id="part-4">3. Where does the encoder output enter the decoder?</h2>
<p>Read both columns downwards and then follow the horizontal arrow. Both sides start with embeddings plus positions. The left side processes the source first. Each layer on the right reads the final encoder output through cross-attention.</p>
<div class="translation-map" role="group" aria-label="The final encoder output supplies keys and values to cross-attention in each decoder layer">
<div><strong>Encoder</strong><small>English source</small></div><span></span><div><strong>Decoder</strong><small>[BOS] Un</small></div>
<div>↓ Bidirectional self-attention<small>↓ FFN</small></div><span></span><div>↓ Masked self-attention<small>↓ Supplies Q</small></div>
<div class="bridge">Final output<small>One row per source position</small></div><span>K, V →</span><div class="bridge">Cross-attention<small>Read the source</small></div>
<div>↓ FFN<small>Score the vocabulary after the last layer</small></div>
</div>
<p>Stacking N layers means passing each layer’s result into the next. Each encoder layer has 2 sublayers and each decoder layer has 3. The original model uses <a href="components.html#part-5">residual addition and normalisation</a> after every sublayer, omitted here for clarity.</p>
<p><strong>The source stays fixed, but the reading can change.</strong> We typically run the encoder once per translation. Each decoder layer uses its own weights to project the same final encoder output into its K and V. Decoder layer 2 does not have to read encoder layer 2.</p>
<details><summary>Optional · How do 6 layers differ from 8 heads?</summary>
<p>The original base model has 6 encoder and 6 decoder layers. Layers run in sequence with their own sublayer weights. Within one multi-head attention operation, 8 heads work in parallel. Each has key and value width 64, so concatenation gives 8 × 64 = 512 components. The FFN expands to 2048 and returns to 512. Layers, heads and generation steps count different things.</p>
</details>

<h2 id="part-5">4. Why is the cross-attention matrix rectangular?</h2>
<p>Feed [BOS] and Un into the decoder together. The target has <strong>n = 2</strong> positions and each supplies a query. The source offers <strong>m = 7</strong> rows, so one head makes 2 × 7 = 14 comparisons. Softmax runs separately on each row, producing weights that sum to 1.</p>
<p>Switch queries below. For narrow screens we display the selected weight row vertically. We show the same single component of each source value vector. The weights and values are illustrative.</p>
<div class="switch net-demo cross-read">
<input type="radio" name="query-row" id="query-start" checked>
<input type="radio" name="query-row" id="query-un">
<div class="controls" role="group" aria-label="Select a cross-attention query row"><label for="query-start">Row 1 · [BOS]</label><label for="query-un">Row 2 · Un</label></div>
<div class="panel">
<div class="table-wrap"><table class="component-table"><caption>Query from [BOS] to predict Un</caption><thead><tr><th scope="col">Source</th><th scope="col">Weight</th><th scope="col">Value</th><th scope="col">Product</th></tr></thead><tbody>
<tr class="selected"><th scope="row">A</th><td>40%</td><td>1</td><td>0.40</td></tr>
<tr><th scope="row">cute</th><td>10%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">teddy bear</th><td>20%</td><td>2</td><td>0.40</td></tr>
<tr><th scope="row">is</th><td>10%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">reading</th><td>10%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">.</th><td>5%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">[EOS]</th><td>5%</td><td>0</td><td>0</td></tr>
</tbody></table></div>
<div class="math">Component = 0.40 × 1 + 0.20 × 2 = <strong>0.80</strong></div>
</div>
<div class="panel">
<div class="table-wrap"><table class="component-table"><caption>Query from Un to predict ours</caption><thead><tr><th scope="col">Source</th><th scope="col">Weight</th><th scope="col">Value</th><th scope="col">Product</th></tr></thead><tbody>
<tr><th scope="row">A</th><td>10%</td><td>1</td><td>0.10</td></tr>
<tr><th scope="row">cute</th><td>10%</td><td>0</td><td>0</td></tr>
<tr class="selected"><th scope="row">teddy bear</th><td>60%</td><td>2</td><td>1.20</td></tr>
<tr><th scope="row">is</th><td>5%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">reading</th><td>5%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">.</th><td>5%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">[EOS]</th><td>5%</td><td>0</td><td>0</td></tr>
</tbody></table></div>
<div class="math">Component = 0.10 × 1 + 0.60 × 2 = <strong>1.30</strong></div>
</div>
</div>
<p>The two queries read the same table. Different weights change the result from 0.80 to 1.30. <strong>1.30 can exceed 1 because it is a vector component.</strong> Likewise the 60% on teddy bear is a reading weight. It cannot tell us the probability of writing ours.</p>
<details><summary>Trace the shapes · Why read 7 rows and get 2 back?</summary>
<p>Use one head with queries, keys and values of width 4. Kᵀ swaps the rows and columns of K. Take dot products between each query and all keys, divide by √4 = 2 and apply softmax by row.</p>
<div class="math">Q (2 × 4) times Kᵀ (4 × 7) → scores 2 × 7<br>Weights (2 × 7) times V (7 × 4) → result 2 × 4</div>
<p>Each query retrieves one row. In general, encoder self-attention has m × m scores, decoder self-attention n × n and cross-attention n × m. These shapes describe the full prefix. When previous results are cached, generating the next word typically needs only the latest query row.</p>
</details>
<details><summary>From source to vocabulary · How does the last row yield a word?</summary>
<div class="table-wrap"><table class="component-table"><caption>Continuing the width-4 example</caption><thead><tr><th scope="col">Stage</th><th scope="col">Shape</th></tr></thead><tbody>
<tr><th scope="row">Source embeddings plus positions → encoder output</th><td>7 × 4 → 7 × 4</td></tr>
<tr><th scope="row">[BOS] Un embeddings plus positions → masked self-attention</th><td>2 × 4 → 2 × 4</td></tr>
<tr><th scope="row">Cross-attention → FFN → remaining decoder layers</th><td>2 × 4 → 2 × 4</td></tr>
<tr><th scope="row">Linear layer scores vocabulary entries</th><td>2 × vocabulary size</td></tr>
</tbody></table></div>
<p>The output softmax distributes probability across <strong>candidate tokens</strong>. Suppose the last row has just 3 candidates, ours, lit and [EOS], with scores [ln(6), ln(3), 0]. Exponentiation gives [6, 3, 1]. Dividing by the sum 10 yields [0.6, 0.3, 0.1]. Choosing the highest probability gives ours.</p>
<p>We deliberately set the probability of ours to 60% as well. These separate output scores have no necessary link to the 60% assigned to a source position.</p>
</details>

<h2 id="part-6">5. What changes at each step from [BOS] to [EOS]?</h2>
<p>Follow the sequence on page 114. On the target side we add the final punctuation for display instead of giving it a separate step. Select a step to see the prefix on the left of the arrow and the chosen token on the right. Every step can read the same English encoding.</p>
<div class="switch decode-steps">
<div class="controls" role="group" aria-label="Choose a generation step"><label for="gen-1"><input type="radio" name="gen" id="gen-1" checked>1</label><label for="gen-2"><input type="radio" name="gen" id="gen-2">2</label><label for="gen-3"><input type="radio" name="gen" id="gen-3">3</label><label for="gen-4"><input type="radio" name="gen" id="gen-4">4</label><label for="gen-5"><input type="radio" name="gen" id="gen-5">5</label><label for="gen-6"><input type="radio" name="gen" id="gen-6">6</label><label for="gen-7"><input type="radio" name="gen" id="gen-7">7</label></div>
<div class="panel panel-gen1"><div>[BOS] → <strong>Un</strong></div><p>The French text is still empty. The start marker supplies the first query position.</p></div>
<div class="panel panel-gen2"><div>[BOS] Un → <strong>ours</strong></div><p>Append Un from the previous step. The French word ours means bear.</p></div>
<div class="panel panel-gen3"><div>[BOS] Un ours → <strong>en</strong></div><p>The prefix now has 3 positions. The next word will complete the phrase describing a plush toy.</p></div>
<div class="panel panel-gen4"><div>[BOS] Un ours en → <strong>peluche</strong></div><p>One source chunk, teddy bear, has become 3 French words: ours en peluche.</p></div>
<div class="panel panel-gen5"><div>[BOS] Un ours en peluche → <strong>mignon</strong></div><p>The adjective comes now. English cute precedes the bear, while French mignon follows it.</p></div>
<div class="panel panel-gen6"><div>[BOS] Un ours en peluche mignon → <strong>lit</strong></div><p>The single word lit expresses is reading.</p></div>
<div class="panel panel-gen7"><div>[BOS] Un ours en peluche mignon lit → <strong>[EOS]</strong></div><p>Stop at the end marker. Remove boundary markers for display: <span lang="fr">Un ours en peluche mignon lit.</span></p></div>
</div>
<p>Appending each chosen token to predict the next is called <strong>autoregressive generation</strong>. It usually stops at [EOS] or a length limit. This is one illustrative path, not the output of a translation model run.</p>
<h3 id="shift">Why can training compute these steps together?</h3>
<p>Training has a reference translation, so we can supply the correct prefixes. This is <strong>teacher forcing</strong>. Offset the inputs and targets by one position and use a causal mask to limit what each row can see. Here are the first 3 rows.</p>
<div class="table-wrap"><table class="component-table"><thead><tr><th scope="col">Input position</th><th scope="col">Visible French prefix</th><th scope="col">Target</th></tr></thead><tbody>
<tr><th scope="row">1 · [BOS]</th><td>[BOS]</td><td>Un</td></tr>
<tr class="selected"><th scope="row">2 · Un</th><td>[BOS] Un</td><td>ours</td></tr>
<tr><th scope="row">3 · ours</th><td>[BOS] Un ours</td><td>en</td></tr>
</tbody></table></div>
<p>Training row 3 uses ours from the reference even if row 2 guesses wrong. At generation time, if step 2 chooses another word, step 3 must continue from that choice. Whether the <strong>prefixes are available in advance</strong> determines whether these positions can run together.</p>

<h2 id="part-7">6. How can GPT translate without a separate encoder?</h2>
<p>Look at where the source goes. The original model sends English through a separate encoder. A model like GPT can place the translation instruction and English text in the prefix. By the time it writes French, causal self-attention can read the English on its left.</p>
<div class="table-wrap"><table class="component-table"><caption>Three common architectures · Supplement</caption><thead><tr><th scope="col">Architecture and examples</th><th scope="col">How they use the input</th></tr></thead><tbody>
<tr><th scope="row">Encoder–decoder<br>T5, BART</th><td>An encoder reads the source and a decoder accesses it through cross-attention for tasks such as translation and summarisation.</td></tr>
<tr><th scope="row">Encoder-only<br>BERT</th><td>Bidirectional reading produces token or sentence representations for extraction, classification and retrieval.</td></tr>
<tr><th scope="row">Decoder-only<br>GPT, Llama, Qwen</th><td>Prompt and reply occupy a single sequence. Causal self-attention supports continuation, conversation and translation.</td></tr>
</tbody></table></div>
<p><strong>Back to the question.</strong> When predicting ours, the Un position sees itself and all the English, but not the French answer ahead. Next, draw the <a href="mask.html#next-token">causal mask row by row</a>.</p>
<p class="source">Lecture 1 PDF pages 64–72 introduce the encoder, decoder and output layer, pages 73–78 cover components and training techniques, and pages 102–115 show translation, counting the cover as page 1. The tokenisation conventions, worked weights and scores, simplified diagram and architecture comparison are teaching supplements.</p>
</section>
