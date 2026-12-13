---
slug: components
title: "Transformer 的核心组件"
collection: cme295
lecture: 1
description: "跟着“熊”走完一层编码器，手算多头拼接、残差、LayerNorm 和 FFN，再看 Dropout 与标签平滑分别改了什么。"
order: 80
kind: lesson
status: published
tags: ["FFN","LayerNorm","Dropout"]
---

<section id="components">
<div class="tag">第一讲 · Transformer architecture · PDF 第 68–78、100–104 页</div>

<p><strong>上一节已经算出注意力的输出，为什么还不能直接交给下一层？</strong>注意力让“熊”读到其他位置的信息。接下来，模型还要把读到的内容和“熊”原来的表示合起来，再加工这一行里的特征。</p>
<p>先看原始 Transformer 的一层<strong>编码器</strong>。层里的两块计算分别叫子层。每个子层都有一条绕过它的路径，负责把输入加回来。图中 Add 是逐项相加，Norm 是归一化。</p>
<div class="net-flow" aria-label="原始编码器层的两次残差相加与归一化">
<div><strong>进入第一层前</strong><span>词嵌入 ＋ 位置编码 → X</span></div>
<small>↓　多头自注意力让不同位置交换信息</small>
<div><strong>第一次 Add &amp; Norm</strong><span>Y = LayerNorm(X + Attention(X))</span></div>
<small>↓　前馈网络 FFN 分别加工每一行</small>
<div><strong>第二次 Add &amp; Norm</strong><span>输出 = LayerNorm(Y + FFN(Y))</span></div>
</div>
<p>下面把“熊 / 读”当作两个词元，跟踪“熊”这一行。序列长度 n = 2，每行有 d = 2 个数，d 也写作 d_model。整层的输入和输出都是 <strong>2 × 2</strong>。数值为方便手算而构造，主例关闭 Dropout，暂不考虑舍入误差。各组按钮只切换本处的对照，后文沿用主例。</p>

<h2 id="part-2">1. 位置编码：同一个“熊”放在哪里？</h2>
<p>“孩子抱着熊”和“熊抱着孩子”的意思不同。如果不告诉模型位置，所有位置又能互相读取，那么交换“孩子”和“熊”只会让对应输出跟着换行。“抱着”仍看到同一组键和值，无法靠这次计算判断谁在左边。这种输入怎样换行、输出就怎样换行的性质叫<strong>置换等变性</strong>。</p>
<p>第 68 页的办法是给每个位置也准备一个向量。先固定“熊”的词向量 [1, −1]，再换它所在的位置。编号从 0 开始，两行向量按对应分量相加。</p>
<div class="switch net-demo">
<input type="radio" name="position" id="pos-first" checked>
<input type="radio" name="position" id="pos-next">
<div class="controls" role="group" aria-label="改变熊的位置"><label for="pos-first">位置 0 · 主例</label><label for="pos-next">位置 1 · 对照</label></div>
<div class="panel"><div class="math">位置向量 [sin(0), cos(0)] = [0, 1]<br>[1, −1] + [0, 1] = <strong>[1, 0]</strong></div></div>
<div class="panel"><div class="math">位置向量 [sin(1), cos(1)] ≈ [0.841, 0.540]<br>[1, −1] + [0.841, 0.540] ≈ <strong>[1.841, −0.460]</strong></div></div>
</div>
<p>数字变了，向量宽度仍是 2。回到主例，设“读”加上位置后是 [0, 1]。于是 X 的两行依次是 <strong>[1, 0]、[0, 1]</strong>。后面每层接收上一层的输出，不需要在每一层重新加这份位置编码。</p>
<details><summary>选读 · sin 和 cos 是怎样给位置编号的？</summary>
<p>想象钟面上转动的指针，cos 和 sin 分别给出指针尖端的横、纵坐标。原始方案把它们按 sin、cos 的顺序放入相邻两维，角度用弧度。把位置编号写作 pos，从 0 开始给每一对分量编号 i。</p>
<div class="math">角度 = pos ÷ 10000^(2i/d)<br>PE(pos, 2i) = sin(角度)<br>PE(pos, 2i+1) = cos(角度)</div>
<p>d = 2 时只有 i = 0 这一对。若 d = 4，第二对 i = 1 的角度是 pos ÷ 100，转得更慢。多种速度组合起来可以区分不同位置。这里把原始模型加位置前对嵌入的 √d 缩放算进了给定的词向量。</p>
<p>固定公式可以算出新位置，不能保证模型读得懂任意长的文本。可学习的位置表则要为每个位置训练一行。现代模型也可能用 RoPE 旋转查询和键，或用 ALiBi 按距离调整注意力分数。</p>
</details>

