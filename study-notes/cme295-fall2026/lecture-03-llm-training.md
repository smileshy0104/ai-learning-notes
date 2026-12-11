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
- 参数更新来自这个概率对参数的**梯度**，而不是把正确 token 直接写进权重。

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
p = [0.5793, 0.2131, 0.1293, 0.0784]        和为 1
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

这句话在对比两种喂法。训练文本是 `A teddy bear`，目标是让模型学会预测每个位置的下一个词。假设模型在 A 之后更偏向 cute：

**方式一：把模型的预测接回去（不用 teacher forcing）**

```text
第 1 步：输入 A           → 模型猜 cute（错了）→ 采样选了 cute
第 2 步：输入 A cute      → 模型要预测 bear
第 3 步：输入 A cute bear → …
```

每一步的输入都包含模型自己上一轮选出的词。错了一次，后面所有位置都在错误前缀上训练。

**方式二：teacher forcing**

```text
第 1 步：输入 A            → 模型猜 cute（错了），损失 = −ln p(teddy)
第 2 步：输入 A teddy      → 模型要预测 bear    ← 输入用真实词 teddy，不是 cute
第 3 步：输入 A teddy bear → …
```

模型猜错了，但下一步的输入照样给真实的 teddy——错误预测被丢弃，不接回去。

两种方式的区别只在"喂什么"。方式一让模型在自己的错误上继续训练：训练文本里根本没有 "A cute bear" 这种前缀，而且早期错误会一路传染。方式二让每一步的输入都是数据里的真值。

注意，模型在 A 之后给 cute 更高概率这一步，照样算损失（−ln p(teddy)）、照样回传梯度——teacher forcing 不改变这一步，只改变下一步的输入。**错在哪、怎么改由损失和梯度负责；喂什么由 teacher forcing 负责，两件事分开。**

```text
原始数据：[BOS] A teddy bear [EOS]
网络输入：[BOS] A teddy bear
训练目标：  A  teddy bear [EOS]
```

<div class="l3-figure-scroll"><svg viewBox="0 0 520 200" role="img" aria-label="Teacher forcing 示意：输入与目标序列错开一位，四个目标位置各产生一个损失项" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">同一条序列，输入与目标错开一位</text><text x="18" y="69" fill="var(--muted)" font-size="11">输入</text><text x="18" y="137" fill="var(--muted)" font-size="11">目标</text><rect x="52" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="87" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">[BOS]</text><rect x="132" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="167" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="212" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="247" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="292" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="327" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><rect x="132" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="167" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="212" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="247" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="292" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="327" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><rect x="372" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="407" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">[EOS]</text><path d="M87 82L163.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M159.0 116.9L167 116L162.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M167 82L243.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M239.0 116.9L247 116L242.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M247 82L323.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M319.0 116.9L327 116L322.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M327 82L403.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M399.0 116.9L407 116L402.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="167" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₁</text><text x="247" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₂</text><text x="327" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₃</text><text x="407" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₄</text><text x="260" y="192" fill="var(--muted)" font-size="10.5" text-anchor="middle">一次前向同时得到 4 个损失项，训练时再对它们取平均</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：虚线表示用该位置的输出预测下一个 token</p>

“forcing”不表示跳过学习或直接把正确答案写入权重，模型仍然要根据损失算梯度。

**为什么这样做：** 若把模型自己的预测接回输入，第 3 个位置就要等第 2 个位置算完才能开始，整条序列只能串行训练；而且早期预测一旦错了，后面所有位置都在学"错误前缀之后该写什么"。teacher forcing 让所有位置共享同一次前向，训练可以并行，梯度集中在"给定正确前缀时选对下一个词"。

代价是训练与推理的输入分布不同：推理时的前缀来自模型自己。这个差异常称为 exposure bias 的相关问题，后续基于模型采样的训练试图减少某些失配，但并不自动消除所有误差。本讲后面的 RLHF（基于人类反馈的强化学习）、GRPO 和 on-policy 蒸馏都属于"在模型自己生成的前缀上继续训练"，可以看作对这个问题的一部分回应。

### 4. 全句已经给进去了，为什么没偷看答案？

先把疑问说出来：输入 `[BOS] A teddy bear` 里确实有 teddy 和 bear。模型要预测 teddy 的那个位置，输入里就坐着 teddy 本身——这不算偷看吗？

不算。模型不是拿“整句”去预测，而是拿“每个位置各自的表示”去预测，而这些表示是用掩码算出来的，只包含它自己和前面的位置：

```text
位置 1（输入 [BOS]）的表示 = 由 [BOS] 算出
位置 2（输入 A）     的表示 = 由 [BOS]、A 算出
位置 3（输入 teddy） 的表示 = 由 [BOS]、A、teddy 算出
位置 4（输入 bear）  的表示 = 由 [BOS]、A、teddy、bear 算出
```

**因果掩码**做的事就是：算位置 2 的表示时，把位置 3、4 的信息挡在外面。不是“看到了但不许用”，而是位置 2 的计算里根本没有它们。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 244" role="img" aria-label="因果掩码矩阵：每行只允许读取当前位置及更早的列，右上方未来位置被掩码挡住" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">因果掩码：第 t 行只能读到第 1…t 列</text><text x="134" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">1</text><text x="164" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">2</text><text x="194" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">3</text><text x="224" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">4</text><text x="254" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">5</text><text x="112" y="75" fill="var(--muted)" font-size="10.5" text-anchor="end">1</text><rect x="120" y="56" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="150" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="180" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="210" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="240" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="105" fill="var(--muted)" font-size="10.5" text-anchor="end">2</text><rect x="120" y="86" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="86" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="180" y="86" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="210" y="86" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="240" y="86" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="135" fill="var(--muted)" font-size="10.5" text-anchor="end">3</text><rect x="120" y="116" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="116" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="180" y="116" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="210" y="116" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="240" y="116" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="165" fill="var(--muted)" font-size="10.5" text-anchor="end">4</text><rect x="120" y="146" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="146" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="180" y="146" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="210" y="146" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="240" y="146" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="195" fill="var(--muted)" font-size="10.5" text-anchor="end">5</text><rect x="120" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="180" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="210" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="240" y="176" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="300" y="60" width="18" height="18" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="326" y="74" fill="var(--muted)" font-size="10.5">可读取（含自身）</text><rect x="300" y="92" width="18" height="18" rx="3" fill="var(--accent)" stroke="var(--accent)"/><text x="326" y="106" fill="var(--muted)" font-size="10.5">对角线：自己预测下一个</text><rect x="300" y="124" width="18" height="18" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><text x="326" y="138" fill="var(--muted)" font-size="10.5">被挡住：未来的 token</text><text x="260" y="232" fill="var(--muted)" font-size="10.5" text-anchor="middle">位置 t 的表示只读 1…t，所以多个位置的损失可以一次并行算完</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：行是做预测的位置，列是它可以读取的输入位置；右上方被挡住的就是未来</p>

