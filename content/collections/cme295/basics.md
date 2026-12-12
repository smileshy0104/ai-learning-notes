---
slug: basics
title: "基础工具箱：模型怎样学习"
collection: cme295
lecture: 1
description: "跟着“泰迪熊”做一次填空，看看模型怎样给候选词打分、计算损失、找到调整方向，再用新权重预测一次。"
order: 20
kind: lesson
status: published
tags: ["前向传播","梯度","损失"]
---

<section id="basics" class="switch">
<div class="tag">第一讲补充 · 机器学习入门</div>
<p><strong>“泰迪熊很 ___ ”，你会填什么？</strong>“柔软”和“可爱”都说得通。假设训练文本写的是“泰迪熊很可爱”。我们把“泰迪熊很”给模型看，把紧跟着的“可爱”留作核对用的<strong>目标</strong>。这一对输入和目标就构成了一条训练样本。</p>
<p>模型起初给“柔软”的概率最高。我们希望它下次见到同样的前文时，能给“可爱”更高的概率。<strong>模型究竟改了什么，才能做到这一点？</strong></p>
<div class="learning-steps">
<a href="#part-4"><strong>① 前向预测</strong>现在怎么猜？<span>可爱 31.3%</span></a>
<a href="#part-8"><strong>② 计算损失</strong>与原文差多远？<span>损失 1.163</span></a>
<a href="#part-10"><strong>③ 反向传播</strong>一个权重该往哪调？<span>梯度为负，可调大</span></a>
<a href="#part-11"><strong>④ 更新参数</strong>把新权重存下来<span>1.0000 → 1.6875</span></a>
</div>
<p>再预测一次，看看有没有改善。第一次读可以先<a href="#part-16">切换更新前后的结果</a>，再回来顺着上图读。遇到“选读”可以先跳过。概念 11～14 解释反复训练时会遇到的问题。</p>
<p class="def"><strong>这是一组手算用的教学数据。</strong>模型每次预测的文本单位叫 token。这里假设“可爱、柔软、阅读、是”各是一个 token，按此顺序排成候选词表。分词、权重、向量和预测都是人为构造的。计算保留完整精度，展示时才四舍五入，≈ 表示约等于。</p>

