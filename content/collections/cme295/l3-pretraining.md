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

```text
原始数据：[BOS] A teddy bear [EOS]
网络输入：[BOS] A teddy bear
训练目标：  A  teddy bear [EOS]
```

例如 A 之后模型更偏向 cute，但训练文本是 teddy。后续位置仍输入真实的 teddy，教模型在这个真实前缀上预测 bear。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 200" role="img" aria-label="Teacher forcing 示意：输入与目标序列错开一位，四个目标位置各产生一个损失项" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">同一条序列，输入与目标错开一位</text><text x="18" y="69" fill="var(--muted)" font-size="11">输入</text><text x="18" y="137" fill="var(--muted)" font-size="11">目标</text><rect x="52" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="87" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">[BOS]</text><rect x="132" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="167" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="212" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="247" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="292" y="48" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="327" y="70" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><rect x="132" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="167" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="212" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="247" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="292" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="327" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><rect x="372" y="116" width="70" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="407" y="138" fill="var(--ink)" font-size="11" text-anchor="middle">[EOS]</text><path d="M87 82L163.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M159.0 116.9L167 116L162.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M167 82L243.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M239.0 116.9L247 116L242.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M247 82L323.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M319.0 116.9L327 116L322.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M327 82L403.5 114.5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M399.0 116.9L407 116L402.1 109.6" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="167" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₁</text><text x="247" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₂</text><text x="327" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₃</text><text x="407" y="172" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p₄</text><text x="260" y="192" fill="var(--muted)" font-size="10.5" text-anchor="middle">一次前向同时得到 4 个损失项，训练时再对它们取平均</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：虚线表示用该位置的输出预测下一个 token</p>

“forcing”不表示跳过学习或直接把正确答案写入权重，模型仍然要根据损失算梯度。

**为什么这样做：** 若把模型自己的预测接回输入，第 3 个位置就要等第 2 个位置算完才能开始，整条序列只能串行训练；而且早期预测一旦错了，后面所有位置都在学"错误前缀之后该写什么"。teacher forcing 让所有位置共享同一次前向，训练可以并行，梯度集中在"给定正确前缀时选对下一个词"。

代价是训练与推理的输入分布不同：推理时的前缀来自模型自己。这个差异常称为 exposure bias 的相关问题，后续基于模型采样的训练试图减少某些失配，但并不自动消除所有误差。本讲后面的 RLHF、GRPO 和 on-policy 蒸馏都属于"在模型自己生成的前缀上继续训练"，可以看作对这个问题的一部分回应。

## 4. 全句已经给进去了，为什么没偷看答案？

因果掩码确保位置 t 的表示只能读取位置 ≤t，再用它预测位置 t+1。因此可以一次输入整条训练序列、并行计算多个位置的损失。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 244" role="img" aria-label="因果掩码矩阵：每行只允许读取当前位置及更早的列，右上方未来位置被掩码挡住" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">因果掩码：第 t 行只能读到第 1…t 列</text><text x="134" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">1</text><text x="164" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">2</text><text x="194" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">3</text><text x="224" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">4</text><text x="254" y="48" fill="var(--muted)" font-size="10.5" text-anchor="middle">5</text><text x="112" y="75" fill="var(--muted)" font-size="10.5" text-anchor="end">1</text><rect x="120" y="56" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="150" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="180" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="210" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="240" y="56" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="105" fill="var(--muted)" font-size="10.5" text-anchor="end">2</text><rect x="120" y="86" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="86" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="180" y="86" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="210" y="86" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="240" y="86" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="135" fill="var(--muted)" font-size="10.5" text-anchor="end">3</text><rect x="120" y="116" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="116" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="180" y="116" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="210" y="116" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="240" y="116" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="165" fill="var(--muted)" font-size="10.5" text-anchor="end">4</text><rect x="120" y="146" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="146" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="180" y="146" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="210" y="146" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="240" y="146" width="28" height="28" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="112" y="195" fill="var(--muted)" font-size="10.5" text-anchor="end">5</text><rect x="120" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="150" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="180" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="210" y="176" width="28" height="28" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><rect x="240" y="176" width="28" height="28" rx="3" fill="var(--accent)" stroke="var(--accent)"/><rect x="300" y="60" width="18" height="18" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="326" y="74" fill="var(--muted)" font-size="10.5">可读取（含自身）</text><rect x="300" y="92" width="18" height="18" rx="3" fill="var(--accent)" stroke="var(--accent)"/><text x="326" y="106" fill="var(--muted)" font-size="10.5">对角线：自己预测下一个</text><rect x="300" y="124" width="18" height="18" rx="3" fill="none" stroke="var(--line)" stroke-dasharray="3 3"/><text x="326" y="138" fill="var(--muted)" font-size="10.5">被挡住：未来的 token</text><text x="260" y="232" fill="var(--muted)" font-size="10.5" text-anchor="middle">位置 t 的表示只读 1…t，所以多个位置的损失可以一次并行算完</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：行是做预测的位置，列是它可以读取的输入位置</p>

