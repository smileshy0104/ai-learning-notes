---
slug: l5-zero
title: 数据并行与 ZeRO：分数据，也分冗余状态
collection: cme295
lecture: 5
description: 用“四卡各存什么”示意图讲清 DP 梯度同步与 ZeRO-1/2/3 三阶段分片，区分理想长期状态与真实显存峰值。
order: 50
kind: lesson
status: published
tags: [Data parallelism, ZeRO, Sharding]
---

## 1. 数据并行（DP）到底把什么分开？

PDF 第 71–74 页。单张显卡既算得慢又放不下大 batch，最容易想到的多卡办法就是**数据并行（Data Parallelism，DP）**：把一大批训练样本平均拆成几份，每张卡各自负责一份数据，同时跑前向和反向。

但这里有一个新手常见误解：DP **不是**“每张卡各自训出一个不同的小模型，最后把答案拼起来”。同步 DP 中，每张卡都在维护**同一个模型**——每步反向算出各自的局部梯度后，所有卡必须做一次梯度归约（如 All-Reduce 求平均），再拿完全相同的全局梯度去更新权重，保证下一轮开始时每张卡的权重仍然一致。

举个简单手算：两张卡各处理相同数量的有效样本，卡 0 算出局部平均梯度 `[2, 4]`，卡 1 算出 `[4, 0]`，同步平均后全局梯度为 `[3, 2]`。要注意边界：如果两张卡包含的有效 token 数不同、且损失函数按 token 平均，就不能无脑把两张卡的局部平均再除以 2，必须按有效 token 数加权。

## 2. ZeRO 的核心灵感：别每张卡都存一整套重复档案

普通 DP 虽然把数据分摊了，却带来巨大的**显存浪费**：如果用 4 张卡跑同步 DP，每张卡都要各自存一份一模一样的权重、梯度和 Adam 优化器状态。回顾上一篇的 16 bytes 预算——4 张卡一共存了 4 份完全相同的 16 GB，其中 3 份全是冗余！

**ZeRO（Zero Redundancy Optimizer，零冗余优化器）** 的想法非常直观：**既然大家维护的是同一个模型，为什么不把权重、梯度、优化器状态各切一份分摊到不同卡上？平时各管各的 1/D，计算需要用到别的卡那份时再临时借来用？**

课堂上有同学问：“参数都切分到不同卡上了，为什么 ZeRO 仍算数据并行、不算模型并行？”讲师给出的区分标准非常清楚：

- **ZeRO（分片数据并行）**：每张卡依然要针对自己手里的子批数据，**独自走完整个模型的前向和反向**；缺的那部分参数只是临时收集过来算完就释放，核心解决的是**状态冗余与生命周期**。
- **张量并行（TP，模型并行）**：把单层里的矩阵运算拆开，多张卡合力完成**同一条样本**的一层计算。

真实大型训练框架常常把 ZeRO 和 TP、PP 组合使用。

## 3. ZeRO 三阶段分别切了哪一层？

沿用上一篇的明确假设：每参数权重 `2P`、梯度 `2P`、优化器相关状态（FP32 主权重 4P + Adam `m` 与 `v` 8P）共 `12P` bytes。设同一 DP 组内有 `D` 张卡：

| 方案 | 切分了什么？ | 每卡理想长期状态 | P = 1B, D = 4 时每卡 |
| --- | --- | --- | --- |
| 普通 DP | 都不切（全复制） | `2P + 2P + 12P` | 16 GB |
| ZeRO-1 | 只切优化器状态（最胖的一块） | `2P + 2P + 12P / D` | 7 GB |
| ZeRO-2 | 切优化器状态 + 梯度 | `2P + (2P + 12P) / D` | 5.5 GB |
| ZeRO-3 | 优化器 + 梯度 + 权重全切 | `(2P + 2P + 12P) / D` | 4 GB |

