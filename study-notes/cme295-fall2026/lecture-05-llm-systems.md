# Lecture 5：LLM Systems

本笔记由网站相同的 Markdown 内容生成。请编辑 `content/collections/cme295/l5-*.md` 后运行 `npm run notes:lecture5`，不要独立修改此生成笔记。

原始资料：[PDF](../../materials/cme295/lecture-05/fall26-cme295-lecture5.pdf)、[文字稿](../../materials/cme295/lecture-05/transcript.en.txt)。

内容入口：[本讲导读](../../content/collections/cme295/l5-overview.md)。启动网站后可访问 `topics/cme295/l5-overview.html`。


## 第五讲导读：放得下，也跑得快

### 这一讲为什么重要？

前四讲都在回答“模型应该怎么算、怎么训练才能变聪明”。但当你真的要把一个百亿、千亿参数的大模型放到真实显卡上，喂进几万亿 token 去训练、再同时服务成千上万名用户时，会立刻撞上两堵硬墙：**显卡装不下**，以及 **算起来太慢、太贵**。

因此，第五讲全程只围绕两条主线展开：**How do we make it fit?**（怎么放得下）和 **How do we make it fast?**（怎么跑得快）。

<div class="flow"><span class="chip">单 GPU：减少来回搬运</span><span class="arrow">→</span><span class="chip">多 GPU：分摊显存与计算</span><span class="arrow">→</span><span class="chip">推理：缓存、压缩与并行验证</span></div>

读这一讲时，先建立一个反直觉但非常关键的系统观念：**算术步骤更多，不一定更慢；模型参数更少，也不一定让用户感觉更快。** 决定真实速度的，往往不只是“算了多少次加减乘除”，还有数据在显存里搬运了多少次、显卡之间传了多少数据、请求排了多久队，以及模型一共输出了多少个 token。

### 按课件顺序阅读

所有页码均为 PDF 物理页码，封面计为第 1 页。课件里许多连续页其实是同一张动画图一步步展开的过程。

| 主线 | 页码 | 文章 | 解决的核心问题 |
| --- | --- | --- | --- |
| Introduction／动机与 GPU | 1–12 | 本页、[硬件与单位](../../content/collections/cme295/l5-hardware.md) | 算力、容量、带宽怎么分？为什么常卡在“搬运”？ |
| FlashAttention | 13–62 | [在线 Softmax 与分块](../../content/collections/cme295/l5-flash.md) | 不存整张 n×n 大表，单卡注意力怎么既省显存又更快？ |
| 训练内存 | 63–70 | [训练为什么不只存权重](../../content/collections/cme295/l5-training-memory.md) | 权重之外，激活、梯度和 Adam 状态各自吃多少显存？ |
| Data Parallelism 与 ZeRO | 71–74 | [数据并行与分片](../../content/collections/cme295/l5-zero.md) | 多卡跑数据并行时，如何砍掉每卡重复存的训练状态？ |
| TP／PP／CP／EP 与讨论 | 75–88 | [模型并行](../../content/collections/cme295/l5-parallel.md) | 单卡放不下模型时，按宽、按层、按长度、按专家分别怎么切？ |
| 推理延迟、成本与 Roofline | 89–102 | [Prefill、Decode 与瓶颈](../../content/collections/cme295/l5-latency-roofline.md) | 为什么长输出比长输入更慢？如何用 Roofline 判断瓶颈？ |
| KV Cache、分页 | 103–120 | [缓存与 PagedAttention](../../content/collections/cme295/l5-kv-paging.md) | 为什么缓存历史 KV 会产生碎片？分页块表怎么治理？ |
| KV 头共享与低维表示 | 121–137 | [GQA 与 MLA](../../content/collections/cme295/l5-gqa-mla.md) | 除了摆得整齐，怎样把 KV 向量变少、变短？ |
| Speculative decoding | 138–147 | [推测解码及分布证明](../../content/collections/cme295/l5-speculative.md) | 小模型先起草、大模型并行审，怎样严格保住原分布？ |
| 蒸馏、MTP | 148–151 | [多 Token 预测](../../content/collections/cme295/l5-mtp.md) | 如何让草稿更准，甚至用同一个主干一次预测多个 token？ |
| Discussion／总结 | 152–156 | [复习与自测](../../content/collections/cme295/l5-review.md) | 遇到“模型太慢”，按什么顺序排查并对症下药？ |

### 先区分四种“优化”

看到这么多提速方法，初学者最容易把它们混成一谈，以为都是“打开开关就免费变快”。其实它们动的东西完全不同：

| 类型 | 例子 | 是否改变模型定义或输出分布？ |
| --- | --- | --- |
| 等价计算重排 | FlashAttention | 数学上算的是同一个注意力；有限浮点精度下可能有微小舍入差异 |
| 存储／执行调度 | ZeRO、PagedAttention | 模型数学目标不变；并行归约顺序不同可能带来微小数值差异 |
| 架构或表示改变 | GQA、MLA、MTP | 改了网络结构或训练头，需要配套设计与训练，不能直接硬套旧权重 |
| 有校正的采样加速 | 推测解码 | 满足采样与校验条件时，数学上严格保持目标模型的输出分布 |

不能因为都叫“系统优化”，就把它们都理解成同一种即插即用的无损开关。

### 必要前置知识

- [自注意力](../../content/collections/cme295/attention.md)：Q、K、V 矩阵点积、Softmax 与加权求和。
- [第二讲注意力与缓存](../../content/collections/cme295/l2-attention-cache.md)：KV Cache 与 GQA 的入门概念。
- [第三讲训练流程](../../content/collections/cme295/l3-overview.md)：前向、反向传播与参数更新循环。
- [第四讲蒸馏](../../content/collections/cme295/l4-opd.md)：对照本讲知识蒸馏时，注意 KL 散度的方向相反。

### 阅读说明

内容依据第五讲 PDF 与英文字幕整理；文中的示意图、简化算例、Roofline 估算和推测解码数值均为教学构造，不是真实 GPU 跑分或真实模型输出。课件中的硬件规格、API 价格、模型名与 FlashAttention 版本信息均按资料时点理解，不作为当前市场事实。


## GPU 与单位：算得快，不代表搬得快

### 1. 为什么大模型离不开 GPU？

PDF 第 3–12 页。打开一个 Decoder Transformer，核心就是两类层反复堆叠：带掩码的多头自注意力（Masked Multi-Head Attention）和前馈网络（FFN）。追到底层，这两类层的主体运算都是**海量矩阵乘法**。

矩阵乘法有一个天然优势：输出矩阵里的每一个格子，都是“左边一行 × 右边一列”的点积，彼此**互不依赖**，可以成千上万个格子同时算。CPU 像少数几位经验丰富的全能专家，擅长复杂逻辑；GPU 则像拥有成千上万名并行助手的工厂，还配备了专门做矩阵乘加的硬件单元（如 Tensor Core），因此非常适合这类大规模并行计算。

不过要注意，真实模型并不只有矩阵乘法——归一化（LayerNorm / RMSNorm）、显存搬运、跨卡通信和采样都会消耗时间，不能只盯着矩阵算力看。

#### 小手算：一次矩阵乘法到底算了多少次？

设矩阵 A 为 `2 × 3`、B 为 `3 × 2`，乘积 C = AB 为 `2 × 2`。输出有 4 个格子，每个格子都要做长度 3 的点积（3 次乘法 + 2 次加法）：

- **精确标量计数**：`4 × (3 + 2) = 20` 次运算。
- **工程常用估算**：对于 `m × k` 乘 `k × n`，常直接写成约 `2mnk` FLOPs（因为每个元素有 `k` 次乘加，硬件的 FMA 乘加融合指令通常按 2 FLOPs 计，忽略少 1 次加法的边界项），这里就是 `2 × 2 × 2 × 3 = 24` FLOPs。

不同文章可能用精确计数或 `2mnk` 近似，做对比时一定要说明口径。

### 2. 四个硬件指标千万别混

看 GPU 参数表时，最常见的误区是把“工作量”和“速度”混成一回事，或者把“容量”和“带宽”混成一回事。可以用开车送货来类比：

| 指标 | 常用单位 | 开车类比 | 回答什么问题 |
| --- | --- | --- | --- |
| 运算量（Compute work） | FLOPs（小写 s） | 全程一共多少公里 | 这个任务总共要做多少次浮点运算 |
| 算力／计算吞吐（Throughput） | FLOP/s（或大写 FLOPS） | 车最高时速多少 | 硬件每秒最多／实际能完成多少运算 |
| 内存容量（Capacity） | bytes、GB、GiB | 货仓一共能装多少吨 | 显存里同时能放下多少数据 |
| 内存带宽（Bandwidth） | bytes/s、GB/s、TB/s | 装卸口每秒能搬多少吨 | 每秒能从显存搬运多少数据给计算单元 |

小写 `s` 的 `FLOPs`（复数，表示次数）和大写 `S` 的 `FLOPS`（per Second，表示每秒次数）极易写混，笔记中用 `FLOP/s` 表示速度最不易歧义。另外，厂商标称的峰值 TFLOP/s 高度依赖数据精度（FP32 / BF16 / FP8）以及是否开启稀疏加速，**绝不能把一个峰值数字直接当成所有算子的实际速度**。

### 3. 参数多大，权重至少占多少显存？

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

### 4. HBM 与 SRAM：大仓库与小操作台

把一张 GPU 拆开看，数据流动最核心的矛盾发生在三者之间：**HBM（高带宽显存）**、**SRAM（片上高速存储）** 和 **Compute Units（计算单元）**。

<div class="l5-figure-scroll"><svg viewBox="0 0 600 185" role="img" aria-label="GPU 内部三层结构示意：HBM 大仓库约 100 GB，通过约 1 TB/s 带宽通道连到约 100 MB 的片上 SRAM 小操作台，再供应给约 1000 TFLOP/s 的计算单元" style="width:100%;max-width:600px"><rect x="14" y="28" width="152" height="112" rx="10" fill="var(--soft)" stroke="var(--diagram-line)" stroke-width="1.5"/><text x="90" y="54" fill="var(--ink)" font-size="13" font-weight="700" text-anchor="middle">HBM（大仓库）</text><text x="90" y="76" fill="var(--accent)" font-size="12" font-weight="600" text-anchor="middle">容量 ~100 GB</text><text x="90" y="96" fill="var(--muted)" font-size="11" text-anchor="middle">放权重、KV 与中间表</text><text x="90" y="116" fill="var(--muted)" font-size="11" text-anchor="middle">容量大，但访问相对慢</text><path d="M168 74 H238" stroke="var(--accent)" stroke-width="2"/><path d="M232 69 L240 74 L232 79" fill="none" stroke="var(--accent)" stroke-width="2"/><path d="M240 96 H170" stroke="var(--diagram-arrow)" stroke-width="1.8"/><path d="M176 91 L168 96 L176 101" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.8"/><text x="204" y="64" fill="var(--accent)" font-size="11" font-weight="600" text-anchor="middle">~1 TB/s</text><text x="204" y="113" fill="var(--muted)" font-size="10" text-anchor="middle">搬运通道</text><text x="204" y="126" fill="var(--muted)" font-size="10" text-anchor="middle">常成瓶颈</text><rect x="244" y="42" width="144" height="84" rx="10" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="316" y="68" fill="var(--ink)" font-size="13" font-weight="700" text-anchor="middle">SRAM（小操作台）</text><text x="316" y="88" fill="var(--accent)" font-size="12" font-weight="600" text-anchor="middle">容量 ~100 MB</text><text x="316" y="108" fill="var(--muted)" font-size="11" text-anchor="middle">片上存储，读写极快</text><path d="M390 84 H444" stroke="var(--accent)" stroke-width="2"/><path d="M438 79 L446 84 L438 89" fill="none" stroke="var(--accent)" stroke-width="2"/><text x="417" y="73" fill="var(--muted)" font-size="10" text-anchor="middle">极速供应</text><rect x="448" y="34" width="138" height="100" rx="10" fill="var(--accent)" stroke="var(--accent)" stroke-width="1.5"/><text x="517" y="62" fill="var(--on-accent)" font-size="13" font-weight="700" text-anchor="middle">Compute Units</text><text x="517" y="84" fill="var(--on-accent)" font-size="12" font-weight="600" text-anchor="middle">~1,000 TFLOP/s</text><text x="517" y="104" fill="var(--on-accent)" font-size="11" text-anchor="middle">执行矩阵乘加运算</text><text x="517" y="120" fill="var(--on-accent)" font-size="10" text-anchor="middle">缺数据时只能空等</text><text x="300" y="168" fill="var(--muted)" font-size="11" text-anchor="middle">数量级按课件示意（来源：NVIDIA H200 规格量级）；SRAM 远小于 HBM，不能硬塞整张大表</text></svg></div>
<p class="l5-figure-caption">图 1 · GPU 存储与计算层级示意（教学重绘，数量级对应 PDF 第 16、100 页）。</p>

把这套结构想象成一间超级厨房：

- **HBM（High Bandwidth Memory）** 是后院的**大仓库**：容量在百 GB 量级（如 H200 为 141 GB），装得下权重和大张量；名字里虽然带“高带宽”，但那是相对 CPU 内存而言，跟芯片内部相比，往返搬运仍然慢了一个数量级（TB/s 量级）。
- **SRAM** 是灶台边的**小操作台**：就在计算芯片上，读写速度比 HBM 快得多（几十 TB/s 量级），但面积非常金贵，总共只有百 MB 量级。真实 GPU 里片上存储还细分寄存器、共享内存和各级缓存，单个线程块并不能独占整张卡的全部 SRAM。
- **Compute Units（计算单元）** 是手速惊人的**大厨**：只要操作台上有菜，一秒能切出上千 TFLOP 级别的计算；但如果服务员从大仓库往操作台端菜太慢，大厨就只能站在灶台前干等。

系统优化的核心思路之一，不是幻想把整个仓库搬上操作台，而是**按合理小批取料，在操作台上一次性做完多步加工，尽量减少往返大仓库的次数**——下一篇的 FlashAttention 就是这一思路的教科书案例。

### 5. “不够快”背后可能是完全不同的瓶颈

同一个模型跑起来觉得慢，背后可能有四种截然不同的原因：

1. **算力不够（Compute-bound）**：计算单元已经满负荷干活了，算不完。
2. **显存带宽不够（Memory-bandwidth-bound）**：计算单元大半时间在等 HBM 搬权重或 KV。
3. **跨卡通信不够（Communication-bound）**：多卡分布式时，卡与卡之间同步梯度或激活拖慢了整体。
4. **调度与排队（Queueing）**：并发请求太多，你的请求根本还没轮到上显卡。

