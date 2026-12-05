---
slug: l2-attention-cache
title: 注意力效率：滑动窗口、KV Cache 与 GQA
collection: cme295
lecture: 2
description: 先复习 Q/K/V 与注意力公式，再分清三件事：少看远处、复用历史、共享键值，并亲手算出缓存与权重各占多少显存。
order: 60
kind: lesson
status: published
tags: [SWA, KV Cache, GQA, MQA, MHA, 入门]
---

## 1. 先说清这一节要解决什么

对应 PDF 第 75–83 页。这一节只回答一个问题：<strong>让注意力在长文本上别那么贵</strong>。

贵的来源一句话：每个位置都要和所有可见位置比一遍，n 个位置就有 n×n 次比较。三种优化各自砍掉不同的部分：

| 优化 | 砍掉什么 | 效果 |
| --- | --- | --- |
| 滑动窗口 | 只看最近 w 个位置 | n×n 变成 n×w |
| KV Cache | 生成时不重算历史键值 | 每步只算新 token |
| GQA / MQA | 多个查询头共用键值 | 缓存和投影变小 |

它们能叠加，但压的是不同的账：窗口压计算，缓存压重复计算，GQA 压显存。读的时候先记住这张表，后面每一节都会回到它。

## 2. 注意力很贵，贵在哪

对应 PDF 第 75–83 页。

先回忆注意力在做什么。每个位置发出一个查询（query，Q），拿它和所有可见位置的键（key，K）做点积，得到匹配程度；再用这些匹配程度作为权重，把对应位置的值（value，V）加权求和。

设序列长度为 n，那么：

```text
每个位置都要和 n 个位置比较 → 共 n × n 个分数
```

n 翻倍，分数变成 4 倍；n 变 10 倍，分数变 100 倍。这就是注意力随序列长度平方增长的来源，也是长上下文昂贵的根本原因。

课件在这一节给出三种不同方向的优化。初学者最容易混淆它们，所以先把三者的分工写清楚：

| 优化 | 改变的是什么 | 省的是 |
| --- | --- | --- |
| 滑动窗口（SWA） | 一个位置<strong>允许看</strong>哪些位置 | 计算量（少算远处连接） |
| KV Cache | 生成时<strong>是否重算</strong>历史键和值 | 重复计算 |
| GQA / MQA | 多个查询头<strong>共享</strong>几组键和值 | 缓存显存与键值投影 |

这三件事可以同时使用，但任何一项都不能推出另外两项。下面逐个展开。

## 3. 先复习：Q、K、V 各自在做什么

后面的三种优化都建立在同一条公式上，先把符号对上。对当前位置 m：

```text
匹配分数：s(m, n) = qₘ · kₙ / √d
注意力权重：α(m, n) = softmax over 可见的 n
输出：oₘ = Σₙ α(m, n) · vₙ
```

三步的分工用一句话说明：

| 符号 | 叫什么 | 类比 |
| --- | --- | --- |
| Q（query，查询） | 当前位置“我在找什么” | 你的提问 |
| K（key，键） | 某位置“我能被什么找到” | 书脊上的标题 |
| V（value，值） | 该位置“我能提供的内容” | 书里的正文 |

<strong>为什么键和值要分开？</strong> 因为“怎么被找到”和“找到之后拿走什么”不是一回事。键负责被比对，值负责被搬运；共用一套会让匹配和内容互相牵制。

一个小例子（二维、三个位置）。设当前位置的查询是 `q = [1, 0]`，两个可见位置的键分别是 `k₁ = [1, 0]`、`k₂ = [0, 1]`，值分别是 `v₁ = [1, 2]`、`v₂ = [3, 0]`：

```text
分数：q·k₁ = 1，q·k₂ = 0
权重：softmax([1, 0]) ≈ [0.73, 0.27]
输出：0.73 × [1, 2] + 0.27 × [3, 0] ≈ [1.54, 1.46]
```

记住这个形状：<strong>查询决定“看谁”，权重决定“看多少”，值决定“拿走什么”</strong>。滑动窗口改的是“允许看谁”，KV Cache 改的是“要不要重算键和值”，GQA 改的是“键和值存几份”。

## 4. 滑动窗口：每层只看近邻

SWA = Sliding Window Attention。做法很简单：一个位置只允许看自己左边 w 个位置（w 叫窗口大小）。

以窗口左向 2 为例：

```text
位置：  1 2 3 4 5 6
查询6： × × × ✓ ✓ ✓
查询5： × × ✓ ✓ ✓ ×
```

