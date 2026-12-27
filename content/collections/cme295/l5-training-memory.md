---
slug: l5-training-memory
title: 训练内存：权重之外还要存什么？
collection: cme295
lecture: 5
description: 按初始化、前向、反向和更新四步拆解训练显存，配混合精度 Adam 显存占比图，理解为何训练远不止权重大小。
order: 40
kind: lesson
status: published
tags: [Training memory, Adam, Activations]
---

## 1. 为什么 200 GB 权重，单卡 200 GB 根本训不动？

PDF 第 64–70 页。哪怕有了 FlashAttention，单卡依然经常在训练时直接 OOM（Out of Memory，显存溢出）。原因很简单：**推理只需要拿着权重做前向，而训练还要边算、边记笔记、边改权重**。

沿着一次标准训练循环走一遍，就能看清显存里同时驻留了哪四类东西：

| 训练阶段 | 新进驻的主要存储 | 体积主要跟什么有关 |
| --- | --- | --- |
| 1. 初始化 | **模型权重**（Parameters） | 参数总数 P、数据类型 |
| 2. 前向传播 | **激活值**（Activations）与算 loss 所需中间量 | 层数、隐藏维度、batch 大小、序列长度 |
| 3. 反向传播 | **梯度**（Gradients）与算子临时空间 | 参数规模、计算图与 kernel 实现 |
| 4. 参数更新 | **优化器状态**（Optimizer states） | 优化器算法（如 Adam）与状态精度 |

FlashAttention 砍掉了注意力里巨大的 `n × n` 中间表，但它**不会**自动消掉 FFN 的激活值，更不会消掉梯度和优化器状态。

## 2. Adam 为什么还要多存两大块数组？

如果只用最朴素的随机梯度下降（SGD），算出梯度直接减掉就行。但现代大模型普遍使用 **Adam / AdamW** 变体，它为了给每个参数自适应调整更新方向和步幅，必须记住两份“历史档案”：

- **一阶矩 `m`（动量 / 方向惯性）**：记录这个参数过去梯度的指数滑动平均，避免每次更新左右乱晃。
- **二阶矩 `v`（波动尺度）**：记录过去梯度平方的滑动平均，梯度起伏大的参数步子迈小点，起伏小的迈大点。

```text
m_t = β₁ m_{t−1} + (1 − β₁) g_t
v_t = β₂ v_{t−1} + (1 − β₂) g_t²
θ   ← θ − η · m̂_t / (√v̂_t + ε)
```

关键直觉：**`m` 和 `v` 不是两个标量数字，而是和全部权重 `θ` 形状完全一样的数组！** 如果模型展平后有 `P` 个参数，`m` 就有 `P` 个数，`v` 也有 `P` 个数。公式里的 `m̂`、`v̂` 是偏差修正后的统计（课件简图可能省略），AdamW 还会加上解耦权重衰减。

## 3. 一笔清晰可核对的混合精度预算（16 bytes / 参数）

为了省显存又保住训练数值稳定，混合精度训练常在 BF16 下做前向和反向，在 FP32（4 bytes）下维护主权重与 Adam 状态。下面给出一个**明确声明假设的教学预算**：

- **BF16 权重**：2 bytes（占 12.5%）
- **BF16 梯度**：2 bytes（占 12.5%）
- **FP32 主权重（Master weights）**：4 bytes（占 25%，防止小步更新在低精度下被直接舍入吞掉）
- **FP32 优化器状态 `m` 与 `v`**：各 4 bytes，合计 8 bytes（占 50%）