因此，做系统优化的第一步永远是**先测量瓶颈在哪里**，再决定是换融合算子、调大 batch、加分片，还是减少串行生成步数。课件中引用的 GPU 规格仅作数量级示意，不代表所有显卡配置相同，也不作为当前市场产品清单。

### 理解检查

<details><summary>显卡容量翻倍，每 token 生成速度必然翻倍吗？</summary><p>不会。容量解决“能装多少数据”；如果瓶颈是算力或显存带宽，单纯增加容量并不会直接提高每秒处理速度（不过更大容量有时允许更大 batch，从而间接提升吞吐）。</p></details>
<details><summary>BF16 权重占 200 GB，能否用一张 200 GB 的显卡直接完整训练？</summary><p>通常不行。训练除了权重本身，还要存放或重算前向激活、梯度、优化器状态以及通信与算子临时工作区，实际需要远大于 200 GB。</p></details>

来源：PDF 第 3–12、100 页；矩阵运算计数、厨师/开车类比与 GB/GiB 换算为教学补充。


## FlashAttention：在线 Softmax 为何不用存整张表？

### 1. 大矩阵在哪里？为什么标准注意力慢？

PDF 第 14–29 页。上一篇我们把 HBM 比作“大仓库”、SRAM 比作“小操作台”。现在看单头自注意力的三步计算：

```text
Q, K: n × d_k，V: n × d_v
1) 得分表：S = QKᵀ / √d_k        （形状 n × n）
2) 权重表：P = softmax(S + mask) （形状 n × n）
3) 输出：  O = PV                （形状 n × d_v）
```

问题出在中间那两张 `n × n` 的大表 `S` 和 `P` 上。序列一长，它们按 `n²` 爆炸：

- 当 `n = 4096` 时，一张 `n × n` 表有 `16,777,216` 个数，按每项 2 bytes 算是 **32 MiB**。
- 当 `n = 32768` 时，单张表立刻涨到 **2 GiB**——注意这还**只是一个注意力头的一张表**，还没乘以 batch 大小和头数！

由于 SRAM 放不下整张 `n × n` 表，朴素（未融合）实现只能反复往返 HBM：先读 `Q、K` 算完 `S` 写回 HBM → 再把整张 `S` 从 HBM 读出来算 Softmax 得到 `P` 再写回 HBM → 最后再把整张 `P` 和 `V` 读出来算出 `O`。大厨算得飞快，时间全耗在来回搬这两张巨型中间表上。（注：真实框架可能已有局部融合，课件用这一朴素三趟基线作对比。）

<div class="l5-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="标准注意力与 FlashAttention 对比：标准路径把 n×n 的 S 和 P 反复读写 HBM，FlashAttention 把 Q、K、V 分块送入 SRAM 在线更新 m、l、u，只把最终 O 写回 HBM" style="width:100%;max-width:600px"><text x="16" y="22" fill="var(--ink)" font-size="12" font-weight="700">标准路径（未融合基线）：反复往返 HBM 搬运 n×n 大表</text><rect x="16" y="34" width="76" height="44" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="54" y="53" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">读 Q, K</text><text x="54" y="69" fill="var(--muted)" font-size="10" text-anchor="middle">HBM</text><path d="M94 56 H116" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M111 52 L117 56 L111 60" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><rect x="120" y="34" width="114" height="44" rx="7" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="177" y="53" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">写回 S (n×n)</text><text x="177" y="69" fill="var(--muted)" font-size="10" text-anchor="middle">存进 HBM 再读出</text><path d="M236 56 H258" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M253 52 L259 56 L253 60" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><rect x="262" y="34" width="114" height="44" rx="7" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="319" y="53" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">写回 P (n×n)</text><text x="319" y="69" fill="var(--muted)" font-size="10" text-anchor="middle">存进 HBM 再读出</text><path d="M378 56 H400" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M395 52 L401 56 L395 60" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><rect x="404" y="34" width="84" height="44" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="446" y="53" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">读 V 算 O</text><text x="446" y="69" fill="var(--muted)" font-size="10" text-anchor="middle">HBM</text><path d="M490 56 H512" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M507 52 L513 56 L507 60" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><rect x="516" y="34" width="68" height="44" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="550" y="60" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">写回 O</text><line x1="16" y1="98" x2="584" y2="98" stroke="var(--line)" stroke-dasharray="3 3"/><text x="16" y="120" fill="var(--accent)" font-size="12" font-weight="700">FlashAttention（分块融合）：S、P 留在片上用完即弃，不落 HBM</text><rect x="16" y="134" width="112" height="58" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="72" y="158" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">按小块读 Q, K, V</text><text x="72" y="176" fill="var(--muted)" font-size="10" text-anchor="middle">从 HBM 进 SRAM</text><path d="M130 163 H160" stroke="var(--accent)" stroke-width="2"/><path d="M154 158 L162 163 L154 168" fill="none" stroke="var(--accent)" stroke-width="2"/><rect x="164" y="128" width="290" height="70" rx="9" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="309" y="150" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">片上 SRAM 循环（逐块累积）</text><text x="309" y="169" fill="var(--ink)" font-size="11" text-anchor="middle">算局部得分 → 在线更新 (m, ℓ, u) → 下一块 K, V</text><text x="309" y="187" fill="var(--muted)" font-size="10" text-anchor="middle">从头到尾不把整张 n×n 表写回 HBM</text><path d="M456 163 H486" stroke="var(--accent)" stroke-width="2"/><path d="M480 158 L488 163 L480 168" fill="none" stroke="var(--accent)" stroke-width="2"/><rect x="490" y="134" width="94" height="58" rx="8" fill="var(--accent)" stroke="var(--accent)"/><text x="537" y="158" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">写回最终 O</text><text x="537" y="176" fill="var(--on-accent)" font-size="10" text-anchor="middle">一次落入 HBM</text></svg></div>
<p class="l5-figure-caption">图 1 · 标准注意力与 FlashAttention 的 HBM 数据往返对比（教学重绘，对应 PDF 第 20–57 页）。</p>

### 2. 拆解痛点：Softmax 真的要先存完一整行吗？

PDF 第 30–39 页。为什么以前觉得必须先把整张 `S` 算完存起来？因为 Softmax 的分母是整行所有 `exp(s_j)` 的和——看似必须先看遍整行，算出每个权重，再拿去乘 `V`。

FlashAttention 的第一个灵感非常朴素：**把分子和分母拆开，边读边累加，最后再除一次！** 对某一个 query，设它和所有 key 的得分是 `s₁, …, sₙ`，对应 value 是 `v₁, …, vₙ`：

```text
O = [ Σ_i exp(s_i) v_i ] / [ Σ_i exp(s_i) ]
    └──── 分子 u（向量）────┘   └── 分母 ℓ（标量）──┘
```

仔细看：每来一个新的 `(s_i, v_i)`，我们只需要把 `exp(s_i) v_i` 往**分子累积箱**里加，把 `exp(s_i)` 往**分母累积箱**里加。全部读完之后，用总分子除以总分母，结果跟先把所有权重算出来再加权求和**一模一样**。注意它仍然处理了全部允许的 key，只是再也不必把整行得分和权重同时留在内存里。

先用一组好算的数字验证：设 `s = [0, ln 2, ln 4]`、`v = [2, 4, 8]`。它们的未缩放指数权重分别是 `e⁰ = 1`、`e^(ln 2) = 2`、`e^(ln 4) = 4`：

```text
O = (1 × 2 + 2 × 4 + 4 × 8) / (1 + 2 + 4) = 42 / 7 = 6
```

### 3. 工程陷阱：直接算 `exp(s)` 会爆炸，怎么用“换比例尺”解决？

PDF 第 40–47 页。上面的做法在数学上没错，但放到真实浮点数里立刻会出事：只要某个得分 `s_i = 1000`，`exp(1000)` 就会直接溢出变成 `Infinity`。

平时我们对整行 Softmax 的防溢出办法是“全部减去整行最大值 `m`”。可是现在是**边读边算**，读到第 1 个数时，我们根本还不知道后面会不会冒出更大的数！怎么办？

核心直觉是<strong>“换比例尺”</strong>（或者说“换汇记账”）：

- 给分子和分母同时乘上同一个正数 `c`，比值 `u / ℓ` 完全不变。
- 我们随时维护一个**目前见过的最大值 `m_t`**，让当前所有累积量都用 `exp(−m_t)` 这把尺子来记账：

```text
m_t = max(s₁, …, s_t)
ℓ_t = Σ_{i ≤ t} exp(s_i − m_t)
u_t = Σ_{i ≤ t} exp(s_i − m_t) v_i
O_t = u_t / ℓ_t
```

当新得分 `s_new` 到来、刷新出新最大值 `m_new = max(m_old, s_new)` 时，旧账本用的是旧尺子 `exp(−m_old)`，新项要用新尺子 `exp(−m_new)`。只要把旧账本整体乘一个**换算系数 `α = exp(m_old − m_new)`**，两者就立刻统一到同一把新尺子上了：

```text
m_new = max(m_old, s_new)
α     = exp(m_old − m_new)            ← 把旧刻度换算到新刻度（永远 ≤ 1，不会溢出！）
ℓ_new = α · ℓ_old + exp(s_new − m_new)
u_new = α · u_old + exp(s_new − m_new) · v_new
```

课堂上有同学追问：直接算 `exp(−m)` 不会下溢成 0 吗？讲师解释了关键细节——公式里**从不单独算 `exp(−m)`**，而是利用指数性质先在指数里做减法 `s_new − m_new` 和 `m_old − m_new`，结果永远 `≤ 0`，再取指数就永远落在 `(0, 1]` 之间，彻底避免大数溢出。

#### 一步步手算三元素（`s = [0, ln 2, ln 4]`, `v = [2, 4, 8]`）

- **第 1 步（来 `s₁ = 0, v₁ = 2`）**：当前最大值 `m₁ = 0`，直接初始化 `ℓ₁ = 1`，`u₁ = 2`（此时 `u₁ / ℓ₁ = 2`）。
- **第 2 步（来 `s₂ = ln 2, v₂ = 4`）**：新最大值 `m₂ = ln 2`，换算系数 `α = exp(0 − ln 2) = 0.5`。旧账本缩半再加新项：`ℓ₂ = 0.5 × 1 + 1 = 1.5`，`u₂ = 0.5 × 2 + 1 × 4 = 5`（此时 `u₂ / ℓ₂ = 3.3333`）。
- **第 3 步（来 `s₃ = ln 4, v₃ = 8`）**：新最大值 `m₃ = ln 4`，换算系数 `α = exp(ln 2 − ln 4) = 0.5`。旧账本再缩半加新项：`ℓ₃ = 0.5 × 1.5 + 1 = 1.75`，`u₃ = 0.5 × 5 + 1 × 8 = 10.5`。最终 `O = 10.5 / 1.75 = 6`！

现在在下面的实验里切换“得分整体加 1000”，看看 `m` 变成 `1000+` 后，稳定算法怎样在不算 `exp(1000)` 的情况下依然算出精确的 `6`：


交互图解「实验：只保留当前刻度与累积值」见[对应章节源文档](../../content/collections/cme295/l5-flash.md)，构建网站后可在该章节操作。


实作边界提醒：第一项可直接初始化 `m = s₁, ℓ = 1, u = v₁`。如果某一行被 mask 完全遮住，不能直接计算 `−∞ − (−∞)`（会得到 `NaN`），真实 kernel 必须单独处理边界。

### 4. 从单个元素到 GPU 分块（Tiling）

上面为了看清公式，每次只读 1 个 key。真实 GPU 一次只算一个数太浪费并行度了，因此 FlashAttention 把 `Q、K、V` 切成适合放进 SRAM 的**小块（tile）**：

<div class="flow"><span class="chip">HBM 读一小块 Q, K, V</span><span class="arrow">→</span><span class="chip">SRAM 算局部得分并重缩放合并</span><span class="arrow">→ 下一块 →</span><span class="chip">写回最终 O</span></div>

每个小块内部先算局部最大值和局部 `ℓ、u`，再套用完全相同的重缩放公式合并进当前总账本。整个过程只是**大幅减少 HBM 读写**，并不是完全不用 HBM，也不是把整张 `n × n` 矩阵硬塞进 SRAM；块大小仍受片上资源、线程调度和数据类型限制。

### 5. 反直觉的加速：反向传播为什么“重算”反而更快？

PDF 第 58–60 页。训练时做反向传播求梯度，需要用到前向的注意力矩阵。按直觉，算过的东西存起来直接用应该更快，为什么 FlashAttention 偏偏在前向把 `S、P` 扔掉，反向时再**现场重算**一遍？

答案依然是**搬运比计算贵得多**：把几十 MB 甚至几 GB 的 `S、P` 写进 HBM 再读回来，时间开销远大于“只把极小的每行统计量（如最大值与归一化因子）留下来，反向时分块在 SRAM 里重新算一遍”。用一点额外的 FLOPs 换取 HBM 读写暴降，总耗时反而大幅缩短。

课件第 60 页给了一个历史配置实测对比：

| 指标 | 标准注意力 | FlashAttention | 变化方向 |
| --- | --- | --- | --- |
| 计算量 | 66.6 GFLOPs | 75.2 GFLOPs | 算得更多（反向重算） |
| HBM 读写量 | 40.3 GB | 4.4 GB | 搬运骤降约 9 倍 |
| 运行时间 | 41.7 ms | 7.3 ms | 快了约 5.71 倍 |

这组数字是特定长度、精度和硬件下的历史快照，不是所有 GPU 上的固定承诺。也要注意：这种取舍针对的是“巨大且易重建的中间矩阵”，不意味着任何算子重算都更划算；它与通用 activation checkpointing 理念相通，但范围与实现细节并不相同。

### 6. “Exact（精确）”具体指什么？

FlashAttention 被称为 Exact Attention，意思是它**没有**用稀疏窗口或低秩分解去近似原注意力——在实数数学意义下，输出与标准密集注意力完全等价。但在计算机有限浮点精度下，分块改变加法顺序仍会带来微小舍入差异，不保证逐位（bitwise）完全相同。

另外，标准密集注意力的算术复杂度依然随 `n²` 增长。FlashAttention 解决的是**显存占用与 IO 瓶颈**，并没有把密集注意力变成线性复杂度。后续的 FlashAttention 2 / 3（Hopper）/ 4（Blackwell）在此核心上继续针对新硬件特性优化并行调度与指令流水。

### 理解检查