| 当前输入位置 | 可读取 | 预测目标 |
| --- | --- | --- |
| [BOS] | [BOS] | A |
| A | [BOS], A | teddy |
| teddy | [BOS], A, teddy | bear |
| bear | [BOS], A, teddy, bear | [EOS] |

"并行"指不同位置的前向计算互不依赖，不是取消因果条件：位置 2 的表示里没有位置 3 的信息，所以它预测"位置 3 是什么"仍然是真正的预测，而不是抄写。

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

**第四步：不要让数值随长度涨。** 100 个 token 的序列总和自然比 10 个 token 的大，但这不代表模型更差。除以计分 token 数 T，得到平均每个 token 的损失：

```text
L_CE=−(1/T) Σₜ ln Pθ(xₜ | x_<t)
```

实际计算用稳定的 log-softmax 或等价实现，不是先真的算出可能下溢的整句乘积再取 log。

### 手算一个序列

假设给四个真实目标 token 的条件概率是 `[0.5,0.25,0.8,0.5]`：

| 目标位置 | 目标 token 的概率 | 本项 −ln p |
| --- | --- | --- |
| 1 | 0.5 | 0.6931 |
| 2 | 0.25 | 1.3863 |
| 3 | 0.8 | 0.2231 |
| 4 | 0.5 | 0.6931 |

```text
序列概率=0.5×0.25×0.8×0.5=0.05
负对数似然总量=0.6931+1.3863+0.2231+0.6931≈2.9957 nats
平均损失=2.9957/4≈0.7489 nats/token
```

这些数字来自不同前缀下的目标项，不要求它们彼此相加为 1；每个位置自己的完整词表分布才应归一化。

### 损失只有一个数，梯度怎样指出方向

对单个位置，设 z 是 logits、p=softmax(z)、真实 token 是 y：

```text
∂(−ln p_y)/∂z_i = p_i − 1[i = y]
用上例 p=[0.5793,0.2131,0.1293,0.0784]，y=t:
梯度 = [−0.4207, +0.2131, +0.1293, +0.0784]
```

读法是：真实 token 的梯度为负，梯度下降会抬高它的 logit；其余候选梯度为正，会被压低；这些分量之和为 0，正好对应"把概率从别处搬到正确位置"。**所以损失虽然只是一个数，梯度却对每个候选都给出了方向和大小。**

## 6. Bits Per Byte：换一个分母比较

先看一个会犯的错。你训了一个模型，验证集 loss 是 0.75 nats/token；朋友训的模型 loss 是 1.50。能不能说你的模型更好？

不能。如果你的 tokenizer 把同一段文本切成 4 个 token，朋友的切成 2 个，那么对**同一段文本**、**同一个整段概率**，你的模型只是把同样的损失摊到了更多 token 上，平均值自然更低。nats/token 的分母随 tokenizer 变化，不同模型之间不能直接比。

BPB 换一个不随 tokenizer 变的分母——原始文本的字节数：

```text
BPB = L_CE × T / B / ln(2)
T：计分 token 数；B：对应原始文本的 byte 数
```

