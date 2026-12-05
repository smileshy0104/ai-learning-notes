---
slug: l2-moe
title: MoE：每个 Token 选择哪些专家？
collection: cme295
lecture: 2
description: 先从一次具体的路由走一遍，再看公式。讲清专家是什么、总参数与激活参数、路由塌缩，以及稀疏带来的容量与通信代价。
order: 40
kind: lesson
status: published
tags: [MoE, Router, Top-k, 负载均衡, 入门]
---

## 1. 先记住三句话

对应 PDF 第 35–50 页。这一节名词多，但骨架只有三句：

1. <strong>大模型的计算浪费</strong>：如果每个 token 都要过一遍所有参数，回答简单问题时也在做大量无用计算。
2. <strong>稀疏</strong>：准备很多“专家”子网络，每个 token 只走其中少数几位。参数总量很大，单步计算只按选中的几位算。
3. <strong>代价换了个地方</strong>：省下的是计算，付出的是显存、跨设备通信和调度复杂度；而且必须防止所有 token 都涌向同一位专家。

后面所有内容都在解释这三句。读的时候可以把它们当路标：看到新名词，先问它对应哪一句。

## 2. 问题从哪来

上一节留下一个矛盾：模型越大效果越好，但模型越大，每次前向传播的计算也越多。

课件的类比很贴切：一个房间里坐着数学、物理、生物等不同背景的人。你有一个数学问题，需要问遍所有人吗？显然只问数学专家就够了。

MoE（Mixture of Experts，专家混合）就是把这件事做成网络结构：准备很多个子网络（专家），每个 token 只经过其中少数几个。

## 3. 一层里到底发生了什么

先不看公式，跟着一个 token 走一遍。图里画的就是下面的过程：

