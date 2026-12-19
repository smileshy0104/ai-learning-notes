---
slug: neural-nets
title: "Word2Vec、RNN 与 LSTM"
collection: cme295
lecture: 1
description: "换一换“我爱你”的词序，跟着 RNN 逐字算状态，再看 LSTM 的三个门和翻译时的注意力怎样传递信息。"
order: 60
kind: lesson
status: published
tags: ["RNN","LSTM","Word2Vec"]
---

<section id="neural-nets">
<div class="tag">第一讲 · Word2Vec / RNN / LSTM / 早期注意力 · PDF 第 34–55 页</div>

<p><strong>“我爱你”和“你爱我”用了同样三个字，谁爱谁却变了。模型怎么看出区别？</strong>假设每个字都是一个词元。按<a href="embedding.html#sequence">上一节的查表方法</a>，两句话取出的三行向量相同，排列顺序不同。如果直接把三行相加，两句话的结果就完全一样了。</p>
<p>这一节先看 Word2Vec 怎样学到每一行，再让 RNN 按顺序读这些行。读得越长，越需要决定哪些信息值得留下。LSTM 给了模型控制记忆的办法，翻译中的注意力又让模型能回头查阅原文。</p>

<h2 id="part-2">1. Word2Vec 怎样从一句话里学到词向量？</h2>
<p><strong>上一节我们按编号查表。现在倒过来问，表里那一行数是谁填的？</strong>Word2Vec 先给每个词一行起始值，通常是小的随机数。然后让模型用这些数猜词，根据猜得怎么样来调整表里的数。原文提供了猜词的答案，所以我们只需要给它句子，不用先替每个词写好向量。</p>
<p>先只看一种练习，叫 <strong>Skip-gram</strong>。用课件第 34 页的句子，选中 <strong>teddy</strong>，左右各看一个词。这个范围叫<strong>上下文窗口</strong>。</p>
<div class="math" lang="en">A　cute　<strong>[teddy]</strong>　bear　is　reading</div>
<p><strong>第一步，从原文出两道题。</strong>我们能看到整句，出题时只给模型看中心词。左右两个邻居各当一次答案。</p>
<div class="table-wrap"><table class="component-table"><thead><tr><th scope="col">训练样本</th><th scope="col">模型看到</th><th scope="col">用来评分的答案</th></tr></thead><tbody>
<tr><th scope="row">第 1 题</th><td>teddy</td><td>cute</td></tr>
<tr><th scope="row">第 2 题</th><td>teddy</td><td>bear</td></tr>
</tbody></table></div>
<p>两题给模型的输入完全一样，它也会给出同一组概率。第一题看它给 cute 分了多少，第二题看它给 bear 分了多少。<strong>给这两个邻居都多分一点概率，两题的表现就能一起改善。</strong></p>
<p><strong>第二步，让词向量参与猜词。</strong>还记得<a href="embedding.html#part-3">嵌入表 E</a> 吗？这里把它记作 W₁。先从 W₁ 取出 teddy 那一行，再用另一张表 W₂ 给所有候选词打分。<a href="basics.html#part-7">softmax</a> 把分数换成概率。</p>
<p><strong>第三步，改完这一行，再猜一次。</strong>下面是补充手算，词表只用句中的 6 个词。为了单独看到词向量的作用，先固定打分表，只调整 teddy 的两个数。把这两题放在同一批里，按平均损失更新一次。</p>
<div class="table-wrap"><table class="component-table"><caption>教学示例 · 更新前后共用打分表 W₂</caption><thead><tr><th scope="col">观察什么</th><th scope="col">更新前</th><th scope="col">更新后</th></tr></thead><tbody>
<tr class="selected"><th scope="row">W₁ 里 teddy 那一行</th><td>[0, 0]</td><td>[0.2, 0.2]</td></tr>
<tr><th scope="row">猜 cute 的概率</th><td>16.7%</td><td>19.0%</td></tr>
<tr><th scope="row">猜 bear 的概率</th><td>16.7%</td><td>19.0%</td></tr>
<tr><th scope="row">平均损失</th><td>1.792</td><td>1.663</td></tr>
</tbody></table></div>
<p><strong>这次学到的东西存在哪里？</strong>下次再查 teddy，取到的就是 [0.2, 0.2]。训练时这两个数还会继续变。两道题只给了一次调整的机会，要学到一个词在不同场合的用法，还得在大量句子里反复练习。</p>
<details id="word2vec-update"><summary>手算 · 原文没写 0.2，模型怎么把两个 0 都调成了 0.2？</summary>
<p>把 teddy 的两个数记作 [x, y]。这里特意让 x 给 cute 打分，y 给 bear 打分，其他四个词都得 0 分。真实训练中通常也会学习 W₂，多个分量一起影响一个分数。</p>
<div class="math">词表顺序　A、cute、teddy、bear、is、reading<br>打分结果　[0, x, 0, y, 0, 0]<br>形状　(1, 2) × (2, 6) → (1, 6)</div>
<p>起点取 [0, 0]，六个分数都为 0，概率就各占 1/6。两题里，cute 当了一次答案，占 1/2，bear 也占 1/2。对照<a href="basics.html#batch-feedback">两条样本的平均梯度</a>，这里每个分数的梯度等于预测概率减去它当答案的比例。</p>
<div class="math">x 的梯度 = 1/6 − 1/2 = −1/3<br>y 的梯度 = 1/6 − 1/2 = −1/3<br>选学习率 0.6，两项都这样更新<br>新值 = 0 − 0.6 × (−1/3) = 0.2</div>
<p>再做一次 softmax。现在有两个分数是 0.2，另外四个仍为 0。两个邻居各自的概率相同，所以两道题的损失也相同。</p>
<div class="math">更新前　1/6 ≈ 16.7%<br>更新后　exp(0.2) ÷ (2 × exp(0.2) + 4 × exp(0)) ≈ 19.0%<br>平均损失　−ln(1/6) ≈ 1.792 → −ln(0.189576…) ≈ 1.663</div>
<p>0.2 取决于这次的起点、打分规则和学习率。换一套设置，学到的数也会不同。</p>
</details>
<details><summary>试一试 · 把中心词移到 bear，可以出哪两道题？</summary>
<p>看 <strong>teddy [bear] is</strong>。两道题分别是 bear → teddy 和 bear → is。这次从 W₁ 取出并调整的是 bear 那一行。刚才 bear 当答案，现在它当输入。</p>
</details>
<p><strong>为什么用法相似的词，向量也可能接近？</strong>例如“我 喜欢 苹果”和“我 喜欢 梨”里，苹果和梨都要预测邻居“喜欢”。它们共用同一张打分表。如果在许多句子里还遇到相似的邻居，就会反复收到相似的调整信号。反义词也可能有相似的邻居，所以向量接近不能证明词义相同。</p>
<p>这样借猜词练习来学向量，叫作<strong>代理任务</strong>。第 34 页还介绍了另一种出题方式 CBOW。对照同一段原文，看看已知和待猜的词怎样交换位置。</p>
<div class="table-wrap"><table class="component-table"><caption>第 34 页的两种预测方向 · 窗口为教学设定</caption>
<thead><tr><th scope="col">方法</th><th scope="col">给模型看</th><th scope="col">让模型猜</th></tr></thead><tbody>
<tr><th scope="row">CBOW<br>连续词袋</th><td>cute 和 bear</td><td>中间的 teddy</td></tr>
<tr><th scope="row">Skip-gram</th><td>中间的 teddy</td><td>分别猜 cute、bear</td></tr>
</tbody></table></div>
<p>CBOW 把周围词的向量相加或取平均，交换左右位置不会改变结果，这就是“词袋”的含义。</p>