| 位置 | 输入 | 表示里包含 | 预测目标 |
| --- | --- | --- | --- |
| 1 | [BOS] | [BOS] | A |
| 2 | A | [BOS], A | teddy |
| 3 | teddy | [BOS], A, teddy | bear |
| 4 | bear | [BOS], A, teddy, bear | [EOS] |

看第二行：位置 2 要预测的目标是 teddy，但它的表示里只有 [BOS] 和 A——teddy 这个数字没参与位置 2 的任何计算，所以它是在真正地预测，不是抄写。每一行都一样：**要预测的那个词，永远不在自己的表示里。**

这也解释了 §3 说的“并行”为什么成立：每个位置的表示只依赖它前面的位置，而前面的位置训练时都是已知的（就是数据本身），所以所有位置可以一次算完、同时得到各自的损失。生成时不行，因为下一个 token 还没选出来，后面位置的输入根本不存在。

### 5. 交叉熵从哪里来？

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

一个常见疑问：这四个概率不加起来不等于 1，是不是错了？不是。每个位置**自己的完整词表分布**才加起来等于 1（比如 §2 那个位置的 [0.579, 0.213, 0.129, 0.078]）；这里是从四个不同位置的分布里各取真实词那一项，所以它们之间不需要相加为 1。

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

所以损失只是一个数，但梯度对每个候选都给出了方向和大小。参数更新后，teddy 的 logit 升、其他的降，下一轮 p(teddy) 就会更高。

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

用 §5 手算的例子走一遍：L_CE = 0.7489，T = 4，文本是 10 字节。

