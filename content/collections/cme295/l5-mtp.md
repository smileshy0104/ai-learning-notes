---
slug: l5-mtp
title: 蒸馏与 MTP：让草稿更便宜、更接近目标
collection: cme295
lecture: 5
description: 用知识蒸馏连接推测解码，配“独立草稿 vs 共享主干 MTP”对比示意图，讲清多头预测与自回归联合分布的边界。
order: 110
kind: lesson
status: published
tags: [Distillation, MTP, Multi-token prediction]
---

## 1. 好草稿不只看“小”，还要看“像不像目标模型”

PDF 第 147–149 页。上一篇看到，如果草稿模型虽然跑得快、却总是猜不中大模型的想法，频繁被拒绝反而会白做功、拖慢整体速度。

怎么让小草稿模型的分布 `D` 尽量贴近目标大模型 `T`？课件自然引出了**知识蒸馏（Knowledge Distillation，如 DistillSpec）**：让大模型当“老师”，在给定前缀上提供下一 token 的软概率分布 `T`，让小草稿当“学生”去拟合它。固定前缀时常用前向 KL 散度：

```text
KL(T ∥ D) = Σ_i T_i ln(T_i / D_i)
```

因为老师模型冻结不动，它的熵对学生参数是常数，所以**最小化 `KL(T ∥ D)` 等价于最小化以老师软分布为标签的交叉熵**。

特别提醒（对照 [第四讲 OPD](l4-opd.html)）：第四讲的 On-Policy Distillation 讨论的是反向 `KL(学生 ∥ 老师)`，而这里给的是前向 `KL(T ∥ D)`。“蒸馏”并不固定只有一个 KL 方向，也不能只看到 distillation 一词就断言训练前缀是由谁生成的。

## 2. 一组小数字看清：拟合越好，接受率如何提高

设教师目标分布 `T = [0.75, 0.25]`，初始草稿分布 `D = [0.5, 0.5]`：

- **交叉熵**：`−(0.75 ln 0.5 + 0.25 ln 0.5) ≈ 0.693147`
- **前向 KL**：`0.75 ln(0.75 / 0.5) + 0.25 ln(0.25 / 0.5) ≈ 0.130812`
- **推测解码接受率**：`min(0.75, 0.5) + min(0.25, 0.5) = 0.75`

当学生通过蒸馏完全匹配教师（`D = T`）时，`KL` 降到 `0`，接受率升到 `1`！当然，这只是展示优化动机，并不证明训练里 loss 每下降一小步就必然让所有前缀的接受率严格单调上升。同时，温度、训练前缀覆盖范围、草稿结构和硬件速度同样决定最终加速比；蒸馏里的“质量好”首先指**贴近被加速的目标模型**，不等于任务绝对正确。

## 3. MTP（多 Token 预测）：能不能不要第二套模型？

PDF 第 150–151 页。维护一大一小两套模型会增加部署、显存和同步成本。**MTP（Multi-Token Prediction）** 提出另一条路：**让同一个大模型共享主干，只在末端挂出 `k` 个预测头，同时预测未来第 1、第 2、…、第 `k` 个 token！**

<div class="l5-figure-scroll"><svg viewBox="0 0 600 205" role="img" aria-label="独立草稿模型与 MTP 对比：左侧单独运行小 Draft 模型串行起草再由 Target 验证；右侧共享同一主干得到隐藏状态 H，挂出 Head 1、Head 2、Head 3 并行起草未来多步，再由主头路径验证" style="width:100%;max-width:600px"><text x="142" y="22" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">独立 Draft 模型（两套权重）</text><rect x="20" y="42" width="106" height="48" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="73" y="63" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">小 Draft 模型</text><text x="73" y="79" fill="var(--muted)" font-size="10" text-anchor="middle">串行起草 k 步</text><path d="M128 66 H156" stroke="var(--accent)" stroke-width="1.8"/><path d="M150 61 L158 66 L150 71" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="160" y="42" width="110" height="48" rx="7" fill="var(--accent)"/><text x="215" y="63" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">大 Target 模型</text><text x="215" y="79" fill="var(--on-accent)" font-size="10" text-anchor="middle">一次并行验证</text><text x="145" y="122" fill="var(--muted)" font-size="10" text-anchor="middle">需额外维护与蒸馏另一套模型</text><text x="145" y="140" fill="var(--muted)" font-size="10" text-anchor="middle">但草稿推理极轻、结构可独立设计</text><line x1="290" y1="26" x2="290" y2="188" stroke="var(--line)" stroke-dasharray="3 3"/><text x="446" y="22" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">MTP（共享主干 + 多预测头）</text><rect x="308" y="60" width="96" height="66" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="356" y="88" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">共享主干</text><text x="356" y="106" fill="var(--ink)" font-size="10" text-anchor="middle">隐藏状态 H</text><path d="M406 76 L440 52 M406 93 H440 M406 110 L440 134" stroke="var(--accent)" stroke-width="1.6"/><rect x="444" y="38" width="138" height="28" rx="6" fill="var(--accent)"/><text x="513" y="56" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">Head 1 → t+1（主头/验证）</text><rect x="444" y="79" width="138" height="28" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="513" y="97" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Head 2 → t+2（起草）</text><rect x="444" y="120" width="138" height="28" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="513" y="138" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Head 3 → t+3（起草）</text><text x="446" y="176" fill="var(--muted)" font-size="10" text-anchor="middle">额外头并行出草稿，仍需主头验证校正以保持目标分布</text></svg></div>
<p class="l5-figure-caption">图 1 · 独立 Draft 模型与共享主干 MTP 的结构对比（教学示意，对应 PDF 第 148–151 页）。</p>

