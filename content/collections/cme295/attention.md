---
slug: attention
title: "自注意力 · Self-attention"
collection: cme295
lecture: 1
description: "跟着“泰迪熊”算一遍，看看 Q 和 K 怎样决定读取比例、V 怎样变成输出，再用可调实验和整张权重图验证。"
order: 70
kind: lesson
status: published
tags: ["Attention","QKV"]
---

<section id="attention" class="switch">
<div class="tag">第一讲 · 自注意力机制 · PDF 第 57–62 页</div>

<h2 id="part-2">“泰迪熊”怎样读到周围的词？</h2>
<p>读到“可爱的泰迪熊在阅读”时，你知道“可爱”描述谁，也知道谁在“阅读”。但如果只拿到“泰迪熊”自己的向量（一串数字），它怎么知道这一句里自己在做什么？</p>
<p><strong>自注意力让每个位置从同一段输入里收集信息，得到一个结合上下文的新向量。</strong>“自”指查询和被读取的内容来自同一段输入。每个位置都可以读自己，也可以读允许访问的其他位置。</p>
<p>先跟着课件第 58–61 页，只看“泰迪熊”发起的一次查询。为了手算，我们从例句里取出 3 个位置，按<strong>泰迪熊、可爱、阅读</strong>的顺序列出，三处都能互相读取。这里的分词、向量、权重和输出都是教学构造，计算用完整精度，展示时再舍入。</p>

<h2 id="roles">Q、K、V 分别做什么？</h2>
<p>想象你在图书馆找书。你拿着检索要求，先看每本书的标签，再决定从各本书里读多少内容。这里可以同时从多本书取信息。</p>
<div class="attn-roles">
<div><strong>Q · Query · 查询</strong>我在找什么？<span>“泰迪熊”发出的查询</span></div>
<div><strong>K · Key · 键</strong>用什么来匹配？<span>每个位置供匹配的标签</span></div>
<div><strong>V · Value · 值</strong>实际读回什么？<span>每个位置提供的内容</span></div>
</div>
<p>每个位置都能扮演这三个角色。把同一个输入向量分别乘上三张不同的权重表，就得到该位置的查询、键和值。这种变换叫<strong>投影</strong>。训练会调整这三张表，读到新句子时再用它们算出新的 Q、K、V。</p>
<p class="def">先记住分工。<strong>Q 和 K 决定读多少，V 决定读到什么。</strong>大写 Q、K、V 表示整张表，小写 q、k、v 表示其中一行。下标是位置编号，例如 k₂ 是“可爱”的键。</p>