```text
总损失 = 0.7489 × 4 = 2.9957 nats          ← 第一步，平均值乘回个数
按字节摊 = 2.9957 / 10 = 0.2996 nats/byte  ← 第二步，换成按字节
换成 bit = 0.2996 / ln 2 ≈ 0.4322 bits/byte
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

<details><summary>模型要预测 teddy 的那个位置，输入里明明有 teddy，为什么说它没偷看？</summary><p>因为那个位置的表示只由 [BOS] 和 A 算出，teddy 这个数字没参与它的任何计算。它拿到的输入里确实坐着 teddy，但掩码在计算表示时就把 teddy 挡在外面了，所以它只能靠前缀去猜。</p></details>
<details><summary>把整句放进训练输入，是不是每个位置都能看到未来？</summary><p>不是。因果掩码限制每个位置的可见范围，目标通过错开一位构造。并行的是不同位置的计算，不是取消因果条件。</p></details>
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

下一词损失对两者都忠实反映，也都不会替你发现问题——上面那个"不会写中文"的例子，可能是清洗时误删了中文（工程问题），也可能是从来没打算收中文（决策问题），从 loss 曲线上看完全一样。

"数据决策"那一行的"选哪些来源"，其实包含三个具体问题：**能不能用**（版权与隐私）、**该不该放**（敏感信息）、**会不会污染评测**（训练集里混进了测试题）。这三个问题在 loss 上同样看不出来，只能靠数据流程本身去管。

### 2. 混合比例怎样影响训练？

**配比决定模型见到各类型数据的次数，进而决定它哪方面能力强。** 代码占 30%，模型就有 30% 的训练时间在学代码模式；把代码提到 60%，模型更会写代码，但网页文本里的常识和语言表达就少练了——预算固定时，多练一样就少练另一样。所以"最佳配比"不是一个通用数字，而是"你想让模型擅长什么"的函数。

假设总训练预算 100 万 token，教学比例设为网页 50%、代码 30%、数学 20%：分别是 50 万、30 万、20 万。这里按 token，不是按文件数。

配比要说清是第一步，第二步是说清**按什么算**。若代码文档平均长度是网页的两倍，"30% 文件来自代码"并不等于"30% token 来自代码"。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 166" role="img" aria-label="配比示意：按文件数是网页七成、代码三成，按 token 数变成五成四与四成六" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">同一个配比，换一个分母就变了</text><text x="112" y="63" fill="var(--muted)" font-size="11" text-anchor="end">按文件数</text><rect x="120" y="44" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="44" width="252" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="372" y="44" width="108" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="246" y="64" fill="var(--ink)" font-size="10.5" text-anchor="middle">网页 70%</text><text x="426" y="64" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">代码 30%</text><text x="112" y="115" fill="var(--muted)" font-size="11" text-anchor="end">按 token 数</text><rect x="120" y="96" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="96" width="193.8461538461538" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="313.8461538461538" y="96" width="166.1538461538462" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="216.9230769230769" y="116" fill="var(--ink)" font-size="10.5" text-anchor="middle">网页 53.8%</text><text x="396.9230769230769" y="116" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">代码 46.2%</text><text x="260" y="152" fill="var(--muted)" font-size="10.5" text-anchor="middle">代码文档平均长度是网页的 2 倍：文件数的 30% 变成 token 数的 46.2%</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：同一个 70/30，按文件数与按 token 数得到不同配比</p>


交互图解「实验：“代码占 30%”是按什么算的？」见[对应章节源文档](../../content/collections/cme295/l3-data.md)，构建网站后可在该章节操作。


**四个不同的分母。** 文件数、字节数、token 数、epoch 数是四个互不相同的量。写"代码占 30%"而不写分母，别人无法复现你的数据；写成"代码占 30% token"才有确定含义。

既然没有通用最佳配比，怎么找？课件提到两类尝试。RegMix：用不同配比训练小模型，再依据结果预测较好的大规模混合方案；DataComp-LM：尝试控制架构变量来比较训练数据。它们说明配比需要实验，不提供一套适合所有模型的固定比例。

### 3. 重复数据是否永远没用？

课件引用数据受限研究，指出有限重复可能仍有价值。应把它理解为研究设定下的结果，**不是"所有语料重复四遍一定最好"**。

- 高质量资料重复几次可能继续提供训练信号。
- 相同数据反复看不等于新增独立知识，也可能过拟合。
- 验证集必须独立，不能把重复训练材料拿来证明泛化。
- 处理 token 总数、独立 token 量、epoch 数是不同指标。

举个数值感受：10 亿 token 的语料训练 4 个 epoch，处理量是 40 亿 token，但独立 token 仍是 10 亿。若另一个方案用 40 亿不重复 token，两者处理量相同，模型看到的信息量不同。

### 4. Mid-training 是什么？

先看一个场景：模型预训练完了，通用能力有了，但数学不够强、代码看不了长文件。再拿通用语料训一遍？浪费——通用语料里数学和长代码本来就不多。换一批集中了数学和长代码的数据继续训，这就是 mid-training 做的事。

**定义：** 在大规模预训练之后，用更针对目标能力的数据继续训练的一种阶段划分。课件用它介绍高质量数学、代码和长上下文能力的加强，常仍采用下一 token 目标。

它没有全行业统一精确定义，不要把"mid-training 数据一定全部无指令""所有模型一定有独立中期阶段"当成必要条件。

| 阶段 | 重点 | 教学例子 |
| --- | --- | --- |
| 预训练 | 广泛语言与代码模式 | 多来源文本 |
| Mid-training | 强化某类能力或长度 | 长代码修改、数学资料 |
| SFT（监督微调） | 模仿期望输入输出行为 | 给用户问题输出指定回答 |

判断一个阶段属于哪一类，看它改了什么（数据分布、目标函数、还是监督位置），而不是看名字。

### 5. 长上下文为什么还要训练？

先看问题：模型训练时最长只见过 4K 的序列，推理时给它 100K。位置 50,000 和位置 3 之间的关系，模型从没见过——它会乱。

你可能会想：第二讲讲过 RoPE 可以为任意新位置算出角度，公式不是现成的吗？是，**公式能算出 ≠ 模型会可靠使用**。角度算得出来，但模型在短序列训练时没学过怎么用这么远的信息。

课件介绍 RoPE 扩展（例如 YaRN）与课程式长度训练：4K→32K→128K→1M。这是方法与量级示意，不代表每个模型固定按这些长度训练。

YaRN 做的事是调整位置频率或尺度规则，并配合训练。具体怎么调、调多少，取决于原模型的训练配置——所以推理时要用和训练一致的位置设置。

**课程式训练为什么有用：** 直接把长度从 4K 跳到 1M，模型要在大量从未见过的相对距离上同时学习，收敛困难；分段放大让每一档都有足够的样本覆盖。

#### 计算为何更贵？

分段而不是一步到位，还有成本上的原因。注意力是**每个位置和它前面的每个位置**各算一个分数，所以长度为 n 时分数数量大约是 n²——长度翻 8 倍，分数翻 64 倍。以 4096 为基准：

| 上下文长度 | 相对 4K | 注意力分数数量（相对） |
| --- | --- | --- |
| 4,096 | 1× | 1×（约 840 万个分数） |
| 32,768 | 8× | 64× |
| 131,072 | 32× | 1,024× |
| 1,048,576 | 256× | 65,536× |

这只比较注意力分数数量，不是实际端到端训练费用必然同比增长；内存算法、稀疏模式、并行与其他算子会影响结果。但量级上能看出：长上下文训练贵，所以每一档都要用足够多的样本把成本花值。

### 6. "长"本身不是有效监督

两份 10 万字的文件，末尾各有一个问题：

- 文件 A 开头写"Polar 的洗护标签允许烘干"，末尾问"哪只玩偶能烘干？"——答案必须从开头找。
- 文件 B 开头写"Polar 的洗护标签允许烘干"，末尾问"今天天气如何？"——答案和开头无关。

两份一样长。文件 A 教模型"跨距离找信息"；文件 B 只教模型"写一段长文本"。**长度本身不是监督，依赖关系才是。**

<div class="l3-figure-scroll"><svg viewBox="0 0 520 196" role="img" aria-label="长距离监督示意：上行末尾问题依赖开头事实，下行问题与开头无关，只有长度没有信号" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">长度不是监督：末尾的问题必须真的依赖开头</text><text x="14" y="52" fill="var(--accent)" font-size="10.5" font-weight="600">有效</text><text x="14" y="66" fill="var(--muted)" font-size="9.5">依赖开头</text><rect x="110" y="40" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar 可烘干</text><rect x="226" y="40" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="61" fill="var(--muted)" font-size="9.5" text-anchor="middle">……大量无关段落……</text><rect x="406" y="40" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">哪只可烘干？</text><path d="M168 72V84H453V78" fill="none" stroke="var(--accent)" stroke-width="1.6"/><path d="M449 86L453 76L457 86" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="305" y="102" fill="var(--muted)" font-size="10" text-anchor="middle">答案必须引用第 1 段，删掉它就答不出</text><text x="14" y="142" fill="var(--muted)" font-size="10.5" font-weight="600">无效</text><text x="14" y="156" fill="var(--muted)" font-size="9.5">只是长</text><rect x="110" y="130" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar 可烘干</text><rect x="226" y="130" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="151" fill="var(--muted)" font-size="9.5" text-anchor="middle">……大量无关段落……</text><rect x="406" y="130" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">今天天气如何？</text><text x="305" y="184" fill="var(--muted)" font-size="10" text-anchor="middle">删掉第 1 段答案不变 → 长度没有换来长距离信号</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：只有末尾问题依赖开头时，长度才提供了监督信号</p>

所以构造长上下文训练数据时，不是把文件拼长就行。要保证末尾的问题**必须**依赖远处的事实，同时控制位置、多跳关系、干扰项和数据真实性，避免只是重复关键词就能猜答案。常见的做法是把"必须跨距离才能回答"的样本和"看起来很长但答案局部可得"的样本区分开，只把前者算作长距离监督。

### 7. 知识截止日期与知识编辑

长上下文是"能不能用"的问题；知识截止是另一个问题——模型知道的东西有多新。

**知识截止日期是什么：** 训练数据采集到哪一天。打开任何模型卡片都会看到这个日期，比如"训练数据截至 2026 年 4 月 30 日"。它是一个描述，不是一个承诺。

为什么会有这个日期？因为模型的知识是从训练数据里学的，数据采到哪天，知识就到哪天。训练完之后权重就固定了——**知识被冻在时间里**。你问它截止日期之后发生的事，它没见过，只能瞎猜。

课件用四个原因解释为什么不能"随时更新"：预训练成本、知识时效（有些事实本身会变）、训练完后难以修改、以及重新训练可能带来的文本复现风险。

#### 三个容易误解的地方

**它不保证此前每个事实都知道。** 截止日期只说明资料采到哪天，不说明资料里有什么。资料里没有的，截止日期之前也不会。

**它不意味着后来信息绝对无法用。** 两条路都能绕过：提示里直接给（"以下是今天的新闻……"），或接检索系统（RAG）让模型查。但这两条路都是**把新资料放进上下文**，权重没变。

**它和"权重已更新"是两回事。**

| 做法 | 权重变了吗 | 效果 |
| --- | --- | --- |
| 提示里给资料 | 不变 | 当前这次对话能用 |
| RAG 检索 | 不变 | 每次查到都能用，但依赖检索质量 |
| SFT（监督微调） / 继续预训练 | 变 | 行为与知识表现改变，但是"整体微调"，不是精确改一条 |
| 知识编辑（研究课题） | 变 | 目标是精确修改单条事实，但可能影响其他知识，还不成熟 |

最后一行是"知识编辑"（knowledge editing）研究想做的事：像改数据库一样，只改"X 的 CEO 是 Y"这一条，别的不动。目前的方法要么改不干净，要么改了这边坏了那边，还不是可靠工具。

所以实际系统里，"让模型知道新东西"主要靠 RAG，不靠改权重。

### 理解检查

<details><summary>只把 max_context 参数调大就算长上下文训练了吗？</summary><p>不算。还要考虑位置机制、训练数据中真正的长依赖、算力与内存支持，以及任务评测。</p></details>
<details><summary>为什么所有资料都来自"高质量网站"仍可能不够？</summary><p>还可能缺领域与语言覆盖、存在重复和评测污染，配比也可能不适合目标任务。来源声誉不替代数据层面的检查。</p></details>
<details><summary>"代码占 30%"这句话缺了什么？</summary><p>缺分母。按文件数、按字节、按 token 得到的是不同的训练集；文档平均长度不同时，30% 的文件可能是 46% 甚至 63% 的 token。</p></details>
<details><summary>一篇文章很长，是否就等于一条好的长上下文训练样本？</summary><p>不等于。若末尾答案不依赖远处内容，这条样本只是在增加长度，没有提供长距离依赖的监督信号。</p></details>


## SFT（监督微调）：教模型怎样回答，损失算在哪里？

### 1. SFT（监督微调） 是什么？

SFT = Supervised Fine-Tuning（监督微调），PDF 第 41–52 页。

先看一个场景。你有一个预训练模型，问它"用一句话解释什么是梯度"，它续写了一篇带"梯度"这个词的百科段落——这是它训练时学的：接着上文往下写。但你希望它直接给一句话解释。

怎么办？准备几百条"（问题 → 一句话回答）"这样的样本，让模型学。这就是 SFT（监督微调）。

**定义：** 给模型示范"输入是什么、期望输出是什么"，通过监督训练更新权重，使其更符合目标行为。使用指令与回答数据进行 SFT（监督微调），常称为 instruction tuning。

**为什么需要：** 预训练擅长延续文本分布，但用户通常希望模型直接遵守请求、回答问题。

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

为了每个 token 都能在图里单独显示，这里故意把提示切成三个中文短语、回答切成三个 token。真实 tokenizer 的切法会不同，但算法一样。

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


只看后三行（回答）：`(0.6931 + 0.2231 + 0.1054) / 3 ≈ 0.3406`。
六行全算：`(2.3026 + 1.6094 + 1.3863 + 0.6931 + 0.2231 + 0.1054) / 6 ≈ 1.0533`。

注意提示三行的损失明显更大——因为"解释／熊／的年龄"是用户随手写的，模型猜不准很正常。这正是 response-only loss 的理由：**用户怎么措辞不是模型要学的东西**，把它算进损失只会让模型去模仿用户的写法。

两个损失的计分集合与分母不同，不能比较谁更小就说哪个模型更强。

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
位置 4 的 logits 旁边的参数   → 直接影响 p("5")，有梯度
位置 4 的隐藏表示             → logits 由它算出，往上一层，有梯度
注意力权重                    → 改它就改了"读到的内容"，有梯度
位置 1、2、3 的表示           → 被读的东西，改它们也改了"读到的内容"，有梯度
算位置 1、2、3 表示的参数     → 就是上面说的共享权重
```

