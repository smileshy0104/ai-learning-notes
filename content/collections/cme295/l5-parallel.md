---
slug: l5-parallel
title: 模型并行：TP、PP、CP 与 EP 分别切哪里？
collection: cme295
lecture: 5
description: 用五维切分总览图与流水线 Bubble 示意图，配 FFN 分块手算，一次分清 DP、TP、PP、CP、EP 的分工与通信代价。
order: 60
kind: lesson
status: published
tags: [TP, PP, CP, EP, Distributed training]
---

## 1. 先用一张图分清“五维并行”

PDF 第 75–88 页。如果单靠数据并行（DP）仍装不下模型或超长上下文，就需要把**模型计算本身**拆到多张卡上协同完成。业界常把数据并行与四种模型并行合称 **5D Parallelism（五维并行）**——它们不是“谁比谁高级”的排名，而是沿着五个完全不同的维度下刀：

<div class="l5-figure-scroll"><svg viewBox="0 0 600 165" role="img" aria-label="五维并行切分总览：DP 切样本批次，TP 切层内矩阵宽度，PP 切模型层数阶段，CP 切长序列位置，EP 切 MoE 专家网络" style="width:100%;max-width:600px"><text x="300" y="22" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">五维并行（5D Parallelism）：每一维分别切哪一刀？</text><rect x="12" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="66" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">DP</text><text x="66" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">切数据批次</text><text x="66" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">每卡算不同样本</text><text x="66" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">步末同步梯度</text><text x="66" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">（可配 ZeRO）</text><rect x="129" y="38" width="108" height="108" rx="8" fill="var(--selected)" stroke="var(--accent)"/><text x="183" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">TP</text><text x="183" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">切单层宽度</text><text x="183" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">拆矩阵与注意力头</text><text x="183" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">每层内频繁通信</text><text x="183" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">需高速机内互联</text><rect x="246" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="300" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">PP</text><text x="300" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">切模型深度</text><text x="300" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">不同层放不同卡</text><text x="300" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">卡间传激活/梯度</text><text x="300" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">需缓解 Bubble</text><rect x="363" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="417" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">CP</text><text x="417" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">切序列长度</text><text x="417" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">超长文本分段放</text><text x="417" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">轮流交换 K/V</text><text x="417" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">用在线法合并</text><rect x="480" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="534" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">EP</text><text x="534" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">切 MoE 专家</text><text x="534" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">各专家放不同卡</text><text x="534" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">Token 路由分发</text><text x="534" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">怕负载不均</text></svg></div>
<p class="l5-figure-caption">图 1 · 五维并行（DP / TP / PP / CP / EP）分工总览（教学示意，对应 PDF 第 75–88 页）。</p>

## 2. Tensor Parallelism（TP）：把同一层的矩阵拆开合算

**生活类比**：要算一张巨型财务总表，两个人每人算一半列，最后把各自的小计加起来。

来看 Transformer 里一个两层 FFN：`X` 为 `T × d`，第一层权重 `A` 为 `d × f`，第二层权重 `B` 为 `f × d`：

```text
原计算：Y = GELU(XA)，Z = YB
巧妙拆法（先列后行）：
  A = [A₁  A₂]     沿列切两半，每卡拿 d × (f/2)
  B = [B₁; B₂]     沿行切两半，每卡拿 (f/2) × d
  卡 0 算 GELU(XA₁)B₁，卡 1 算 GELU(XA₂)B₂
  最后相加：Z = GELU(XA₁)B₁ + GELU(XA₂)B₂
```

为什么“第一层按列切、第二层按行切”如此巧妙？因为 `GELU` 是**逐元素**作用的！第一层按列切开后，两张卡各自算出的隐藏通道互不交叉，直接在各自卡上做 `GELU` 即可，**中间不需要通信**；直到乘完 `B₁`、`B₂` 后，才只需做**一次** All-Reduce 求和！反之，如果第一层乱按行切，就无法把非线性 `GELU` 直接越过矩阵求和。

### 迷你代数验证

设 `X = [1, 2]`、`A` 为 2×2 单位矩阵、`B = [[1, 2], [3, 4]]`（暂用恒等激活代替 `GELU` 方便手算）：