<h2 id="part-3">2. 多头注意力：同一句话为什么要读几遍？</h2>
<p>一个<strong>头</strong>就是一套独立的<a href="attention.html#roles">查询 Q、键 K、值 V</a>投影和加权汇总。多个头同时读 X，各自算权重。它们可以学到不同的读取方式，训练前没有指定哪个头管语法、哪个头管指代。</p>
<p>先给出“熊”查询两个位置时的权重。为单独观察权重的作用，两个头都让“熊”提供值 1、“读”提供值 0，每个值只有一个分量。换一个头，看看它更关注哪一行。</p>
<div class="switch net-demo">
<input type="radio" name="heads" id="head-first" checked>
<input type="radio" name="heads" id="head-next">
<div class="controls" role="group" aria-label="分别查看两个头"><label for="head-first">头 1</label><label for="head-next">头 2</label></div>
<div class="panel">
<div class="barrow"><span>熊</span><div class="track"><div class="fill" style="width:75%"></div></div><span>75%</span></div>
<div class="barrow"><span>读</span><div class="track"><div class="fill" style="width:25%"></div></div><span>25%</span></div>
<div class="math">头 1 输出　0.75 × 1 + 0.25 × 0 = <strong>0.75</strong></div>
</div>
<div class="panel">
<div class="barrow"><span>熊</span><div class="track"><div class="fill" style="width:25%"></div></div><span>25%</span></div>
<div class="barrow"><span>读</span><div class="track"><div class="fill" style="width:75%"></div></div><span>75%</span></div>
<div class="math">头 2 输出　0.25 × 1 + 0.75 × 0 = <strong>0.25</strong></div>
</div>
</div>
<p>头 2 更关注“读”，但“读”提供的值为 0，所以输出反而小。<strong>权重决定读多少，值决定读到什么。</strong>模型会同时使用两个头：把同一位置的输出并排拼成 [0.75, 0.25]，再乘输出矩阵 Wₒ，混合两份结果。</p>
<div class="math">Wₒ = [[1, 1], [1, −3]]<br>分量 1　0.75 × 1 + 0.25 × 1 = 1<br>分量 2　0.75 × 1 + 0.25 × (−3) = 0<br>“熊”的注意力输出 = <strong>[1, 0]</strong></div>
<details><summary>手算来源 · 怎样得到 75% 和 25%？</summary>
<p>本例每头的键宽度为 1，缩放因子 √1 = 1。令“熊”的查询为 1。头 1 的两个键分别取 ln(3) 和 0，点积就是 [ln(3), 0]。取指数后是 [3, 1]，除以总和 4 就是 [0.75, 0.25]。头 2 把两个键交换即可。</p>
<p>第 100–101 页展示多头拼接。一般有 h 个头，每头输出 n × dᵥ，沿列拼成 n × (h × dᵥ)，再乘形状为 (h × dᵥ) × d 的 Wₒ。原始 base 配置中 8 × 64 = 512。拼接增加列数，句子没有变长。</p>
</details>

<h2 id="part-4">3. FFN：每个位置怎样处理读到的信息？</h2>
<p>先按开头的图做第一次 Add &amp; Norm。“熊”的输入 [1, 0] 加上注意力输出 [1, 0] 得到 [2, 0]。这行的平均数是 1，两项分别比平均数多 1、少 1。按第 5 节的归一化规则，得到 <strong>Y 中的 [1, −1]</strong>。</p>
<p><strong>前馈网络（Feed-Forward Network，FFN）</strong>接手这一行。注意力已经把其他位置的信息带进来了，FFN 只组合这一行的分量。同一层的所有位置共用相同的两张权重表，可以并行处理。</p>
<div class="net-flow">
<div><strong>输入 · 1 × 2</strong><span>[1, −1]</span></div>
<small>↓　乘 W₁，把每行临时扩到 4 维</small>
<div><strong>中间结果 · 1 × 4</strong><span>[1, −1, 0, −2]</span></div>
<small>↓　ReLU 把负数置 0，得到 [1, 0, 0, 0]</small>
<div><strong>乘 W₂ 回到 1 × 2</strong><span>FFN 输出 [1, 2]</span></div>
</div>
<details><summary>展开矩阵 · 这 4 个数从哪里来？</summary>
<p>令偏置 b₁、b₂ 都为 0。d_ff 表示中间层宽度，本例取 4。每个输出分量都由输入与权重表的一列做点积得到。</p>
<div class="math">FFN(y) = ReLU(yW₁ + b₁)W₂ + b₂<br>W₁（2 × 4）<br>[ 1, 0, 1, −1 ]<br>[ 0, 1, 1,　1 ]<br>W₂（4 × 2）<br>[ 1, 2 ]<br>[ 0, 1 ]<br>[ 1, 0 ]<br>[−1, 1 ]</div>
<p>例如第 4 列给出 1 × (−1) + (−1) × 1 = −2。经过 <a href="basics.html#part-6">ReLU</a> 后只有第 1 项是 1，所以乘 W₂ 就选出它的第一行 [1, 2]。去掉非线性，两次线性变换就可以合并成一次。</p>
</details>