<div class="l5-figure-scroll"><svg viewBox="0 0 600 185" role="img" aria-label="每参数 16 bytes 训练状态占比示意：BF16 权重 2 B 占 12.5%，BF16 梯度 2 B 占 12.5%，FP32 主权重 4 B 占 25%，FP32 Adam m 和 v 合计 8 B 占 50%，右侧独立标注激活值随 batch 和长度变化" style="width:100%;max-width:600px"><text x="16" y="24" fill="var(--ink)" font-size="12" font-weight="700">静态训练状态（教学混合精度假设：共 16 bytes / 参数）</text><rect x="16" y="38" width="54" height="52" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="43" y="61" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">权重</text><text x="43" y="78" fill="var(--muted)" font-size="10" text-anchor="middle">2 B</text><rect x="74" y="38" width="54" height="52" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="101" y="61" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">梯度</text><text x="101" y="78" fill="var(--muted)" font-size="10" text-anchor="middle">2 B</text><rect x="132" y="38" width="108" height="52" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="186" y="61" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">FP32 主权重</text><text x="186" y="78" fill="var(--accent)" font-size="10" text-anchor="middle">4 B（25%）</text><rect x="244" y="38" width="216" height="52" rx="6" fill="var(--accent)" stroke="var(--accent)"/><text x="352" y="61" fill="var(--on-accent)" font-size="12" font-weight="700" text-anchor="middle">FP32 Adam 状态 m + v</text><text x="352" y="78" fill="var(--on-accent)" font-size="10" text-anchor="middle">8 B（50%，占了一半！）</text><text x="43" y="108" fill="var(--muted)" font-size="10" text-anchor="middle">12.5%</text><text x="101" y="108" fill="var(--muted)" font-size="10" text-anchor="middle">12.5%</text><text x="294" y="108" fill="var(--accent)" font-size="10" font-weight="600" text-anchor="middle">← 这 12 B（75%）常归入优化器相关状态 →</text><rect x="472" y="38" width="112" height="52" rx="6" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="528" y="60" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">+ 激活值</text><text x="528" y="77" fill="var(--muted)" font-size="10" text-anchor="middle">随 B、T 动态变</text><text x="300" y="140" fill="var(--ink)" font-size="11" text-anchor="middle">1B 参数 → 16 GB 静态状态 ｜ 100B 参数 → 1600 GB = 1.6 TB 静态状态（不含激活）</text><text x="300" y="162" fill="var(--muted)" font-size="10" text-anchor="middle">注：不同框架的精度策略各异，16 bytes 是常见教学假设，并非所有训练器的固定常数</text></svg></div>
<p class="l5-figure-caption">图 1 · 混合精度 Adam 每参数 16 bytes 训练状态分解与动态激活区（教学示意）。</p>

```text
每参数训练状态：2 + 2 + 4 + 8 = 16 bytes（纯权重 2 bytes 的 8 倍！）
P = 1 × 10^9   → 16 GB
P = 100 × 10^9 → 1600 GB = 1.6 TB
```

一眼就能看出为什么“模型权重才 200 GB，却要准备超过 1.6 TB 显存”——**光优化器相关状态（12 bytes）就占了静态训练状态的 75%**。也要牢记边界：不同训练框架可能不存 FP32 主权重，或用 FP32 存梯度，因此 **16 bytes 不是所有训练的普遍常数**，算账前一定要先写清假设。

## 4. 激活值为什么跟 batch 和序列长度挂钩？

上面算的 16 bytes 只取决于参数量 `P`，跟一次喂几条句子无关。但前向传播时，为了在反向传播里套用链式法则算梯度，模型必须留下各层的中间输出（激活值）。

一个形状为 `B × T × d` 的 BF16 隐藏状态张量，占 `2BTd` bytes。代入 `B = 2`（batch 大小）、`T = 4096`（序列长度）、`d = 4096`（隐藏维度）：

```text
2 × 2 × 4096 × 4096 = 67,108,864 bytes = 64 MiB
```

这还只是**一层里的一个张量**！真实 Transformer 每层会有多个需要留存的张量（注意力、FFN、归一化等），不能机械地把 64 MiB 乘以层数当精确峰值；重计算（activation checkpointing）、算子融合、张量生命周期和并行方式都会改变同一时刻驻留的总量。

减小 microbatch、开启激活重计算、做状态分片或模型并行都能压低某类显存，但各自会换来额外计算、通信或吞吐代价。

## 5. 梯度累积：小托盘分四趟端八份菜

如果显卡一次前向/反向只能塞下 `2` 条样本（microbatch = 2），但算法上希望每次更新都看 `8` 条样本才稳，怎么办？

可以把“攒梯度”和“改权重”拆开：**连续跑 4 次 microbatch = 2 的前向与反向，把梯度累加起来（注意 loss 缩放要一致），第 4 趟跑完才调用一次优化器更新权重**。效果相当于一次处理了 `2 × 4 = 8` 条样本；如果再配上 `2` 张数据并行卡，全局有效 batch 就是 `2 × 4 × 2 = 16`。

边界提醒：梯度累积主要压缩的是**单次前向的激活显存**，**并不会**省掉权重、梯度和优化器状态；而且在有 Dropout、BatchNorm 或浮点求和顺序差异时，它也不保证与一次性大 batch 在数值上逐位相同。

## 理解检查

<details><summary>Adam 里的 m 和 v 只是两个标量数字吗？</summary><p>不是。每个参数都有自己独立的一阶矩和二阶矩，因此 m、v 都是和全体模型参数一样大的数组。</p></details>
<details><summary>开启 activation checkpointing（激活重计算）能直接把 Adam 状态省掉吗？</summary><p>不能。激活重计算压的是前向传播留给反向的中间激活；优化器状态必须靠 ZeRO 分片、低精度优化器或更换算法来缩减。</p></details>

来源：PDF 第 63–70 页；16 bytes 混合精度预算、隐藏状态与梯度累积算例为教学补充，非特定框架的实际显存测量。