- 直接算：`XB = [1×1 + 2×3, 1×2 + 2×4] = [7, 10]`。
- TP 拆两卡：卡 0 用 `A` 第 1 列得 `[1]`，乘 `B` 第 1 行 `[1, 2]` 得 `[1, 2]`；卡 1 用 `A` 第 2 列得 `[2]`，乘 `B` 第 2 行 `[3, 4]` 得 `[6, 8]`；两卡相加 `[1, 2] + [6, 8] = [7, 10]`，完全一致！（此处仅验分块代数，非完整 FFN 输出。）

多头自注意力同理：把不同注意力头分到不同卡上各自算完，再经输出投影求和。因为**每一层内部**都有通信，TP 极度依赖卡间高速互联（通常放在同一台机器的 NVLink 内部）。

## 3. Pipeline Parallelism（PP）：把层串成工厂流水线

**生活类比**：汽车装配线——1 号工位装底盘（前几层），2 号工位装车身（中间层），3 号工位喷漆（后几层）。

PP 把不同层放到不同 GPU：前向时把激活一层层往后传，反向时把梯度一层层往前传，每张卡还要留着自己的前向激活等反向回来用。

痛点在于 **Bubble（气泡 / 空闲等待）**：如果一整条流水线一次只送 `1` 个 microbatch，1 号卡算完就得干坐着等 2、3、4 号卡算完前向和反向才轮到自己，大量算力白白空转！解决办法是把一个大 batch 切成多个小 **microbatch** 接连送进流水线，把空闲时间槽填满。

<div class="l5-figure-scroll"><svg viewBox="0 0 600 205" role="img" aria-label="流水线并行 Bubble 对比：p=4 个阶段时，m=1 个 microbatch 仅有 25% 利用率（大量空闲气泡），m=4 时前向流水需要 7 个时间槽，利用率提升到约 57.14%" style="width:100%;max-width:600px"><text x="16" y="20" fill="var(--ink)" font-size="12" font-weight="700">简化仅前向流水线（p = 4 阶段）：m = 1 vs m = 4 的时间槽对比</text><text x="16" y="42" fill="var(--muted)" font-size="11" font-weight="600">m = 1（4 槽仅用 4/16 = 25%，其余全是空闲气泡）</text><text x="16" y="66" fill="var(--ink)" font-size="10">GPU 0</text><rect x="64" y="52" width="44" height="20" rx="4" fill="var(--accent)"/><text x="86" y="66" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><rect x="112" y="52" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="160" y="52" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="208" y="52" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><text x="16" y="92" fill="var(--ink)" font-size="10">GPU 1</text><rect x="64" y="78" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="112" y="78" width="44" height="20" rx="4" fill="var(--accent)"/><text x="134" y="92" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><rect x="160" y="78" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="208" y="78" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><text x="16" y="118" fill="var(--ink)" font-size="10">GPU 2</text><rect x="64" y="104" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="112" y="104" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="160" y="104" width="44" height="20" rx="4" fill="var(--accent)"/><text x="182" y="118" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><rect x="208" y="104" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><text x="16" y="144" fill="var(--ink)" font-size="10">GPU 3</text><rect x="64" y="130" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="112" y="130" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="160" y="130" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="208" y="130" width="44" height="20" rx="4" fill="var(--accent)"/><text x="230" y="144" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><text x="290" y="42" fill="var(--accent)" font-size="11" font-weight="600">m = 4（7 槽用 16/28 ≈ 57.14%，气泡明显缩窄）</text><rect x="290" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="309" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="331" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="350" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="372" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="391" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="413" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><rect x="454" y="52" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="495" y="52" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="536" y="52" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="290" y="78" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="331" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="350" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="372" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="391" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="413" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="454" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="473" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><rect x="495" y="78" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="536" y="78" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="290" y="104" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="331" y="104" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="372" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="391" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="413" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="454" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="473" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="495" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="514" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><rect x="536" y="104" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="290" y="130" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="331" y="130" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="372" y="130" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="413" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="454" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="473" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="495" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="514" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="536" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="555" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><text x="300" y="176" fill="var(--muted)" font-size="10" text-anchor="middle">实心格 = 正在计算，虚线格 = 空闲等待（Bubble）；增加 microbatch 数 m 可把启动与收尾空闲摊薄</text><text x="300" y="194" fill="var(--muted)" font-size="10" text-anchor="middle">理想仅前向模型：利用率 = m / (m + p − 1)，p = 4 时 m = 16 可达 84.21%</text></svg></div>
<p class="l5-figure-caption">图 2 · 流水线并行（PP）的空闲气泡示意（教学简化仅前向模型，对应 PDF 第 77–78 页）。</p>