<h2 id="one-query">手算一行，从匹配到输出</h2>
<p>先看一个注意力头，也就是一组独立的匹配和汇总计算。固定“泰迪熊”的查询 <strong>q₁ = [1, 0]</strong>。先用下面的键打分，把值留到最后一步。</p>
<div class="table-wrap"><table class="attn-data"><thead><tr><th scope="col">位置</th><th scope="col">键 k</th><th scope="col">值 v</th></tr></thead><tbody>
<tr><th scope="row">1 · 泰迪熊</th><td>[1, 0]</td><td>[1, 0]</td></tr>
<tr><th scope="row">2 · 可爱</th><td>[0, 1]</td><td>[0, 2]</td></tr>
<tr><th scope="row">3 · 阅读</th><td>[1, 1]</td><td>[1, 1]</td></tr>
</tbody></table></div>
<p><strong>① 匹配。谁和这个查询更合拍？</strong>把对应分量相乘再相加，叫<a href="basics.html#part-2">点积</a>。每算一次就得到一个分数。</p>
<div class="math">泰迪熊　[1, 0] · [1, 0] = 1 × 1 + 0 × 0 = 1<br>可爱　　[1, 0] · [0, 1] = 1 × 0 + 0 × 1 = 0<br>阅读　　[1, 0] · [1, 1] = 1 × 1 + 0 × 1 = 1</div>
<p><strong>② 缩放。为什么除以 √2？</strong>每个键有 2 个分量，所以键的维度 dₖ = 2。点积加的项越多，分数的波动通常越大。除以 √dₖ 可以缓和这种波动，避免 softmax 过早把权重集中在少数位置。</p>
<div class="math">[1, 0, 1] ÷ √2 ≈ [0.7071, 0, 0.7071]</div>
<p><strong>③ 分配比例。</strong>用 <a href="basics.html#part-7">softmax</a> 把这一行换成总和为 1 的权重。先对每个分数取指数 exp，再把每项除以总和。</p>
<div class="math">取指数　约 [2.0281, 1, 2.0281]<br>求总和　约 2.0281 + 1 + 2.0281 = 5.0562<br>逐项除　约 [0.4011, 0.1978, 0.4011]</div>
<p>“可爱”得了 0 分，仍能分到 1 ÷ 5.0562 ≈ 19.78% 的权重，因为 exp(0) = 1。“泰迪熊”和“阅读”得分相同，各分到约 40.11%。</p>
<p><strong>④ 汇总。三个比例怎样变成两个数？</strong>回到表里的值 v。每个位置都提供 2 个分量。先把所有值的第 1 个分量加权相加，再用同一组权重处理第 2 个分量。</p>
<div class="attn-mix">
<div><strong>泰迪熊</strong>0.4011 × [1, 0]<span>≈ [0.4011, 0]</span></div>
<div><strong>可爱</strong>0.1978 × [0, 2]<span>≈ [0, 0.3956]</span></div>
<div><strong>阅读</strong>0.4011 × [1, 1]<span>≈ [0.4011, 0.4011]</span></div>
</div>
<div class="math">第 1 维　0.4011 + 0 + 0.4011 ≈ 0.802<br>第 2 维　0 + 0.3956 + 0.4011 ≈ 0.797<br>这个头在“泰迪熊”位置的输出 z₁ ≈ [0.802, 0.797]</div>
<p>“泰迪熊”自己的值是 [1, 0]，第 2 维原本是 0。现在这一维里有一部分来自“可爱”，另一部分来自“阅读”。这就是上下文进入这个位置的具体过程。<strong>3 个权重对应 3 个位置，输出的 2 个数对应值向量的 2 个分量。</strong>可以回到基础工具箱看看<a href="basics.html#vector-components">分量有什么用，下一层怎样组合它们</a>。</p>
<details><summary>试一试 · 只把“可爱”的值从 [0, 2] 换成 [0, 4] 呢？</summary><p>查询和键没变，三个权重就不变。第 1 维也没变。第 2 维增加约 0.1978 × (4 − 2) = 0.3956，输出变成约 [0.802, 1.192]。输出是向量，分量可以大于 1。</p></details>
<details><summary>选读 · 为什么缩放用键的维度，而不用位置数？</summary><p>假设点积里的各项相互独立、均值为 0、方差为 1。加起 dₖ 项，方差为 dₖ，典型波动大小（标准差）就是 √dₖ。位置数决定要算几次点积，dₖ 才决定每次加几项。本例省略缩放时，权重约为 [0.4223, 0.1554, 0.4223]。缩放保留排名，同时改变读取比例。</p></details>