查询 6 只能看位置 4、5、6，看不到 1、2、3。这样分数从 n×n 降到 n×w，n 增大时线性增长而不是平方增长。

<strong>但信息不会因此断掉。</strong> 关键在多层堆叠：

- 第 1 层：位置 6 读到位置 4。
- 第 2 层：位置 4 的表示里已经含有位置 2 的信息，于是位置 6 间接知道位置 2。
- 第 3 层：再往外扩一圈。

每层向左多看 r 个位置，L 层后理论可达约 L×r + 1 个位置。r=2 时，1、2、3 层分别覆盖 3、5、6 个位置。

这个概念和卷积神经网络里的<strong>感受野（receptive field）</strong>完全同构：单个卷积核只读局部，但堆叠之后能覆盖很大范围。

<div class="l2-figure-scroll"><svg viewBox="0 0 510 160" role="img" aria-label="滑动窗口示意：第 6 个位置只读取最近三个位置，多层堆叠后可间接看到更远信息" style="width:100%;max-width:510px"><text x="255" y="22" fill="var(--ink)" font-size="13" font-weight="600" text-anchor="middle">单层窗口：查询 6 只能看 4、5、6</text><rect x="55" y="70" width="48" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="79" y="92" fill="var(--muted)" font-size="13" text-anchor="middle">1</text><rect x="122" y="70" width="48" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="146" y="92" fill="var(--muted)" font-size="13" text-anchor="middle">2</text><rect x="189" y="70" width="48" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="213" y="92" fill="var(--muted)" font-size="13" text-anchor="middle">3</text><rect x="256" y="70" width="48" height="34" rx="6" fill="var(--accent)" stroke="var(--accent)"/><text x="280" y="92" fill="var(--on-accent)" font-size="13" text-anchor="middle">4</text><rect x="323" y="70" width="48" height="34" rx="6" fill="var(--accent)" stroke="var(--accent)"/><text x="347" y="92" fill="var(--on-accent)" font-size="13" text-anchor="middle">5</text><rect x="390" y="70" width="48" height="34" rx="6" fill="var(--accent)" stroke="var(--accent)"/><text x="414" y="92" fill="var(--on-accent)" font-size="13" text-anchor="middle">6</text><path d="M79 122C180 148 315 148 381 112" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.7" stroke-dasharray="5 4"/><path d="M381 112l-7 1 5 5" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.7"/><text x="255" y="151" fill="var(--muted)" font-size="11" text-anchor="middle">第 2 层可通过位置 4 间接接触更早信息</text></svg></div><p class="l2-figure-caption">示意图（教学重绘）</p>

<!-- lab:l2-window -->

课件先讲 Longformer 的稀疏注意力模式，再讲局部与全局层混合的做法，以及 Mistral 的窗口实例。注意一个区别：Longformer 里还有少量<strong>全局 token</strong> 可以看所有人，这不是所有局部注意力模型都有的设计。

<strong>边界</strong>：有信息通路不等于信息被完整保留。窗口会改变模型的计算结构，通常需要相应训练或适配；把一个训练好的全局模型直接截断窗口，不保证效果不变。

## 5. KV Cache：生成时别把前文重算一遍

这是推理优化里最重要、也最常被误解的一步。先用一个具体场景理解它。

假设已有前缀 `A teddy bear`，模型刚预测出 `is`，现在要预测下一个词。回忆自回归生成：每一步都把新 token 接到末尾，再算一遍。

<strong>如果不缓存</strong>：每生成一个 token，都要把整个序列（包括 `A`、`teddy`、`bear`、`is`）重新过一遍所有层。前面那些位置的计算结果和上一次完全一样，却白算了一遍。

<strong>如果缓存</strong>：第一次处理前缀时，把每一层算出的 K 和 V 存下来。之后每生成一个 token，只为这个新位置算新的 Q、K、V，然后：

- 用新 Q 去和“缓存里的历史 K + 新 K”算匹配；
- 用匹配权重去加权“缓存里的历史 V + 新 V”。

这就有两个阶段的名字：

| 阶段 | 做什么 | 特点 |
| --- | --- | --- |
| Prefill（预填充） | 一次性处理整个提示，并写入缓存 | 并行度高，算力密集 |
| Decode（逐 token 解码） | 每步只处理一个新位置 | 串行，访存密集 |

把两次预测并排列出来，差别一眼可见：