按这个简化前向模型：若有 `p` 个耗时相等的阶段、`m` 个 microbatch，总耗时 `m + p − 1` 个时间槽，理论利用率为 `m / (m + p − 1)`。当 `p = 4` 时：`m = 1` 只有 `25%`，`m = 4` 升到约 `57.14%`，`m = 16` 可达约 `84.21%`。注意这是理想仅前向模型，真实训练还需管理反向调度（如 1F1B）、激活显存和各阶段负载均衡。

## 4. Context Parallelism（CP）：把同一篇超长文章分段接力

**生活类比**：一本十万字的书单卡装不下，拆成两半交给卡 A 和卡 B。每人固定拿着自己那一半的 Query（问题），再把各自的 K/V 卡片打包轮流传给邻居看一遍。

两块时（典型如 Ring Attention）：
1. 第 1 轮：卡 A 用 `Q_A` 算 `K_A / V_A`，卡 B 用 `Q_B` 算 `K_B / V_B`。
2. 交换 K/V 块。
3. 第 2 轮：卡 A 用 `Q_A` 算 `K_B / V_B`，卡 B 用 `Q_B` 算 `K_A / V_A`。

**关键易错点**：拿到两轮输出后，**绝对不能各算一次 Softmax 然后直接求平均！** 因为两块的分母（指数和）与最大值完全不同，必须借用前文 FlashAttention 的**在线 Softmax 重缩放统计**来精确合并。同时因果 mask 依然生效：靠前的位置绝不能因为收到了后面的 K/V 就偷看未来。CP 只是分摊超长序列的显存与计算，并不把长文切成互不相关的独立样本，也不消除密集注意力的总算术量。

## 5. Expert Parallelism（EP）：Token 按专长去找专家

**生活类比**：大型医院分诊台——挂号（Router）决定每位病人（Token）该去内科还是外科，不必把所有科室搬到一间诊室。

在混合专家模型（MoE）里，不同专家的 FFN 权重分别放在不同 GPU 上。注意力层算完后，Router 为每个 token 挑出目标专家，通过 **All-to-All Dispatch** 把 token 发送到对应专家所在的卡上算 FFN，算完再 **Combine** 送回原逻辑位置。

共享注意力部分仍可叠加其他并行策略。EP 常见的痛点是**热点与负载不均**（如果太多 token 涌向同一张卡上的热门专家，其他卡就得干等）以及跨卡 All-to-All 通信。因此面对 MoE 模型，单看“总参数量”既推不出每步实际激活参数，也推不出真实吞吐。

## 6. 五维并行怎样组合？卡数是相乘不是相加

教学组网算例：当 `DP = 2`、`TP = 2`、`PP = 2` 且三轴独立时，需要的总 GPU 数是 **`2 × 2 × 2 = 8` 张**，而不是 `2 + 2 + 2 = 6` 张！如果系统再叠加 EP 或 CP，要看它们是否复用了现有通信组，不能机械地把所有维度无条件再乘一遍。

为什么不能无限加卡、无限并行？因为卡越多，单卡分到的计算越碎、利用率越低，流水线失衡与跨卡通信等待也会急剧放大。评估训练成本时，要看完成整个任务消耗的**总 GPU 小时数**（租卡按卡×小时收费），而不是只看单步墙钟时间变短了多少。

## 理解检查

<details><summary>把不同的注意力头分到不同 GPU，和把不同的层分到不同 GPU，本质区别是什么？</summary><p>前者是层内的张量并行（TP），每层内部都需要汇总结果，对卡间互联带宽要求极高；后者是跨层的流水线并行（PP），卡间只传层边界的激活与梯度，但要面对流水线气泡问题。</p></details>
<details><summary>Context Parallelism（CP）里，各块算完局部注意力输出后，能直接求平均得到最终输出吗？</summary><p>不可以。各块局部 Softmax 的最大值和分母之和都不同，必须像在线 Softmax 那样保存并重缩放合并最大得分、分母与分子统计，才能恢复精确的全局注意力。</p></details>

来源：PDF 第 75–88 页；矩阵分块手算、五维总览与理想流水线气泡模型为教学补充。