所以"提示不计分"不等于"提示的参数不更新"。不计分只是说位置 1、2、3 自己的 −ln p 不进损失；但它们算出来的表示被位置 4 用了，位置 4 的损失会沿着"用了"这条线传回去。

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


交互图解「实验：提示越长，算力花在哪？」见[对应章节源文档](../../content/collections/cme295/l3-sft.md)，构建网站后可在该章节操作。


这不是说长提示不能训。它意味着：

- 长文档问答式 SFT（监督微调） 样本的算力效率低，**同样的预算能提供的监督信号更少**。
- 这类任务往往更适合 RAG（把长文档放进推理时的上下文），而把 SFT（监督微调） 用在"回答风格与格式"上。
- 若确实要训，常见做法是截断提示、提高回答占比，或用打包让一个 batch 里少些 padding。

### 6. 什么是高质量 SFT（监督微调）数据？

高质量不等于数量多。课件列出人工对话、合成指令、数学／代码及安全对齐等类型，数量可从较少样本到大规模指令集——但一条样本好不好，看的不是数量，是下面三组东西。每组都说清楚了"错了会怎样"。

**内容对不对**

- 回答正确、有事实依据。错了的样本会教模型说错话。
- 拒答和可回答的平衡。大多数样本都以"不能"开头，模型会学会过度拒答。

**风格像不像**

- 风格一致。一半简短一半冗长，模型学到的是"随机"。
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

一个判断顺序：先试提示（最便宜），再试 RAG（信息问题），最后才考虑 SFT（最贵、最难撤回）。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 156" role="img" aria-label="对比示意：提示工程与 RAG 改变上下文而权重不变，SFT（监督微调） 改变权重" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">三种改法：改上下文，还是改权重？</text><rect x="20" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="93" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">提示工程</text><text x="93" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">系统提示、few-shot</text><text x="93" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">权重不变</text><rect x="186" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="259" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">RAG</text><text x="259" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">检索资料进上下文</text><text x="259" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">权重不变</text><rect x="352" y="38" width="146" height="78" rx="6" fill="var(--soft)" stroke="var(--accent)"/><text x="425" y="60" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">SFT（监督微调）</text><text x="425" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">示范回答训练</text><text x="425" y="98" fill="var(--accent)" font-size="9.5" text-anchor="middle" font-weight="600">权重改变</text><text x="260" y="142" fill="var(--muted)" font-size="10" text-anchor="middle">改上下文立即生效、可撤销；改权重持久，需要训练与版本管理</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：前两者只改上下文，SFT（监督微调）改权重</p>

