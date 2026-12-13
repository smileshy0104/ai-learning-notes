---
slug: architecture
title: "编码器与解码器"
collection: cme295
lecture: 1
description: "跟着一只泰迪熊做英法翻译，切换交叉注意力的查询，观察解码器怎样从 [BOS] 一步步写到 [EOS]。"
order: 90
kind: lesson
status: published
tags: ["Encoder","Decoder"]
---

<section id="architecture">
<div class="tag">第一讲 · Encoder–Decoder · PDF 第 64–78、102–115 页</div>

<p><strong>翻译时，模型可以读完整句英文，为什么不能读完整句法文？</strong>想象你在做英译法练习。桌上有一道英文题，答题纸上刚写了 <em>Un</em>。你可以反复查看题目，也可以看看自己写过什么。接下来要填的法语词，才是不能提前看的答案。</p>
<div class="net-flow" aria-label="英译法的第二步">
<div><strong>题目 · 英文原句</strong><span lang="en">A cute teddy bear is reading.</span></div>
<small>↓　原文已经给全，译文还在写</small>
<div><strong>答题纸 · 法语开头</strong><span lang="fr">Un ___</span></div>
</div>
<p>2017 年原始 Transformer 把这两份工作交给两个网络。<strong>编码器（Encoder）</strong>把原文整理成一组可供查询的向量。<strong>解码器（Decoder）</strong>结合这组向量和已经写出的译文，预测下一个词元。原文也叫<strong>源序列</strong>，要生成的译文叫<strong>目标序列</strong>。</p>

<h2 id="part-2">1. 编码器读完一句话，留下几行？</h2>
<p>先看“苹果发布了新产品”。读到“苹果”时，后面的“发布”能帮你判断这里说的是公司。原始编码器使用<strong>双向自注意力</strong>，每个位置都可以参考左边、自己和右边的有效位置。能读到某个位置，并不代表一定给它很大的权重。</p>
<p>回到英文题。沿用<a href="end-to-end.html">端到端示例</a>的教学切法，把 <em>teddy bear</em> 合作一格，句点和结束标记各占一格，源侧不另计开始标记。下面每一格对应编码器输出中的一行。</p>
<div class="flow" lang="en"><span class="chip">A</span><span class="chip">cute</span><span class="chip">teddy bear</span><span class="chip">is</span><span class="chip">reading</span><span class="chip">.</span><span class="chip">[EOS]</span></div>
<p>每个词元查出嵌入向量、加上位置编码，再经过上一节的<a href="components.html#part-3">多头自注意力</a>和前馈网络（FFN）。经过多层后，<strong>每个源位置仍有一行</strong>，只是这一行已经可以包含上下文。比如 teddy bear 这一行可以带上 cute 和 reading 的信息。</p>
<div class="math">源长度 m = 7，每行宽度 d = 4<br>编码器输入 7 × 4 → 编码器输出 7 × 4<br>一共 7 行、28 个数</div>
<details><summary>为什么第 106 页把编码器输出画成一小块？</summary>
<p>那是把第 104–105 页展开的整组表示缩成一个图标，方便继续画解码器。它代表一张可以逐行读取的表。换用其他分词规则时，行数跟着实际送入编码器的位置数变化。</p>
</details>

<h2 id="part-3">2. 解码器写完 Un，能看哪些内容？</h2>
<p>解码器开始时先收到 <a href="tokens.html#part-4">[BOS] 开始标记</a>。选出第一个词 Un 以后，输入变成 <strong>[BOS] Un</strong>。这一段已有的文字叫<strong>前缀</strong>。预测下一个词时，解码器依次处理两个问题。</p>
<ol>
<li><strong>我已经写了什么？</strong>掩码自注意力让 Un 这个位置读取 [BOS] 和 Un 自己。它看不到右边还要预测的 ours。</li>
<li><strong>原文有什么相关线索？</strong>交叉注意力让这个位置查询全部 7 行英文表示，包括位置靠后的 reading。</li>
</ol>
<p>两种注意力都用<a href="attention.html#roles">查询 Q、键 K、值 V</a>。Q 表示当前想找什么，K 用来匹配，V 提供要读出的内容。区分它们时，先问“谁提问，谁提供资料”。</p>
<div class="table-wrap"><table class="component-table"><caption>三次读取，三种范围</caption><thead><tr><th scope="col">注意力</th><th scope="col">Q 来自</th><th scope="col">K、V 来自及可读范围</th></tr></thead><tbody>
<tr><th scope="row">编码器自注意力</th><td>源侧</td><td>源侧全部有效位置</td></tr>
<tr><th scope="row">解码器自注意力</th><td>目标侧</td><td>目标侧当前位置及以前</td></tr>
<tr class="selected"><th scope="row">交叉注意力</th><td>目标侧</td><td>源侧全部有效位置</td></tr>
</tbody></table></div>
<details><summary>自测 · 解码器看得见 Un，为什么没有偷看答案？</summary><p>这一行的输入是 Un，目标却是它后面的 ours。输入与答案错开一格。即使训练时整句译文都在电脑里，因果掩码也会挡住这一行右边的法语词。英文原句本来就是题目，可以读完。</p></details>