<h2 id="try-query">换个查询，谁的权重会变大？</h2>
<p>固定上面的键和值，只改“泰迪熊”这一行的查询。先试 <strong>[0, 0]</strong>，再依次切换 <strong>[2, −2]</strong> 和 <strong>[−2, 2]</strong>。每次先猜哪个位置会得到最多权重，再看条形图和输出。</p>
<p><strong>从分数到权重，分母怎么来？</strong>先对每个缩放后的分数取指数 exp，再把这 3 个指数值相加，得到表底的总和。每个位置都用自己的指数值除以这个总和，就得到了它的权重。计算时保留完整精度，表中显示的百分比经过四舍五入，相加有时是 99.99%。</p>
<input type="radio" name="qpreset" id="qpreset-1" checked>
<input type="radio" name="qpreset" id="qpreset-2">
<input type="radio" name="qpreset" id="qpreset-3">
<input type="radio" name="qpreset" id="qpreset-4">
<input type="radio" name="qpreset" id="qpreset-5">
<div class="controls" role="group" aria-label="选择查询向量"><span>选择 q：</span><label for="qpreset-1">q=[1,0]</label><label for="qpreset-2">q=[2,−2]</label><label for="qpreset-3">q=[0,0]</label><label for="qpreset-4">q=[2,2]</label><label for="qpreset-5">q=[−2,2]</label></div>
<div class="panel panel-p1">
<p class="attn-observation">第 2 个分量为 0，打分只看键的第 1 个分量。“泰迪熊”和“阅读”并列。</p>
<div class="grid"><div><strong class="attn-label" id="part-3">读取比例</strong><div class="bars"><div class="barrow"><span>泰迪熊</span><div class="track"><div class="fill" style="width:40.11%"></div></div><span>40.1%</span></div><div class="barrow"><span>可爱</span><div class="track"><div class="fill" style="width:19.78%"></div></div><span>19.8%</span></div><div class="barrow"><span>阅读</span><div class="track"><div class="fill" style="width:40.11%"></div></div><span>40.1%</span></div></div></div><div><strong class="attn-label" id="part-4">汇总后的输出向量</strong><div class="math">0.401 × [1,0] + 0.198 × [0,2] + 0.401 × [1,1] ≈ [0.802, 0.797]</div></div></div>
<div class="table-wrap"><table class="attn-weights"><caption>单个查询的完整计算：q = [1, 0]，d_k = 2</caption>
<thead><tr><th scope="col">位置</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">取指数 exp</th><th scope="col">权重计算</th><th scope="col">权重</th></tr></thead>
<tbody>
<tr><th scope="row">泰迪熊</th><td>[1,0]</td><td>[1,0]</td><td>1.000</td><td>0.7071</td><td>exp(0.7071) ≈ 2.0281</td><td>2.0281 ÷ 5.0562</td><td>40.11%</td></tr>
<tr><th scope="row">可爱</th><td>[0,1]</td><td>[0,2]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 5.0562</td><td>19.78%</td></tr>
<tr><th scope="row">阅读</th><td>[1,1]</td><td>[1,1]</td><td>1.000</td><td>0.7071</td><td>exp(0.7071) ≈ 2.0281</td><td>2.0281 ÷ 5.0562</td><td>40.11%</td></tr>
</tbody>
<tfoot><tr><th scope="row" colspan="5">合计</th><td><span>Σ exp</span><b>5.0562</b></td><td></td><td><span>权重之和</span>100%</td></tr></tfoot></table></div>
</div>
<div class="panel panel-p2">
<p class="attn-observation">“阅读”的键是 [1, 1]，点积 2 − 2 = 0。“泰迪熊”得 2 分，权重最大。“可爱”得负分，仍然分到少量权重。</p>
<div class="grid"><div><strong class="attn-label" id="part-5">读取比例</strong><div class="bars"><div class="barrow"><span>泰迪熊</span><div class="track"><div class="fill" style="width:76.79%"></div></div><span>76.8%</span></div><div class="barrow"><span>可爱</span><div class="track"><div class="fill" style="width:4.54%"></div></div><span>4.5%</span></div><div class="barrow"><span>阅读</span><div class="track"><div class="fill" style="width:18.67%"></div></div><span>18.7%</span></div></div></div><div><strong class="attn-label" id="part-6">汇总后的输出向量</strong><div class="math">0.768 × [1,0] + 0.045 × [0,2] + 0.187 × [1,1] ≈ [0.955, 0.277]</div></div></div>
<div class="table-wrap"><table class="attn-weights"><caption>单个查询的完整计算：q = [2, −2]，d_k = 2</caption>
<thead><tr><th scope="col">位置</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">取指数 exp</th><th scope="col">权重计算</th><th scope="col">权重</th></tr></thead>
<tbody>
<tr><th scope="row">泰迪熊</th><td>[1,0]</td><td>[1,0]</td><td>2.000</td><td>1.4142</td><td>exp(1.4142) ≈ 4.1133</td><td>4.1133 ÷ 5.3564</td><td>76.79%</td></tr>
<tr><th scope="row">可爱</th><td>[0,1]</td><td>[0,2]</td><td>-2.000</td><td>-1.4142</td><td>exp(-1.4142) ≈ 0.2431</td><td>0.2431 ÷ 5.3564</td><td>4.54%</td></tr>
<tr><th scope="row">阅读</th><td>[1,1]</td><td>[1,1]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 5.3564</td><td>18.67%</td></tr>
</tbody>
<tfoot><tr><th scope="row" colspan="5">合计</th><td><span>Σ exp</span><b>5.3564</b></td><td></td><td><span>权重之和</span>100%</td></tr></tfoot></table></div>
</div>
<div class="panel panel-p3">
<p class="attn-observation">每个点积都等于 0，取指数都得到 1。每个位置分到 1/3，输出就是三个值向量的平均。</p>
<div class="grid"><div><strong class="attn-label" id="part-7">读取比例</strong><div class="bars"><div class="barrow"><span>泰迪熊</span><div class="track"><div class="fill" style="width:33.33%"></div></div><span>33.3%</span></div><div class="barrow"><span>可爱</span><div class="track"><div class="fill" style="width:33.33%"></div></div><span>33.3%</span></div><div class="barrow"><span>阅读</span><div class="track"><div class="fill" style="width:33.33%"></div></div><span>33.3%</span></div></div></div><div><strong class="attn-label" id="part-8">汇总后的输出向量</strong><div class="math">0.333 × [1,0] + 0.333 × [0,2] + 0.333 × [1,1] ≈ [0.667, 1.000]</div></div></div>
<div class="table-wrap"><table class="attn-weights"><caption>单个查询的完整计算：q = [0, 0]，d_k = 2</caption>
<thead><tr><th scope="col">位置</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">取指数 exp</th><th scope="col">权重计算</th><th scope="col">权重</th></tr></thead>
<tbody>
<tr><th scope="row">泰迪熊</th><td>[1,0]</td><td>[1,0]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 3.0000</td><td>33.33%</td></tr>
<tr><th scope="row">可爱</th><td>[0,1]</td><td>[0,2]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 3.0000</td><td>33.33%</td></tr>
<tr><th scope="row">阅读</th><td>[1,1]</td><td>[1,1]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 3.0000</td><td>33.33%</td></tr>
</tbody>
<tfoot><tr><th scope="row" colspan="5">合计</th><td><span>Σ exp</span><b>3.0000</b></td><td></td><td><span>权重之和</span>100%</td></tr></tfoot></table></div>
</div>
<div class="panel panel-p4">
<p class="attn-observation">“阅读”在两个分量上都得到 2，合计 4，另外两项各得 2。因此“阅读”占了约三分之二。</p>
<div class="grid"><div><strong class="attn-label" id="part-9">读取比例</strong><div class="bars"><div class="barrow"><span>泰迪熊</span><div class="track"><div class="fill" style="width:16.36%"></div></div><span>16.4%</span></div><div class="barrow"><span>可爱</span><div class="track"><div class="fill" style="width:16.36%"></div></div><span>16.4%</span></div><div class="barrow"><span>阅读</span><div class="track"><div class="fill" style="width:67.28%"></div></div><span>67.3%</span></div></div></div><div><strong class="attn-label" id="part-10">汇总后的输出向量</strong><div class="math">0.164 × [1,0] + 0.164 × [0,2] + 0.673 × [1,1] ≈ [0.836, 1.000]</div></div></div>
<div class="table-wrap"><table class="attn-weights"><caption>单个查询的完整计算：q = [2, 2]，d_k = 2</caption>
<thead><tr><th scope="col">位置</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">取指数 exp</th><th scope="col">权重计算</th><th scope="col">权重</th></tr></thead>
<tbody>
<tr><th scope="row">泰迪熊</th><td>[1,0]</td><td>[1,0]</td><td>2.000</td><td>1.4142</td><td>exp(1.4142) ≈ 4.1133</td><td>4.1133 ÷ 25.1453</td><td>16.36%</td></tr>
<tr><th scope="row">可爱</th><td>[0,1]</td><td>[0,2]</td><td>2.000</td><td>1.4142</td><td>exp(1.4142) ≈ 4.1133</td><td>4.1133 ÷ 25.1453</td><td>16.36%</td></tr>
<tr><th scope="row">阅读</th><td>[1,1]</td><td>[1,1]</td><td>4.000</td><td>2.8284</td><td>exp(2.8284) ≈ 16.9188</td><td>16.9188 ÷ 25.1453</td><td>67.28%</td></tr>
</tbody>
<tfoot><tr><th scope="row" colspan="5">合计</th><td><span>Σ exp</span><b>25.1453</b></td><td></td><td><span>权重之和</span>100%</td></tr></tfoot></table></div>
</div>
<div class="panel panel-p5">
<p class="attn-observation">“可爱”的权重最高。它的值是 [0, 2]，因此输出的第 2 个分量很大。输出分量可以超过 1，权重之和仍是 1。</p>
<div class="grid"><div><strong class="attn-label" id="part-11">读取比例</strong><div class="bars"><div class="barrow"><span>泰迪熊</span><div class="track"><div class="fill" style="width:4.54%"></div></div><span>4.5%</span></div><div class="barrow"><span>可爱</span><div class="track"><div class="fill" style="width:76.79%"></div></div><span>76.8%</span></div><div class="barrow"><span>阅读</span><div class="track"><div class="fill" style="width:18.67%"></div></div><span>18.7%</span></div></div></div><div><strong class="attn-label" id="part-12">汇总后的输出向量</strong><div class="math">0.045 × [1,0] + 0.768 × [0,2] + 0.187 × [1,1] ≈ [0.232, 1.723]</div></div></div>
<div class="table-wrap"><table class="attn-weights"><caption>单个查询的完整计算：q = [-2, 2]，d_k = 2</caption>
<thead><tr><th scope="col">位置</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">取指数 exp</th><th scope="col">权重计算</th><th scope="col">权重</th></tr></thead>
<tbody>
<tr><th scope="row">泰迪熊</th><td>[1,0]</td><td>[1,0]</td><td>-2.000</td><td>-1.4142</td><td>exp(-1.4142) ≈ 0.2431</td><td>0.2431 ÷ 5.3564</td><td>4.54%</td></tr>
<tr><th scope="row">可爱</th><td>[0,1]</td><td>[0,2]</td><td>2.000</td><td>1.4142</td><td>exp(1.4142) ≈ 4.1133</td><td>4.1133 ÷ 5.3564</td><td>76.79%</td></tr>
<tr><th scope="row">阅读</th><td>[1,1]</td><td>[1,1]</td><td>0.000</td><td>0.0000</td><td>exp(0) = 1</td><td>1.0000 ÷ 5.3564</td><td>18.67%</td></tr>
</tbody>
<tfoot><tr><th scope="row" colspan="5">合计</th><td><span>Σ exp</span><b>5.3564</b></td><td></td><td><span>权重之和</span>100%</td></tr></tfoot></table></div>
</div>
<p class="small muted">上面 5 组预设无需脚本。浏览器允许脚本时，还可以用下面的独立滑块试其他查询。</p>
<div id="slider-demo" hidden>
<strong class="attn-label" id="part-13">连续调节 q</strong><p>试着保持第 1 维为 1，慢慢提高第 2 维。“泰迪熊”的点积保持不变，但它的权重会下降，因为其他位置也在参与分配。</p>
<div class="controls"><label for="q1">q 的第 1 维：<output id="q1-value">1.0</output></label><input id="q1" type="range" min="-2" max="2" step="0.1" value="1"><label for="q2">第 2 维：<output id="q2-value">0.0</output></label><input id="q2" type="range" min="-2" max="2" step="0.1" value="0"><button id="reset" type="button">重置</button></div>
<div class="table-wrap"><table class="attn-weights"><caption>滑块结果：d_k = 2</caption>
<thead><tr><th scope="col">位置</th><th scope="col">K</th><th scope="col">V</th><th scope="col">q · k</th><th scope="col">÷ √2</th><th scope="col">取指数 exp</th><th scope="col">权重计算</th><th scope="col">权重</th></tr></thead>
<tbody id="attention-table"></tbody>
<tfoot><tr><th scope="row" colspan="5">合计</th><td><span>Σ exp</span><b id="attention-exp-total"></b></td><td></td><td><span>权重之和</span>100%</td></tr></tfoot></table></div>
<div class="grid"><div><strong class="attn-label" id="part-14">读取比例</strong><div id="attention-bars" class="bars"></div></div><div><strong class="attn-label" id="part-15">汇总后的输出向量</strong><div id="attention-result" class="math" aria-live="polite"></div></div></div>
</div>

