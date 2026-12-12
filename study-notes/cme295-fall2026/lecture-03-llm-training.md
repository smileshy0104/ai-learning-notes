# Lecture 3：LLM training

本笔记由网站相同的 Markdown 内容生成。请编辑 `content/collections/cme295/l3-*.md` 后运行 `npm run notes:lecture3`，不要独立修改此生成笔记。

原始资料：[PDF](../../materials/cme295/lecture-03/fall26-cme295-lecture3.pdf)、[文字稿](../../materials/cme295/lecture-03/transcript.en.txt)。

内容入口：[本讲导读](../../content/collections/cme295/l3-overview.md)。启动网站后可访问 `topics/cme295/l3-overview.html`。


## 第三讲导读：LLM 是怎样训练出来的？

### 这一讲的核心问题

前两讲讲“网络怎样计算、怎样生成”。第三讲追问：**这些参数怎么从数据学来，又怎样把续写模型变成符合任务目标的助手？**

不必把所有训练名称看成互不相干的新架构。很多阶段仍然使用同一个 Transformer 主干，变的是数据、目标函数、监督位置与采样方式。

<div class="training-stages"><div><strong>学习基础规律</strong>预训练：从大规模文本、代码中学习下一 token 分布。</div><div><strong>适配任务与行为</strong>SFT（监督微调）：示范期望回答；偏好优化：比较不同回答。</div><div><strong>提高解决问题的表现</strong>可验证奖励、策略优化与蒸馏：利用采样、评价和教师信号继续训练。</div></div>

### 第一、第二讲需要带来的知识

- [前向、梯度与参数更新](../../content/collections/cme295/basics.md)：前向得到预测，反向计算梯度，优化器才执行更新。
- [decoder-only 与因果预测](../../content/collections/cme295/l2-model-families.md)：训练可以同时计算各位置，推理通常逐步生成。
- [规模与训练预算](../../content/collections/cme295/l2-scaling.md)：参数、数据、算力需要配套，经验比率不是普遍定律。
- [上下文与生成](../../content/collections/cme295/l2-context-reasoning.md)：提示、模型参数和解码设置属于不同层面。

本讲的例子是机制说明，不使用真实 API 或 GPU 训练；不能把手算玩具模型的效果等同于一次真实微调实验。

### 按 PDF 大纲学习

物理页码包含封面。连续页面往往是同一幅图的逐步展开。

| 课件部分 | PDF 页码 | 本站对应内容 |
| --- | --- | --- |
| 回顾、目录、训练范式 | 1–10 | 本页 |
| Pretraining：下一词目标、Teacher forcing、CE、BPB | 11–22 | [预训练目标](../../content/collections/cme295/l3-pretraining.md) |
| 数据、Mid-training、长上下文与限制 | 23–40 | [数据与长上下文](../../content/collections/cme295/l3-data.md) |
| Supervised finetuning | 41–52 | [SFT（监督微调）](../../content/collections/cme295/l3-sft.md) |
| 参数高效微调 | 53–56 | [LoRA](../../content/collections/cme295/l3-lora.md) |
| Preference tuning：数据与采集 | 57–69 | [偏好数据](../../content/collections/cme295/l3-preferences.md) |
| Reward modeling 与 RLHF（基于人类反馈的强化学习） | 70–86 | [奖励模型与 RLHF（基于人类反馈的强化学习）](../../content/collections/cme295/l3-rlhf.md) |
| DPO 与方法比较 | 87–90 | [DPO](../../content/collections/cme295/l3-dpo.md) |
| Reasoning：验证、组内比较、GRPO 直觉 | 91–124 | [推理训练](../../content/collections/cme295/l3-reasoning.md) |
| Distillation：On-policy 与变体 | 125–131 | [蒸馏](../../content/collections/cme295/l3-distillation.md) |
| Discussion：完整训练案例与风险 | 132–164 | [端到端训练案例](../../content/collections/cme295/l3-end-to-end.md) |
| 结束与自测 | 165 | [复习与术语校正](../../content/collections/cme295/l3-review.md) |

### 用“泰迪熊能机洗吗”贯穿全讲

课件用不同训练阶段的回答说明行为变化：

1. 基座可能只是续写一段关于材料的描述。
2. SFT（监督微调） 后更像直接回答问题。
3. 偏好优化后可能更符合期待的语气与帮助方式。
4. 推理训练用于处理多条件任务，例如哪只熊可在指定时间完成清洗与烘干。

**别把课堂示例当作生活通则。** 有的玩偶可机洗，有的不可；应依据真实材质、洗护标签和组件判断。“永远说不能机洗”不是训练正确性的标准。

后面的统一教学任务会固定条件：Brown 只允许手洗、Panda 可机洗但不能烘干、Polar 两者都允许。这样可独立验证答案，而不是凭语气好坏判断。

### 学习时持续追问四件事

- **数据从哪来？** 固定语料、人类示范、当前模型采样还是教师预测？
- **什么被更新？** 主模型、奖励模型、LoRA 参数，还是仅仅当前上下文？
- **信号落在哪？** 每个 token、回答部分、整条序列，还是偏好对？
- **如何验证？** 训练损失、独立验证集、任务测试、事实核对各不相同。

用这四问对照每个阶段，比只记 Pretrain、SFT（监督微调）、RLHF（基于人类反馈的强化学习）、GRPO 的缩写更有用。


## 预训练：Teacher forcing、交叉熵与 BPB

### 1. 预训练究竟学什么？

PDF 第 8–22 页。预训练用大量文本和代码建立可复用的语言模型，而不是为每个任务都从头训练一套参数。

**下一 token 预测**要求：给定已有前缀，给真实的下一 token 分配高概率。语法、常识、代码模式等可能在完成这个任务时被学到，但不等于模型获取了一套可保证真实、完整的知识库。

先把三个容易混淆的对象分开，后面的公式都建立在这个区分上：

- 模型在每个位置输出的是**词表上的一整条概率分布**，不是一个答案，也不是一个分数。
- 训练只检查这条分布**给真实 token 打了多少概率**，其余候选只通过"抢走"这份概率间接影响损失。
- 反向传播计算**损失对参数的梯度**，优化器据此更新权重。

拿一张纸盖住 `A teddy bear` 的后半句。只露出 A 时，你猜了 cute。现在把纸往右移一个词，你会读到自己猜的 cute，还是纸上印的 teddy？这个小动作串起了本章的三个问题。

<div class="training-stages"><div><strong>下一步读什么？</strong>Teacher forcing 让模型继续读原文 teddy。</div><div><strong>刚才猜得怎么样？</strong>交叉熵看模型给原文 teddy 分配了多少概率。</div><div><strong>换了分词方式怎么比？</strong>BPB 把同一段原文的总损失换算到每个字节。</div></div>

### 2. 一次预测：从 logits 到交叉熵