<h2 id="part-4">3. 编码器的输出接到解码器哪里？</h2>
<p>先从上往下看两列，再沿横箭头看一次。两列都从词嵌入加位置编码开始。左边先读完原文，右边每一层都在交叉注意力处读取左边的最终输出。</p>
<div class="translation-map" role="group" aria-label="编码器最终输出给解码器每层的交叉注意力提供键和值">
<div><strong>编码器</strong><small>英文原句</small></div><span></span><div><strong>解码器</strong><small>[BOS] Un</small></div>
<div>↓ 双向自注意力<small>↓ FFN</small></div><span></span><div>↓ 掩码自注意力<small>↓ 提供 Q</small></div>
<div class="bridge">最终输出<small>每个源位置一行</small></div><span>K、V →</span><div class="bridge">交叉注意力<small>读取原文</small></div>
<div>↓ FFN<small>最后一层后给词表打分</small></div>
</div>
<p>“堆叠 N 层”是把一层的结果送进下一层。编码器每层有 2 个子层，解码器每层有 3 个。原始模型在每个子层后都做<a href="components.html#part-5">残差相加与归一化</a>，图中省略了这些步骤。</p>
<p><strong>原文不变，读法可以变。</strong>翻译这句话时，编码器通常只需运行一次。每层解码器都用自己的权重，把同一份编码器最终输出投影成该层的 K、V。并没有要求解码器第 2 层只能读编码器第 2 层。</p>
<details><summary>选读 · 论文里的 6 层和 8 个头怎么区分？</summary>
<p>原始 base 配置中，编码器和解码器各有 6 层，沿深度依次计算，各层有各自的子层权重。一次多头注意力内部有 8 个并行的头，每头键和值宽 64，拼接得到 8 × 64 = 512 维。FFN 临时扩到 2048 维，再回到 512。层数、头数和生成步数分别数不同的东西。</p>
</details>

