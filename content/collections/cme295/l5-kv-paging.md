---
slug: l5-kv-paging
title: KV Cache 与分页：不重算，也不乱占空间
collection: cme295
lecture: 5
description: 用操作系统虚拟内存分页类比与块表对比示意图，讲清 KV Cache 容量公式、三类缓存区分与 PagedAttention 碎片治理。
order: 80
kind: lesson
status: published
tags: [KV Cache, PagedAttention, Prefix caching]
---

## 1. 为什么可以缓存过去的 K 和 V（却不用存旧 Q）？

PDF 第 104–109 页。自回归解码一步只生成一个新 token。在因果 Decoder 里，**已经算过的前缀位置永远看不到未来的新 token**——因此只要模型权重、位置和前缀都没变，前面每个位置在每一层算出的 K 和 V 就永远不会改变！

把它们存进 **KV Cache** 后，每生成一个新 token，模型只需要为这 **1 个新位置**算自己的 `Q、K、V`，再拿这个新 `Q` 去和缓存里的历史 `K、V` 做注意力即可，省去了每一轮把整段前缀重新投影一遍的巨大浪费。

初学者常追问两个问题：

- **为什么通常不存旧 Q？** 因为旧位置的输出早就算完了；未来新位置只用自己的新 `Q` 去查询历史 `K` 和 `V`，不再需要旧位置的 `Q`。
- **有了 KV Cache，上下文越长就免费了吗？** 不是！虽然不用重算前缀投影，但每生成一个新 token，依然要把所有允许的历史 `K、V` 从 HBM 读出来做点积和加权求和，上下文越长，读取和注意力计算依然越贵。

## 2. KV Cache 到底吃多少显存？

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

## 3. 先分清容易混为一谈的三种“缓存”

| 名称 | 存的是什么 | 解决什么问题 |
| --- | --- | --- |
| 请求内 KV 缓存 | 当前请求已生成前缀的 K/V | 避免每个 decode 步重算前缀 |
| 跨请求／多轮前缀缓存（Prefix caching） | 完全匹配前缀的 KV 块（如共享系统提示或前几轮对话） | 后续请求直接复用，省掉重复 Prefill |
| 答案缓存（Response cache） | 完整的最终回答文本 | 命中时可能连模型都不用跑 |

课件展示的“缓存输入便宜约 1/10”的 API 计费，主要指**第二类（跨请求/多轮前缀缓存）**，并不是说单次请求内部每步 decode 复用 KV 都会另行按缓存输入计费。

前缀复用有严格前提：token 序列、位置、模型版本及影响输出的配置必须**逐项完全一致**——意思相近的同义句不会产生相同的 KV。线上多租户服务还必须做好租户隔离、缓存失效与隐私保护，绝不能让用户 A 的前缀缓存泄漏给用户 B。

## 4. 朴素连续预留为什么会浪费大量显存？

假如你运营一个推理服务，接口允许每条请求最多输出 2048 个 token，但发来提示时你根本不知道模型写 30 个词就会停，还是会写满 2048 个词。

如果采用最朴素的**连续内存预留**：每条请求一进来，就按最大长度在显存里圈一大块连续空间。结果立刻出现三种浪费：

- **预留浪费（Reservation waste）**：模型只写了 50 个词就结束，提前圈走的那一大片未来空间在整条请求运行期间别人全用不了。
- **外部碎片（External fragmentation）**：不同长度的请求来来走走，释放后留下许多东一块、西一块的小空洞，合起来够大却拼不成一条新请求要的连续大块。
- **内部碎片（Internal fragmentation）**：哪怕改成按固定块分配，每条请求最后一个块没填满的尾巴也会有少量空槽。

## 5. PagedAttention：借用操作系统“虚拟内存分页”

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

<!-- lab:l5-paging -->

对照手算：块长 `4` 时分别分配 `[8, 12, 16]`，共 `36` 个 token 槽、尾部浪费 `9`；块长 `8` 时分别分配 `[8, 16, 16]`，共 `40` 槽、浪费 `13`。注意一个“token 槽”存放的是该 token 对应全部层与 KV 头的信息，不是 1 个字节。

## 6. 块越小越好吗？

不是！这里存在清晰的工程权衡：

- **块太小**：每条请求的块尾内部碎片确实更少，但块表变长、地址查找开销增大，且 GPU kernel 读取太零碎的内存块会降低访存效率。
- **块太大**：查表和管理开销小，但每条请求最后一个块的尾部浪费重新变大。

课件举 `B = 16` 作为常见量级示例，但并非所有后端硬件的唯一最优值。此外，分页机制虽然大幅提升了并发承载能力，却**不会创造无限显存，也不会把 KV 数据本身压缩成更少向量**——系统调度器仍需处理并发上限、驱逐（eviction）或重计算。想把 KV 数据本身变少、变短，就要看下一篇的 GQA 和 MLA。

## 理解检查

<details><summary>开了 KV Cache，是不是就不再计算注意力了？</summary><p>不是。KV Cache 省掉的是把旧前缀重新做线性投影等重复计算；新 token 依然要拿自己的新 Q 去读取历史 K/V 并完成点积、Softmax 和加权求和。</p></details>
<details><summary>PagedAttention 会自动丢弃离得较远的历史 token 吗？</summary><p>不会。它只改变物理显存的切块与映射管理，逻辑上能看到哪些历史 token 仍完全由模型架构与因果 mask 决定。</p></details>

来源：PDF 第 103–120 页；缓存容量算例、虚拟内存类比、块表对比图与碎片数字为教学构造。