<h2 id="part-2">概念 1：张量、向量、矩阵与形状</h2>
<p id="vector-components"><strong>向量里的每个数有什么用？</strong>假设给两种水果打分，苹果和香蕉的甜度都是 0.8。只记甜度，就看不出它们在口感上的区别。再记一项硬度，情况就不同了。</p>
<div class="math">约定按 [甜度, 硬度] 排列，以下是示意评分<br>苹果　[0.8, 0.9]　　香蕉　[0.8, 0.2]<br>第 1 个数相同，第 2 个数告诉我们苹果更硬。</div>
<p>把一组数按固定顺序排起来，就得到一个<strong>向量（vector）</strong>。其中每个数叫一个<strong>分量（component）</strong>。上面每个水果用 2 个分量表示，所以是 2 维向量。分量让我们能把不同的信息分别保留下来，后面再按需要组合。</p>
<p><strong>回到“泰迪熊很”。</strong>前面的网络把这段前文概括成一个向量，叫<strong>隐藏状态</strong>（hidden state），记作 h。本例直接给定下面这组数。</p>
<div class="math">h = [0.5, −0.3]<br>h₁ = 0.5　取第 1 个分量<br>h₂ = −0.3　取第 2 个分量</div>
<p>下标表示向量里第几个数。水果例子中，“甜度”和“硬度”是我们事先定好的含义。模型训练时可以把一个特征分散在多个分量里，同一分量也可能参与表示多个特征，这叫<strong>分布式表示</strong>。单看 −0.3，无法断定它表示“柔软”或“不够可爱”。</p>
<p><strong>下一层怎样用这些分量？</strong>最后一层有一张打分表 W。每一列对应一个候选词，每一行对应 h 的一个分量。表里每个数叫一个<strong>权重</strong>，决定这个分量对该词分数的影响。先只看“可爱”这一列。</p>
<div class="table-wrap"><table><thead><tr><th>W</th><th>可爱（第 1 列）</th><th>柔软（第 2 列）</th><th>阅读（第 3 列）</th><th>是（第 4 列）</th></tr></thead><tbody><tr><th scope="row">第 1 行（与 h 的 0.5 相乘）</th><td>1.0</td><td>0.5</td><td>−0.5</td><td>0.0</td></tr><tr><th scope="row">第 2 行（与 h 的 −0.3 相乘）</th><td>0.2</td><td>−1.0</td><td>0.3</td><td>0.1</td></tr></tbody></table></div>
<div class="math">第 1 个分量 × 上格　0.5 × 1.0 = 0.500<br>第 2 个分量 × 下格　(−0.3) × 0.2 = −0.060<br>两份贡献相加　0.500 − 0.060 = 0.440</div>
<p>这样把对应的数两两相乘再相加，叫<strong>点积</strong>。0.440 是“可爱”的分数。换到下一列，仍然用同一个 h。把 4 列的结果依次排好，就是分数向量 z。</p>
<details><summary>试一试 · 只把 h₂ 从 −0.3 改成 0，“可爱”和“柔软”谁会排在前面？</summary>
<p>保持 h₁ = 0.5 和整张 W 不变。先看第 2 行，“可爱”用 0.2 乘 h₂，“柔软”用 −1.0 乘 h₂。一个系数为正，另一个为负。</p>
<div class="math">原来 h₂ = −0.3<br>可爱　0.5 × 1.0 − 0.3 × 0.2 = 0.440<br>柔软　0.5 × 0.5 + (−0.3) × (−1.0) = 0.550<br><br>改成 h₂ = 0，两项都只剩第 1 个分量的贡献<br>可爱　0.5 × 1.0 + 0 × 0.2 = 0.500<br>柔软　0.5 × 0.5 + 0 × (−1.0) = 0.250</div>
<p>“可爱”反超了。同一个分量增大，两个词的分数却朝相反方向变。<strong>分量提供数值，下一层的权重决定怎样使用这个数值。</strong>这里临时改输入做对照，后文继续用原来的 h。</p>
</details>
<details id="component-mix"><summary>联系自注意力 · 3 个位置各有 2 个分量，汇总后为什么只剩 2 个数？</summary>
<p>看<a href="attention.html#one-query">自注意力的手算例子</a>。把每个位置提供的向量（Value）写成一行，每行旁边标上它分到的注意力权重。<strong>横着看一行</strong>，同一个权重乘这一行的全部分量。<strong>竖着看一列</strong>，把同一列的贡献加起来，得到一个输出分量。</p>
<div class="table-wrap"><table class="component-table"><thead><tr><th scope="col">位置</th><th scope="col">权重</th><th scope="col">第 1 分量</th><th scope="col">第 2 分量</th></tr></thead><tbody>
<tr><th scope="row">泰迪熊</th><td>0.4011</td><td>1</td><td>0</td></tr>
<tr><th scope="row">可爱</th><td>0.1978</td><td>0</td><td>2</td></tr>
<tr><th scope="row">阅读</th><td>0.4011</td><td>1</td><td>1</td></tr>
<tr class="selected"><th scope="row" colspan="2">逐列加权求和</th><td>≈ 0.802</td><td>≈ 0.797</td></tr>
</tbody></table></div>
<div class="math">第 1 分量　0.4011 × 1 + 0.1978 × 0 + 0.4011 × 1 ≈ 0.802<br>第 2 分量　0.4011 × 0 + 0.1978 × 2 + 0.4011 × 1 ≈ 0.797</div>
<p>一次查询用 3 个权重合并 3 行，保留值向量的 2 列，形状为 (1, 3) × (3, 2) → (1, 2)。如果再加一个位置，就多一个权重。只要每个位置仍提供 2 个分量，这次汇总就仍然得到 2 个数。</p>
</details>
<p class="def"><strong>怎样读形状（shape）？</strong>单个数如 0.440 叫标量，一串数如 h 叫向量，二维表如 W 叫矩阵。它们统称张量（tensor）。形状记录每个方向有多长。这里把 h 横着写成 1 行 2 列，记作 (1, 2)。方括号里写实际数值，圆括号里写形状。</p>
<div class="math">h (1, 2) × W (2, 4) → z (1, 4)<br>中间两个 2 要相等，才能一一配对。外面的 1 和 4 表示 1 条输入得到 4 个分数。</div>
<details><summary>试一试 · “柔软”的分数为什么更高？展开核对全部 4 列</summary>
<p>第二列下格是 −1.0，乘上 −0.3 得到正的 0.300，足以让“柔软”反超。</p>
<div class="math">z(可爱) = 0.5 × 1.0 + (−0.3) × 0.2 = 0.500 − 0.060 = 0.440　← 第 1 列：上行 1.0、下行 0.2<br>z(柔软) = 0.5 × 0.5 + (−0.3) × (−1.0) = 0.250 + 0.300 = 0.550　← 第 2 列：上行 0.5、下行 −1.0<br>z(阅读) = 0.5 × (−0.5) + (−0.3) × 0.3 = −0.250 − 0.090 = −0.340　← 第 3 列：上行 −0.5、下行 0.3<br>z(是) = 0.5 × 0.0 + (−0.3) × 0.1 = 0.000 − 0.030 = −0.030　← 第 4 列：上行 0.0、下行 0.1<br>形状校验：左边 1 行 → 结果 1 行；右边 4 列 → 结果 4 列，所以 z 是 (1, 4)</div>
</details>
<details><summary>选读 · 多条输入排成一批（batch），参数会变多吗？</summary>
<div class="table-wrap"><table><thead><tr><th>对象</th><th>形状</th><th>读法</th><th>元素个数</th></tr></thead><tbody><tr><th scope="row">学习率 η = 2</th><td>()</td><td>标量，没有维度</td><td>1</td></tr><tr><th scope="row">隐藏状态 h</th><td>(2)</td><td>长度 2 的向量；写成 (1, 2) 就是“1 行 2 列”</td><td>2</td></tr><tr><th scope="row">权重 W</th><td>(2, 4)</td><td>2 行 4 列，每列对应一个词</td><td>8</td></tr><tr><th scope="row">一批 32 条输入</th><td>(32, 2)</td><td>第 0 维是样本，第 1 维是特征</td><td>64</td></tr><tr><th scope="row">32 条输入各 4 个分数</th><td>(32, 4)</td><td>每个样本占一行</td><td>128</td></tr><tr><th scope="row">注意力分数</th><td>(32, 4, 4)</td><td>batch 32 × 4 个位置 × 4 个位置</td><td>512</td></tr></tbody></table></div>
<div class="math">元素个数 = 各维相乘：() → 1；(2) → 2；(2, 4) → 8；(32, 2) → 64；(32, 4) → 128；(32, 4, 4) → 512<br>每加一维，就多一层下标、多乘一个数：标量没有下标，向量一个，矩阵两个，三维张量三个</div>
<p class="small muted">这里先只算这一条样本；第 2 条样本 h⁽²⁾ = [1.0, 0.2] 在下面 batch=2 的例子中才出现。样本用上标括号编号，因为 h₁ / h₂ 在概念 9 里指的是 h 的第 1、2 个分量，两者不是一回事。</p>
<p>batch 只是把同一件事做 32 次，形状在最前面多一个 32：</p>
<div class="math">h_batch (32, 2) × W (2, 4) → z (32, 4)<br>乘法 32 × 4 × 2 = 256 次，加法 32 × 4 = 128 次<br>参数量仍是 2 × 4 = 8 个 —— 加 batch 只增加计算量，不增加参数</div>
<p>把 batch 缩到 2 条，整个矩阵就能完整写出来：H (2, 2) 的第 1 行是 h⁽¹⁾ = [0.5, −0.3]（就是上面那个 h），第 2 行是新加的 h⁽²⁾ = [1.0, 0.2]。</p>
<div class="table-wrap"><table><thead><tr><th>样本</th><th>h 这一行</th><th>z(可爱)</th><th>z(柔软)</th><th>z(阅读)</th><th>z(是)</th></tr></thead><tbody><tr><th scope="row">第 1 条</th><td>[0.5, −0.3]</td><td>0.440</td><td>0.550</td><td>−0.340</td><td>−0.030</td></tr><tr><th scope="row">第 2 条</th><td>[1.0, 0.2]</td><td>1.040</td><td>0.300</td><td>−0.440</td><td>0.020</td></tr></tbody></table></div>
<div class="math">第 2 条手算一遍：1.0 × 1.0 + 0.2 × 0.2 = 1.040　　1.0 × 0.5 + 0.2 × (−1.0) = 0.300<br>1.0 × (−0.5) + 0.2 × 0.3 = −0.440　　1.0 × 0.0 + 0.2 × 0.1 = 0.020<br>形状：H (2, 2) × W (2, 4) → Z (2, 4)；乘法 2 × 4 × 2 = 16 次，加法 2 × 4 = 8 次</div>
<p>每一行用自己的输入和同一份 W 算分。增加样本只会多算几行，W 仍然只有 8 个数。</p>
</details>
<details><summary>选读 · 形状不匹配、转置、内积和外积</summary>
<p><strong>形状错了会怎样：</strong>把 W 误写成 (3, 4)，第一列就有 3 个数，而 h 只有 2 个：</p>
<div class="math">0.5 × 1.0 + (−0.3) × 0.2 + <strong>?</strong>　← 本该有第三对乘数，但 h 没有第三个数，式子写不下去</div>
<p>反过来也别把 (1, 4) 写成 (4, 1)：数值一样、形状不同，和别的矩阵相乘时结果完全不一样。同一个 z = [0.440, 0.550, −0.340, −0.030]：</p>
<p>右上角的 ᵀ 表示转置，即把行和列互换。</p>
<div class="math">写成列向量 zᵀ (4, 1) = Wᵀ (4, 2) × hᵀ (2, 1)：0.5 × 1.0 + (−0.3) × 0.2 = 0.440<br>数值与 z(可爱) 相同，只是竖着排；Wᵀ 的第 1 行 [1.0, 0.2] 正是 W 的第 1 列</div>
<div class="math">行向量 × 列向量：(1, 4) × (4, 1) → (1, 1)，只有一个数<br>0.440² + 0.550² + (−0.340)² + (−0.030)² = 0.1936 + 0.3025 + 0.1156 + 0.0009 = 0.6126</div>
<div class="math">列向量 × 行向量：(4, 1) × (1, 4) → (4, 4)，有 16 个数（外积，每格是 z 的两个分量相乘）<br>第 1 行：0.1936　0.2420　−0.1496　−0.0132<br>第 2 行：0.2420　0.3025　−0.1870　−0.0165<br>第 3 行：−0.1496　−0.1870　0.1156　0.0102<br>第 4 行：−0.0132　−0.0165　0.0102　0.0009</div>
<p>同一组 4 个数，顺序一换就从 1 个结果变成 16 个结果。矩阵不是“数的袋子”，<strong>形状和排列顺序本身就是信息</strong>。顺带一个观察：外积对角线之和 0.1936 + 0.3025 + 0.1156 + 0.0009 = 0.6126，正好等于内积。</p>
</details>
<details><summary>选读 · 学到注意力后，回来检查三维张量的形状</summary>
<p>在单头注意力里，查询 Q (4, 8) 乘键的转置 Kᵀ (8, 4)，得到 (4, 4) 的位置分数。经过缩放、必要的遮挡和逐行 softmax 后，用得到的权重乘值 V (4, 8)，结果是 (4, 8)。</p>
<p>三维时先认清每个下标是什么，再套同一条规则：</p>
<div class="table-wrap"><table><thead><tr><th>形状</th><th>第 0 维</th><th>第 1 维</th><th>第 2 维</th><th>元素个数</th></tr></thead><tbody><tr><th scope="row">(32, 2)</th><td>32 条样本</td><td>2 维特征</td><td>—</td><td>64</td></tr><tr><th scope="row">(32, 4, 8)</th><td>32 条样本</td><td>4 个位置</td><td>8 维表示</td><td>1024</td></tr><tr><th scope="row">(32, 4, 4)</th><td>32 条样本</td><td>4 个查询位置</td><td>4 个被查看的位置</td><td>512</td></tr></tbody></table></div>
<div class="math">(32, 4, 8) × (32, 8, 4) → (32, 4, 4)：中间的 8 必须对上，两边的 32 必须相等<br>batch 维不参与相乘，只是把 (4, 8) × (8, 4) 在 32 个样本里各做一遍<br>乘法 32 × 4 × 4 × 8 = 4096 次 —— 元素个数 512 乘上“每个元素要配 8 对”</div>
</details>