课件展示的是并列线性头的概念图（真实架构如 DeepSeek-V3 还会使用顺序连接模块等条件化设计）。若共享隐藏状态 `H` 形状为 `B × T × d`，第 `j` 个线性头 `W_j` 形状为 `d × V`，则 `logits_j` 为 `B × T × V`，对应标签向后平移 `j` 个位置：

```text
补充训练结构：L = Σ_j λ_j CE(logits_j, shifted_target_j)
```

不同预测头可以分配不同权重 `λ_j` 与有效位置 mask；序列末尾没有后续标签的位置必须遮掉，更绝不能在推理时把未来真实 token 偷偷喂回输入。

## 4. 关键误区：多个头一起预测 ≠ 正确联合采样

初学者很容易想：“既然 Head 1 预测 `t+1`，Head 2 预测 `t+2`，我直接把两个头的输出拼起来不就一次生成两个词了吗，干嘛还要验证？”

用一句简单的话就能看穿漏洞：假如前缀是 “My teddy bear is”，Head 1 既可能采出 “very”，也可能采出 “not”。在不知道 Head 1 到底采了哪一个词的情况下，Head 2 同时只看前缀去猜第 2 个词，可能会拼出语义矛盾或概率失真的组合！

用概率公式写就是：真正的自回归联合分布必须满足链式法则——第 2 个词以**实际采出的第 1 个词 `y₁`** 为条件：

```text
P(y₁, y₂ | x) = P(y₁ | x) · P(y₂ | x, y₁)
```

独立并行采样各个头，得到的是边际近似，**并不自动等于**原自回归联合分布。因此课件把额外头用作**起草（draft）**，仍由主头路径做**验证与校正**；把多头的 argmax 直接拼在一起，并不是无损加速。

## 5. 和独立 Draft 模型相比有何取舍？

- **优势**：共享主干避免部署和维护第二套独立权重，也省掉一部分重复的前缀特征计算；而且训练阶段加入 MTP 目标本身往往还能让主干学到更长远的表示，不只是为了推理加速。
- **代价**：增加额外预测头的训练与显存开销，推理时的草稿/验证调度也更复杂，真实收益依然需要实测。

课件里说的 “same draft and target model”，指的是“同一个模型内部自起草、自验证”的架构思路，不代表多步预测头的分布天然就等同于普通单步自回归目标。

## 理解检查

<details><summary>既然第二个 head 已经学会预测两步之后的 token，推理时能不能省掉验证直接拼接输出？</summary><p>你可以这样定义一个新生成器，但它不自动保持原自回归模型的联合分布 P(y₁, y₂ | x) = P(y₁ | x) P(y₂ | x, y₁)；若要求严格保持目标分布，仍需要验证与校正。</p></details>
<details><summary>只要蒸馏后的 KL 散度非常小，就能忽略 Draft 模型自身的运行耗时吗？</summary><p>不能。推测解码要获得真实端到端加速，必须同时满足三个条件：草稿足够便宜、接受率足够高、以及验证与 KV 回滚的额外开销可控。</p></details>

来源：PDF 第 147–151 页；交叉熵算例、结构对比图、张量形状与训练 loss 为教学补充，非某一具体 MTP 实现的复刻。
