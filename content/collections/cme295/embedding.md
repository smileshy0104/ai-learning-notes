---
slug: embedding
title: "词元表示 · Token representation"
collection: cme295
lecture: 1
description: "把“小狗爱玩球”的三个编号查成三行向量，亲手算懂 one-hot 怎样选行、嵌入怎样学习，以及上下文怎样改变表示。"
order: 50
kind: lesson
status: published
tags: ["Embedding","One-hot"]
---

<section id="embedding" class="switch">
<div class="tag">第一讲 · Token representations · PDF 第 33–44 页</div>

<p><strong>“小狗”已经有编号 1，为什么还要把它换成一串数？</strong>回到<a href="tokens.html#token-ids">上一节的词表</a>。“小猫”是 0，“小狗”是 1，“爱”是 2。按编号算距离，“小狗”离“小猫”和“爱”一样近。换个编号顺序，距离就变了，词义却没有变。</p>
<p>我们希望模型能从用法中学到词元之间的关系。做法是给每个词元留出一行可以调整的数。这一行叫<strong>嵌入向量（embedding）</strong>，把所有行排在一起，就是<strong>嵌入表</strong>。分词器负责给出编号，模型用编号取出这一行。</p>

<h2 id="part-2">1. 输入一个编号，能查出什么？</h2>
<p>假设给每个词元留 2 个数。比如“小狗”这一行是 <strong>[0.4, 0.4]</strong>。方括号里按顺序放了两个数，所以它是一个二维向量。每个数叫一个<a href="basics.html#vector-components">分量</a>，可以单独调整。这些数允许为负，也不用加起来等于 1。</p>
<p>下面用 E 表示嵌入表。词表大小 <strong>V = 5</strong>，每行的维度 <strong>d = 2</strong>，所以 E 有 5 行、2 列，共 5 × 2 = 10 个可学习的数，也叫参数。左边的 ID 和词元是方便我们读表的标签。</p>
<h3 id="part-3">试一试 · one-hot 怎样选中一行？</h3>
<p>给每一行配一个开关。要取哪行，就把那行的开关设为 1，其余设为 0。把开关从上往下读，得到的这串数叫<strong>独热编码（one-hot）</strong>。试着点“玩球”，先猜猜 1 会移到哪里。</p>
<input type="radio" name="emb" id="emb-a" checked>
<input type="radio" name="emb" id="emb-b">
<input type="radio" name="emb" id="emb-c">
<div class="controls" role="group" aria-label="选择句子里的词元"><label for="emb-a">小狗</label><label for="emb-b">爱</label><label for="emb-c">玩球</label></div>
<div class="table-wrap emb-lookup"><table class="component-table"><caption>教学示例 · 中间两列数字组成嵌入表 E</caption>
<thead><tr><th scope="col">ID</th><th scope="col">词元</th><th scope="col">分量 1</th><th scope="col">分量 2</th><th scope="col">开关</th></tr></thead>
<tbody>
<tr><th scope="row">0</th><td>小猫</td><td>0.7</td><td>0.3</td><td>0</td></tr>
<tr class="emb-dog"><th scope="row">1</th><td>小狗</td><td>0.4</td><td>0.4</td><td><span>0</span><b>1</b></td></tr>
<tr class="emb-like"><th scope="row">2</th><td>爱</td><td>−0.1</td><td>0.8</td><td><span>0</span><b>1</b></td></tr>
<tr><th scope="row">3</th><td>睡觉</td><td>0.2</td><td>−0.4</td><td>0</td></tr>
<tr class="emb-play"><th scope="row">4</th><td>玩球</td><td>0.5</td><td>−0.3</td><td><span>0</span><b>1</b></td></tr>
</tbody></table></div>
<div class="panel panel-a"><p class="math">小狗 · ID 1 · 第 2 行<br>[0, <strong>1</strong>, 0, 0, 0] × E<br>= E[1] = <strong>[0.4, 0.4]</strong></p></div>
<div class="panel panel-b"><p class="math">爱 · ID 2 · 第 3 行<br>[0, 0, <strong>1</strong>, 0, 0] × E<br>= E[2] = <strong>[−0.1, 0.8]</strong></p></div>
<div class="panel panel-c"><p class="math">玩球 · ID 4 · 第 5 行<br>[0, 0, 0, 0, <strong>1</strong>] × E<br>= E[4] = <strong>[0.5, −0.3]</strong></p></div>
<p><strong>E 是整张嵌入矩阵（Embedding Matrix）</strong>，只包含上表“分量 1”和“分量 2”这两列，共 5 行 2 列。<strong>E[2] 是其中一行。</strong>比如选“爱”时，ID 从 0 开始数，编号 2 就是第 3 行。左边的 1 乘这一行的两个数，另外四行都乘 0，逐列相加就只留下 [−0.1, 0.8]。切换词元时，E 保持不变。</p>
<p class="def"><strong>为什么有 5 个开关，却只取出 2 个数？</strong>one-hot 需要为每个词元留一个位置，长度由词表大小 V 决定。嵌入向量的维度 d 由设计模型的人选择，通常比 V 小。训练会调整这 d 个数的值，开关仍由 ID 决定。</p>
<details><summary>把乘法展开 · 为什么乘一次就等于查一行？</summary>
<p>以“小狗”为例。先拿 5 个开关分别乘 E 第一列的 5 个数，再相加。换第二列做同样的事。</p>
<div class="math">分量 1<br>0 × 0.7 + <strong>1 × 0.4</strong> + 0 × (−0.1) + 0 × 0.2 + 0 × 0.5 = 0.4<br>分量 2<br>0 × 0.3 + <strong>1 × 0.4</strong> + 0 × 0.8 + 0 × (−0.4) + 0 × (−0.3) = 0.4</div>
<p>每一列只有选中行的数留下。形状也能对上，(1 × 5) 乘 (5 × 2) 得到 (1 × 2)。实际实现通常直接按 ID 取行，省去造出整串 0 再做乘法的工作。</p>
</details>
<details><summary>有了 one-hot，为什么还需要学向量？</summary>
<p>用<strong>点积</strong>比较两个向量，就是把对应位置的数相乘再加起来。“小猫”的开关是 [1, 0, 0, 0, 0]，“小狗”是 [0, 1, 0, 0, 0]。两个 1 没有对齐，所以点积是 0。把“小猫”换成“爱”，结果仍是 0。</p>
<p>任意两个不同词元的 one-hot 都有这个性质，叫作<strong>正交</strong>。它能区分身份，却给不出哪些词用法更接近的线索。可学习的向量允许不同词元在同一维上都有数值，训练就有机会调整它们的相对方向。</p>
</details>