<details><summary>新最大值 m 变大时，为什么分子 u 和分母 ℓ 必须一起乘 α？</summary><p>它们之前都按 exp(−m_old) 的尺子记账，现在必须统一换算成 exp(−m_new) 的新尺子。只改一边，或者只缩放新项不缩放旧账本，都会把不同比例尺的数混加，算错结果。</p></details>
<details><summary>不保存完整的 n×n 权重表，是否意味着模型忽略了某些较远的 key？</summary><p>不是。所有未被 mask 遮住的 key 依然全部参与计算，区别只是按块累加进 (m, ℓ, u)，而不是同时把整张表存在 HBM 里。</p></details>

来源：PDF 第 13–62 页；三元素手算、比例尺类比与内存换算为教学补充。


## 训练内存：权重之外还要存什么？

### 1. 为什么 200 GB 权重，单卡 200 GB 根本训不动？

PDF 第 64–70 页。哪怕有了 FlashAttention，单卡依然经常在训练时直接 OOM（Out of Memory，显存溢出）。原因很简单：**推理只需要拿着权重做前向，而训练还要边算、边记笔记、边改权重**。

沿着一次标准训练循环走一遍，就能看清显存里同时驻留了哪四类东西：

| 训练阶段 | 新进驻的主要存储 | 体积主要跟什么有关 |
| --- | --- | --- |
| 1. 初始化 | **模型权重**（Parameters） | 参数总数 P、数据类型 |
| 2. 前向传播 | **激活值**（Activations）与算 loss 所需中间量 | 层数、隐藏维度、batch 大小、序列长度 |
| 3. 反向传播 | **梯度**（Gradients）与算子临时空间 | 参数规模、计算图与 kernel 实现 |
| 4. 参数更新 | **优化器状态**（Optimizer states） | 优化器算法（如 Adam）与状态精度 |

FlashAttention 砍掉了注意力里巨大的 `n × n` 中间表，但它**不会**自动消掉 FFN 的激活值，更不会消掉梯度和优化器状态。

### 2. Adam 为什么还要多存两大块数组？

如果只用最朴素的随机梯度下降（SGD），算出梯度直接减掉就行。但现代大模型普遍使用 **Adam / AdamW** 变体，它为了给每个参数自适应调整更新方向和步幅，必须记住两份“历史档案”：

- **一阶矩 `m`（动量 / 方向惯性）**：记录这个参数过去梯度的指数滑动平均，避免每次更新左右乱晃。
- **二阶矩 `v`（波动尺度）**：记录过去梯度平方的滑动平均，梯度起伏大的参数步子迈小点，起伏小的迈大点。

```text
m_t = β₁ m_{t−1} + (1 − β₁) g_t
v_t = β₂ v_{t−1} + (1 − β₂) g_t²
θ   ← θ − η · m̂_t / (√v̂_t + ε)
```

关键直觉：**`m` 和 `v` 不是两个标量数字，而是和全部权重 `θ` 形状完全一样的数组！** 如果模型展平后有 `P` 个参数，`m` 就有 `P` 个数，`v` 也有 `P` 个数。公式里的 `m̂`、`v̂` 是偏差修正后的统计（课件简图可能省略），AdamW 还会加上解耦权重衰减。

### 3. 一笔清晰可核对的混合精度预算（16 bytes / 参数）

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

### 4. 激活值为什么跟 batch 和序列长度挂钩？

上面算的 16 bytes 只取决于参数量 `P`，跟一次喂几条句子无关。但前向传播时，为了在反向传播里套用链式法则算梯度，模型必须留下各层的中间输出（激活值）。

一个形状为 `B × T × d` 的 BF16 隐藏状态张量，占 `2BTd` bytes。代入 `B = 2`（batch 大小）、`T = 4096`（序列长度）、`d = 4096`（隐藏维度）：

```text
2 × 2 × 4096 × 4096 = 67,108,864 bytes = 64 MiB
```

这还只是**一层里的一个张量**！真实 Transformer 每层会有多个需要留存的张量（注意力、FFN、归一化等），不能机械地把 64 MiB 乘以层数当精确峰值；重计算（activation checkpointing）、算子融合、张量生命周期和并行方式都会改变同一时刻驻留的总量。

减小 microbatch、开启激活重计算、做状态分片或模型并行都能压低某类显存，但各自会换来额外计算、通信或吞吐代价。

### 5. 梯度累积：小托盘分四趟端八份菜

如果显卡一次前向/反向只能塞下 `2` 条样本（microbatch = 2），但算法上希望每次更新都看 `8` 条样本才稳，怎么办？

可以把“攒梯度”和“改权重”拆开：**连续跑 4 次 microbatch = 2 的前向与反向，把梯度累加起来（注意 loss 缩放要一致），第 4 趟跑完才调用一次优化器更新权重**。效果相当于一次处理了 `2 × 4 = 8` 条样本；如果再配上 `2` 张数据并行卡，全局有效 batch 就是 `2 × 4 × 2 = 16`。

边界提醒：梯度累积主要压缩的是**单次前向的激活显存**，**并不会**省掉权重、梯度和优化器状态；而且在有 Dropout、BatchNorm 或浮点求和顺序差异时，它也不保证与一次性大 batch 在数值上逐位相同。

### 理解检查

<details><summary>Adam 里的 m 和 v 只是两个标量数字吗？</summary><p>不是。每个参数都有自己独立的一阶矩和二阶矩，因此 m、v 都是和全体模型参数一样大的数组。</p></details>
<details><summary>开启 activation checkpointing（激活重计算）能直接把 Adam 状态省掉吗？</summary><p>不能。激活重计算压的是前向传播留给反向的中间激活；优化器状态必须靠 ZeRO 分片、低精度优化器或更换算法来缩减。</p></details>

来源：PDF 第 63–70 页；16 bytes 混合精度预算、隐藏状态与梯度累积算例为教学补充，非特定框架的实际显存测量。


## 数据并行与 ZeRO：分数据，也分冗余状态

### 1. 数据并行（DP）到底把什么分开？

PDF 第 71–74 页。单张显卡既算得慢又放不下大 batch，最容易想到的多卡办法就是**数据并行（Data Parallelism，DP）**：把一大批训练样本平均拆成几份，每张卡各自负责一份数据，同时跑前向和反向。

但这里有一个新手常见误解：DP **不是**“每张卡各自训出一个不同的小模型，最后把答案拼起来”。同步 DP 中，每张卡都在维护**同一个模型**——每步反向算出各自的局部梯度后，所有卡必须做一次梯度归约（如 All-Reduce 求平均），再拿完全相同的全局梯度去更新权重，保证下一轮开始时每张卡的权重仍然一致。

举个简单手算：两张卡各处理相同数量的有效样本，卡 0 算出局部平均梯度 `[2, 4]`，卡 1 算出 `[4, 0]`，同步平均后全局梯度为 `[3, 2]`。要注意边界：如果两张卡包含的有效 token 数不同、且损失函数按 token 平均，就不能无脑把两张卡的局部平均再除以 2，必须按有效 token 数加权。

### 2. ZeRO 的核心灵感：别每张卡都存一整套重复档案

普通 DP 虽然把数据分摊了，却带来巨大的**显存浪费**：如果用 4 张卡跑同步 DP，每张卡都要各自存一份一模一样的权重、梯度和 Adam 优化器状态。回顾上一篇的 16 bytes 预算——4 张卡一共存了 4 份完全相同的 16 GB，其中 3 份全是冗余！

**ZeRO（Zero Redundancy Optimizer，零冗余优化器）** 的想法非常直观：**既然大家维护的是同一个模型，为什么不把权重、梯度、优化器状态各切一份分摊到不同卡上？平时各管各的 1/D，计算需要用到别的卡那份时再临时借来用？**

课堂上有同学问：“参数都切分到不同卡上了，为什么 ZeRO 仍算数据并行、不算模型并行？”讲师给出的区分标准非常清楚：

- **ZeRO（分片数据并行）**：每张卡依然要针对自己手里的子批数据，**独自走完整个模型的前向和反向**；缺的那部分参数只是临时收集过来算完就释放，核心解决的是**状态冗余与生命周期**。
- **张量并行（TP，模型并行）**：把单层里的矩阵运算拆开，多张卡合力完成**同一条样本**的一层计算。

真实大型训练框架常常把 ZeRO 和 TP、PP 组合使用。

### 3. ZeRO 三阶段分别切了哪一层？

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


交互图解「实验：1B参数、4卡，每卡长期训练状态」见[对应章节源文档](../../content/collections/cme295/l5-zero.md)，构建网站后可在该章节操作。


切记一个阅读误区：看到 ZeRO-3 算出 **4 GB**，绝不要误读成“整个集群总共只需要 4 GB”。四张卡合起来的理想静态总量依然是 `4 × 4 = 16 GB`，ZeRO 只是消灭了“每卡重复存四份”的冗余。

### 4. 为什么表里的 4 GB 不是真实显存峰值？

表格里的数字只算了“平时静态挂在卡上的状态”。真正跑起来时，显存里还会多出好几笔动态开销：

- **前向激活值**：每张卡各自处理自己的子批，激活照样要存或重算。
- **临时收集的完整层参数**：ZeRO-3 算到第 L 层时，需要通过 **All-Gather** 把其他卡保管的第 L 层权重临时拼齐，算完再释放；反向传播后通过 **Reduce-Scatter** 把每块梯度规约并只留给负责更新它的那张卡。
- **通信 bucket、预取缓存与算子工作区**：为了边算边传（隐藏通信耗时），框架通常会提前预取下一层的参数分片。

所以，ZeRO-3 既不是“任何时刻本卡都只接触四分之一参数”，也不代表“把卡数 D 无限加大，单卡显存就能无限趋近于 0”。

### 5. 省显存的代价：没有免费午餐

分片越彻底，跨卡通信、同步和调度就越频繁。当卡间互联带宽较慢时，频繁 all-gather 参数会拖慢训练吞吐。但正如课堂所说：当模型在单卡上根本放不下时，面对的是<strong>“完全跑不起来”和“多花点通信让它跑起来”</strong>的选择——能运行本身就是第一优先级。

而且 DP/ZeRO、TP、PP 并不是四个互斥的单选按钮。实际集群通常在节点内高速互联（如 NVLink）上跑 TP，跨节点用 DP + ZeRO 或 PP，具体组合要依据模型规模、集群拓扑和实测吞吐决定。

### 理解检查

<details><summary>ZeRO-1 会把模型权重也切成每卡一份吗？</summary><p>不会。ZeRO-1 只切分占显存大头的优化器状态；连梯度一起切是 ZeRO-2；连权重也长期分片（用时临时收集）才是 ZeRO-3。</p></details>
<details><summary>ZeRO-3 在 1B 参数 4 卡算例里得出每卡 4 GB，能说明 4 GB 显卡就能跑这个训练吗？</summary><p>不能。4 GB 只是理想化的长期静态状态，完全没有计入激活值、临时 all-gather 的完整层参数、通信 bucket 和算子工作区等峰值开销。</p></details>

来源：PDF 第 71–74 页及课堂 ZeRO 问答；16 GB 状态预算与梯度向量为教学构造。


## 模型并行：TP、PP、CP 与 EP 分别切哪里？

### 1. 先用一张图分清“五维并行”

PDF 第 75–88 页。如果单靠数据并行（DP）仍装不下模型或超长上下文，就需要把**模型计算本身**拆到多张卡上协同完成。业界常把数据并行与四种模型并行合称 **5D Parallelism（五维并行）**——它们不是“谁比谁高级”的排名，而是沿着五个完全不同的维度下刀：

<div class="l5-figure-scroll"><svg viewBox="0 0 600 165" role="img" aria-label="五维并行切分总览：DP 切样本批次，TP 切层内矩阵宽度，PP 切模型层数阶段，CP 切长序列位置，EP 切 MoE 专家网络" style="width:100%;max-width:600px"><text x="300" y="22" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">五维并行（5D Parallelism）：每一维分别切哪一刀？</text><rect x="12" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="66" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">DP</text><text x="66" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">切数据批次</text><text x="66" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">每卡算不同样本</text><text x="66" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">步末同步梯度</text><text x="66" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">（可配 ZeRO）</text><rect x="129" y="38" width="108" height="108" rx="8" fill="var(--selected)" stroke="var(--accent)"/><text x="183" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">TP</text><text x="183" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">切单层宽度</text><text x="183" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">拆矩阵与注意力头</text><text x="183" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">每层内频繁通信</text><text x="183" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">需高速机内互联</text><rect x="246" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="300" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">PP</text><text x="300" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">切模型深度</text><text x="300" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">不同层放不同卡</text><text x="300" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">卡间传激活/梯度</text><text x="300" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">需缓解 Bubble</text><rect x="363" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="417" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">CP</text><text x="417" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">切序列长度</text><text x="417" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">超长文本分段放</text><text x="417" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">轮流交换 K/V</text><text x="417" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">用在线法合并</text><rect x="480" y="38" width="108" height="108" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="534" y="60" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">EP</text><text x="534" y="78" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">切 MoE 专家</text><text x="534" y="100" fill="var(--muted)" font-size="10" text-anchor="middle">各专家放不同卡</text><text x="534" y="116" fill="var(--muted)" font-size="10" text-anchor="middle">Token 路由分发</text><text x="534" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">怕负载不均</text></svg></div>
<p class="l5-figure-caption">图 1 · 五维并行（DP / TP / PP / CP / EP）分工总览（教学示意，对应 PDF 第 75–88 页）。</p>

### 2. Tensor Parallelism（TP）：把同一层的矩阵拆开合算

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

#### 迷你代数验证

设 `X = [1, 2]`、`A` 为 2×2 单位矩阵、`B = [[1, 2], [3, 4]]`（暂用恒等激活代替 `GELU` 方便手算）：

- 直接算：`XB = [1×1 + 2×3, 1×2 + 2×4] = [7, 10]`。
- TP 拆两卡：卡 0 用 `A` 第 1 列得 `[1]`，乘 `B` 第 1 行 `[1, 2]` 得 `[1, 2]`；卡 1 用 `A` 第 2 列得 `[2]`，乘 `B` 第 2 行 `[3, 4]` 得 `[6, 8]`；两卡相加 `[1, 2] + [6, 8] = [7, 10]`，完全一致！（此处仅验分块代数，非完整 FFN 输出。）

多头自注意力同理：把不同注意力头分到不同卡上各自算完，再经输出投影求和。因为**每一层内部**都有通信，TP 极度依赖卡间高速互联（通常放在同一台机器的 NVLink 内部）。

### 3. Pipeline Parallelism（PP）：把层串成工厂流水线

**生活类比**：汽车装配线——1 号工位装底盘（前几层），2 号工位装车身（中间层），3 号工位喷漆（后几层）。

