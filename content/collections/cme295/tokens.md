---
slug: tokens
title: "分词、词表与特殊 Token"
collection: cme295
lecture: 1
description: "跟着“小狗爱玩球”从文字查到编号，再动手切分英文、补齐短句，看看 BPE 怎样从语料里学出 read。"
order: 40
kind: lesson
status: published
tags: ["Tokenizer","BPE"]
---

<section id="tokens" class="switch">
<div class="tag">第一讲 · Tokenization · PDF 第 24–31 页</div>

<p><strong>“小狗爱玩球”有 5 个汉字，输入模型时也一定要占 5 个位置吗？</strong>上一节把它切成了“小狗 / 爱 / 玩球”。沿用这套切法，模型只需要 3 个位置。先看看文字怎样变成模型收到的数字。</p>
<h2 id="token-ids">1. 一个 token 怎样变成一个编号？</h2>
<p>把一段文字切成一串小块，每一块叫一个<strong>词元（token）</strong>，在输入序列里占一个位置。把能用的词元列成一张表，每项配一个编号（ID），就是<strong>词表（vocabulary）</strong>。负责按照规则切分文字、查出编号的程序叫<strong>分词器（tokenizer）</strong>。</p>
<div class="table-wrap"><table class="component-table"><caption>教学词表，先只看这 5 项</caption><thead><tr><th scope="row">词元</th><th scope="col">小猫</th><th scope="col">小狗</th><th scope="col">爱</th><th scope="col">睡觉</th><th scope="col">玩球</th></tr></thead>
<tbody><tr><th scope="row">ID</th><td>0</td><td>1</td><td>2</td><td>3</td><td>4</td></tr></tbody></table></div>
<div class="token-lookup" aria-label="每个词元下方是它的编号"><div>小狗<strong>1</strong></div><div>爱<strong>2</strong></div><div>玩球<strong>4</strong></div></div>
<p>按顺序查表，得到 <strong>[1, 2, 4]</strong>，这个过程叫编码（encode）。反过来，按编号找回文字并拼接，叫解码（decode）。编号只用来找表里的那一项，4 比 1 大并不表示“玩球”比“小狗”更重要。</p>
<p class="def"><strong>词表大小 V</strong> 数的是一共能用多少种词元，本例 V = 5。<strong>序列长度 n</strong> 数的是这一次实际用了多少个位置，本例 n = 3。重复出现的词元每次都占一个位置。</p>
<details><summary>试一试 · [1, 2, 1] 读出来是什么？用了几种词元？</summary>
<p>“小狗爱小狗”。编号 1 出现两次，所以用了 2 种词元、3 个位置。词表还是原来的 5 项。想接着算向量时，编号 1 会两次查到同一行初始向量。</p>
</details>

<h2 id="granularity">2. 同一句英文，为什么能切出三种长度？</h2>
<p>试着切换下方的按钮，观察 <strong>reading</strong> 占了几格。每个方框表示一个 token。这里按课件第 25–27 页的思路做教学切分，暂不加开始和结束标记。</p>
<div class="math" lang="en">A cute teddy bear is reading.</div>
<input type="radio" name="tok" id="tok-word" checked>
<input type="radio" name="tok" id="tok-sub">
<input type="radio" name="tok" id="tok-char">
<div class="controls" role="group" aria-label="选择切分单位"><label for="tok-word">按词</label><label for="tok-sub">按子词</label><label for="tok-char">按字符</label></div>
<div class="panel panel-word">
<p><strong>7 个 token</strong>。6 个单词加 1 个句点，空格只用于分隔。reading 占 1 格。这样很直观，但如果词表只收录了 read，遇到 reading 就需要额外的处理规则。</p>
<div class="flow"><span class="chip">A</span><span class="chip">cute</span><span class="chip">teddy</span><span class="chip">bear</span><span class="chip">is</span><span class="chip">reading</span><span class="chip">.</span></div>
</div>
<div class="panel panel-sub">
<p><strong>9 个 token</strong>。teddy 拆成 ted 和 dy，reading 拆成 read 和 ing，各比原来多 1 格，所以 7 + 2 = 9。第 27 页用 <code>##</code> 标记接在词内的片段，图中省略了这个前缀。</p>
<div class="flow"><span class="chip">A</span><span class="chip">cute</span><span class="chip">ted</span><span class="chip">dy</span><span class="chip">bear</span><span class="chip">is</span><span class="chip">read</span><span class="chip">ing</span><span class="chip">.</span></div>
</div>
<div class="panel panel-char">
<p><strong>29 个 token</strong>。逐个字符数，23 个字母、5 个空格和 1 个句点。␠ 表示空格。reading 独占 7 格。只要这些字符都在词表里，就能拼出没见过的单词。</p>
<div class="flow"><span class="chip">A</span><span class="chip">␠</span><span class="chip">c</span><span class="chip">u</span><span class="chip">t</span><span class="chip">e</span><span class="chip">␠</span><span class="chip">t</span><span class="chip">e</span><span class="chip">d</span><span class="chip">d</span><span class="chip">y</span><span class="chip">␠</span><span class="chip">b</span><span class="chip">e</span><span class="chip">a</span><span class="chip">r</span><span class="chip">␠</span><span class="chip">i</span><span class="chip">s</span><span class="chip">␠</span><span class="chip">r</span><span class="chip">e</span><span class="chip">a</span><span class="chip">d</span><span class="chip">i</span><span class="chip">n</span><span class="chip">g</span><span class="chip">.</span></div>
</div>
<p>三个按钮改变了切分规则，原句始终相同。按词切，常见单词用的位置少。按字符切，字母容易复用，但序列更长。<strong>子词</strong>把一些常见组合保留成一块，遇到生词时还可以用小块拼起来。</p>
<p class="small muted">这里按词和按子词时都省略了分隔空格，按字符时保留空格。真实分词器也可能把前导空格和后面的文字编在一起。上面的 7、9、29 是这三种示意规则的结果。</p>
<details><summary>为什么不直接把每句话存成一个 token？</summary>
<p>新句子几乎无穷无尽。只存整句时，改一个字就可能查不到。复用小块，有限的词表就能组成很多从未见过的句子。</p>
</details>