| 轮次 | 需要处理的位置 | 需要新算的 K、V | 需要重算的 K、V |
| --- | --- | --- | --- |
| 预测 is | A、teddy、bear | 3 个位置的 K/V | 无（第一次） |
| 预测下一个 | A、teddy、bear、is | 只有 is 一个位置的 K/V | 0 个（前三个已缓存） |

不缓存的话，第二行要重算 4 个位置的 K/V；缓存之后只算 1 个。每多生成一个 token，省下的就是前面那一整段。

<strong>为什么可以不重算？</strong> 因为因果注意力保证旧位置看不到新位置，权重又是固定的，所以前文那些位置的 K 和 V 不会因为后面加了词而改变。这是 KV Cache 成立的数学前提。

一个常见追问：<strong>Q 要不要缓存？</strong> 不用。Q 是“当前这个位置要问什么”，只在这一步用一次，之后再也用不到。真正反复被读取的是历史 K 和 V。

<div class="l2-figure-scroll"><svg viewBox="0 0 510 155" role="img" aria-label="KV Cache 示意：提示阶段保存历史键和值，生成阶段只为新 token 计算新的键和值" style="width:100%;max-width:510px"><text x="130" y="22" fill="var(--ink)" font-size="13" font-weight="600" text-anchor="middle">Prefill：一次处理提示</text><text x="385" y="22" fill="var(--ink)" font-size="13" font-weight="600" text-anchor="middle">Decode：每轮只算新位置</text><rect x="45" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="66" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="102" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="123" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="159" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="180" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><path d="M115 108H210" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M205 104l7 4-7 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><text x="130" y="125" fill="var(--muted)" font-size="11" text-anchor="middle">已保存 K/V</text><rect x="285" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="306" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">A</text><rect x="342" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="363" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">teddy</text><rect x="399" y="63" width="42" height="30" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="420" y="83" fill="var(--ink)" font-size="11" text-anchor="middle">bear</text><rect x="456" y="63" width="42" height="30" rx="5" fill="var(--accent)" stroke="var(--accent)"/><text x="477" y="83" fill="var(--on-accent)" font-size="11" text-anchor="middle">is</text><text x="480" y="82" fill="var(--accent)" font-size="11" text-anchor="end">新算 Q/K/V</text><text x="255" y="149" fill="var(--muted)" font-size="11" text-anchor="middle">KV Cache 让历史 K/V 只计算一次</text></svg></div><p class="l2-figure-caption">示意图（教学重绘）</p>

### KV Cache 不是“模型记忆”

需要区分清楚：

- KV Cache 是推理过程中的数值中间结果，只在当前对话、当前模型权重下有效；
- 它不是保存聊天摘要，不是知识库检索，也没有改变模型参数；
- 一旦前缀改变或权重更新，旧缓存就失效。

## 6. 缓存到底能省多少

用两个数字感受一下。假设序列长 4096、模型 32 层、8 个键值头、每头 128 维、FP16：

| 做法 | 每生成一个 token 要做的注意力计算 | 相对成本 |
| --- | --- | --- |
| 不缓存 | 重新处理 4096 个位置 × 32 层 | 约 4096 倍 |
| 有缓存 | 只处理 1 个新位置 × 32 层 | 1 倍 |

差距来自“每个位置都要和全部历史比”这件事——不缓存时，历史被反复算；缓存之后，历史只算一次。

但代价转到显存上：缓存是常驻的，长度越长、并发越多它越大。下一节先讲清它到底占多少，再讲 GQA 怎么把它压下来。

## 7. 多头注意力：为什么会有很多 K 和 V

注意力的“多头（multi-head）”指的是：同一层里并行做多组投影，每组叫一个头，各自关注不同的模式。设查询头数为 h_q。

在标准多头注意力（Multi-Head Attention，MHA）里，每个头都有自己独立的 K 和 V。于是缓存要存的数量正比于头数。

问题来了：<strong>Q 只用一次，K 和 V 却要一直存着。</strong> 头越多，缓存越大。这就是 GQA 的动机。

| 方式 | 键值头数 | 共享关系 | 相对缓存 |
| --- | --- | --- | --- |
| MHA（多头） | 8 | 每个查询头各有独立的 K/V | 100% |
| GQA（分组查询） | 2 | 每 4 个查询头共享一组 K/V | 25% |
| MQA（多查询） | 1 | 8 个查询头共用一组 K/V | 12.5% |

（上表假设 h_q = 8。）