PP 把不同层放到不同 GPU：前向时把激活一层层往后传，反向时把梯度一层层往前传，每张卡还要留着自己的前向激活等反向回来用。

痛点在于 **Bubble（气泡 / 空闲等待）**：如果一整条流水线一次只送 `1` 个 microbatch，1 号卡算完就得干坐着等 2、3、4 号卡算完前向和反向才轮到自己，大量算力白白空转！解决办法是把一个大 batch 切成多个小 **microbatch** 接连送进流水线，把空闲时间槽填满。

<div class="l5-figure-scroll"><svg viewBox="0 0 600 205" role="img" aria-label="流水线并行 Bubble 对比：p=4 个阶段时，m=1 个 microbatch 仅有 25% 利用率（大量空闲气泡），m=4 时前向流水需要 7 个时间槽，利用率提升到约 57.14%" style="width:100%;max-width:600px"><text x="16" y="20" fill="var(--ink)" font-size="12" font-weight="700">简化仅前向流水线（p = 4 阶段）：m = 1 vs m = 4 的时间槽对比</text><text x="16" y="42" fill="var(--muted)" font-size="11" font-weight="600">m = 1（4 槽仅用 4/16 = 25%，其余全是空闲气泡）</text><text x="16" y="66" fill="var(--ink)" font-size="10">GPU 0</text><rect x="64" y="52" width="44" height="20" rx="4" fill="var(--accent)"/><text x="86" y="66" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><rect x="112" y="52" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="160" y="52" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="208" y="52" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><text x="16" y="92" fill="var(--ink)" font-size="10">GPU 1</text><rect x="64" y="78" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="112" y="78" width="44" height="20" rx="4" fill="var(--accent)"/><text x="134" y="92" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><rect x="160" y="78" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="208" y="78" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><text x="16" y="118" fill="var(--ink)" font-size="10">GPU 2</text><rect x="64" y="104" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="112" y="104" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="160" y="104" width="44" height="20" rx="4" fill="var(--accent)"/><text x="182" y="118" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><rect x="208" y="104" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><text x="16" y="144" fill="var(--ink)" font-size="10">GPU 3</text><rect x="64" y="130" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="112" y="130" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="160" y="130" width="44" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="208" y="130" width="44" height="20" rx="4" fill="var(--accent)"/><text x="230" y="144" fill="var(--on-accent)" font-size="10" text-anchor="middle">mb1</text><text x="290" y="42" fill="var(--accent)" font-size="11" font-weight="600">m = 4（7 槽用 16/28 ≈ 57.14%，气泡明显缩窄）</text><rect x="290" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="309" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="331" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="350" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="372" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="391" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="413" y="52" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="66" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><rect x="454" y="52" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="495" y="52" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="536" y="52" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="290" y="78" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="331" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="350" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="372" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="391" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="413" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="454" y="78" width="38" height="20" rx="4" fill="var(--accent)"/><text x="473" y="92" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><rect x="495" y="78" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="536" y="78" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="290" y="104" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="331" y="104" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="372" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="391" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="413" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="454" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="473" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="495" y="104" width="38" height="20" rx="4" fill="var(--accent)"/><text x="514" y="118" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><rect x="536" y="104" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="290" y="130" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="331" y="130" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="372" y="130" width="38" height="20" rx="4" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="3 2"/><rect x="413" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="432" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">1</text><rect x="454" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="473" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">2</text><rect x="495" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="514" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">3</text><rect x="536" y="130" width="38" height="20" rx="4" fill="var(--accent)"/><text x="555" y="144" fill="var(--on-accent)" font-size="9" text-anchor="middle">4</text><text x="300" y="176" fill="var(--muted)" font-size="10" text-anchor="middle">实心格 = 正在计算，虚线格 = 空闲等待（Bubble）；增加 microbatch 数 m 可把启动与收尾空闲摊薄</text><text x="300" y="194" fill="var(--muted)" font-size="10" text-anchor="middle">理想仅前向模型：利用率 = m / (m + p − 1)，p = 4 时 m = 16 可达 84.21%</text></svg></div>
<p class="l5-figure-caption">图 2 · 流水线并行（PP）的空闲气泡示意（教学简化仅前向模型，对应 PDF 第 77–78 页）。</p>

按这个简化前向模型：若有 `p` 个耗时相等的阶段、`m` 个 microbatch，总耗时 `m + p − 1` 个时间槽，理论利用率为 `m / (m + p − 1)`。当 `p = 4` 时：`m = 1` 只有 `25%`，`m = 4` 升到约 `57.14%`，`m = 16` 可达约 `84.21%`。注意这是理想仅前向模型，真实训练还需管理反向调度（如 1F1B）、激活显存和各阶段负载均衡。

### 4. Context Parallelism（CP）：把同一篇超长文章分段接力

**生活类比**：一本十万字的书单卡装不下，拆成两半交给卡 A 和卡 B。每人固定拿着自己那一半的 Query（问题），再把各自的 K/V 卡片打包轮流传给邻居看一遍。

两块时（典型如 Ring Attention）：
1. 第 1 轮：卡 A 用 `Q_A` 算 `K_A / V_A`，卡 B 用 `Q_B` 算 `K_B / V_B`。
2. 交换 K/V 块。
3. 第 2 轮：卡 A 用 `Q_A` 算 `K_B / V_B`，卡 B 用 `Q_B` 算 `K_A / V_A`。

**关键易错点**：拿到两轮输出后，**绝对不能各算一次 Softmax 然后直接求平均！** 因为两块的分母（指数和）与最大值完全不同，必须借用前文 FlashAttention 的**在线 Softmax 重缩放统计**来精确合并。同时因果 mask 依然生效：靠前的位置绝不能因为收到了后面的 K/V 就偷看未来。CP 只是分摊超长序列的显存与计算，并不把长文切成互不相关的独立样本，也不消除密集注意力的总算术量。

### 5. Expert Parallelism（EP）：Token 按专长去找专家

**生活类比**：大型医院分诊台——挂号（Router）决定每位病人（Token）该去内科还是外科，不必把所有科室搬到一间诊室。

在混合专家模型（MoE）里，不同专家的 FFN 权重分别放在不同 GPU 上。注意力层算完后，Router 为每个 token 挑出目标专家，通过 **All-to-All Dispatch** 把 token 发送到对应专家所在的卡上算 FFN，算完再 **Combine** 送回原逻辑位置。

共享注意力部分仍可叠加其他并行策略。EP 常见的痛点是**热点与负载不均**（如果太多 token 涌向同一张卡上的热门专家，其他卡就得干等）以及跨卡 All-to-All 通信。因此面对 MoE 模型，单看“总参数量”既推不出每步实际激活参数，也推不出真实吞吐。

### 6. 五维并行怎样组合？卡数是相乘不是相加

教学组网算例：当 `DP = 2`、`TP = 2`、`PP = 2` 且三轴独立时，需要的总 GPU 数是 **`2 × 2 × 2 = 8` 张**，而不是 `2 + 2 + 2 = 6` 张！如果系统再叠加 EP 或 CP，要看它们是否复用了现有通信组，不能机械地把所有维度无条件再乘一遍。

为什么不能无限加卡、无限并行？因为卡越多，单卡分到的计算越碎、利用率越低，流水线失衡与跨卡通信等待也会急剧放大。评估训练成本时，要看完成整个任务消耗的**总 GPU 小时数**（租卡按卡×小时收费），而不是只看单步墙钟时间变短了多少。

### 理解检查

<details><summary>把不同的注意力头分到不同 GPU，和把不同的层分到不同 GPU，本质区别是什么？</summary><p>前者是层内的张量并行（TP），每层内部都需要汇总结果，对卡间互联带宽要求极高；后者是跨层的流水线并行（PP），卡间只传层边界的激活与梯度，但要面对流水线气泡问题。</p></details>
<details><summary>Context Parallelism（CP）里，各块算完局部注意力输出后，能直接求平均得到最终输出吗？</summary><p>不可以。各块局部 Softmax 的最大值和分母之和都不同，必须像在线 Softmax 那样保存并重缩放合并最大得分、分母与分子统计，才能恢复精确的全局注意力。</p></details>

来源：PDF 第 75–88 页；矩阵分块手算、五维总览与理想流水线气泡模型为教学补充。


## 推理瓶颈：Prefill、Decode 与 Roofline

### 1. 输入 1 万字和输出 1 万字，工作完全不一样

PDF 第 89–96 页用一个很形象的小熊故事做对比：

- **场景 A**：输入 `10,000` 个 token 的长篇描述，模型只总结输出 `10` 个 token。
- **场景 B**：输入 `10` 个 token（“给我讲个睡前小熊故事”），模型一口气写 `10,000` 个 token。

哪一个通常更快？**场景 A 往往快得多！** 原因在于大模型推理天然分两个完全不同的阶段：

- **Prefill（预填充，处理输入）**：用户的 `10,000` 个输入 token 一开始就全部已知，可以像训练时一样（带着因果 mask，不能偷看未来）**一次性并行矩阵乘法**算出所有位置的 K、V 和首个输出 token。
- **Decode（解码，生成输出）**：自回归模型必须**一个词一个词往外蹦**——没采出第 100 个 token，就绝算不了第 101 个 token，因此生成 `10,000` 个 token 就要老老实实串行跑近一万轮！

当然，这只是核心直觉，输入/输出长度本身并不能保证任何真实部署里谁绝对更快：排队时间、长上下文注意力、并发 batch 大小和硬件配置都会影响实际耗时。

### 2. 用户感受到的“慢”，拆成哪三个指标？

课件约定把产出第 1 个 token 的初始计算归入 Prefill，整条请求的时间线可以清晰拆成三段：

```text
TTFT = T_queue + T_prefill              （首字延迟：Time To First Token）
TTLT ≈ TTFT + (O − 1) × TPOT            （总耗时：Time To Last Token）
```

其中 `O` 是输出 token 总数，**TPOT（Time Per Output Token）** 是首字之后平均每蹦出一个新 token 的间隔（当 `O = 1` 时没有后续间隔，自然不能再除以 `O − 1`）。

<div class="l5-figure-scroll"><svg viewBox="0 0 600 175" role="img" aria-label="请求延迟时间线示意：排队 0.10 s 加 Prefill 0.40 s 得到 TTFT 0.50 s 产出第 1 个 token，随后 10 个 TPOT 间隔各 0.03 s 产出第 2 到第 11 个 token，总耗时 TTLT 为 0.80 s" style="width:100%;max-width:600px"><text x="16" y="22" fill="var(--ink)" font-size="12" font-weight="700">一次请求的时间线拆解（教学例子：O = 11 个输出 token）</text><rect x="16" y="42" width="66" height="42" rx="6" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="49" y="60" fill="var(--muted)" font-size="11" font-weight="600" text-anchor="middle">排队</text><text x="49" y="75" fill="var(--muted)" font-size="10" text-anchor="middle">0.10 s</text><rect x="86" y="42" width="166" height="42" rx="6" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="169" y="60" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">Prefill（并行处理输入）</text><text x="169" y="75" fill="var(--ink)" font-size="10" text-anchor="middle">0.40 s → 产出第 1 个 token</text><rect x="256" y="42" width="328" height="42" rx="6" fill="var(--accent)"/><text x="420" y="60" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">Decode（串行逐个生成后 10 个 token）</text><text x="420" y="75" fill="var(--on-accent)" font-size="10" text-anchor="middle">10 × 0.03 s = 0.30 s（每格约 1 个 TPOT）</text><path d="M16 102 H252" stroke="var(--accent)" stroke-width="1.8"/><path d="M16 96 V108 M252 96 V108" stroke="var(--accent)" stroke-width="1.8"/><text x="134" y="120" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">TTFT = 0.50 s</text><path d="M256 102 H584" stroke="var(--diagram-arrow)" stroke-width="1.8"/><path d="M256 96 V108 M584 96 V108" stroke="var(--diagram-arrow)" stroke-width="1.8"/><text x="420" y="120" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">(11 − 1) × TPOT = 0.30 s</text><path d="M16 140 H584" stroke="var(--ink)" stroke-width="1.5"/><path d="M16 134 V146 M584 134 V146" stroke="var(--ink)" stroke-width="1.5"/><text x="300" y="162" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">总耗时 TTLT = 0.50 + 0.30 = 0.80 s（若输出增至 101 个 token，保持不变则 TTLT = 3.50 s）</text></svg></div>
<p class="l5-figure-caption">图 1 · 请求延迟时间线：Queue、Prefill、Decode 与 TTFT / TPOT / TTLT 的对应关系（教学示意，对应 PDF 第 92–93 页）。</p>

讲师特别指出了一个很实用的工程视角：**基础设施团队最盯紧的是 TTFT 和 TPOT**，而不是单看 TTLT。因为 TTLT 强依赖于模型自己思考了多少推理步、或者用户要求写多长的故事，不能单靠 TTLT 判定底层系统慢不慢。另外，不同服务平台对网络耗时、流式缓冲、隐藏思考 token 的统计口径可能不同，对比指标前要先统一口径——用户屏幕上看到的第一个字，未必等于模型内部吐出的第 1 个 token。

### 3. 系统吞吐 ≠ 单请求延迟

把很多用户的请求打包成一个大 batch 一起跑，确实能把整张显卡“每秒吐出的总 token 数（系统吞吐）”推高；但对某一位正在干等的用户来说，排队凑 batch 反而可能让他的 TTFT 变慢。因此评估推理服务时，需要同时汇报**系统吞吐、单请求 TTFT、TPOT 和尾延迟（如 P99）**，不能只拿一个 “tokens/s” 概括一切。

课件也展示了当时几家主流 API 的定价截图：输出 token 往往比输入 token 贵约 5 倍，缓存命中的输入则可能便宜到约 1/10。这反映了串行解码占用硬件更久的现实，但计费同时受商业与产品策略影响，**不能把 5 倍或 10 倍当成固定物理定律，更不能直接从价格反推 FLOPs**。

### 4. Roofline 模型：一眼看穿卡在“搬运”还是“计算”

PDF 第 97–102 页引入了计算机体系结构里最经典的 **Roofline（屋顶线）模型**，帮我们定量回答：“某个算子在某张显卡上，到底是被算力卡死了，还是被显存带宽卡死了？”

先认识一个核心比值——**算术强度 `I`（Arithmetic Intensity）**：可以把它理解成“**厨师每从仓库搬来 1 字节食材，在操作台上能切出多少次计算**”。

