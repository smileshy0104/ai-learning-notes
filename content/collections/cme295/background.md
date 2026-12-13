---
slug: background
title: "前置动机：从计数到学习表示"
collection: cme295
lecture: 1
description: "用三句话预测“小狗爱 ___”，看懂 N-gram 怎样计数，以及为什么只训练“小猫”也会改变对“小狗”的预测。"
order: 30
kind: lesson
status: published
tags: ["N-gram","NNLM"]
---

<section id="background">
<div class="tag">第一讲补充 · 从词频到词向量</div>

<p><strong>只读过下面三句话，看到“小狗 爱 ___”时，你会给“睡觉”多大的概率？</strong>先别用生活常识，试着从这三行里找证据。</p>
<div class="table-wrap"><table class="component-table"><caption>训练用的文本叫语料。每行是一句话。</caption><thead><tr><th scope="col">谁</th><th scope="col">做什么</th><th scope="col">接下来</th></tr></thead><tbody>
<tr><td>小猫</td><td>爱</td><td><strong>睡觉</strong></td></tr>
<tr><td>小猫</td><td>爱</td><td>玩球</td></tr>
<tr class="selected"><td>小狗</td><td>爱</td><td>玩球</td></tr>
</tbody></table></div>
<p>“爱”后面确实出现过“睡觉”，可“小狗爱”后面只出现过“玩球”。这两条观察都对。<strong>前文取多长，会改变你用来计算概率的样本。</strong></p>
<p class="small muted">本节的语料、切分、向量、权重和预测均为教学构造。先把每格当作一个 token（词元），各句单独统计。</p>

<h2 id="counting">1. 先动手数，分母里该放谁？</h2>
<p>语言模型要给下一个 token 的各种可能分配概率。最简单的做法是先圈出符合条件的前文，再数其中有多少次接上了目标词。这样算出的比例叫<strong>条件概率</strong>的频率估计。</p>
<div class="math">P(睡觉 | 爱)<br>读作“已知前一个词是爱，下一个词是睡觉的概率”。<br>竖线右边放已知的前文，左边放要猜的词。</div>
<ol>
<li><strong>找分母。</strong>三行里各有一个“爱”，一共能观察到 3 次后续。</li>
<li><strong>找分子。</strong>只有第一行接了“睡觉”，符合 1 次。</li>
<li><strong>相除。</strong>P(睡觉 | 爱) = 1/3，剩下的 P(玩球 | 爱) = 2/3。</li>
</ol>
<p>把前文连同要猜的词合起来数，一共几个 token，就叫几元组（N-gram）。例如“爱 睡觉”有 2 个 token，叫二元组（Bigram）。预测时，最后一格留给答案，所以模型最多看前面 N−1 格。</p>
<details><summary>先猜再展开 · 多看一个词，P(睡觉 | 小狗 爱) 会升高还是降低？</summary>
<p>降到 0。加上“小狗”这个条件后，只有第三行能用。这一行接的是“玩球”，所以 P(睡觉 | 小狗 爱) = 0/1 = 0。相反，若前文是“小猫 爱”，前两行都能用，概率就是 1/2。</p>
</details>
<div class="table-wrap"><table class="component-table"><caption>同一道填空题，改变能看的前文</caption><thead><tr><th scope="col">模型</th><th scope="col">用到的前文</th><th scope="col">接“睡觉”</th></tr></thead><tbody>
<tr><th scope="row">二元 Bigram</th><td>爱</td><td>1/3 ≈ 33.3%</td></tr>
<tr><th scope="row">三元 Trigram</th><td>小狗 爱</td><td>0/1 = 0%</td></tr>
</tbody></table></div>
<p>多看一个词，就能区分“小猫”和“小狗”，代价是可用样本从 3 条降到了 1 条。条件越具体，许多组合就越难在有限语料里反复出现。这叫<strong>数据稀疏</strong>。</p>
<details><summary>选读 · 猜一个词和算整句话的概率有什么区别？</summary>
<p>给每句加上开始标记 [BOS] 和结束标记 [EOS]。二元模型每次只看前一个 token。沿着“小狗 爱 睡觉”这条路径，把每一步的条件概率乘起来。</p>
<div class="math">[BOS] → 小狗　1/3<br>小狗 → 爱　1/1<br>爱 → 睡觉　1/3<br>睡觉 → [EOS]　1/1<br>整句概率　1/3 × 1 × 1/3 × 1 = 1/9</div>
<p>三句话里没有这一整句，但每一对相邻的词都出现过，所以二元模型仍能给它非零概率。开头算的 1/3 只回答“爱”后面接什么。</p>
</details>

