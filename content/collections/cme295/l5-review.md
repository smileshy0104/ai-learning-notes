---
slug: l5-review
title: 第五讲复习：先找瓶颈，再选优化
collection: cme295
lecture: 5
description: 用“放得下 vs 跑得快”总表、慢请求排查清单、9 道手算自测与字幕校正表，把第五讲全貌串成一条线。
order: 120
kind: lesson
status: published
tags: [复习, LLM Systems, Bottleneck]
---

## 1. 回到开场两问：全讲优化方法一图总览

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

## 2. 收到“模型太慢 / 跑不动”，按什么顺序排查？

<div class="flow"><span class="chip">1. 定场景（训练还是推理）</span><span class="arrow">→</span><span class="chip">2. 看指标（OOM / TTFT / TPOT / 吞吐）</span><span class="arrow">→</span><span class="chip">3. 查瓶颈（显存 / 带宽 / 算力 / 通信 / 排队）</span><span class="arrow">→</span><span class="chip">4. 同口径实测对比</span></div>

每次动手改代码或调参数前，先问清下面 6 个问题：

1. **训练还是服务？** 单条请求测试还是高并发线上流量？
2. **具体痛点是什么？** 显存装不下（OOM）、首字太慢（TTFT 高）、出字太慢（TPOT 高），还是整机吞吐低？
3. **负载配置是什么？** 输入/输出长度、有效 batch、数据精度和模型结构（MHA/GQA/MLA/MoE）各是多少？
4. **显存被谁吃掉了？** 权重、Adam 训练状态、激活值，还是 KV Cache？
5. **时间花在哪儿等？** 算力跑满了、HBM 带宽卡住了、跨卡通信在等，还是请求根本在排队？
6. **优化前后是否公平对比？** 质量、采样配置（温度 / top-p）和并发负载是否保持一致？

对症下药最重要：如果慢只是因为并发排队太久，换更快的注意力算子未必能消掉等待；如果是权重和 Adam 状态撑爆显存，开启 PagedAttention 也救不了训练。

## 3. 手算自测（9 题）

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

## 4. 字幕识别误差与课堂口头简化校正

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

## 5. 参考论文与笔记边界

本讲脉络串联了：FlashAttention（Dao 等，2022）、ZeRO（Rajbhandari 等，2019）、Megatron-LM、GPipe、Ring Attention、GShard、PagedAttention（Kwon 等，2023）、DeepSeek-V2 的 MLA、Speculative Sampling（Chen 等，2023）、DistillSpec 与 Multi-Token Prediction（Gloeckle 等，2024）。

这是一份聚焦系统直觉与原理边界的学习笔记，不是 CUDA kernel 源码、可直接上线的多机配置或性能承诺；课件里的硬件参数与 API 价格仅作当时快照。真实工程优化永远要以**实测剖析 + 正确性回归**为准，而不是照抄论文里的加速倍数。