```text
F：执行的总运算量（FLOPs）
M：在所分析内存层次搬运的总字节数（bytes）
I = F / M：算术强度（FLOPs / byte）
C：硬件峰值计算吞吐（FLOP/s）
W：硬件内存带宽（bytes/s）

可达吞吐上界 ≤ min(C, W × I)
理想耗时下界 ≥ max(F / C, M / W)
```

把算术强度 `I` 画在横轴、可达吞吐画在纵轴，就能画出那条形似“斜坡 + 平屋顶”的折线：

<div class="l5-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="Roofline 屋顶图：C = 100 TFLOP/s，W = 1 TB/s，拐点 Ridge Point 在 I = 100 FLOPs/byte。左侧 I = 10 处落在斜坡上仅达 10 TFLOP/s（受带宽限制），右侧 I = 200 落在平屋顶上达 100 TFLOP/s（受计算限制）" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Roofline 模型示意图（教学硬件：C = 100 TFLOP/s，W = 1 TB/s）</text><rect x="76" y="36" width="234" height="134" fill="var(--soft)" opacity="0.65"/><rect x="310" y="36" width="254" height="134" fill="var(--selected)" opacity="0.45"/><line x1="76" y1="170" x2="564" y2="170" stroke="var(--ink)" stroke-width="1.5"/><line x1="76" y1="170" x2="76" y2="34" stroke="var(--ink)" stroke-width="1.5"/><line x1="310" y1="56" x2="310" y2="170" stroke="var(--muted)" stroke-dasharray="4 3"/><polyline points="76,170 310,56 558,56" fill="none" stroke="var(--accent)" stroke-width="3"/><circle cx="100" cy="158" r="5" fill="var(--accent)"/><circle cx="310" cy="56" r="5.5" fill="var(--ink)"/><circle cx="480" cy="56" r="5" fill="var(--accent)"/><text x="172" y="68" fill="var(--muted)" font-size="11" font-weight="700" text-anchor="middle">Memory-bound（搬运受限区）</text><text x="172" y="84" fill="var(--muted)" font-size="10" text-anchor="middle">常见于小 batch Decode</text><text x="438" y="80" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">Compute-bound（算力受限区）</text><text x="438" y="96" fill="var(--muted)" font-size="10" text-anchor="middle">常见于优化好的 Prefill</text><line x1="106" y1="158" x2="124" y2="158" stroke="var(--accent)" stroke-width="1.2"/><text x="128" y="162" fill="var(--ink)" font-size="10" font-weight="600">I = 10 → 上界 10 TFLOP/s</text><text x="310" y="45" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">Ridge Point: I = 100</text><text x="480" y="45" fill="var(--accent)" font-size="10" font-weight="600" text-anchor="middle">I = 200 → 上界 100 TFLOP/s</text><text x="70" y="60" fill="var(--ink)" font-size="10" text-anchor="end">100</text><text x="70" y="174" fill="var(--muted)" font-size="10" text-anchor="end">0</text><text x="310" y="186" fill="var(--ink)" font-size="10" text-anchor="middle">100</text><text x="480" y="186" fill="var(--ink)" font-size="10" text-anchor="middle">200</text><text x="320" y="205" fill="var(--muted)" font-size="11" text-anchor="middle">算术强度 I = F / M（FLOPs / byte）｜ 纵轴：可达吞吐（TFLOP/s）</text></svg></div>
<p class="l5-figure-caption">图 2 · Roofline 屋顶线：斜坡由带宽 W × I 决定，水平屋顶由峰值算力 C 决定，交点为 Ridge Point（教学示意图，线性坐标从原点出发，对应 PDF 第 101–102 页）。</p>

- **斜坡（Memory-bound）**：当 `I < C / W`（拐点称为 **Ridge Point**）时，每搬 1 字节干的活太少，大厨都在等搬运，再堆算力也没用。
- **平屋顶（Compute-bound）**：当 `I ≥ C / W` 时，数据复用足够高，吞吐顶到硬件峰值算力 `C`。

在下面实验里切换 `I = 10`、`100`、`200`，核对每个点的理论吞吐上限：


交互图解「实验：100 TFLOP/s算力、1 TB/s带宽」见[对应章节源文档](../../content/collections/cme295/l5-latency-roofline.md)，构建网站后可在该章节操作。


务必记住两个细节：第一，斜坡是 `带宽 W × 强度 I`，**绝不是**拿“显存容量 GB”去乘强度；第二，Roofline 是**乐观上界**（假设搬运与计算完美重叠、不计通信和调度开销），实际跑分往往低于屋顶线。

### 5. 为什么 Decode 常常卡在显存带宽（Memory-bound）？

用一道简化算例立刻看穿本质：看一个权重主导的线性层，有 `P` 个 BF16 权重（共 `2P` bytes）。如果当前 batch 里有 `b` 条并发序列共享这一次权重读取，每条序列做一步矩阵向量乘大约消耗 `2P` FLOPs：

```text
总运算量 F ≈ 2Pb，总权重搬运 M_weights ≈ 2P
→ 权重算术强度 I_weights = F / M_weights ≈ b FLOPs / byte
```

看到了吗？**当 `b = 1`（只服务一条请求做 Decode）时，你把几百 GB 的模型权重全部从 HBM 搬到片上，结果每个权重只乘加了一次就扔掉了！** 算术强度 `I ≈ 1`，远远低于现代 GPU 动辄上百的 Ridge Point，计算单元 99% 的时间都在发呆！

调大并发 `batch size b` 可以把一次搬上来的权重复用 `b` 次，直接拉高算术强度和系统吞吐；而 Prefill 阶段一条长输入本身就带着成百上千个位置一起乘，复用率天然很高，因此优化得当时更容易落到 Compute-bound 区。不过真实长上下文还要读取巨大的 KV Cache、叠加其他算子，因此不能机械背诵“Decode 永远带宽受限、Prefill 永远算力受限”，还是要回到实测。

### 理解检查

<details><summary>Roofline 算出某算子的上界是 10 TFLOP/s，说明实测一定能跑到 10 TFLOP/s 吗？</summary><p>不是。Roofline 给出的是理想条件下的乐观上界；真实运行中的 kernel 效率、同步等待、调度与非矩阵算子开销都可能让实测更低。</p></details>
<details><summary>输入从 1000 个 token 涨到 10000 个 token，既然 Prefill 可以并行，是不是就几乎免费了？</summary><p>绝对不是。计算量（尤其注意力的 n² 项）和 KV 缓存占用都会显著增长；并行只是说明它不必像自回归 Decode 那样每出一个词都要串行等待上一轮采样。</p></details>

来源：PDF 第 89–102 页；时间线算例、Roofline 示意图与 `I ≈ b` 推导为教学补充。


## KV Cache 与分页：不重算，也不乱占空间

### 1. 为什么可以缓存过去的 K 和 V（却不用存旧 Q）？

PDF 第 104–109 页。自回归解码一步只生成一个新 token。在因果 Decoder 里，**已经算过的前缀位置永远看不到未来的新 token**——因此只要模型权重、位置和前缀都没变，前面每个位置在每一层算出的 K 和 V 就永远不会改变！

把它们存进 **KV Cache** 后，每生成一个新 token，模型只需要为这 **1 个新位置**算自己的 `Q、K、V`，再拿这个新 `Q` 去和缓存里的历史 `K、V` 做注意力即可，省去了每一轮把整段前缀重新投影一遍的巨大浪费。

初学者常追问两个问题：

- **为什么通常不存旧 Q？** 因为旧位置的输出早就算完了；未来新位置只用自己的新 `Q` 去查询历史 `K` 和 `V`，不再需要旧位置的 `Q`。
- **有了 KV Cache，上下文越长就免费了吗？** 不是！虽然不用重算前缀投影，但每生成一个新 token，依然要把所有允许的历史 `K、V` 从 HBM 读出来做点积和加权求和，上下文越长，读取和注意力计算依然越贵。

### 2. KV Cache 到底吃多少显存？

对于等长 batch、K 与 V 维度相同的简化模型，KV 缓存总字节数为：

```text
KV bytes = 2 × L × B × T × H_kv × d_h × b_elem
```

每个因子都很直观：`2` 代表 K 和 V 两份，`L` 是层数，`B` 是活跃并发序列数，`T` 是缓存长度，`H_kv` 是 **KV 头数**（注意不是 Query 头数！），`d_h` 是每个头的维度，`b_elem` 是每元素字节数（如 BF16 为 2）。如果不同请求长度不一，把 `B × T` 换成各序列有效长度之和即可。

代入一组典型数字：`L = 32`、`B = 1`、`T = 4096`、`H_kv = 8`、`d_h = 128`、`b_elem = 2`：

```text
2 × 32 × 1 × 4096 × 8 × 128 × 2 = 536,870,912 bytes = 512 MiB
```

并发数一涨到 `B = 4`，单单 KV Cache 就要 **2 GiB**——而且还没算分页余量、元数据和模型本身权重！高并发服务时，显存往往不是被权重撑爆的，而是被成百上千条请求的 KV Cache 撑爆的。

### 3. 先分清容易混为一谈的三种“缓存”

| 名称 | 存的是什么 | 解决什么问题 |
| --- | --- | --- |
| 请求内 KV 缓存 | 当前请求已生成前缀的 K/V | 避免每个 decode 步重算前缀 |
| 跨请求／多轮前缀缓存（Prefix caching） | 完全匹配前缀的 KV 块（如共享系统提示或前几轮对话） | 后续请求直接复用，省掉重复 Prefill |
| 答案缓存（Response cache） | 完整的最终回答文本 | 命中时可能连模型都不用跑 |

课件展示的“缓存输入便宜约 1/10”的 API 计费，主要指**第二类（跨请求/多轮前缀缓存）**，并不是说单次请求内部每步 decode 复用 KV 都会另行按缓存输入计费。

前缀复用有严格前提：token 序列、位置、模型版本及影响输出的配置必须**逐项完全一致**——意思相近的同义句不会产生相同的 KV。线上多租户服务还必须做好租户隔离、缓存失效与隐私保护，绝不能让用户 A 的前缀缓存泄漏给用户 B。

### 4. 朴素连续预留为什么会浪费大量显存？

假如你运营一个推理服务，接口允许每条请求最多输出 2048 个 token，但发来提示时你根本不知道模型写 30 个词就会停，还是会写满 2048 个词。

如果采用最朴素的**连续内存预留**：每条请求一进来，就按最大长度在显存里圈一大块连续空间。结果立刻出现三种浪费：

- **预留浪费（Reservation waste）**：模型只写了 50 个词就结束，提前圈走的那一大片未来空间在整条请求运行期间别人全用不了。
- **外部碎片（External fragmentation）**：不同长度的请求来来走走，释放后留下许多东一块、西一块的小空洞，合起来够大却拼不成一条新请求要的连续大块。
- **内部碎片（Internal fragmentation）**：哪怕改成按固定块分配，每条请求最后一个块没填满的尾巴也会有少量空槽。

### 5. PagedAttention：借用操作系统“虚拟内存分页”

PDF 第 111–120 页。操作系统几十年前就遇到过完全一样的问题：怎么把变长文件存进内存而不要求一大片连续空间？答案是**分页（Paging）**！

**PagedAttention** 把每条请求的逻辑 token 序列切成固定大小的块（例如每块装 `B` 个 token 的 KV），物理显存也划成同样大小的物理块。每条请求只需维护一张极小的**逻辑块 → 物理块映射表（Block Table）**，物理块完全不必相邻，注意力 kernel 计算时按表寻址读取即可：

<div class="l5-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="朴素连续预留与 PagedAttention 对比：左侧连续预留产生大块不可用预留浪费和外部空洞，右侧 PagedAttention 通过块表把逻辑块 0、1、2 映射到不连续的物理块 7、2、9，释放后可立刻复用" style="width:100%;max-width:600px"><text x="140" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">朴素连续预留：大段浪费与碎片</text><rect x="16" y="36" width="248" height="46" rx="7" fill="var(--card)" stroke="var(--diagram-line)"/><rect x="20" y="40" width="54" height="38" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="47" y="63" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Prompt</text><rect x="78" y="40" width="58" height="38" rx="4" fill="var(--accent)"/><text x="107" y="63" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">实际输出</text><rect x="140" y="40" width="120" height="38" rx="4" fill="var(--soft)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="200" y="57" fill="var(--muted)" font-size="10" text-anchor="middle">为最大长度预留</text><text x="200" y="71" fill="var(--muted)" font-size="9" text-anchor="middle">空占不可用（预留浪费）</text><rect x="16" y="96" width="248" height="46" rx="7" fill="var(--card)" stroke="var(--diagram-line)"/><rect x="20" y="100" width="66" height="38" rx="4" fill="var(--soft)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="53" y="123" fill="var(--muted)" font-size="10" text-anchor="middle">零散空洞</text><rect x="90" y="100" width="96" height="38" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="138" y="123" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">请求 B（连续）</text><rect x="190" y="100" width="70" height="38" rx="4" fill="var(--soft)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="225" y="123" fill="var(--muted)" font-size="10" text-anchor="middle">外部碎片</text><text x="140" y="168" fill="var(--muted)" font-size="10" text-anchor="middle">新请求想要连续大块，却塞不进两处小洞</text><line x1="282" y1="28" x2="282" y2="196" stroke="var(--line)" stroke-dasharray="3 3"/><text x="442" y="20" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">PagedAttention：逻辑连续、物理分散</text><rect x="298" y="40" width="74" height="32" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="335" y="60" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">逻辑块 0</text><rect x="298" y="80" width="74" height="32" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="335" y="100" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">逻辑块 1</text><rect x="298" y="120" width="74" height="32" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="335" y="140" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">逻辑块 2</text><rect x="394" y="48" width="74" height="96" rx="7" fill="var(--card)" stroke="var(--accent)"/><text x="431" y="68" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">块表</text><text x="431" y="88" fill="var(--ink)" font-size="10" text-anchor="middle">0 → 物理 7</text><text x="431" y="108" fill="var(--ink)" font-size="10" text-anchor="middle">1 → 物理 2</text><text x="431" y="128" fill="var(--ink)" font-size="10" text-anchor="middle">2 → 物理 9</text><path d="M372 56 H392 M372 96 H392 M372 136 H392" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M468 84 L496 116 M468 104 L496 56 M468 124 L496 154" stroke="var(--accent)" stroke-width="1.5"/><rect x="498" y="38" width="84" height="30" rx="5" fill="var(--accent)"/><text x="540" y="57" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">物理块 2</text><rect x="498" y="74" width="84" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="540" y="90" fill="var(--muted)" font-size="9" text-anchor="middle">其他请求 / 空闲</text><rect x="498" y="104" width="84" height="30" rx="5" fill="var(--accent)"/><text x="540" y="123" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">物理块 7</text><rect x="498" y="140" width="84" height="30" rx="5" fill="var(--accent)"/><text x="540" y="159" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">物理块 9</text><text x="442" y="192" fill="var(--muted)" font-size="10" text-anchor="middle">按需追加新块，释放的块立即可给其他请求复用；仅块尾有少量内部碎片</text></svg></div>
<p class="l5-figure-caption">图 1 · 朴素连续预留的碎片浪费 vs PagedAttention 逻辑块到物理块的块表映射（教学示意，对应 PDF 第 111–120 页）。</p>