```text
MHA:  Q₁→K₁V₁  Q₂→K₂V₂  Q₃→K₃V₃  … Q₈→K₈V₈
GQA:  Q₁Q₂Q₃Q₄→K₁V₁      Q₅Q₆Q₇Q₈→K₂V₂
MQA:  Q₁…Q₈→K₁V₁
```

GQA 是二者的折中：比 MHA 省缓存，比 MQA 保留更多表达力。MHA 和 MQA 可以看成“共享组数”的两个极端。

<strong>注意</strong>：共享 K/V 不代表所有查询头输出相同。每个 Q 的内容仍不同，只是它们读取同一份键值。

一个边界：GQA 之所以流行，是经验结果——多数报告显示它在接近 MHA 的质量下拿到了接近 MQA 的缓存开销。这是实验观察，不是定理；头数、模型大小、任务不同，最优折中也会移动。

<div class="l2-figure-scroll"><svg viewBox="0 0 570 150" role="img" aria-label="MHA、GQA、MQA 对比：查询头如何共享键和值" style="width:100%;max-width:570px"><text x="88" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">MHA：每头一组</text><rect x="28" y="35" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="51" y="50" fill="var(--ink)" font-size="10" text-anchor="middle">Q₁</text><path d="M77 46H110" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M106 42l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="115" y="35" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="138" y="50" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><rect x="28" y="65" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="51" y="80" fill="var(--ink)" font-size="10" text-anchor="middle">Q₂</text><path d="M77 76H110" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M106 72l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="115" y="65" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="138" y="80" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><rect x="28" y="95" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="51" y="110" fill="var(--ink)" font-size="10" text-anchor="middle">Q₃</text><path d="M77 106H110" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M106 102l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="115" y="95" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="138" y="110" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><rect x="28" y="125" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="51" y="140" fill="var(--ink)" font-size="10" text-anchor="middle">Q₄</text><path d="M77 136H110" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M106 132l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="115" y="125" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="138" y="140" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><text x="258" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">GQA：分组共享</text><rect x="198" y="35" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="221" y="50" fill="var(--ink)" font-size="10" text-anchor="middle">Q₁ Q₂</text><path d="M247 46H280" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M276 42l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="285" y="35" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="308" y="50" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><rect x="198" y="65" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="221" y="80" fill="var(--ink)" font-size="10" text-anchor="middle">Q₃ Q₄</text><path d="M247 76H280" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M276 72l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="285" y="65" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="308" y="80" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><text x="428" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">MQA：全部共享</text><rect x="368" y="35" width="46" height="22" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="391" y="50" fill="var(--ink)" font-size="10" text-anchor="middle">Q₁ Q₂ Q₃ Q₄</text><path d="M417 46H450" stroke="var(--diagram-arrow)" stroke-width="1.3"/><path d="M446 42l5 4-5 4" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><rect x="455" y="35" width="46" height="22" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="478" y="50" fill="var(--on-accent)" font-size="10" text-anchor="middle">K/V</text><text x="285" y="142" fill="var(--muted)" font-size="11" text-anchor="middle">K/V 头数：4 → 2 → 1，缓存随之减少</text></svg></div><p class="l2-figure-caption">示意图（教学重绘）</p>

## 8. 亲手算一次缓存占多少

缓存公式（未量化、只算 K 和 V）：

```text
bytes = 2 × B × n × L × h_kv × d_head × bytes_per_value
         ↑K和V ↑batch ↑长度 ↑层数 ↑KV头数 ↑每头维度 ↑每个数值字节
```

逐个理解：

- `2`：K 和 V 各一份。
- `B`：同时处理的请求数（batch size）。
- `n`：序列长度。
- `L`：层数，每层都要单独存。
- `h_kv`：键值头数，GQA 的关键变量。
- `d_head`：每个头的维度。
- `bytes_per_value`：每个数值占几个字节，FP16 是 2。

### 从小单位开始算

先算“一层、一个位置、一个头”的键值对：

```text
2（K和V）× 128（维度）× 2（字节）= 512 字节
```

再放大到 8 个 KV 头：

```text
512 × 8 = 4096 字节/位置/层
```

再放大到 4096 个位置：

```text
4096 × 4096 = 16,777,216 字节 = 16 MiB（每层）
```

再放大到 32 层：

```text
16 MiB × 32 = 512 MiB
```

这就是完整 MHA 在 B=1、n=4096、L=32、d_head=128、FP16 下的缓存量。

换成 GQA（h_kv=2），每一步都除以 4：