设某位置的前缀是 `A`。为便于手算，词表只有 4 个候选，模型给出 [logits](../../content/collections/cme295/basics.md#part-7)（softmax 之前的原始分数，第一讲概念 6 有定义与手算）：

| 候选 | logit z |
| --- | --- |
| teddy | 2.0 |
| cute | 1.0 |
| bear | 0.5 |
| [其他] | 0.0 |

softmax 把任意实数 logits 变成和为 1 的概率：

```text
p_i = exp(z_i) / Σ_j exp(z_j) - softmax 函数的数学表达式
Σ exp(z) = 7.3891 + 2.7183 + 1.6487 + 1.0000 = 12.7561
p ≈ [0.5793, 0.2131, 0.1293, 0.0784]        舍入前和为 1
```

真实下一词是 teddy，所以这一位置的损失只看第一项：

```text
−ln p(teddy) = −ln 0.5793 ≈ 0.5460 nats
```

这个数在衡量什么？改变 teddy 的概率，看损失怎么变：

| teddy 的概率 | 损失 −ln p | 读法 |
| --- | --- | --- |
| 1.0 | 0 | 完全确定，损失为零 |
| 0.9 | 0.1054 | 很有把握，损失很小 |
| 0.5793 | 0.5460 | 上例 |
| 0.1 | 2.3026 | 几乎没猜到，损失很大 |

注意从 0.9 到 0.1：概率缩小 9 倍，损失只增加约 2.2。对数把"概率的倍数"变成了"损失的加法"，这正是它适合做损失函数的原因之一。

softmax 还有一个性质：给所有 logits 加同一个常数，概率不变。**只有 logits 之间的差距携带信息**，这也是后面偏好建模只关心分数差的原因之一。

### 3. Teacher forcing 是什么？

**定义：** 训练时使用数据中真实的前一个 token 作为后续预测的输入，即使模型刚才预测错了，也不把那个错误预测接回去。

换一组教学概率。第 2 节是单个位置的独立例子，这里和第 5 节假设模型在 A 后给 teddy 的概率只有 0.25，最看好 cute。`[BOS]` 表示序列开始，`[EOS]` 表示结束。

**方式一：自由生成，接着自己写出的词往下写**

```text
第 1 步：输入 A           → 假设采样选了 cute
第 2 步：输入 A cute      → 继续采样，可能是 bear，也可能是 dog
```

自由续写时，`A cute dog` 完全说得通。只是从 cute 开始，模型看到的前缀就和这条训练样本分开了。

**方式二：teacher forcing**

```text
第 1 步：输入 A            → 模型猜 cute（错了），损失 = −ln p(teddy)
第 2 步：输入 A teddy      → 模型要预测 bear    ← 输入用真实词 teddy，不是 cute
第 3 步：输入 A teddy bear → …
```

模型猜错了，但下一步的输入照样给真实的 teddy——错误预测被丢弃，不接回去。

这里的“猜错”只表示概率最高的词与原文不同。训练时可以直接从分布里取出真实词的概率，连采样这一步都可以省掉。

注意，模型在 A 之后给 cute 更高概率这一步，照样算损失（−ln p(teddy)）、照样回传梯度——teacher forcing 不改变这一步，只改变下一步的输入。**错在哪、怎么改由损失和梯度负责；喂什么由 teacher forcing 负责，两件事分开。**

```text
原始数据：[BOS] A teddy bear [EOS]
网络输入：[BOS] A teddy bear
训练目标：  A  teddy bear [EOS]
```

<div class="l3-figure-scroll"><svg viewBox="0 0 520 200" role="img" aria-label="Teacher forcing 示意：输入与目标序列错开一位，四个目标位置各产生一个损失项" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">同一条序列，输入与目标错开一位</text><text x="18" y="69" fill="var(--muted)" font-size="11">输入</text><text x="18" y="137" fill="var(--muted)" font-size="11">目标</text><rect x="52" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="87" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">[BOS]</text><rect x="132" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="167" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="212" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="247" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="292" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="327" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><rect x="132" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="167" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="212" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="247" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="292" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="327" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><rect x="372" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="407" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">[EOS]</text><path d="M87 82L163.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M159.0 116.9L167 116L162.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M167 82L243.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M239.0 116.9L247 116L242.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M247 82L323.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M319.0 116.9L327 116L322.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M327 82L403.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M399.0 116.9L407 116L402.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="167" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₁</text><text x="247" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₂</text><text x="327" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₃</text><text x="407" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₄</text><text x="260" y="192" fill="var(--muted)" font-size="10.5" text-anchor="middle">一次前向同时得到 4 个损失项，训练时再对它们取平均</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：虚线表示用该位置的输出预测下一个 token</p>

“forcing”不表示跳过学习或直接把正确答案写入权重，模型仍然要根据损失算梯度。

**为什么能加速训练？** 如果要用模型刚选出的词，就得等它选完。原文却在训练开始前就已知。把输入和目标错开一位，Transformer 每一层就能并行处理所有位置。上面按步骤写是为了方便阅读。

代价是训练与推理的输入分布不同：推理时的前缀来自模型自己。这个差异常称为 exposure bias 的相关问题，后续基于模型采样的训练试图减少某些失配，但并不自动消除所有误差。本讲后面的 RLHF（基于人类反馈的强化学习）、GRPO 和 on-policy 蒸馏都属于"在模型自己生成的前缀上继续训练"，可以看作对这个问题的一部分回应。

### 4. 全句已经给进去了，为什么没偷看答案？

**因果掩码（causal mask）规定每个位置能读到哪里。** 想象给每一行各放一张纸，盖住当前词右边的所有词。读到 `A` 时，纸盖住 `teddy bear`。读到 `teddy` 时，纸只盖住 `bear`。

“因果”指信息只能从过去和现在流向当前预测，未来的内容不能倒过来影响它。“掩码”就是这张规定哪些位置可读、哪些位置要挡住的表。

**从第 2 行横着读。** 中间 4 列对应输入，✓ 表示可读，× 表示被挡住。最右列是训练时用来核对的下一个 token。

<div class="l3-figure-scroll"><table class="mask l3-causal"><thead><tr><th scope="col">读到</th><th scope="col">[BOS]</th><th scope="col">A</th><th scope="col">teddy</th><th scope="col">bear</th><th scope="col">目标</th></tr></thead>
<tbody>
<tr><th scope="row">1 · [BOS]</th><td class="allowed">✓</td><td class="blocked">×</td><td class="blocked">×</td><td class="blocked">×</td><td>A</td></tr>
<tr><th scope="row">2 · A</th><td class="allowed">✓</td><td class="allowed">✓</td><td class="blocked">×</td><td class="blocked">×</td><td>teddy</td></tr>
<tr><th scope="row">3 · teddy</th><td class="allowed">✓</td><td class="allowed">✓</td><td class="allowed">✓</td><td class="blocked">×</td><td>bear</td></tr>
<tr><th scope="row">4 · bear</th><td class="allowed">✓</td><td class="allowed">✓</td><td class="allowed">✓</td><td class="allowed">✓</td><td>[EOS]</td></tr>
</tbody></table></div>

**为什么可以看自己？** 第 2 行读到的是 `A`，要猜的是第 3 个位置的 `teddy`。输入和目标错开了一位，所以读到当前位置是安全的。每往下一行，就多允许读一个位置，所有 ✓ 连起来正好是一个下三角形。

**挡住了 `teddy`，怎么还能给它 0.25 的概率？** 遮住书上的下一个词，你仍然可以从词典里猜一个词。掩码挡住的是原文第 3 个位置传来的信息。输出层仍会给整个词表打分，其中当然包括 `teddy`。训练时再用原文核对，取出它的概率算损失。

<details><summary>选读 · 怎样让未来位置的注意力权重恰好为 0？</summary>
<p>自注意力会给每个输入位置算一个分数，再用 softmax 分配权重，决定从各处读入多少信息。下面只算第 2 行，按 [BOS]、A、teddy、bear 的顺序列出一组教学分数。</p>
<div class="math">原始分数　[0, 0, 2, 1]<br>遮住未来　[0, 0, −∞, −∞]<br>取指数　　[1, 1, 0, 0]<br>除以总和 2　[0.5, 0.5, 0, 0]</div>
<p>把未来位置的分数设为负无穷（−∞），取指数后就得到 0。直接把分数填成 0 会怎样？因为 exp(0) = 1，四个位置会各分到 0.25，答案就泄露了。这里算的是<strong>输入位置的注意力权重</strong>，和输出层给<strong>词表候选</strong>的概率是两次不同的计算。</p>
</details>

Teacher forcing 让各行都有现成的原文输入，因果掩码在每一层自注意力里都限制各行的可见范围。这样，同一层的各行就可以并行计算。自由生成时，下一个词还没选出来，需要等它生成后才能接着读。也可以回到[第一讲的因果掩码图解](../../content/collections/cme295/mask.md)，用中文句子试一遍。

#### 动手试试，把视线停在一行

选第 2 行，先猜模型能看到哪些词，再切到第 3 行。实验中的概率和切分均为教学构造，空格随其后的单词一起编码。灰色方格表示未来输入，模型在当前行读不到它们。


交互图解「实验：这一行能读到什么，又在预测谁？」见[对应章节源文档](../../content/collections/cme295/l3-pretraining.md)，构建网站后可在该章节操作。


第 2 行给 teddy 的概率只有 0.25，所以要承担约 1.3863 的损失。切到第 3 行，真实的 teddy 仍然出现在前缀里。**第 2 行为 teddy 计分，第 3 行拿 teddy 预测 bear。** 切换按钮只是查看同一次前向计算的不同切片。

把它放回矩阵里看。假设一条样本有 4 个输入位置，隐藏维度为 8，教学词表有 6 项。省略批次维和偏置，输出层的形状为：

```text
隐藏表示 H      输出权重 W      logits Z
  4 × 8     ×     8 × 6     →    4 × 6
逐行 softmax                     4 × 6
每行取出目标 token 的概率         4 × 1
逐项取 −ln，再求平均              一个数
```

这里没有把 24 个数一起做 softmax。每一行各自回答一个问题，行内概率和才是 1。

### 5. 交叉熵从哪里来？

**为什么只取真实词那一项，也叫交叉熵？** 把第 2 节的标签写成和词表一样长的向量。真实词 teddy 排第一，所以 `q = [1, 0, 0, 0]`，这种只有一个位置为 1 的表示叫 one-hot。交叉熵 `H(q,p) = −Σ qᵢ ln pᵢ` 用目标分布 q 给每项加权。后三项的权重都是 0，于是只剩 `−ln p(teddy)`。其他候选仍会通过 softmax 的分母影响结果。

不要背公式。设序列为 x₁,…,x_T，模型参数为 θ，跟着四个问题走一遍，每一步只做一件事。单 token 的交叉熵 `−ln p(真实)` 在[第一讲概念 7](../../content/collections/cme295/basics.md#part-8)已有定义；这里推的是它对整条序列的形式。

**第一步：想最大化什么？** 让模型给训练数据尽可能高的概率。整条序列的概率按链式法则拆成逐个 token 的条件概率：

```text
Pθ(x₁,…,x_T)=∏ₜ Pθ(xₜ | x_<t)
```

**第二步：连乘不好算。** 每个 P 都在 0 到 1 之间，一千个相乘会小到浮点数下溢。取对数，连乘变连加：

```text
ln Pθ(x₁,…,x_T)=Σₜ ln Pθ(xₜ | x_<t)
```

**第三步：优化器习惯最小化。** 加负号，"最大化对数概率"变成"最小化负对数似然"：

```text
−Σₜ ln Pθ(xₜ | x_<t)
```

**第四步：不要让数值随长度涨。** 100 个 token 的序列总和自然比 10 个 token 的大，但这不代表模型更差。除以计分 token 数 T，得到平均每个 token 的损失，记作 L_CE（交叉熵损失）：

```text
L_CE（交叉熵损失）= −(1/T) Σₜ ln Pθ(xₜ | x_<t)
```

实际计算用稳定的 log-softmax 或等价实现，不是先真的算出可能下溢的整句乘积再取 log。

#### 手算一个序列

把四步套回 §3 的 `[BOS] A teddy bear [EOS]`。模型在每个位置给出一个词表分布，训练只看真实词那一项。假设这四个位置给真实词的概率分别是：

| 位置 | 前缀 | 真实词 | 模型给它的概率 p | 本项 −ln p |
| --- | --- | --- | --- | --- |
| 1 | [BOS] | A | 0.5 | 0.6931 |
| 2 | [BOS] A | teddy | 0.25 | 1.3863 |
| 3 | [BOS] A teddy | bear | 0.8 | 0.2231 |
| 4 | [BOS] A teddy bear | [EOS] | 0.5 | 0.6931 |

按四步走：

```text
第一步，整句概率 = 四个条件概率相乘
  P = 0.5 × 0.25 × 0.8 × 0.5 = 0.05

第二步，取对数变连加（这里直接用已经算好的 −ln p）
  −ln P = 0.6931 + 1.3863 + 0.2231 + 0.6931 ≈ 2.9957 nats

第三步已经在上面：取了负号，变成最小化

第四步，除以 4 个 token
  L_CE（交叉熵损失）= 2.9957 / 4 ≈ 0.7489 nats/token
```

读法：模型给 "A" 50%、"teddy" 25%、"bear" 80%、"[EOS]" 50%，整句的概率就是这四个相乘，只有 5%；平均每个 token 损失 0.7489。

四个目标概率来自四个不同的行，所以它们加起来可以超过 1。这里也能看出，模型最没有把握的 teddy 对总损失贡献最大。

#### 损失只有一个数，梯度怎样指出方向

L_CE（交叉熵损失）是一个数，参数有几十亿个。一个数怎么给几十亿个方向？

答案是：梯度不是一个数，是一组数——对每个参数各求一次偏导。

```text
对 w₁ 求导，得到"w₁ 增大一点点时，损失变化多少"
对 w₂ 求导，得到"w₂ 增大一点点时，损失变化多少"
……
```

所以"一个损失"进去，出来的是"每个参数一个方向"。梯度为负，梯度下降就把这个参数调大；为正就调小。

这一组数怎么算？反向传播会从损失出发一层层往回推。推到最后一层——logits——偏导恰好有一个极简形式。回到 §2 那个位置：输入 A，预测 teddy。设 z 是 logits、p = softmax(z)、y 是真实词的编号（这里 y = 1，即 teddy）：

```text
∂(−ln p_y)/∂z_i = p_i − 1[i = y]

读法：损失对第 i 个 logit 的偏导 = 第 i 个候选的预测概率 − (它是真实词吗？是则 1，否则 0)
其中 1[i = y] 是指示函数：括号里成立（i 就是真实词）时取 1，否则取 0。

代入 p = [0.5793, 0.2131, 0.1293, 0.0784]，y = 1：
梯度 = [0.5793 − 1, 0.2131 − 0, 0.1293 − 0, 0.0784 − 0]
     = [−0.4207, +0.2131, +0.1293, +0.0784]
```

怎么读这四个数：

- 真实词 teddy 的梯度是 −0.42：负数，梯度下降会抬高它的 logit。
- 其他三个是 +0.21、+0.13、+0.08：正数，会被压低。
- 四个加起来 = 0：因为 softmax 要求概率总和恒为 1，抬高一个就必须压低其他——是"搬概率"，不是"造概率"。

**补充手算。** 暂时把这四个 logits 当作可以直接调节的独立参数。取学习率 0.5，用未舍入的梯度做一步 `新 z = 旧 z − 0.5 × 梯度`。

```text
新 z ≈ [2.2104, 0.8935, 0.4354, −0.0392]
重新做 softmax，p(teddy) 从 0.5793 升到 0.6481
这一项损失从 0.5460 降到 0.4337
```

真实训练中优化器调整共享权重。许多样本和位置的梯度会一起作用，单个位置的损失未必每一步都下降。

### 6. Bits Per Byte：换一个分母比较

先看一个会犯的错。你训了一个模型，验证集 loss 是 0.75 nats/token；朋友训的模型 loss 是 1.50。能不能说你的模型更好？

不能。如果你的 tokenizer 把同一段文本切成 4 个 token，朋友的切成 2 个，那么对**同一段文本**、**同一个整段概率**，你的模型只是把同样的损失摊到了更多 token 上，平均值自然更低。nats/token 的分母随 tokenizer 变化，不同模型之间不能直接比。

怎么换一个不随 tokenizer 变的分母？分两步：

- **第一步，把平均值还原成总量。** L_CE 是"每个 token 平均多少"，乘回 token 数 T 就是整段文本的总损失（nats）。
- **第二步，换一个分母再摊。** 除以这段文本的字节数 B，得到"每个字节平均多少"。

```text
BPB = L_CE（交叉熵损失）× T / B / ln(2)
T：计分 token 数；B：对应原始文本的 byte 数
```

最后除以 ln 2 是换单位：交叉熵用自然对数，单位是 nats；换成以 2 为底就是 bits。所以 BPB 读作"这段文本平均每个字节要花多少 bit"。这是一个与压缩相关的量，不是模型文件大小。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 226" role="img" aria-label="BPB 归一化示意：同一段 10 字节文本被切成 4 个或 2 个 token，平均 token 损失不同，但按字节归一后相同" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">同一段 10 字节文本，两种分词粒度</text><text x="112" y="58" fill="var(--muted)" font-size="11" text-anchor="end">字节</text><rect x="120" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="134" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">A</text><rect x="150" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="164" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">·</text><rect x="180" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="194" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">t</text><rect x="210" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="224" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">e</text><rect x="240" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="254" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">d</text><rect x="270" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="284" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">d</text><rect x="300" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="314" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">y</text><rect x="330" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="344" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">·</text><rect x="360" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="374" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">b</text><rect x="390" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="404" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">e</text><text x="112" y="94" fill="var(--muted)" font-size="11" text-anchor="end">4 token</text><rect x="120" y="78" width="58" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="149" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">A</text><rect x="180" y="78" width="88" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="224" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">ted</text><rect x="270" y="78" width="88" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="314" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">dy</text><rect x="360" y="78" width="58" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="389" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">be</text><text x="112" y="128" fill="var(--muted)" font-size="11" text-anchor="end">2 token</text><rect x="120" y="112" width="148" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="194" y="128" fill="var(--ink)" font-size="10.5" text-anchor="middle">A ted</text><rect x="270" y="112" width="148" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="344" y="128" fill="var(--ink)" font-size="10.5" text-anchor="middle">dy be</text><text x="20" y="162" fill="var(--muted)" font-size="10.5">细分词：平均 2.9957 / 4 = 0.7489 nats/token</text><text x="20" y="182" fill="var(--muted)" font-size="10.5">粗分词：平均 2.9957 / 2 = 1.4979 nats/token</text><text x="260" y="212" fill="var(--accent)" font-size="11" text-anchor="middle" font-weight="600">除以同样的 10 bytes 与 ln2 → 两者都是 0.4322 bits/byte</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：同一段文本、两种分词粒度，按字节归一后可比</p>

#### 先数清楚原文有多少字节

第 5 节的 `A teddy bear` 用 UTF-8 编码是 `1 + 1 + 5 + 1 + 4 = 12` 字节，两个空格各占 1 字节。这里按第 5 节的约定把结束标记也计入损失，但 `[BOS]` 和 `[EOS]` 都不属于原文。整句的 BPB 为 `−log₂(0.05) ÷ 12 ≈ 0.3602`。换成中文时要重新数，例如 `熊` 是一个汉字，在 UTF-8 中占 3 字节。

#### 再做一个只改变分词粒度的对照

图中截取前 10 字节 `A teddy be`，圆点表示空格。为隔离分母的影响，另设两种切分的总损失都为 `−ln(0.05)`，按图中原文 token 计分。这里特意沿用相同数字，换分词器通常也会改变整段似然。

```text
总损失 = (−ln 0.05 / 4) × 4 ≈ 2.9957 nats
按字节摊 = −ln 0.05 / 10 ≈ 0.2996 nats/byte
换成 bit = −ln 0.05 / (10 × ln 2) ≈ 0.4322 bits/byte
```

换一个 tokenizer：同一段 10 字节文本只切成 2 个 token，整段似然不变（总损失仍是 2.9957）。

```text
L_CE = 2.9957 / 2 = 1.4979 nats/token     ← 看起来比 0.7489 差一倍
BPB  = 2.9957 / 10 / ln 2 ≈ 0.4322       ← 和上面一样
```

这就是开头那个问题的答案：两个 nats/token 不同的模型，只要总损失一样，BPB 就一样。


交互图解「实验：换一个分母，结论会不会变？」见[对应章节源文档](../../content/collections/cme295/l3-pretraining.md)，构建网站后可在该章节操作。


**边界：** BPB 统一计量单位，不让模型分布、语料预处理、UTF-8 字节口径或评测边界自动相同。它也不是"每个 token 真正占多少存储位"的直接实测。

### 7. 什么时候算哪些位置？

padding 等位置通常不参与训练目标，平均分母是有效计分数。文档边界、BOS/EOS 和跨文档注意力是否隔离，取决于训练设置。

下一节会讨论语料怎样拼接或装箱、跨文档注意力是否隔离；SFT（监督微调） 则进一步规定回答部分的 loss mask，详见 [SFT（监督微调）](../../content/collections/cme295/l3-sft.md)。

### 理解检查

<details><summary>模型最看好 cute，为什么训练时还能算出 teddy 的损失？</summary><p>softmax 给每个候选都分配了概率。取出真实目标 teddy 对应的一项即可，无须先生成它。</p></details>
<details><summary>如果把平均损失按 token 数还原为总量，为什么还要除以 ln 2？</summary><p>乘回 token 数只取消了平均。自然对数得到的单位是 nat，除以 ln 2 才换成 bit。若一开始就用以 2 为底的对数，则不用再换。</p></details>

<details><summary>把 A teddy bear 换成 A cute dog，第 2 行的预测和损失都会变吗？</summary><p>固定模型参数、关闭随机性，沿用相同的教学分词。第 2 行仍然只看见 [BOS] 和 A，所以整张词表的预测概率不变。核对的目标从 teddy 换成了 cute，损失就从 −ln p(teddy) 换成 −ln p(cute)。本例中 cute 的概率更高，所以损失更小。</p></details>
<details><summary>为什么模型 A 的 CE/token 更低，不一定更会压缩同一文本？</summary><p>tokenizer 的粒度不同会改变分母。应控制数据与评分口径，再看整段负对数似然或按字节归一化指标。</p></details>
<details><summary>损失只是一个数，为什么能让不同候选朝不同方向更新？</summary><p>因为反向传播给出的是对每个 logit 的偏导 p−onehot：正确 token 被抬高，其余按各自概率被压低。标量损失与逐项梯度并不矛盾。</p></details>
<details><summary>Teacher forcing 的代价是什么？</summary><p>训练永远看到正确前缀，推理看到的是模型自己生成的前缀。这个分布差异是 exposure bias 相关讨论的起点，采样式训练只是缓解手段之一。</p></details>


## 数据、Mid-training 与长上下文

### 1. 训练目标一样，数据为什么仍决定效果？

PDF 第 23–40 页。先看一个场景：公式完全正确、代码没有 bug、训练 loss 正常下降，但模型就是不会写中文——因为语料里没有中文。

为什么？因为下一词损失只说"匹配数据"，没说"数据是什么"。**目标一样，数据不同，匹配出来的东西就不同。** 语料里有重复、有错误、缺某种语言或代码，模型不会因为公式正确就自动补齐。损失下降只说明模型更会拟合你给的数据，不说明数据是对的。

课件列举网页、知识文本、代码、数学和科学数据，强调筛选与配比是实际训练的重要工作。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 160" role="img" aria-label="数据流水线示意：原始来源、清洗筛选、混合分词、训练与评估四步，每一步各有对应风险" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">数据流程：每一步都会改变最终分布</text><rect x="20" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="75" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">原始来源</text><text x="75" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">网页、代码</text><text x="75" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">数学、文档</text><rect x="148" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="203" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">清洗筛选</text><text x="203" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">去重、质量</text><text x="203" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">权利与隐私</text><rect x="276" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="331" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">混合分词</text><text x="331" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">按 token 配比</text><text x="331" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">分词、装箱</text><rect x="404" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="459" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">训练与评估</text><text x="459" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">训练</text><text x="459" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">独立验证集</text><path d="M130 73H144" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M140 69L148 73L140 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M258 73H272" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M268 69L276 73L268 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M386 73H400" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M396 69L404 73L396 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><text x="75" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">来源偏差</text><text x="203" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">重复、污染、缺语言</text><text x="331" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">配比与分母不清</text><text x="459" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">评测污染</text><text x="260" y="148" fill="var(--muted)" font-size="10.5" text-anchor="middle">下一词损失只会忠实反映这些选择，不会替你发现它们。</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：四个阶段各自可能悄悄改变数据分布</p>

图是按**流程**看的：每一步都可能悄悄改变分布。换一个角度，按**谁负责**看，可以分成两类工作。它们都改变最终模型，但出错的位置和需要的技能不同：

| 类别 | 决定什么 | 典型错误 |
| --- | --- | --- |
| 数据工程 | 抓取、清洗、去重、格式统一、分词、装箱 | 实现有 bug、边界处理错 |
| 数据决策 | 选哪些来源、各占多少、看几轮、保留哪些能力 | 分布偏差、覆盖缺口 |

只看总体 loss 曲线，很难区分“清洗时误删了中文”和“从来没打算收中文”。可以先统计清洗前后各语言保留了多少 token，再在独立的中文样本上检查表现。

#### 为什么样本多的领域影响更大？

接着[上一节的交叉熵](../../content/collections/cme295/l3-pretraining.md)算一次。假设在同一模型上，网页平均损失为 1、代码为 3，单位都是 nats/token。为了看清平均值怎么变，先固定模型，只改变评测样本的构成，每个有效 token 等权。

| 教学评测集 | 网页 token | 代码 token | 总体平均损失 |
| --- | ---: | ---: | --- |
| 甲 | 70 | 30 | (70 × 1 + 30 × 3) ÷ 100 = 1.6 |
| 乙 | 90 | 10 | (90 × 1 + 10 × 3) ÷ 100 = 1.2 |

模型一个参数都没动，总体损失却下降了。因为乙里较容易预测的网页占比更高。训练时同样的加权方式也会影响各领域对平均梯度的贡献。比较训练方案时，保留同一套评测集，再分领域看结果。

"数据决策"那一行的"选哪些来源"，其实包含三个具体问题：**能不能用**（版权与隐私）、**该不该放**（敏感信息）、**会不会污染评测**（训练集里混进了测试题）。这三个问题在 loss 上同样看不出来，只能靠数据流程本身去管。

### 2. 混合比例怎样影响训练？

**配比决定各类样本有多少练习机会。** 代码占训练 token 的 30%，表示每处理 100 个 token，平均约有 30 个来自代码。不同长度的样本可能混在一个批次里，不能据此推算代码占用了多少训练时间。固定总预算时，多放代码就要少放别的内容。代码能力是否提升，还要用未见过的任务检验。

假设总训练预算 100 万 token，教学比例设为网页 50%、代码 30%、数学 20%：分别是 50 万、30 万、20 万。这里按 token，不是按文件数。

配比要说清是第一步，第二步是说清**按什么算**。若代码文档平均长度是网页的两倍，"30% 文件来自代码"并不等于"30% token 来自代码"。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 166" role="img" aria-label="配比示意：按文件数是网页七成、代码三成，按 token 数变成五成四与四成六" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">同一个配比，换一个分母就变了</text><text x="112" y="63" fill="var(--muted)" font-size="11" text-anchor="end">按文件数</text><rect x="120" y="44" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="44" width="252" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="372" y="44" width="108" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="246" y="64" fill="var(--ink)" font-size="10.5" text-anchor="middle">网页 70%</text><text x="426" y="64" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">代码 30%</text><text x="112" y="115" fill="var(--muted)" font-size="11" text-anchor="end">按 token 数</text><rect x="120" y="96" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="96" width="193.8461538461538" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="313.8461538461538" y="96" width="166.1538461538462" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="216.9230769230769" y="116" fill="var(--ink)" font-size="10.5" text-anchor="middle">网页 53.8%</text><text x="396.9230769230769" y="116" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">代码 46.2%</text><text x="260" y="152" fill="var(--muted)" font-size="10.5" text-anchor="middle">代码文档平均长度是网页的 2 倍：文件数的 30% 变成 token 数的 46.2%</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：同一个 70/30，按文件数与按 token 数得到不同配比</p>

下面的实验只保留网页和代码两类。假设有 7 份网页，每份 100 token，另有 3 份代码，每份 200 token。代码只占文件数的 `3/10`，却贡献了 `600 ÷ (700 + 600) ≈ 46.2%` 的 token。实验里把网页平均长度记为 1，代码长度 2 就表示网页的两倍。


交互图解「实验：“代码占 30%”是按什么算的？」见[对应章节源文档](../../content/collections/cme295/l3-data.md)，构建网站后可在该章节操作。


**四个不同的分母。** 文件数、字节数、token 数、epoch 数是四个互不相同的量。写"代码占 30%"而不写分母，别人无法复现你的数据；写成"代码占 30% token"才有确定含义。

既然没有通用最佳配比，怎么找？课件提到两类尝试。RegMix：用不同配比训练小模型，再依据结果预测较好的大规模混合方案；DataComp-LM：尝试控制架构变量来比较训练数据。它们说明配比需要实验，不提供一套适合所有模型的固定比例。

### 3. 重复数据是否永远没用？

课件引用数据受限研究，指出有限重复可能仍有价值。应把它理解为研究设定下的结果，**不是"所有语料重复四遍一定最好"**。

- 高质量资料重复几次可能继续提供训练信号。
- 相同数据反复看不等于新增独立知识，也可能过拟合。
- 验证集必须独立，不能把重复训练材料拿来证明泛化。
- 处理 token 总数、独立 token 量、epoch 数是不同指标。

**Epoch 是把一份数据完整遍历一轮。** 10 亿 token 的语料完整遍历 4 轮，处理量是 40 亿 token，原始语料规模仍为 10 亿 token。这里数的是语料里的位置，同一个词可以出现许多次。重复阅读一本习题册能加深练习，却不会凭空多出新题。

还要区分主动重复和意外重复。假设一道题在训练集里，换个标题又出现在测试集里，模型可能靠记忆得分。这叫评测污染。可以先把原文和近似副本归到一组，再按组切分训练集与测试集。

### 4. Mid-training 是什么？

假设模型能续写短代码，却总在长文件末尾用错开头定义的参数。怎样让它多练习这种任务？课件第 30 页给出的思路是从已有模型出发，调整后续练习的内容。

**定义：** 在大规模预训练之后，用更针对目标能力的数据继续训练的一种阶段划分。课件用它介绍高质量数学、代码和长上下文能力的加强，常仍采用下一 token 目标。

它没有全行业统一精确定义，不要把"mid-training 数据一定全部无指令""所有模型一定有独立中期阶段"当成必要条件。

| 阶段 | 重点 | 教学例子 |
| --- | --- | --- |
| 预训练 | 广泛语言与代码模式 | 多来源文本 |
| Mid-training | 强化某类能力或长度 | 长代码修改、数学资料 |
| SFT（监督微调） | 模仿期望输入输出行为 | 给用户问题输出指定回答 |

判断一个阶段属于哪一类，看它改了什么（数据分布、目标函数、还是监督位置），而不是看名字。

#### 同一份玩偶档案，三个阶段怎么用？

<div class="training-stages"><div><strong>预训练 · 读广泛资料</strong>看到“玩偶洗护标签说明……”，从大量文本学习常见词语和表达。</div><div><strong>Mid-training · 练跨段关联</strong>档案开头定义代号，后文用代号记录检查结果，结尾写出对应玩偶。训练时让这些关联同时落在窗口内。</div><div><strong>SFT · 练按要求回答</strong>把档案和问题放进提示，示范“只输出玩偶名称”，按本讲配方只给回答计分。</div></div>

补充一个可检查的教学方案。假设后续还有 100 万 token 的预算，其中 60 万用于长档案，40 万保留通用文本。训练前后都测“新代号配对”和“普通短问答”。前者检查目标能力，后者检查是否遗忘。这里的比例只用于演示怎样安排对照。

### 5. 长上下文为什么还要训练？

模型训练时最长只见过 4K 的序列。即使推理系统允许放进 100K，位置 50,000 和位置 3 相距 49,997 个位置，已超出原来直接练习过的范围。能否稳定关联这两处信息，需要测试。

你可能会想：第二讲讲过 RoPE 可以为任意新位置算出角度，公式不是现成的吗？是，**公式能算出 ≠ 模型会可靠使用**。角度算得出来，但模型在短序列训练时没学过怎么用这么远的信息。

课件介绍 RoPE 扩展（例如 YaRN）与课程式长度训练：4K→32K→128K→1M。这是方法与量级示意，不代表每个模型固定按这些长度训练。

YaRN 做的事是调整位置频率或尺度规则，并配合训练。具体怎么调、调多少，取决于原模型的训练配置——所以推理时要用和训练一致的位置设置。

**为什么分阶段增加长度？** 可以先在较短的距离练习，再逐步引入更远的关联。每一档都能检查开头、中间、末尾的证据是否用得上，再决定是否继续扩展。长度增加本身不会自动补齐训练样本。

#### 计算为何更贵？

先固定一层、一个注意力头、一条序列，采用标准稠密因果注意力。第一个位置能看自己，第二个能看两个位置，依此类推。长度为 4 时，有效的分数矩阵如下。每个圆点代表一对可以互相匹配的查询与键。

```text
        键 1  2  3  4
查询 1     ●  ·  ·  ·
查询 2     ●  ●  ·  ·
查询 3     ●  ●  ●  ·
查询 4     ●  ●  ●  ●
```

`Q` 和 `K` 的形状都是 `n × d`，`QKᵀ` 的形状是 `n × n`。下三角含对角线共有 `1 + 2 + … + n = n(n + 1)/2` 个有效分数。4 个位置有 10 个，4,096 个位置有 8,390,656 个。下表按单条序列的 `n²` 近似比较，K 和 M 采用二进制倍数。

| 上下文长度 | 相对 4K | 注意力分数数量（相对） |
| --- | --- | --- |
| 4,096 | 1× | 1×（约 840 万个分数） |
| 32,768 | 8× | 64× |
| 131,072 | 32× | 1,024× |
| 1,048,576 | 256× | 65,536× |

**如果总 token 数固定呢？** 同样处理 32,768 个 token，可以用 8 条独立的 4K 序列，或 1 条 32K 序列。前者共有 `8 × 8,390,656 = 67,125,248` 个有效分数，后者有 `536,887,296` 个，约为前者的 8 倍。上表的 64 倍比较的是单条对单条。短序列方案也失去了跨片段的直接注意力连接。

这些数字只统计有效位置对。实际耗时和显存还受实现、并行、其他算子等因素影响，并不要求把整个分数矩阵同时存进显存。

### 6. "长"本身不是有效监督

两份 10 万字的文件，末尾各有一个问题：

- 文件 A 开头写"Polar 的洗护标签允许烘干"，末尾问"哪只玩偶能烘干？"——答案必须从开头找。
- 文件 B 开头写"Polar 的洗护标签允许烘干"，末尾问"今天天气如何？"——答案和开头无关。

两份一样长。只看末尾这道题，文件 A 要用到开头的证据，文件 B 的天气问题没有检验这种能力。文件 B 的其他段落仍可能包含有用的长距离关联。

#### 试一试，窗口里到底缺哪条证据？

下面是教学档案，共 9 段。第 2 段写着“蓝标对应 Polar，绿标对应 Panda”，第 6 段写着“本次只有蓝标通过检查”。第 9 段问“哪只玩偶通过了检查？”其余段落是无关记录。

从末尾向前保留 3、6 或 9 段。先猜只读最后 6 段能不能说出名字。这里用等长段落模拟截断，实际窗口按 token 计。实验按证据是否齐全给出规则判断，不调用模型。


交互图解「实验：保留多少段，才有足够证据？」见[对应章节源文档](../../content/collections/cme295/l3-data.md)，构建网站后可在该章节操作。


最后 3 段只有问题。最后 6 段知道蓝标通过了，却缺少“蓝标是谁”。全部 9 段都在时，才能连接 `通过检查 → 蓝标 → Polar`。这叫多跳关联，因为需要串起两条信息。

**怎样排除模型只是猜中了 Polar？** 保持问题和第 6 段不变，只交换第 2 段的两个名字。此时答案应变成 Panda。再把证据移到中间，比较正确率。这样才能分开检验“证据有没有放进来”和“模型有没有用上它”。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 196" role="img" aria-label="长距离监督示意：上行末尾问题依赖开头事实，下行问题与开头无关，只有长度没有信号" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">长度不是监督：末尾的问题必须真的依赖开头</text><text x="14" y="52" fill="var(--accent)" font-size="10.5" font-weight="600">有效</text><text x="14" y="66" fill="var(--muted)" font-size="9.5">依赖开头</text><rect x="110" y="40" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar 可烘干</text><rect x="226" y="40" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="61" fill="var(--muted)" font-size="9.5" text-anchor="middle">……大量无关段落……</text><rect x="406" y="40" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">哪只可烘干？</text><path d="M168 72V84H453V78" fill="none" stroke="var(--accent)" stroke-width="1.6"/><path d="M449 86L453 76L457 86" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="305" y="102" fill="var(--muted)" font-size="10" text-anchor="middle">答案必须引用第 1 段，删掉它就答不出</text><text x="14" y="142" fill="var(--muted)" font-size="10.5" font-weight="600">无效</text><text x="14" y="156" fill="var(--muted)" font-size="9.5">只是长</text><rect x="110" y="130" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar 可烘干</text><rect x="226" y="130" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="151" fill="var(--muted)" font-size="9.5" text-anchor="middle">……大量无关段落……</text><rect x="406" y="130" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">今天天气如何？</text><text x="305" y="184" fill="var(--muted)" font-size="10" text-anchor="middle">删掉第 1 段答案不变 → 长度没有换来长距离信号</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：只有末尾问题依赖开头时，长度才提供了监督信号</p>

所以构造长上下文训练数据时，不是把文件拼长就行。要保证末尾的问题**必须**依赖远处的事实，同时控制位置、多跳关系、干扰项和数据真实性，避免只是重复关键词就能猜答案。常见的做法是把"必须跨距离才能回答"的样本和"看起来很长但答案局部可得"的样本区分开，只把前者算作长距离监督。

### 7. 知识截止日期与知识编辑

长上下文是"能不能用"的问题；知识截止是另一个问题——模型知道的东西有多新。

**知识截止日期**通常概括训练资料的时间覆盖范围。不同来源的更新进度可能不同。训练完成后如果权重保持固定，外部世界发生变化不会自动写进模型。遇到新事实时，可以提供可核查的材料，让模型依据材料回答。

课件用四个原因解释为什么不能"随时更新"：预训练成本、知识时效（有些事实本身会变）、训练完后难以修改、以及重新训练可能带来的文本复现风险。

#### 三个容易误解的地方

**它不保证此前每个事实都知道。** 某条记录可能未被收录、在清洗时被删掉，或者模型无法稳定复述。

**它不意味着后来信息绝对无法用。** 两条路都能绕过：提示里直接给（"以下是今天的新闻……"），或接检索系统（RAG）让模型查。但这两条路都是**把新资料放进上下文**，权重没变。

**它和"权重已更新"是两回事。**

| 做法 | 权重变了吗 | 效果 |
| --- | --- | --- |
| 提示里给资料 | 不变 | 当前这次对话能用 |
| RAG 检索 | 不变 | 每次查到都能用，但依赖检索质量 |
| SFT（监督微调） / 继续预训练 | 变 | 行为与知识表现改变，但是"整体微调"，不是精确改一条 |
| 知识编辑（研究课题） | 变 | 目标是精确修改单条事实，但可能影响其他知识，还不成熟 |

最后一行是"知识编辑"（knowledge editing）研究想做的事：像改数据库一样，只改"X 的 CEO 是 Y"这一条，别的不动。目前的方法要么改不干净，要么改了这边坏了那边，还不是可靠工具。

回到课件第 39–40 页。面对“泰迪熊能机洗吗”，基座模型可能顺着话题继续介绍玩偶。即使资料里有洗护知识，按用户要求给出条件明确的答复仍需要练习。这就引出了[下一章的监督微调](../../content/collections/cme295/l3-sft.md)。

### 理解检查

<details><summary>为什么长度扩大 8 倍，有时说分数数量约增至 64 倍，有时说约 8 倍？</summary><p>固定序列条数时，单条的分数数量近似随长度平方增长。固定总 token 数时，序列条数同时减少到原来的八分之一。</p></details>
<details><summary>只读到“蓝标通过”时碰巧答对 Polar，能证明模型用到了远处信息吗？</summary><p>不能。交换代号对应的名字，检查模型能否随证据改变回答，再和缺失证据时的结果对照。</p></details>

<details><summary>只把 max_context 参数调大就算长上下文训练了吗？</summary><p>不算。还要考虑位置机制、训练数据中真正的长依赖、算力与内存支持，以及任务评测。</p></details>
<details><summary>为什么所有资料都来自"高质量网站"仍可能不够？</summary><p>还可能缺领域与语言覆盖、存在重复和评测污染，配比也可能不适合目标任务。来源声誉不替代数据层面的检查。</p></details>
<details><summary>"代码占 30%"这句话缺了什么？</summary><p>缺分母。按文件数、按字节、按 token 得到的是不同的训练集；文档平均长度不同时，30% 的文件可能是 46% 甚至 63% 的 token。</p></details>
<details><summary>一篇文章很长，是否就等于一条好的长上下文训练样本？</summary><p>不等于。若末尾答案不依赖远处内容，这条样本只是在增加长度，没有提供长距离依赖的监督信号。</p></details>


## SFT（监督微调）：教模型怎样回答，损失算在哪里？

### 1. SFT（监督微调） 是什么？

SFT = Supervised Fine-Tuning（监督微调），PDF 第 41–52 页。

先看一个场景。你有一个预训练模型，问它"用一句话解释什么是梯度"，它续写了一篇带"梯度"这个词的百科段落——这是它训练时学的：接着上文往下写。但你希望它直接给一句话解释。

可以把“问题”和“一句话回答”配成训练样本，让模型练习按要求回答。要准备多少样本，取决于已有能力、任务难度和数据质量。

**定义：** 给模型示范"输入是什么、期望输出是什么"，通过监督训练更新权重，使其更符合目标行为。使用指令与回答数据进行 SFT（监督微调），常称为 instruction tuning。

**为什么需要：** 预训练擅长延续文本分布，但用户通常希望模型直接遵守请求、回答问题。

#### 一条好示范应该交代什么？

沿用[上一章的玩偶档案](../../content/collections/cme295/l3-data.md)。如果只问“小熊几岁了”，模型没有足够信息。把依据和输出要求写进提示，才容易分清模型学到了什么。下面是教学构造。

<div class="training-stages"><div><strong>给依据</strong>档案记录：小熊在 2020 年 6 月 1 日出生。</div><div><strong>提要求</strong>到 2025 年 6 月 1 日，它满几岁？只写数字和单位。</div><div><strong>给示范</strong>5 岁</div></div>

把出生年份换成 2021，预期回答就该变成“4 岁”。把要求改成“解释怎么算”，示范里就该包含计算依据。用这些变化检查模型是否会读条件，比只重复一种问法更有信息量。

### 2. 与预训练的共同点和不同点

先看数据长什么样。预训练的数据是一段文本；SFT（监督微调）的数据是成对的：

```text
预训练：[BOS] A teddy bear [EOS]
SFT：   （提示 x，回答 y）=（"用一句话解释什么是梯度"，"梯度是……"）
```

训练时把 x 和 y 拼成一条序列送进网络。公式上的差别，都从这个数据形态来。把两个公式并排放：

```text
预训练：L_CE（交叉熵损失） = −(1/T)        Σₜ ln Pθ(xₜ | x_<t)
SFT：   L_SFT（SFT 损失） = −(1/T_answer) Σₜ ln Pθ(yₜ | x, y_<t)
                              ↑                    ↑      ↑
                        分母只数回答         条件多了提示  只对回答位置求和
```

共同点没变：teacher forcing、下一 token [交叉熵](../../content/collections/cme295/basics.md#part-8)、整条序列一次前向。变了三处，全在"哪些位置算、以什么为条件、分母是什么"。逐项看：

- **条件多了 x。** 预测回答里的每个词时，模型不仅看回答已写部分 y_<t，还看完整提示 x——所以回答是在"读了问题之后"写的。
- **只对回答位置求和。** 提示位置的目标项不进损失。
- **分母是 T_answer。** 回答有多少个 token 就除以几，不是整条序列长度。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 178" role="img" aria-label="SFT（监督微调） 序列拼接示意：前三个提示 token 的 loss mask 为 0，后三个回答 token 为 1，只有回答位置产生损失项" style="width:100%;max-width:520px"><text x="260" y="16" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">提示与回答拼成一条序列，只有回答位置计分</text><rect x="20" y="44" width="232" height="6" rx="3" fill="var(--diagram-line)" stroke="var(--diagram-line)"/><rect x="260" y="44" width="232" height="6" rx="3" fill="var(--accent)" stroke="var(--accent)"/><text x="136" y="38" fill="var(--muted)" font-size="10" text-anchor="middle">提示：loss mask = 0</text><text x="376" y="38" fill="var(--accent)" font-size="10" text-anchor="middle">回答：loss mask = 1</text><rect x="20" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="56" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">解释</text><rect x="100" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="136" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">熊</text><rect x="180" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="216" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">的年龄</text><rect x="260" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="296" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">5</text><rect x="340" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="376" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">岁</text><rect x="420" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="456" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">[EOS]</text><path d="M256 40V136" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="4 4"/><text x="56" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="136" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="216" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="296" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="376" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="456" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="20" y="126" fill="var(--muted)" font-size="9.5">loss mask</text><text x="56" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="136" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="216" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="296" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="376" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="456" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="260" y="168" fill="var(--muted)" font-size="10" text-anchor="middle">分母是 3 个回答 token，不是 6 个位置</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：一条序列，两组角色，只有回答位置进入损失</p>

图里能看到这三处：提示三个位置 mask = 0、回答三个位置 mask = 1；一条序列一次前向。

课件这里讨论的是 response-only loss；其他工程配方也可能对不同角色或部分提示计分，需说明自己的约定。

### 3. 一个连续的教学例子

把这个例子从头走一遍，下一节讲梯度时还会回到它。

为了单独看清计分过程，图里把完整提示缩写成 `解释 / 熊 / 的年龄`，省略档案和角色标记，回答切成 `5 / 岁 / [EOS]`。这个短提示本身无法推出年龄。以下切分和概率只用于教学。

#### 第一个回答 token 到底由谁预测？

回想[预训练里的错位一位](../../content/collections/cme295/l3-pretraining.md)。先把 `[BOS]` 放进输入，再把原文向前错开一位作为目标。每一列竖着读，上面是模型刚读到的内容，下面是它要预测的下一个 token。

```text
预测行       1       2       3        4        5     6
输入       [BOS]    解释     熊      的年龄      5     岁
目标        解释     熊     的年龄      5        岁   [EOS]
计分         0       0       0        1        1     1
```

第 3 行读到“熊”，要预测提示里的“的年龄”，跳过计分。**第 4 行读到最后一个提示 token“的年龄”，要预测回答里的“5”，从这里开始计分。** 等模型真正读到“5”，已经是第 5 行，该预测“岁”了。这里按预测行编号，掩码跟着目标走。

若教学词表大小为 V，省略批次维度，六行 logits 的形状是 `6 × V`。取出每行目标的概率，得到 6 个数。掩码同样有 6 项，决定平均时保留哪些项。

上图那条序列，假设模型对六个位置的真实 token 分别给出概率：

| 位置 | 目标 token | 概率 p | 本项 −ln p | 属于提示还是回答 |
| --- | --- | --- | --- | --- |
| 1 | 解释 | 0.10 | 2.3026 | 提示 |
| 2 | 熊 | 0.20 | 1.6094 | 提示 |
| 3 | 的年龄 | 0.25 | 1.3863 | 提示 |
| 4 | 5 | 0.50 | 0.6931 | 回答 |
| 5 | 岁 | 0.80 | 0.2231 | 回答 |
| 6 | [EOS] | 0.90 | 0.1054 | 回答 |

这些概率来自不同位置的分布，所以这一列加起来不等于 1——每个位置自己的完整词表分布才加起来等于 1。


交互图解「实验：同样的前向概率，哪些位置参与损失？」见[对应章节源文档](../../content/collections/cme295/l3-sft.md)，构建网站后可在该章节操作。


只看后三行（回答），用原始概率计算，最后再舍入。`−ln(0.50 × 0.80 × 0.90) ÷ 3 ≈ 0.3406`。
六行全算：`(2.3026 + 1.6094 + 1.3863 + 0.6931 + 0.2231 + 0.1054) / 6 ≈ 1.0533`。

例子里提示的损失较大是人为设定的，换一组概率也可能更小。选择只给回答计分，是为了把直接监督集中在助手该写的内容上。

两个损失的计分集合与分母不同，不能比较谁更小就说哪个模型更强。

#### 动手找错，为什么损失更小反而要警惕？

固定上面的六个概率，把计分起点向前或向后挪一行。先找出哪一档漏掉了年龄数字，再看平均损失。实验里高亮的是参与计分的目标。


交互图解「实验：计分起点错一行会怎样？」见[对应章节源文档](../../content/collections/cme295/l3-sft.md)，构建网站后可在该章节操作。


| 从哪一行开始 | 实际监督的内容 | 平均损失 |
| --- | --- | ---: |
| 第 3 行，过早 | 多算了提示末尾的“的年龄” | 0.6020 |
| 第 4 行，对齐 | 数字、单位和结束标记 | 0.3406 |
| 第 5 行，过晚 | 只剩单位和结束标记 | 0.1643 |

最后一档看起来损失最低，却跳过了最想让模型答对的数字。排查自己的训练数据时，可以打印第一项和最后一项参与计分的目标，核对它们是不是预期的回答开头和结尾。

**分母也可能写错。** 记每行的开关为 `mᵢ`，单项损失为 `ℓᵢ`。按有效 token 平均时，`L = Σ(mᵢ × ℓᵢ) / Σmᵢ`。本例回答的损失总和约为 1.0217，若把提示项乘零后仍除以 6，会得到 0.1703，连梯度也缩小了一半。若截断后整条样本只剩提示，分母为 0，需要重新切分或跳过该样本。

### 4. 提示不计损失，梯度去哪里？

先把疑问说出来：提示不计分，那我改提示那边的东西干什么？改了不也没有损失变化吗？

有。因为回答不是凭空算出来的，是**读着提示**算出来的。打个比方：做数学题，题目（提示）不计分，只看答案（回答）。但想让答案更对，你得改的是**读题的方式**——不是改题目本身。

回到位置 4：它要预测"5"，这个预测是用注意力读了提示的三个 token 才做出来的。想让 p("5") 从 0.5 变高，有两条路：

```text
① 改"读提示"的方式——注意力权重，以及处理提示的那些参数
② 改"写回答"的方式——从读到的内容到输出 logits 的那几层
```

①②都用到了参数。Transformer 里所有位置过的是同一套权重，所以"处理提示的参数"不是另一套东西，就是这套共享权重。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 188" role="img" aria-label="梯度回传示意：回答损失反向经过回答表示，再沿注意力路径回到提示表示" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">提示不计损失，但梯度仍能回到提示</text><rect x="20" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="85" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">提示表示</text><text x="85" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">mask = 0</text><rect x="195" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="260" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">回答表示</text><text x="260" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">mask = 1</text><rect x="370" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="435" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">回答损失 L</text><text x="435" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">−ln p 求和</text><path d="M150 83H185" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M187 79L195 83L187 87" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M325 83H360" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M362 79L370 83L362 87" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M435 110V140H85V116" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="5 4"/><path d="M80 122L85 112L90 122" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="260" y="158" fill="var(--accent)" font-size="10" text-anchor="middle">梯度沿注意力路径回传，可更新处理提示的共享参数</text><text x="260" y="178" fill="var(--muted)" font-size="10" text-anchor="middle">“不计损失”不等于“不参与计算”</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：损失从回答位置反向经过注意力路径回到提示表示</p>

用位置 4 把路径走一遍。它的损失是 −ln 0.5 = 0.693。反向传播问的是："每个参数动一点点，这个 0.693 会怎么变？"

```text
预测目标“5”的损失
  ↓ 经输出层回传
第 4 行“的年龄”的隐藏表示
  ↓ 经残差连接和注意力回传
前面层中参与计算的提示表示（第 2、3、4 行）
  ↓
产生这些表示的可训练参数
```

第 1、2、3 行的**预测目标**被排除。提示本身却是第 2、3、4 行的**输入**。把这两组行号分清，就能看懂为什么梯度可以回到提示。

#### 补充手算，一个读提示的参数也能变

把模型缩成一个二选一分类器。假设从提示中读出的特征 `h = 1`，可训练权重为 w，预测“5”的概率是 `p = σ(w × h)`。为单独看清这条路径，假设另外两项损失与 w 无关。

1. 初始 `w = 0`，所以 `p = 0.5`。预测“5”的单项损失对 w 的导数为 `(p − 1) × h = −0.5`。
2. 三个回答目标取平均，得到 `∂L/∂w = −0.5 ÷ 3 ≈ −0.1667`。
3. 取教学学习率 1，梯度下降让 w 从 0 变成约 0.1667，`p` 从 0.5 升到约 0.5416。

这里没有给预测提示文字的任务加分，模型仍学会了怎样利用提示特征。真实网络里的共享权重往往同时影响多个位置。

#### 两种 mask 要分清

两个东西都叫 mask、都和提示有关、都写成 0/1，很容易混。最常见的误解："loss mask = 0" 就是"把提示遮住"——好像模型看不到提示了。

不是。它们是两个独立的开关，管的事不同：

| | 因果 attention mask | loss mask |
| --- | --- | --- |
| 管什么 | 位置能**读**哪些位置 | 哪些位置的**目标项**进损失 |
| 对提示来说 | 回答可读提示（只能向前看） | 提示的 −ln p 不进损失 |
| 改它会怎样 | 改变模型看到的信息 | 只改变损失的范围，模型看到的没变 |

一句话：attention mask 管"看得见什么"，loss mask 管"算不算分"。把提示的 loss mask 设 0，提示还是看得见；只有把提示从 attention mask 里去掉（一般不这么做），提示才真的看不见。

所以优化器更新的也不只是输出回答那几行参数。如果做全参数 SFT（监督微调），所有参与计算且可训练的权重都可能得到梯度；如果做 LoRA，仅指定的增量参数可训练。

### 5. 提示越长，算力花在哪？

response-only loss 有一个直接后果：前向要处理全部 token，但只有回答位置产生损失项。


交互图解「实验：提示变长，计分占比怎么变？」见[对应章节源文档](../../content/collections/cme295/l3-sft.md)，构建网站后可在该章节操作。


这不是说长提示不能训。它意味着：

- 计分占比描述有效目标的数量，不能直接换算成算力占比或样本价值。一条很短的答案也可能需要读完整份档案。
- 如果希望模型练习跨段查证，要保留关键证据。盲目截断开头，可能把出生日期删掉，只留下要求模型猜年龄的问题。
- 若问题是资料经常更新，可以用 RAG 提供新记录，同时用 SFT 教模型按记录作答。打包可减少 padding，但不会自动增加每条样本里的回答长度。

### 6. 什么是高质量 SFT（监督微调）数据？

高质量不等于数量多。课件列出人工对话、合成指令、数学／代码及安全对齐等类型，数量可从较少样本到大规模指令集——但一条样本好不好，看的不是数量，是下面三组东西。每组都说清楚了"错了会怎样"。

**内容对不对**

- 回答正确、有事实依据。错了的样本会教模型说错话。
- 拒答和可回答的平衡。大多数样本都以"不能"开头，模型会学会过度拒答。

**风格像不像**

- 风格要与指令对应。“只写年龄”和“解释怎么算”可以有不同长度的示范。相同指令下互相冲突的示范才值得排查。
- 长度匹配任务。只示范超长解释，需要简短回答的任务会变差。

**数据干不干净**

- 任务覆盖和提示分布要贴近真实使用场景。
- 训练集和验证集要隔离，否则验证分数是假的。

行为异常应先查数据，不要默认再加一阶段训练就能修好——上面任何一条出问题，表现都像"模型变笨了"。

还有一个容易漏的细节。**多轮对话要额外标注：** 一条多轮样本里通常有多个 assistant 回合，哪些回合参与监督、工具调用字段怎么处理，都需要在模板里写清楚。把所有回合都计分，可能把中间的错误尝试也当成要模仿的目标。

### 7. SFT（监督微调）、提示工程与 RAG 的区别

一句话：三者改的是不同的东西。

```text
提示工程：改当前这次输入。权重不变。
RAG：     改当前这次输入（加上检索到的资料）。权重不变。
SFT：     改权重。输入不变，模型的倾向变了。
```

什么时候用哪个？看你缺的是什么：

| 你缺的是 | 用什么 | 为什么 |
| --- | --- | --- |
| 模型不知道某条信息 | RAG | 信息在变，写进权重很快过期 |
| 模型不知道怎么按格式回答 | 提示工程 | 一次说清就行，不用训 |
| 提示写了也没用，每次都答不到点上 | SFT | 行为模式要练进权重 |
| 模型缺某个领域的整体能力 | mid-training 或继续预训练 | 几条样本不够，要一批数据 |

可以先用提示验证需求，再根据失败原因选择检索或微调。若决定训练，下一章的 [LoRA](../../content/collections/cme295/l3-lora.md) 会讨论哪些参数需要更新。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 156" role="img" aria-label="对比示意：提示工程与 RAG 改变上下文而权重不变，SFT（监督微调） 改变权重" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">三种改法：改上下文，还是改权重？</text><rect x="20" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="93" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">提示工程</text><text x="93" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">系统提示、few-shot</text><text x="93" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">权重不变</text><rect x="186" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="259" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">RAG</text><text x="259" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">检索资料进上下文</text><text x="259" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">权重不变</text><rect x="352" y="38" width="146" height="78" rx="6" fill="var(--soft)" stroke="var(--accent)"/><text x="425" y="60" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">SFT（监督微调）</text><text x="425" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">示范回答训练</text><text x="425" y="98" fill="var(--accent)" font-size="9.5" text-anchor="middle" font-weight="600">权重改变</text><text x="260" y="142" fill="var(--muted)" font-size="10" text-anchor="middle">改上下文立即生效、可撤销；改权重持久，需要训练与版本管理</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：前两者只改上下文，SFT（监督微调）改权重</p>

Mid-training 和 SFT 的边界不固定——都是"用数据改权重"，差别主要在数据规模和目标（领域知识 vs 回答行为），名称依训练方案而异。

### 理解检查

<details><summary>输入行已经读到“5”，它还在学习预测“5”吗？</summary><p>这一行的目标是“岁”。预测“5”的那一行刚读完“的年龄”。</p></details>
<details><summary>计分起点晚了一行，为什么数字 5 还出现在输入里？</summary><p>原文照常作为输入。模型仍会练习看到 5 后写“岁”，只是失去了直接预测 5 的那一项损失。</p></details>

<details><summary>提示 token 不计损失，是否意味着它的 embedding 永远不更新？</summary><p>不意味着。回答位置可通过注意力依赖提示表示，梯度可能沿这条路径回传。只要该参数可训练，就可能更新。</p></details>
<details><summary>为什么把全文 CE 和回答 CE 的大小拿来排名不合理？</summary><p>它们在不同目标项和不同分母上取平均；提示本身可能更难或更易。要比较模型，必须固定评分集合与数据。</p></details>
<details><summary>一条样本提示 2000 token、回答 100 token，意味着什么？</summary><p>前向要处理 2100 个位置，但只有约 4.8% 产生损失项。算力主要花在读提示上，监督信号密度低。</p></details>
<details><summary>loss mask 设为 0 和 attention mask 屏蔽，效果一样吗？</summary><p>不一样。前者只把该位置的目标项移出损失，信息仍可被后续位置读取；后者直接切断可见性。两者控制的对象不同。</p></details>


## LoRA：用小矩阵学习权重增量

### 1. 为什么不必每次更新全部参数？

PDF 第 53–56 页。接着[上一章的 SFT](../../content/collections/cme295/l3-sft.md)想。我们已经有了玩偶档案和“5 岁”这样的示范，也知道只给回答计分。现在反向传播算出了梯度，接下来要让优化器改哪些参数？

全参数微调允许更新整个模型，通常还要为大量参数保存梯度和优化器状态。LoRA（Low-Rank Adaptation，低秩适配）提出一个可验证的假设，针对某个任务，或许只需要少数几个独立的调整方向，就能得到足够好的结果。它属于参数高效微调（PEFT）方法。

**保留并冻结原权重 W₀，另加两个可训练矩阵 A、B。** SFT 决定用哪些示范、怎样算损失，LoRA 决定用哪些参数去降低这个损失。两者可以一起用。

#### “低秩”到底限制了什么？

想象四盏灯各有一个亮度旋钮。现在只给你一个总旋钮，转动一次，四盏灯的亮度分别改变 `+2、+4、+6、−1`。转动两倍，变化就变成 `+4、+8、+12、−2`。你能让变化很大，却不能只改第三盏灯而保持其他三盏不动。

这就是秩 1 的直觉。**秩衡量能独立变化的方向数。** 模型能学到每盏灯跟着旋钮怎样变化；学好并固定这套比例后，不同输入决定旋钮转多少。低秩限制的是方向的自由度，跟数值大小是两回事。

### 2. 矩阵约定：为什么 A 和 B 是这两个形状

从一个要求倒推：改动量 ΔW 要能加到 W₀ 上，所以必须和 W₀ 同形状，是 d_out × d_in。LoRA 把这个矩阵拆成两个"瘦长"矩阵相乘：

```text
x ∈ R^(d_in)                输入
W₀ ∈ R^(d_out × d_in)       冻结的基座权重
A ∈ R^(r × d_in)            新加，把 d_in 维压到 r 维
B ∈ R^(d_out × r)           新加，把 r 维展开回 d_out 维
ΔW = s·B·A，常见 s = α/r    改动量，形状和 W₀ 一样
输出 y = W₀x + s·B·(A·x)
```

r 是**秩的上限**，通常远小于 d_in、d_out。r 越小，A 和 B 越瘦，改动量被限制得越死。α/r 是常见的缩放约定，不是唯一变体；本页手算取 s = 1。

<figure class="rlhf-map"><figcaption>图 1 · 同一个列向量 x 走两条路，最后逐项相加（教学维度）</figcaption><div><span>输入 x<br>4 × 1</span><b>→</b><span>冻结 W₀<br>4 × 4</span><b>→</b><strong>基础输出 W₀x<br>4 × 1</strong></div><div><span>同一个 x<br>4 × 1</span><b>→</b><span>A 得到 1 个数<br>B 展开为 4 维</span><b>→</b><strong>增量 sB(Ax)<br>4 × 1</strong></div></figure>

**先乘 A，为什么写成 BA？** 矩阵作用在右边的列向量上，从 `B(Ax)` 最里面开始读。只要乘法顺序不变，就有 `B(Ax) = (BA)x`。训练时可以先算小向量 Ax，省去显式构造整张增量矩阵。这里采用列向量约定，换成按行存放样本时要相应转置。

### 3. 参数量到底少了多少？

只算一个线性层，忽略偏置。原权重有 `d_out × d_in` 个数。A 有 `r × d_in` 个数，B 有 `d_out × r` 个数，所以新增可训练参数共 `r × (d_in + d_out)` 个。代入单个 4096×4096 矩阵，r = 8：

```text
全参数矩阵：4096² = 16,777,216
LoRA：     8×4096 + 4096×8 = 65,536
比率：     65,536 / 16,777,216 ≈ 0.39%，约 1/256
```

#### 试一试，r 翻倍会怎样？

固定这个方阵，切换 r。观察 A、B 的形状和可训练参数总数。百分比的分母固定为原矩阵的参数量。


交互图解「实验：一个投影层需要训练多少参数？」见[对应章节源文档](../../content/collections/cme295/l3-lora.md)，构建网站后可在该章节操作。


从 8 调到 16，新增参数翻倍到 131,072。调到 64 时一共有 524,288 个，为原矩阵的 3.125%。这些都是**一个投影层**的数字。若两个同形状的投影各用 r = 8，各自训练独立适配器，也要 131,072 个参数。预算相同，能调整的层和方向却不同。

再看**省的是什么、不省的是什么**。

| | 全参微调 | LoRA | 省了吗 |
| --- | --- | --- | --- |
| 可训练参数 | 全部 | 只有 A、B | 省（约 1/256） |
| 梯度 | 每个参数一份 | 只有 A、B | 省 |
| 优化器状态（以 Adam 为例） | 为所有可训练权重保存一阶和二阶矩 | 仅为 A、B 保存 | 省 |
| W₀ 的存储 | 要 | 要 | **不省** |
| 前向反向的激活值 | 需要 | 仍需保留反向传播所需的中间量 | 取决于实现 |

所以"参数降到 1/256"**不等于显存降到 1/256**。省的主要是"训练状态"那部分，模型本身还是那么大。

### 4. 手算一次 LoRA 前向

取 d_in = d_out = 4、r = 1。W₀ 是 4×4 单位矩阵（16 个参数），A 是 1×4，B 是 4×1，合计 8 个参数——比全参省一半，而且能手算。

```text
W₀ = 单位矩阵         A = [1, −1, 0, 0]         B = [0.2, 0.4, 0.6, −0.1]ᵀ
x = [2, 1, 0, 1]ᵀ
```

分两路算，最后加起来：

```text
基础路：W₀x = [2, 1, 0, 1]ᵀ

增量路：
  A·x = 1×2 + (−1)×1 + 0×0 + 0×1 = 1        ← 把 4 维压成 1 个数
  B·(A·x) = 1 × [0.2, 0.4, 0.6, −0.1]ᵀ       ← 再按 B 展开回 4 维
         = [0.2, 0.4, 0.6, −0.1]ᵀ

合起来：y = [2.2, 1.4, 0.6, 0.9]ᵀ
```

#### 试一试，只改变输入，增量会怎样？

把上面的 A、B 固定住。A 只计算 `x₁ − x₂`，这个差就是总旋钮的读数。先猜前两项相等时会发生什么，再切换三组教学输入。


交互图解「实验：同一组 A、B，换输入会怎样？」见[对应章节源文档](../../content/collections/cme295/l3-lora.md)，构建网站后可在该章节操作。


`Ax = 1` 时加一个 B，`Ax = 0` 时增量消失，`Ax = −1` 时减一个 B。**三次使用的 ΔW 完全一样，变化的是 ΔW 对当前输入产生的作用。** 即使增量为零，也不能据此断定适配器没有学到东西。

#### 把增量矩阵摊开来看

```text
       [ 0.2  −0.2   0   0 ]
BA  =  [ 0.4  −0.4   0   0 ]
       [ 0.6  −0.6   0   0 ]
       [−0.1   0.1   0   0 ]
```

第一列是 B，第二列是它的相反数，其余两列全零。只有一列独立，所以这个 `4 × 4` 矩阵的秩是 1。若 r = 2，就可以把增量写成 B 的两列分别乘以两个系数再相加。两列若在同一条直线上，实际秩仍可能只有 1。

### 5. 初始化、合并、切换任务

#### 初始化：让一开始的增量为零

常见做法是 **A 随机初始化、B 初始化为零**。这样训练开始时 s·B·A = 0，模型行为和基座完全一样，然后慢慢长出改动量。

如果 A 和 B **都**初始化为零，乘积的梯度一开始也会是零——两边都不知道该往哪动，训练卡住。

#### 补充手算，B 等于零时，谁先学？

用第 4 节的 x 和 A，从 `B = 0` 重新开始。为了只看清一次更新，暂用平方误差 `L = ½Σ(yᵢ − tᵢ)²`，目标向量 `t = [2.2, 1.4, 0.6, 0.9]ᵀ`。这是一道单层回归教学题，语言模型的 SFT 仍可以用交叉熵。

1. **前向。** `Ax = 1`，但 B 全零，所以 `y = W₀x = [2, 1, 0, 1]ᵀ`。输出误差 `g = y − t = [−0.2, −0.4, −0.6, 0.1]ᵀ`，损失是 0.285。
2. **反向。** B 每个元素乘的都是 1，改动它会立刻影响输出。A 算出的数还要乘上全零的 B，此刻改变 A 对输出没有影响。因此第一步 B 有梯度，A 的任务梯度为零。
3. **更新。** 取学习率 0.5，用普通梯度下降得到 `新 B = 0 − 0.5g = [0.1, 0.2, 0.3, −0.05]ᵀ`。新输出为 `[2.1, 1.2, 0.3, 0.95]ᵀ`，损失降为 0.07125。W₀ 从头到尾没动。

<details><summary>展开看矩阵梯度，为什么下一步 A 也能学？</summary><p>本例 s = 1。对 B 的梯度是 g(Ax)ᵀ，形状为 (4 × 1)(1 × 1) = 4 × 1。对 A 的梯度是 (Bᵀg)xᵀ，形状为 (1 × 1)(1 × 4) = 1 × 4。第一次 B 全零，Bᵀg 为零。更新 B 后重新前向，用新的误差计算，Bᵀg = −0.1425，梯度就能传到 A。</p></details>

#### 合并：训完可以并回 W₀

训练结束后可以预先计算 `W_merge = W₀ + sBA`。由分配律，`W_merge x = W₀x + sB(Ax)`。合并后只需一次线性变换，浮点舍入可能带来微小差异。

但不是所有场景都能合并——量化、动态路由、多适配器同时服务，这些配置下通常保持 W₀ 和 A、B 分开。

#### 切换：一个基座，多组适配器

不合并的话，W₀ 只存一份，不同任务各存一组很小的 A、B。切任务就是换 A、B。

但"切换"需要有人告诉系统当前是哪个任务——模型不会因为存了多组适配器就自动判断该加载哪组。

### 6. LoRA 应该放在哪些层？

课件第 55 页标出了注意力模块，第 56 页又特别强调前馈网络（FFN）。回想 Transformer 的一层，注意力负责从不同位置汇集信息，FFN 在每个位置变换特征。两处都有可以添加 LoRA 的线性层。

- **选位置。** 可以比较只在注意力的 Q、V 投影添加适配器，以及把 FFN 投影也纳入的方案。矩阵大小可能不同，逐层算参数再求和。
- **选 r。** 先固定数据、目标层和评测任务，再改变 r。记录任务质量、峰值显存和训练时间。若同时改了层数和秩，就很难判断哪一项起了作用。

不能把"只改 Q/V 永远最好"或"LoRA 与全参效果必然相同"当成结论。参数更少意味着约束更强，约束够不够要在任务验证集上评估。

### 理解检查

<details><summary>为什么 LoRA 用 8 个参数就能给一个 16 项的矩阵加上改动？</summary><p>这 16 项受同一对 A、B 约束，不能独立指定。第 4 节中第二列必须是第一列的相反数，因为给定的 A 是 [1, −1, 0, 0]。</p></details>
<details><summary>换了一个输入，增量恰好为零，能说明 B 全是零吗？</summary><p>不能。即使 B 非零，只要这个输入满足 Ax = 0，B(Ax) 就会为零。</p></details>

<details><summary>LoRA 是否不需要反向传播？</summary><p>仍需反向传播计算适配器梯度。冻结基础权重只是让它不被更新，不代表模型前向和必要的梯度计算消失。</p></details>
<details><summary>LoRA 是训练阶段还是另一种目标函数？</summary><p>它主要是参数化与更新方式。可以结合 SFT（监督微调）等目标，不能与"监督微调"当作互斥选项。</p></details>
<details><summary>r 足够大，就和全参数微调一样吗？</summary><p>当 r 达到输入与输出维度中较小的那个值，BA 能表示该层的任意增量。但训练 A、B 和直接训练 W 的优化过程仍有区别，其他冻结的层也不会因此更新。</p></details>
<details><summary>参数降到 1/256，显存也降到 1/256 吗？</summary><p>不会。仍需存储 W₀ 和必要的激活值。主要节省的是梯度和优化器状态。</p></details>


## 偏好数据：怎样表达“回答 A 比 B 好”？

### 1. 为什么示范好答案还不够？

PDF 第 57–69 页。回想 [SFT（监督微调）](../../content/collections/cme295/l3-sft.md)。如果示范都很简洁、友善，模型可以从中学习这种写法。但只给一条示范，我们没有明确告诉模型，面对另一条也说得通的回答，人会选哪一条。

比如问：“给我推荐一种和泰迪熊一起做的活动。”

- 回答 A：“给小熊读一本故事书，每翻一页就替它猜猜接下来会发生什么。”
- 回答 B：“别再花时间陪它。”
- 回答 C：“给小熊读故事。”

**先自己选一次。** A 和 B 之间容易选，B 没有给出活动。把 B 换成 C，事情就有意思了。A 给了具体玩法，C 一眼就能读完。两条都符合要求，怎样取舍取决于评价标准。

<figure class="rlhf-map"><figcaption>图 1 · 同一个问题，两种教学信号</figcaption><div><span>SFT<br>给出示范 A</span><b>→</b><span>逐个预测 A 的词</span><b>→</b><strong>学习怎么写 A</strong></div><div><span>偏好对<br>同时保留 A、C</span><b>→</b><span>按“玩法具体”比较</span><b>→</b><strong>记录 A 优于 C</strong></div></figure>

比较已有回答往往比从头写范文容易，这也是课件第 60–63 页介绍偏好采集的动机。注意，单独一个“A 胜”并没有写出获胜原因。我们知道这次为了具体而选 A，模型却可能从大量类似样本中学到“越长越好”。

### 2. 三种标注形式

课件第 64–67 页介绍三种记法。沿用这三条教学回答，假设标注指南（rubric）要求先检查有没有推荐活动，再优先考虑玩法是否具体。试试把一次判断记成三种形式。

```text
Pointwise：给每个回答单独打分       A = 4/5，B = 1/5，C = 3/5
Pairwise： 同一提示下比较两个回答    A 优于 B，A 优于 C，C 优于 B
Listwise： 给多个回答排序           A > C > B
```

三种各有代价：

| 形式 | 好处 | 难点 |
| --- | --- | --- |
| Pointwise | 灵活，一条数据只用看一个回答 | 不同人打分尺度不同：你的 4 分是我的 3 分 |
| Pairwise | 不用先统一“几分算好” | 要同时读两条，还要处理平局和分歧 |
| Listwise | 一次得到完整顺序 | 候选多时排序成本高，一致性也难保证 |

#### 一份排序能拆出多少对？

把 `A > C > B` 拆开。A 可以和 C、B 各比一次，C 还可以和 B 比一次，共 `2 + 1 = 3` 对。一般地，n 条候选两两配对有 `n × (n − 1) ÷ 2` 种组合。除以 2 是因为 A 和 C 交换显示位置，仍是同一对。

这里有两个容易忽略的区别。第一，从排序拆出的三对共用一次判断，不能当作三位独立标注者的意见。第二，`A > C` 只说明顺序，无法还原 A 得 4 分、C 得 3 分，也看不出两者相差多少。

### 3. 一条标准偏好对长什么样？

成对比较落到训练数据上，就是一个三元组：

```text
x：   提示                          "给我推荐一种和泰迪熊一起做的活动"
y_w： 被偏好的回答（chosen）       "给小熊读一本故事书，每翻一页就替它猜猜接下来会发生什么。"
y_l： 较不偏好的回答（loser）      "别再花时间陪它"
标签：在 x 下，y_w ≻ y_l           （≻ 读作"优于"）
```

`y_w` 和 `y_l` 分别表示 winner 和 loser，数据文件中也常写成 `chosen` 和 `rejected`。A、B、C 只是候选编号。若比较 C 和 B，C 会进 chosen；若按具体程度比较 A 和 C，C 又会进 rejected。**输过一次的回答，放到另一对里仍然可能赢。**

同一对必须共享提示和相关上下文。如果一边收到“只用一句短语”，另一边收到“详细描述玩法”，就无法判断差异来自回答质量还是任务要求。交换左右位置时，标签也要跟着回答走。

#### 动手标注，五个人意见不一致怎么办？

固定原来的问题，只比较 A 和 C。下面三组是模拟投票，方便大家练习读数据。每人可以选 A、选 C 或判平。先猜结果，再切换评价标准，看看哪条会被放进 chosen。


交互图解「实验：五张选票能组成一条偏好对吗？」见[对应章节源文档](../../content/collections/cme295/l3-preferences.md)，构建网站后可在该章节操作。


本实验约定，超过全部五票的一半才能胜出，平局票也算进总人数。优先具体时，A 得 `4 ÷ 5 = 80%` 的票。优先简洁时，C 得四票。第三组两人选 A、两人选 C、一人判平，先保留原票，复核标准，不强行造出赢家。

**个人判平和群体分歧要分开。** 一人判平说明他认为两条相当；两人各选一边则说明他们意见相反。两种情况都可能没有赢家，但需要复核的原因不同。课件第 69 页也提到可以记录偏好强弱，例如“略好”和“明显更好”。普通的二选一标签会丢掉这些细节。

这里的 80% 是这五名模拟标注者中选 A 的比例。它既不能直接当作语言模型生成 A 的概率，也不能当作下一章评分器已经学到的预测值。

### 4. 候选与标签从哪里来？

一条偏好对要经过两步：先有候选，再有人（或程序）来比较。

<div class="flow"><span class="chip">目标分布中的提示</span><span class="arrow">→ 模型采样／改写 →</span><span class="chip">同提示多个候选</span><span class="arrow">→ 人工或评判器比较 →</span><span class="chip">偏好对</span></div>

**先选问题。** “目标分布”就是实际希望模型处理的各类问题及其出现频率。若用户常常需要简短建议，训练集却全是长篇策划，标注再认真，也很难覆盖用户真正的取舍。

**再选候选。** 可以让模型对同一提示多次采样、换模型生成，或由人改写。A 和 B 能检查是否回应了请求，A 和 C 更适合检查细微的风格取舍。完全相同的两份文本没有可供比较的内容差异。

**标签**从哪来：人类标注、任务规则（比如代码通过测试）、或者让另一个模型当裁判。来源不同，质量特性不同，数据里应该标清楚。

#### 用模型当裁判的坑

让模型批量打标签也可能把裁判自身的偏差带进来：

- **长度偏好**：更长的回答更容易被判"更好"，哪怕内容没多。
- **位置偏好**：放在前面的候选更占便宜。
- **风格偏差**：礼貌、结构化、带列表的回答得分高，不管对不对。

做个小检查。第一次把 A 放左边、C 放右边，第二次交换位置，评价标准保持不变。如果裁判两次都选左边，就标记这对样本复核。一次翻转也可能来自随机性，要跨多对样本重复观察，才能判断是否存在系统性的位置偏好。

BLEU、ROUGE 衡量与参考文本的重合程度，无法直接代表人的偏好。保存数据时，除三元组外还可以留下标注来源、评价标准、原始投票和显示顺序，方便追查分歧。

### 5. 偏好优化和 SFT 的本质区别

SFT 学的是"答案长什么样"：给一个示范，让模型给这个示范的概率变高。偏好优化学的是"答案之间差在哪"：给两个回答和谁更好，让模型拉开它们的差距。

这个区别决定了一件事：**不能把坏回答直接当 SFT 的目标去训。** 那是在教模型模仿坏回答。坏回答在偏好数据里的角色是"被比下去的那一个"，它的信息在"关系"里，不在文字本身。

一个细微之处，SFT 的 [softmax 交叉熵](../../content/collections/cme295/basics.md#part-8)也会影响非目标 token。目标 token 的概率上升时，其余 token 的**概率总和**会下降，单个候选却未必都下降。偏好对额外指明了哪一条完整回答在这次比较中落选。

<figure class="rlhf-map"><figcaption>图 2 · 同一条 A ≻ B 的记录，接下来交给谁？</figcaption><div><span>经典 RLHF</span><b>→</b><span>用偏好对训练评分器</span><b>→</b><strong>给新回答打分<br>再优化生成策略</strong></div><div><span>标准离线 DPO</span><b>→</b><span>两份模型都读 A 和 B</span><b>→</b><strong>比较相对概率变化<br>更新生成策略</strong></div></figure>

可以接着读[奖励模型如何学会评分](../../content/collections/cme295/l3-rlhf.md)，再看 [DPO 怎样直接使用偏好对](../../content/collections/cme295/l3-dpo.md)。标注者只需告诉我们选了谁，无须指定 A 应该得多少奖励分。

### 6. 偏好数据不能修复所有错误

什么时候该用偏好优化，什么时候该回去查 SFT（监督微调）数据？看模型出的是什么问题：

| 现象 | 一种可能的原因 | 可以先检查什么 |
| --- | --- | --- |
| 回答都对，但语气、长度、格式不合要求 | 模型不知道"哪种更好" | 偏好优化 |
| 回答事实错误、答非所问 | 模型不知道"什么是对的" | 查 SFT 数据：标签错、覆盖缺 |
| 过度拒答 | SFT 数据里"不能"太多 | 查 SFT 数据 |
| 训练集胜率很高，但真实使用变差 | 评判器偏差被利用 | 查偏好标签 |

如果 A 正确、B 错误，并且标注者核实过事实，这对数据也能提供纠错信号。反过来，如果两条都算错了，只选“语气更自然”的一条，标签里依然没有正确解法。此时应先补充可靠示范或可核验的答案，再决定如何训练。

偏好训练的评估也因此要包含事实性、帮助性、格式约束与未见任务，而不只看训练集胜率。一个极其礼貌但事实错误的回答，胜率再高也没有完成任务。

### 理解检查

<details><summary>只知道 A 胜 B、C 也胜 B，能推出 A 胜 C 吗？</summary><p>不能。两条记录都没有区分 A 和 C，需要直接比较或查看更完整的排序。</p></details>
<details><summary>五个人中有四个选 A，应该把 0.8 填成 A 的奖励分数吗？</summary><p>不用。0.8 描述这组人的投票比例。标准偏好对可以只保存谁胜谁负，原始票数另存用于复核。</p></details>

<details><summary>为什么一对回答要对应同一个提示？</summary><p>这样比较的差异主要来自候选回答，而不是任务本身不同。奖励模型或 DPO 都需要明确提示条件。</p></details>
<details><summary>AI 生成标签还能直接叫 Human Feedback 吗？</summary><p>应说明标签来源。经典 RLHF（基于人类反馈的强化学习）的 HF 来自人类偏好；用 AI 反馈或可验证规则时不要掩盖这种区别。</p></details>

来源：PDF 第 58–69 页及对应字幕；候选内容为教学构造。


## RLHF（基于人类反馈的强化学习）：先学奖励，再优化回答策略

### 1. RLHF（基于人类反馈的强化学习）由哪两步组成？

PDF 第 70–86 页。RLHF（基于人类反馈的强化学习） = Reinforcement Learning from Human Feedback。经典配方先把人类偏好拟合成奖励模型，再用奖励信号优化生成策略。

回想 SFT。给模型一篇好范文，它可以学着写。如果老师只圈出了两篇作文中更好的一篇，我们又能教模型什么？先教一个评分器判断老师会选哪篇，再让写作者自己练习，根据评分调整写作习惯。

<figure class="rlhf-map"><figcaption>图 1 · 先看每一轮谁在学习</figcaption><div><span>人比较 A 和 B</span><b>→</b><span>预测人的选择</span><b>→</b><strong>更新评分器 RM</strong></div><div><span>模型自己写回答</span><b>→</b><span>冻结的 RM 打分</span><b>→</b><strong>更新生成模型 Policy</strong></div></figure>

沿用上一节的例子：同一个提示问“推荐一种和泰迪熊一起做的活动”，人更喜欢 A“读故事书”，而不是 B“别再花时间陪它”。这条标签只比较了 A 和 B。如果模型明天写出 C“带它去拍照”，谁来评价 C？每次请人重新比较，成本高，也很难跟上生成速度。经典 RLHF（基于人类反馈的强化学习）先用已有比较训练一个评分器，再让它给新采样的回答打分。这样可以复用人的判断，但评分器也会判错。

**奖励模型与生成模型不是同一个角色。** RM 输出分数，policy 输出 token 概率。两者可能使用相似主干，但训练目标和使用方式不同。

### 2. 奖励模型的输入与输出

上一节说，先用偏好训练一个评分器。现在把上一节那对回答分别喂给它：

```text
（提示 x，回答 A）→ 2.0
（提示 x，回答 B）→ 0.0

输入：(提示 x，完整候选回答 y)
输出：一个实数 rφ(x,y)
```

`φ` 是评分器的参数。比如把同一提示分别和 A、B 配成输入，评分器给 A 打 2 分，给 B 打 0 分。**这不是满分 2 分的量表。** 在下面的成对模型里，2 对 0 与 102 对 100 给出相同的偏好概率，因为分差都是 2。单看一个分数，不能把它解读成事实正确率。

实现时，可以在读完整条回答后的隐藏表示上接一个输出层，只输出一个数，而不是词表上的一组概率。

#### 同一个 Transformer，为什么能做两种工作？

课件第 79 页介绍了给预训练模型接上评分用的输出层。把隐藏向量想成模型读完文本后整理的一行信息。最后接多少列权重，就能把这一行信息变成多少个输出。下图采用行向量，隐藏维度和词表大小都是教学设定，省略偏置。

<figure class="rlhf-map"><figcaption>图 2 · 两种输出层的形状（两条路径分别看）</figcaption><div><span>读到当前前缀<br>1 × 4</span><b>×</b><span>语言模型头<br>4 × 6</span><b>→</b><strong>1 × 6<br>六个候选的 logits</strong></div><div><span>读完提示和回答<br>1 × 4</span><b>×</b><span>奖励头<br>4 × 1</span><b>→</b><strong>1 × 1<br>一个奖励分数</strong></div></figure>

上面一行接 softmax，回答“下一个 token 可能是什么”。下面一行给每条完整回答各算一个分数。要估计人更喜欢哪条，还得把两个分数放在一起比较。

### 3. Bradley–Terry：把分差变成偏好概率

人只标了“A 优于 B”，没有给出标准分数。怎样用这条标签训练评分器？分三步。

**第一步：只看分差。** 记 `y_w` 为人选中的回答，`y_l` 为另一个回答。评分器还没学好时，完全可能给 `y_w` 更低的分。要检查的是 `d = r_w − r_l`，而不是两个分数各自接近几分。

**第二步：把分差换成概率。** 设 `p` 是人会选中 `y_w` 的预测概率。Bradley–Terry 模型假设“选它”和“选另一个”的概率之比等于 `exp(d)`：

```text
p / (1 − p) = exp(d)

两边解出 p：
  p = exp(d) / (1 + exp(d))
    = 1 / (1 + exp(−d)) = σ(d)      ← 分子分母同除 exp(d)
```

这就是这里用 sigmoid（激活函数） 的原因：`d = 0` 时 `p = 0.5`，两边各一半机会；把两个回答对调，`d` 变号，`p` 也随之翻转成 `1 − p`。这是建模假设，不是说人一定按这个公式选择。

**第三步：用人的选择计分。** 把“选 A 还是选 B”当作二选一分类。第二步给出模型预测人会选 `y_w` 的概率，对这个概率取负对数，就是这条偏好标签的交叉熵。训练时再对许多对回答求平均：

```text
L_RM（奖励模型损失） = −E[ln σ(r_w − r_l)]
E：对训练集中的许多偏好对取平均
```
**手算一对（教学数字）：** 人选 A，评分器给 A、B 都打 0 分，此时偏好概率为 0.5，损失约 0.6931。若后来 A 得 2 分、B 仍是 0 分，分差变成 2，`σ(2) ≈ 0.8808`，损失降到约 0.1269。降低的是**评分器预测人的选择时的损失**；此时还没有更新生成模型。


交互图解「实验：奖励分差怎样影响成对偏好概率？」见[对应章节源文档](../../content/collections/cme295/l3-rlhf.md)，构建网站后可在该章节操作。


切换上面的实验，尤其看分差为负的那一档：人的标签没变，变的是评分器把分数排反了，所以损失比同分时更大。

#### 动手算一次，谁把分数改高了？

**补充手算，以下均为教学数据。** 暂时把奖励头缩小到只有一个可训练权重 `w`。假设冻结的主干给 A、B 提取的特征分别为 1 和 0，评分规则是 `分数 = w × 特征`。这样 A 得 w 分，B 得 0 分，分差正好是 w。

1. 从 `w = 0` 开始。两条回答同分，预测人选 A 的概率是 0.5。
2. 人选了 A。对这条标签，损失 `−ln σ(w)` 对 w 的梯度是 `σ(w) − 1 = −0.5`。负号表示把 w 调大一点，损失会下降。
3. 为方便手算，取学习率 2。梯度下降给出 `新 w = 0 − 2 × (−0.5) = 1`。重新评分后，A 得 1 分、B 得 0 分，预测人选 A 的概率变为 0.7311，损失降到 0.3133。

人只选了 A，**没有人指定 A 应该得 1 分**。B 一直为零是因为这里把它的特征设成了零。真实网络共享许多参数，更新后两条回答的得分都可能变。

### 4. 为什么奖励不能当真理？

在这套经典配方里，RM 把有限的人类比较推广到新回答。换一种训练方法，也可以用程序测试给代码评分，或像[下一章的 DPO](../../content/collections/cme295/l3-dpo.md)那样直接利用偏好对。

但它只能近似：

- **会学捷径。** 它从有限标签里学规律，可能学到“回答长就更好”“带某些礼貌词就高分”。
- **会判错陌生任务。** 标签有分歧、覆盖不足时，新问题它未必判得准。

所以验证要看排序质量与各类失效，不能只看训练损失。也正因为它会错，下一步才需要 KL 约束把 policy 拉在参考策略附近。

### 5. 第二步：优化 policy

这一节里的"策略"（policy）不是一个新东西，就是**你正在训的那个模型**：给它一个提示，它会按某个概率分布吐出回答。三个符号各指一份东西：

- `πθ`：当前正在更新的那份模型（`θ` 是它的参数）。
- `π_ref`：训练前的一份快照，冻结不动。
- `rφ`：第一步训好的奖励模型，也冻结。

课件第 84–86 页从 SFT 模型开始训练策略。可以把同一个检查点想成两份副本，一份继续练习，一份保持原样。冻结表示参数不更新，模型仍然可以参与计算。

<figure class="rlhf-map"><figcaption>图 3 · 用同一条新回答做两项检查</figcaption><div><span>SFT 起点</span><b>→</b><span>当前策略采样回答</span><b>→</b><strong>记录生成概率</strong></div><div><span>冻结的参考策略</span><b>→</b><span>读同一提示和回答</span><b>→</b><strong>提供参考概率</strong></div><div><span>冻结的评分器</span><b>→</b><span>读同一提示和回答</span><b>→</b><strong>提供奖励分数</strong></div></figure>

#### 评分器给 A 打了 1 分，生成模型就更常写 A 了吗？

还没有。沿用上面的教学评分器，假设只有 A、B 两种完整回答。生成模型最初各用一半概率选它们。现在同时有三个数，每个数回答的问题都不同。

| 问题 | 谁给出答案 | 数值 |
| --- | --- | --- |
| A 得了几分？ | RM | 1 分 |
| 评分器预测人会选 A 的概率是多少？ | 比较 A、B 的分差 | 73.11% |
| 模型自己生成 A 的概率是多少？ | Policy | 50% |

#### 一次策略更新怎样改变概率？

**补充示例，先单独看奖励，暂不加 KL。** 把生成模型也简化到只有一个可调参数 `z`，它控制 A 的生成概率 `p = σ(z)`，B 的概率为 `1 − p`。前面调的是评分器的 w，现在只调生成模型的 z。

1. **先估计平常能得几分。** 从 `z = 0` 出发，平均奖励是 `0.5 × 1 + 0.5 × 0 = 0.5`。用它作本次更新的基准。
2. **让模型自己抽一次。** 假设抽到了 A，得 1 分，比基准高 `1 − 0.5 = 0.5`。这个“比预期好多少”的量叫优势（Advantage），记作 `Adv`。抽到 B 则为 `−0.5`。
3. **让这次经验影响下次选择。** 对这次抽到的 A，最小化 `L = −Adv × ln p`。把优势当作固定反馈，正优势会鼓励提高这条回答的概率。若抽到 B，负优势会促使模型降低 B 的概率。

<details><summary>展开手算，看看生成 A 的概率怎样从 50% 变到约 56.22%</summary><p>因为 p = σ(z)，所以 ln p 对 z 的导数是 1 − p。损失梯度为 −Adv × (1 − p) = −0.5 × 0.5 = −0.25。取教学学习率 1，更新后 z = 0 − 1 × (−0.25) = 0.25。于是 p = σ(0.25) ≈ 0.5622。评分器仍给 A 打 1 分。</p></details>

#### 完整回答只有一个分数，怎么传到每个 token？

把 A 示意切成 `读 / 故事书 / [EOS]`。生成整句的概率是每一步条件概率的乘积，取对数以后就能拆成三项。这里的切分只为教学，实际 tokenizer 可能不同。

```text
每一步都看同一个提示 x
p₁ = P(读 | x)
p₂ = P(故事书 | x, 读)
p₃ = P([EOS] | x, 读, 故事书)

样本损失 = −Adv × (ln p₁ + ln p₂ + ln p₃)
```

梯度沿生成模型算出的三个对数概率回传。采样得到的文字和评分在这一步固定。这样就能用一句话的奖励训练多个位置，但如果回答前半句有用、后半句啰嗦，整句得分很难指出哪一步该改。这叫**信用分配（credit assignment）**。这里展示的是简化策略梯度，完整 PPO 留到第四讲。

#### 把奖励与偏离代价合在一起

**第一项：让平均奖励升高。** 对提示 `x`，从当前策略 `πθ` 采样完整回答 `y`，用 `rφ` 打分，再对分数取平均：`E_x E_y~πθ [rφ(x,y)]`。

这个双重期望对什么取平均？先看同一个问题的不同回答，再看不同问题。若一批有 2 个等权提示，每个采样 3 条回答，可以用这 6 个分数的平均值估计期望奖励。

注意目标不是"找出一条高分回答"——那只是解码。目标是把分数变高这件事渗透进参数里，让策略**以后更常**生成高分回答。

**第二项：给偏离参考模型设个代价。** 上一节说过，评分器可能偏爱冗长的文字。如果只追分，策略可能学会"什么长就说什么"，最后离原来的语言能力越来越远。

于是保留一份冻结的参考策略 `π_ref`（常是训练前的快照），用 KL 比较两者在同一提示下对回答的概率分布，把"偏了多少"当作代价。

**要留意：KL 并不知道自己在惩罚"啰嗦"。** 它只测"和 `π_ref` 差多少"。之所以能抑制啰嗦，是因为参考模型不啰嗦——偏离它就要付钱。换个说法，KL 罚的是"变了"，不是"变坏了"；"变坏"要靠奖励模型那一项去管。

把偏离代价从平均奖励里减掉，得到要**最大化**的目标：

```text
J(θ)=E_x E_y~πθ [rφ(x,y)] − β E_x KL(πθ(·|x) || π_ref(·|x))
```

β 控制偏离参考分布的代价。这是说明“高奖励＋不过度偏离”的概念式目标，不是完整 PPO 更新代码。实际还涉及采样、概率比、优势估计、裁剪及可能的 value model，第四讲再深入。

| 对象 | 这一阶段是否更新 | 职责 |
| --- | --- | --- |
| Policy πθ | 是 | 产生更符合目标的回答 |
| Reward model rφ | 经典两阶段中冻结 | 给采样回答评分 |
| Reference π_ref | 通常冻结 | 提供分布约束基准 |
| Value model | 取决于算法 | 估计回报或基线，不是所有方法都有 |

训练结束后，普通对话可以只部署更新后的生成模型。如果产品还要给多个回答重排，才可能另外调用评分器。

### 6. KL 在惩罚什么？

先说清一件事：**KL 本身不是一个惩罚，它只是一个数**，测两个概率分布差多远。惩罚来自目标的写法——`J = 奖励 − β × KL`：奖励那一项想变大，减掉的那一项想变小，于是 β 就成了“偏离的价码”。

再看它测的是什么。问的不是“权重改了多少”，而是“**同一个问题，现在更常得到哪些回答？**” 对同一提示，按当前策略采样回答 `y`，计算 `ln[πθ(y|x) / π_ref(y|x)]`，再按当前策略的概率取平均，就是这里的 `KL(πθ || π_ref)`。两者分布相同时，每一项都是 `ln 1 = 0`。顺序不能随意调换：下面乘在对数前面的数来自当前策略，不是参考策略。

教学二选一例子：reference=[0.5,0.5]，policy=[0.8,0.2]：

```text
KL=0.8 ln(0.8/0.5)+0.2 ln(0.2/0.5)≈0.1927 nats
```

假设两个回答的奖励分别为 1 和 0。若 policy 与 reference 一样，期望奖励是 0.5，KL 是 0，目标值就是 0.5。把第一个回答的概率提高到 0.8 后，期望奖励升到 0.8。取 `β = 0.5`，扣除偏离代价后得到 `0.8 − 0.5 × 0.1927 ≈ 0.7036`。**新目标值仍高于 0.5**：KL 不是要求策略保持不变，而是让奖励的提升值得这次偏离。

#### 试一试，什么时候值得改变回答习惯？

延续 A 得 1 分、B 得 0 分的例子。这里直接比较两种候选策略，80% 是设定的比较点，并非上面训练一步的结果。先猜一猜，若把 β 从 0.5 提高到 2，你还会选择更常生成 A 的策略吗？


交互图解「实验：改变 β，哪种策略更划算？」见[对应章节源文档](../../content/collections/cme295/l3-rlhf.md)，构建网站后可在该章节操作。


看最后一列。β 为 0 时只看奖励。β 为 0.5 时，改变习惯仍然划算。β 为 2 时，偏离代价约为 0.3855，超过了 0.3 的奖励增量，原策略在这两者中胜出。切换 β 改变的是评价标准，两种候选策略的概率始终固定。

### 7. Reward hacking（奖励投机）：高分不等于好答案

回到泰迪熊的例子。假设标注者经常选较长的答案，因为那些答案给出了具体玩法。评分器却只学到了“越长越好”。试着替用户选一次。

| 候选回答（教学构造） | 用户能做什么？ |
| --- | --- |
| 给小熊读故事，每翻一页就替它猜猜下一页会发生什么。 | 马上可以开始玩 |
| 陪伴小熊很重要，非常重要，真的非常重要，值得我们一直重视…… | 仍然不知道玩什么 |

如果第二条反而得分更高，继续优化这个分数可能让重复越来越多。一个简单的检查办法是保留同一条建议，只增加重复句，再看评分是否无故升高。

模型可能找到奖励模型偏爱的形式，却绕过真实任务。例如长篇重复得到高分，但没有回答用户问题。KL 约束能抑制某些过度偏移，**不能保证消除 Reward hacking（奖励投机）**。

应配合独立任务评测、人工抽检、奖励数据维护与约束检查。模型越擅长优化错误代理目标，问题可能越明显。

### 理解检查

<details><summary>评分器预测人有 73.11% 的概率选 A，生成模型也会以这个概率写 A 吗？</summary><p>两者分别预测人的选择和模型自己的行为。只训练评分器后，例子里的生成概率仍为 50%。</p></details>
<details><summary>如果 A 得 1 分，但本题的预期得分是 1.5，为什么可能降低 A 的概率？</summary><p>按示例的基准算法，优势为 1 − 1.5 = −0.5。绝对分数为正，表现仍低于预期。</p></details>

<details><summary>训练奖励模型与策略优化时，都只更新同一组参数吗？</summary><p>不是。第一步训练 RM；第二步通常固定 RM 与 reference，更新 policy。具体算法可能还训练 value model。</p></details>
<details><summary>把 r_w 和 r_l 同时加10，成对偏好是否改变？</summary><p>不改变，因为 Bradley–Terry 概率只依赖两者分差。这也是为什么不能把绝对分数直接当统一质量刻度。</p></details>


## DPO：直接用偏好对训练语言模型

### 1. 为什么要有 DPO？

PDF 第 87–90 页。经典 RLHF（基于人类反馈的强化学习）往往要训练 RM，再进行策略优化，工程与调参较复杂。DPO（Direct Preference Optimization）通过重新表达偏好目标，直接在偏好对上优化语言模型，不必单独拟合一个显式奖励模型。

接着[上一章的 RLHF](../../content/collections/cme295/l3-rlhf.md)想。用户问“推荐一种和泰迪熊一起做的活动”。人选了 A“读故事书”，淘汰了 B“别再花时间陪它”。手里已经有这张选票，能不能直接用它教写回答的模型？

<figure class="rlhf-map"><figcaption>图 1 · 同一张选票，两条训练路线</figcaption><div><span>经典 RLHF<br>人选 A</span><b>→</b><span>训练评分器<br>给新回答打分</span><b>→</b><strong>用奖励优化策略</strong></div><div><span>离线 DPO<br>人选 A</span><b>→</b><span>读已有的 A 和 B<br>比较概率变化</span><b>→</b><strong>用成对损失更新策略</strong></div></figure>

“直接”指的是偏好标签可以直接用来计算生成模型的损失。标准离线 DPO 省去了单独训练评分器和当场采样新回答的步骤，仍需要偏好标签和冻结参考模型提供的基准概率。

#### 为什么不能只看模型现在更容易生成谁？

假设现在生成 A 的概率是 B 的两倍。这算进步吗？如果训练前两者机会相同，A 的相对优势变大了。如果训练前 A 的概率已经是 B 的四倍，优势反而缩小了。**先问起点在哪里，再看这一对回答的相对变化。**

### 2. 一条偏好数据，为什么要算四个概率？

把提示和现成的回答拼起来，像预训练中的 Teacher Forcing 一样，逐个位置读取目标 token 的概率。两份模型都读同样的 A、B。下面是教学数据。

<figure class="rlhf-map"><figcaption>图 2 · 每行看一条回答，最后比较变化倍数</figcaption><div><span>A · 人选中<br>参考概率 0.2</span><b>→</b><span>当前概率 0.4</span><b>→</b><strong>变为原来的 2 倍</strong></div><div><span>B · 人淘汰<br>参考概率 0.2</span><b>→</b><span>当前概率 0.1</span><b>→</b><strong>变为原来的 0.5 倍</strong></div></figure>

A 相对 B 的概率比变成原来的 `2 ÷ 0.5 = 4` 倍。参考模型始终冻结，参考对数概率也可以预先保存。反向传播时，当前模型读 A 和 B 的两条计算路径都参与参数更新。

#### 一条完整回答的概率从哪来？

假设 A 被切成 `读 / 故事书 / [EOS]`，每一步都读到问题 x 和前面的真实 token。以下是教学切分和假设概率。

```text
P(A | x) = P(读 | x) × P(故事书 | x, 读) × P([EOS] | x, 读, 故事书)
         = 0.8 × 0.625 × 0.8 = 0.4
```

提示供模型读取，计入乘积的是回答部分。长回答的连乘容易小到计算机无法表示，实际通常把各项取自然对数后相加。标准公式用总和，改成每 token 平均值会改变长短回答之间的比较。

#### 把刚才的比较写成公式

- x：提示。
- y_w、y_l：同一提示下较好与较差回答。
- πθ(y|x)：待训练 policy 对完整回答的条件概率。
- π_ref(y|x)：冻结参考模型的条件概率。
- β>0：控制目标尺度与参考约束相关性的超参数。

```text
m = β [ln(πθ(y_w|x)/π_ref(y_w|x))
       −ln(πθ(y_l|x)/π_ref(y_l|x))]
L_DPO（DPO 损失）= −E ln σ(m)
```

先读中括号里的两项。每项都是“现在的概率除以起点概率，再取自然对数”。概率翻倍得到正数，减半得到负数，没变就是零。**m 是两项之差乘以 β**。对固定的概率，β 越大，送进 sigmoid 的差距就被放得越大。学习率则控制优化器迈多大一步。

上一章的 Bradley–Terry 模型把两个奖励分数相减，再用 sigmoid 转成偏好概率。课件第 87 页把 `β ln(πθ/π_ref)` 看作一个**隐式奖励**。把它代入上一章的分差，正好得到 m。两条回答共用同一个提示，所以只依赖提示的公共加项会在相减时抵消。

`σ(m)` 是这套成对模型给“人选 A”分配的概率。人确实选了 A，所以这个概率越大，`−ln σ(m)` 越小。`E` 表示对许多条偏好数据取平均。

### 3. 一个可手算的概率例子

教学假设完整回答分布中：

| 模型 | winner 概率 | loser 概率 | 其他回答总量 |
| --- | --- | --- | --- |
| reference | 0.2 | 0.2 | 0.6 |
| policy 初始等同 reference | 0.2 | 0.2 | 0.6 |
| policy 更新后的假设状态 | 0.4 | 0.1 | 0.5 |

令β=0.5，初始m=0，损失ln2≈0.6931。

```text
新 winner 概率比=0.4/0.2=2
新 loser 概率比=0.1/0.2=0.5
m=0.5[ln2−ln0.5]=ln2≈0.6931
σ(m)=2/3
新损失=−ln(2/3)≈0.4055
```

**别把两个概率混在一起。** 自由生成时，写出 A 的概率为 0.4。给定这一对回答，DPO 对“人选 A”这个标签的预测概率约为 66.67%。前者在所有可能回答中计算，后者只描述这次比较。表格里的更新后状态是为了演算而设定的。

#### 补充手算，真正走一步梯度下降

从初始状态重新开始。为看清一次更新，假设其他回答合占 0.6，剩下的 0.4 在 A、B 间分配。用一个旋钮 z 控制分配比例，往上调就把一部分概率从 B 移给 A。

```text
P(A) = 0.4 × σ(z)       P(B) = 0.4 × (1 − σ(z))
初始 z = 0，两者各得 0.2
```

参考模型两者等概率，当前模型的 `ln[P(A)/P(B)] = z`，所以 `m = 0.5 × z`。现在只需要找出让损失下降的方向。

<details><summary>展开看梯度，为什么要把 z 调大？</summary><p>对这一对回答，L = −ln σ(0.5z)。用链式法则得到 dL/dz = 0.5 × [σ(0.5z) − 1]。代入 z = 0 得 −0.25。梯度为负，往正方向走一小步可以降低损失。</p></details>

取教学学习率 1，更新后 `z = 0 − 1 × (−0.25) = 0.25`。于是 A 的概率约为 0.2249，B 约为 0.1751，损失从 0.6931 降到 0.6326。整个过程中没有评分器给 A 打分，训练信号来自人选了 A 这件事。真实模型会同时调整许多共享参数，其他回答的概率也会跟着变。

### 4. 到底鼓励什么变化？

目标鼓励 winner 相对 reference 的 log 概率提升幅度，超过 loser 的相对提升幅度。

**更准确的表述是扩大相对差距**，而非保证“每次 winner 绝对概率都上升、loser 绝对概率都下降”。参数共享和归一化可能使实际变化更复杂。

#### 猜一猜，A 的概率下降时，损失也能下降吗？

固定参考概率 A、B 各 20%，β 为 0.5。切换三个假设状态，先看 A，再看 `A/B`，最后看损失。三档互相独立，不代表连续训练步骤。


交互图解「实验：A 的概率下降，DPO 损失也能下降吗？」见[对应章节源文档](../../content/collections/cme295/l3-dpo.md)，构建网站后可在该章节操作。


- **一升一降**时，A/B 从 1 升到 4，损失降到 0.4055。
- **两者都升**时，A、B 各占 30%，A/B 仍是 1。虽然 A 更常出现了，损失仍为 0.6931。
- **两者都降**时，A 降到 15%，B 降到 5%，其余回答合占 80%。A/B 反而升到 3，损失降到 0.4557。

所以即使这对样本的损失下降，也值得让模型自由生成几次，检查它把概率转给了哪些其他回答。

### 5. 与其他方法比较

| 方法 | 训练数据 | 主要目标 | 额外对象 |
| --- | --- | --- | --- |
| SFT（监督微调） | 期望回答 | 提高目标回答 token 似然 | 不必有 reference |
| 奖励建模 | 偏好对 | 学习回答分数排序 | 一个 RM |
| 标准离线 DPO | 固定偏好对 | 扩大相对参考的偏好 log 概率差 | reference |
| 经典 PPO-RLHF | 策略采样＋奖励 | 优化受约束的期望奖励 | RM、reference、常见 value model |

DPO 常以固定离线回答训练，所以也可能遇到与实际模型采样分布不匹配的问题。存在迭代或在线收集偏好变体，不能把所有名字含 DPO 的方法都当成完全相同流程。

### 6. 谁一定更好？

课件第 88 页强调效果依任务和实现，不存在绝对共识。更简单不等于必然更强；强化学习更复杂也不等于必然超越。

评估时固定数据质量、初始化、计算预算和目标任务，检查长度偏好、拒答和其他能力回退，避免仅比较训练 loss 数字。

### 理解检查

<details><summary>如果当前模型和参考模型完全相同，但两者原本都偏向 A，为什么 σ(m) 还是 0.5？</summary><p>对每条回答，当前概率除以参考概率都等于 1。两项取对数后都是 0，所以 m = 0。这只说明相对起点没有变化。</p></details>
<details><summary>把 B 删掉，只训练模型模仿 A，会怎样？</summary><p>可以对 A 做 SFT，但失去了比较 A 和 B 所需的信息。即使两者同比增长，模仿 A 的损失也能下降，而标准 DPO 的成对损失不变。</p></details>

<details><summary>DPO 的 winner 与 loser 是训练时重新生成的吗？</summary><p>标准离线 DPO 直接使用固定偏好对；在线或迭代变体可重新收集数据，需要明确采用哪一种。</p></details>
<details><summary>为什么 reference 概率不能直接省掉？</summary><p>标准目标比较的是相对参考的概率变化，省掉就改变目标和约束解释，不再是这里介绍的同一配方。</p></details>

来源：PDF 第 87–90 页，第 87 页公式已视觉核对；概率例子为教学构造。详细等价推导属于后续理论内容。


## 推理训练：可验证奖励与 GRPO 直觉

### 1. 课程里“推理”指什么？

PDF 第 91–124 页使用操作性定义：解决需要计算或组合条件的问题。它与单纯回忆“课程代码是什么”不同，但实际任务常同时需要知识和推理。

第二讲的 CoT 提示试图通过示范分步输出改善结果；本讲讨论用训练提高这类任务表现，而不是每次只在提示里写“请思考”。

上一章的 [DPO](../../content/collections/cme295/l3-dpo.md) 已经拿到了两条回答和人的选择。现在换一种情况。我们手里有一道题，知道怎样检查答案，却没有人写好的解题示范。**能不能让模型自己多试几次，从成功和失败的差别中学习？**

先分清两个问题。**可验证奖励**回答“这次尝试怎样判分”，**GRPO** 回答“同一道题试了几次，怎样用这些分数调整模型”。两者可以搭配，也可以分开使用。

### 2. 先建立一个可验证任务

固定规则：Brown 只允许手洗；Panda 可以机洗但不能烘干；Polar 可以机洗和烘干。机洗15分钟，烘干15分钟，30分钟后出门。忽略取放等额外耗时，要求完成**机洗并烘干**。

| 玩偶 | 可机洗 | 可烘干 | 30分钟内满足要求？ |
| --- | --- | --- | --- |
| Brown | 否 | 未给允许 | 否 |
| Panda | 是 | 否 | 否 |
| Polar | 是 | 是 | 是，15+15=30 |

简短可检验说明：“只有 Polar 同时满足两种设备条件，且总时间30分钟。”课堂用例是逻辑约束题，不是通用洗护建议。

<figure class="rlhf-map"><figcaption>图 1 · 逐项检查课件第 123–124 页的条件</figcaption><div><span>Brown</span><b>→</b><span>只能手洗</span><b>→</b><strong>第一关就不满足</strong></div><div><span>Panda</span><b>→</b><span>能机洗，不能烘干</span><b>→</b><strong>第二关不满足</strong></div><div><span>Polar</span><b>→</b><span>两项都允许<br>15 + 15 = 30</span><b>→</b><strong>刚好按时完成</strong></div></figure>

试着只改一个条件。如果提前一分钟出门，即使 Polar 可以用两台机器，也没有符合条件的玩偶。把这样的变体留作测试，可以检查模型有没有把时间限制用上。

### 3. 可验证奖励是什么？

**定义：** 通过明确规则、答案比较或程序测试，对候选输出给出可复查的反馈。例如：

- 年龄算式与固定年份比较。
- 代码通过隐藏测试。
- 输出满足题目明确条件。

#### 先当一次出题人，怎样给这四条回答打分？

让同一个模型对上面的题独立生成四次，每次生成一条完整回答，叫一次 **rollout（采样）**。下表是人为构造的教学样本。为了方便核对，要求写出最终选择和简短依据。

| 编号 | 最终选择 | 给出的依据 |
| --- | --- | --- |
| 1 | Polar | 允许机洗和烘干，15 + 15 = 30 分钟。 |
| 2 | Polar | 两项都允许，15 + 15 = 20 分钟。 |
| 3 | Panda | Polar 可以烘干，所以我选 Panda。 |
| 4 | Brown | 手洗也算机洗。 |

先猜一猜，如果程序只搜索全文有没有出现 `Polar`，第 3 条会得几分？再试试只读最终选择，或者连依据一起核对。每条通过得 1 分，否则得 0 分。


交互图解「实验：只换判分规则，哪条回答会被奖励？」见[对应章节源文档](../../content/collections/cme295/l3-reasoning.md)，构建网站后可在该章节操作。


第一档会误奖第 3 条。第二档排除了它，却仍给算错时间的第 2 条满分。第三档只接受第 1 条。这里用预先标好的条件和算术检查模拟核对依据，没有让程序去理解任意自然语言。**验证器能保证的范围，取决于它实际检查了什么。**

后面先采用第二档，只检查最终选择。因此第 2 条和第 1 条同分。记住这处漏洞，等算完优势，再看它会怎样影响训练。

**验证也有边界：** 测试覆盖不足、答案解析错误、程序利用测试漏洞，都可能产生高奖励但错误行为。不是“用了程序就不需要检查奖励”。

课件列举 HumanEval、CodeForces、SWE-bench、AIME、GSM8K，代表不同任务；单项 benchmark 不等于所有现实推理能力。

### 4. 输出解释、内部计算与计费别混在一起

模型可能生成用于计算的中间 token，产品也可能只提供摘要。可见解释不一定是内部因果过程的忠实记录，不能凭文字流畅证明推理正确。

课件展示 `<think>…</think>` 是一种格式示例，不是所有 API 都使用同样 token，也不应把要求特定标签当作获得真实内部链路的保证。实际应用更应要求结论、简短理由、引用和独立验证。

推理 token 是否计入预算、上下文和计费，须查服务具体版本。产品界面与年份截图只作为课件快照。

### 5. GRPO 在做什么？

GRPO = Group Relative Policy Optimization。课件第 110–122 页给出直觉流程：

<figure class="rlhf-map"><figcaption>图 2 · 跟着同一组回答走一轮</figcaption><div><span>同一道题<br>采样四次</span><b>→</b><span>只核对最终选择</span><b>→</b><strong>奖励<br>1，1，0，0</strong></div><div><span>组内平均得分<br>0.5</span><b>→</b><span>减均值，再除以标准差</span><b>→</b><strong>优势<br>+1，+1，−1，−1</strong></div></figure>

**为什么要同一道题？** 想象一组人在比赛解题。如果把简单题和难题混在一起，低分可能只是题目更难。GRPO 让同一策略对一道题多试几次，用这组尝试的平均表现作基准。这样可以省去单独训练一个价值模型来估计这个基准。判分的工作仍然要做。

#### 从奖励到优势，手算三步

1. **找基准。** 四次奖励的均值是 `(1 + 1 + 0 + 0) ÷ 4 = 0.5`。这表示这次采样中一半通过，不能据此断定模型以后总能答对一半。
2. **看离平均值有多远。** 四条分别偏离 `+0.5、+0.5、−0.5、−0.5`。直接相加会抵消，所以先平方、求平均、再开方。得到总体标准差 `√[(0.25 + 0.25 + 0.25 + 0.25) ÷ 4] = 0.5`。
3. **换成同一种尺度。** 第 1 条比平均值高 `0.5 ÷ 0.5 = 1` 个标准差，第 3 条低 1 个标准差。第 3 条的原始奖励依然是 0，但它比本组平均表现差，所以优势为负。

**优势 Advantage**表达一个候选相对基线好多少。一个常见的教学归一化写法是：`Aᵢ=(rᵢ−组均值)/(组标准差+ε)`。算法变体在是否标准化、序列或 token 级处理上可能不同。

本演示使用总体标准差、忽略非零组的微小ε；方差为0时把优势置0：


交互图解「实验：同一道题，一组回答的相对表现」见[对应章节源文档](../../content/collections/cme295/l3-reasoning.md)，构建网站后可在该章节操作。


切换到“全部正确”和“全部错误”。两组的平均分分别为 1 和 0，优势却都为零。前者说明这次全部通过，后者说明一次也没通过。**只看优势会丢掉任务完成情况，所以还要记录通过率。**

再回到算错时间的第 2 条。只看最终选择时，它的优势是 +1。若连依据一起核对，奖励变为 `[1,0,0,0]`，均值 0.25，标准差约 0.4330，第 2 条的优势变成 `−0.25 ÷ 0.4330 ≈ −0.5774`。同一条回答的学习方向翻转了。

### 6. 优势怎样改变下一次回答？

**补充手算，只看第一次更新的方向。** 把任务缩成一个二选一动作，选 Polar 或选其他玩偶。设模型用一个参数 z 控制 `p = σ(z)`，即选择 Polar 的概率。初始 `z = 0`，所以 `p = 0.5`。沿用只核对最终选择的四次采样，把算好的优势固定下来。

回想 [RLHF 的策略梯度例子](../../content/collections/cme295/l3-rlhf.md)。对采到的动作，简化损失是 `−优势 × ln P(该动作)`。正优势鼓励这次选择，负优势抑制这次选择。**正负优势加起来等于零，更新会互相抵消吗？**

<details><summary>展开手算，为什么四次尝试都把 z 往上推？</summary><p>第 1、2 次选 Polar，损失各为 −ln p，对 z 的导数是 p − 1 = −0.5。第 3、4 次选其他，优势为 −1，损失各为 ln(1 − p)，对 z 的导数是 −p = −0.5。平均梯度仍为 −0.5。取教学学习率 1，更新后 z = 0 − 1 × (−0.5) = 0.5，p = σ(0.5) ≈ 0.6225。</p></details>

鼓励选 Polar 和抑制选其他玩偶，在这个二选一模型里指向同一方向。选择 Polar 的概率从 50% 升到约 62.25%。模型只学到了这道题上的选择倾向，能否算对时间还得另测。

#### 从教学例子走向真实训练

| 角色 | 回答的问题 | 这一轮如何变化 |
| --- | --- | --- |
| 采样策略 π_old | 收集样本时，这个 token 有多大概率出现？ | 这批样本的旧概率固定，下一批可刷新 |
| 当前策略 πθ | 更新到现在，同一个 token 的概率是多少？ | 优化器更新参数 |
| 参考策略 π_ref | 相对选定的起点，分布偏离了多少？ | 使用参考 KL 时通常冻结 |

例如第一次更新前，当前策略与采样策略相同，同一动作的新旧概率比为 1。更新后若继续用这批数据，就要留意两者已经有差异。裁剪会限制目标对某些过大变化的鼓励。参考 KL 则用来控制相对另一份基准的整体漂移。

上面的单动作例子省略了多 token 汇总、裁剪和参考 KL。完整目标见[第四讲 GRPO](../../content/collections/cme295/l4-grpo.md)。

课件配图使用通用“Reward Model”方框，但可验证任务可以用规则或测试直接给奖励，不必训练一个人类偏好 RM。不要仅因为图里写 RM 就认定所有 reasoning RL 都另训奖励模型。

### 7. 奖励稀疏的困难

整条答案对或错常只有一个奖励，无法自动告诉每个位置哪一步错。若本组全对或全错，组内相对信号还可能不足。

不是“推理训练只能有最终奖励”：过程监督、工具反馈、其他密集信号和混合目标也是可能方案。这里介绍的是课件集中讨论的结果奖励与组内比较思路。

更长的输出可能在特定实验中出现，但**更长不等于更正确**。要同时观察正确率、token 开销、稳定性与新任务泛化。

第 2 条的选择正确、算术错误，整句只给一个分数就很难告诉模型该保留哪一部分。下一章的[在线策略蒸馏](../../content/collections/cme295/l3-distillation.md)换一个角度，让学生自己写，再请教师在学生走到的每个位置提供更细的指导。

### 理解检查

<details><summary>为什么第 3 条得了 0 分，优势却是负数？</summary><p>奖励看它是否通过检查，优势看它比组均值高还是低。0 低于 0.5，因此标准化后是 −1。</p></details>
<details><summary>如果只把时间限制改为 29 分钟，原来的验证器还能用吗？</summary><p>不能继续把 Polar 写死为正确答案。两道工序至少需要 30 分钟，应允许回答“没有符合条件的玩偶”，并同步修改判分规则。</p></details>

<details><summary>为什么同一组全正确时，优势演示全为0？</summary><p>所有奖励与均值相同，组内比较没有差异。本演示安全处理零标准差；真实训练可跳过、重新采样或采用其他目标，需要说明算法约定。</p></details>
<details><summary>有了最终答案奖励，是否可以省去独立测试？</summary><p>不能。训练奖励本身可能有漏洞，而且模型会适应它。仍需未见题、隐藏测试与人工核对。</p></details>

来源：PDF 第 91–124 页；已视觉核对第 100、110、118–120 页，未复现或展开提取隐藏思维链的操作。数值优势为教学补充。


## 蒸馏：学生采样，教师提供逐 Token 信号

### 1. 先拆开两个维度

PDF 第 125–131 页。课件对比固定示范上的密集监督与自身采样上的序列奖励，提出希望兼有两者的优势。

| 维度 | 问什么 | 示例 |
| --- | --- | --- |
| 数据分布来源 | 前缀／回答由谁产生？ | 数据集、当前学生、旧策略 |
| 信号密度 | 每个位置有目标，还是整段一个分数？ | token 分布、最终奖励 |

课件将 SFT（监督微调） 称为 off-policy 的直觉对照；严格 RL 中 off-policy 还涉及行为策略与目标策略的关系。不能简单把所有“外部写的文本”都当成完整 RL 定义。

### 2. 蒸馏是什么？

**定义：** 使用教师模型的输出或预测分布作为学生学习目标，把某些行为或能力迁移给学生。教师不必永远更大，可能是专门任务更强、上下文更充分或较早保留某能力的检查点。

- 文本蒸馏：教师生成示范，学生对示范做监督学习。
- 分布蒸馏：教师提供词表分布或 logits，学生在各位置匹配。
- On-policy distillation：在学生自身采样到的前缀上，获得教师信号。

### 3. 为什么要让学生先写？

固定教师示范很干净，却不一定覆盖学生真实会走到的错误前缀。让学生 rollout 后，教师在这些前缀上指导下一步，可以更直接针对学生实际分布。

<div class="flow"><span class="chip">提示 x</span><span class="arrow">→ 学生采样 →</span><span class="chip">学生自己的前缀</span><span class="arrow">→ 教师预测下一词分布 →</span><span class="chip">逐位置比较 → 更新学生</span></div>

与序列级奖励相比，教师分布提供更细粒度信号。不过更细并不自动更真，仍可能复制教师偏差。

### 4. 一个局部的分布比较

在同一前缀上，词表只有“5岁／6岁”两个候选。教学设定：教师p=[0.8,0.2]，学生q=[0.5,0.5]。

```text
软目标交叉熵 H(p,q)=−Σ pᵢ ln qᵢ≈0.6931
教师熵 H(p)=−Σ pᵢ ln pᵢ≈0.5004
KL(p||q)=H(p,q)−H(p)≈0.1927
```

若学生改成q=[0.7,0.3]：软目标交叉熵约0.5261，KL约0.0257。此处“更好”表示更接近给定教师，不是已证明现实事实更正确。

**公式边界：** 这是给定前缀上的 forward-KL／软交叉熵示意，不冒充所有 OPD 的唯一目标。实际方法可能采用 reverse KL、不同采样分布、温度、截断或梯度估计；on-policy 前缀分布本身依赖学生，完整训练推导留待第四讲。

### 5. 教师是否必须提供整个词表？

只有文本答案的 API 不能直接支持完整 logits 蒸馏；只提供部分 logprob 时，也不等价于完整分布。访问能力、费用与数据许可都会影响方法能否实际使用。

更不能把“能看到推理摘要”当作“获得原始内部推理序列”。本课的概念整理不提供绕过服务限制提取隐藏信息的方法。

### 6. 自蒸馏和多教师

- **On-policy self-distillation：** 同一模型的教师分支获得额外答案或更有利的条件，对学生前缀提供监督。教师并不因名称“self”就无需冻结或目标隔离，防止学习目标退化需要具体设计。
- **多教师：** 用不同擅长领域的教师提供信号，可能选择、加权或组合。简单平均冲突意见不保证能力叠加。
- **跨阶段蒸馏：** 用较早 SFT（监督微调） 或 RL 检查点作教师，帮助当前模型保留旧能力，后面的端到端案例会再串起。

这是训练期间迁移，不等于部署时一定同时运行多个教师。

### 7. 两个不能混用的“塌缩／遗忘”

- 模型塌缩：反复用模型生成数据替代原数据，长尾或分布可能逐代退化。
- 灾难性遗忘：继续优化新任务或新目标时，旧能力下降。

蒸馏可能用于保留能力，但不能保证解决所有遗忘；未经筛选的自生成数据反过来也可能带来退化。

### 理解检查

<details><summary>教师在学生错误前缀上指导，是否能改变已经采出的前面 token？</summary><p>本次 rollout 已经生成的 token 不会被直接改写，训练通过更新参数改变未来采样倾向。也可另行生成纠正数据，但那是额外流程。</p></details>
<details><summary>KL 越低，是否必然事实正确率越高？</summary><p>只说明更接近教师分布。教师也会错，必须用独立任务评价效果。</p></details>

来源：PDF 第 125–131 页，第 129 页图示已视觉核对；KL 方向对照与数值例子为教学补充。课件后部论文为资料中的引用线索，不直接推成所有前沿模型都已采用的事实。


## 端到端案例：把训练阶段连成一条线

### 1. 案例怎么使用？

PDF 第 132–164 页以技术报告中的训练流程讨论实际配方。课件使用 GLM-5、其他模型报告与产品快照做例子。

本文整理其**阶段逻辑**，不把未独立核实的模型参数、排行榜、供应商指控或最新数学新闻当成本站事实报道。开放权重也不自动等于完整开放训练代码、数据与许可。

为方便理解，我们构造一个“洗护问答助手”项目，把每个阶段的数据与评价目标写清。它是教学规划，不是真正跑完的大模型训练。

### 2. 阶段一：广泛预训练

任务是学习语言与代码规律，数据可能包含网页、知识文档、代码、数学资料。流程包括清洗、去重、来源分类、质量评估和混合。

对洗护助手而言，基础模型可能知道什么是布料、清洗和时间表达，但尚不一定按请求给出可靠建议。

#### Concatenate and chunk

课件第 139 页把多个文档串成 token 流，再切成固定长度块以提高利用率。文档可能被切开，块首未必恰好是 BOS。

教学示例：已经包括边界标记的文档 A、B、C 分别5、4、3 token，共12；块长8，第一块8、第二块4并补4个 PAD，总槽位16，利用率75%。

```text
文档流：AAAAA BBBB CCC
切块一：AAAAA BBB
切块二：B CCC PAD PAD PAD PAD
```

符号A/B/C代表不同文档的 token，不是每个字母对应真实文字。是否允许跨文档注意力、是否重置位置或使用特殊边界，训练实现需要明确。

### 3. 阶段二：Mid-training 与长上下文

数据改为更贴近目标的长资料：例如产品手册、涉及多个文件的代码修改、含多个约束的文档。目标通常仍是下一 token 预测，但要真正覆盖长距离依赖。

#### Best-fit packing 是什么？

课件第 149 页介绍尽量整份文档装进上下文，不轻易截断，剩余空间必要时填充。

**教学特定算法：best-fit decreasing。** 文档长度先从大到小排序，每次放进“容纳后剩余最小”的已有箱，否则新开箱。这是装箱启发式，不保证全局最优，也不是说报告一定采用本文这一种实现。

```text
长度 [6,5,3,2]，箱容量8
排序 [6,5,3,2]
6 → 箱1 [6]
5 → 箱2 [5]
3 → 箱2 [5,3]（刚好满）
2 → 箱1 [6,2]（刚好满）
最终两箱，总长度16，总槽位16，利用率100%
```

不能只用“省 PAD”判断训练更好，文档完整性、边界、loss mask、位置规则与批次组成都影响效果。

### 4. 阶段三：SFT（监督微调） 学期望回答行为

构造输入：“根据以下标签，哪只熊可以机洗并烘干？”以及正确、简短、有依据的输出。

- 提示包含材料或标签等必要事实。
- 示范回答满足任务格式和条件。
- 常规 response-only loss 只算回答，不把用户问题当待模仿目标。
- 多轮数据需要标注哪些 assistant 回合参与监督；工具调用字段也要按训练模板处理。

课件第 153 页的角色、think 与答案 token 图示说明目标位置，不是要求每个产品公开完整内部思维链。可验证的短解释与最终答案已能用于教学。

### 5. 阶段四：RL 优化可测的任务结果

给模型自己生成回答的机会，再验证：是否选择 Polar？有没有违反“不可烘干”的条件？是否给出可解析的输出？

课件分 reasoning RL、agentic RL、general RL：

| 类别 | 示例信号 | 要小心什么 |
| --- | --- | --- |
| Reasoning RL | 数学／代码任务成功 | 验证器漏洞与题目泄漏 |
| Agentic RL | 在工具环境中完成任务 | 工具副作用、环境可复现、超时 |
| General RL | 指令质量、帮助性等 | 人类／模型评判偏差 |

它们是案例中的训练组织，不意味着所有模型固定按同一顺序三次训练。也不要把“任务奖励提升”当作模型已经会处理所有现实场景。

### 6. 多阶段之后，旧能力还在吗？

**灾难性遗忘**可能发生：某一新任务变好，旧任务变差。例如代码反馈优化后，简洁中文回答或某领域问答下降。

课件第 157–161 页用较早 SFT（监督微调）、reasoning RL 检查点作为教师，为当前学生提供跨阶段蒸馏信号。

<div class="training-stages"><div><strong>早期 SFT（监督微调） 检查点</strong>保留指令行为的教师信号。</div><div><strong>较早 reasoning 检查点</strong>保留已学会的任务能力。</div><div><strong>当前学生</strong>结合新目标与保留信号训练，再用多维评测验证。</div></div>

教师不是永久上线一起回答的多个模型。训练中的保留目标也有成本与冲突，不能保证能力逐阶段只增不减。

### 7. 另一种风险：模型塌缩

课件第 140–143 页强调递归生成数据的长尾丢失与分布偏移。第一代采样遗漏罕见表达，下一代只学这些生成物，可能逐渐丢失多样性与知识。

**不要推成“任何合成数据都有害”。** 经过筛选、验证、与真实资料合理混合的合成数据可以有用；关键是来源多样性、真实任务评价与质量控制。

“现在互联网大部分内容都是 AI 生成”是课件中的动机式表述，本文不提供未经量化的比例判断。

### 8. 怎么验收一个训练方案？

- 用未见样本评估事实正确、约束满足、格式、拒答与语言质量。
- 比较不同阶段的同一套任务，观察增益与遗忘。
- 固定推理配置、模板、模型检查点和工具环境。
- 记录数据来源、去重与验证集隔离，避免训练评测污染。
- 检查时间、显存、token 和标注成本，不只报一个分数。

课件最后讨论模型能力增强可能减少某些 harness 复杂度，但应用仍需工具边界、权限、验证与错误恢复，不能推出“框架与工程从此不重要”。

### 理解检查

<details><summary>模型塌缩与灾难性遗忘是否同义？</summary><p>不同。前者关注递归训练数据使分布与长尾退化，后者关注新目标训练后旧能力下降，可能同时发生但原因和检测方式不同。</p></details>
<details><summary>把所有训练阶段排成一条流水线，是否每个应用都该全部执行？</summary><p>不是。应用者常从现有模型开始，只选需要的提示、检索或适配方式。完整配方用于理解模型训练，不是默认要求从头预训练。</p></details>

来源：PDF 第 132–164 页及字幕；第 139、149、153、156、160、161 页已视觉核对。洗护助手与打包数字为教学例子，非某技术报告的实际数据配置。


## 第三讲复习：数据、目标与更新对象

### 1. 六部分课程主线

| 部分 | 学什么 | 监督信号 | 更新对象 |
| --- | --- | --- | --- |
| Pretraining | 广泛语言与代码模式 | 文本中的真实下一 token | 基础模型参数 |
| SFT（监督微调） | 期望回答与指令行为 | 提示条件下的示范回答 | 全参数或适配器 |
| Preference tuning | 同提示下谁更受偏好 | 偏好对；RM 或直接 DPO 目标 | RM／policy，各阶段不同 |
| Reasoning | 可验证的问题解决表现 | 结果、测试或其他奖励 | policy |
| Distillation | 匹配教师行为／分布 | 文本、logits 或 token 分布 | student |
| Discussion | 组织以上环节并控制退化 | 多任务评价与保留目标 | 由训练阶段决定 |

LoRA 是参数更新方式，不是另一个与 SFT（监督微调） 平行互斥的训练任务。Mid-training 是阶段组织，不能只凭名字推断其唯一目标。

### 2. 一条训练数据，四个问题

读到一个训练方案时，先写清：

1. 输入是什么、目标是什么？
2. 数据由固定语料、当前模型还是教师产生？
3. 损失在 token、回答还是序列上？
4. 哪组参数更新，哪组冻结？

例如“冻结 RM 评价 policy 的样本”不同于“训练 RM”，又不同于“在固定偏好对上做 DPO”。很多混淆来自把这些步骤合成一句“用反馈微调”。

### 3. 快速自测

<details><summary>题1：SFT（监督微调） 的提示 loss mask=0，是不是提示不参与计算？</summary><p>不是。提示仍影响回答表示，可通过回答损失产生梯度。loss mask 和 attention mask 控制不同对象。</p></details>
<details><summary>题2：4096×4096矩阵用r=8的LoRA，训练多少新增参数？</summary><p>A与B合计8×4096+4096×8=65,536，为16,777,216的0.390625%。不意味着全部显存同比减少。</p></details>
<details><summary>题3：RM给winner 102分、loser 100分，是否比2分、0分更有偏好把握？</summary><p>在Bradley–Terry分差模型里相同，两者差都是2，偏好概率约0.8808。</p></details>
<details><summary>题4：标准DPO是不是把winner当SFT（监督微调）样本、丢掉loser？</summary><p>不是。它同时利用两个回答相对reference的log概率差，丢掉loser会改变目标。</p></details>
<details><summary>题5：一组奖励全为1，能直接说policy不需要再训练吗？</summary><p>不能。只能说本组在这种相对优势构造下缺少区分信号，其他题、监督目标和能力仍可能需要改进。</p></details>
<details><summary>题6：学生KL接近教师，是否已经证明事实正确？</summary><p>没有。教师也会错，蒸馏需要独立任务评价，不能只看分布接近。</p></details>
<details><summary>题7：SFT（监督微调）以后为什么还可能有知识截止与幻觉问题？</summary><p>行为适配不等于得到实时、完整、精确的知识库。提示、检索、数据更新和事实核对仍各有作用。</p></details>

### 4. 英文自动字幕中的误识别

本讲字幕是英文自动生成，没有第一、第二讲那种中文机器翻译，但仍有误识别：

| 字幕词形／说法 | 本文处理 |
| --- | --- |
| open white / open-source | 按语境多指 open-weight；开放权重不等于全部开源 |
| masked text / masks 出现在数据混合处 | 对照前后文可能在说 math；不据误识别推断改成MLM训练 |
| Olmol 3 | 按课件写 OLMo 3 |
| decoding / generation 在训练口语中交替 | 区分teacher-forced计算和实际rollout |
| bill、epoch相关不清片段 | 仅采纳课件明确写出的含义，不猜具体数值 |
| policy / reference / old model混用 | 明确可训练策略、冻结参考与采样旧策略角色 |

课件某些图把损失项称作“maximize rewards”却使用L记号，本文显式写“最大化J”或“最小化L”，避免漏负号。

### 5. 重要边界回顾

- 预训练不保证知识真实；更多重复数据不保证持续收益。
- Teacher forcing让训练并行，不把推理变成一次生成整句。
- SFT（监督微调）不必更新全部权重；LoRA也仍需要梯度计算。
- 人类／AI偏好标签与可验证正确性是不同来源。
- RM分数不是最终真理，KL约束也不保证免疫Reward hacking（奖励投机）。
- DPO目标不是“每一步两条答案绝对概率必然一升一降”。
- GRPO的组内优势只是完整目标的一部分。
- 蒸馏目标接近不等于独立任务能力提高。
- 模型塌缩与灾难性遗忘需要分开检测。

### 6. 参考来源与后续学习

课件引用包括：数据受限缩放（2023）、DataComp-LM与RegMix（2024）、LoRA（2021）、InstructGPT/RLHF（2022）、DPO（2023）、DeepSeekMath/GRPO（2024）、DeepSeek-R1（2025）等。产品示例与新闻以资料日期为准。

第四讲可重点关注：策略梯度为什么使用 log 概率，PPO／GRPO 的裁剪与 reference 约束，以及 OPD 的 KL 方向与采样估计。
