---
slug: tokens
title: "Tokenisation, vocabularies and special tokens"
collection: cme295
lecture: 1
lang: en
description: "Turn text into IDs, compare three ways to split an English sentence, pad a short example and see how BPE learns read."
order: 40
kind: lesson
status: published
tags: ["Tokenizer", "BPE"]
---

<section id="tokens" class="switch">
<div class="tag">Lecture 1 · Tokenization · PDF pages 24–31</div>

<p><strong>Does a sentence of 5 Chinese characters need 5 model positions?</strong> Take 小狗爱玩球, “dogs like games” from the previous example. Splitting it as 小狗 / 爱 / 玩球 takes just 3 positions. How do those pieces become numbers?</p>
<h2 id="token-ids">1. How does a token get an ID?</h2>
<p>Each piece of a text is a <strong>token</strong> and occupies one position in the input sequence. The <strong>vocabulary</strong> lists the available tokens and gives each an identifier (ID). The <strong>tokeniser</strong> is the program that applies splitting rules and looks up the IDs.</p>
<div class="table-wrap"><table class="component-table"><caption>A teaching vocabulary with just 5 entries</caption><thead><tr><th scope="row">Token</th><th scope="col">小猫</th><th scope="col">小狗</th><th scope="col">爱</th><th scope="col">睡觉</th><th scope="col">玩球</th></tr></thead>
<tbody><tr><th scope="row">ID</th><td>0</td><td>1</td><td>2</td><td>3</td><td>4</td></tr></tbody></table></div>
<div class="token-lookup" aria-label="Each token has its ID underneath"><div>小狗<strong>1</strong></div><div>爱<strong>2</strong></div><div>玩球<strong>4</strong></div></div>
<p>Looking up the pieces in order gives <strong>[1, 2, 4]</strong>. This is encoding. Decoding looks up the text for each ID and joins the pieces again. An ID just locates an entry. The fact that 4 exceeds 1 tells us nothing about the importance of “games” compared with “dogs”.</p>
<p class="def"><strong>Vocabulary size V</strong> counts the types of token available. Here V = 5. <strong>Sequence length n</strong> counts the positions used this time. Here n = 3. Repeated tokens occupy a position each time they appear.</p>
<details><summary>Try it · What does [1, 2, 1] say? How many distinct tokens appear?</summary>
<p>小狗爱小狗, “dogs like dogs”. ID 1 appears twice, so 2 distinct tokens occupy 3 positions. The vocabulary still has 5 entries. Both occurrences of ID 1 will look up the same initial vector.</p>
</details>

<h2 id="granularity">2. Why can one English sentence have three lengths?</h2>
<p>Switch between the splits and count the boxes used for <strong>reading</strong>. Each box is one token. These teaching examples follow pages 25–27 and omit start and end markers for now.</p>
<div class="math" lang="en">A cute teddy bear is reading.</div>
<input type="radio" name="tok" id="tok-word" checked>
<input type="radio" name="tok" id="tok-sub">
<input type="radio" name="tok" id="tok-char">
<div class="controls" role="group" aria-label="Choose a unit"><label for="tok-word">Words</label><label for="tok-sub">Subwords</label><label for="tok-char">Characters</label></div>
<div class="panel panel-word">
<p><strong>7 tokens.</strong> Count 6 words and 1 full stop. Spaces separate the words. Reading takes 1 position. This split is intuitive, but a vocabulary that lists only read needs a rule for handling reading.</p>
<div class="flow"><span class="chip">A</span><span class="chip">cute</span><span class="chip">teddy</span><span class="chip">bear</span><span class="chip">is</span><span class="chip">reading</span><span class="chip">.</span></div>
</div>
<div class="panel panel-sub">
<p><strong>9 tokens.</strong> Splitting teddy into ted and dy and reading into read and ing adds 1 position each, so 7 + 2 = 9. Page 27 uses <code>##</code> to mark pieces that continue a word. We omit the prefix in the boxes.</p>
<div class="flow"><span class="chip">A</span><span class="chip">cute</span><span class="chip">ted</span><span class="chip">dy</span><span class="chip">bear</span><span class="chip">is</span><span class="chip">read</span><span class="chip">ing</span><span class="chip">.</span></div>
</div>
<div class="panel panel-char">
<p><strong>29 tokens.</strong> Count 23 letters, 5 spaces and 1 full stop. The symbol ␠ marks a space. Reading alone takes 7 positions. As long as the characters are covered, we can spell out unfamiliar words.</p>
<div class="flow"><span class="chip">A</span><span class="chip">␠</span><span class="chip">c</span><span class="chip">u</span><span class="chip">t</span><span class="chip">e</span><span class="chip">␠</span><span class="chip">t</span><span class="chip">e</span><span class="chip">d</span><span class="chip">d</span><span class="chip">y</span><span class="chip">␠</span><span class="chip">b</span><span class="chip">e</span><span class="chip">a</span><span class="chip">r</span><span class="chip">␠</span><span class="chip">i</span><span class="chip">s</span><span class="chip">␠</span><span class="chip">r</span><span class="chip">e</span><span class="chip">a</span><span class="chip">d</span><span class="chip">i</span><span class="chip">n</span><span class="chip">g</span><span class="chip">.</span></div>
</div>
<p>Only the splitting rule changes. Whole words take few positions for familiar text. Individual letters are easy to reuse but make longer sequences. <strong>Subwords</strong> keep some frequent combinations together and leave smaller pieces available for unfamiliar words.</p>
<p class="small muted">We omit separating spaces in the word and subword examples and keep them in the character example. A tokeniser can also group a leading space with the following text. The counts 7, 9 and 29 belong to these illustrative rules.</p>
<details><summary>Why not store every sentence as a single token?</summary>
<p>The supply of new sentences is practically endless. If we stored only entire sentences, changing one letter could defeat the lookup. Reusing smaller pieces lets a finite vocabulary express sentences it has never seen.</p>
</details>