<h3 id="part-3">从 A 到 cute，中间经过哪几步？</h3>
<p>现在回到课件第 35–40 页，另看一道题。课件只用右边的邻居，给模型看 A，让它猜 cute。这里换了输入和打分权重。六个词的顺序仍是 <strong>A、cute、teddy、bear、is、reading</strong>，暂不计句点。V = 6 表示有 6 个候选词，d = 2 表示每个词用 2 个数表示。</p>
<div class="net-flow" aria-label="从输入到预测的计算顺序">
<div><strong>输入 · A 的 one-hot</strong><span>[1, 0, 0, 0, 0, 0]</span></div>
<small>↓　查嵌入表 W₁（6 × 2）</small>
<div><strong>隐藏层 · A 的词向量</strong><span>[0.2, 0.9]</span></div>
<small>↓　乘打分表 W₂（2 × 6），再做 softmax</small>
<div><strong>输出 · 6 个候选词的概率</strong><span>[0.2, <b>0.4</b>, 0.1, 0.1, 0.1, 0.1]</span></div>
</div>
<p>中间这行叫<strong>隐藏层</strong>，因为训练样本给了输入和目标，却没告诉模型中间的两个数应该是多少。这里用行向量计算，先由 1 × 6 变成 1 × 2，再回到 1 × 6。课件给出了概率，未列出完整的 W₂，仅凭 [0.2, 0.9] 无法反推出这些概率。</p>