<div class="l3-figure-scroll"><svg viewBox="0 0 520 226" role="img" aria-label="BPB 归一化示意：同一段 10 字节文本被切成 4 个或 2 个 token，平均 token 损失不同，但按字节归一后相同" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">同一段 10 字节文本，两种分词粒度</text><text x="112" y="58" fill="var(--muted)" font-size="11" text-anchor="end">字节</text><rect x="120" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="134" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">A</text><rect x="150" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="164" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">·</text><rect x="180" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="194" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">t</text><rect x="210" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="224" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">e</text><rect x="240" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="254" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">d</text><rect x="270" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="284" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">d</text><rect x="300" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="314" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">y</text><rect x="330" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="344" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">·</text><rect x="360" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="374" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">b</text><rect x="390" y="40" width="28" height="26" rx="3" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="404" y="58" fill="var(--ink)" font-size="10.5" text-anchor="middle">e</text><text x="112" y="94" fill="var(--muted)" font-size="11" text-anchor="end">4 token</text><rect x="120" y="78" width="58" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="149" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">A</text><rect x="180" y="78" width="88" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="224" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">ted</text><rect x="270" y="78" width="88" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="314" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">dy</text><rect x="360" y="78" width="58" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="389" y="94" fill="var(--ink)" font-size="10.5" text-anchor="middle">be</text><text x="112" y="128" fill="var(--muted)" font-size="11" text-anchor="end">2 token</text><rect x="120" y="112" width="148" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="194" y="128" fill="var(--ink)" font-size="10.5" text-anchor="middle">A ted</text><rect x="270" y="112" width="148" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="344" y="128" fill="var(--ink)" font-size="10.5" text-anchor="middle">dy be</text><text x="20" y="162" fill="var(--muted)" font-size="10.5">细分词：平均 2.9957 / 4 = 0.7489 nats/token</text><text x="20" y="182" fill="var(--muted)" font-size="10.5">粗分词：平均 2.9957 / 2 = 1.4979 nats/token</text><text x="260" y="212" fill="var(--accent)" font-size="11" text-anchor="middle" font-weight="600">除以同样的 10 bytes 与 ln2 → 两者都是 0.4322 bits/byte</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：同一段文本、两种分词粒度，按字节归一后可比</p>

若上例覆盖 10 bytes：`BPB≈0.7489×4/10/ln2≈0.4322 bits/byte`。

若另一个 tokenizer 用 2 个 token 表示同样文本，且整段负对数似然恰好也是 2.9957：它的平均 token 损失是 1.4979，但 BPB 仍约 0.4322。这里特意固定整段似然，只展示归一化差异。

<!-- lab:l3-bpb-normalize -->

**为什么除以 ln 2：** 交叉熵的单位是 nats（自然对数）。换成以 2 为底的对数再除以 ln2 就得到 bits，所以 BPB 可以读成"平均用多少 bit 表示这段文本的每个字节"。这是一个与压缩相关的量，不是模型文件大小。

**边界：** BPB 统一计量单位，不让模型分布、语料预处理、UTF-8 字节口径或评测边界自动相同。它也不是"每个 token 真正占多少存储位"的直接实测。

## 7. 什么时候算哪些位置？

padding 等位置通常不参与训练目标，平均分母是有效计分数。文档边界、BOS/EOS 和跨文档注意力是否隔离，取决于训练设置。

下一节会讨论语料怎样拼接或装箱、跨文档注意力是否隔离；SFT 则进一步规定回答部分的 loss mask，详见 [SFT](l3-sft.html)。

## 理解检查

<details><summary>把整句放进训练输入，是不是每个位置都能看到未来？</summary><p>不是。因果掩码限制每个位置的可见范围，目标通过错开一位构造。并行的是不同位置的计算，不是取消因果条件。</p></details>
<details><summary>为什么模型 A 的 CE/token 更低，不一定更会压缩同一文本？</summary><p>tokenizer 的粒度不同会改变分母。应控制数据与评分口径，再看整段负对数似然或按字节归一化指标。</p></details>
<details><summary>损失只是一个数，为什么能让不同候选朝不同方向更新？</summary><p>因为反向传播给出的是对每个 logit 的偏导 p−onehot：正确 token 被抬高，其余按各自概率被压低。标量损失与逐项梯度并不矛盾。</p></details>
<details><summary>Teacher forcing 的代价是什么？</summary><p>训练永远看到正确前缀，推理看到的是模型自己生成的前缀。这个分布差异是 exposure bias 相关讨论的起点，采样式训练只是缓解手段之一。</p></details>

来源：PDF 第 8–22 页；第 21、22 页公式已视觉核对。softmax、概率、梯度、字节与分词对比为教学构造，不是真实模型测量。