<h2 id="sequence">2. 三个编号怎样变成一个矩阵？</h2>
<p>现在把整句“小狗爱玩球”送进来。按 <strong>[1, 2, 4]</strong> 的顺序各查一次，取出的向量从上到下排好。读下表时，左边是句子中的位置，右边两列才是模型拿到的数。</p>
<div class="table-wrap"><table class="component-table emb-sequence"><caption>输入矩阵 X · 每行对应一个位置</caption>
<thead><tr><th scope="col">位置</th><th scope="col">取哪行</th><th scope="col">分量 1</th><th scope="col">分量 2</th></tr></thead>
<tbody>
<tr><th scope="row">1 · 小狗</th><td>E[1]</td><td>0.4</td><td>0.4</td></tr>
<tr><th scope="row">2 · 爱</th><td>E[2]</td><td>−0.1</td><td>0.8</td></tr>
<tr><th scope="row">3 · 玩球</th><td>E[4]</td><td>0.5</td><td>−0.3</td></tr>
</tbody></table></div>
<p><strong>为什么 E 是 5 × 2，X 却是 3 × 2？</strong> E 为词表里的每一种词元留一行，形状是 V × d。X 为本次输入的每一个位置放一行，形状是 n × d。这里序列长度 n = 3，取出了 6 个数，模型仍然只有原来那张表的 10 个嵌入参数。</p>
<details><summary>先猜再看 · 换成“小狗爱小狗”，X 会少一行吗？</summary>
<p>仍有 3 行。编号变成 [1, 2, 1]，第 1 行和第 3 行都取 E[1]，都是 [0.4, 0.4]。同一行参数可以在一句话里用多次。</p>
<p>把 3 个 one-hot 也按顺序叠起来，就能一次写出整个查表过程，(3 × 5) 乘 (5 × 2) 得到 (3 × 2)。</p>
</details>

