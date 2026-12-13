---
slug: end-to-end
title: "端到端翻译示例"
collection: cme295
lecture: 1
description: "写到 Un ours en peluche 时，模型还能看见 cute 吗？切换七轮解码，跟着一个词从英语输入走到法语预测和训练损失。"
order: 110
kind: lesson
status: published
tags: ["翻译","End-to-end"]
---

<section id="end-to-end">
<div class="tag">Lecture 1 · 端到端翻译 · PDF 第 79–115 页</div>
<div class="intro-example">
<div><span>英文原文</span><span lang="en">A <strong>cute</strong> <u>teddy bear</u> is reading.</span></div>
<div><span>法语译文</span><span lang="fr">Un <u>ours en peluche</u> <strong>mignon</strong> lit.</span></div>
</div>
<p>两句都在说“一只可爱的泰迪熊正在读书”。请先看“可爱的”：英文的 <strong>cute</strong> 在下划线前面，法文的 <strong>mignon</strong> 却在后面。写到 <em>Un ours en peluche</em> 时，模型怎么知道还有一个形容词要写？</p>
<p>把英文想成摊在桌上的原稿，把法文想成正在写的译稿。<strong>编码器读完整份原稿，解码器每写一个 token 都可以重读原稿。</strong>“端到端”指的是从输入原文到输出译文，模型一起学习这些步骤，不需要人提前规定哪个词要搬到哪里。</p>

<h2 id="part-2">1. 先数格子：英文到底有几个输入位置？</h2>
<p>一个格子代表一个处理单位（token）。这里把 <em>teddy bear</em> 合成一格，句号单独一格。<code>[BOS]</code> 标记开始，<code>[EOS]</code> 标记结束。切换两种画法，观察从 0 开始编号的 <em>cute</em> 移到了哪里。</p>
<div class="switch net-demo">
<input type="radio" name="boundary" id="source-seven" checked><input type="radio" name="boundary" id="source-eight">
<div class="controls" role="group" aria-label="选择英文输入的边界"><label for="source-seven">本站算例 · 7 格</label><label for="source-eight">课件原图 · 8 格</label></div>
<div class="panel">
<div class="flow"><span class="chip">A</span><span class="chip">cute</span><span class="chip">teddy bear</span><span class="chip">is</span><span class="chip">reading</span><span class="chip">.</span><span class="chip">[EOS]</span></div>
<p>英文省略起始标记。A 在位置 0，<strong>cute 在位置 1</strong>。编码器接收 7 行。</p>
</div>
<div class="panel">
<div class="flow"><span class="chip">[BOS]</span><span class="chip">A</span><span class="chip">cute</span><span class="chip">teddy bear</span><span class="chip">is</span><span class="chip">reading</span><span class="chip">.</span><span class="chip">[EOS]</span></div>
<p>PDF 第 82、87、93 页把起始标记也画进输入。A 在位置 1，<strong>cute 在位置 2</strong>。编码器接收 8 行。</p>
</div>
</div>
<p>下文固定用 <strong>m = 7</strong>，m 表示英文输入长度。法语端仍用 <code>[BOS]</code> 开头。PDF 第 114 页把 <em>ours en peluche</em> 画成一格；为了看清逐次生成，这里拆成 3 格。具体怎么切由<a href="tokens.html#token-ids">分词器</a>决定。</p>

