---
slug: l5-gqa-mla
title: GQA 与 MLA：KV 向量更少，也更短
collection: cme295
lecture: 5
description: 用“共看参考书 vs 存浓缩笔记”类比与结构对比示意图，分清 MHA/GQA/MQA 头共享与 MLA 低维潜变量压缩，并说明 RoPE 与架构改动边界。
order: 90
kind: lesson
status: published
tags: [GQA, MQA, MLA, Low rank]
---

## 1. 分页只管摆放，还能把 KV 数据本身变小吗？

PDF 第 121–137 页。上一篇的 PagedAttention 把显存整理得井井有条，但每个 token 依然带着一大串 K、V 向量。接下来自然要问：**能不能把要存的 KV 数据本身也变少、变短？**

两种思路分别从不同角度动刀：

- **GQA（Grouped-Query Attention，分组查询注意力）**：让多个 Query 头**共用**同一组 K/V，直接减少**向量个数**（好比以前 12 个人每人买一套工具书，现在每组共看 1 套）。
- **MLA（Multi-head Latent Attention，多头潜在注意力）**：把所有头的 K、V 压缩成**一个极短的共享潜变量 `c_t`** 存进缓存，显著压短**向量长度**（好比不存整套厚书，只存一页高密度浓缩笔记，用时再展开）。

需要特别留意（课堂口述中也专门点明）：PagedAttention 可以与两者配合，但 **GQA 和 MLA 往往是二选一的架构路线，而不是随便叠在一起的三个免费开关**，具体要看模型本身怎么设计的。

## 2. GQA：多组 Query 共享 K/V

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

## 3. 能直接把训好的 MHA 模型强行合并成 GQA 吗？

不能假定无损！让多个头共享 K/V 会改变模型的表达能力，通常需要在预训练阶段就选定 GQA，或者在合并权重后继续微调恢复质量。另外，MQA 也并非“一律不能用”或必然质量很差——具体效果取决于任务与训练配方，本质是质量、速度与显存容量之间的工程权衡（模型训练团队通常通过消融实验挑选合适的 `H_kv`）。

## 4. MLA：让所有头共享一个小潜变量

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

## 5. 超简单手算：一份潜变量怎样展开出不同的 K 和 V？

取二维隐藏状态 `h = [1, 2]ᵀ`，下投影 `W_down = [1, 1]`，立刻得到一维潜变量 `c = 1×1 + 1×2 = 3`。缓存里**只存一个数字 `3`**！

需要计算注意力时，令 `W_upK = [1, 2]ᵀ`、`W_upV = [2, −1]ᵀ`：

```text
展开 K：k = W_upK · c = [1, 2]ᵀ × 3 = [3, 6]ᵀ
展开 V：v = W_upV · c = [2, −1]ᵀ × 3 = [6, −3]ᵀ
```

这个小手算直观说明“一份小潜变量可以展开出完全不同的 K 和 V”，但它**不是**在证明任意原始 K/V 都能无损压成一维——MLA 的低维空间是通过训练学出来的架构约束，不是通用无损压缩软件。

忽略位置分支时，传统缓存每 token 要存 `H_q (d_k + d_v)` 个数，MLA 内容分支只存 `d_c` 个数。但真实 MLA（如 DeepSeek-V2）还会配合解耦位置编码带来一小段额外缓存，不能只用 `d_c` 就当成完整模型公式。

## 6. 为什么矩阵吸收绕不开 RoPE？

你可能会问：如果推理时每步都要把历史所有 `c_t` 乘一遍 `W_upK` 展开成大向量，计算岂不是很慢？

MLA 有一个漂亮的线性代数技巧叫**矩阵吸收**：在不含位置旋转的简单内容项里，根据转置性质有

```text
qᵀ (W_upK c) = (W_upKᵀ q)ᵀ c
```

也就是说，可以把 `W_upKᵀ` 提前乘到当前这 **1 个**新查询 `q` 上，然后直接拿变换后的查询去和缓存里的短潜变量 `c` 做点积——全程不用把历史 `c` 展开写回大表！

但加入 **RoPE（旋转位置编码）** 后，位置相关的旋转矩阵夹在了 `q` 和 `k` 中间，直接打断了上面这种简单合并。因此 DeepSeek 式 MLA 专门设计了**解耦位置分支（Decoupled RoPE）**，把携带位置信息的一小段向量和被压缩的内容分支分开处理。所以不能把完整 MLA 简单理解成“加两层线性投影就结束了”。

最后顺手区分一个课堂提到的联系：MLA 和 [LoRA](l3-lora.html) 都借用了“先降维再升维”的低秩分解直觉，但 LoRA 压缩的是**微调时的权重增量**，MLA 压缩的是**推理时每 token 的 KV 缓存表示**，目的与对象完全不同。

## 理解检查

<details><summary>GQA 把 24 个 KV 头降到 2 个，节省 92% 是否意味着模型总权重和总显存也减少 92%？</summary><p>不是。这个比例特指同等维度假设下的 KV Cache 体积，不包含 Query 投影、FFN 权重、词嵌入、激活值或系统工作区。</p></details>
<details><summary>MLA 让所有头共享同一个潜变量 c_t，会让所有注意力头算出一模一样的 K 和 V 吗？</summary><p>不会。每个头和 K/V 各自拥有不同的上投影矩阵 W_upK、W_upV；共享的是压缩后的底稿 c_t，展开后的各头表示仍然可以各不相同。</p></details>

来源：PDF 第 121–137 页；容量换算、类比、结构对比图与投影手算为教学补充。具体模型规格仅按课件快照理解。