<h2 id="part-19">把一行扩成整张注意力图</h2>
<p>回到最初的 q₁ = [1, 0]。现在让“可爱”和“阅读”也各发起一次查询，分别取 q₂ = [0, 1]、q₃ = [2, 2]。三行共用同一张键表和同一张值表。每行重复刚才的计算，就得到<strong>注意力权重矩阵 A</strong>。</p>
<div class="table-wrap"><table class="attn-data attn-map"><caption>每行代表一次查询，每列代表一个被读取的位置。绿色越醒目，权重越高。</caption>
<thead><tr><th scope="col">查询 ↓</th><th scope="col">泰迪熊</th><th scope="col">可爱</th><th scope="col">阅读</th></tr></thead>
<tbody>
<tr><th scope="row">泰迪熊</th><td class="attn-mid">40.11%</td><td>19.78%</td><td class="attn-mid">40.11%</td></tr>
<tr><th scope="row">可爱</th><td>19.78%</td><td class="attn-mid">40.11%</td><td class="attn-mid">40.11%</td></tr>
<tr><th scope="row">阅读</th><td>16.36%</td><td>16.36%</td><td class="attn-high">67.28%</td></tr>
</tbody></table></div>
<p>第 1 行第 3 列的 40.11% 表示“泰迪熊”给“阅读”的权重。反过来看，第 3 行第 1 列只有 16.36%。<strong>方向很重要。</strong>每行单独做 softmax，行和为 1，列和没有这个要求。</p>
<div class="math">三行分别乘同一个 V，得到三个输出向量<br>泰迪熊　z₁ ≈ [0.802, 0.797]<br>可爱　　z₂ ≈ [0.599, 1.203]<br>阅读　　z₃ ≈ [0.836, 1.000]</div>
<p>这里仍然有 3 个位置，每个位置都得到一份新的上下文信息。注意力权重在输入位置之间分配，预测下一个词的概率要等输出层对词表打分后才能得到。</p>