<h2 id="part-3">2. 把 cute 换成一行数字</h2>
<p><strong>ID 回答“是哪一个词元”，位置回答“这次排在哪里”。</strong>假设 cute 的词表编号是 7，用它去嵌入表里取一行。这里每行只有 4 个数，即向量宽度 d = 4。再把位置 1 的<a href="components.html#part-2">位置编码</a>加上去。</p>
<div class="net-flow">
<div>查 ID 7 得到嵌入<span>[0.5, 0.3, −0.2, 0.1]</span></div>
<small>＋ 位置 1 · [0.84, 0.54, 0.01, 1.00]</small>
<div>送入编码器的 cute<span><b>[1.34, 0.84, −0.19, 1.10]</b></span></div>
</div>
<p>只把同一列的数相加。例如第 1 列是 0.50 + 0.84 ≈ 1.34。每行仍是 4 个数，7 行叠起来就是 <strong>7 × 4</strong> 的输入矩阵。</p>
<details><summary>展开核算：7 行完整向量，以及加回 [BOS] 的影响</summary>
<p>教学用 ID 和嵌入，嵌入已含所需缩放。位置 p 的编码是 [sin(p), cos(p), sin(p/100), cos(p/100)]，角度用弧度。先用未舍入的数计算，再显示到小数点后 2 位。</p>
<div class="table-wrap"><table class="component-table"><caption>每格从上往下读：嵌入、位置编码、相加结果</caption><thead><tr><th>位置</th><th>Token<br>ID</th><th>向量运算</th></tr></thead><tbody>
<tr><th>0</th><td>A<br>31</td><td>[0.20, −0.10, 0.40, 0.00]<br>+ [0.00, 1.00, 0.00, 1.00]<br><strong>= [0.20, 0.90, 0.40, 1.00]</strong></td></tr>
<tr><th>1</th><td>cute<br>7</td><td>[0.50, 0.30, −0.20, 0.10]<br>+ [0.84, 0.54, 0.01, 1.00]<br><strong>= [1.34, 0.84, −0.19, 1.10]</strong></td></tr>
<tr><th>2</th><td>teddy bear<br>412</td><td>[0.60, 0.20, 0.10, −0.30]<br>+ [0.91, −0.42, 0.02, 1.00]<br><strong>= [1.51, −0.22, 0.12, 0.70]</strong></td></tr>
<tr><th>3</th><td>is<br>9</td><td>[0.10, 0.40, 0.30, 0.20]<br>+ [0.14, −0.99, 0.03, 1.00]<br><strong>= [0.24, −0.59, 0.33, 1.20]</strong></td></tr>
<tr><th>4</th><td>reading<br>88</td><td>[0.30, −0.20, 0.60, 0.40]<br>+ [−0.76, −0.65, 0.04, 1.00]<br><strong>= [−0.46, −0.85, 0.64, 1.40]</strong></td></tr>
<tr><th>5</th><td>.<br>5</td><td>[0.10, 0.00, 0.10, 0.00]<br>+ [−0.96, 0.28, 0.05, 1.00]<br><strong>= [−0.86, 0.28, 0.15, 1.00]</strong></td></tr>
<tr><th>6</th><td>[EOS]<br>2</td><td>[0.00, 0.10, 0.00, 0.10]<br>+ [−0.28, 0.96, 0.06, 1.00]<br><strong>= [−0.28, 1.06, 0.06, 1.10]</strong></td></tr>
</tbody></table></div>
<p>如果只在英文开头加回 [BOS]，cute 的 ID 和嵌入不变，位置变成 2。用同一套教学数字，相加后是 [1.41, −0.12, −0.18, 1.10]。</p>
</details>

<h2 id="part-4">3. 编码器读完整句，留下什么？</h2>
<p>查表得到的 <em>reading</em> 还不知道是谁在读书。通过<strong>自注意力</strong>，它这一行可以从同一句里的 <em>teddy bear</em> 等位置取信息。每个位置都做一次类似的读取。</p>
<div class="net-flow">
<div>输入 · 7 × 4</div>
<small>↓ 每个位置能读 7 个位置</small>
<div>每个注意力头的权重表 · <b>7 × 7</b><span>行：谁在读？列：读哪里？</span></div>
<small>↓ 加权汇总，合并各头，再逐行加工</small>
<div>编码器输出 · <b>7 × 4</b></div>
</div>
<p>中间的 7 × 7 记录读取比例，最后的 7 × 4 才是留给解码器的内容。每层还有逐行处理的前馈网络（FFN）、残差连接和归一化。叠完多层，仍然<strong>每个英文位置留一行</strong>。翻译这句话时，编码器只需运行一次。</p>

