---
slug: l5-latency-roofline
title: 推理瓶颈：Prefill、Decode 与 Roofline
collection: cme295
lecture: 5
description: 用时间线图拆解 TTFT/TPOT/TTLT，配 Roofline 屋顶示意图与算术强度直觉，看清为什么逐字解码常卡在显存带宽。
order: 70
kind: lesson
status: published
tags: [Prefill, Decode, TTFT, Roofline]
---

## 1. 输入 1 万字和输出 1 万字，工作完全不一样

PDF 第 89–96 页用一个很形象的小熊故事做对比：

- **场景 A**：输入 `10,000` 个 token 的长篇描述，模型只总结输出 `10` 个 token。
- **场景 B**：输入 `10` 个 token（“给我讲个睡前小熊故事”），模型一口气写 `10,000` 个 token。

哪一个通常更快？**场景 A 往往快得多！** 原因在于大模型推理天然分两个完全不同的阶段：

- **Prefill（预填充，处理输入）**：用户的 `10,000` 个输入 token 一开始就全部已知，可以像训练时一样（带着因果 mask，不能偷看未来）**一次性并行矩阵乘法**算出所有位置的 K、V 和首个输出 token。
- **Decode（解码，生成输出）**：自回归模型必须**一个词一个词往外蹦**——没采出第 100 个 token，就绝算不了第 101 个 token，因此生成 `10,000` 个 token 就要老老实实串行跑近一万轮！

当然，这只是核心直觉，输入/输出长度本身并不能保证任何真实部署里谁绝对更快：排队时间、长上下文注意力、并发 batch 大小和硬件配置都会影响实际耗时。

## 2. 用户感受到的“慢”，拆成哪三个指标？

课件约定把产出第 1 个 token 的初始计算归入 Prefill，整条请求的时间线可以清晰拆成三段：

```text
TTFT = T_queue + T_prefill              （首字延迟：Time To First Token）
TTLT ≈ TTFT + (O − 1) × TPOT            （总耗时：Time To Last Token）
```

其中 `O` 是输出 token 总数，**TPOT（Time Per Output Token）** 是首字之后平均每蹦出一个新 token 的间隔（当 `O = 1` 时没有后续间隔，自然不能再除以 `O − 1`）。

<div class="l5-figure-scroll"><svg viewBox="0 0 600 175" role="img" aria-label="请求延迟时间线示意：排队 0.10 s 加 Prefill 0.40 s 得到 TTFT 0.50 s 产出第 1 个 token，随后 10 个 TPOT 间隔各 0.03 s 产出第 2 到第 11 个 token，总耗时 TTLT 为 0.80 s" style="width:100%;max-width:600px"><text x="16" y="22" fill="var(--ink)" font-size="12" font-weight="700">一次请求的时间线拆解（教学例子：O = 11 个输出 token）</text><rect x="16" y="42" width="66" height="42" rx="6" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="49" y="60" fill="var(--muted)" font-size="11" font-weight="600" text-anchor="middle">排队</text><text x="49" y="75" fill="var(--muted)" font-size="10" text-anchor="middle">0.10 s</text><rect x="86" y="42" width="166" height="42" rx="6" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="169" y="60" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">Prefill（并行处理输入）</text><text x="169" y="75" fill="var(--ink)" font-size="10" text-anchor="middle">0.40 s → 产出第 1 个 token</text><rect x="256" y="42" width="328" height="42" rx="6" fill="var(--accent)"/><text x="420" y="60" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">Decode（串行逐个生成后 10 个 token）</text><text x="420" y="75" fill="var(--on-accent)" font-size="10" text-anchor="middle">10 × 0.03 s = 0.30 s（每格约 1 个 TPOT）</text><path d="M16 102 H252" stroke="var(--accent)" stroke-width="1.8"/><path d="M16 96 V108 M252 96 V108" stroke="var(--accent)" stroke-width="1.8"/><text x="134" y="120" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">TTFT = 0.50 s</text><path d="M256 102 H584" stroke="var(--diagram-arrow)" stroke-width="1.8"/><path d="M256 96 V108 M584 96 V108" stroke="var(--diagram-arrow)" stroke-width="1.8"/><text x="420" y="120" fill="var(--ink)" font-size="11" font-weight="600" text-anchor="middle">(11 − 1) × TPOT = 0.30 s</text><path d="M16 140 H584" stroke="var(--ink)" stroke-width="1.5"/><path d="M16 134 V146 M584 134 V146" stroke="var(--ink)" stroke-width="1.5"/><text x="300" y="162" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">总耗时 TTLT = 0.50 + 0.30 = 0.80 s（若输出增至 101 个 token，保持不变则 TTLT = 3.50 s）</text></svg></div>
<p class="l5-figure-caption">图 1 · 请求延迟时间线：Queue、Prefill、Decode 与 TTFT / TPOT / TTLT 的对应关系（教学示意，对应 PDF 第 92–93 页）。</p>