<h2 id="part-3">概念 2：参数与超参数</h2>
<p><strong>换一句话，哪些数跟着换？</strong>把“泰迪熊很”换成“这本书很”，前面的网络会重新算 h。给各个候选词打分时，仍然查同一张 W。训练的效果就保存在这些可以反复使用的数字里。</p>
<ul><li><strong>参数（parameter）</strong>是模型保存的数。本例只训练 W，形状 (2, 4)，共 2 × 4 = 8 个权重。开始训练前先给它们初值，这里为了手算直接指定。</li>
<li><strong>中间结果</strong>是针对当前输入算出的数，例如 h、分数 z 和概率 p。换输入就要重新计算。</li>
<li><strong>超参数（hyperparameter）</strong>是控制模型结构或训练过程的设置。例如每次调整权重时用多大的步子，由学习率 η 控制。它可以按预设规则变化。</li></ul>
<details><summary>选读 · 加上偏置或多一层，要学多少个数？</summary>
<p>偏置 b 是每个输出额外加的常数。给 4 个词各加 1 个可学习的偏置，就有 8 + 4 = 12 个参数。下面 d_model 表示每个位置用多少个数来表示。</p>
<div class="math">换成一个稍大的网络：输入 2 维 → 隐藏 4 维 → 输出 4 维<br>(2→4)：2×4 + 4 = 12 个　(4→4)：4×4 + 4 = 20 个　合计 32 个<br>再把输出层换成 d_model = 512、词表 32000：512 × 32000 ≈ 1.64×10⁷，即 16.4 M</div>
</details>

<h2 id="part-4">概念 3：前向传播</h2>
<p>网络由一层层计算组成。每一层接收前面的结果，再把自己的结果传给下一层。用当前参数沿这个方向算出预测，就叫<strong>前向传播（forward pass）</strong>。</p>
<div class="math">输入 h = [0.5, −0.3]<br>↓ 用 W 逐列打分（线性层）<br>分数 z = [0.440, 0.550, −0.340, −0.030]<br>↓ 把分数换成总和为 1 的概率（softmax）<br>概率 p ≈ [0.3125, 0.3489, 0.1433, 0.1953]</div>
<p>第二项 0.3489 最大，对应“柔软”。到这里还没用到目标“可爱”，W 也原封不动。接下来拆开看这两步怎么算。</p>

<h2 id="part-5">概念 4：线性层（全连接层）</h2>
<p><strong>为什么是相乘？</strong>“可爱”和“柔软”读到的 h 完全相同。要让它们得分不同，可以给每个词一套权重。把各个特征乘上相应的权重再求和，就能让同一个特征为一个词加分、为另一个词减分。</p>
<div class="math">“可爱”从第 2 个特征得到 (−0.3) × 0.2 = −0.060<br>“柔软”从第 2 个特征得到 (−0.3) × (−1.0) = +0.300</div>
<p>这就是概念 1 做过的<strong>线性层</strong>（linear layer）计算。把所有列的点积合写成 z = hW。若每个词还有一项固定的起始分，叫<strong>偏置</strong> b，就写成 z = hW + b。主例始终取 b = 0。</p>
<details><summary>选读 · 两组输入的和一样，打分还能不同吗？</summary>
<p>假如给每个词都加上 h₁ + h₂，再加各自的偏置 b，排名完全由 b 决定。取 b = [0.3, 0.1, 0, 0.1]，h 和 h′ = [0.1, 0.1] 的分量之和都是 0.200，两组都得到 [0.500, 0.300, 0.200, 0.300]。</p>
<p>改用主例的 W 并去掉偏置，h 的最高分词是“柔软”，h′ 得到 [0.120, −0.050, −0.020, 0.010]，最高分词变成了“可爱”。</p>
</details>
<details><summary>选读 · 点积和向量的方向有什么关系？</summary>
<p>点积 = |h| × |w| × cos θ。竖线表示向量长度，θ 是夹角。长度固定时，夹角越小，点积越大。本例 |h| = √(0.5² + 0.3²) ≈ 0.5831。</p>
<div class="table-wrap"><table><thead><tr><th>词</th><th>w（W 的那一列）</th><th>点积</th><th>|w|</th><th>cos θ</th><th>θ</th></tr></thead><tbody><tr><th scope="row">柔软</th><td>[0.5, −1.0]</td><td>0.550</td><td>1.1180</td><td>0.8437</td><td>32.5°</td></tr><tr><th scope="row">可爱</th><td>[1.0, 0.2]</td><td>0.440</td><td>1.0198</td><td>0.7399</td><td>42.3°</td></tr><tr><th scope="row">是</th><td>[0.0, 0.1]</td><td>−0.030</td><td>0.1000</td><td>−0.5145</td><td>121.0°</td></tr><tr><th scope="row">阅读</th><td>[−0.5, 0.3]</td><td>−0.340</td><td>0.5831</td><td>−1.0000</td><td>180.0°</td></tr></tbody></table></div>
<p>“阅读”这一列正好与 h 反向，夹角为 180°。以后学注意力时，点积也用来衡量匹配度，它同时受长度和方向影响。</p>
</details>
<details><summary>选读 · 加上偏置会怎样？</summary>
<p>给每个词分别加上 b = [0.1, 0, −0.2, 0] 中对应的数。</p>
<div class="math">z = [0.440, 0.550, −0.340, −0.030] + b = [0.540, 0.550, −0.540, −0.030]<br>softmax 后 p = [0.3430, 0.3465, 0.1165, 0.1940]——“可爱”被抬高，但仍排第二</div>
</details>