<h2 id="part-5">4. 还没写法语，第一轮怎么开始？</h2>
<p>先放入 <code>[BOS]</code>，给解码器一个起点。它也要查嵌入、加位置编码。接下来看这个位置经过哪些计算：</p>
<ol>
<li><strong>掩码自注意力：</strong>看已写的法语。第一轮只有 [BOS]，还没有 Un。</li>
<li><strong>交叉注意力：</strong>从当前法语状态产生查询 Q，英文的 7 行分别投影成用于匹配的键 K 和提供内容的值 V。这个查询得到 1 × 7 的权重，按比例读出英文信息。<a href="attention.html#roles">复习 Q、K、V</a>。</li>
<li><strong>预测：</strong>经过前馈网络等剩余计算，最后一层给出 1 × 4 的状态。线性层为词表中每个候选打分，softmax 把分数变成概率。这里每轮选概率最高的一个（贪心解码），假设第一轮选中 <strong>Un</strong>。</li>
</ol>
<p>现在把 Un 接回去。下一轮输入是 <code>[BOS] Un</code>，用 <em>Un</em> 那一行预测下一个 token。这就是<strong>自回归</strong>：把自己刚写的内容作为下一次预测的条件。</p>

<h2 id="part-6">5. 写完 ours en peluche，还能回头看 cute 吗？</h2>
<p>可以。<strong>因果掩码挡住的是未来的法语，不是原稿里的英文。</strong>切换轮次，看箭头左边的法语输入怎样变长。英文始终完整可读，高亮只是帮助理解词义的线索，不是模型实测的注意力。</p>
<div class="switch decode-steps">
<div class="controls" role="group" aria-label="选择生成轮次"><label for="gen-1"><input type="radio" name="gen" id="gen-1">1</label><label for="gen-2"><input type="radio" name="gen" id="gen-2">2</label><label for="gen-3"><input type="radio" name="gen" id="gen-3">3</label><label for="gen-4"><input type="radio" name="gen" id="gen-4">4</label><label for="gen-5"><input type="radio" name="gen" id="gen-5" checked>5</label><label for="gen-6"><input type="radio" name="gen" id="gen-6">6</label><label for="gen-7"><input type="radio" name="gen" id="gen-7">7</label></div>
<div class="panel panel-gen1">
<div>英文线索 · <strong>A</strong> / cute / teddy bear / is / reading / . / [EOS]</div>
<p>法语输入 · [BOS] → <strong>Un</strong></p>
<p>开头的 A 提示这里可以用不定冠词。</p>
<p class="small muted">n = 1 · 自注意力 1 × 1 · 交叉注意力 1 × 7</p>
</div>
<div class="panel panel-gen2">
<div>英文线索 · A / cute / <strong>teddy bear</strong> / is / reading / . / [EOS]</div>
<p>法语输入 · [BOS] Un → <strong>ours</strong></p>
<p>开始翻译 teddy bear。注意：一个英文格子可以对应多个法语词。</p>
<p class="small muted">n = 2 · 自注意力 2 × 2 · 交叉注意力 2 × 7</p>
</div>
<div class="panel panel-gen3">
<div>英文线索 · A / cute / <strong>teddy bear</strong> / is / reading / . / [EOS]</div>
<p>法语输入 · [BOS] Un ours → <strong>en</strong></p>
<p>已经有了 ours（熊），接着写 en。</p>
<p class="small muted">n = 3 · 自注意力 3 × 3 · 交叉注意力 3 × 7</p>
</div>
<div class="panel panel-gen4">
<div>英文线索 · A / cute / <strong>teddy bear</strong> / is / reading / . / [EOS]</div>
<p>法语输入 · [BOS] Un ours en → <strong>peluche</strong></p>
<p>补上 peluche，才写完“泰迪熊”。下一轮还看得到 cute 吗？</p>
<p class="small muted">n = 4 · 自注意力 4 × 4 · 交叉注意力 4 × 7</p>
</div>
<div class="panel panel-gen5">
<div>英文线索 · A / <strong>cute</strong> / teddy bear / is / reading / . / [EOS]</div>
<p>法语输入 · [BOS] Un ours en peluche → <strong>mignon</strong></p>
<p>能。虽然刚写完 peluche，交叉注意力仍可读到 cute。这里把形容词写在名词短语之后。</p>
<p class="small muted">n = 5 · 自注意力 5 × 5 · 交叉注意力 5 × 7</p>
</div>
<div class="panel panel-gen6">
<div>英文线索 · A / cute / teddy bear / <strong>is</strong> / <strong>reading</strong> / . / [EOS]</div>
<p>法语输入 · [BOS] Un ours en peluche mignon → <strong>lit</strong></p>
<p>这次用一个动词 lit 表达 is reading。</p>
<p class="small muted">n = 6 · 自注意力 6 × 6 · 交叉注意力 6 × 7</p>
</div>
<div class="panel panel-gen7">
<div>英文线索 · A / cute / teddy bear / is / reading / <strong>.</strong> / <strong>[EOS]</strong></div>
<p>法语输入 · [BOS] Un ours en peluche mignon lit → <strong>[EOS]</strong></p>
<p>选中了结束标记，停止。它不显示在译文里。</p>
<p class="small muted">n = 7 · 自注意力 7 × 7 · 交叉注意力 7 × 7</p>
</div>
</div>
<p>n 是当前法语输入长度，含 [BOS]。图中按完整前缀列出每个头的权重表。第 5 轮，最后一行是 <em>peluche</em>，它预测的才是 <em>mignon</em>。第 6 轮，<em>mignon</em> 才出现在输入里。</p>
<details><summary>第 5 轮：为什么一个表是 5 × 5，另一个是 5 × 7？</summary>
<p>法语的 5 行互相读取，自注意力表是 5 × 5。第 1 行只看自己，第 2 行能看前 2 行，依此类推。<a href="mask.html#next-token">因果掩码</a>放行 1 + 2 + 3 + 4 + 5 = 15 格。</p>
<p>每行都能读 7 个英文位置，所以<a href="architecture.html#part-5">交叉注意力</a>有 5 × 7 = 35 格。若缓存了之前的计算，新一轮只需算最新查询的那一行，交叉注意力就只新增 1 × 7。</p>
</details>
<h3 id="read-or-write">读 cute 的权重，等于写 mignon 的概率吗？</h3>
<p>不等。看第 5 轮的两个独立教学算例。左边这组比例在英文位置之间分配，右边那组在法语候选之间分配。</p>
<div class="grid translation-bars">
<div><strong>读哪里？一个头的最后一行</strong>
<div class="bars"><div class="barrow"><span>A</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div><div class="barrow"><span>cute</span><div class="track"><div class="fill" style="width:60%"></div></div><span>60%</span></div><div class="barrow"><span>teddy bear</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div><div class="barrow"><span>is</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div><div class="barrow"><span>reading</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div><div class="barrow"><span>.</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div><div class="barrow"><span>[EOS]</span><div class="track"><div class="fill" style="width:5%"></div></div><span>5%</span></div></div></div>
<div><strong>写什么？假设只有 3 个候选</strong>
<div class="bars"><div class="barrow"><span>mignon</span><div class="track"><div class="fill" style="width:70%"></div></div><span>70%</span></div><div class="barrow"><span>lit</span><div class="track"><div class="fill" style="width:20%"></div></div><span>20%</span></div><div class="barrow"><span>[EOS]</span><div class="track"><div class="fill" style="width:10%"></div></div><span>10%</span></div></div></div>
</div>
<p><strong>60%</strong> 表示这个头按 0.60 的权重混入 cute 对应的值向量。<strong>70%</strong> 则来自最后的词表打分。假设 3 个分数是 ln 7、ln 2、0，取指数后得到 7、2、1，再各自除以总和 10，mignon 就得到 7/10。真实预测要考虑整个输出词表。</p>
<p>第 7 轮选中 [EOS]，去掉特殊标记，排版时补上句号，得到 <strong lang="fr">Un ours en peluche mignon lit.</strong> 这里没有另预测一个法语句号；若分词器把它单列，就要再预测一次。</p>

