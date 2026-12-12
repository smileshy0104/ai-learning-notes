---
slug: mask
title: "因果掩码 · Causal masking"
collection: cme295
lecture: 1
description: "用“我喜欢熊”逐行读懂下三角掩码，手算为什么用负无穷遮住未来，以及训练怎样并行预测。"
order: 100
kind: lesson
status: published
tags: ["Mask","Causal"]
---

<section id="mask" class="switch">
<div class="tag">第一讲 · 解码器自注意力 · PDF 第 75 页</div>

<p><strong>只给你看“我喜欢 ___”，你会填什么？</strong>“熊”“猫”“音乐”都说得通。如果把原句“我喜欢熊。”放在你面前，再问“喜欢”后面是什么，你只要往右看一格就能答对。</p>
<p>训练时，电脑确实拿到了整句。可我们希望模型学会凭前文预测下一个 token（文本单位）。<strong>因果掩码（causal mask）</strong>就像给每个位置各放一张纸，盖住它右边的内容。这里的“因果”说的是信息只能从过去和现在传来。</p>

<h2 id="next-token">为什么能看见自己，却看不见答案？</h2>
<p>假设把这句话分成 4 个 token，再在句末加上结束标记 [EOS]。训练时把同一段文字错开一格，排成输入和目标。下面的分词、分数与向量都为教学构造。</p>
<div class="mask-pairs" role="group" aria-label="输入和下一项配对，第二个位置的输入是喜欢，目标是熊">
<div><span>位置 1</span><strong>我</strong>↓<b>喜欢</b></div>
<div class="mask-focus"><span>位置 2</span><strong>喜欢</strong>↓<b>熊</b></div>
<div><span>位置 3</span><strong>熊</strong>↓<b>。</b></div>
<div><span>位置 4</span><strong>。</strong>↓<b>[EOS]</b></div>
</div>
<p>每列从上往下读，<strong>上面是已经读到的词，下面是要预测的下一个词</strong>。第 2 个位置读到了“喜欢”，要预测第 3 个位置的“熊”。所以“喜欢”可以看自己。“熊”此时只用来核对预测，不能给这一行提供线索。</p>

<h2 id="read-the-mask">沿着一行读懂下三角</h2>
<p>在<a href="attention.html">自注意力</a>里，每个位置都可以从序列中读取信息。<strong>先选行，看谁在查，再沿这一行看它能读哪些列。</strong>试着从“喜欢”切到“熊”，观察第 3 列什么时候从“遮住”变为“可读”。</p>
<input type="radio" name="mask-pos" id="mask-1">
<input type="radio" name="mask-pos" id="mask-2" checked>
<input type="radio" name="mask-pos" id="mask-3">
<input type="radio" name="mask-pos" id="mask-4">
<div class="controls" role="group" aria-label="选择查询位置"><label for="mask-1">1 · 我</label><label for="mask-2">2 · 喜欢</label><label for="mask-3">3 · 熊</label><label for="mask-4">4 · 。</label></div>
<div class="table-wrap"><table class="mask"><caption>中间 4 列是可见范围，最右列是训练目标</caption>
<thead><tr><th scope="col">读到</th><th scope="col">我</th><th scope="col">喜欢</th><th scope="col">熊</th><th scope="col">。</th><th scope="col">预测</th></tr></thead>
<tbody>
<tr><th scope="row">我</th><td class="allowed">可读</td><td class="blocked">遮住</td><td class="blocked">遮住</td><td class="blocked">遮住</td><td>喜欢</td></tr>
<tr><th scope="row">喜欢</th><td class="allowed">可读</td><td class="allowed">可读</td><td class="blocked">遮住</td><td class="blocked">遮住</td><td>熊</td></tr>
<tr><th scope="row">熊</th><td class="allowed">可读</td><td class="allowed">可读</td><td class="allowed">可读</td><td class="blocked">遮住</td><td>。</td></tr>
<tr><th scope="row">。</th><td class="allowed">可读</td><td class="allowed">可读</td><td class="allowed">可读</td><td class="allowed">可读</td><td>[EOS]</td></tr>
</tbody></table></div>
<p class="mask-desc desc-1"><strong>我 → 预测“喜欢”</strong><br>第 1 行只能读第 1 列。即使其他词的匹配分数很高，也读不到它们。</p>
<p class="mask-desc desc-2"><strong>我 / 喜欢 → 预测“熊”</strong><br>第 2 行能读前 2 列。“熊”虽然出现在整句里，这一行还看不到它。</p>
<p class="mask-desc desc-3"><strong>我 / 喜欢 / 熊 → 预测“。”</strong><br>第 3 行能读前 3 列。“熊”已经成为输入，新的目标是句号。</p>
<p class="mask-desc desc-4"><strong>我 / 喜欢 / 熊 / 。 → 预测 [EOS]</strong><br>第 4 行能读全部 4 列。这里约定句号后是结束标记，它只出现在目标里。</p>
<p>用 i 表示行号、j 表示列号。<strong>j ≤ i 就可读，j &gt; i 就遮住。</strong>对角线是“自己”，左下方是过去，右上方是未来。每往下一行，多一个可读位置，就画出了课件里的下三角。</p>

<p>有时会听到“只能看左边”。站在<strong>待预测的词</strong>“熊”那里，能看的是它左边的“我喜欢”。站在<strong>输入位置</strong>“喜欢”那里，同一段前文就包含它自己。</p>