<h3 id="part-4">目标词已经排第一，为什么还有损失？</h3>
<p>正确答案 cute 排在词表第 2 位，目标是 [0, 1, 0, 0, 0, 0]。它在课件里得分最高，却只分到了 40% 的概率。<a href="basics.html#part-8">交叉熵损失</a>还会看模型给正确答案分了多少概率。切换下面两种预测，看看排名不变时损失怎么变。</p>
<div class="switch net-demo">
<input type="radio" name="w2v" id="w2v-1" checked>
<input type="radio" name="w2v" id="w2v-2">
<div class="controls" role="group" aria-label="比较两种预测"><label for="w2v-1">课件 · 40%</label><label for="w2v-2">假设 · 76%</label></div>
<div class="panel panel-w2v1">
<div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:40%"></div></div><span>40%</span></div>
<div class="barrow"><span>其余合计</span><div class="track"><div class="fill" style="width:60%"></div></div><span>60%</span></div>
<p class="math">损失 = −ln(0.40) ≈ <strong>0.916</strong></p>
</div>
<div class="panel panel-w2v2">
<div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:76%"></div></div><span>76%</span></div>
<div class="barrow"><span>其余合计</span><div class="track"><div class="fill" style="width:24%"></div></div><span>24%</span></div>
<p class="math">损失 = −ln(0.76) ≈ <strong>0.274</strong></p>
</div>
</div>
<p>ln 表示自然对数。正确词的概率越接近 1，损失就越接近 0。第二种预测是为了比较而设的假设值。第 41 页已经换成输入 cute，不能拿它当作输入 A 更新后的结果。</p>
<h3 id="part-5">模型怎样改动这两张表？</h3>
<p>即使猜对了，损失仍能给出调整的方向。<a href="basics.html#part-10">反向传播</a>沿着上图从下往上算，求出打分表 W₂ 和嵌入表 W₁ 中每个参数对损失的影响。这里两张表分开，输入端只查了 A，所以这条样本通过查表传回的梯度只落在 W₁ 的 A 那一行。更新之后再读 A，就能取到调整后的向量。</p>
<h3 id="part-6">如果再读一次同一个词呢？</h3>
<p>训练完成、参数固定以后，单独查 Word2Vec 的表，任何句子中的同一个词都取回同一行。这叫<strong>静态词向量</strong>。想让模型读到“爱”时还知道前面是“我”还是“你”，就得把前一步的信息带过来。</p>