<h2 id="part-2">3. 特殊 token 在什么时候出现？</h2>
<p>有些编号留给了<strong>特殊 token</strong>。它们记录序列边界、未知片段或补齐的位置。下面换用课件的英文例子，每个方括号标记都按一个 token 计。</p>
<h3 id="part-3">[UNK] · 这段文字查不到怎么办？</h3>
<p><strong>词表里找不到整个单词，就一定要用 [UNK] 吗？</strong>不一定。还要看分词器能不能把它拆成词表里已有的片段。</p>
<p>第 28 页的小词表只有 <code>teddy</code>、<code>cute</code>、<code>bear</code> 和 <code>[UNK]</code>。假设分词器只能按整词查表。把 <code>teddy</code> 拼成 <code>tedi</code> 后，分词器查不到这个词，也不能再拆，就用<strong>未知词标记 [UNK]（unknown）</strong>代替它。</p>
<div class="math">teddy bear → teddy | bear<br>tedi bear → [UNK] | bear</div>
<p>模型收到的是 <code>[UNK] | bear</code>。它知道 <code>bear</code> 前面有个未知词，但仅凭 <code>[UNK]</code> 无法还原出 <code>tedi</code> 的拼写。</p>
<p>再看一个教学示例。如果词表里还收录了 <code>t</code>、<code>e</code>、<code>d</code>、<code>i</code>，分词器也允许按字母拆分，那么同一句话就可以表示为 <code>t | e | d | i | bear</code>。这样既保留了原来的拼写，也用不上 <code>[UNK]</code>。</p>
<details><summary>如果连这个字都没见过呢？</summary>
<p>计算机存储文字时，会先把文字编码成一串更小的数字单位，叫作<strong>字节（byte）</strong>。例如用 UTF-8 存储“球”，要用 3 个字节。如果分词器能把每种字节都当作词元，就可以退到字节来表示生字，避免丢掉原文。这 3 个字节还可能被合并，所以“球”最终占几格要看切分规则。</p>
</details>
<h3 id="part-4">[BOS] 和 [EOS] · 从哪里开始，什么时候停？</h3>
<p>假设要让模型生成 <strong>Good night</strong>。输入程序先放入开始标记 [BOS]（beginning of sequence）。每一步，模型根据左边已有的内容预测下一个 token。</p>
<div class="table-wrap"><table class="component-table"><caption>教学生成示例</caption><thead><tr><th scope="col">已有输入</th><th scope="col">这一步预测</th></tr></thead><tbody>
<tr><td>[BOS]</td><td>Good</td></tr>
<tr><td>[BOS] Good</td><td>night</td></tr>
<tr><td>[BOS] Good night</td><td>[EOS]</td></tr>
</tbody></table></div>
<p>当模型选出结束标记 <strong>[EOS]（end of sequence）</strong>，本例的生成程序就停下来。训练时可以把 [EOS] 放在目标末尾，教模型何时结束。句点或感叹号仍是普通标点，一段话可以包含好几个句子。</p>
<h3 id="part-5">[PAD] · 两句话长短不同，怎样一起算？</h3>
<p>一次送去处理的多条样本叫一批（batch）。这里把第 29 页的感叹句和刚才的短句放在一起。先数每行有几格，再切换到补齐状态。</p>
<input type="radio" name="pad" id="pad-off" checked>
<input type="radio" name="pad" id="pad-on">
<div class="controls" role="group" aria-label="查看补齐前后"><label for="pad-off">原始长度</label><label for="pad-on">补齐到 8 格</label></div>
<div class="token-batch">
<div><span>[BOS]</span><span>What</span><span>a</span><span>cute</span><span>teddy</span><span>bear</span><span>!</span><span>[EOS]</span></div>
<div><span>[BOS]</span><span>Good</span><span>night</span><span>[EOS]</span><span class="pad-slot">[PAD]</span><span class="pad-slot">[PAD]</span><span class="pad-slot">[PAD]</span><span class="pad-slot">[PAD]</span></div>
</div>
<div class="panel panel-padoff"><p>第一行有 8 个位置，第二行有 4 个位置。若要把两行编号直接排成矩形，第二行还差 8 − 4 = 4 格。</p></div>
<div class="panel panel-padon"><p>在第二行右边补 4 个 <strong>[PAD]（padding）</strong>，编号就能排成 2 × 8 的矩阵。短句仍在第 4 格结束。填充只为对齐形状。</p>
<div class="math">第二行的有效位置标记<br>[1, 1, 1, 1, 0, 0, 0, 0]</div>
<p>这里 1 表示真实位置，0 表示填充。计算注意力时，模型会参考其他位置的信息，要用<strong>填充掩码</strong>让它跳过空位。训练时还要告诉程序，给预测打分时跳过填充目标，这样它们就不会影响衡量预测误差的<strong>损失</strong>。单放一个 [PAD] 编号无法自动完成这两件事。</p></div>
<details><summary>为什么第 30 页在 [EOS] 后面还放了 3 个 [PAD]？</summary>
<p>课件把 8 个位置补到 11 个，展示结束后也能继续补齐。本站的两句对照只补到本批最长的 8 格。<strong>[EOS] 标记内容结束，[PAD] 占用空位。</strong>后来学到的<a href="mask.html">因果掩码</a>管的又是另一个问题，预测时哪些未来位置不能读。</p>
</details>
<p class="small muted">第 31 页提醒我们，各模型的约定不同。某些分词器用 <code>&lt;s&gt;</code> 等写法，有的会额外标记用户和助手角色。这里的方括号是教学记号，直接输入这串字符未必会得到对应的特殊 ID。</p>