<div class="l2-figure-scroll"><svg viewBox="0 0 660 246" role="img" aria-label="MoE 一层的三个步骤示意：路由器给四位专家打分并选出前两位，两位专家各自算出向量并按权重相加" style="width:100%;max-width:660px"><text x="110" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">① 打分并选择</text><text x="330" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">② 只算被选中的</text><text x="550" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">③ 加权相加</text><rect x="40" y="34" width="140" height="34" rx="6" fill="none" stroke="var(--diagram-line)"/><text x="110" y="56" fill="var(--ink)" font-size="12" text-anchor="middle">x = [1, 2]</text><path d="M110 68V84" stroke="var(--diagram-line)" stroke-width="1.4" marker-end="url(#moe-arrow)"/><rect x="40" y="86" width="140" height="30" rx="6" fill="none" stroke="var(--diagram-line)"/><text x="110" y="106" fill="var(--ink)" font-size="12" text-anchor="middle">路由器</text><path d="M110 116V132" stroke="var(--diagram-line)" stroke-width="1.4" marker-end="url(#moe-arrow)"/><text x="58" y="148" fill="var(--muted)" font-size="11">专家1</text><rect x="96" y="136" width="56" height="19" rx="4" fill="none" stroke="var(--accent)"/><text x="124" y="150" fill="var(--accent)" font-size="11" text-anchor="middle">0.55</text><text x="162" y="150" fill="var(--accent)" font-size="11">✓</text><text x="58" y="174" fill="var(--muted)" font-size="11">专家2</text><rect x="96" y="162" width="56" height="19" rx="4" fill="none" stroke="var(--accent)"/><text x="124" y="176" fill="var(--accent)" font-size="11" text-anchor="middle">0.25</text><text x="162" y="176" fill="var(--accent)" font-size="11">✓</text><text x="58" y="200" fill="var(--muted)" font-size="11">专家3</text><rect x="96" y="188" width="56" height="19" rx="4" fill="none" stroke="var(--muted)"/><text x="124" y="202" fill="var(--muted)" font-size="11" text-anchor="middle">0.15</text><text x="162" y="202" fill="var(--muted)" font-size="11">✗</text><text x="58" y="226" fill="var(--muted)" font-size="11">专家4</text><rect x="96" y="214" width="56" height="19" rx="4" fill="none" stroke="var(--muted)"/><text x="124" y="228" fill="var(--muted)" font-size="11" text-anchor="middle">0.05</text><text x="162" y="228" fill="var(--muted)" font-size="11">✗</text><text x="330" y="42" fill="var(--muted)" font-size="10.5" text-anchor="middle">只看前两位</text><rect x="258" y="56" width="146" height="40" rx="6" fill="none" stroke="var(--accent)"/><text x="268" y="72" fill="var(--ink)" font-size="11.5">专家1</text><text x="268" y="88" fill="var(--muted)" font-size="11">[2, 0]</text><text x="396" y="81" fill="var(--accent)" font-size="11" text-anchor="end">×0.6875</text><rect x="258" y="108" width="146" height="40" rx="6" fill="none" stroke="var(--accent)"/><text x="268" y="124" fill="var(--ink)" font-size="11.5">专家2</text><text x="268" y="140" fill="var(--muted)" font-size="11">[0, 4]</text><text x="396" y="133" fill="var(--accent)" font-size="11" text-anchor="end">×0.3125</text><rect x="258" y="164" width="146" height="22" rx="6" fill="none" stroke="var(--diagram-line)" stroke-dasharray="4 3"/><text x="331" y="179" fill="var(--muted)" font-size="10.5" text-anchor="middle">专家3 不执行</text><rect x="258" y="190" width="146" height="22" rx="6" fill="none" stroke="var(--diagram-line)" stroke-dasharray="4 3"/><text x="331" y="205" fill="var(--muted)" font-size="10.5" text-anchor="middle">专家4 不执行</text><text x="550" y="42" fill="var(--muted)" font-size="10.5" text-anchor="middle">按权重相加</text><text x="550" y="62" fill="var(--ink)" font-size="11.5" text-anchor="middle">0.6875×[2,0]</text><text x="550" y="82" fill="var(--ink)" font-size="11.5" text-anchor="middle">+ 0.3125×[0,4]</text><rect x="470" y="100" width="160" height="38" rx="6" fill="none" stroke="var(--accent)"/><text x="550" y="124" fill="var(--accent)" font-size="12.5" text-anchor="middle">y = [1.375, 1.25]</text><path d="M196 150H246" stroke="var(--diagram-line)" stroke-width="1.4" marker-end="url(#moe-arrow)"/><path d="M412 150H462" stroke="var(--diagram-line)" stroke-width="1.4" marker-end="url(#moe-arrow)"/><defs><marker id="moe-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs></svg></div>

<p class="l2-figure-caption">示意图（教学重绘）</p>

### 第 ① 步：打分

设这个 token 的表示是二维向量 `x = [1, 2]`。路由器（router，也叫 gate）把 x 变成四个分数，再经 softmax 变成概率。为了好算，本页直接取：

```text
专家1  0.55
专家2  0.25
专家3  0.15
专家4  0.05
```

四个数加起来是 1，可以理解为“每个 token 的预算怎么分给四位专家”。

### 第 ② 步：只留前 k 位

Top-2 表示只保留分数最高的两位，也就是专家 1 和专家 2。专家 3、4 这一步完全不计算。

被留下两位的权重需要重新归一化，让它们加起来等于 1：

```text
保留的质量 = 0.55 + 0.25 = 0.8
专家1 权重 = 0.55 / 0.8 = 0.6875
专家2 权重 = 0.25 / 0.8 = 0.3125
```

### 第 ③ 步：各自计算，再按权重相加

两位专家各自把同一个 x 加工成新向量（下一小节解释它们怎么算），然后按权重加起来。

<strong>注意这一步在做什么</strong>：路由器那四个概率只决定“派谁、派多少”，真正传给下一层的数值来自专家的计算。概率本身不参与输出。

## 4. 专家到底是什么

初学者最容易把“专家”想成四个独立的小模型。更准确的说法：<strong>一个专家就是一个前馈网络（FFN）</strong>，通常是“线性层 → 激活函数 → 线性层”。

用一个玩具版本就能看清。本页的例子把专家定义成两个极简的线性映射：

| 专家 | 规则 | 对 x = [1, 2] 的输出 |
| --- | --- | --- |
| 专家1 | 第一维乘 2，第二维清零 | [2, 0] |
| 专家2 | 第一维清零，第二维乘 2 | [0, 4] |

于是加权相加就是逐坐标做乘加：

```text
第一维：0.6875 × 2 + 0.3125 × 0 = 1.375
第二维：0.6875 × 0 + 0.3125 × 4 = 1.25
y = [1.375, 1.25]
```

真实专家不是这样的手工规则，而是训练出来的权重矩阵，维度和 token 表示一样大。但计算形态完全一致：<strong>输入是 x，输出是同维向量，中间经过若干层线性变换与激活</strong>。

还有一点常被误解：专家<strong>不是人工指定的学科分工</strong>。没有“数学专家”“语法专家”的标签，它们学成什么样，由训练自己决定。

<!-- lab:l2-routing -->

## 5. 把刚才的过程写成公式

现在回头看公式，它只是把图里的三步写短：

```text
打分：g(x) = softmax(W x)
选择：S(x) = TopK(g(x))
输出：y = Σ_{i∈S} wᵢ · Eᵢ(x)
```

逐行对应图里的步骤：

| 公式 | 对应第几步 | 在做什么 |
| --- | --- | --- |
| `W x` | ① | 一个矩阵把 x 变成每位专家的分数 |
| `softmax` | ① | 把分数压成总和为 1 的概率 |
| `TopK` | ② | 只留前 k 位，其余不计算 |
| `wᵢ` | ② | 被留下几位重新归一化后的权重 |
| `Eᵢ(x)` | ③ | 第 i 位专家把 x 加工成新向量 |
| `Σ` | ③ | 按权重把这些向量加起来 |

<strong>稠密与稀疏的区别就在 TopK 这一步：</strong>

| 类型 | 算哪些专家 | 好处 | 代价 |
| --- | --- | --- | --- |
| 稠密 MoE | 全部，只是权重不同 | 表达平滑 | 计算随专家数增长 |
| 稀疏 MoE | 只算 Top-k | 参数多、计算省 | 路由与通信更复杂 |

课件强调：真正有用的是稀疏 MoE。

## 6. 先补两个概念：注意力与 FFN

这一节一直在说“把 FFN 换成专家”。如果对这两个部件的分工没把握，后面的取舍就看不明白，所以先用一小节补上。

一个 Transformer 块里并排放着两个子层，各自带残差与归一化：

| 子层 | 做什么 | 位置互通 | 主要参数 |
| --- | --- | --- | --- |
| 注意力 | 用查询匹配可见位置的键，再汇总它们的值 | 是 | 四组 `d×d` 投影 |
| FFN | 线性 → 激活 → 线性，逐位置独立 | 否 | `d×d_ff`、`d_ff×d` |

用一句话区分：**注意力负责“位置之间交换信息”，FFN 负责“在单个位置上做加工”。**

FFN 的中间维度 d_ff 通常比模型宽度 d 大，常见是 2.7 到 4 倍。它的参数是 `2 × d × d_ff`，注意力的参数约 `4 × d²`。代一组真实数字进去（GPT-3 的配置：d = 12288，d_ff = 49152，96 层）：

```text
每层 FFN = 2 × 12288 × 49152 ≈ 1.2×10⁹，96 层约 116B
每层注意力 = 4 × 12288² ≈ 6.0×10⁸，96 层约 58B
两者合计约 174B
```

也就是说，<strong>FFN 占了大约三分之二的参数</strong>。这就解释了为什么“把 FFN 换成专家”能把参数迅速做大——换掉的正是本就占大头的那部分。

## 7. 为什么放在 FFN，而不是注意力

有了上一节的区分，位置就好定了：MoE 的常见做法是<strong>把一部分块里的 FFN 换成一堆 FFN 专家加一个路由器</strong>，注意力层通常不动。

课件现场问了这个问题：如果把专家塞进架构，你放在哪一层？讨论的落点和上一节的区分一致：注意力必须让所有 token 互相看见，切成互斥的专家就打断了两两通信；FFN 本来就逐位置独立，切开不影响其他位置。

顺带回答一个常见追问：能不能把注意力头当专家？课件说这个方向可以试，但目前更主流的做法是让多个查询头共享键值，也就是 GQA，因为注意力头的作用是提取不同的匹配模式，而不是承载可互换的计算。详见[注意力与缓存](l2-attention-cache.html)。

由此得到两个“逐 token 不同”的性质：

- 同一句话里，不同 token 可以去不同专家。
- 同一个 token 在不同层，也可以选不同专家。

所以不能说“这次请求固定用某一个模型”，路由是逐 token、逐层发生的。

## 8. 总参数与激活参数：为什么数字差那么多

这是看 MoE 模型规格时最容易读错的地方。假设：

- 共享部分（注意力、嵌入、归一化等）共 1B 参数；
- 4 位专家，每位 0.5B；
- 每个 token 只选 2 位。

那么：

```text
总参数 = 1 + 4 × 0.5 = 3B
单 token 激活参数（简化估计）= 1 + 2 × 0.5 = 2B
```

所以一个“3B 参数”的 MoE 模型，前向传播时每个 token 只用到约 2B。这就是第 1 节第 2 句的具体含义：容量大了，单步计算没跟着涨。

三点要注意：

- <strong>显存仍要装下总参数</strong>，或者靠分布式放置、卸载来管理。
- <strong>一个 batch 里不同 token 路由不同</strong>，合起来可能用到全部专家。
- <strong>激活参数不等于 FLOPs</strong>，它只是参与计算的参数规模，实际计算还受序列长度、批大小影响。

把课件那份开源模型快照读一遍就很具体：专家数 384 或 256，每次前向只激活约 8 位。8 ÷ 384 ≈ 2%，也就是每个 token 只用到约百分之二的路由专家。但别忘了，那 384 位专家仍然要全部放进显存。

## 9. 训练时的麻烦：路由塌缩

到这里有个隐含假设：每个 token 都能被“公平地”分到合适专家。实际训练中经常不是这样。

训练初期，某位专家碰巧表现稍好，于是更多 token 被派给它；它得到更多更新，变得更好；于是被派得更多。其他专家几乎没机会学习。

这个现象叫<strong>路由塌缩（routing collapse）</strong>。危害是：你以为有 N 位专家，实际有效的可能只有少数几位，容量被浪费了。

课件第 45 页用 Switch Transformer 的辅助损失来说明缓解办法。先看直觉：<strong>如果整批 token 大量涌向同一位专家，就要惩罚它。</strong>

```text
L_aux = α · N · Σᵢ fᵢ · Pᵢ
```

| 符号 | 含义 |
| --- | --- |
| `fᵢ` | 实际被路由到专家 i 的 token 比例（真实分配） |
| `Pᵢ` | 路由器给专家 i 的平均概率（模型倾向） |
| `N` | 专家总数 |
| `α` | 这一项在主损失里的权重 |

两件事同时偏斜时，乘积才会变大：既“被偏爱”（P 高）又“被实际塞满”（f 高）。这正是塌缩的特征。

<strong>手算：N=4，α=0.01。</strong>

| 情况 | f | P | L_aux |
| --- | --- | --- | --- |
| 完全均衡 | [0.25, 0.25, 0.25, 0.25] | [0.25, 0.25, 0.25, 0.25] | 0.0100 |
| 偏向一位 | [0.75, 0.25, 0, 0] | [0.7, 0.2, 0.05, 0.05] | 0.0230 |

验算第一种：`0.01 × 4 × (0.25×0.25 × 4) = 0.01 × 4 × 0.25 = 0.01`。偏向一位时损失翻倍以上，说明辅助项确实在惩罚不均衡。

<strong>公式里为什么乘 N？</strong> 均衡时 `fᵢ` 与 `Pᵢ` 都等于 1/N，乘积求和是 1/N，再乘 N 正好得 1，把“完全均衡”归一到 1，再乘 α 就是表里的 0.01。

<strong>路由在 token 层，统计在 batch 层。</strong> 每个 token 自己决定去哪；但 `fᵢ` 是一整批 token 的平均分配比例。单个 token 看是最优选择，整批看可能严重倾斜——这就是为什么要看批次统计，而不是逐个 token 检查。

### 硬选择不可导，路由器怎么学

`TopK` 的“选哪几个”是硬判断，本身不可导。常见做法是：梯度沿路由概率和选中专家的输出回传，而把实际分配比例 `fᵢ` 当作不回传梯度的统计量。不同论文的细节不同，但共同点是<strong>不让梯度穿过那个硬的索引选择</strong>。

## 10. 稀疏的代价：容量、丢 token 与通信

回到第 1 节第 3 句：省下的计算，代价挪到了别处。

<strong>容量上限（capacity）</strong>：实现里通常规定每位专家最多接收多少 token，由容量因子决定：

```text
每位专家的容量 = 容量因子 × 批内 token 数 ÷ 专家数
```

例：一批 4096 个 token，8 位专家，容量因子 1.25：

```text
4096 ÷ 8 = 512
每位容量 = 1.25 × 512 = 640
总名额 = 8 × 640 = 5120
```

均衡时只需要 512 × 8 = 4096，多出的 1024 是余量。但如果路由偏向某一位，比如它分到 900 个 token，那么 900 − 640 = 260 个 token 会被丢弃或转发到别处。这也是为什么“路由均衡”不只是训练技巧，它直接关系到推理质量。

<strong>通信</strong>：专家通常分散在不同设备上。每个 token 要先送到目标专家所在设备，算完再送回来，这一步叫 all-to-all 通信。专家越多、切得越细，这一步越重。

<strong>显存</strong>：全部专家都要常驻，见第 7 节。

## 11. 现在的做法：共享专家与细粒度专家

课件第 49–50 页提到近两年的两个趋势。

<strong>共享专家（shared experts）</strong>：无论路由选谁，某些专家总会被执行。因为总有一些通用计算是每个 token 都需要的，没必要让每位路由专家重复学一遍。

<strong>细粒度专家（fine-grained experts）</strong>：不再用 8 或 16 位大专家，而是用几十到几百位小专家，每次激活其中若干位。专家更专、更细，组合空间更大。课件展示的图表显示，在相近激活参数下，专家数更多的模型效果更好。这与第 7 节那份快照里的 384 位专家是同一趋势。

课件第 49–50 页列出的具体模型规格是带日期的快照，用来观察量级即可，不要当成长期榜单。

## 12. MoE 与缩放法则

课件问答里有人问：MoE 也服从缩放法则吗？老师的回答是不能直接套：Chinchilla 那套拟合是在稠密模型上做的。常见做法是在自己的结构、数据上用小模型、少 token 重跑一小轮实验，看规律长什么样，再据此决定规模。

所以[缩放法则](l2-scaling.html)里的 20:1 是起点，不是 MoE 的定论。

## 13. 理解检查

<details><summary>第一步里 softmax 之后为什么还要 TopK？</summary><p>softmax 只是把分数变成概率，四位专家都会得到非零权重。TopK 才决定“实际执行哪几位”，把其余专家的计算整块省掉。没有 TopK 就是稠密 MoE。</p></details>
<details><summary>Top-2 是不是整个模型只有两组参数在算？</summary><p>不是。路由只发生在被改造成 MoE 的那些层；注意力、嵌入、归一化等共享组件照常执行。即使在这些层内，也可能还有共享专家参与。</p></details>
<details><summary>专家名是“数学专家”“语法专家”吗？</summary><p>不是。专家是训练出来的权重子网络，没有人工标签。人类可读的分工是我们事后附会的解释。</p></details>
<details><summary>为什么说 MoE 省的是计算不是显存？</summary><p>总参数仍然要存放，只是每次前向不必全部参与。省计算能提高吞吐，但显存占用和专家间通信没有自动消失。</p></details>
<details><summary>容量因子设为 1.0、路由又偏斜时会怎样？</summary><p>超出上限的 token 会被丢弃或转发，实际被处理的表示变少，质量受损。线上常把因子调到 1.25 以上换稳定性，代价是更多显存与通信。</p></details>
<details><summary>MoE 模型能直接套 20 token/参数吗？</summary><p>不能。那个拟合来自稠密模型。换结构后要在自己设置上重做小规模实验，再决定参数与数据的分配。</p></details>

## 14. 容易记混的地方

- 专家不是人工指定的学科，是训练出来的子网络。
- 路由是逐 token、逐层发生的，不是整次请求选一次。
- 路由概率只分配工作量，输出数值来自专家计算。
- 激活参数小于总参数，但显存占用不因此变小。
- 辅助损失是加在主损失上的，不是替换主损失。
- 容量因子大于 1 是留余量，不保证没有 token 被丢。
- 稀疏意味着每步只算少数专家，不意味着模型整体“简单”。

来源：PDF 第 35–50 页及对应问答。Top-2 数值、辅助损失算例、参数拆分、容量因子算例均为教学补充，公式已对照第 45 页核对。