<h2 id="learning">3. 表里的数字是谁填的？</h2>
<p>从头训练时，嵌入表通常先填入小的随机数。模型用它们做预测，把预测和真实答案比较，得到衡量预测误差的<strong>损失</strong>。再沿着计算过程往回算，找出每个参数怎样影响损失，最后把参数调整一小步。</p>
<p>课件第 36–40 页换用一个有 6 个词的英文词表，演示读到 <strong>A</strong> 后预测 <strong>cute</strong>。看一遍这三组数字各自回答的问题。</p>
<div class="table-wrap"><table class="component-table"><caption>课件示例 · V = 6，d = 2</caption><thead><tr><th scope="col">问题</th><th scope="col">数值</th></tr></thead>
<tbody>
<tr><th scope="row">输入是哪个词？</th><td>[1, 0, 0, 0, 0, 0]</td></tr>
<tr><th scope="row">A 查到什么向量？</th><td>[0.2, 0.9]</td></tr>
<tr><th scope="row">下一个词可能是谁？</th><td>[0.2, <strong>0.4</strong>, 0.1, 0.1, 0.1, 0.1]</td></tr>
</tbody></table></div>
<p>中间的两个数经过另一张打分表和 softmax，才得到最后一行概率。目标词 cute 排在词表第 2 位，读出它的概率是 0.4。<strong>只知道 [0.2, 0.9] 还算不出 0.4</strong>，课件没有给出完整的打分权重。</p>
<p>为了学到词向量，先让模型练习预测词，这个练习叫<strong>代理任务</strong>。第 34 页介绍的 Word2Vec 有两个方向。CBOW 用周围的词猜中间的词，Skip-gram 用中间的词预测周围的词。这里用“猜下一个词”简化演示。</p>
<details><summary>选读 · 亲手更新一次“小狗”这一行</summary>
<p>回到中文表。把任务缩小到读完“小狗”后只在“爱”和“睡觉”之间选。为方便手算，固定打分规则，直接用第 1 个分量给“爱”打分，用第 2 个给“睡觉”打分。这是特意设计的练习。</p>
<ol>
<li>两个分数都是 0.4，经 <a href="basics.html#part-7">softmax</a> 得到 [0.5, 0.5]。这次正确答案是“爱”，目标是 [1, 0]。</li>
<li>用 softmax 配合交叉熵损失时，分数的梯度等于预测概率减目标。本例分数就是这一行的两个数，因此这一行的梯度为 [0.5, 0.5] − [1, 0] = [−0.5, 0.5]。</li>
<li>取学习率 0.2，按<a href="basics.html#part-11">梯度下降</a>更新。新行是 [0.4, 0.4] − 0.2 × [−0.5, 0.5] = <strong>[0.5, 0.3]</strong>。</li>
</ol>
<p>再算一次，“爱”的概率变为 exp(0.5) ÷ (exp(0.5) + exp(0.3)) ≈ 55.0%。ID 仍是 1。以后再查这张更新过的表，就会取到新向量。真实模型通常让许多分量一起参与打分，每一维很少有预先指定的含义。</p>
</details>