<h2 id="part-6">概念 5：激活函数（以 ReLU 为例）</h2>
<p>如果只做乘法，先乘 2 再乘 3，合起来就是乘 6。把很多这样的层叠起来，仍可以合并成一层。想让网络对不同输入采取不同的处理方式，可以在中间加一道规则。</p>
<p><strong>激活函数</strong>给网络引入非线性。例如 ReLU(x) = max(0, x)，意思是取 0 和 x 中较大的那个。输入 −0.7 得 0，输入 1.1 仍得 1.1。没有一个固定的乘数能同时做到这两件事。</p>
<p class="def"><strong>回到填空题。</strong>这里介绍的是网络内部可以用的操作。我们的最后一层直接把 z 交给 softmax，保留 −0.340 和 −0.030 的差别。若加上 ReLU，两者都会变成 0。</p>
<details><summary>选读 · 在另一个两层网络里看 ReLU 怎样影响输出</summary>
<p><strong>例 1（多层怎么连起来）：</strong>一个两层小网络，输入 x = [1.0, 2.0]，隐藏层权重 W₁ = [0.5, 0.3]，输出权重 W₂ = 2.0：</p>
<div class="math">第 1 层：z = 1.0×0.5 + 2.0×0.3 = 1.1<br>激活：h = ReLU(1.1) = 1.1<br>第 2 层：y = 1.1 × 2.0 = 2.2　← 前向的终点：一个预测值<br>（若目标是 3.0，损失 = (2.2−3.0)²/2 = 0.32，见概念 7）</div>
<div class="table-wrap"><table><thead><tr><th>输入 x</th><th>z = x·[0.5, 0.3]</th><th>h = ReLU(z)</th><th>y = 2h</th><th>平方误差的一半（目标 3.0）</th></tr></thead><tbody><tr><th scope="row">[1.0, 2.0]</th><td>1.1</td><td>1.1</td><td>2.20</td><td>0.320</td></tr><tr><th scope="row">[0.0, 1.0]</th><td>0.3</td><td>0.3</td><td>0.60</td><td>2.880</td></tr><tr><th scope="row">[1.0, −2.0]</th><td>−0.1</td><td>0（被截断）</td><td>0.00</td><td>4.500</td></tr></tbody></table></div>
<p>三行的流程完全相同，只有输入不同——这就是“前向是一个固定函数”。第三行还顺带演示 ReLU：负的 z 被压成 0，输出因此也是 0，损失一下变到 4.5。</p>
<div class="table-wrap"><table><thead><tr><th>输入</th><th>ReLU</th><th>LeakyReLU(0.01)</th><th>sigmoid</th></tr></thead><tbody><tr><th scope="row">−1.1</th><td>0</td><td>−0.0110</td><td>0.2497</td></tr><tr><th scope="row">−0.34</th><td>0</td><td>−0.0034</td><td>0.4158</td></tr><tr><th scope="row">0</th><td>0</td><td>0</td><td>0.5000</td></tr><tr><th scope="row">1.1</th><td>1.1</td><td>1.1</td><td>0.7503</td></tr></tbody></table></div>
<p>四种取值并列看：ReLU 把负半轴全部压成 0（因此可能有“神经元不再更新”的问题）；LeakyReLU 留一条很小的负斜率；sigmoid 把任意实数压到 (0, 1)，但两端梯度很小。</p>
</details>

<h2 id="part-7">概念 6：logits、取指数 exp 与 softmax</h2>
<p><strong>0.440 能读成 44% 吗？</strong>看看另外几个分数，其中还有负数。模型给候选词打出的原始分数叫 <strong>logits</strong>，可以用来排名。要看每个词分到多少概率，还要把所有候选放在一起算。</p>
<p>如果直接拿分数除以总和，“阅读”就会分到负的概率。<strong>softmax</strong> 分两步解决这个问题。先对每个分数<strong>取指数</strong>，得到一组正数，再把每个正数除以它们的总和，算出各自占多少。</p>
<p class="def"><strong>“取指数”到底要算什么？</strong>你可能见过 2³ = 2 × 2 × 2 = 8。这里 2 是底数，右上角的 3 是指数。<strong>exp(x) = e<sup>x</sup></strong>，读作“e 的 x 次方”。底数 e 是一个固定的数，约等于 2.71828。把分数填到右上角的 x 那里，就叫对这个分数取指数。</p>
<div class="math">exp(2) = e² = e × e ≈ 7.3891<br>exp(1) = e ≈ 2.7183<br>exp(0) = e⁰ = 1<br>exp(−1) = 1 ÷ e ≈ 0.3679</div>
<p>从上往下看，指数每减 1，结果就除以一次 e。所以从 1 次方降到 0 次方，得到 e ÷ e = 1。再降到 −1 次方，得到 1 ÷ e。<strong>负指数表示取倒数，算出来仍是正数。</strong>从下往上看，分数越高，结果越大，排名也就保留了。</p>
<details><summary>试一试 · 注意力里的 0.7071 怎么变成了 2.0281？</summary>
<p>小数也能作指数。用科学计算器的 e<sup>x</sup> 功能，令 x = 0.7071，就得到 exp(0.7071) ≈ 2.0281。对<a href="attention.html">注意力示例</a>中的一行教学分数，逐个做同样的操作。</p>
<div class="math">分数　[0.7071, 0, 0.7071]<br>两侧　exp(0.7071) ≈ 2.0281<br>中间　exp(0) = 1<br>取指数后　≈ [2.0281, 1, 2.0281]<br>总和　≈ 2.0281 × 2 + 1 = 5.0562<br><br>两侧　2.0281 ÷ 5.0562 ≈ 0.4011<br>中间　1 ÷ 5.0562 ≈ 0.1978<br>权重　≈ [0.4011, 0.1978, 0.4011]</div>
<p>中间位置得了 0 分，取指数后仍有 1 份，所以能分到约 19.78% 的注意力。这里分给各个输入位置，下面的填空题则分给各个候选词。</p>
</details>
<p><strong>回到“泰迪熊很 ___”。</strong>跟着“可爱”走一遍，看看分数 0.440 怎样变成约 31.3% 的概率。</p>
<ol>
<li><strong>先把最高分移到 0。</strong>所有分数都减去最高分 0.550，能避免指数值过大，最终比例不变。“可爱”得到 0.440 − 0.550 = −0.110。</li>
<li><strong>每个分数单独取指数。</strong>用计算器算 exp(−0.110) = 1 ÷ exp(0.110) ≈ 0.89583。最高分“柔软”得到 exp(0) = 1。此时“可爱”有 0.89583 份，还没算它占总量的百分之几。</li>
<li><strong>求总和，再算占比。</strong>4 项合计约 0.89583 + 1 + 0.41066 + 0.55990 = 2.86639 份。“可爱”分到 0.89583 ÷ 2.86639 ≈ 0.3125，也就是约 31.3%。这一步叫<strong>归一化</strong>，所有概率加起来等于 1。</li>
</ol>
<div class="table-wrap"><table><thead><tr><th>词</th><th>分数 z</th><th>z − 0.550</th><th>取指数</th><th>概率 p</th></tr></thead><tbody>
<tr class="selected"><th scope="row">可爱</th><td>0.440</td><td>−0.110</td><td>0.89583</td><td>0.3125</td></tr>
<tr><th scope="row">柔软</th><td>0.550</td><td>0.000</td><td>1.00000</td><td>0.3489</td></tr>
<tr><th scope="row">阅读</th><td>−0.340</td><td>−0.890</td><td>0.41066</td><td>0.1433</td></tr>
<tr><th scope="row">是</th><td>−0.030</td><td>−0.580</td><td>0.55990</td><td>0.1953</td></tr>
</tbody></table></div>
<details><summary>试一试 · 只提高“柔软”的分数，“可爱”的概率会怎样？</summary>
<p>会下降。用同一个基准算指数，“可爱”的分子不动，分母却变大了。这也解释了为什么其他词的分数会影响下一步的损失。</p>
</details>
<details><summary>选读 · 为什么能减去最大值？温度又会改变什么？</summary>
<p>所有分数减去相同的数，相当于给每个指数值都乘上同一个系数，分子和分母会把它约掉。减去最大值能避免指数值太大。</p>
<div class="table-wrap"><table><thead><tr><th>输入 logits</th><th>softmax 输出</th><th>说明</th></tr></thead><tbody><tr><td>[0, 0]</td><td>[0.500, 0.500]</td><td>完全一样，各占一半</td></tr><tr><td>[2, 1]</td><td>[0.731, 0.269]</td><td>差 1，领先明显</td></tr><tr><td>[4, 1]</td><td>[0.953, 0.047]</td><td>差 3，几乎一边倒</td></tr></tbody></table></div>
<div class="math">以 [2, 1] 逐步算：先减最大值 2 防止溢出<br>exp = [e⁰, e⁻¹] = [1.000, 0.368]，总和 1.368<br>p = [1.000/1.368, 0.368/1.368] = [0.731, 0.269]——与不减最大值的结果相同<br>若不平移，exp(1000) 会直接变成 Infinity，所以数值实现一定要减最大值</div>
<div class="math">温度：把 z 除以系数 T 再 softmax（相当于缩放 logits）<br>T = 0.5 → [0.3513, 0.4377, 0.0738, 0.1372]　分布更尖，最高项从 34.9% 升到 43.8%<br>T = 2　 → [0.2838, 0.2998, 0.1921, 0.2243]　更平<br>T = 8　 → [0.2588, 0.2624, 0.2348, 0.2440]　几乎均匀（约 25%）</div>
<p>温度 T 为正时，越小越偏向高分词，越大越接近均匀分布。排名不变。</p>
</details>