<h2 id="part-7">6. 训练时，模型怎样知道这一步写得好不好？</h2>
<p>日常生成没有标准答案，下一轮接的是模型自己的选择。训练时有参考译文，可以把<strong>正确的前文</strong>交给解码器，让它练习预测下一个 token。这叫 <strong>Teacher forcing</strong>。下面每一行都是一道“看左边，猜右边”的题。</p>
<div class="table-wrap"><table class="component-table"><caption>训练时各位置可见的前文。第 5 行的答案到第 6 行才可见。</caption><thead><tr><th>行</th><th>可见输入</th><th>目标</th><th>目标概率</th><th>损失</th></tr></thead><tbody>
<tr><th>1</th><td>[BOS]</td><td>Un</td><td>0.50</td><td>0.693</td></tr>
<tr><th>2</th><td>[BOS] Un</td><td>ours</td><td>0.60</td><td>0.511</td></tr>
<tr><th>3</th><td>[BOS] Un ours</td><td>en</td><td>0.80</td><td>0.223</td></tr>
<tr><th>4</th><td>[BOS] Un ours en</td><td>peluche</td><td>0.90</td><td>0.105</td></tr>
<tr class="translation-focus"><th>5</th><td>[BOS] Un ours en peluche</td><td>mignon</td><td>0.70</td><td>0.357</td></tr>
<tr><th>6</th><td>[BOS] Un ours en peluche mignon</td><td>lit</td><td>0.80</td><td>0.223</td></tr>
<tr><th>7</th><td>[BOS] Un ours en peluche mignon lit</td><td>[EOS]</td><td>0.90</td><td>0.105</td></tr>
</tbody></table></div>
<p>实际只送入一条右移后的序列 <code>[BOS] Un ours en peluche mignon lit</code>，不是把表里的前文逐条重算。每个位置有自己的可见范围，所以同一层的 7 行可以<a href="mask.html#parallel-training">并行训练</a>。生成时要等模型选出那个新 token，才能把它接回去。</p>
<p><a href="basics.html#part-8">损失</a>是给预测打的“罚分”。这里用交叉熵：只看模型给正确答案的概率 p，算 −ln(p)。第 5 行给 mignon 的概率是 0.70，罚分约 0.357；如果只给 0.20，罚分就升到 1.609。训练要让正确答案得到更高概率。</p>
<p>包含 [EOS]，不计填充，不用标签平滑。用未舍入的损失求平均，这句话的每个目标 token 平均损失约为 <strong>0.317</strong>。普通生成不需要算这个数；拿参考译文评估模型时仍然可以算。</p>
<details><summary>自测：如果第 5 轮错选了 lit，第 6 轮会看到什么？</summary>
<p>自由生成会看到 <em>… peluche lit</em>，错误可能影响后续。Teacher forcing 仍给 <em>… peluche mignon</em>，让第 6 行练习预测 lit。两种情况下，英文原稿都没变。</p>
</details>
<p class="source">课件定位（封面为第 1 页）：PDF 第 79–83 页为示例与分词，84–87 页为嵌入与位置，88–105 页为注意力与编码器，106–115 页为解码与译文。本站补充：分格对照、ID、向量、权重、概率、逐轮输出与训练损失均用于教学，并非真实模型运行记录。</p>
</section>