<h2 id="unseen">2. 没见过，就等于不可能吗？</h2>
<p>先把三元模型里两种容易混淆的情况分开。下面都用原始计数，暂时不做修正。</p>
<ul>
<li><strong>见过前文，没见过这个接法。</strong>“小狗 爱”出现过，接“睡觉”有 0 次。算式是 0/1，结果为 0。它只反映这份语料的记录。</li>
<li><strong>连前文也没见过。</strong>“小猫 小狗”这两个词都认识，但从没这样挨在一起。若要猜它们后面接什么，算式会变成 0/0，无法直接估计。</li>
</ul>
<details><summary>只靠计数能补救吗？试试回退和平滑</summary>
<p><strong>回退</strong>就是缩短前文。遇到没见过的“小猫 小狗”，可以只查最后的“小狗”。它后面唯一的记录是“爱”。</p>
<p><strong>平滑</strong>给没见过的接法留一点概率。只在“睡觉、玩球”里二选一，给“小狗 爱”的两个计数各加 1，原来的 [0, 1] 变成 [1, 2]。于是“睡觉”分到 1/3。这里和二元模型数值相同，原因却不同。</p>
</details>
<p>现在换个问题。只在“小猫 爱”后面再添一条“睡觉”的记录，原始三元计数表里“小狗 爱”那一行会变吗？<strong>不会。</strong>两行分开记账。我们希望模型能学到一些可以在不同前文之间复用的规律。</p>

<h2 id="part-2">3. 学习表示，究竟学的是什么？</h2>
<p>模型需要用数字表示前文。例如，用一小串可以调整的数表示一个词，这串数就是它的<strong>词向量</strong>。训练时，模型根据预测误差调整这些数。哪些特征有助于预测，由许多训练样本共同决定。</p>
<p>例如，Bengio 等人在 2003 年介绍的神经语言模型（NNLM）把词向量和预测网络放在一起训练。可以把它拆成三步。</p>
<ol>
<li><strong>查表。</strong>所有词共用一张嵌入表，每个词占一行。假如有 5 个词，每行 2 个数，表的形状就是 5 × 2。</li>
<li><strong>合起来看。</strong>把“小狗”和“爱”的两行按顺序接起来，得到 1 × 4 的输入。前馈网络对这组数做一系列计算，得到预测分数。</li>
<li><strong>用原文核对。</strong>把分数换成概率，算出<a href="basics.html#part-8">损失</a>。通过反向传播算出梯度，优化器就能调整用到的词向量和网络权重。</li>
</ol>
<p>“小猫”和“小狗”各有自己的向量。关键在于，<strong>处理它们时，用的是同一套打分规则。</strong>改动这套规则，一次训练就可能影响不止一个前文。这让模型有机会把学到的规律用在新组合上，这种能力叫<strong>泛化</strong>。</p>

<h2 id="shared-update">4. 只训练“小猫”，为什么“小狗”的预测也变了？</h2>
<p>把上面的网络简化到只看最后一层。先固定两个前文已经算好的向量，只让模型在“睡觉”和“玩球”之间选。为了观察共享权重的作用，我们手工指定向量，<strong>只用第一行“小猫 爱 睡觉”更新一次</strong>。这些数不代表用三句话训练出的结果。</p>
<div class="math">“小猫 爱”的表示　[1, 0]<br>“小狗 爱”的表示　[0.8, 0.6]<br>每个前文 1 × 2，打分表 W 为 2 × 2<br>相乘得到 1 × 2 的分数，依次对应睡觉、玩球。</div>
<p>起初 W 全是 0，两个前文都得到 [0, 0]，各选项平分概率。用“小猫”的样本更新一次后，第一项特征每增加 1，就给“睡觉”加 0.5 分，给“玩球”减 0.5 分。第二项特征的权重仍为 0。</p>
<div class="table-wrap"><table class="component-table"><caption>更新后的同一张打分表 W</caption><thead><tr><th scope="col">输入特征</th><th scope="col">睡觉</th><th scope="col">玩球</th></tr></thead><tbody>
<tr><th scope="row">第 1 项</th><td>+0.5</td><td>−0.5</td></tr>
<tr><th scope="row">第 2 项</th><td>0</td><td>0</td></tr>
</tbody></table></div>
<p>再把“小狗 爱”的 [0.8, 0.6] 乘上这张表。它的第一项也大于 0，所以同样受到了影响。</p>
<div class="math">睡觉　0.8 × 0.5 + 0.6 × 0 = 0.4<br>玩球　0.8 × (−0.5) + 0.6 × 0 = −0.4<br>取指数　≈ [1.4918, 0.6703]<br>睡觉的概率　≈ 1.4918 ÷ (1.4918 + 0.6703) ≈ 69.0%</div>
<div class="bars"><strong>同一次更新前后，选择“睡觉”的概率</strong>
<div class="barrow"><span>更新前</span><div class="track"><div class="fill" style="width:50%"></div></div><span>均为 50%</span></div>
<div class="barrow"><span>小猫</span><div class="track"><div class="fill" style="width:73.1%"></div></div><span>73.1%</span></div>
<div class="barrow"><span>小狗</span><div class="track"><div class="fill" style="width:69.0%"></div></div><span>69.0%</span></div>
</div>
<p>“小狗”没有参加这一步训练，它的向量也没变。变的是两个前文都会用到的 W。<strong>预测随之改变，是否变得更准还要用新数据检验。</strong>这里的 69.0% 只演示一次更新的影响。</p>
<details><summary>选读 · 表里的 +0.5 和 −0.5 从哪来？</summary>
<p>沿用工具箱的<a href="basics.html#part-10">反向传播</a>和梯度下降。第一行目标是“睡觉”，写成 [1, 0]。初始概率减去目标，得到分数梯度 [0.5, 0.5] − [1, 0] = [−0.5, 0.5]。</p>
<p>“小猫 爱”的第一项是 1，所以 W 第一行的梯度是 1 × [−0.5, 0.5]。第二项是 0，所以第二行梯度全为 0。取学习率 1，从原权重减去梯度，第一行变成 [0.5, −0.5]。小猫的分数也就是 [0.5, −0.5]，经<a href="basics.html#part-7">取指数和归一化</a>得到约 73.1% 的“睡觉”概率。</p>
</details>
<details><summary>试一试 · 换成前文向量 [0, 1]，它也会更偏向“睡觉”吗？</summary>
<p>不会。它的第一项是 0，刚改过的那行权重乘以 0 就没有贡献。第二行没变，分数仍是 [0, 0]，“睡觉”仍占 50%。可见共用一张表时，各个前文受影响的程度还取决于自己的表示。</p>
</details>