```text
某请求：逻辑块 0、1、2 → 物理块 7、2、9
请求结束或释放物理块 2 后，这块立刻可分配给任意其他请求
```

务必分清：**PagedAttention 并没有把注意力变成稀疏注意力**！逻辑上新 token 依然会关注所有允许的历史 token，改变的只是物理显存的摆放与寻址方式。

试着在下面的实验里切换块长 `4`、`8`、`16`，看看三条长度分别为 `[5, 9, 13]`（有效共 `27` token）的请求在不同块大小下的块尾浪费变化：


交互图解「实验：有效长度5、9、13，换块大小会怎样？」见[对应章节源文档](../../content/collections/cme295/l5-kv-paging.md)，构建网站后可在该章节操作。


对照手算：块长 `4` 时分别分配 `[8, 12, 16]`，共 `36` 个 token 槽、尾部浪费 `9`；块长 `8` 时分别分配 `[8, 16, 16]`，共 `40` 槽、浪费 `13`。注意一个“token 槽”存放的是该 token 对应全部层与 KV 头的信息，不是 1 个字节。

### 6. 块越小越好吗？

不是！这里存在清晰的工程权衡：

- **块太小**：每条请求的块尾内部碎片确实更少，但块表变长、地址查找开销增大，且 GPU kernel 读取太零碎的内存块会降低访存效率。
- **块太大**：查表和管理开销小，但每条请求最后一个块的尾部浪费重新变大。

课件举 `B = 16` 作为常见量级示例，但并非所有后端硬件的唯一最优值。此外，分页机制虽然大幅提升了并发承载能力，却**不会创造无限显存，也不会把 KV 数据本身压缩成更少向量**——系统调度器仍需处理并发上限、驱逐（eviction）或重计算。想把 KV 数据本身变少、变短，就要看下一篇的 GQA 和 MLA。

### 理解检查

<details><summary>开了 KV Cache，是不是就不再计算注意力了？</summary><p>不是。KV Cache 省掉的是把旧前缀重新做线性投影等重复计算；新 token 依然要拿自己的新 Q 去读取历史 K/V 并完成点积、Softmax 和加权求和。</p></details>
<details><summary>PagedAttention 会自动丢弃离得较远的历史 token 吗？</summary><p>不会。它只改变物理显存的切块与映射管理，逻辑上能看到哪些历史 token 仍完全由模型架构与因果 mask 决定。</p></details>

来源：PDF 第 103–120 页；缓存容量算例、虚拟内存类比、块表对比图与碎片数字为教学构造。


## GQA 与 MLA：KV 向量更少，也更短

### 1. 分页只管摆放，还能把 KV 数据本身变小吗？

PDF 第 121–137 页。上一篇的 PagedAttention 把显存整理得井井有条，但每个 token 依然带着一大串 K、V 向量。接下来自然要问：**能不能把要存的 KV 数据本身也变少、变短？**

两种思路分别从不同角度动刀：

- **GQA（Grouped-Query Attention，分组查询注意力）**：让多个 Query 头**共用**同一组 K/V，直接减少**向量个数**（好比以前 12 个人每人买一套工具书，现在每组共看 1 套）。
- **MLA（Multi-head Latent Attention，多头潜在注意力）**：把所有头的 K、V 压缩成**一个极短的共享潜变量 `c_t`** 存进缓存，显著压短**向量长度**（好比不存整套厚书，只存一页高密度浓缩笔记，用时再展开）。

需要特别留意（课堂口述中也专门点明）：PagedAttention 可以与两者配合，但 **GQA 和 MLA 往往是二选一的架构路线，而不是随便叠在一起的三个免费开关**，具体要看模型本身怎么设计的。

### 2. GQA：多组 Query 共享 K/V

设模型有 `H_q` 个 Query 头、`H_kv` 组 Key/Value 头（通常 `H_q` 能被 `H_kv` 整除）：

| 架构 | KV 头数 `H_kv` | 共享关系 |
| --- | --- | --- |
| MHA（多头注意力） | `H_kv = H_q` | 每个 Query 头各配一套专属 K/V |
| GQA（分组查询注意力） | `1 < H_kv < H_q` | 每组若干个 Query 头共享一套 K/V |
| MQA（多查询注意力） | `H_kv = 1` | 全部 Query 头共用唯一一套 K/V |

别误解成“把 Query 头也删到只剩 `H_kv` 个”！每个 Query 头依然保留自己独立的查询投影，只是去查共享的 K/V。

<div class="l5-figure-scroll"><svg viewBox="0 0 600 245" role="img" aria-label="上半部分对比 MHA 4Q配4KV、GQA 4Q共享2KV、MQA 4Q共用1KV；下半部分示意 MLA 用 W_down 把 h_t 压成小潜变量 c_t 存入 KV 缓存，再经 W_upK 和 W_upV 展开为多头 K 和 V" style="width:100%;max-width:600px"><text x="16" y="20" fill="var(--ink)" font-size="12" font-weight="700">1）减少 KV 数量：MHA vs GQA vs MQA（以 4 个 Query 头为例）</text><rect x="16" y="32" width="176" height="84" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="104" y="49" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">MHA（4 Q → 4 KV）</text><rect x="28" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="44" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q1</text><rect x="68" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="84" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q2</text><rect x="108" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="124" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q3</text><rect x="148" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="164" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q4</text><rect x="28" y="90" width="32" height="18" rx="4" fill="var(--accent)"/><text x="44" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV1</text><rect x="68" y="90" width="32" height="18" rx="4" fill="var(--accent)"/><text x="84" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV2</text><rect x="108" y="90" width="32" height="18" rx="4" fill="var(--accent)"/><text x="124" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV3</text><rect x="148" y="90" width="32" height="18" rx="4" fill="var(--accent)"/><text x="164" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV4</text><path d="M44 76 V90 M84 76 V90 M124 76 V90 M164 76 V90" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="212" y="32" width="176" height="84" rx="8" fill="var(--selected)" stroke="var(--accent)"/><text x="300" y="49" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">GQA（4 Q → 2 KV）</text><rect x="224" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="240" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q1</text><rect x="264" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="280" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q2</text><rect x="304" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="320" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q3</text><rect x="344" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="360" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q4</text><rect x="242" y="90" width="38" height="18" rx="4" fill="var(--accent)"/><text x="261" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV1</text><rect x="322" y="90" width="38" height="18" rx="4" fill="var(--accent)"/><text x="341" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV2</text><path d="M240 76 L256 90 M280 76 L266 90 M320 76 L336 90 M360 76 L346 90" stroke="var(--accent)" stroke-width="1.4"/><rect x="408" y="32" width="176" height="84" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="496" y="49" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">MQA（4 Q → 1 KV）</text><rect x="420" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="436" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q1</text><rect x="460" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="476" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q2</text><rect x="500" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="516" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q3</text><rect x="540" y="58" width="32" height="18" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="556" y="71" fill="var(--ink)" font-size="9" text-anchor="middle">Q4</text><rect x="474" y="90" width="44" height="18" rx="4" fill="var(--accent)"/><text x="496" y="103" fill="var(--on-accent)" font-size="9" text-anchor="middle">KV1</text><path d="M436 76 L488 90 M476 76 L493 90 M516 76 L499 90 M556 76 L504 90" stroke="var(--diagram-arrow)" stroke-width="1.3"/><line x1="16" y1="130" x2="584" y2="130" stroke="var(--line)" stroke-dasharray="3 3"/><text x="16" y="150" fill="var(--accent)" font-size="12" font-weight="700">2）压缩 KV 长度：MLA（只缓存一个极短的共享潜变量 c_t）</text><rect x="16" y="164" width="90" height="54" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="61" y="187" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">隐状态 h_t</text><text x="61" y="204" fill="var(--muted)" font-size="10" text-anchor="middle">d_model 维</text><path d="M108 191 H158" stroke="var(--accent)" stroke-width="1.8"/><path d="M152 186 L160 191 L152 196" fill="none" stroke="var(--accent)" stroke-width="1.8"/><text x="133" y="182" fill="var(--muted)" font-size="9" text-anchor="middle">W_down</text><rect x="162" y="160" width="144" height="62" rx="8" fill="var(--accent)"/><text x="234" y="183" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">缓存潜变量 c_t</text><text x="234" y="201" fill="var(--on-accent)" font-size="10" text-anchor="middle">仅 d_c 维（跨头共享）</text><text x="234" y="215" fill="var(--on-accent)" font-size="9" text-anchor="middle">只存这一份！</text><path d="M308 179 H364 M308 203 H364" stroke="var(--accent)" stroke-width="1.6"/><path d="M358 175 L365 179 L358 183 M358 199 L365 203 L358 207" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="336" y="172" fill="var(--muted)" font-size="9" text-anchor="middle">W_upK</text><text x="336" y="217" fill="var(--muted)" font-size="9" text-anchor="middle">W_upV</text><rect x="368" y="162" width="216" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="476" y="179" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">各头展开 k_t（或矩阵吸收到 q 端）</text><rect x="368" y="194" width="216" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="476" y="211" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">各头展开 v_t（各头投影互不相同）</text></svg></div>
<p class="l5-figure-caption">图 1 · 头共享（MHA / GQA / MQA）与潜在表示压缩（MLA 简化内容分支）示意（教学重绘，对应 PDF 第 122–134 页）。</p>

在层数、长度、头维度与精度完全相同的条件下，KV 缓存体积精确按 `H_kv / H_q` 缩放：

- 课件举了 Qwen3.8-Flash-Next 的例子：`H_q = 24`、`H_kv = 2`，KV 缓存只剩 `2 / 24 = 1 / 12`，直接省下 **91.6667%**！但切记这只是 **KV 缓存**省了 91.6667%，不等于整机总显存或总推理时间也省 91.6667%。
- 回到上一篇的 32 层、4096 长度、BF16 算例（设 `H_q = 32`）：MHA 需要 **2 GiB**，GQA（`H_kv = 8`）降到 **512 MiB**，MQA（`H_kv = 1`）更是降到 **64 MiB**（仅算 KV，不含分页余量）。

### 3. 能直接把训好的 MHA 模型强行合并成 GQA 吗？

不能假定无损！让多个头共享 K/V 会改变模型的表达能力，通常需要在预训练阶段就选定 GQA，或者在合并权重后继续微调恢复质量。另外，MQA 也并非“一律不能用”或必然质量很差——具体效果取决于任务与训练配方，本质是质量、速度与显存容量之间的工程权衡（模型训练团队通常通过消融实验挑选合适的 `H_kv`）。

### 4. MLA：让所有头共享一个小潜变量

MLA 的标准全称是 **Multi-head Latent Attention**（课件与口述有时简说成 Multi-latent Attention）。它的巧思是：既然每个 token 的多头 K 和 V 都来自同一个隐藏状态 `h_t`，为什么不先把它压进一个很短的共享低维潜变量 `c_t`，只缓存 `c_t`，需要算注意力时再按各头专属的上投影展开？

下面是列向量约定下的**简化内容分支**：

```text
h_t   : d_model × 1          （当前 token 的隐藏状态）
W_down: d_c × d_model        （下投影：把高维压成极短的 d_c 维）
c_t   = W_down h_t : d_c × 1 （真正存进 KV Cache 的共享潜变量！）
W_upK : (H_q d_k) × d_c      （各头 K 的上投影）
W_upV : (H_q d_v) × d_c      （各头 V 的上投影）
k_t   = W_upK c_t，v_t = W_upV c_t
```

虽然所有头和 K/V 共享同一份 `c_t`，但每个头拥有不同的上投影矩阵 `W_upK`、`W_upV`，因此**展开后的各头 K 和 V 依然互不相同**，保留了丰富的多头表达力。

### 5. 超简单手算：一份潜变量怎样展开出不同的 K 和 V？

取二维隐藏状态 `h = [1, 2]ᵀ`，下投影 `W_down = [1, 1]`，立刻得到一维潜变量 `c = 1×1 + 1×2 = 3`。缓存里**只存一个数字 `3`**！

需要计算注意力时，令 `W_upK = [1, 2]ᵀ`、`W_upV = [2, −1]ᵀ`：

```text
展开 K：k = W_upK · c = [1, 2]ᵀ × 3 = [3, 6]ᵀ
展开 V：v = W_upV · c = [2, −1]ᵀ × 3 = [6, −3]ᵀ
```

这个小手算直观说明“一份小潜变量可以展开出完全不同的 K 和 V”，但它**不是**在证明任意原始 K/V 都能无损压成一维——MLA 的低维空间是通过训练学出来的架构约束，不是通用无损压缩软件。

忽略位置分支时，传统缓存每 token 要存 `H_q (d_k + d_v)` 个数，MLA 内容分支只存 `d_c` 个数。但真实 MLA（如 DeepSeek-V2）还会配合解耦位置编码带来一小段额外缓存，不能只用 `d_c` 就当成完整模型公式。

### 6. 为什么矩阵吸收绕不开 RoPE？

你可能会问：如果推理时每步都要把历史所有 `c_t` 乘一遍 `W_upK` 展开成大向量，计算岂不是很慢？

MLA 有一个漂亮的线性代数技巧叫**矩阵吸收**：在不含位置旋转的简单内容项里，根据转置性质有

```text
qᵀ (W_upK c) = (W_upKᵀ q)ᵀ c
```

也就是说，可以把 `W_upKᵀ` 提前乘到当前这 **1 个**新查询 `q` 上，然后直接拿变换后的查询去和缓存里的短潜变量 `c` 做点积——全程不用把历史 `c` 展开写回大表！

但加入 **RoPE（旋转位置编码）** 后，位置相关的旋转矩阵夹在了 `q` 和 `k` 中间，直接打断了上面这种简单合并。因此 DeepSeek 式 MLA 专门设计了**解耦位置分支（Decoupled RoPE）**，把携带位置信息的一小段向量和被压缩的内容分支分开处理。所以不能把完整 MLA 简单理解成“加两层线性投影就结束了”。