<h2 id="part-5">4. 交叉注意力的矩阵为什么是长方形？</h2>
<p>把 [BOS] 和 Un 一起送入解码器。目标侧有 <strong>n = 2</strong> 个位置，每个位置提出一个查询。源侧有 <strong>m = 7</strong> 行可查。一个头要做 2 × 7 = 14 次匹配。每一行独立做 softmax，得到一组加起来为 1 的读取权重。</p>
<p>切换两次查询。为了让手机上也能读清楚，下表把选中的一行权重竖着列出来。每个源位置只展示值向量中的同一个分量。权重和数值都是教学构造。</p>
<div class="switch net-demo cross-read">
<input type="radio" name="query-row" id="query-start" checked>
<input type="radio" name="query-row" id="query-un">
<div class="controls" role="group" aria-label="选择交叉注意力的查询行"><label for="query-start">第 1 行 · [BOS]</label><label for="query-un">第 2 行 · Un</label></div>
<div class="panel">
<div class="table-wrap"><table class="component-table"><caption>用 [BOS] 的查询，准备预测 Un</caption><thead><tr><th scope="col">源位置</th><th scope="col">权重</th><th scope="col">值分量</th><th scope="col">乘积</th></tr></thead><tbody>
<tr class="selected"><th scope="row">A</th><td>40%</td><td>1</td><td>0.40</td></tr>
<tr><th scope="row">cute</th><td>10%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">teddy bear</th><td>20%</td><td>2</td><td>0.40</td></tr>
<tr><th scope="row">is</th><td>10%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">reading</th><td>10%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">.</th><td>5%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">[EOS]</th><td>5%</td><td>0</td><td>0</td></tr>
</tbody></table></div>
<div class="math">读出的分量 = 0.40 × 1 + 0.20 × 2 = <strong>0.80</strong></div>
</div>
<div class="panel">
<div class="table-wrap"><table class="component-table"><caption>用 Un 的查询，准备预测 ours</caption><thead><tr><th scope="col">源位置</th><th scope="col">权重</th><th scope="col">值分量</th><th scope="col">乘积</th></tr></thead><tbody>
<tr><th scope="row">A</th><td>10%</td><td>1</td><td>0.10</td></tr>
<tr><th scope="row">cute</th><td>10%</td><td>0</td><td>0</td></tr>
<tr class="selected"><th scope="row">teddy bear</th><td>60%</td><td>2</td><td>1.20</td></tr>
<tr><th scope="row">is</th><td>5%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">reading</th><td>5%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">.</th><td>5%</td><td>0</td><td>0</td></tr>
<tr><th scope="row">[EOS]</th><td>5%</td><td>0</td><td>0</td></tr>
</tbody></table></div>
<div class="math">读出的分量 = 0.10 × 1 + 0.60 × 2 = <strong>1.30</strong></div>
</div>
</div>
<p>两次查询读的是同一张表，权重不同，读出的分量就从 0.80 变成 1.30。<strong>1.30 可以大于 1，因为它是向量分量。</strong>同样，teddy bear 的 60% 是读取权重，不能说模型有 60% 的概率写出 ours。</p>
<details><summary>顺着矩阵算 · 为什么输入 7 行，读出来却是 2 行？</summary>
<p>假设只用一个头，查询、键、值各宽 4。Kᵀ 表示把 K 的行列交换。每个查询与所有键做点积，除以 √4 = 2，再按行做 softmax。</p>
<div class="math">Q（2 × 4）乘 Kᵀ（4 × 7）→ 分数 2 × 7<br>权重（2 × 7）乘 V（7 × 4）→ 结果 2 × 4</div>
<p>每个查询读回一行。把两侧长度换成 n 和 m，编码器自注意力的分数是 m × m，解码器自注意力是 n × n，交叉注意力是 n × m。这里写的是完整前缀的形状。缓存已有结果时，生成下一词通常只需计算最新的一行查询。</p>
</details>
<details><summary>从原文到词表 · 最后一行怎样变成下一个词？</summary>
<div class="table-wrap"><table class="component-table"><caption>沿用宽度 4 的教学例子</caption><thead><tr><th scope="col">处理阶段</th><th scope="col">形状</th></tr></thead><tbody>
<tr><th scope="row">原文嵌入加位置 → 编码器输出</th><td>7 × 4 → 7 × 4</td></tr>
<tr><th scope="row">[BOS] Un 嵌入加位置 → 掩码自注意力</th><td>2 × 4 → 2 × 4</td></tr>
<tr><th scope="row">交叉注意力 → FFN → 剩余解码层</th><td>2 × 4 → 2 × 4</td></tr>
<tr><th scope="row">线性层给词表中每个候选打分</th><td>2 × 词表大小</td></tr>
</tbody></table></div>
<p>输出层的 softmax 在<strong>候选词</strong>之间分配概率。假设最后一行只有 3 个候选 ours、lit、[EOS]，分数是 [ln(6), ln(3), 0]。取指数得 [6, 3, 1]，除以总和 10 得 [0.6, 0.3, 0.1]。若取概率最大的词，就写下 ours。</p>
<p>这里故意让 ours 的概率也等于 60%。这是另设的输出分数，和源位置的 60% 没有必然联系。</p>
</details>

