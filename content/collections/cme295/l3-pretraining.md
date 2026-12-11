---
slug: l3-pretraining
title: 预训练：Teacher forcing、交叉熵与 BPB
collection: cme295
lecture: 3
description: 从一次预测的 softmax 与梯度讲起，用错位一位、因果掩码和字节归一化解释预训练目标。
order: 20
kind: lesson
status: published
tags: [Pretraining, Teacher forcing, Cross-entropy, BPB]
---

## 1. 预训练究竟学什么？

PDF 第 8–22 页。预训练用大量文本和代码建立可复用的语言模型，而不是为每个任务都从头训练一套参数。

**下一 token 预测**要求：给定已有前缀，给真实的下一 token 分配高概率。语法、常识、代码模式等可能在完成这个任务时被学到，但不等于模型获取了一套可保证真实、完整的知识库。

先把三个容易混淆的对象分开，后面的公式都建立在这个区分上：

- 模型在每个位置输出的是**词表上的一整条概率分布**，不是一个答案，也不是一个分数。
- 训练只检查这条分布**给真实 token 打了多少概率**，其余候选只通过"抢走"这份概率间接影响损失。
- 参数更新来自这个概率对参数的**梯度**，而不是把正确 token 直接写进权重。

## 2. 一次预测：从 logits 到交叉熵

设某位置的前缀是 `A`。为便于手算，词表只有 4 个候选，模型给出 [logits](basics.html#part-7)（softmax 之前的原始分数，第一讲概念 6 有定义与手算）：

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

## 3. Teacher forcing 是什么？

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

## 4. 全句已经给进去了，为什么没偷看答案？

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

## 5. 交叉熵从哪里来？

不要背公式。设序列为 x₁,…,x_T，模型参数为 θ，跟着四个问题走一遍，每一步只做一件事。单 token 的交叉熵 `−ln p(真实)` 在[第一讲概念 7](basics.html#part-8)已有定义；这里推的是它对整条序列的形式。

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

### 手算一个序列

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

### 损失只有一个数，梯度怎样指出方向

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

## 6. Bits Per Byte：换一个分母比较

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

<!-- lab:l3-bpb-normalize -->

**边界：** BPB 统一计量单位，不让模型分布、语料预处理、UTF-8 字节口径或评测边界自动相同。它也不是"每个 token 真正占多少存储位"的直接实测。

## 7. 什么时候算哪些位置？

padding 等位置通常不参与训练目标，平均分母是有效计分数。文档边界、BOS/EOS 和跨文档注意力是否隔离，取决于训练设置。

下一节会讨论语料怎样拼接或装箱、跨文档注意力是否隔离；SFT（监督微调） 则进一步规定回答部分的 loss mask，详见 [SFT（监督微调）](l3-sft.html)。

## 理解检查

<details><summary>模型要预测 teddy 的那个位置，输入里明明有 teddy，为什么说它没偷看？</summary><p>因为那个位置的表示只由 [BOS] 和 A 算出，teddy 这个数字没参与它的任何计算。它拿到的输入里确实坐着 teddy，但掩码在计算表示时就把 teddy 挡在外面了，所以它只能靠前缀去猜。</p></details>
<details><summary>把整句放进训练输入，是不是每个位置都能看到未来？</summary><p>不是。因果掩码限制每个位置的可见范围，目标通过错开一位构造。并行的是不同位置的计算，不是取消因果条件。</p></details>
<details><summary>为什么模型 A 的 CE/token 更低，不一定更会压缩同一文本？</summary><p>tokenizer 的粒度不同会改变分母。应控制数据与评分口径，再看整段负对数似然或按字节归一化指标。</p></details>
<details><summary>损失只是一个数，为什么能让不同候选朝不同方向更新？</summary><p>因为反向传播给出的是对每个 logit 的偏导 p−onehot：正确 token 被抬高，其余按各自概率被压低。标量损失与逐项梯度并不矛盾。</p></details>
<details><summary>Teacher forcing 的代价是什么？</summary><p>训练永远看到正确前缀，推理看到的是模型自己生成的前缀。这个分布差异是 exposure bias 相关讨论的起点，采样式训练只是缓解手段之一。</p></details>