<h2 id="cosine">5. 两个向量有多像？</h2>
<p>把两个数画成平面上的一个点，再从原点向它画一支箭头。<strong>余弦相似度</strong>比较两支箭头的方向。对非零向量，方向相同得 1，互相垂直得 0，完全相反得 −1。</p>
<svg viewBox="0 0 320 170" role="img" aria-label="小猫前文向量水平向右，小狗前文向量向右 0.8、向上 0.6。两支箭头长度都是 1。" style="display:block;width:100%;max-width:420px;margin:auto">
<path d="M36 16V133H298 M36 37H164V133" fill="none" stroke="var(--muted)" stroke-dasharray="3 4"/>
<path d="M36 133H196L187 129M196 133L187 137" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
<path d="M36 133L164 37L154 39M164 37L159 46" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
<g fill="var(--muted)" font-size="12"><text x="18" y="147">0</text><text x="5" y="41">0.6</text><text x="154" y="152">0.8</text><text x="192" y="152">1</text></g>
<g font-size="13" font-weight="600"><text x="173" y="41" fill="var(--accent)">小狗 爱 [0.8, 0.6]</text><text x="206" y="125" fill="var(--ink)">小猫 爱 [1, 0]</text></g>
</svg>
<div class="math">余弦相似度 = 点积 ÷ 两个向量长度的乘积<br>点积　1 × 0.8 + 0 × 0.6 = 0.8<br>小猫前文的长度　√(1² + 0²) = 1<br>小狗前文的长度　√(0.8² + 0.6²) = 1<br>相似度　0.8 ÷ (1 × 1) = 0.8</div>
<p>0.8 描述这两个教学向量的方向有多接近。它没有说“小狗有 80% 的概率睡觉”。刚才算出的 69.0% 来自打分表和 softmax。余弦相似度也无法单独证明两个词是同义词。</p>
<details><summary>选读 · 用后面嵌入表里的词向量再算一次</summary>
<p><a href="embedding.html#part-4">词元表示一节的三维教学表</a>中，“泰迪熊”是 [0.9, 0.8, −0.2]，“可爱”是 [0.7, 0.9, −0.1]。点积为 1.37，长度分别约为 1.2207 和 1.1446，余弦约为 0.981。它们在这张表中方向相近，但一个指事物，一个描述特征。</p>
<p>用同一张表重算，“阅读”和“书”约为 0.985，“泰迪熊”和“阅读”约为 −0.333，“可爱”和句点约为 −0.784。把一个向量放大 2 倍，点积和分母都放大 2 倍，余弦不变。</p>
</details>
<p><strong>回到开头。</strong>计数时，我们问“完全相同的前文后面出现过什么”。学习表示后，还能问“从别的前文学到的打分规则，能不能用在这里”。两种办法都要先决定把文字切成什么单位。下一节就来试试<a href="tokens.html">同一句话的不同切法</a>。</p>
<p class="source">本节参考《大语言模型基础 - 大模型技术与发展》第 1.1–1.3 节，属于第一讲补充阅读。课程衔接见第一讲 PDF 第 24–31 页的分词和第 33–44 页的词表示（封面计为第 1 页）。</p>
</section>