<h2 id="part-16">读懂课件里的矩阵公式</h2>
<p>把刚才的查询逐行排成 Q，键和值分别排成 K 和 V。每张表都是 3 行 2 列。符号 ᵀ 表示转置，把 K 原来的一行竖起来变成一列，就可以一次算出所有查询与所有键的点积。</p>
<div class="math">QKᵀ　(3, 2) × (2, 3) → (3, 3)　每对位置一个分数<br>A = softmax(QKᵀ / √2)　(3, 3)　逐行得到权重<br>Z = AV　(3, 3) × (3, 2) → (3, 2)　每个位置一个输出</div>
<p>课件第 62 页把这几步写在一起。读公式时从括号里开始，先算分数，除以键维度的平方根，再按行分配权重，最后乘 V。</p>
<div class="def"><strong>Attention(Q, K, V) = softmax(QKᵀ / √dₖ) V</strong></div>
<details><summary>选读 · 从同一份输入 X 怎样得到这三张表？</summary>
<p>下面是一组能复现上图的教学矩阵。每对内层方括号表示一行。X 有 3 行，每个位置有 3 个输入特征。每张投影矩阵的形状都是 (3, 2)，把 3 个特征变成 2 个数。</p>
<div class="math">X = [[1,0,0], [0,1,0], [1,1,1]]<br>W_Q = [[1,0], [0,1], [1,1]]<br>W_K = [[1,0], [0,1], [0,0]]<br>W_V = [[1,0], [0,2], [0,−1]]</div>
<p>以“阅读”的输入 [1, 1, 1] 为例。左边三个数都是 1，所以每次乘法都等于把右边矩阵的三行相加。</p>
<div class="math">q₃ = [1, 0] + [0, 1] + [1, 1] = [2, 2]<br>k₃ = [1, 0] + [0, 1] + [0, 0] = [1, 1]<br>v₃ = [1, 0] + [0, 2] + [0, −1] = [1, 1]</div>
<p>对全部位置一起算，就是 Q = XW_Q、K = XW_K、V = XW_V。这里的 W 是训练保存的参数，A 是根据当前输入临时算出的读取比例。手动调 q 只是为了单独观察它的作用。</p>
</details>
<details><summary>选读 · 任意长度的矩阵形状与多头拼接</summary>
<p>n 是位置数，d_model 是每个位置的输入宽度，d_k 是查询和键的宽度，d_v 是值的宽度。q 和 k 要能逐项配对，v 的宽度可以不同。下表前 5 步计算一个头，第 6 步合并多个头。</p>
<div class="table-wrap"><table><thead><tr><th>步骤</th><th>做什么</th><th>形状</th></tr></thead><tbody>
<tr><td>①</td><td>输入 X 分别乘三个可学习矩阵，得到 Q、K、V</td><td>X: n×d_model → Q,K: n×d_k；V: n×d_v</td></tr>
<tr><td>②</td><td>Q 与 K 转置相乘，得到每个查询对每个键的分数</td><td>QKᵀ: n×n</td></tr>
<tr><td>③</td><td>除以 √d_k 控制数值尺度（维度过大时点积会很大，softmax 会过尖）</td><td>n×n</td></tr>
<tr><td>④</td><td>按行做 softmax，每行和为 1</td><td>n×n 权重矩阵 A</td></tr>
<tr><td>⑤</td><td>A 乘 V，按权重汇总信息</td><td>n×d_v</td></tr>
<tr><td>⑥</td><td>多头时把各头结果拼接，再乘 W_O 回到 d_model</td><td>n×d_model</td></tr>
</tbody></table></div>
<p>一共有 n 个查询，每个与 n 个键比较，所以完整注意力要算 n × n 对分数。若不允许读未来，在 softmax 之前先应用掩码。多个头各有自己的投影和权重，最后把同一位置的多份输出并排拼接，再用 W_O 混合。详见<a href="components.html#part-3">多头注意力</a>。</p>
</details>
<details><summary>进阶手算 · 5 个位置，键维度为 3</summary>
<p>换一组教学数据。按“可爱 / 的 / 泰迪熊 / 在 / 阅读”排列，取第 5 个位置“阅读”的 q = [1, 0, 1]。为便于复算，直接给定 K 和 V。算完点积除以 √3，再把每项都减去最大值后取指数。平移会让每个指数乘上相同的系数，归一化时正好约掉。</p>
<div class="table-wrap"><table><caption>点积 → 缩放 → 减最大值 → exp → 归一化</caption><thead><tr><th>位置</th><th>K</th><th>V</th><th>q · k</th><th>÷√3</th><th>− 最大值</th><th>exp</th><th>权重</th></tr></thead><tbody><tr><th scope="row">可爱</th><td>[1, 1, 0]</td><td>[0.6, 0.2, 0.1]</td><td>1.000</td><td>0.577</td><td>-0.577</td><td>0.561</td><td>0.152</td></tr><tr><th scope="row">的</th><td>[1, 0, 1]</td><td>[0.5, 0.1, 0.3]</td><td>2.000</td><td>1.155</td><td>0.000</td><td>1.000</td><td>0.271</td></tr><tr><th scope="row">泰迪熊</th><td>[0, 1, 1]</td><td>[0.1, 0.7, 0.4]</td><td>1.000</td><td>0.577</td><td>-0.577</td><td>0.561</td><td>0.152</td></tr><tr><th scope="row">在</th><td>[1, 1, 1]</td><td>[0.2, 0.2, 0.2]</td><td>2.000</td><td>1.155</td><td>0.000</td><td>1.000</td><td>0.271</td></tr><tr><th scope="row">阅读</th><td>[0, 0, 1]</td><td>[0.1, 0.3, 0.8]</td><td>1.000</td><td>0.577</td><td>-0.577</td><td>0.561</td><td>0.152</td></tr></tbody></table></div>
<div class="grid"><div><strong class="attn-label" id="part-17">读取比例</strong><div class="bars"><div class="barrow"><span>可爱</span><div class="track"><div class="fill" style="width:15.2%"></div></div><span>15.2%</span></div><div class="barrow"><span>的</span><div class="track"><div class="fill" style="width:27.1%"></div></div><span>27.1%</span></div><div class="barrow"><span>泰迪熊</span><div class="track"><div class="fill" style="width:15.2%"></div></div><span>15.2%</span></div><div class="barrow"><span>在</span><div class="track"><div class="fill" style="width:27.1%"></div></div><span>27.1%</span></div><div class="barrow"><span>阅读</span><div class="track"><div class="fill" style="width:15.2%"></div></div><span>15.2%</span></div></div></div><div><strong class="attn-label" id="part-18">加权求和</strong><div class="math">0.152 × [0.6, 0.2, 0.1] + 0.271 × [0.5, 0.1, 0.3] + 0.152 × [0.1, 0.7, 0.4] + 0.271 × [0.2, 0.2, 0.2] + 0.152 × [0.1, 0.3, 0.8]<br>≈ [0.312, 0.264, 0.334]</div></div></div>
<p>第 5 个位置自己的值是 [0.1, 0.3, 0.8]，汇总结果约为 [0.312, 0.264, 0.334]。权重在舍入前总和为 1，表中只显示三位小数。</p>
</details>
<details><summary>读图练习 · 哪个位置最关注 “cat”？</summary><p>下面是另一张人为构造的双向注意力表。先找 “cat” 所在的列，再沿列往下看。表中 0.00 表示舍入后接近零。</p>
<div class="table-wrap"><table><thead><tr><th>查询 ↓ / 被看 →</th><th>The</th><th>cat</th><th>sat</th><th>on</th><th>the</th><th>mat</th><th>行和</th></tr></thead><tbody>
<tr><th>The</th><td>0.85</td><td>0.10</td><td>0.00</td><td>0.00</td><td>0.05</td><td>0.00</td><td>1.00</td></tr>
<tr><th>cat</th><td>0.15</td><td>0.45</td><td>0.25</td><td>0.05</td><td>0.05</td><td>0.05</td><td>1.00</td></tr>
<tr><th>sat</th><td>0.05</td><td>0.50</td><td>0.20</td><td>0.15</td><td>0.05</td><td>0.05</td><td>1.00</td></tr>
<tr><th>on</th><td>0.00</td><td>0.05</td><td>0.55</td><td>0.15</td><td>0.05</td><td>0.20</td><td>1.00</td></tr>
<tr><th>the</th><td>0.05</td><td>0.00</td><td>0.00</td><td>0.15</td><td>0.70</td><td>0.10</td><td>1.00</td></tr>
<tr><th>mat</th><td>0.00</td><td>0.05</td><td>0.05</td><td>0.30</td><td>0.45</td><td>0.15</td><td>1.00</td></tr>
</tbody></table></div>
<p>“sat” 给 “cat” 的权重是 0.50，反过来 “cat” 给 “sat” 的权重是 0.25。换了查询方向，读到的数字也换了。</p></details>