Mid-training 和 SFT 的边界不固定——都是"用数据改权重"，差别主要在数据规模和目标（领域知识 vs 回答行为），名称依训练方案而异。

### 理解检查

<details><summary>提示 token 不计损失，是否意味着它的 embedding 永远不更新？</summary><p>不意味着。回答位置可通过注意力依赖提示表示，梯度可能沿这条路径回传。只要该参数可训练，就可能更新。</p></details>
<details><summary>为什么把全文 CE 和回答 CE 的大小拿来排名不合理？</summary><p>它们在不同目标项和不同分母上取平均；提示本身可能更难或更易。要比较模型，必须固定评分集合与数据。</p></details>
<details><summary>一条样本提示 2000 token、回答 100 token，意味着什么？</summary><p>前向要处理 2100 个位置，但只有约 4.8% 产生损失项。算力主要花在读提示上，监督信号密度低。</p></details>
<details><summary>loss mask 设为 0 和 attention mask 屏蔽，效果一样吗？</summary><p>不一样。前者只把该位置的目标项移出损失，信息仍可被后续位置读取；后者直接切断可见性。两者控制的对象不同。</p></details>


## LoRA：用小矩阵学习权重增量

### 1. 为什么不必每次更新全部参数？

PDF 第 53–56 页。先看一个场景：你有一个 7B 模型，想在法律问答上微调。

全参数微调意味着每个参数都要存梯度、存优化器状态，显存是参数本身的好几倍。但换个角度想：**基座已经会语言，微调只是在"调方向"，不是重写。** 既然只是调方向，改动量 ΔW 就不需要任意大——可以用一个"低秩"的矩阵近似它。这是 LoRA（Low-Rank Adaptation，低秩适配）的出发点。

**要纠正一个简化：** 不是把已经训练好的 W₀ 压缩成两个小矩阵后丢掉它。常见做法是**保留并冻结 W₀**，额外训练新增的 A、B，把 A、B 的乘积作为改动量加回去。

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

<div class="flow"><span class="chip">x</span><span class="arrow">→ 冻结的 W₀ →</span><span class="chip">基础输出</span><span class="arrow">＋</span><span class="chip">x → A 压到 r 维 → B 展开回 d_out 维 → 增量输出</span></div>

### 3. 参数量到底少了多少？

单个 4096×4096 矩阵，r = 8：

```text
全参数矩阵：4096² = 16,777,216
LoRA：     8×4096 + 4096×8 = 65,536
比率：     65,536 / 16,777,216 ≈ 0.39%，约 1/256
```

但要说清**省的是什么、不省的是什么**：

| | 全参微调 | LoRA | 省了吗 |
| --- | --- | --- | --- |
| 可训练参数 | 全部 | 只有 A、B | 省（约 1/256） |
| 梯度 | 每个参数一份 | 只有 A、B | 省 |
| 优化器状态 | 每个参数一到两份 | 只有 A、B | 省 |
| W₀ 的存储 | 要 | 要 | **不省** |
| 前向反向的激活值 | 要 | 要（还要多算 A、B 那条路） | **不省** |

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

看 A·x 那一步：它把 4 维输入压成了**一个数**。所以不管输入是什么，增量永远只沿 B 这一个方向——这就是"秩 1"的含义。r 越大，能压出的方向越多，改动量越自由。

### 5. 初始化、合并、切换任务

#### 初始化：让一开始的增量为零

常见做法是 **A 随机初始化、B 初始化为零**。这样训练开始时 s·B·A = 0，模型行为和基座完全一样，然后慢慢长出改动量。

如果 A 和 B **都**初始化为零，乘积的梯度一开始也会是零——两边都不知道该往哪动，训练卡住。

#### 合并：训完可以并回 W₀

训练结束后，把 s·B·A 算出来直接加到 W₀ 上，得到一个新矩阵。推理时不多算任何一步，和普通模型完全一样。

但不是所有场景都能合并——量化、动态路由、多适配器同时服务，这些配置下通常保持 W₀ 和 A、B 分开。

#### 切换：一个基座，多组适配器

不合并的话，W₀ 只存一份，不同任务各存一组很小的 A、B。切任务就是换 A、B。

但"切换"需要有人告诉系统当前是哪个任务——模型不会因为存了多组适配器就自动判断该加载哪组。

### 6. LoRA 应该放在哪些层？

LoRA 原论文只在注意力的 Q、V 投影上做实验；后来的实践把 FFN 等线性层也加上。两个判断：

- **放多少层**：预算紧就只放 Q/V，预算够就多放几层。放得越多，可训练参数越多，越接近全参微调。
- **r 选多大**：任务简单 r 小（8、16），任务复杂 r 大（64、128）。从小开始试，验证集说话。

不能把"只改 Q/V 永远最好"或"LoRA 与全参效果必然相同"当成结论。参数更少意味着约束更强，约束够不够要在任务验证集上评估。

### 理解检查

<details><summary>LoRA 是否不需要反向传播？</summary><p>仍需反向传播计算适配器梯度。冻结基础权重只是让它不被更新，不代表模型前向和必要的梯度计算消失。</p></details>
<details><summary>LoRA 是训练阶段还是另一种目标函数？</summary><p>它主要是参数化与更新方式。可以结合 SFT（监督微调）等目标，不能与"监督微调"当作互斥选项。</p></details>
<details><summary>r 越大，LoRA 越接近什么？</summary><p>越接近全参微调。r 等于 d_in 时，B·A 可以表示任意 d_out×d_in 矩阵，约束消失。r 小才是省参数的原因，也是约束的来源。</p></details>
<details><summary>参数降到 1/256，显存也降到 1/256 吗？</summary><p>不会。W₀ 的存储、前向反向的激活值都没省；省的是可训练参数、梯度和优化器状态那部分。</p></details>


## 偏好数据：怎样表达“回答 A 比 B 好”？