<h2 id="part-2">3. When do special tokens appear?</h2>
<p>Some IDs are reserved for <strong>special tokens</strong> that mark boundaries, unknown pieces or padding. We now switch to the English examples from the slides. Each bracketed marker counts as one token.</p>
<h3 id="part-3">[UNK] · What happens when a lookup fails?</h3>
<p><strong>Does a missing whole word always become [UNK]?</strong> It depends on whether the tokeniser can split the word into pieces in its vocabulary.</p>
<p>The tiny vocabulary on page 28 contains only <code>teddy</code>, <code>cute</code>, <code>bear</code> and <code>[UNK]</code>. Suppose the tokeniser can only look up whole words. If we spell <code>teddy</code> as <code>tedi</code>, it can neither find the word nor split it further, so it substitutes the <strong>unknown token [UNK]</strong>.</p>
<div class="math">teddy bear → teddy | bear<br>tedi bear → [UNK] | bear</div>
<p>The model receives <code>[UNK] | bear</code>. It can tell that an unknown word precedes <code>bear</code>, but it cannot recover the spelling <code>tedi</code> from <code>[UNK]</code> alone.</p>
<p>For a teaching example, suppose we add <code>t</code>, <code>e</code>, <code>d</code> and <code>i</code> to the vocabulary and allow the tokeniser to split words into letters. It can now encode the same input as <code>t | e | d | i | bear</code>, preserving the spelling without using <code>[UNK]</code>.</p>
<details><summary>What if even the character is unfamiliar?</summary>
<p>Computers store text by encoding it as a sequence of small numerical units called <strong>bytes</strong>. For example, the Chinese character 球 takes 3 bytes in UTF-8. A tokeniser that covers every byte can fall back to those bytes to preserve an unfamiliar character. The 3 bytes can also merge, so the number of tokens still depends on the rules.</p>
</details>
<h3 id="part-4">[BOS] and [EOS] · Where do we start and stop?</h3>
<p>Suppose we want the model to generate <strong>Good night</strong>. The input program supplies [BOS] (beginning of sequence). At each step the model uses the text so far to predict the next token.</p>
<div class="table-wrap"><table class="component-table"><caption>Illustrative generation</caption><thead><tr><th scope="col">Input so far</th><th scope="col">Next prediction</th></tr></thead><tbody>
<tr><td>[BOS]</td><td>Good</td></tr>
<tr><td>[BOS] Good</td><td>night</td></tr>
<tr><td>[BOS] Good night</td><td>[EOS]</td></tr>
</tbody></table></div>
<p>When the model selects <strong>[EOS] (end of sequence)</strong>, our generation program stops. During training, placing [EOS] at the end of the targets teaches the model when to finish. Full stops and exclamation marks are ordinary punctuation. A passage can contain several sentences.</p>
<h3 id="part-5">[PAD] · How can we process unequal lengths together?</h3>
<p>Samples processed together form a batch. Pair the exclamation from page 29 with the short sentence above. Count positions in each row, then switch on padding.</p>
<input type="radio" name="pad" id="pad-off" checked>
<input type="radio" name="pad" id="pad-on">
<div class="controls" role="group" aria-label="Compare padding"><label for="pad-off">Original lengths</label><label for="pad-on">Pad to 8</label></div>
<div class="token-batch">
<div><span>[BOS]</span><span>What</span><span>a</span><span>cute</span><span>teddy</span><span>bear</span><span>!</span><span>[EOS]</span></div>
<div><span>[BOS]</span><span>Good</span><span>night</span><span>[EOS]</span><span class="pad-slot">[PAD]</span><span class="pad-slot">[PAD]</span><span class="pad-slot">[PAD]</span><span class="pad-slot">[PAD]</span></div>
</div>
<div class="panel panel-padoff"><p>The first row has 8 positions and the second has 4. To make a rectangular array of IDs, the second row needs 8 − 4 = 4 more slots.</p></div>
<div class="panel panel-padon"><p>Append 4 <strong>[PAD] (padding)</strong> tokens to the second row and the IDs fit a 2 × 8 matrix. The shorter sentence still ends at position 4. Padding aligns the rows.</p>
<div class="math">Valid positions in the second row<br>[1, 1, 1, 1, 0, 0, 0, 0]</div>
<p>Here 1 marks real positions and 0 marks padding. When attention draws information from other positions, a <strong>padding mask</strong> tells it to skip the empty slots. During training we also exclude padded targets from the <strong>loss</strong>, the number that measures prediction error. Inserting a [PAD] ID alone cannot perform either operation.</p></div>
<details><summary>Why does page 30 show 3 [PAD] tokens after [EOS]?</summary>
<p>The slide extends 8 positions to 11 to show how padding can follow the end marker. Our two examples use only the longest length in the batch, 8. <strong>[EOS] marks the end of content. [PAD] fills empty slots.</strong> Later, <a href="mask.html">causal masking</a> deals with a separate question. Which future positions should be hidden during prediction?</p>
</details>
<p class="small muted">Page 31 highlights variation across models. Some tokenisers use spellings such as <code>&lt;s&gt;</code>. Others also mark user and assistant roles. The brackets here are teaching notation. Typing the characters literally may not produce the special ID.</p>