<h2 id="part-20">能从注意力看出代词指谁吗？</h2>
<p>读两句话。<br>The animal didn’t cross the street because <strong>it</strong> was too <strong>tired</strong>.<br>The animal didn’t cross the street because <strong>it</strong> was too <strong>wide</strong>.</p>
<p>第一句的 it 更像指动物，第二句更像指街道。在能读整句的双向自注意力里，it 位置可以利用后面的形容词。若是只能看过去和当前的解码器，读到 it 时两句前文完全相同，还无法利用这个差别。</p>
<p>即使某个头给 animal 很高的权重，也只说明这次汇总给它的值乘了较大的系数。值向量本身、其他头和后续层也会影响结果，单凭这个数字无法确定模型为什么作出某个判断。</p>

<h2 id="part-21">自注意力、因果掩码和交叉注意力</h2>
<p>先问查询和键值是否来自同一段输入，再问允许读哪些位置。</p>
<ul><li><strong>双向自注意力</strong>允许读取同一序列两侧的有效位置。上面的“泰迪熊”例子就使用这种方式。</li>
<li><strong>因果自注意力</strong>仍从同一序列取得 Q、K、V，但只允许读当前和过去的位置。看看<a href="mask.html">下三角掩码</a>怎样让未来位置的权重变为 0。</li>
<li><strong>交叉注意力</strong>让一段序列查询另一段。例如翻译时，解码器提供 Q，编码器的原文表示提供 K 和 V。</li></ul>
<details><summary>自测 · 3 个查询读 5 个键，每个值有 2 个分量，会得到几行几列？</summary><p>每个查询给 5 个位置分配权重，所以 A 是 (3, 5)。每次汇总得到 2 个分量，AV 的形状是 (3, 5) × (5, 2) → (3, 2)。查询数决定输出行数，值的宽度决定输出列数。</p></details>
<p class="source">第一讲 PDF（封面计为第 1 页）第 58–61 页演示单次查询，第 62 页给出缩放点积公式，第 93–101 页展开矩阵与多头计算。第 98 页用未缩放的乘积说明汇总结构，实际手算按第 99 页加上缩放和 softmax。数值、实验和自测为补充讲解。</p>
</section>