<h2 id="part-6">4. 词表里的小块从哪里来？</h2>
<p>上面直接给出了切法。训练 BPE 分词器时，先收集一批用来学习的文字，叫作<strong>语料</strong>。分词器统计哪些片段经常相邻，保存词表和合并规则。以后每遇到一段新文字，就按保存的规则编码。模型训练时再学习这些 ID 对应的向量。</p>
<h3 id="part-7">BPE 怎样把 4 个字母合成 read？</h3>
<p><strong>BPE（Byte Pair Encoding，字节对编码）</strong>每轮统计相邻符号对，把出现最频繁的一对合成新符号，再重新计数。课堂口头介绍了这个思路。这里从字母开始，不跨词合并。若频次相同，本例按字母顺序选一对。</p>
<p>假设 read 出现 4 次，reader 出现 2 次，reading 出现 3 次。它们都含有 a 和 d 相邻的组合，所以这对共出现 <strong>4 + 2 + 3 = 9 次</strong>。切换步骤，看词表增加一项时，语料总共少用多少格。</p>
<input type="radio" name="bpe" id="bpe-1" checked>
<input type="radio" name="bpe" id="bpe-2">
<input type="radio" name="bpe" id="bpe-3">
<input type="radio" name="bpe" id="bpe-4">
<div class="controls bpe-steps" role="group" aria-label="BPE 合并步骤"><label for="bpe-1">0 · 初始</label><label for="bpe-2">1 · ad</label><label for="bpe-3">2 · ead</label><label for="bpe-4">3 · read</label></div>
<div class="panel panel-bpe1">
<p><strong>词表 7 项 · 语料共 49 格</strong></p>
<div class="bpe-splits"><span>read × 4</span><code>r e a d</code><span>reader × 2</span><code>r e a d e r</code><span>reading × 3</span><code>r e a d i n g</code></div>
<p>7 种字母可以重复使用。每个词占几格，乘以它出现的次数，再相加，得到 4 × 4 + 6 × 2 + 7 × 3 = 49。</p>
</div>
<div class="panel panel-bpe2">
<p><strong>词表 8 项 · 语料共 40 格</strong></p>
<div class="bpe-splits"><span>read × 4</span><code>r e <b>ad</b></code><span>reader × 2</span><code>r e <b>ad</b> e r</code><span>reading × 3</span><code>r e <b>ad</b> i n g</code></div>
<p>r + e、e + a、a + d 各出现 9 次。按约定先合并 a + d，每次从两格变成一格，合计 49 − 9 = 40 格。原来的 a 和 d 仍留在词表里。</p>
</div>
<div class="panel panel-bpe3">
<p><strong>词表 9 项 · 语料共 31 格</strong></p>
<div class="bpe-splits"><span>read × 4</span><code>r <b>ead</b></code><span>reader × 2</span><code>r <b>ead</b> e r</code><span>reading × 3</span><code>r <b>ead</b> i n g</code></div>
<p>现在 ad 已是一格。e + ad 和 r + e 各出现 9 次，先合并 e + ad，得到 40 − 9 = 31 格。</p>
</div>
<div class="panel panel-bpe4">
<p><strong>词表 10 项 · 语料共 22 格</strong></p>
<div class="bpe-splits"><span>read × 4</span><code><b>read</b></code><span>reader × 2</span><code><b>read</b> e r</code><span>reading × 3</span><code><b>read</b> i n g</code></div>
<p>最后合并 r + ead。重新数一遍，1 × 4 + 3 × 2 + 4 × 3 = 22 格。三个词现在都能复用 read。</p>
</div>
<details><summary>试一试 · 没见过的 reread 会切成几块？</summary>
<p>只使用刚才学到的 3 条规则，依次得到 <code>r e r e ad</code>、<code>r e r ead</code>、<code>r e read</code>，共 3 块。词表没有收录整词，也能编码它。</p>
</details>
<details><summary>开头的 reading 明明只占 2 格，为什么这里占 4 格？</summary>
<p>开头示意的是 read 和 ing 都可用的子词表。这里停在第 3 次合并，尚未学到 ing，所以是 read、i、n、g。BPE 只看统计和合并规则，不保证切出有语法意义的词根或后缀。基础符号也可以选字节。</p>
</details>
<h3 id="part-8">词表越大，计算就越省吗？</h3>
<p>这次合并让词表从 7 项增至 10 项，语料从 49 格缩至 22 格。代价是模型得给更多词元准备向量。假设每项有 2 个数，输入嵌入表就从 7 × 2 = 14 个参数增至 10 × 2 = 20 个。</p>
<details><summary>选读 · 如果每个词元用 4096 个数表示呢？</summary>
<p>设每个向量的长度为 d，输入嵌入表形状就是 V × d。固定 d = 4096，只算这一张表。</p>
<div class="math">32,000 × 4096 = 131,072,000<br>50,257 × 4096 = 205,852,672<br>200,000 × 4096 = 819,200,000</div>
<p>序列长度 n 也影响计算。单个注意力头的完整分数表有 n × n 个位置对。开头三种切法对应 7² = 49、9² = 81、29² = 841 个位置对。这些数字只比较分数表的大小，不能直接当作运行时间之比。</p>
</details>
<h3 id="part-9">中文一个字就是一个 token 吗？</h3>
<p>不一定。回到开头，“玩球”可以整块占 1 个位置，也可以拆成“玩”和“球”占 2 个。使用字节时，一个汉字还可能拆成多块。多种语言可以共享词表，训练语料会影响哪些组合被合并。想知道一段话实际用了多少个位置，要用目标模型配套的分词器来数。</p>
<p><strong>还记得 [1, 2, 4] 吗？</strong>下一节会把每个编号换成一行可以学习的数字，看看<a href="embedding.html">词元表示</a>如何把查表和模型计算连起来。</p>
<p class="source">第一讲 PDF 第 24–27 页讲分词粒度，第 28–31 页讲特殊 token，封面计为第 1 页。BPE 和多语言问题参考课堂讲解。中文词表、生成与批处理示意、BPE 数值和参数量均为教学补充。</p>
</section>