<h2 id="part-7">2. RNN 怎样记住刚才读了什么？</h2>
<p><strong>循环神经网络（Recurrent Neural Network，RNN）</strong>每次读一个位置。它把这一步算出的一组数传给下一步，这组数叫<strong>隐藏状态</strong>。每读一个词都重复使用同一套计算规则，所以叫“循环”。</p>
<div class="net-chain" aria-label="读我、爱、你三个位置，状态依次传递"><div>我<strong>h₁</strong></div><span>→</span><div>爱<strong>h₂</strong></div><span>→</span><div>你<strong>h₃</strong></div></div>
<p>图里的箭头表示把状态传给下一步。第 t 步接收两份输入，分别是当前词向量 xₜ 和上一步传来的 hₜ₋₁，再算出新状态 hₜ。第 46–50 页把这样的循环沿时间展开，每一步还可以根据新状态预测下一个词。</p>
<div class="math">hₜ = f(hₜ₋₁, xₜ)<br>新状态 = 用同一条规则处理旧状态和当前输入</div>
<p>先把向量缩到只剩一个数。设“我”对应 1，“爱”对应 0，“你”对应 −1，初始状态 h₀ = 0。每步把旧状态乘 0.5，再加上当前输入，最后用 <strong>tanh（双曲正切）</strong>把结果压到 −1 和 1 之间。正负号只是教学设定。</p>
<div class="math">hₜ = tanh(0.5 × hₜ₋₁ + xₜ)</div>
<p><strong>试着交换主语和宾语。</strong>先盯住中间的“爱”。它两次的输入都是 0，为什么读完它以后，状态会不一样？</p>
<div class="switch net-demo">
<input type="radio" name="rnn" id="rnn-forward" checked>
<input type="radio" name="rnn" id="rnn-reverse">
<div class="controls" role="group" aria-label="切换词序"><label for="rnn-forward">我爱你</label><label for="rnn-reverse">你爱我</label></div>
<div class="panel">
<div class="net-chain"><div>我 · 1<strong>0.762</strong></div><span>→</span><div>爱 · 0<strong>0.363</strong></div><span>→</span><div>你 · −1<strong>−0.674</strong></div></div>
<div class="math">h₁ = tanh(0.5 × 0 + 1) ≈ 0.762<br>h₂ = tanh(0.5 × h₁ + 0) ≈ 0.363<br>h₃ = tanh(0.5 × h₂ − 1) ≈ −0.674</div>
</div>
<div class="panel">
<div class="net-chain"><div>你 · −1<strong>−0.762</strong></div><span>→</span><div>爱 · 0<strong>−0.363</strong></div><span>→</span><div>我 · 1<strong>0.674</strong></div></div>
<div class="math">h₁ = tanh(0.5 × 0 − 1) ≈ −0.762<br>h₂ = tanh(0.5 × h₁ + 0) ≈ −0.363<br>h₃ = tanh(0.5 × h₂ + 1) ≈ 0.674</div>
</div>
</div>
<p>“爱”查到的向量相同，但收到的 h₁ 不同，于是 h₂ 也不同。这里能看出词序影响状态，单凭这些数还不能断定模型理解了谁爱谁。手算时保留中间值的精度，最后再按图中位数四舍五入。</p>
<details><summary>选读 · 如果每个词有多个分量，形状怎么对齐？</summary>
<p>用行向量，假设词向量是 1 × 2，隐藏状态是 1 × 3。两者长度不同，先各乘一张表。输入乘 2 × 3 的表，旧状态乘 3 × 3 的表，结果都是 1 × 3。把它们和一行 1 × 3 的偏置相加，再对每个分量做 tanh。</p>
<div class="math">hₜ = tanh(xₜ Wₓ + hₜ₋₁ Wₕ + b)</div>
<p>Wₓ、Wₕ 和偏置 b 在各步共用。这样句子变长时，只需多算几步，无须为每个新位置准备新的权重。</p>
</details>
<details><summary>第 51 页的任务，分别在哪一步取结果？</summary>
<ul><li><strong>整句分类</strong>可以读到最后，再用最终状态判断一条评论的情感。</li><li><strong>序列标注</strong>在每一步给当前位置一个标签，例如标出人名或地名。</li><li><strong>生成</strong>可以每步预测下一个词。翻译还要先读源句，再逐步生成译文，两边长度可以不同。</li></ul>
</details>
<h3 id="distance">隔了很多步，最早的线索还在吗？</h3>
<p>想象先读到“我把钥匙放进蓝盒子”，过了几段话才问“钥匙在哪个盒子里”。“蓝”这条线索要穿过许多次状态更新。当前状态可能已经丢失它。训练时，从最后的问题传回到早期位置的信号也可能越来越小，这叫<a href="basics.html#part-14">梯度消失</a>。</p>
<p>只看上面的单数值例子，每一步的旧状态先乘 0.5，tanh 的斜率又不超过 1。连续传回 10 步后，这条路径上的梯度大小至多剩下 0.5¹⁰ ≈ 0.00098 倍。这是本例的上界，其他权重也可能让梯度变大。</p>