### 1. 为什么示范好答案还不够？

PDF 第 57–69 页。SFT（监督微调） 教模型模仿示范——给一个答案，让模型学会写出**这一个**。但很多目标是 SFT 表达不了的：你没法用“示范一个正确答案”告诉模型“语气要友善”“别太长”“这个回答比那个好”。这些是**回答之间的取舍**，需要的数据形态也不一样：偏好数据表达的是“在同一提示下，两个候选哪个更符合目标”。

比如问：“给我推荐一种和泰迪熊一起做的活动。”

- 回答 A：“可以一起读一本故事书，或者带它拍张主题照片。”
- 回答 B：“别再花时间陪它。”

若目标是友善、有帮助且符合用户要求的回答，标注者可能更偏好 A。这不等于“所有偏好都是事实真伪”，偏好也涉及任务、语气和约束。

### 2. 三种标注形式

拿到一条提示和它的几个回答，"哪个更好"怎么记下来？三种常见记法，用同一组回答（A、B、C）看：

```text
Pointwise：给每个回答单独打分       A = 4/5，B = 1/5，C = 3/5
Pairwise： 同一提示下比较两个回答    A 优于 B，A 优于 C，C 优于 B
Listwise： 给多个回答排序           A > C > B
```

三种各有代价：

| 形式 | 好处 | 难点 |
| --- | --- | --- |
| Pointwise | 灵活，一条数据只用看一个回答 | 不同人打分尺度不同：你的 4 分是我的 3 分 |
| Pairwise | 只需相对判断，标注者之间更一致 | 要处理平局、分歧；一条数据要看两个回答 |
| Listwise | 一次得到完整顺序 | 候选多时排序成本高，一致性也难保证 |

实践中**成对比较最常用**，原因是它把"绝对打分"换成了"相对判断"：问"这个回答值几分"不同人答案不一样，问"这两个哪个好"大家更容易达成一致。成对比较比从零写一个完美答案容易，但并非没有标注成本——不能把采集偏好理解成"不再需要高质量数据"。

### 3. 一条标准偏好对长什么样？

成对比较落到训练数据上，就是一个三元组：

```text
x：   提示                          "给我推荐一种和泰迪熊一起做的活动"
y_w： 被偏好的回答（winner）       "可以一起读一本故事书，或者带它拍张主题照片"
y_l： 较不偏好的回答（loser）      "别再花时间陪它"
标签：在 x 下，y_w ≻ y_l           （≻ 读作"优于"）
```

一个要求：**两个回答必须对应同一个提示。** 拿"数学题的答案"和"闲聊的答案"直接比谁好，比的是题目难度，不是回答质量。固定提示，差异才只来自回答本身。

### 4. 候选与标签从哪里来？

一条偏好对要经过两步：先有候选，再有人（或程序）来比较。

<div class="flow"><span class="chip">目标分布中的提示</span><span class="arrow">→ 模型采样／改写 →</span><span class="chip">同提示多个候选</span><span class="arrow">→ 人工或评判器比较 →</span><span class="chip">偏好对</span></div>

**候选**从哪来：同一个提示让模型采样多次（温度高一点，答案会更不一样）、换别的模型生成、或者人工改写。关键是让候选之间**真的有差异**——两个几乎一样的回答没法比。

**标签**从哪来：人类标注、任务规则（比如代码通过测试）、或者让另一个模型当裁判。来源不同，质量特性不同，数据里应该标清楚。

#### 用模型当裁判的坑

让模型打标签便宜、快，但会把它自己的偏差带进来：

- **长度偏好**：更长的回答更容易被判"更好"，哪怕内容没多。
- **位置偏好**：放在前面的候选更占便宜。
- **风格偏差**：礼貌、结构化、带列表的回答得分高，不管对不对。

BLEU、ROUGE 这类相似度指标也不能当人类偏好用——它们量的是"和参考答案像不像"，不是"好不好"。人类标签同样需要统一 rubric 和交叉复核。

### 5. 偏好优化和 SFT 的本质区别

SFT 学的是"答案长什么样"：给一个示范，让模型给这个示范的概率变高。偏好优化学的是"答案之间差在哪"：给两个回答和谁更好，让模型拉开它们的差距。

这个区别决定了一件事：**不能把坏回答直接当 SFT 的目标去训。** 那是在教模型模仿坏回答。坏回答在偏好数据里的角色是"被比下去的那一个"，它的信息在"关系"里，不在文字本身。