| 模式 | h_kv | 字节 | 换算 |
| --- | --- | --- | --- |
| MHA | 8 | 536,870,912 | 512 MiB |
| GQA | 2 | 134,217,728 | 128 MiB |
| MQA | 1 | 67,108,864 | 64 MiB |

注意 1 MiB = 1,048,576 字节，不是 1,000,000。

<strong>这个数字只包含 K/V。</strong> 模型权重、激活值、临时工作区、显存碎片、多个并发请求都还没算。所以真实显存占用会比这个大不少。

<strong>再试一个</strong>：如果 batch 从 1 变成 4，其他不变，缓存变成多少？答案是 4 倍，因为每个请求都要独立存一份。

### 和模型权重比一比

单看 128 MiB 好像不大，但要把两条账放在一起：

```text
7B 参数模型，FP16 权重   ≈ 7×10⁹ × 2 字节 = 14 GB
一个 4K 上下文的 GQA 缓存 ≈ 128 MiB
```

权重只加载一次，缓存却按“请求数 × 长度”增长。32 个并发的 4K 请求就是 32 × 128 MiB = 4 GiB，接近权重占用的一半；上下文翻倍或请求翻倍都直接翻倍。

这就是长上下文服务的真实瓶颈：<strong>显存里塞不下的往往不是权重，而是正在跑的这些请求的缓存</strong>。GQA、窗口、更短的上下文上限，本质上都在压这一项。

## 9. 三种优化怎么配合

它们解决的是不同层次的问题，可以叠加：

```text
滑动窗口 → 减少每次要比较的 K/V 数量（n 从全长变成 w）
KV Cache → 避免重复计算历史 K/V
GQA      → 减少每个位置需要存储的 K/V 份数
```

举个组合场景：一个使用 GQA、窗口 4096 的模型，在长文本上既要算得快（窗口限制），又不能每步重算（缓存），显存还要可控（共享 KV 头）。三者缺一不可。

还有一层容易漏掉的配合：<strong>窗口会直接给缓存设上限</strong>。如果每个位置只保留最近 w 个位置的键值，缓存长度就不再随上下文无限增长，而是稳定在 w。所以“长上下文装不下”这个问题，有时靠窗口缓解，有时靠共享 KV 头缓解，两者压的是同一张账的不同因子。

另外要区分两个阶段的开销：Prefill 是并行处理提示，算力密集；Decode 每步只处理一个新 token，访存密集。所以“提示很长”主要压 Prefill 的算力，“对话很长”主要压 Decode 的带宽与缓存。

## 10. 理解检查

<details><summary>用了 KV Cache，每步还需要读历史吗？</summary><p>需要。新 Q 仍要和可见的历史 K 算匹配，再汇总历史 V。缓存省掉的是“重新生成历史 K/V”的计算，不是所有历史读取。</p></details>
<details><summary>GQA 能把端到端速度提高 4 倍吗？</summary><p>不能这样保证。缓存容量按公式确实缩小 4 倍，但实际速度还受带宽、其他算子、批大小和内核实现影响。缓存变小主要改善的是“能放多长”和“能并发多少”。</p></details>
<details><summary>滑动窗口会不会丢掉远处信息？</summary><p>单层会，但多层堆叠后信息可以间接传播，就像卷积的感受野。代价是精确的远处细节可能被压缩或丢失，不是无损保留。</p></details>
<details><summary>键和值为什么不能合并成一套？</summary><p>因为“怎么被找到”和“找到后拿走什么”是两件事：键参与匹配，值参与汇总。合在一起会让匹配和内容互相牵制。</p></details>
<details><summary>7B 模型权重 14 GB，为什么长上下文服务还会显存不足？</summary><p>权重只占固定一份，KV 缓存却随请求数与上下文长度增长。32 个 4K 请求的缓存就有 4 GiB，长度或并发翻倍都直接翻倍。</p></details>

## 11. 容易记混的地方

- KV Cache 缓存的是 K 和 V，不是 Q，也不是“整段对话的语义”。
- Prefill 是并行处理提示，Decode 是逐 token 生成，两者耗时特征不同。
- GQA 减的是 KV 头数，不是查询头数。
- 滑动窗口和 GQA 都可以减少成本，但一个减位置、一个减份数，不能互相替代。
- MiB 与 MB 差约 4.8%，大数上不能混用。

来源：PDF 第 75–83 页、字幕中 KV Cache 的讲解。缓存公式、字节算例、窗口可达分析为教学补充，第 82 页已视觉核对。