讲师特别指出了一个很实用的工程视角：**基础设施团队最盯紧的是 TTFT 和 TPOT**，而不是单看 TTLT。因为 TTLT 强依赖于模型自己思考了多少推理步、或者用户要求写多长的故事，不能单靠 TTLT 判定底层系统慢不慢。另外，不同服务平台对网络耗时、流式缓冲、隐藏思考 token 的统计口径可能不同，对比指标前要先统一口径——用户屏幕上看到的第一个字，未必等于模型内部吐出的第 1 个 token。

## 3. 系统吞吐 ≠ 单请求延迟

把很多用户的请求打包成一个大 batch 一起跑，确实能把整张显卡“每秒吐出的总 token 数（系统吞吐）”推高；但对某一位正在干等的用户来说，排队凑 batch 反而可能让他的 TTFT 变慢。因此评估推理服务时，需要同时汇报**系统吞吐、单请求 TTFT、TPOT 和尾延迟（如 P99）**，不能只拿一个 “tokens/s” 概括一切。

课件也展示了当时几家主流 API 的定价截图：输出 token 往往比输入 token 贵约 5 倍，缓存命中的输入则可能便宜到约 1/10。这反映了串行解码占用硬件更久的现实，但计费同时受商业与产品策略影响，**不能把 5 倍或 10 倍当成固定物理定律，更不能直接从价格反推 FLOPs**。

## 4. Roofline 模型：一眼看穿卡在“搬运”还是“计算”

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

<!-- lab:l5-roofline -->

务必记住两个细节：第一，斜坡是 `带宽 W × 强度 I`，**绝不是**拿“显存容量 GB”去乘强度；第二，Roofline 是**乐观上界**（假设搬运与计算完美重叠、不计通信和调度开销），实际跑分往往低于屋顶线。

## 5. 为什么 Decode 常常卡在显存带宽（Memory-bound）？

用一道简化算例立刻看穿本质：看一个权重主导的线性层，有 `P` 个 BF16 权重（共 `2P` bytes）。如果当前 batch 里有 `b` 条并发序列共享这一次权重读取，每条序列做一步矩阵向量乘大约消耗 `2P` FLOPs：

```text
总运算量 F ≈ 2Pb，总权重搬运 M_weights ≈ 2P
→ 权重算术强度 I_weights = F / M_weights ≈ b FLOPs / byte
```

看到了吗？**当 `b = 1`（只服务一条请求做 Decode）时，你把几百 GB 的模型权重全部从 HBM 搬到片上，结果每个权重只乘加了一次就扔掉了！** 算术强度 `I ≈ 1`，远远低于现代 GPU 动辄上百的 Ridge Point，计算单元 99% 的时间都在发呆！

调大并发 `batch size b` 可以把一次搬上来的权重复用 `b` 次，直接拉高算术强度和系统吞吐；而 Prefill 阶段一条长输入本身就带着成百上千个位置一起乘，复用率天然很高，因此优化得当时更容易落到 Compute-bound 区。不过真实长上下文还要读取巨大的 KV Cache、叠加其他算子，因此不能机械背诵“Decode 永远带宽受限、Prefill 永远算力受限”，还是要回到实测。

## 理解检查

<details><summary>Roofline 算出某算子的上界是 10 TFLOP/s，说明实测一定能跑到 10 TFLOP/s 吗？</summary><p>不是。Roofline 给出的是理想条件下的乐观上界；真实运行中的 kernel 效率、同步等待、调度与非矩阵算子开销都可能让实测更低。</p></details>
<details><summary>输入从 1000 个 token 涨到 10000 个 token，既然 Prefill 可以并行，是不是就几乎免费了？</summary><p>绝对不是。计算量（尤其注意力的 n² 项）和 KV 缓存占用都会显著增长；并行只是说明它不必像自回归 Decode 那样每出一个词都要串行等待上一轮采样。</p></details>

来源：PDF 第 89–102 页；时间线算例、Roofline 示意图与 `I ≈ b` 推导为教学补充。