<h2 id="part-8">概念 7：损失与损失函数</h2>
<p>回到“泰迪熊很 ___”。模型把“柔软”排在第一，原文写的却是“可爱”。如果你来批改这道填空题，只记一个“没猜中”，能看出模型离原文有多近吗？</p>
<p class="def"><strong>损失函数（loss function）</strong>是一条评分规则，输入模型的预测和训练目标，输出一个数。这个数叫<strong>损失（loss）</strong>，记作 L。可以把它想成这道题的扣分值。对同一道题，用同一条规则评分，损失越小，预测越符合目标。</p>
<p><strong>两次都没猜中，哪次更好？</strong>假设第一次模型只给“可爱”分了 1% 的概率。第二次用上一节的结果，“可爱”分到了约 31.3%。虽然两次都是“柔软”排第一，第二次已经给原文中的词留出了更多机会。</p>
<p>我们希望评分规则能体现这种进步。预测下一个词时，常用的规则叫<strong>交叉熵（cross-entropy）</strong>。在这里，每个位置只有一个目标词。跟着下面三步，用计算器给第二次预测打分。</p>
<ol>
<li><strong>找到目标。</strong>原文接的是“可爱”，就从上一节的概率表里取出 p(可爱) ≈ 0.31253063。即使“柔软”的概率更高，也要按原文选这一项。</li>
<li><strong>按 ln 键。</strong>ln 是自然对数，和前面用过的 exp 互为逆运算。ln(0.31253063) ≈ −1.1631。</li>
<li><strong>变号。</strong>概率在 0 和 1 之间时，自然对数是负数。加上负号，得到这次的损失 1.1631。</li>
</ol>
<div class="math">评分规则　L = −ln p(目标词)<br>本次损失　L ≈ −ln(0.31253063) ≈ 1.1631</div>
<p><strong>损失能大于 1 吗？</strong>可以。概率最多是 1，交叉熵没有固定的上限。目标词的概率越接近 0，损失就越大。下面每一行都是对同一道填空题的假设预测，突出显示的是本章的例子。</p>
<div class="table-wrap"><table><thead><tr><th scope="col">给“可爱”的概率</th><th scope="col">排名第一</th><th scope="col">损失 L</th></tr></thead><tbody>
<tr><th scope="row">0.01</th><td>柔软</td><td>4.605</td></tr>
<tr class="selected"><th scope="row">0.3125</th><td>柔软</td><td>1.163</td></tr>
<tr><th scope="row">0.70</th><td>可爱</td><td>0.357</td></tr>
<tr><th scope="row">0.99</th><td>可爱</td><td>0.010</td></tr>
<tr><th scope="row">1</th><td>可爱</td><td>0</td></tr>
</tbody></table></div>
<p>看前两行，第一名没变，损失却从 4.605 降到了 1.163。再看后面几行，即使已经猜中，模型给目标词的概率越高，损失依然越小。</p>
<details><summary>试一试 · 预测保持不变，如果原文写的是“泰迪熊很柔软”呢？</summary>
<p>这次要取“柔软”的概率 0.34887109，损失约为 −ln(0.34887109) ≈ 1.0531。虽然猜中了，损失仍大于 0。“柔软”和“可爱”都可以是合理的续写，这次评分只看模型给这条原文分配了多少概率。</p>
</details>
<details><summary>选读 · 为什么用对数？</summary>
<p>目标概率每缩小 10 倍，损失就增加 ln 10 ≈ 2.303。例如概率从 1 降到 0.1，再降到 0.01，损失从 0 升到约 2.303，再升到约 4.605。这样，即使概率已经很小，继续把目标词的概率压低，仍会受到明显的惩罚。</p>
</details>
<details><summary>选读 · 一句话里要预测多个位置，怎样合成一个损失？</summary>
<div class="math"><strong>多个位置怎么办：</strong>一条序列有多个位置要预测，每个位置各算一个 −ln p，再取平均。<br>例：三个位置给正确词的概率是 0.31、0.62、0.85<br>各自损失 −ln = 1.171、0.478、0.163<br>平均 = (1.171 + 0.478 + 0.163) / 3 = 0.604<br>取<strong>平均</strong>而不是求和，是为了让不同长度的序列可以比：100 个 token 的序列不会仅因为更长就显得更差</div>
</details>
<details><summary>选读 · 如果用均方误差（MSE）呢？</summary>
<p>把目标写成 [1, 0, 0, 0]。每个预测概率减去对应目标，平方后求平均，得到 (0.4726 + 0.1217 + 0.0205 + 0.0382) ÷ 4 ≈ 0.1633。评分规则变了，不能拿这个数和交叉熵直接比较优劣。</p>
</details>
<p><strong>算出 1.1631，模型就学会了吗？</strong>到这里还只完成了评分，权重 W 一格也没动。接下来要问，稍微调高“可爱”的分数，损失会下降多少？这个问题把我们带到了梯度。</p>