<h2 id="part-5">4. 残差连接：为什么还要加回输入？</h2>
<p>子层可以只学习要补充或修正的部分。原输入另走一条路，绕过子层再和它的输出逐项相加。这条路叫<strong>残差连接</strong>。看看第二次 Add，直接送来的应该是 FFN 的输入 Y。</p>
<div class="switch net-demo">
<input type="radio" name="residual" id="res-on" checked>
<input type="radio" name="residual" id="res-off">
<div class="controls" role="group" aria-label="比较是否有残差"><label for="res-on">加回输入</label><label for="res-off">去掉旁路</label></div>
<div class="panel">
<svg viewBox="0 0 320 126" role="img" aria-label="输入沿上路直达加号，沿下路经过 FFN，两路相加得到 [2, 1]" style="display:block;width:100%;max-width:480px;margin:auto">
<g fill="none" stroke="var(--accent)" stroke-width="2"><path d="M36 64 H66 V25 H244 V49 M66 64 V99 H105 M203 99 H244 V79 M259 64 H276"/><path d="M239 43 L244 49 L249 43 M99 94 L105 99 L99 104 M239 85 L244 79 L249 85 M270 59 L276 64 L270 69"/></g>
<rect x="105" y="82" width="98" height="34" rx="6" fill="var(--selected)"/><circle cx="244" cy="64" r="15" fill="var(--soft)" stroke="var(--accent)"/>
<g fill="var(--ink)" text-anchor="middle" font-size="14"><text x="25" y="54">[1, −1]</text><text x="154" y="17">[1, −1]</text><text x="154" y="104">FFN → [1, 2]</text><text x="244" y="69">+</text><text x="297" y="69">[2, 1]</text></g>
</svg>
<div class="math">[1, −1] + [1, 2] = <strong>[2, 1]</strong><br>归一化后约为 [1, −1]</div></div>
<div class="panel">
<svg viewBox="0 0 320 126" role="img" aria-label="没有旁路，输入只经过 FFN，输出为 [1, 2]" style="display:block;width:100%;max-width:480px;margin:auto">
<path d="M49 64 H105 M99 58 L105 64 L99 70 M203 64 H271 M265 58 L271 64 L265 70" fill="none" stroke="var(--accent)" stroke-width="2"/>
<rect x="105" y="47" width="98" height="34" rx="6" fill="var(--selected)"/>
<g fill="var(--ink)" text-anchor="middle" font-size="14"><text x="25" y="69">[1, −1]</text><text x="154" y="69">FFN</text><text x="297" y="69">[1, 2]</text></g>
</svg>
<div class="math">只留下 FFN 的 <strong>[1, 2]</strong><br>归一化后约为 [−1, 1]</div></div>
</div>
<p>如果 FFN 输出全是 0，有旁路时，加法结果仍是原来的 Y。这条路径也让梯度可以绕过子层。它不能保证后面的归一化或下一层完全不改变输入。</p>
<details><summary>自测 · 为什么不能在 FFN 中间直接加回输入？</summary><p>中间结果有 4 列，旁路只有 2 列，无法一一相加。第二张矩阵把宽度变回 2，正好对齐。</p></details>