<h2 id="masked-softmax">为什么填 −∞，不填 0？</h2>
<p>“可读”只说明有资格参与计算。究竟读多少，要看<strong>注意力权重</strong>。固定看“喜欢”这一行，假设它对“我、喜欢、熊、。”的匹配分数依次是 <strong>[0, 1, 3, 0]</strong>。故意让未来的“熊”得分最高，看看掩码能否挡住它。</p>
<p>遮挡发生在 <a href="basics.html#part-7">softmax</a> <strong>之前</strong>。softmax 会先对每个分数取指数 exp，再除以这一行的指数总和。关键在于 <strong>exp(0) = 1</strong>。如果把未来分数填成 0，它仍会分走权重。把分数设为负无穷（−∞），指数值才会降到 0。</p>
<div class="mask-comparison"><table><caption>同一行的三种处理，表中数字是分配给各位置的权重</caption>
<thead><tr><th scope="col">处理方式</th><th scope="col">我</th><th scope="col">喜欢</th><th scope="col">熊</th><th scope="col">。</th></tr></thead>
<tbody>
<tr><th scope="row">不遮挡</th><td>4.0%</td><td>11.0%</td><td>81.0%</td><td>4.0%</td></tr>
<tr><th scope="row">未来填 0</th><td>17.5%</td><td>47.5%</td><td>17.5%</td><td>17.5%</td></tr>
<tr class="selected"><th scope="row">未来填 −∞</th><td>26.9%</td><td>73.1%</td><td>0%</td><td>0%</td></tr>
</tbody></table></div>
<div class="math">① 遮住未来　[0, 1, 3, 0] → [0, 1, −∞, −∞]<br>② 逐项取指数　约 [1, 2.718, 0, 0]，总和约 3.718<br>③ 各自除以总和　约 [0.269, 0.731, 0, 0]</div>
<p>现在把各位置携带的内容（Value，记作 V）按权重加起来。第 2 行的结果约为 <strong>0.269 × V₁ + 0.731 × V₂</strong>。后两个位置的系数都是 0，所以“熊”和句号的内容都没有传进来。</p>
<p class="def"><strong>既然“熊”的权重是 0，模型还能预测“熊”吗？</strong>能。这里的 softmax 在输入位置之间分配注意力。最后的输出层还会对整个词表做一次 softmax，估计下一个 token 的概率。模型完全可以只读“我喜欢”，再从词表里选出“熊”。</p>
<details><summary>选读 · 怎样把 4 行一次写成矩阵？</summary>
<p>只看一个注意力头。假设每个位置用 2 个数表示查询 Q 和键 K。Q 的一行表示要找什么，K 的一行表示能匹配什么。将 K 转置（行列互换），就能算出每一对位置的分数。</p>
<div class="math">分数 S = QKᵀ / √2，形状 (4, 2) × (2, 4) → (4, 4)<br>加性掩码 M 的形状也是 (4, 4)，可读处加 0，未来处加 −∞<br>权重 A = softmax(S + M)，每一行单独归一化<br>若 V 的形状是 (4, 2)，输出 AV 的形状是 (4, 2)</div>
<p>拿第 2 行验算，M 的这一行是 [0, 0, −∞, −∞]。前两格<strong>加 0</strong>会保留原分数，后两格加 −∞ 就得到上面的手算结果。</p>
</details>

<h2 id="parallel-training">训练能并行，生成为什么还要等？</h2>
<p><strong>训练时，下一行的输入来自原文。</strong>即使第 2 行把“熊”猜成了“猫”，第 3 行拿到的依然是原文里的“熊”。这种用真实前文训练的方式叫 <a href="l3-pretraining.html">Teacher forcing</a>。同一层的 4 行可以一起算，每一行都遵守自己的可见范围。</p>
<p><strong>自由生成时，下一步要接着模型实际选出的词。</strong>如果这次选了“猫”，下一次读到的就是“我喜欢猫”。在选出这个词之前，还不知道下一步该用什么输入。已有的提示词可以一起处理，普通自回归续写则逐个生成。</p>
<details><summary>为什么每一层解码器自注意力都要遮住未来？</summary><p>假设第一层让“我”读到了“熊”，那么“我”的新表示里就可能带着“熊”的信息。第二层的“喜欢”即使只读“我”和“喜欢”，也可能间接看到答案。因此每层都要守住同一条边界。</p></details>
<details><summary>因果掩码、填充掩码和 loss mask 各管什么？</summary><p>因果掩码挡住未来位置。填充掩码让注意力忽略为了对齐长度而补的空位。<a href="l3-sft.html">损失掩码（loss mask）</a>决定哪些预测计入训练损失。例如可以只给回答算损失，同时让回答读到用户的问题。</p></details>
<details><summary>自测 · 把“我喜欢熊。”改为“我喜欢猫。”，第 2 行会变吗？</summary><p>假设分词边界不变、模型参数相同并关闭随机性，第 2 行看到的仍是“我喜欢”，所以预测的概率分布相同。用来核对的目标从“熊”变为“猫”，损失可能不同。从第 3 行起，模型读到的内容才变了。</p></details>
<p class="source">课件依据为第一讲 PDF 第 75 页（封面计为第 1 页）和课堂末尾关于三角掩码与 softmax 的问答。错位配对图、数值对照和自测为补充讲解。</p>
</section>