一个细微之处：SFT 的 [softmax 交叉熵](../../content/collections/cme295/basics.md#part-8)其实也会通过归一化压低非目标候选的概率——真实词概率抬高，其他词自然下降。所以"之前完全没有负信号"是课堂上的直觉说法，不是严格的数学事实。偏好优化加的是**回答级别**的负信号，比 token 级别的归一化更直接。

### 6. 偏好数据不能修复所有错误

什么时候该用偏好优化，什么时候该回去查 SFT（监督微调）数据？看模型出的是什么问题：

| 现象 | 更可能的原因 | 该做什么 |
| --- | --- | --- |
| 回答都对，但语气、长度、格式不合要求 | 模型不知道"哪种更好" | 偏好优化 |
| 回答事实错误、答非所问 | 模型不知道"什么是对的" | 查 SFT 数据：标签错、覆盖缺 |
| 过度拒答 | SFT 数据里"不能"太多 | 查 SFT 数据 |
| 训练集胜率很高，但真实使用变差 | 评判器偏差被利用 | 查偏好标签 |

一句话：**偏好优化调的是"好里的取舍"，修不了"错"。** 事实错误要先回到 SFT 数据去修；把错误回答放进偏好对里当 loser，模型学到的是"别这么说"，不是"该说什么"。

偏好训练的评估也因此要包含事实性、帮助性、格式约束与未见任务，而不只看训练集胜率。一个极其礼貌但事实错误的回答，胜率再高也没有完成任务。

### 理解检查

<details><summary>为什么一对回答要对应同一个提示？</summary><p>这样比较的差异主要来自候选回答，而不是任务本身不同。奖励模型或 DPO 都需要明确提示条件。</p></details>
<details><summary>AI 生成标签还能直接叫 Human Feedback 吗？</summary><p>应说明标签来源。经典 RLHF（基于人类反馈的强化学习）的 HF 来自人类偏好；用 AI 反馈或可验证规则时不要掩盖这种区别。</p></details>

来源：PDF 第 58–69 页及对应字幕；候选内容为教学构造。


## RLHF（基于人类反馈的强化学习）：先学奖励，再优化回答策略

### 1. RLHF（基于人类反馈的强化学习）由哪两步组成？

PDF 第 70–86 页。RLHF（基于人类反馈的强化学习） = Reinforcement Learning from Human Feedback。经典配方先把人类偏好拟合成奖励模型，再用奖励信号优化生成策略。

<div class="flow"><span class="chip">人类偏好对</span><span class="arrow">→ 训练 →</span><span class="chip">奖励模型 RM</span><span class="arrow">→ 冻结后评价采样 →</span><span class="chip">更新生成模型 Policy</span></div>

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

这就是这里用 sigmoid 的原因：`d = 0` 时 `p = 0.5`，两边各一半机会；把两个回答对调，`d` 变号，`p` 也随之翻转成 `1 − p`。这是建模假设，不是说人一定按这个公式选择。

**第三步：用人的选择计分。** 把“选 A 还是选 B”当作二选一分类。第二步给出模型预测人会选 `y_w` 的概率，对这个概率取负对数，就是这条偏好标签的交叉熵。训练时再对许多对回答求平均：

```text
L_RM（奖励模型损失） = −E[ln σ(r_w − r_l)]
E：对训练集中的许多偏好对取平均
```
**手算一对（教学数字）：** 人选 A，评分器给 A、B 都打 0 分，此时偏好概率为 0.5，损失约 0.6931。若后来 A 得 2 分、B 仍是 0 分，分差变成 2，`σ(2) ≈ 0.8808`，损失降到约 0.1269。降低的是**评分器预测人的选择时的损失**；此时还没有更新生成模型。


交互图解「实验：奖励分差怎样影响成对偏好概率？」见[对应章节源文档](../../content/collections/cme295/l3-rlhf.md)，构建网站后可在该章节操作。


切换上面的实验，尤其看分差为负的那一档：人的标签没变，变的是评分器把分数排反了，所以损失比同分时更大。

### 4. 为什么奖励不能当真理？

先回答“那为什么还要用它”。人标过的回答是有限的，而 policy 会不断生成新的回答——没人给过标签的回答也需要分。RM 是唯一能把有限标签扩展到海量采样的信号源，没有它，下一步无从下手。

但它只能近似：

- **会学捷径。** 它从有限标签里学规律，可能学到“回答长就更好”“带某些礼貌词就高分”。
- **会判错陌生任务。** 标签有分歧、覆盖不足时，新问题它未必判得准。

所以验证要看排序质量与各类失效，不能只看训练损失。也正因为它会错，下一步才需要 KL 约束把 policy 拉在参考策略附近。

### 5. 第二步：优化 policy

这一节里的"策略"（policy）不是一个新东西，就是**你正在训的那个模型**：给它一个提示，它会按某个概率分布吐出回答。三个符号各指一份东西：

- `πθ`：当前正在更新的那份模型（`θ` 是它的参数）。
- `π_ref`：训练前的一份快照，冻结不动。
- `rφ`：第一步训好的奖励模型，也冻结。

流程就是：把提示给 `πθ`，让它采样回答；用 `rφ` 给这些回答打分；再根据分数更新 `πθ`。

**第一项：让平均奖励升高。** 对提示 `x`，从当前策略 `πθ` 采样完整回答 `y`，用 `rφ` 打分，再对分数取平均：`E_x E_y~πθ [rφ(x,y)]`。

这个双重期望对什么取平均？举个例子：假设这个 batch 有 2 个提示，每个提示采样 3 条回答，就得到 2 × 3 = 6 个分数。把它们加起来除以 6，就是这一项。真实训练用几百上千个提示，算法完全一样。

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

**重要：** 不是把离散生成的字符串直接无条件可导地传过 RM，就能对生成 token 做普通监督反向传播。策略梯度利用 log 概率等构造学习信号，相关细节不能被“评分后反传就行”省略掉。

### 6. KL 在惩罚什么？

先说清一件事：**KL 本身不是一个惩罚，它只是一个数**，测两个概率分布差多远。惩罚来自目标的写法——`J = 奖励 − β × KL`：奖励那一项想变大，减掉的那一项想变小，于是 β 就成了“偏离的价码”。

再看它测的是什么。问的不是“权重改了多少”，而是“**同一个问题，现在更常得到哪些回答？**” 对同一提示，按当前策略采样回答 `y`，计算 `ln[πθ(y|x) / π_ref(y|x)]`，再按当前策略的概率取平均，就是这里的 `KL(πθ || π_ref)`。两者分布相同时，每一项都是 `ln 1 = 0`。顺序不能随意调换：下面乘在对数前面的数来自当前策略，不是参考策略。

教学二选一例子：reference=[0.5,0.5]，policy=[0.8,0.2]：

```text
KL=0.8 ln(0.8/0.5)+0.2 ln(0.2/0.5)≈0.1927 nats
```

假设两个回答的奖励分别为 1 和 0。若 policy 与 reference 一样，期望奖励是 0.5，KL 是 0，目标值就是 0.5。把第一个回答的概率提高到 0.8 后，期望奖励升到 0.8。取 `β = 0.5`，扣除偏离代价后得到 `0.8 − 0.5 × 0.1927 ≈ 0.7036`。**新目标值仍高于 0.5**：KL 不是要求策略保持不变，而是让奖励的提升值得这次偏离。

### 7. Reward hacking（奖励投机）：高分不等于好答案

模型可能找到奖励模型偏爱的形式，却绕过真实任务。例如长篇重复得到高分，但没有回答用户问题。KL 约束能抑制某些过度偏移，**不能保证消除 Reward hacking（奖励投机）**。

应配合独立任务评测、人工抽检、奖励数据维护与约束检查。模型越擅长优化错误代理目标，问题可能越明显。

### 理解检查

<details><summary>训练奖励模型与策略优化时，都只更新同一组参数吗？</summary><p>不是。第一步训练 RM；第二步通常固定 RM 与 reference，更新 policy。具体算法可能还训练 value model。</p></details>
<details><summary>把 r_w 和 r_l 同时加10，成对偏好是否改变？</summary><p>不改变，因为 Bradley–Terry 概率只依赖两者分差。这也是为什么不能把绝对分数直接当统一质量刻度。</p></details>


## DPO：直接用偏好对训练语言模型

### 1. 为什么要有 DPO？

PDF 第 87–90 页。经典 RLHF（基于人类反馈的强化学习）往往要训练 RM，再进行策略优化，工程与调参较复杂。DPO（Direct Preference Optimization）通过重新表达偏好目标，直接在偏好对上优化语言模型，不必单独拟合一个显式奖励模型。

**不是“不需要 reference”**，标准 DPO 仍以冻结参考模型的回答概率作为基准。不是“没有 reward model，所以可以没有偏好标签”。

### 2. 先认识公式里的对象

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

课件把 `β ln(πθ/π_ref)` 解释为一种隐式奖励形式，因此成对结构与 Bradley–Terry 相似。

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

我们构造的是“更新后可能状态”，没有声称执行某个优化器一步一定到这组概率。

### 4. 到底鼓励什么变化？

目标鼓励 winner 相对 reference 的 log 概率提升幅度，超过 loser 的相对提升幅度。

**更准确的表述是扩大相对差距**，而非保证“每次 winner 绝对概率都上升、loser 绝对概率都下降”。参数共享和归一化可能使实际变化更复杂。

完整回答概率通常是回答 token 条件概率连乘；实现中用 log 概率求和。不能把某个位置的最高 softmax 值拿来代替整条回答概率，也不能未经说明就改成每 token 平均的变体。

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

<details><summary>DPO 的 winner 与 loser 是训练时重新生成的吗？</summary><p>标准离线 DPO 直接使用固定偏好对；在线或迭代变体可重新收集数据，需要明确采用哪一种。</p></details>
<details><summary>为什么 reference 概率不能直接省掉？</summary><p>标准目标比较的是相对参考的概率变化，省掉就改变目标和约束解释，不再是这里介绍的同一配方。</p></details>

来源：PDF 第 87–90 页，第 87 页公式已视觉核对；概率例子为教学构造。详细等价推导属于后续理论内容。


## 推理训练：可验证奖励与 GRPO 直觉

### 1. 课程里“推理”指什么？

PDF 第 91–124 页使用操作性定义：解决需要计算或组合条件的问题。它与单纯回忆“课程代码是什么”不同，但实际任务常同时需要知识和推理。

第二讲的 CoT 提示试图通过示范分步输出改善结果；本讲讨论用训练提高这类任务表现，而不是每次只在提示里写“请思考”。

### 2. 先建立一个可验证任务

固定规则：Brown 只允许手洗；Panda 可以机洗但不能烘干；Polar 可以机洗和烘干。机洗15分钟，烘干15分钟，30分钟后出门。忽略取放等额外耗时，要求完成**机洗并烘干**。

| 玩偶 | 可机洗 | 可烘干 | 30分钟内满足要求？ |
| --- | --- | --- | --- |
| Brown | 否 | 未给允许 | 否 |
| Panda | 是 | 否 | 否 |
| Polar | 是 | 是 | 是，15+15=30 |

简短可检验说明：“只有 Polar 同时满足两种设备条件，且总时间30分钟。”课堂用例是逻辑约束题，不是通用洗护建议。

### 3. 可验证奖励是什么？

**定义：** 通过明确规则、答案比较或程序测试，对候选输出给出可复查的反馈。例如：

- 年龄算式与固定年份比较。
- 代码通过隐藏测试。
- 输出满足题目明确条件。

**验证也有边界：** 测试覆盖不足、答案解析错误、程序利用测试漏洞，都可能产生高奖励但错误行为。不是“用了程序就不需要检查奖励”。

课件列举 HumanEval、CodeForces、SWE-bench、AIME、GSM8K，代表不同任务；单项 benchmark 不等于所有现实推理能力。

### 4. 输出解释、内部计算与计费别混在一起

模型可能生成用于计算的中间 token，产品也可能只提供摘要。可见解释不一定是内部因果过程的忠实记录，不能凭文字流畅证明推理正确。

课件展示 `<think>…</think>` 是一种格式示例，不是所有 API 都使用同样 token，也不应把要求特定标签当作获得真实内部链路的保证。实际应用更应要求结论、简短理由、引用和独立验证。

推理 token 是否计入预算、上下文和计费，须查服务具体版本。产品界面与年份截图只作为课件快照。

### 5. GRPO 在做什么？

GRPO = Group Relative Policy Optimization。课件第 110–122 页给出直觉流程：

<div class="flow"><span class="chip">同一道题 q</span><span class="arrow">→ policy 采样 G 个回答 →</span><span class="chip">规则或奖励器评分</span><span class="arrow">→ 组内比较 →</span><span class="chip">优势信号＋策略约束 → 更新</span></div>

**优势 Advantage**表达一个候选相对基线好多少。一个常见的教学归一化写法是：`Aᵢ=(rᵢ−组均值)/(组标准差+ε)`。算法变体在是否标准化、序列或 token 级处理上可能不同。

本演示使用总体标准差、忽略非零组的微小ε；方差为0时把优势置0：


交互图解「实验：同一道题，一组回答的相对表现」见[对应章节源文档](../../content/collections/cme295/l3-reasoning.md)，构建网站后可在该章节操作。


奖励[1,1,0,0]，均值0.5，标准差0.5，优势[1,1,−1,−1]。表示前两条相对本组更好；**不是把整条答案逐字直接标为正确与错误**。

### 6. 它不是完整的 GRPO 公式

真实训练还需要处理采样时 policy_old 与训练中 policy 的概率比、裁剪、token 汇总、可能的 reference KL 等。**old policy 与 reference 不一定是同一个角色**：一个记录采样策略，另一个限制相对基准的漂移。

课件配图使用通用“Reward Model”方框，但可验证任务可以用规则或测试直接给奖励，不必训练一个人类偏好 RM。不要仅因为图里写 RM 就认定所有 reasoning RL 都另训奖励模型。

第三讲主要建立直觉；完整目标推导在第四讲继续，不能把本页“优势越高越鼓励”当作可直接运行的更新算法。

### 7. 奖励稀疏的困难

整条答案对或错常只有一个奖励，无法自动告诉每个位置哪一步错。若本组全对或全错，组内相对信号还可能不足。

不是“推理训练只能有最终奖励”：过程监督、工具反馈、其他密集信号和混合目标也是可能方案。这里介绍的是课件集中讨论的结果奖励与组内比较思路。

更长的输出可能在特定实验中出现，但**更长不等于更正确**。要同时观察正确率、token 开销、稳定性与新任务泛化。

### 理解检查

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