<h2 id="part-9">概念 8：梯度</h2>
<p><strong>先做一个小实验。</strong>固定其余 3 个分数，只把“可爱”的分数从 0.440 提高到 0.450。重新算一次概率和损失，看看会发生什么。这里只是假设分数动了一点，暂时不改 W。</p>
<div class="math">分数变化　0.450 − 0.440 = +0.010<br>目标概率　0.3125 → 0.3147<br>损失变化　1.1562 − 1.1631 ≈ −0.0069<br>平均变化率　−0.0069 ÷ 0.010 ≈ −0.69</div>
<p>负号告诉我们，沿着这个方向轻轻推高分数，损失就会下降。把试探的幅度缩得越来越小，得到当前位置的斜率。固定其他量、只看一个量的斜率叫<strong>偏导数</strong>。写作 ∂L/∂z₁，读作“损失 L 对第一个分数的变化率”。</p>
<p class="def">把每个分数的偏导数按原顺序排起来，就是损失对分数的<strong>梯度（gradient）</strong>。同样，给 W 的每一格算一个偏导数，就得到与 W 同形状的梯度表。正值提示可以稍微调小，负值提示可以稍微调大。这个判断只适用于当前位置附近。</p>
<p>逐个试探很费时间。下一步会直接算出这个斜率约为 −0.6875，并把它追溯到 W 里具体的一格。</p>

<h2 id="part-10">概念 9：反向传播</h2>
<p><strong>反向传播（backpropagation）</strong>从损失开始，沿前向计算用过的关系倒着算。先问“分数怎样影响损失”，再问“权重怎样影响分数”。这一步只算梯度，W 仍是旧值。</p>
<p><strong>先从损失回到分数。</strong>按词表顺序，只给原文的“可爱”标 1，其余标 0，得到目标向量 [1, 0, 0, 0]，也叫 one-hot。对于这里的 softmax 和单位置交叉熵，可以直接用<strong>预测概率减目标值</strong>求每个分数的梯度。</p>
<div class="table-wrap"><table><thead><tr><th>词</th><th>预测 p</th><th>目标</th><th>梯度 dL/dz</th></tr></thead><tbody><tr><th scope="row">可爱</th><td>0.3125</td><td>1</td><td>-0.6875</td></tr><tr><th scope="row">柔软</th><td>0.3489</td><td>0</td><td>0.3489</td></tr><tr><th scope="row">阅读</th><td>0.1433</td><td>0</td><td>0.1433</td></tr><tr><th scope="row">是</th><td>0.1953</td><td>0</td><td>0.1953</td></tr></tbody></table></div>
<p>“可爱”的梯度约为 0.3125 − 1 = −0.6875，和刚才试出的 −0.69 很接近。“柔软”的梯度约为 0.3489 − 0 = 0.3489，稍微压低它的分数也能让损失下降。</p>
<p><strong>再从分数回到权重。</strong>只看 W 左上角的 1.0，记作 W₁₁，两个下标分别表示第 1 行和第 1 列。它先影响“可爱”的分数，再通过概率影响损失。</p>
<div class="math">前向　z₁ = 0.5 × W₁₁ + (−0.3) × 0.2<br>假如 W₁₁ 增加 0.01，z₁ 就增加 0.5 × 0.01 = 0.005<br>损失预计变化约 −0.6875 × 0.005 ≈ −0.0034</div>
<p>把两段变化率乘起来，就得到损失对这个权重的变化率。这叫<strong>链式法则</strong>。多写几位，方便下一步手算。</p>
<div class="math">∂L/∂W₁₁ = (∂L/∂z₁) × (∂z₁/∂W₁₁)<br>≈ (−0.68746937) × 0.5 ≈ −0.34373468</div>
<details><summary>试一试 · 同一列下面的 0.2 也要调大吗？</summary>
<p>要调小。它乘的是 −0.3，梯度约为 (−0.68746937) × (−0.3) ≈ +0.2062。调小这个权重，负数乘上更小的数，反而能提高“可爱”的分数。</p>
</details>
<details><summary>选读 · “概率减目标”从哪里来？需要一点求导基础</summary>
<p>记 S 为所有 exp(zⱼ) 的和。目标在第 1 列，L = −ln(exp(z₁) / S) = ln S − z₁。对任意 zⱼ 求导，第一项给出 exp(zⱼ) / S = pⱼ。第二项只有在 j = 1 时才贡献 −1。合起来就是 p 减去目标向量。</p>
</details>
<details><summary>选读 · 一次反向怎样求出全部权重和输入的梯度？</summary>
<p>用 g 表示分数梯度，形状 (1, 4)。把 h 转置成一列，hᵀg 的形状为 (2, 1) × (1, 4) → (2, 4)，与 W 一样。表中用每个词占一行来展示结果，乘积均用未舍入值算得。</p>
<div class="table-wrap"><table><thead><tr><th>词</th><th>W 第 1 行梯度（h 的第 1 个分量 0.5）</th><th>W 第 2 行梯度（h 的第 2 个分量 −0.3）</th></tr></thead><tbody><tr><th scope="row">可爱</th><td>0.5 × -0.6875 ≈ -0.3437</td><td>−0.3 × -0.6875 ≈ 0.2062</td></tr><tr><th scope="row">柔软</th><td>0.5 × 0.3489 ≈ 0.1744</td><td>−0.3 × 0.3489 ≈ -0.1047</td></tr><tr><th scope="row">阅读</th><td>0.5 × 0.1433 ≈ 0.0716</td><td>−0.3 × 0.1433 ≈ -0.0430</td></tr><tr><th scope="row">是</th><td>0.5 × 0.1953 ≈ 0.0977</td><td>−0.3 × 0.1953 ≈ -0.0586</td></tr></tbody></table></div>
<p class="small muted">h 的第 2 个分量是负数，所以第 2 行的梯度符号与第 1 行相反——同一个词的两行参数会朝不同方向调整。注意这里的“第 1/2 行”是 W 的行（对应 h 的两个分量），与概念 1 里“第 1/2 条样本”不是同一件事。</p>
<p>若还要训练前面的网络，得知道 h 的变化怎样影响损失。每个分量都会影响 4 个分数，所以要把 4 条路径的贡献加起来。输入梯度为 gWᵀ，形状 (1, 4) × (4, 2) → (1, 2)。这里 ᵀ 表示行列互换。</p>
<div class="table-wrap"><table><thead><tr><th>中间量</th><th>逐项相加</th><th>结果</th></tr></thead><tbody><tr><th scope="row">dL/dh₁</th><td>(−0.6875×1.0) + (0.3489×0.5) + (0.1433×−0.5) + (0.1953×0)</td><td>−0.5847</td></tr><tr><th scope="row">dL/dh₂</th><td>(−0.6875×0.2) + (0.3489×−1.0) + (0.1433×0.3) + (0.1953×0.1)</td><td>−0.4239</td></tr></tbody></table></div>
</details>