最后顺手区分一个课堂提到的联系：MLA 和 [LoRA](../../content/collections/cme295/l3-lora.md) 都借用了“先降维再升维”的低秩分解直觉，但 LoRA 压缩的是**微调时的权重增量**，MLA 压缩的是**推理时每 token 的 KV 缓存表示**，目的与对象完全不同。

### 理解检查

<details><summary>GQA 把 24 个 KV 头降到 2 个，节省 92% 是否意味着模型总权重和总显存也减少 92%？</summary><p>不是。这个比例特指同等维度假设下的 KV Cache 体积，不包含 Query 投影、FFN 权重、词嵌入、激活值或系统工作区。</p></details>
<details><summary>MLA 让所有头共享同一个潜变量 c_t，会让所有注意力头算出一模一样的 K 和 V 吗？</summary><p>不会。每个头和 K/V 各自拥有不同的上投影矩阵 W_upK、W_upV；共享的是压缩后的底稿 c_t，展开后的各头表示仍然可以各不相同。</p></details>

来源：PDF 第 121–137 页；容量换算、类比、结构对比图与投影手算为教学补充。具体模型规格仅按课件快照理解。


## 推测解码：先起草，怎样保持目标分布？

### 1. 核心灵感：实习生先起草，主编一眼批量审阅

PDF 第 138–147 页。前面我们发现，大模型推理最拖后腿的是 **Decode 阶段一个词一个词串行吐出**，而 **Prefill 阶段一次并行看很多词却很快**。

**推测解码（Speculative Decoding）** 巧妙地把这两条性质拼在一起：

1. **便宜的 Draft 模型（实习生）先连续起草 `k` 个 token**：草稿模型小得多、每步极快，哪怕仍是自回归串行生成，跑 `k` 步也花不了多少时间。
2. **昂贵的 Target 大模型（主编）一次前向并行验证全部 `k` 个草稿**：就像做 Prefill 一样，把原前缀加上 `k` 个草稿一次性喂给大模型（因果 mask 依然生效，每个位置只看它之前的草稿），一步前向就能算出全部 `k` 个位置的目标条件概率分布！

注意一个常见误解：大模型验证**不是**去评判“这句话逻辑对不对”，而是严格按照概率规则决定接受还是退回修改。

### 2. 单个位置上的接收/拒绝规则

在同一个已接受前缀下，草稿模型给出概率分布 `D`，目标大模型给出分布 `T`。先从草稿分布采样出一个候选词 `x ~ D`，然后看目标模型有多认可它：

```text
接受概率 a(x) = min(1, T(x) / D(x))
```

三条规则非常符合直觉：

- **如果 `T(x) ≥ D(x)`（目标模型比草稿更看好它）**：直接 **100% 接受**！
- **如果 `T(x) < D(x)`（草稿吹得太高了）**：只以比例 `T(x) / D(x)` 接受，其余时候**拒绝**。
- **一旦拒绝**：绝不能随便重来，而是从**归一化正残差分布 `r(x) ∝ max(T(x) − D(x), 0)`** 中重新采一个纠正 token。

细节边界：比值只在草稿可能采到的词（`D(x) > 0`）上计算；即便草稿给某个词打了 `D = 0`（从不主动提它），只要 `T > 0`，它依然可以通过拒绝后的正残差分支被采出来！若 `T = D` 完全重合，拒绝率为 `0`，不会进入残差分支。

### 3. 直观图解：为什么拒绝后不能直接从 T 重采？

很多同学第一次看这里会纳闷：“既然拒绝了，直接从目标模型 `T` 重采一个不就行了吗？”

看看下面这组三候选教学算例（`D = [0.6, 0.3, 0.1]`，`T = [0.3, 0.4, 0.3]`）的柱状图，答案 5 秒就一目了然：

<div class="l5-figure-scroll"><svg viewBox="0 0 600 225" role="img" aria-label="三候选推测解码概率质量分解：D=[0.6,0.3,0.1]，T=[0.3,0.4,0.3]。接受分支覆盖 min(D,T)=[0.3,0.3,0.1] 合计 0.7；候选 A 超出目标的 0.3 被拒绝，必须全部补给被低估的 B(+0.1) 和 C(+0.2) 才能精确拼回 T" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">直观理解“正残差”：D = [0.6, 0.3, 0.1] vs T = [0.3, 0.4, 0.3]</text><line x1="60" y1="168" x2="560" y2="168" stroke="var(--ink)" stroke-width="1.4"/><line x1="60" y1="42" x2="60" y2="168" stroke="var(--ink)" stroke-width="1.4"/><text x="52" y="172" fill="var(--muted)" font-size="10" text-anchor="end">0.0</text><text x="52" y="112" fill="var(--muted)" font-size="10" text-anchor="end">0.3</text><text x="52" y="52" fill="var(--muted)" font-size="10" text-anchor="end">0.6</text><rect x="96" y="108" width="52" height="60" rx="3" fill="var(--accent)"/><rect x="96" y="48" width="52" height="60" rx="3" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="122" y="82" fill="var(--muted)" font-size="9" text-anchor="middle">超配 0.3</text><text x="122" y="94" fill="var(--muted)" font-size="9" text-anchor="middle">(拒绝!)</text><text x="122" y="142" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">0.3</text><rect x="154" y="108" width="52" height="60" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="180" y="142" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">T=0.3</text><text x="151" y="185" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">候选 A（D=0.6, T=0.3）</text><rect x="266" y="108" width="52" height="60" rx="3" fill="var(--accent)"/><text x="292" y="142" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">0.3</text><rect x="324" y="108" width="52" height="60" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="324" y="88" width="52" height="20" rx="3" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="350" y="102" fill="var(--accent)" font-size="9" font-weight="700" text-anchor="middle">缺 +0.1</text><text x="350" y="142" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">0.3</text><text x="321" y="185" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">候选 B（D=0.3, T=0.4）</text><rect x="436" y="148" width="52" height="20" rx="3" fill="var(--accent)"/><text x="462" y="162" fill="var(--on-accent)" font-size="9" font-weight="600" text-anchor="middle">0.1</text><rect x="494" y="148" width="52" height="20" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="494" y="108" width="52" height="40" rx="3" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="520" y="132" fill="var(--accent)" font-size="9" font-weight="700" text-anchor="middle">缺 +0.2</text><text x="520" y="162" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">0.1</text><text x="491" y="185" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">候选 C（D=0.1, T=0.3）</text><text x="300" y="210" fill="var(--muted)" font-size="10" text-anchor="middle">深色 = 已接受质量 min(D, T) 共 0.7 ｜ 虚线 = A 被拒绝退回的 0.3 ｜ 高亮 = 残差补齐 B(1/3) 与 C(2/3)</text></svg></div>
<p class="l5-figure-caption">图 1 · 接受质量与正残差补缺示意图：A 已经吃满 0.3，拒绝退回的 0.3 必须全部分给缺口 B(+0.1) 和 C(+0.2)（教学示意，对应 PDF 第 141–144 页）。</p>

看图里的候选 A：目标只要 `0.3`，接受分支就已经把 `0.3` **给满了**！如果拒绝退回的 `0.3` 概率再直接按 `T` 重采，A 就会又白捡走 `0.3 × 0.3 = 0.09`，总概率涨到 `0.39`（严重超标），而 B 和 C 永远补不齐！

正残差 `max(T − D, 0) = [0, 0.1, 0.2]` 归一化成 `[0, 1/3, 2/3]` 后，刚好把 A 的份额设为 0，把退回的 `0.3` 严丝合缝地填进 B（`+0.1`）和 C（`+0.2`）的缺口里！在下面实验里切一下“正确”和“错误”两种重采方式，对比最后一列：


交互图解「实验：拒绝以后从哪里重采？」见[对应章节源文档](../../content/collections/cme295/l5-speculative.md)，构建网站后可在该章节操作。


```text
接受率：[0.5, 1, 1]
各候选接受分支的无条件质量 = min(D, T) = [0.3, 0.3, 0.1]
总接受概率 = 0.7，总拒绝概率 = 0.3
正残差 = [0, 0.1, 0.2]，归一化 = [0, 1/3, 2/3]
最终质量 = [0.3, 0.3, 0.1] + 0.3 × [0, 1/3, 2/3] = [0.3, 0.4, 0.3] = T
```

而错误地直接从 `T` 重采，最终分布会歪成 `[0.39, 0.42, 0.19]`。

### 4. 两行公式严格证明

结合课堂黑板上的全概率公式，先算出总拒绝概率 `Z`：

```text
Z = 1 − Σ_x min(D(x), T(x))
  = Σ_x T(x) − Σ_x min(D(x), T(x))
  = Σ_x max(T(x) − D(x), 0)
```

巧的是，`Z` 正好等于正残差分布的归一化分母！代入任意候选词 `x` 的全概率公式，`Z` 直接约掉：

```text
P(output = x)
= D(x) × min(1, T(x) / D(x)) + Z × r(x)
= min(D(x), T(x)) + max(T(x) − D(x), 0)
= T(x)
```

分 `T(x) ≥ D(x)` 和 `T(x) < D(x)` 两种情况一验，左右恒等！这也说明总接受概率就是两个分布的重合面积（等于 `1` 减去总变差距离）。

### 5. 从单个位置走到一整段 `k` 步草稿

把上面的规则顺序套到草稿起草的 `k` 个词上：

1. 从第 1 个草稿词开始逐一检验，通过就保留。
2. 一旦在某个位置遇到**第一次拒绝**：立刻用正残差采出 1 个纠正词，并**丢弃其后的所有草稿**（因为后面的草稿是在“旧错词”的前提下写的，前缀已经变了）。
3. **如果 `k` 个草稿全部通过**：大模型这次并行验证本身已经算出了第 `k + 1` 个位置的分布，可以直接再顺手采出 1 个 **bonus token**（一次验证最多产出 `k + 1` 个词！）。

工程细节：被拒绝丢弃的草稿对应的 **KV Cache 必须回滚清理**，否则后续条件会串味；同时 EOS、停止符与最大长度限制也必须一致处理。另外，“bonus token”虽省了一次完整大模型前向，但仍需过输出头、采样和调度，并非零开销。

### 6. 满足哪些条件才算“严格保持目标分布”？

- `D` 和 `T` 必须是**同一词表、同一前缀**下经过完全一致采样变换（如温度、top-p）后的**实际归一化概率分布**——不能一边按截断后的 top-p 分布采样，一边拿未截断的原始概率去算接受率。
- 数学分布完全相同，**不等于**固定同一个随机种子时输出的每个词逐字一致；有限浮点精度和实现细节也仍需回归测试。
- 贪心解码（greedy）的逐字比对属于另一套设定，不能直接照搬这里的随机采样证明。

### 7. 到底能快多少？

推测解码能否真正提速，取决于三个条件：**草稿明显比目标便宜、草稿和目标足够像（接受率高）、草稿长度 `k` 选得合理**（拒绝太早会浪费后面草稿，`k` 太大也会拖重验证和 KV）。

教学近似模型：假设每个位置独立以固定概率 `α` 被接受，每轮起草 `k` 个词，无论中途拒绝后的纠正词还是全接受后的 bonus 词都计 1 个，则每轮期望产出 token 数为等比数列求和：

```text
E[N] = 1 + α + α² + … + α^k
```

当 `α = 0.8`、`k = 3` 时，`E[N] = 1 + 0.8 + 0.64 + 0.512 = 2.952`；若全接受（`α = 1`）则是 `4` 个。假设草稿每步 `2 ms`（3 步共 6 ms）、大模型一次验证 `20 ms`，整轮耗时 `26 ms`；对比大模型一步 `20 ms` 只出 1 个词，理论速度比约为 `(2.952 × 20) / 26 ≈ 2.27` 倍。实际序列各位置接受率并不独立，且有额外调度开销，此数仅作直觉估算，非实测跑分。

### 理解检查

<details><summary>为什么目标模型给某个词的概率比草稿更高（T(x) ≥ D(x)），就能直接 100% 接受？</summary><p>因为草稿提出这个词的概率质量本来就不超过目标分布想要的份额，全盘接受绝不会“超配”；还没凑够的那部分质量，会在其他词被拒绝时由正残差分支补齐。</p></details>
<details><summary>第 2 个草稿词被拒绝并纠正后，为什么不能接着用第 3 个草稿词？</summary><p>第 3 个草稿词是以“原先那个被拒绝的第 2 个词”作为前缀起草的。纠正后上下文已经改变，后续草稿不再对应正确的条件分布，必须丢弃重来（或使用另有正确性证明的树状验证等算法）。</p></details>

来源：PDF 第 138–147 页及课堂黑板全概率证明；三候选柱状图、接受期望与耗时算例为教学构造。


## 蒸馏与 MTP：让草稿更便宜、更接近目标

### 1. 好草稿不只看“小”，还要看“像不像目标模型”

PDF 第 147–149 页。上一篇看到，如果草稿模型虽然跑得快、却总是猜不中大模型的想法，频繁被拒绝反而会白做功、拖慢整体速度。

怎么让小草稿模型的分布 `D` 尽量贴近目标大模型 `T`？课件自然引出了**知识蒸馏（Knowledge Distillation，如 DistillSpec）**：让大模型当“老师”，在给定前缀上提供下一 token 的软概率分布 `T`，让小草稿当“学生”去拟合它。固定前缀时常用前向 KL 散度：

```text
KL(T ∥ D) = Σ_i T_i ln(T_i / D_i)
```

因为老师模型冻结不动，它的熵对学生参数是常数，所以**最小化 `KL(T ∥ D)` 等价于最小化以老师软分布为标签的交叉熵**。

特别提醒（对照 [第四讲 OPD](../../content/collections/cme295/l4-opd.md)）：第四讲的 On-Policy Distillation 讨论的是反向 `KL(学生 ∥ 老师)`，而这里给的是前向 `KL(T ∥ D)`。“蒸馏”并不固定只有一个 KL 方向，也不能只看到 distillation 一词就断言训练前缀是由谁生成的。

### 2. 一组小数字看清：拟合越好，接受率如何提高

设教师目标分布 `T = [0.75, 0.25]`，初始草稿分布 `D = [0.5, 0.5]`：

- **交叉熵**：`−(0.75 ln 0.5 + 0.25 ln 0.5) ≈ 0.693147`
- **前向 KL**：`0.75 ln(0.75 / 0.5) + 0.25 ln(0.25 / 0.5) ≈ 0.130812`
- **推测解码接受率**：`min(0.75, 0.5) + min(0.25, 0.5) = 0.75`

