---
slug: l5-hardware
title: GPU 与单位：算得快，不代表搬得快
collection: cme295
lecture: 5
description: 用厨师备菜与路程/时速类比区分 FLOPs、FLOP/s、容量与带宽，配 GPU 内存层级示意图，建立系统直觉。
order: 20
kind: lesson
status: published
tags: [GPU, FLOPs, HBM, SRAM]
---

## 1. 为什么大模型离不开 GPU？

PDF 第 3–12 页。打开一个 Decoder Transformer，核心就是两类层反复堆叠：带掩码的多头自注意力（Masked Multi-Head Attention）和前馈网络（FFN）。追到底层，这两类层的主体运算都是**海量矩阵乘法**。

矩阵乘法有一个天然优势：输出矩阵里的每一个格子，都是“左边一行 × 右边一列”的点积，彼此**互不依赖**，可以成千上万个格子同时算。CPU 像少数几位经验丰富的全能专家，擅长复杂逻辑；GPU 则像拥有成千上万名并行助手的工厂，还配备了专门做矩阵乘加的硬件单元（如 Tensor Core），因此非常适合这类大规模并行计算。

不过要注意，真实模型并不只有矩阵乘法——归一化（LayerNorm / RMSNorm）、显存搬运、跨卡通信和采样都会消耗时间，不能只盯着矩阵算力看。

### 小手算：一次矩阵乘法到底算了多少次？

设矩阵 A 为 `2 × 3`、B 为 `3 × 2`，乘积 C = AB 为 `2 × 2`。输出有 4 个格子，每个格子都要做长度 3 的点积（3 次乘法 + 2 次加法）：

- **精确标量计数**：`4 × (3 + 2) = 20` 次运算。
- **工程常用估算**：对于 `m × k` 乘 `k × n`，常直接写成约 `2mnk` FLOPs（因为每个元素有 `k` 次乘加，硬件的 FMA 乘加融合指令通常按 2 FLOPs 计，忽略少 1 次加法的边界项），这里就是 `2 × 2 × 2 × 3 = 24` FLOPs。

不同文章可能用精确计数或 `2mnk` 近似，做对比时一定要说明口径。

## 2. 四个硬件指标千万别混

看 GPU 参数表时，最常见的误区是把“工作量”和“速度”混成一回事，或者把“容量”和“带宽”混成一回事。可以用开车送货来类比：

| 指标 | 常用单位 | 开车类比 | 回答什么问题 |
| --- | --- | --- | --- |
| 运算量（Compute work） | FLOPs（小写 s） | 全程一共多少公里 | 这个任务总共要做多少次浮点运算 |
| 算力／计算吞吐（Throughput） | FLOP/s（或大写 FLOPS） | 车最高时速多少 | 硬件每秒最多／实际能完成多少运算 |
| 内存容量（Capacity） | bytes、GB、GiB | 货仓一共能装多少吨 | 显存里同时能放下多少数据 |
| 内存带宽（Bandwidth） | bytes/s、GB/s、TB/s | 装卸口每秒能搬多少吨 | 每秒能从显存搬运多少数据给计算单元 |

小写 `s` 的 `FLOPs`（复数，表示次数）和大写 `S` 的 `FLOPS`（per Second，表示每秒次数）极易写混，笔记中用 `FLOP/s` 表示速度最不易歧义。另外，厂商标称的峰值 TFLOP/s 高度依赖数据精度（FP32 / BF16 / FP8）以及是否开启稀疏加速，**绝不能把一个峰值数字直接当成所有算子的实际速度**。

## 3. 参数多大，权重至少占多少显存？

先做一道课件里的“餐巾纸估算”（PDF 第 9 页）：假设模型有 `100 billion`（1000 亿）个参数，每个参数用 FP16 或 BF16 存（16 bits = 2 bytes）。

```text
权重占用 = 参数数 P × 每参数字节数
P = 100 × 10^9
每参数 2 bytes → 总计 200 × 10^9 bytes = 200 GB ≈ 186.2645 GiB
```

这里顺手分清两个容易混淆的容量单位：

- **GB** 按十进制算：`1 GB = 10^9 bytes`（200,000,000,000 bytes = 200 GB）。
- **GiB** 按二进制算：`1 GiB = 2^30 = 1,073,741,824 bytes`（同一批数据换算后约 186.2645 GiB）。

课件拿高端显卡 **NVIDIA H200（141 GB HBM）** 举了个直观例子：哪怕只是把这 100B 模型的权重原封不动塞进去，200 GB 也已经超过 141 GB 了——而且这**还没算**训练所需的梯度、优化器状态、激活值，也没算推理时的 KV Cache 和框架临时工作区。

因此，“显卡显存大于权重体积”只是能运行的必要前提之一，远远不等于可以直接训练或高并发服务。

## 4. HBM 与 SRAM：大仓库与小操作台

把一张 GPU 拆开看，数据流动最核心的矛盾发生在三者之间：**HBM（高带宽显存）**、**SRAM（片上高速存储）** 和 **Compute Units（计算单元）**。