<h2 id="part-8">3. LSTM 怎样决定留多少、写多少、读多少？</h2>
<p>第 52 页介绍的<strong>长短期记忆网络（Long Short-Term Memory，LSTM）</strong>是 RNN 的一种，最早于 1997 年提出。它每步传递两组数。<strong>细胞状态 c</strong>保存可以延续到下一步的内容，<strong>隐藏状态 h</strong>是本步提供给后续计算的表示。两者都传到下一步。</p>
<p>可以把“门”想成可调的阀门。常见 LSTM 会根据当前输入和上一步隐藏状态，为每个分量算出介于 0 和 1 之间的门值。数值越接近 1，允许通过的部分越多。</p>
<div class="table-wrap"><table class="component-table"><thead><tr><th scope="col">门</th><th scope="col">控制什么</th><th scope="col">接近 1 时</th></tr></thead><tbody>
<tr><th scope="row">遗忘门 f</th><td>旧内容保留多少</td><td>大多留下</td></tr>
<tr><th scope="row">输入门 i</th><td>候选内容写入多少</td><td>大多写入</td></tr>
<tr><th scope="row">输出门 o</th><td>本步向外提供多少</td><td>大多可见</td></tr>
</tbody></table></div>
<p>候选内容 g 是网络建议写进来的新信息。只看一个分量，第一步把“留下的旧内容”和“写入的新内容”相加，第二步决定向外提供多少。</p>
<div class="net-flow">
<div><strong>更新细胞状态</strong><span>cₜ = f × cₜ₋₁ + i × g</span></div>
<small>↓　先用 tanh 压缩，再经过输出门</small>
<div><strong>得到隐藏状态</strong><span>hₜ = o × tanh(cₜ)</span></div>
</div>
<p>假设旧内容是 0.8，候选内容是 0.4，输入门固定为 0.25，每次都写入 0.25 × 0.4 = 0.1。先看基准，再分别改一个门。<strong>哪种操作会让 h 变小，却保住 c？</strong></p>
<div class="switch net-demo">
<input type="radio" name="lstm" id="lstm-base" checked>
<input type="radio" name="lstm" id="lstm-forget">
<input type="radio" name="lstm" id="lstm-output">
<div class="controls" role="group" aria-label="比较三个门值设定"><label for="lstm-base">基准</label><label for="lstm-forget">少留旧内容</label><label for="lstm-output">少向外输出</label></div>
<div class="panel">
<div class="math">f = 0.9　i = 0.25　o = 0.8<br>cₜ = 0.9 × 0.8 + 0.1 = <strong>0.82</strong><br>hₜ = 0.8 × tanh(0.82) ≈ <strong>0.540</strong></div>
<p>旧内容保留了 0.72，再加上新写入的 0.1。三个门分别控制不同操作，无须加起来等于 1。</p>
</div>
<div class="panel">
<div class="math">f = 0.1　i = 0.25　o = 0.8<br>cₜ = 0.1 × 0.8 + 0.1 = <strong>0.18</strong><br>hₜ = 0.8 × tanh(0.18) ≈ <strong>0.142</strong></div>
<p>只调小遗忘门，旧内容只留下 0.08。细胞状态和隐藏状态都变了。注意遗忘门的数值表示保留比例。</p>
</div>
<div class="panel">
<div class="math">f = 0.9　i = 0.25　o = 0.1<br>cₜ = 0.9 × 0.8 + 0.1 = <strong>0.82</strong><br>hₜ = 0.1 × tanh(0.82) ≈ <strong>0.068</strong></div>
<p>只调小输出门，本步的 c 仍是 0.82，h 却变小了。当前少用一条线索，也可以让它继续留在细胞状态里。</p>
</div>
</div>
<details><summary>实际使用时，谁来调这些门？</summary>
<p>练习里我们手动选门值，方便观察结果。常见 LSTM 把当前输入和上一步的 h 拼起来，各个门用各自学到的权重打分，再用 sigmoid 函数把分数变成开关的大小。分数为 0 时，门值为 0.5。分数越大，门就开得越大。权重在训练中学习，门值随输入逐步变化。</p>
</details>
<p>当遗忘门接近 1、写入很少时，旧内容可以沿着 c 传过许多步，梯度也有一条较容易通过的路径。LSTM 仍可能忘记信息。它和普通 RNN 都需要等前一步的状态才能完成下一步，但不同样本和一步内的矩阵运算可以并行。</p>