<h2 id="part-6">5. 从 [BOS] 到 [EOS]，每一步多了什么？</h2>
<p>沿用课件第 114 页的译文顺序。目标侧把句末标点留给最后的排版，不单列一步。点击步数，观察箭头左边的输入和右边本步选出的词。每一步都可以读取同一份英文编码结果。</p>
<div class="switch decode-steps">
<div class="controls" role="group" aria-label="选择生成步数"><label for="gen-1"><input type="radio" name="gen" id="gen-1" checked>1</label><label for="gen-2"><input type="radio" name="gen" id="gen-2">2</label><label for="gen-3"><input type="radio" name="gen" id="gen-3">3</label><label for="gen-4"><input type="radio" name="gen" id="gen-4">4</label><label for="gen-5"><input type="radio" name="gen" id="gen-5">5</label><label for="gen-6"><input type="radio" name="gen" id="gen-6">6</label><label for="gen-7"><input type="radio" name="gen" id="gen-7">7</label></div>
<div class="panel panel-gen1"><div>[BOS] → <strong>Un</strong></div><p>还没有法语正文。开始标记提供第一个查询位置。</p></div>
<div class="panel panel-gen2"><div>[BOS] Un → <strong>ours</strong></div><p>把上一步的 Un 接回来。ours 是法语里的“熊”。</p></div>
<div class="panel panel-gen3"><div>[BOS] Un ours → <strong>en</strong></div><p>前缀已有 3 个位置。下一步要接着写出“毛绒”的意思。</p></div>
<div class="panel panel-gen4"><div>[BOS] Un ours en → <strong>peluche</strong></div><p>一个英文片段 teddy bear 在这里用了 3 个法语词 ours en peluche。</p></div>
<div class="panel panel-gen5"><div>[BOS] Un ours en peluche → <strong>mignon</strong></div><p>现在才写“可爱的”。英文的 cute 在熊前面，法语的 mignon 在熊后面。</p></div>
<div class="panel panel-gen6"><div>[BOS] Un ours en peluche mignon → <strong>lit</strong></div><p>lit 表达“正在读”。源句的 is reading 在这里用一个词表达。</p></div>
<div class="panel panel-gen7"><div>[BOS] Un ours en peluche mignon lit → <strong>[EOS]</strong></div><p>读到结束标记就停。展示译文时去掉边界标记，得到 <span lang="fr">Un ours en peluche mignon lit.</span></p></div>
</div>
<p>每次把刚选出的词接回输入，再预测下一项，这叫<strong>自回归生成</strong>。通常遇到 [EOS] 或达到长度上限就停止。这里演示一种可能的生成路径，并未实际运行翻译模型。</p>
<h3 id="shift">训练时，为什么能同时算这么多步？</h3>
<p>训练时有参考译文，可以把正确前缀提供给模型，这叫 <strong>Teacher forcing</strong>。让输入与目标错开一格，再用因果掩码限制每一行的可见范围。以下只列前 3 行。</p>
<div class="table-wrap"><table class="component-table"><thead><tr><th scope="col">输入位置</th><th scope="col">能读到的法语前缀</th><th scope="col">预测目标</th></tr></thead><tbody>
<tr><th scope="row">1 · [BOS]</th><td>[BOS]</td><td>Un</td></tr>
<tr class="selected"><th scope="row">2 · Un</th><td>[BOS] Un</td><td>ours</td></tr>
<tr><th scope="row">3 · ours</th><td>[BOS] Un ours</td><td>en</td></tr>
</tbody></table></div>
<p>训练时第 3 行用的是参考答案里的 ours，即使第 2 行猜错也能同时计算。生成时若第 2 步选了别的词，第 3 步就得接着那个词继续。<strong>能否提前拿到前缀</strong>，决定了这些位置能否一起算。</p>

<h2 id="part-7">6. 为什么 GPT 没有独立编码器也能翻译？</h2>
<p>关键是原文放在哪里。原始架构把英文交给独立编码器，GPT 这类模型可以把翻译指令和英文放在前缀里。轮到写法语时，英文已经在左边，因果自注意力就可以读取它。</p>
<div class="table-wrap"><table class="component-table"><caption>三种常见架构 · 补充对照</caption><thead><tr><th scope="col">架构与例子</th><th scope="col">怎样使用输入</th></tr></thead><tbody>
<tr><th scope="row">编码器–解码器<br>T5、BART</th><td>编码器读原文，解码器通过交叉注意力读取它，适合翻译、摘要。</td></tr>
<tr><th scope="row">仅编码器<br>BERT</th><td>双向读取输入，利用各位置或整句的表示做抽取、分类、检索。</td></tr>
<tr><th scope="row">仅解码器<br>GPT、Llama、Qwen</th><td>提示与回答排在同一序列中，用因果自注意力续写，可做对话和翻译。</td></tr>
</tbody></table></div>
<p><strong>回到开头。</strong>预测 ours 时，Un 可以看见自己和完整英文，却看不见后面的法语答案。下一节动手画出<a href="mask.html#next-token">因果掩码的每一行</a>。</p>
<p class="source">第一讲 PDF 第 64–72 页介绍编码器、解码器与输出层，第 73–78 页讲组成与训练技巧，第 102–115 页展示翻译流程，封面计为第 1 页。分词约定、手算权重与分数、结构简图和架构对照为教学补充。</p>
</section>