当学生通过蒸馏完全匹配教师（`D = T`）时，`KL` 降到 `0`，接受率升到 `1`！当然，这只是展示优化动机，并不证明训练里 loss 每下降一小步就必然让所有前缀的接受率严格单调上升。同时，温度、训练前缀覆盖范围、草稿结构和硬件速度同样决定最终加速比；蒸馏里的“质量好”首先指**贴近被加速的目标模型**，不等于任务绝对正确。

### 3. MTP（多 Token 预测）：能不能不要第二套模型？

PDF 第 150–151 页。维护一大一小两套模型会增加部署、显存和同步成本。**MTP（Multi-Token Prediction）** 提出另一条路：**让同一个大模型共享主干，只在末端挂出 `k` 个预测头，同时预测未来第 1、第 2、…、第 `k` 个 token！**

<div class="l5-figure-scroll"><svg viewBox="0 0 600 205" role="img" aria-label="独立草稿模型与 MTP 对比：左侧单独运行小 Draft 模型串行起草再由 Target 验证；右侧共享同一主干得到隐藏状态 H，挂出 Head 1、Head 2、Head 3 并行起草未来多步，再由主头路径验证" style="width:100%;max-width:600px"><text x="142" y="22" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">独立 Draft 模型（两套权重）</text><rect x="20" y="42" width="106" height="48" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="73" y="63" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">小 Draft 模型</text><text x="73" y="79" fill="var(--muted)" font-size="10" text-anchor="middle">串行起草 k 步</text><path d="M128 66 H156" stroke="var(--accent)" stroke-width="1.8"/><path d="M150 61 L158 66 L150 71" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="160" y="42" width="110" height="48" rx="7" fill="var(--accent)"/><text x="215" y="63" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">大 Target 模型</text><text x="215" y="79" fill="var(--on-accent)" font-size="10" text-anchor="middle">一次并行验证</text><text x="145" y="122" fill="var(--muted)" font-size="10" text-anchor="middle">需额外维护与蒸馏另一套模型</text><text x="145" y="140" fill="var(--muted)" font-size="10" text-anchor="middle">但草稿推理极轻、结构可独立设计</text><line x1="290" y1="26" x2="290" y2="188" stroke="var(--line)" stroke-dasharray="3 3"/><text x="446" y="22" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">MTP（共享主干 + 多预测头）</text><rect x="308" y="60" width="96" height="66" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="356" y="88" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">共享主干</text><text x="356" y="106" fill="var(--ink)" font-size="10" text-anchor="middle">隐藏状态 H</text><path d="M406 76 L440 52 M406 93 H440 M406 110 L440 134" stroke="var(--accent)" stroke-width="1.6"/><rect x="444" y="38" width="138" height="28" rx="6" fill="var(--accent)"/><text x="513" y="56" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">Head 1 → t+1（主头/验证）</text><rect x="444" y="79" width="138" height="28" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="513" y="97" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Head 2 → t+2（起草）</text><rect x="444" y="120" width="138" height="28" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="513" y="138" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">Head 3 → t+3（起草）</text><text x="446" y="176" fill="var(--muted)" font-size="10" text-anchor="middle">额外头并行出草稿，仍需主头验证校正以保持目标分布</text></svg></div>
<p class="l5-figure-caption">图 1 · 独立 Draft 模型与共享主干 MTP 的结构对比（教学示意，对应 PDF 第 148–151 页）。</p>

课件展示的是并列线性头的概念图（真实架构如 DeepSeek-V3 还会使用顺序连接模块等条件化设计）。若共享隐藏状态 `H` 形状为 `B × T × d`，第 `j` 个线性头 `W_j` 形状为 `d × V`，则 `logits_j` 为 `B × T × V`，对应标签向后平移 `j` 个位置：

```text
补充训练结构：L = Σ_j λ_j CE(logits_j, shifted_target_j)
```

不同预测头可以分配不同权重 `λ_j` 与有效位置 mask；序列末尾没有后续标签的位置必须遮掉，更绝不能在推理时把未来真实 token 偷偷喂回输入。

### 4. 关键误区：多个头一起预测 ≠ 正确联合采样

初学者很容易想：“既然 Head 1 预测 `t+1`，Head 2 预测 `t+2`，我直接把两个头的输出拼起来不就一次生成两个词了吗，干嘛还要验证？”

用一句简单的话就能看穿漏洞：假如前缀是 “My teddy bear is”，Head 1 既可能采出 “very”，也可能采出 “not”。在不知道 Head 1 到底采了哪一个词的情况下，Head 2 同时只看前缀去猜第 2 个词，可能会拼出语义矛盾或概率失真的组合！

用概率公式写就是：真正的自回归联合分布必须满足链式法则——第 2 个词以**实际采出的第 1 个词 `y₁`** 为条件：

```text
P(y₁, y₂ | x) = P(y₁ | x) · P(y₂ | x, y₁)
```

独立并行采样各个头，得到的是边际近似，**并不自动等于**原自回归联合分布。因此课件把额外头用作**起草（draft）**，仍由主头路径做**验证与校正**；把多头的 argmax 直接拼在一起，并不是无损加速。

### 5. 和独立 Draft 模型相比有何取舍？

- **优势**：共享主干避免部署和维护第二套独立权重，也省掉一部分重复的前缀特征计算；而且训练阶段加入 MTP 目标本身往往还能让主干学到更长远的表示，不只是为了推理加速。
- **代价**：增加额外预测头的训练与显存开销，推理时的草稿/验证调度也更复杂，真实收益依然需要实测。

课件里说的 “same draft and target model”，指的是“同一个模型内部自起草、自验证”的架构思路，不代表多步预测头的分布天然就等同于普通单步自回归目标。

### 理解检查

<details><summary>既然第二个 head 已经学会预测两步之后的 token，推理时能不能省掉验证直接拼接输出？</summary><p>你可以这样定义一个新生成器，但它不自动保持原自回归模型的联合分布 P(y₁, y₂ | x) = P(y₁ | x) P(y₂ | x, y₁)；若要求严格保持目标分布，仍需要验证与校正。</p></details>
<details><summary>只要蒸馏后的 KL 散度非常小，就能忽略 Draft 模型自身的运行耗时吗？</summary><p>不能。推测解码要获得真实端到端加速，必须同时满足三个条件：草稿足够便宜、接受率足够高、以及验证与 KV 回滚的额外开销可控。</p></details>

来源：PDF 第 147–151 页；交叉熵算例、结构对比图、张量形状与训练 loss 为教学补充，非某一具体 MTP 实现的复刻。


## 第五讲复习：先找瓶颈，再选优化

### 1. 回到开场两问：全讲优化方法一图总览

PDF 第 152–156 页。学完一整讲后，最怕把各种名词记成一锅粥。把所有技术放回开场的两个问题里，立刻清清楚楚：

| 方法 | 怎么“放得下”？ | 怎么“跑得快”？ | 必须牢记的边界 |
| --- | --- | --- | --- |
| FlashAttention | 不把完整 n×n 注意力表写进 HBM | 大幅减少 HBM 读写搬运 | 不消除密集注意力的 n² 算术量 |
| ZeRO（1 / 2 / 3） | 把长期训练状态分片到各卡，消灭冗余 | 放得下更大模型或更大有效 batch | 增加通信，且有激活与临时收集峰值 |
| DP / TP / PP / CP / EP | 沿五个维度分摊状态、层、长度或专家 | 多卡并行执行更多计算 | 受互联带宽、负载均衡和气泡制约 |
| KV Cache | 需要额外显存存放历史 K、V | 解码时不重算旧前缀的投影 | 长上下文读取历史 KV 仍有带宽与算力开销 |
| PagedAttention | 消灭预留浪费与外部碎片 | 显存利用率更高，承载更高并发 | 有块表开销与块尾内部碎片，不压缩数据 |
| GQA / MLA | 减少 KV 头数或把 KV 压成短潜变量 | 减少需要搬运的 KV 字节数 | 属于架构改动，需配套设计与训练 |
| Speculative Decoding / MTP | 不以省显存为主要目的 | 一次大模型并行验证产出多个 token | 取决于草稿开销、接受率与验证回滚成本 |

注意：不是每种优化都能直接降低首字延迟（TTFT）——有些主要加快逐字解码（TPOT），有些主要提升并发吞吐。真实线上体验还强依赖于排队与尾延迟。

### 2. 收到“模型太慢 / 跑不动”，按什么顺序排查？

<div class="flow"><span class="chip">1. 定场景（训练还是推理）</span><span class="arrow">→</span><span class="chip">2. 看指标（OOM / TTFT / TPOT / 吞吐）</span><span class="arrow">→</span><span class="chip">3. 查瓶颈（显存 / 带宽 / 算力 / 通信 / 排队）</span><span class="arrow">→</span><span class="chip">4. 同口径实测对比</span></div>

每次动手改代码或调参数前，先问清下面 6 个问题：

1. **训练还是服务？** 单条请求测试还是高并发线上流量？
2. **具体痛点是什么？** 显存装不下（OOM）、首字太慢（TTFT 高）、出字太慢（TPOT 高），还是整机吞吐低？
3. **负载配置是什么？** 输入/输出长度、有效 batch、数据精度和模型结构（MHA/GQA/MLA/MoE）各是多少？
4. **显存被谁吃掉了？** 权重、Adam 训练状态、激活值，还是 KV Cache？
5. **时间花在哪儿等？** 算力跑满了、HBM 带宽卡住了、跨卡通信在等，还是请求根本在排队？
6. **优化前后是否公平对比？** 质量、采样配置（温度 / top-p）和并发负载是否保持一致？

对症下药最重要：如果慢只是因为并发排队太久，换更快的注意力算子未必能消掉等待；如果是权重和 Adam 状态撑爆显存，开启 PagedAttention 也救不了训练。

### 3. 手算自测（9 题）

合上正文，先自己心算或拿纸笔算一遍，再点开核对：

<details><summary>1. 100 billion 参数、每参数 2 bytes，只算权重占多少显存？</summary><p>200 GB，约 186.2645 GiB（1 GB = 10⁹ bytes，1 GiB = 2³⁰ bytes）；不含训练状态、激活或推理 KV Cache。</p></details>
<details><summary>2. 得分 s = [0, ln 2, ln 4]、值 v = [2, 4, 8]，注意力输出是多少？全体加 1000 会变吗？</summary><p>指数权重比为 1 : 2 : 4，输出为 (1×2 + 2×4 + 4×8) / (1+2+4) = 42 / 7 = 6。得分全体加 1000 后结果不变，稳定在线 Softmax 通过维护最大值 m 与重缩放 α 依然能精确算出 6，且不会溢出。</p></details>
<details><summary>3. FlashAttention 会跳过某些不重要的 query-key 配对吗？</summary><p>不会。它是精确注意力，主要减少中间表物化与 HBM 读写；标准密集注意力下所有未被因果 mask 遮住的配对仍全部参与计算。</p></details>
<details><summary>4. 假设每参数训练状态 16 bytes（2P 权重 + 2P 梯度 + 12P 优化器相关状态），P = 1B、4 卡时，ZeRO-1 和 ZeRO-3 每卡长期状态各是多少？</summary><p>ZeRO-1 为 2 + 2 + 12/4 = 7 GB；ZeRO-3 为 16/4 = 4 GB。两者都只是理想长期静态状态，不含激活、临时 all-gather 层与工作区峰值。</p></details>
<details><summary>5. TTFT = 0.5 s，输出 11 个 token，TPOT = 0.03 s，TTLT 是多少？</summary><p>0.5 + (11 − 1) × 0.03 = 0.8 s。第 1 个 token 已算在 TTFT 里，不要错乘 11 个完整间隔。</p></details>
<details><summary>6. C = 100 TFLOP/s，W = 1 TB/s，I = 10 FLOPs/byte，Roofline 上界是多少？属于哪个区？</summary><p>min(100, 1 × 10) = 10 TFLOP/s，位于 I &lt; 100 的带宽受限（Memory-bound）区域；这是乐观上界，实测可能更低。</p></details>
<details><summary>7. GQA 把 24 套 KV 减到 2 套，能否说“模型总显存省了 91.67%”？</summary><p>不能。91.67%（1 − 2/24）特指同等其他条件下 KV Cache 的缩减比例，不能推广为总显存或总耗时。</p></details>
<details><summary>8. 推测解码中，草稿被拒绝后直接从 Target 分布重采是否正确？</summary><p>一般不正确。已接受分支已经分配了一部分质量，直接从 Target 重采会给超配候选重复加权；必须从归一化正残差 max(T − D, 0) 采样补齐缺口。</p></details>
<details><summary>9. 为什么 MTP 多头同时预测，不自动等价于普通自回归模型？</summary><p>并行预测的未来头只以旧前缀为条件，未以实际采出的前一个 token 为条件，不一定满足联合分布 P(y₁, y₂ | x) = P(y₁ | x) P(y₂ | x, y₁)，需要主头验证校正或明确定义为另一种生成分布。</p></details>

### 4. 字幕识别误差与课堂口头简化校正

阅读原始字幕或回看录像时，留意下面这些识别错词与口头简化：

| 字幕或口头表述 | 阅读时应准确理解为 |
| --- | --- |
| 0／0 redundancy optimizer | ZeRO／Zero Redundancy Optimizer |
| image A／multi-attention | 按上下文分别指 MHA／MQA |
| Laura | LoRA |
| multi-latent attention | 标准全称 MLA 为 Multi-head Latent Attention |
| artificial in analysis | Artificial Analysis（推理基准汇总站） |
| 不用读写 HBM | 减少中间大表的 HBM 读写；输入 Q/K/V 与最终输出 O 仍需搬运 |
| causal mask 乘三角矩阵 | 用掩码把未来位置 logit 置为 −∞ 再做 Softmax，不是简单把 logit 乘 0 |
| 下溢直接置 0 完全没问题 | 极端下溢虽不引发 NaN，但仍可能有有限精度舍入差异，不保证逐位相同 |
| next token for free | 全部草稿被接受时复用验证前向顺带算出的下一分布，仍有采样与调度开销 |

### 5. 参考论文与笔记边界

本讲脉络串联了：FlashAttention（Dao 等，2022）、ZeRO（Rajbhandari 等，2019）、Megatron-LM、GPipe、Ring Attention、GShard、PagedAttention（Kwon 等，2023）、DeepSeek-V2 的 MLA、Speculative Sampling（Chen 等，2023）、DistillSpec 与 Multi-Token Prediction（Gloeckle 等，2024）。

这是一份聚焦系统直觉与原理边界的学习笔记，不是 CUDA kernel 源码、可直接上线的多机配置或性能承诺；课件里的硬件参数与 API 价格仅作当时快照。真实工程优化永远要以**实测剖析 + 正确性回归**为准，而不是照抄论文里的加速倍数。