<h2 id="part-4">4. 怎样看出两个向量的方向接近？</h2>
<p>第 33 页用 teddy bear、soft 和 book 示意从独热编码到可学习向量的变化。下面沿用<a href="background.html#cosine">前置动机</a>里的另一张三维教学表，用“可爱”举例。这里的数是为比较方向手工设定的。</p>
<div class="table-wrap"><table class="component-table"><caption>另一个例子 · V = 5，d = 3</caption>
<thead><tr><th scope="col">词元</th><th scope="col">第 1 维</th><th scope="col">第 2 维</th><th scope="col">第 3 维</th></tr></thead><tbody>
<tr><th scope="row">泰迪熊</th><td>0.9</td><td>0.8</td><td>−0.2</td></tr>
<tr><th scope="row">可爱</th><td>0.7</td><td>0.9</td><td>−0.1</td></tr>
<tr><th scope="row">阅读</th><td>−0.3</td><td>0.1</td><td>0.8</td></tr>
<tr><th scope="row">书</th><td>−0.2</td><td>0.2</td><td>0.7</td></tr>
<tr><th scope="row">.</th><td>0.0</td><td>−0.4</td><td>0.1</td></tr>
</tbody></table></div>
<p>把每个向量想成一支从原点出发的箭头。要比较两支箭头的方向，可以算<strong>余弦相似度</strong>。先算两支箭头各有多长，再看怎样用这两个长度消除长短对点积的影响。</p>
<h4 id="vector-length">根号里的 1.49、1.31 和 0.74 从哪里来？</h4>
<p>沿着表格<strong>横着读一行</strong>。把这一行的每个数和自己相乘，再加起来，得到长度的平方。像用勾股定理求斜边一样，最后开平方才得到长度。三维向量 [x, y, z] 的长度就是 √(x² + y² + z²)。</p>
<div class="math"><strong>泰迪熊</strong>　[0.9, 0.8, −0.2]<br>长度的平方 = 0.9² + 0.8² + (−0.2)²<br>= 0.81 + 0.64 + 0.04 = 1.49<br>长度 = <strong>√1.49 ≈ 1.2207</strong></div>
<p>最后一项是 (−0.2) × (−0.2) = 0.04。负数和自己相乘，结果为正。对另外两行做同样的计算。</p>
<div class="math"><strong>可爱</strong>　[0.7, 0.9, −0.1]<br>0.7² + 0.9² + (−0.1)² = 0.49 + 0.81 + 0.01 = 1.31<br>长度 = <strong>√1.31 ≈ 1.1446</strong><br><br><strong>阅读</strong>　[−0.3, 0.1, 0.8]<br>(−0.3)² + 0.1² + 0.8² = 0.09 + 0.01 + 0.64 = 0.74<br>长度 = <strong>√0.74 ≈ 0.8602</strong></div>
<h4>为什么分母要把两个长度相乘？</h4>
<p>如果把“泰迪熊”的箭头拉长一倍，方向没变，点积却会翻倍。为了只比较方向，可以先把两个非零向量各自除以自己的长度，让它们都变成长度为 1 的箭头，再算点积。每一对分量相乘时都带着这两个除数，所以合起来就是<strong>原来的点积 ÷（第一个向量的长度 × 第二个向量的长度）</strong>。</p>
<div class="math"><strong>泰迪熊与可爱</strong><br>点积 = 0.9 × 0.7 + 0.8 × 0.9 + (−0.2) × (−0.1) = 1.37<br>长度之积 = √1.49 × √1.31 ≈ 1.3971<br>余弦相似度 ≈ 1.37 ÷ 1.3971 ≈ <strong>0.981</strong><br><br><strong>泰迪熊与阅读</strong><br>点积 = 0.9 × (−0.3) + 0.8 × 0.1 + (−0.2) × 0.8 = −0.35<br>长度之积 = √1.49 × √0.74 ≈ 1.0500<br>余弦相似度 ≈ −0.35 ÷ 1.0500 ≈ <strong>−0.333</strong></div>
<p>两次都在和“泰迪熊”比较，所以分母里都有 √1.49。两个长度都为正，第二次结果的负号来自点积。</p>
<p>在这张表里，“泰迪熊”和“可爱”的方向更接近。它们可以常常搭配使用，却不能在句子里随意互换。相似度也不能当成下一个词的概率。</p>

<h2 id="part-5">5. 同一个词有两种意思，查哪一行？</h2>
<p>假设下面两句中的 <code>bank</code> 被分成同一个 ID，使用同一份模型参数。只读到这个词为止，试着找出帮助你判断词义的线索。</p>
<div class="table-wrap"><table class="component-table"><thead><tr><th scope="col">已读到的文字</th><th scope="col">查表结果</th><th scope="col">可能的含义</th></tr></thead><tbody>
<tr><td lang="en">I deposited cash at the <strong>bank</strong></td><td>同一行</td><td>银行</td></tr>
<tr><td lang="en">We sat on the river <strong>bank</strong></td><td>同一行</td><td>河岸</td></tr>
</tbody></table></div>
<p>单看编号，两次取出的<strong>初始嵌入</strong>完全相同。经过能结合前文的网络层后，这个位置可以分别利用 deposited cash 和 river 的信息，得到不同的<strong>上下文表示</strong>。第 104 页的编码器图展示了从加入位置信息到结合上下文的过程。</p>
<p><strong>回到“小狗爱小狗”。</strong>两次“小狗”查到同一行，但所在位置和能读到的前文不同，后续表示也可能不同。下一节继续看<a href="neural-nets.html#part-2">Word2Vec 如何学习向量，以及网络如何处理顺序</a>。</p>
<p class="source">第一讲 PDF 第 33 页比较两种词元表示，第 34–44 页讲 Word2Vec，第 104 页展示上下文表示，封面计为第 1 页。中文查表、矩阵乘法、两选一更新、三维相似度和 bank 例句为教学补充，未使用真实模型输出。</p>
</section>