<div class="l5-figure-scroll"><svg viewBox="0 0 600 185" role="img" aria-label="GPU 内部三层结构示意：HBM 大仓库约 100 GB，通过约 1 TB/s 带宽通道连到约 100 MB 的片上 SRAM 小操作台，再供应给约 1000 TFLOP/s 的计算单元" style="width:100%;max-width:600px"><rect x="14" y="28" width="152" height="112" rx="10" fill="var(--soft)" stroke="var(--diagram-line)" stroke-width="1.5"/><text x="90" y="54" fill="var(--ink)" font-size="13" font-weight="700" text-anchor="middle">HBM（大仓库）</text><text x="90" y="76" fill="var(--accent)" font-size="12" font-weight="600" text-anchor="middle">容量 ~100 GB</text><text x="90" y="96" fill="var(--muted)" font-size="11" text-anchor="middle">放权重、KV 与中间表</text><text x="90" y="116" fill="var(--muted)" font-size="11" text-anchor="middle">容量大，但访问相对慢</text><path d="M168 74 H238" stroke="var(--accent)" stroke-width="2"/><path d="M232 69 L240 74 L232 79" fill="none" stroke="var(--accent)" stroke-width="2"/><path d="M240 96 H170" stroke="var(--diagram-arrow)" stroke-width="1.8"/><path d="M176 91 L168 96 L176 101" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.8"/><text x="204" y="64" fill="var(--accent)" font-size="11" font-weight="600" text-anchor="middle">~1 TB/s</text><text x="204" y="113" fill="var(--muted)" font-size="10" text-anchor="middle">搬运通道</text><text x="204" y="126" fill="var(--muted)" font-size="10" text-anchor="middle">常成瓶颈</text><rect x="244" y="42" width="144" height="84" rx="10" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="316" y="68" fill="var(--ink)" font-size="13" font-weight="700" text-anchor="middle">SRAM（小操作台）</text><text x="316" y="88" fill="var(--accent)" font-size="12" font-weight="600" text-anchor="middle">容量 ~100 MB</text><text x="316" y="108" fill="var(--muted)" font-size="11" text-anchor="middle">片上存储，读写极快</text><path d="M390 84 H444" stroke="var(--accent)" stroke-width="2"/><path d="M438 79 L446 84 L438 89" fill="none" stroke="var(--accent)" stroke-width="2"/><text x="417" y="73" fill="var(--muted)" font-size="10" text-anchor="middle">极速供应</text><rect x="448" y="34" width="138" height="100" rx="10" fill="var(--accent)" stroke="var(--accent)" stroke-width="1.5"/><text x="517" y="62" fill="var(--on-accent)" font-size="13" font-weight="700" text-anchor="middle">Compute Units</text><text x="517" y="84" fill="var(--on-accent)" font-size="12" font-weight="600" text-anchor="middle">~1,000 TFLOP/s</text><text x="517" y="104" fill="var(--on-accent)" font-size="11" text-anchor="middle">执行矩阵乘加运算</text><text x="517" y="120" fill="var(--on-accent)" font-size="10" text-anchor="middle">缺数据时只能空等</text><text x="300" y="168" fill="var(--muted)" font-size="11" text-anchor="middle">数量级按课件示意（来源：NVIDIA H200 规格量级）；SRAM 远小于 HBM，不能硬塞整张大表</text></svg></div>
<p class="l5-figure-caption">图 1 · GPU 存储与计算层级示意（教学重绘，数量级对应 PDF 第 16、100 页）。</p>

把这套结构想象成一间超级厨房：

- **HBM（High Bandwidth Memory）** 是后院的**大仓库**：容量在百 GB 量级（如 H200 为 141 GB），装得下权重和大张量；名字里虽然带“高带宽”，但那是相对 CPU 内存而言，跟芯片内部相比，往返搬运仍然慢了一个数量级（TB/s 量级）。
- **SRAM** 是灶台边的**小操作台**：就在计算芯片上，读写速度比 HBM 快得多（几十 TB/s 量级），但面积非常金贵，总共只有百 MB 量级。真实 GPU 里片上存储还细分寄存器、共享内存和各级缓存，单个线程块并不能独占整张卡的全部 SRAM。
- **Compute Units（计算单元）** 是手速惊人的**大厨**：只要操作台上有菜，一秒能切出上千 TFLOP 级别的计算；但如果服务员从大仓库往操作台端菜太慢，大厨就只能站在灶台前干等。

系统优化的核心思路之一，不是幻想把整个仓库搬上操作台，而是**按合理小批取料，在操作台上一次性做完多步加工，尽量减少往返大仓库的次数**——下一篇的 FlashAttention 就是这一思路的教科书案例。

## 5. “不够快”背后可能是完全不同的瓶颈

同一个模型跑起来觉得慢，背后可能有四种截然不同的原因：

1. **算力不够（Compute-bound）**：计算单元已经满负荷干活了，算不完。
2. **显存带宽不够（Memory-bandwidth-bound）**：计算单元大半时间在等 HBM 搬权重或 KV。
3. **跨卡通信不够（Communication-bound）**：多卡分布式时，卡与卡之间同步梯度或激活拖慢了整体。
4. **调度与排队（Queueing）**：并发请求太多，你的请求根本还没轮到上显卡。

因此，做系统优化的第一步永远是**先测量瓶颈在哪里**，再决定是换融合算子、调大 batch、加分片，还是减少串行生成步数。课件中引用的 GPU 规格仅作数量级示意，不代表所有显卡配置相同，也不作为当前市场产品清单。

## 理解检查

<details><summary>显卡容量翻倍，每 token 生成速度必然翻倍吗？</summary><p>不会。容量解决“能装多少数据”；如果瓶颈是算力或显存带宽，单纯增加容量并不会直接提高每秒处理速度（不过更大容量有时允许更大 batch，从而间接提升吞吐）。</p></details>
<details><summary>BF16 权重占 200 GB，能否用一张 200 GB 的显卡直接完整训练？</summary><p>通常不行。训练除了权重本身，还要存放或重算前向激活、梯度、优化器状态以及通信与算子临时工作区，实际需要远大于 200 GB。</p></details>

来源：PDF 第 3–12、100 页；矩阵运算计数、厨师/开车类比与 GB/GiB 换算为教学补充。