<h2 id="part-6">5. LayerNorm：到底在哪些数之间求平均？</h2>
<p><strong>只看同一行。</strong>层归一化（LayerNorm）让各位置的数值尺度更稳定。以刚才的 [2, 1] 为例，“读”那一行不参与这次统计。</p>
<ol>
<li>求均值 μ，即 (2 + 1) ÷ 2 = 1.5。逐项减去均值，得到 [0.5, −0.5]。</li>
<li>求方差，把偏差平方后取平均，(0.5² + (−0.5)²) ÷ 2 = 0.25。开平方得到标准差 0.5。</li>
<li>把偏差除以标准差，得到 [1, −1]。实际计算会在方差上加一个很小的 ε，避免整行相同时除以 0。</li>
</ol>
<div class="math">LayerNorm(x) = γ × (x − μ) ÷ √(方差 + ε) + β</div>
<p>γ 和 β 是每个分量可学习的缩放与偏移。主例两次都用 γ = [1, 1]、β = [0, 0]，手算忽略极小的 ε。实际输出不一定均值为 0、方差为 1。LayerNorm 允许负数，和把一行变成概率的 softmax 用途不同。</p>
<details><summary>为什么两次归一化都得到 [1, −1]？</summary>
<p>只有两个分量时，减去均值后两项大小相等、符号相反。忽略 ε，只要第一项较大、缩放和偏移保持默认，就会得到 [1, −1]。这是二维例子的局限，不能推断 FFN 没用。</p>
<p>第一讲采用原始 <strong>Post-Norm</strong>，即 LayerNorm(x + f(x))。现代常见的 <strong>Pre-Norm</strong> 则计算 x + f(LayerNorm(x))。这里 f 表示注意力或 FFN，省略 Dropout。后一种写法把归一化放在子层入口，旁路仍传原始 x。</p>
</details>

<h2 id="part-7">6. 参数量：句子变长，权重也要变多吗？</h2>
<p>同一层在每个位置重复使用相同的矩阵。多读一个词会增加计算和中间结果的大小，但不用为它新建一套注意力和 FFN 权重。先只数这两部分的矩阵元素，忽略偏置和归一化。</p>
<div class="table-wrap"><table class="component-table"><caption>每个 Q、K、V 投影合并所有头后各宽 d</caption><thead><tr><th scope="col">矩阵</th><th scope="col">本例 d = 2，d_ff = 4</th><th scope="col">若 d_ff = 4d</th></tr></thead><tbody>
<tr><th scope="row">Q、K、V、输出</th><td>4 × 2 × 2 = 16</td><td>4d²</td></tr>
<tr><th scope="row">FFN 两张表</th><td>2 × 4 + 4 × 2 = 16</td><td>8d²</td></tr>
<tr><th scope="row">单层合计</th><td>32</td><td>12d²</td></tr>
</tbody></table></div>
<p>本例 FFN 只扩到 2d，所以两部分各占一半。扩到 4d 时，FFN 才占这两部分的 8/12 = 2/3。固定总宽度时，多分几个头不一定增加参数。</p>
<details><summary>选读 · 约 175B 是怎样估出来的？</summary>
<p>用 GPT-3 规模的配置做数量级估算，B 表示十亿。设 d = 12288、96 层、词表 50257 项，输入与输出共享词嵌入表。</p>
<div class="math">每层　12 × 12288² ≈ 1.81B<br>96 层　96 × 12 × 12288² ≈ 173.95B<br>词嵌入　50257 × 12288 ≈ 0.62B<br>先相加再舍入　约 174.56B</div>
<p>这里只估算主要矩阵，未计位置表等小项。加入交叉注意力、让多个头共享键和值，或改用带门的 FFN，都需要重新数。</p>
</details>

<h2 id="part-8">7. Dropout：训练时暂时关掉哪些数？</h2>
<p>到这里，一层编码器已经算完。最后两项是训练技巧。<strong>Dropout</strong> 随机把计算中的一些数（激活值）临时置 0，减少模型对某种固定组合的依赖。权重本身没有被删除。</p>
<p>以下用常见的 inverted dropout。设每个分量丢弃概率 p = 0.5。训练时，保留的值乘 1 ÷ (1 − p) = 2。切换两次抽样，再看正常推理时的结果。</p>
<div class="switch net-demo">
<input type="radio" name="drop" id="drop-first" checked>
<input type="radio" name="drop" id="drop-next">
<input type="radio" name="drop" id="drop-eval">
<div class="controls" role="group" aria-label="选择训练抽样或推理"><label for="drop-first">训练 A</label><label for="drop-next">训练 B</label><label for="drop-eval">推理</label></div>
<div class="panel"><div class="math">输入 [1.2, −0.5, 0.8, 2.0]<br>保留标记 [1, 0, 1, 0]<br>输出 <strong>[2.4, 0, 1.6, 0]</strong></div></div>
<div class="panel"><div class="math">输入 [1.2, −0.5, 0.8, 2.0]<br>保留标记 [0, 1, 1, 1]<br>输出 <strong>[0, −1.0, 1.6, 4.0]</strong></div></div>
<div class="panel"><div class="math">输入 [1.2, −0.5, 0.8, 2.0]<br>不抽样，也不放大<br>输出 <strong>[1.2, −0.5, 0.8, 2.0]</strong></div></div>
</div>
<p>丢弃概率为一半，不要求每次恰好丢一半。看第 1 项，多次抽样的期望是 0.5 × 0 + 0.5 × 2.4 = 1.2。这解释了放大的用意。常规评估和推理应切到评估模式。第 75 页的<a href="mask.html">因果掩码</a>则按顺序遮住未来位置，两者目的不同。</p>