<h2 id="part-11">概念 10：梯度下降与学习率</h2>
<p><strong>现在才真正改写 W。</strong>负责根据梯度更新参数的算法叫优化器（optimizer）。这里用最简单的梯度下降。梯度指向局部上升的方向，想让损失下降，就沿反方向走一小步。</p>
<div class="math">新权重 = 旧权重 − 学习率 η × 该权重的梯度<br>W₁₁ 的新值 ≈ 1.0 − 2 × (−0.34373468) ≈ 1.6875</div>
<p>减去负数，权重变大了。学习率 η 控制把梯度放大或缩小多少。这里特意选 2 让变化容易看清，实际训练要根据模型和优化器选取。</p>
<p><strong>只改这一格会怎样？</strong>先让另外 7 格保持原样。“可爱”的分数变为 0.5 × 1.6875 − 0.060 ≈ 0.784。其余分数没动，但重新分配概率后，“可爱”升到 39.1%，损失约为 0.940。</p>
<p><strong>如果 8 格一起改呢？</strong>从同一份旧 W 出发，用刚才那次反向算出的各自梯度同时更新，再给模型相同的 h。</p>
<div class="math">新分数 z ≈ [0.907, 0.313, −0.437, −0.163]<br>新概率 p ≈ [0.4640, 0.2560, 0.1209, 0.1591]<br>新损失 L ≈ 0.768，比原来低约 34.0%</div>
<details><summary>选读 · 对照 W 的 8 个新旧数值</summary>
<div class="table-wrap"><table><thead><tr><th>词</th><th>W 第 1 行（旧 → 新）</th><th>W 第 2 行（旧 → 新）</th></tr></thead><tbody><tr><th scope="row">可爱</th><td>1.0000 → 1.6875</td><td>0.2000 → -0.2125</td></tr><tr><th scope="row">柔软</th><td>0.5000 → 0.1511</td><td>-1.0000 → -0.7907</td></tr><tr><th scope="row">阅读</th><td>-0.5000 → -0.6433</td><td>0.3000 → 0.3860</td></tr><tr><th scope="row">是</th><td>0.0000 → -0.1953</td><td>0.1000 → 0.2172</td></tr></tbody></table></div>
</details>
<details><summary>试一试 · 学习率越大越好吗？</summary>
<p>换个容易验算的损失 L = w²。w = 3 时损失是 9，斜率 2w = 6。取 η = 0.1，新 w = 3 − 0.1 × 6 = 2.4，损失降到 5.76。若取 η = 2，新 w = 3 − 2 × 6 = −9，损失反而升到 81。方向对了也可能走得太远。</p>
</details>

<h2 id="part-12">概念 11：batch、epoch 与迭代</h2>
<p>一次更新只说明模型从这条样本收到了一次反馈。训练集还有很多句子，怎样安排它们？假设有甲、乙、丙、丁 4 条样本，每次一起处理 2 条，每批更新一次。</p>
<div class="math">甲、乙 → 平均损失 → 反向 → 第 1 次更新<br>丙、丁 → 用新参数算平均损失 → 反向 → 第 2 次更新</div>
<ul><li><strong>batch（批次）</strong>是一起处理的一组样本。甲和乙是一批，批大小（batch size）是 2。</li><li><strong>step（更新步）</strong>按参数改写次数计数。这里共 2 步。</li><li><strong>epoch（轮）</strong>是把整个训练集过一遍。4 条样本都用过一次，刚好 1 轮。</li></ul>
<p>若 4 条一起处理，1 轮只更新 1 次。若先累积几批梯度再更新一次，批次数也会与更新次数不同。</p>
<details><summary>试一试 · 1000 条样本，每批 32 条，保留最后一批，每批更新一次，要走几步？</summary>
<div class="math">换个规模：训练集 1000 条，batch = 32<br>→ 每个 epoch 需要 ⌈1000 / 32⌉ = 32 步（31 个满 batch + 1 个只有 8 条）<br>→ 训练 10 个 epoch = 320 次参数更新<br>batch = 1000（全量）时，每个 epoch 只有 1 步，但每步都更慢、更占显存</div>
</details>

<h2 id="part-13">概念 12：训练与推理</h2>
<p>同样输入“泰迪熊很”，训练和聊天都要先算下一项的概率。区别在于算完概率以后做什么。</p>
<div class="grid"><div class="layer"><strong>训练（training）</strong><br>与原文“可爱”对照，算损失和梯度，再更新参数。下一批沿用新参数。</div><div class="layer"><strong>推理（inference）</strong><br>按概率选出一个 token，接到前文后继续预测。普通生成期间权重保持不变。</div></div>
<p>模型能接着你上一句话回答，是因为前文参与了这次计算。即使 W 不变，上下文变了，h 和预测也可能随之改变。</p>
<details><summary>选读 · 为什么训练通常要为参数留出更多显存？</summary>
<p>以 Adam 优化器为例，它还为每个参数保存梯度及梯度平方的移动平均。fp16 和 fp32 分别用 2 和 4 字节保存一个数。这里假设混合精度方案没有额外的主权重副本。</p>
<div class="table-wrap"><table><thead><tr><th>项目</th><th>训练</th><th>推理</th></tr></thead><tbody><tr><th>参数</th><td>1×</td><td>1×</td></tr><tr><th>梯度</th><td>1×</td><td>不需要</td></tr><tr><th>Adam 一阶/二阶动量</th><td>各 1×</td><td>不需要</td></tr><tr><th>合计显存</th><td>约 4×（混合精度约 3×）</td><td>约 1×</td></tr><tr><th>Dropout</th><td>开启</td><td>关闭</td></tr></tbody></table></div>
<div class="math">按 10⁹ 个参数、每个数占几字节估一下：<br>推理 fp16：2 B × 10⁹ = 2 GB<br>训练（fp32 参数 + 梯度 + Adam 一阶、二阶）：(4 + 4 + 4 + 4) B × 10⁹ = 16 GB<br>混合精度（参数与梯度 fp16，优化器状态 fp32）：(2 + 2 + 4 + 4) B = 12 GB</div>
<p>表格里的“约 4×”是相对 fp32 推理（4 B/参数）而言；相对 fp16 推理（2 B）则是 8×。这里只算参数相关部分，激活值、临时缓冲和显存碎片另算（第五讲会展开）。</p>
</details>

<h2 id="part-14">概念 13：梯度消失与梯度爆炸</h2>
<p>回想链式法则。一个权重影响分数，分数影响损失，两段变化率要相乘。如果梯度沿着一条路径往回传，每经过一层就缩小一半，靠近输入的层还能收到多少信号？</p>
<div class="math">从 1 开始，每层乘 0.5，经过 10 层只剩 0.5¹⁰ ≈ 0.001<br>从 1 开始，每层乘 2，经过 10 层变为 2¹⁰ = 1024</div>
<p>前者叫<strong>梯度消失</strong>，早期层的参数可能几乎不动。后者叫<strong>梯度爆炸</strong>，可能让一次更新走得太远。这里用单条路径演示，真实网络中还会汇合多条路径的贡献。</p>
<p>后面会学到的残差连接会把输入直接加回输出，给梯度多留一条直通路径。梯度裁剪则在梯度过大时把它缩小，限制单次更新的风险。</p>
<details><summary>选读 · 每层只差一点，叠起来差多少？</summary>
<div class="table-wrap"><table><thead><tr><th>每层因子</th><th>1 层</th><th>5 层</th><th>10 层</th></tr></thead><tbody><tr><th scope="row">0.5</th><td>0.500</td><td>0.031</td><td>0.0010</td></tr><tr><th scope="row">0.9</th><td>0.900</td><td>0.590</td><td>0.349</td></tr><tr><th scope="row">1.1</th><td>1.100</td><td>1.611</td><td>2.594</td></tr><tr><th scope="row">2.0</th><td>2</td><td>32</td><td>1024</td></tr></tbody></table></div>
<p>再看两个具体的 6 层网络：每层 0.6 → 0.6⁶ = 0.0467，梯度只剩 4.7%；每层 1.5 → 1.5⁶ = 11.39，放大十倍以上。注意 0.9 看着“很接近 1”，10 层后也只剩三分之一。</p>
</details>