<h2 id="part-6">4. Where do the vocabulary entries come from?</h2>
<p>So far we have supplied the splits. To train a BPE tokeniser, we first collect a body of text called a <strong>corpus</strong>. The tokeniser counts adjacent pieces in it and saves a vocabulary and merge rules. It uses those saved rules to encode new text. Training the language model then teaches it the vectors associated with those IDs.</p>
<h3 id="part-7">How does BPE turn 4 letters into read?</h3>
<p><strong>Byte Pair Encoding (BPE)</strong> counts adjacent pairs of symbols, merges a most frequent pair into a new symbol and counts again. The lecture introduces the idea verbally. We start with letters, stay within each word and break ties alphabetically.</p>
<p>Suppose read occurs 4 times, reader 2 times and reading 3 times. Each contains a next to d, so the pair occurs <strong>4 + 2 + 3 = 9 times</strong>. Step through the merges to see how many positions we save each time we add a vocabulary entry.</p>
<input type="radio" name="bpe" id="bpe-1" checked>
<input type="radio" name="bpe" id="bpe-2">
<input type="radio" name="bpe" id="bpe-3">
<input type="radio" name="bpe" id="bpe-4">
<div class="controls bpe-steps" role="group" aria-label="BPE merge steps"><label for="bpe-1">0 · Start</label><label for="bpe-2">1 · ad</label><label for="bpe-3">2 · ead</label><label for="bpe-4">3 · read</label></div>
<div class="panel panel-bpe1">
<p><strong>7 vocabulary entries · 49 positions in the corpus</strong></p>
<div class="bpe-splits"><span>read × 4</span><code>r e a d</code><span>reader × 2</span><code>r e a d e r</code><span>reading × 3</span><code>r e a d i n g</code></div>
<p>Reuse the 7 letters as often as needed. Multiply the length of each split by its word count and add the results to get 4 × 4 + 6 × 2 + 7 × 3 = 49.</p>
</div>
<div class="panel panel-bpe2">
<p><strong>8 vocabulary entries · 40 positions in the corpus</strong></p>
<div class="bpe-splits"><span>read × 4</span><code>r e <b>ad</b></code><span>reader × 2</span><code>r e <b>ad</b> e r</code><span>reading × 3</span><code>r e <b>ad</b> i n g</code></div>
<p>Each of r + e, e + a and a + d occurs 9 times. Our tie rule picks a + d first. Each merge turns two positions into one, leaving 49 − 9 = 40. The vocabulary still includes a and d.</p>
</div>
<div class="panel panel-bpe3">
<p><strong>9 vocabulary entries · 31 positions in the corpus</strong></p>
<div class="bpe-splits"><span>read × 4</span><code>r <b>ead</b></code><span>reader × 2</span><code>r <b>ead</b> e r</code><span>reading × 3</span><code>r <b>ead</b> i n g</code></div>
<p>Now ad counts as one symbol. Both e + ad and r + e occur 9 times. Merging e + ad first leaves 40 − 9 = 31 positions.</p>
</div>
<div class="panel panel-bpe4">
<p><strong>10 vocabulary entries · 22 positions in the corpus</strong></p>
<div class="bpe-splits"><span>read × 4</span><code><b>read</b></code><span>reader × 2</span><code><b>read</b> e r</code><span>reading × 3</span><code><b>read</b> i n g</code></div>
<p>Finally merge r + ead. Count again to get 1 × 4 + 3 × 2 + 4 × 3 = 22 positions. All three words can now reuse read.</p>
</div>
<details><summary>Try it · How many pieces does the unseen word reread need?</summary>
<p>Apply just the 3 saved rules in order. We get <code>r e r e ad</code>, then <code>r e r ead</code>, then <code>r e read</code>, for a total of 3 pieces. We can encode the word even though the vocabulary lacks the full spelling.</p>
</details>
<details><summary>Why did reading take only 2 positions earlier and 4 here?</summary>
<p>Our first subword example assumed both read and ing were available. Here we stopped after merge 3, before learning ing, so we get read, i, n, g. BPE uses frequencies and merge rules. A piece need not correspond to a linguistic root or suffix. Bytes can also serve as the starting symbols.</p>
</details>
<h3 id="part-8">Does a larger vocabulary always save computation?</h3>
<p>Our vocabulary grew from 7 entries to 10 while the corpus shrank from 49 positions to 22. The model now needs vectors for more symbols. With 2 numbers per entry, the input embedding table grows from 7 × 2 = 14 parameters to 10 × 2 = 20.</p>
<details><summary>Optional · What if each token has 4096 numbers?</summary>
<p>Let d be the vector length. The input embedding table has shape V × d. Fix d = 4096 and count only this table.</p>
<div class="math">32,000 × 4096 = 131,072,000<br>50,257 × 4096 = 205,852,672<br>200,000 × 4096 = 819,200,000</div>
<p>Sequence length n also affects computation. A full attention score matrix for one head has n × n position pairs. The opening splits give 7² = 49, 9² = 81 and 29² = 841 pairs. Those counts measure matrix sizes and cannot directly predict runtime ratios.</p>
</details>
<h3 id="part-9">Is one Chinese character always one token?</h3>
<p>It depends. The opening 玩球 can take 1 position as a unit or 2 as 玩 and 球. With bytes, even one Chinese character may span several pieces. Languages can share a vocabulary, and the training corpus affects which combinations merge. Count positions with the tokeniser paired with the model you intend to use.</p>
<p><strong>Remember [1, 2, 4]?</strong> Next, each ID looks up a row of learnable numbers. See how <a href="embedding.html">token representations</a> connect that lookup to the model’s calculations.</p>
<p class="source">Lecture 1 PDF pages 24–27 cover granularity and pages 28–31 cover special tokens, counting the cover as page 1. BPE and multilingual considerations draw on the lecture discussion. The Chinese vocabulary, generation and batch examples, BPE counts and parameter calculations are teaching additions.</p>
</section>