<h2 id="part-9">8. 标签平滑：预测不变，为什么损失会变？</h2>
<p>沿用<a href="basics.html#part-8">基础工具箱的四词例子</a>。模型对“可爱、柔软、阅读、是”的预测固定为 [0.3125, 0.3489, 0.1433, 0.1953]，原文答案是“可爱”。标签平滑改的是<strong>评分用的目标分布</strong>，让训练不再要求模型把全部概率都给一个词。</p>
<p>第 78 页把原目标与另一份分布 u 混合。这里取平滑量 ε = 0.1，保留原目标的 90%，把其余 10% 按 u 分配。试试把这部分分给全部 4 个词，或者只分给另外 3 个词。</p>
<div class="switch net-demo">
<input type="radio" name="smooth" id="smooth-off" checked>
<input type="radio" name="smooth" id="smooth-all">
<input type="radio" name="smooth" id="smooth-other">
<div class="controls" role="group" aria-label="选择目标分布"><label for="smooth-off">硬目标</label><label for="smooth-all">分给全部</label><label for="smooth-other">只给其他</label></div>
<div class="panel"><p>正确词独占目标概率。</p><div class="math">目标 [1, 0, 0, 0]<br>交叉熵 ≈ <strong>1.163</strong><br>“可爱”的分数梯度 = 0.3125 − 1 = −0.6875</div></div>
<div class="panel"><p>每个词都分到 0.1 ÷ 4 = 0.025，正确词也分到一份。</p><div class="math">目标 [0.925, 0.025, 0.025, 0.025]<br>交叉熵 ≈ <strong>1.192</strong><br>“可爱”的分数梯度 = 0.3125 − 0.925 = −0.6125</div></div>
<div class="panel"><p>只有其他词平分 0.1，每项按 0.1 ÷ 3 精确计算。</p><div class="math">目标约 [0.9, 0.0333, 0.0333, 0.0333]<br>交叉熵 ≈ <strong>1.201</strong><br>“可爱”的分数梯度 = 0.3125 − 0.9 = −0.5875</div></div>
</div>
<details><summary>手算一次 · 软目标为什么要看所有词？</summary>
<p>交叉熵是各词负对数概率的加权和，权重来自目标。以均分给全部词为例，ln 表示自然对数。</p>
<div class="math">−0.925 × ln(0.3125)<br>−0.025 × ln(0.3489)<br>−0.025 × ln(0.1433)<br>−0.025 × ln(0.1953) ≈ 1.192</div>
<p>softmax 配交叉熵时，每个分数的梯度等于预测概率减目标。这里正确词的梯度仍为负，说明希望提高它的分数，但力度变小了。不同目标的损失数值不能直接用来判断哪个模型更好。</p>
</details>
<p>均匀平滑不知道哪个备选词更合理。蒸馏则可以让教师模型给出不均匀的目标。记住它们作用的位置：Dropout 改中间激活，标签平滑改训练目标，权重衰减改参数更新。</p>
<p><strong>回到开头。</strong>注意力跨位置读取，FFN 逐行加工，两次 Add &amp; Norm 都保持输入的行数和宽度。下一节看<a href="architecture.html#part-2">编码器和解码器怎样把这些子层组合起来</a>。</p>
<p class="source">第一讲 PDF 第 68–72 页介绍位置和架构，第 73–78 页讲残差、归一化、掩码及训练技巧，第 100–104 页展示多头与编码器，封面计为第 1 页。手算数值、参数估算、现代变体及平滑分配对照为教学补充，不是真实模型输出。</p>
</section>