<h2 id="part-9">4. 翻译到一半，能回头看原文吗？</h2>
<p>第 54–55 页介绍 Bahdanau 等人在 2014 年提出的翻译注意力。负责读原文的网络叫<strong>编码器</strong>，负责写译文的网络叫<strong>解码器</strong>。早期一些模型只把整句压成一份固定长度的表示交给解码器。句子越长，细节越难保留。</p>
<p>可以把编码器每一步的状态都留下。解码器每写一个词，先根据当前需要给各个源位置打分，再用 softmax 转成权重，最后把各位置的信息按权重相加。得到的这组数叫<strong>上下文向量</strong>。</p>
<p>课件把源句画成 5 个位置，其中 teddy bear 合在一个框里。法语译文是 <span lang="fr">Un ours en peluche mignon lit</span>。切换要生成的词，看看哪一行权重最大。下图权重为教学假设。</p>
<div class="switch net-demo">
<input type="radio" name="align" id="align-cute" checked>
<input type="radio" name="align" id="align-read">
<div class="controls" role="group" aria-label="切换法语目标词"><label for="align-cute">mignon · 可爱的</label><label for="align-read">lit · 在读</label></div>
<div class="panel">
<div class="barrow"><span>A</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div>
<div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:70%"></div></div><span>70%</span></div>
<div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div>
<div class="barrow"><span>is</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div>
<div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div>
<p>生成 mignon 时，cute 的权重最大。英文形容词在熊的前面，法语形容词却可以放到后面。</p>
</div>
<div class="panel">
<div class="barrow"><span>A</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div>
<div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div>
<div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div>
<div class="barrow"><span>is</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div>
<div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:70%"></div></div><span>70%</span></div>
<p>轮到 lit，reading 的权重最大。这里的 70% 表示读取这个源位置时分配的权重，不能用它判断译出 lit 的概率。</p>
</div>
</div>
<details><summary>手算一次 · 权重怎样变成上下文向量？</summary>
<p>只看各位置的同一个分量，按源句顺序假设它们是 [0.2, 0.8, 0.4, 0.2, −0.6]。两次都用这组数，改变的只有权重。</p>
<div class="math">mignon<br>0.05 × 0.2 + 0.70 × 0.8 + 0.10 × 0.4 + 0.05 × 0.2 + 0.10 × (−0.6) = 0.56<br>lit<br>0.05 × 0.2 + 0.05 × 0.8 + 0.10 × 0.4 + 0.10 × 0.2 + 0.70 × (−0.6) = −0.31</div>
<p>对每个分量都这样做。如果每个源状态有 d 个数，一行 1 × 5 的权重乘 5 × d 的状态矩阵，就得到 1 × d 的上下文向量。</p>
</details>
<p>这里是译文一侧去读原文一侧，属于<strong>交叉注意力</strong>。如果让原句里的每个位置也去读取同一句里的其他位置，就进入了下一节的<a href="attention.html#part-2">自注意力</a>。</p>

<h2 id="recap">回顾 · 读到“爱”时能用到什么？</h2>
<div class="table-wrap"><table class="component-table"><caption>结合第 53 页的方法对比</caption><thead><tr><th scope="col">方法</th><th scope="col">可以利用的信息</th></tr></thead><tbody>
<tr><th scope="row">静态查表</th><td>两次“爱”取回同一行</td></tr>
<tr><th scope="row">普通 RNN</th><td>当前向量和上一步的 h</td></tr>
<tr><th scope="row">LSTM</th><td>当前向量、上一步的 h 和 c</td></tr>
<tr><th scope="row">翻译注意力</th><td>写译文时还可按需读取各个源位置</td></tr>
</tbody></table></div>
<h3 id="part-10">选读 · Word2Vec 训练完保留什么？</h3>
<p>如果下游任务只需要静态词向量，常见做法是保存输入嵌入表 W₁。上面单词输入的例子里，取出这一行就得到了隐藏向量。如果还要继续做原来的预测，就需要保留相应的输出权重。</p>
<h3 id="part-11">选读 · 负采样为什么可以少算一些？</h3>
<p>完整 softmax 要给词表里的每个候选打分。Skip-gram 的<strong>负采样</strong>换了一个训练问题。用真实窗口里的 (teddy, bear) 作正例，再从噪声分布里抽取词，假设得到 (teddy, apple) 和 (teddy, train) 两个负例。模型对这 3 对分别打分，学习区分语料中的配对和抽样构造的配对。</p>
<p>抽到的词也可能恰好和 teddy 有关。负样本的标签来自抽样过程。这些独立的二分类分数没有在整个词表上归一化，不能直接当成完整的下一词概率。</p>
<details><summary>还有哪些办法可以学静态词向量？</summary>
<p><strong>GloVe</strong> 汇总语料里词对共同出现的次数，用向量点积加偏置去拟合共现次数的对数。<strong>fastText</strong> 还利用连续的字符片段，让拼写相近的词能共享部分信息，也有机会表示没见过的词。两者的常用静态词向量都不会随当前句子自动改变。</p>
</details>
<p class="source">第一讲 PDF 第 34–44 页讲 Word2Vec，第 45–51 页讲 RNN，第 52 页介绍 LSTM，第 53 页对比方法，第 54–55 页讲翻译注意力，封面计为第 1 页。76% 对照、中文递推、门值和翻译权重均为教学构造。负采样、GloVe 与 fastText 为补充阅读。</p>
</section>