<div class="l5-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="4 张 GPU 在普通 DP、ZeRO-1、ZeRO-2、ZeRO-3 下的每卡长期状态对比：从每卡 16 GB 依次降到 7 GB、5.5 GB 和 4 GB" style="width:100%;max-width:600px"><text x="16" y="22" fill="var(--ink)" font-size="12" font-weight="700">1B 参数、4 卡（D = 4）下，每张 GPU 长期保存的状态对比</text><text x="16" y="54" fill="var(--ink)" font-size="11" font-weight="700">普通 DP</text><rect x="92" y="38" width="44" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="114" y="54" fill="var(--ink)" font-size="10" text-anchor="middle">W 2</text><rect x="140" y="38" width="44" height="24" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="162" y="54" fill="var(--ink)" font-size="10" text-anchor="middle">G 2</text><rect x="188" y="38" width="264" height="24" rx="4" fill="var(--accent)"/><text x="320" y="54" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">优化器相关状态 12 GB（4 卡全复制）</text><text x="466" y="54" fill="var(--ink)" font-size="11" font-weight="700">16 GB / 卡</text><text x="16" y="96" fill="var(--ink)" font-size="11" font-weight="700">ZeRO-1</text><rect x="92" y="80" width="44" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="114" y="96" fill="var(--ink)" font-size="10" text-anchor="middle">W 2</text><rect x="140" y="80" width="44" height="24" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="162" y="96" fill="var(--ink)" font-size="10" text-anchor="middle">G 2</text><rect x="188" y="80" width="66" height="24" rx="4" fill="var(--accent)"/><text x="221" y="96" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">Opt 3</text><rect x="258" y="80" width="194" height="24" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="355" y="96" fill="var(--muted)" font-size="10" text-anchor="middle">其余 3/4 优化器由另 3 卡保管</text><text x="466" y="96" fill="var(--ink)" font-size="11" font-weight="700">7 GB / 卡</text><text x="16" y="138" fill="var(--ink)" font-size="11" font-weight="700">ZeRO-2</text><rect x="92" y="122" width="44" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="114" y="138" fill="var(--ink)" font-size="10" text-anchor="middle">W 2</text><rect x="140" y="122" width="16" height="24" rx="4" fill="var(--selected)" stroke="var(--accent)"/><rect x="160" y="122" width="66" height="24" rx="4" fill="var(--accent)"/><text x="193" y="138" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">Opt 3</text><rect x="230" y="122" width="222" height="24" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="341" y="138" fill="var(--muted)" font-size="10" text-anchor="middle">梯度仅留 0.5 GB，其余交回所属卡</text><text x="466" y="138" fill="var(--ink)" font-size="11" font-weight="700">5.5 GB / 卡</text><text x="16" y="180" fill="var(--accent)" font-size="11" font-weight="700">ZeRO-3</text><rect x="92" y="164" width="16" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="112" y="164" width="16" height="24" rx="4" fill="var(--selected)" stroke="var(--accent)"/><rect x="132" y="164" width="66" height="24" rx="4" fill="var(--accent)"/><text x="165" y="180" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">Opt 3</text><rect x="202" y="164" width="250" height="24" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="327" y="180" fill="var(--muted)" font-size="10" text-anchor="middle">W(0.5)+G(0.5)+Opt(3)；算某层时临时 all-gather</text><text x="466" y="180" fill="var(--accent)" font-size="11" font-weight="700">4 GB / 卡</text><text x="300" y="210" fill="var(--muted)" font-size="10" text-anchor="middle">W = 权重，G = 梯度，Opt = 优化器相关状态（单位 GB）；图中仅为长期静态状态，不含激活与通信峰值</text></svg></div>
<p class="l5-figure-caption">图 1 · 普通 DP 与 ZeRO-1/2/3 每卡长期状态对比（教学示意，对应 PDF 第 71–74 页）。</p>

点击下面实验里的四个阶段，感受光切掉优化器状态（ZeRO-1）为何就能立竿见影地从 16 GB 砍掉一半多：

<!-- lab:l5-zero -->

切记一个阅读误区：看到 ZeRO-3 算出 **4 GB**，绝不要误读成“整个集群总共只需要 4 GB”。四张卡合起来的理想静态总量依然是 `4 × 4 = 16 GB`，ZeRO 只是消灭了“每卡重复存四份”的冗余。

## 4. 为什么表里的 4 GB 不是真实显存峰值？

表格里的数字只算了“平时静态挂在卡上的状态”。真正跑起来时，显存里还会多出好几笔动态开销：

- **前向激活值**：每张卡各自处理自己的子批，激活照样要存或重算。
- **临时收集的完整层参数**：ZeRO-3 算到第 L 层时，需要通过 **All-Gather** 把其他卡保管的第 L 层权重临时拼齐，算完再释放；反向传播后通过 **Reduce-Scatter** 把每块梯度规约并只留给负责更新它的那张卡。
- **通信 bucket、预取缓存与算子工作区**：为了边算边传（隐藏通信耗时），框架通常会提前预取下一层的参数分片。

所以，ZeRO-3 既不是“任何时刻本卡都只接触四分之一参数”，也不代表“把卡数 D 无限加大，单卡显存就能无限趋近于 0”。

## 5. 省显存的代价：没有免费午餐

分片越彻底，跨卡通信、同步和调度就越频繁。当卡间互联带宽较慢时，频繁 all-gather 参数会拖慢训练吞吐。但正如课堂所说：当模型在单卡上根本放不下时，面对的是<strong>“完全跑不起来”和“多花点通信让它跑起来”</strong>的选择——能运行本身就是第一优先级。

而且 DP/ZeRO、TP、PP 并不是四个互斥的单选按钮。实际集群通常在节点内高速互联（如 NVLink）上跑 TP，跨节点用 DP + ZeRO 或 PP，具体组合要依据模型规模、集群拓扑和实测吞吐决定。

## 理解检查

<details><summary>ZeRO-1 会把模型权重也切成每卡一份吗？</summary><p>不会。ZeRO-1 只切分占显存大头的优化器状态；连梯度一起切是 ZeRO-2；连权重也长期分片（用时临时收集）才是 ZeRO-3。</p></details>
<details><summary>ZeRO-3 在 1B 参数 4 卡算例里得出每卡 4 GB，能说明 4 GB 显卡就能跑这个训练吗？</summary><p>不能。4 GB 只是理想化的长期静态状态，完全没有计入激活值、临时 all-gather 的完整层参数、通信 bucket 和算子工作区等峰值开销。</p></details>

来源：PDF 第 71–74 页及课堂 ZeRO 问答；16 GB 状态预算与梯度向量为教学构造。