<h2 id="part-15">概念 14：过拟合与正则化</h2>
<p><strong>“可爱”从 31.3% 升到 46.4%，就能说模型更会填空了吗？</strong>我们只重新考了刚练过的句子。还要拿一组没有参与参数更新的样本来检查，这组数据叫<strong>验证集</strong>。学到的规律能用在新样本上，叫<strong>泛化</strong>。</p>
<div class="math">训练集损失　2.0 → 0.3　练过的题越来越好<br>验证集损失　2.1 → 2.6　没练过的题反而变差</div>
<p>如果这种分化持续出现，就要警惕<strong>过拟合</strong>。可以保留验证表现更好的那一版模型，或用<strong>正则化</strong>减少对训练细节的依赖。例如 Dropout 在训练时随机把一部分中间结果置零，让后面的层少依赖某个固定特征。</p>
<details><summary>选读 · Dropout 和标签平滑怎样计算？</summary>
<div class="math">Dropout p = 0.1 的具体算法（训练时）：<br>激活 a = [2.0, 0.5, 1.2, 3.0]，抽到的掩码 [1, 0, 1, 1]<br>被保留的值除以 (1 − p) = 0.9：a′ = [2.222, 0, 1.333, 3.333]<br>推理时一个都不丢、也不乘系数；因为 2.222 × 0.9 ≈ 2.0，期望保持一致</div>
<p>标签平滑把一小部分目标概率平均分给所有候选。把 0.1 平分成 4 份，每份 0.025。目标词分到 0.9 + 0.025 = 0.925。此时损失要对每个词的 −ln p 按新目标加权求和。下面两组预测依次为 [0.99, 0.005, 0.003, 0.002] 和 [0.05, 0.9, 0.03, 0.02]。</p>
<div class="math">标签平滑 ε = 0.1、K = 4：正确类目标 0.925，其余各 0.025<br>模型很自信且答对（p(正确) = 0.99）：交叉熵从 0.010 升到 0.442 —— 平滑故意压低“满分”奖励，防止过度自信<br>答错时（p(正确) = 0.05）：从 2.996 微降到 2.959</div>
</details>

<h2 id="part-16">把 14 个概念串起来：一次完整的更新</h2>
<p>固定同一条输入，切换下面三种情况。两种改法都从原来的 W 出发，各做一次更新。先盯着“可爱”，再看看“柔软”的概率为什么也会变。</p>
<input type="radio" name="upd" id="upd-before" checked>
<input type="radio" name="upd" id="upd-single">
<input type="radio" name="upd" id="upd-after">
<div class="controls" role="group" aria-label="更新前后对比"><span>查看：</span><label for="upd-before">更新前</label><label for="upd-single">只改左上角</label><label for="upd-after">更新全部 8 格</label></div>
<div class="panel panel-upd-before">
<h3 id="part-17">更新前 · “可爱”排第二</h3>
<div class="bars"><div class="barrow"><span>可爱</span><div class="track"><div class="fill" style="width:31.3%"></div></div><span>31.3%</span></div><div class="barrow"><span>柔软</span><div class="track"><div class="fill" style="width:34.9%"></div></div><span>34.9%</span></div><div class="barrow"><span>阅读</span><div class="track"><div class="fill" style="width:14.3%"></div></div><span>14.3%</span></div><div class="barrow"><span>是</span><div class="track"><div class="fill" style="width:19.5%"></div></div><span>19.5%</span></div></div>
<p>W₁₁ = 1.0000，“可爱”得分 0.440，损失 1.163。此时即使算完梯度，预测也还没有变。</p>
</div>
<div class="panel panel-upd-single">
<p><strong>只改左上角 · “可爱”升到第一</strong></p>
<div class="bars"><div class="barrow"><span>可爱</span><div class="track"><div class="fill" style="width:39.1%"></div></div><span>39.1%</span></div><div class="barrow"><span>柔软</span><div class="track"><div class="fill" style="width:30.9%"></div></div><span>30.9%</span></div><div class="barrow"><span>阅读</span><div class="track"><div class="fill" style="width:12.7%"></div></div><span>12.7%</span></div><div class="barrow"><span>是</span><div class="track"><div class="fill" style="width:17.3%"></div></div><span>17.3%</span></div></div>
<p>W₁₁ ≈ 1.6875，“可爱”得分约 0.784，损失约 0.940。“柔软”仍得 0.550，但 softmax 的分母变大了，它分到的概率就变小了。</p>
</div>
<div class="panel panel-upd-after">
<h3 id="part-18">更新全部 8 格 · “可爱”升到 46.4%</h3>
<div class="bars"><div class="barrow"><span>可爱</span><div class="track"><div class="fill" style="width:46.4%"></div></div><span>46.4%</span></div><div class="barrow"><span>柔软</span><div class="track"><div class="fill" style="width:25.6%"></div></div><span>25.6%</span></div><div class="barrow"><span>阅读</span><div class="track"><div class="fill" style="width:12.1%"></div></div><span>12.1%</span></div><div class="barrow"><span>是</span><div class="track"><div class="fill" style="width:15.9%"></div></div><span>15.9%</span></div></div>
<p>W₁₁ 同样约为 1.6875。现在“可爱”的另一个权重也变了，分数升到约 0.907。“柔软”的分数降到约 0.313。损失约为 0.768。</p>
</div>
<details><summary>自测 · 只做反向传播，跳过更新，再预测会变吗？</summary>
<p>本例中不会。同一个 h 和同一个 W 仍算出同样的分数。<a href="#part-10">反向传播</a>算出梯度，<a href="#part-11">优化器更新</a>才改写 W。</p>
</details>
<details><summary>自测 · 换一条原文，目标变成“柔软”，梯度会怎样？</summary>
<p>前文和 W 相同，预测概率不变。现在目标是 [0, 1, 0, 0]，“柔软”的分数梯度约为 0.3489 − 1 = −0.6511，方向反过来了。这也是训练要看许多样本的原因。</p>
</details>

<h2 id="part-19">这套流程和 Transformer 是什么关系</h2>
<p>这一节从已经算好的 h 开始。接下来的第一讲会打开前面的网络，看它怎样把一段文字变成每个位置的 h。语言模型训练时，可以在多个位置重复这道填空题，每个位置只能利用允许看到的前文。</p>
<div class="table-wrap"><table><thead><tr><th>本例</th><th>真实 Transformer</th></tr></thead><tbody><tr><td>h = [0.5, −0.3]（2 维）</td><td>当前位置的隐藏表示（如 4096 维），由注意力和前馈网络（FFN） 算出</td></tr><tr><td>W 是 2×4</td><td>输出投影 d_model × V，V 可达十几万</td></tr><tr><td>4 个词的 softmax</td><td>整个词表的 softmax</td></tr><tr><td>目标“可爱”</td><td>训练数据中真实的下一个 token</td></tr><tr><td>−ln p</td><td>同样的交叉熵，对参与训练的位置求平均</td></tr></tbody></table></div>
<p>当我们也训练前面的层时，反向传播会把损失对 h 的梯度继续传回去。这就把“怎样算出更好的 h”和“怎样提高目标词的概率”连在了一起。</p>
<p class="source">本节是通用机器学习补充，示例用于手算，不对应课件中的独立章节。</p>
</section>
