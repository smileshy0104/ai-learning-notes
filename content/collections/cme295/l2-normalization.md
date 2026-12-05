---
slug: l2-normalization
title: 归一化：Pre-Norm 与 RMSNorm
collection: cme295
lecture: 2
description: 先说清归一化解决什么问题，再分清“放在哪里”与“用什么公式”，用 [1,3] 手算 LayerNorm 与 RMSNorm 的差别。
order: 70
kind: lesson
status: published
tags: [Pre-Norm, Post-Norm, LayerNorm, RMSNorm, 入门]
---

## 1. 这一节其实有两个独立问题

对应 PDF 第 84–88 页。初学者读到“Pre-Norm”“RMSNorm”会以为它们是同一件事的两种叫法，其实它们回答的是完全不同的问题：

| 问题 | 答案选项 | 关心什么 |
| --- | --- | --- |
| 归一化放在子层的哪一侧？ | Post-Norm / Pre-Norm | 梯度能不能顺畅流回去 |
| 用哪个公式做归一化？ | LayerNorm / RMSNorm | 要不要减均值、要不要学两组参数 |

这两件事可以自由组合。今天的模型常见的是 Pre-Norm 加 RMSNorm，但这不是唯一搭配，也不是说“Pre-Norm 就是 RMSNorm”。

但在讨论“放哪、用哪个公式”之前，还有一个更基础的问题：<strong>为什么要归一化</strong>？

## 2. 归一化到底解决什么问题

神经网络每一层都做“加权求和 + 激活”，输出的数值范围会随层数漂移。假设某一层的输出整体被放大 1.5 倍，传到第 20 层：

```text
1.5²⁰ ≈ 3325
```

如果缩小到 0.5 倍，第 20 层就只剩：

```text
0.5²⁰ ≈ 0.00000095
```

前者会让激活值爆炸、梯度失去控制；后者会让信号衰减到接近 0，后面的层什么也学不到。归一化的作用就是<strong>在每个位置把数值拉回可控范围</strong>（均值 0、方差 1 附近），让几十层的堆叠还能稳定训练、用更大的学习率。

顺带要分清它和批归一化（BatchNorm）的区别，初学者常混：

| 归一化 | 在哪些数上统计 | 是否依赖 batch |
| --- | --- | --- |
| BatchNorm | 同一通道、跨样本统计 | 是，batch 大小会改变结果 |
| LayerNorm | 单个样本自己的特征维 | 否，每个 token 独立算 |

Transformer 处理变长序列、batch 里还常有补齐，所以更偏好不依赖 batch 的 LayerNorm。


## 3. 先理解残差连接

要理解“放在哪一侧”，先要知道子层长什么样。

一个 Transformer 块里的子层（注意力或 FFN）接收输入 x，加工成 f(x)。残差连接（residual connection）的做法是：

```text
输出 = x + f(x)
```

为什么可以简单相加？因为 x 是一条直通路径：梯度可以沿这条路直接回传，不必穿过 f 的所有运算。这对几十层、上百层的网络能否训练起来至关重要。

归一化的位置问题，就是问：这个 Norm 放在 `x + f(x)` 的外面，还是里面？

## 4. Post-Norm 与 Pre-Norm

```text
Post-Norm: y = Norm(x + f(x))      ← 先相加，再归一化
Pre-Norm:  y = x + f(Norm(x))      ← 先归一化，再进子层
```

（省略了 dropout，不影响这里的讨论。）

<div class="l2-figure-scroll"><svg viewBox="0 0 700 145" role="img" aria-label="Post-Norm 与 Pre-Norm 的残差路径对比：归一化在相加之后或子层之前" style="width:100%;max-width:700px"><defs><marker id="norm-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs><text x="113" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">Post-Norm：先相加，再归一化</text><rect x="18" y="55" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="44" y="73" fill="var(--ink)" font-size="11" text-anchor="middle">输入 x</text><rect x="90" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="116" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">子层 f</text><path d="M70 69H88V49H90" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><circle cx="168" cy="49" r="14" fill="var(--accent)"/><text x="168" y="54" fill="var(--on-accent)" font-size="16" text-anchor="middle">＋</text><path d="M142 49H152" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><path d="M44 83V104H168V65" fill="none" stroke="var(--muted)" stroke-width="1.3" stroke-dasharray="4 3" marker-end="url(#norm-arrow)"/><rect x="190" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="216" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">Norm</text><path d="M182 49H188" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><rect x="262" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="288" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">输出 y</text><path d="M242 49H260" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><text x="460" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">Pre-Norm：先归一化，再相加</text><rect x="365" y="55" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="391" y="73" fill="var(--ink)" font-size="11" text-anchor="middle">输入 x</text><rect x="437" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="463" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">Norm</text><path d="M417 69H435V49H437" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><rect x="509" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="535" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">子层 f</text><path d="M489 49H507" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><circle cx="587" cy="49" r="14" fill="var(--accent)"/><text x="587" y="54" fill="var(--on-accent)" font-size="16" text-anchor="middle">＋</text><path d="M561 49H571" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><rect x="609" y="35" width="52" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="635" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">输出 y</text><path d="M601 49H607" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm-arrow)"/><path d="M391 83V104H587V65" fill="none" stroke="var(--muted)" stroke-width="1.3" stroke-dasharray="4 3" marker-end="url(#norm-arrow)"/><text x="350" y="137" fill="var(--muted)" font-size="10.5" text-anchor="middle">残差直通路径</text></svg></div><p class="l2-figure-caption">示意图（教学重绘）</p>

用一句话说清区别：

- <strong>Post-Norm</strong>：残差主通路上的数值每经过一个子层就被 Norm 改写一次。
- <strong>Pre-Norm</strong>：残差主通路始终保持 `x` 的原样，Norm 只作用在子层支路里。

原论文用的是 Post-Norm。后来的模型逐渐改成 Pre-Norm，原因是深层网络里 Post-Norm 容易训练不稳：主通路上的数值反复被归一化，梯度回传时受到限制，常常需要精心调学习率预热（warmup）才能训起来。

Pre-Norm 让主通路“干净”，梯度更容易从深层传回浅层，训练更稳。

<strong>但别过度承诺</strong>：Pre-Norm 不保证“任何深度都必然能训”，它只是改善了条件。初始化、优化器、数值精度、层数仍然都影响训练。另外，Pre-Norm 的输出没有被归一化，越深数值可能越大，有些实现会在最后一层后补一个 Norm，就是为了这个原因。

## 5. LayerNorm：减均值，再按标准差缩放

现在看公式本身。对一个 token 的 d 维表示 x：

```text
μ = mean(x)
σ² = mean((x − μ)²)
LN(x) = γ ⊙ (x − μ) / √(σ² + ε) + β
```

逐个拆解：

- `μ`：这一串数的平均值。
- `x − μ`：减去均值，叫<strong>中心化（centering）</strong>，让结果均值为 0。
- `σ²`：方差，衡量这串数有多分散。
- `(x − μ)/√(σ² + ε)`：再除以标准差，让结果方差接近 1，叫<strong>缩放（scaling）</strong>。
- `ε`：很小的常数，防止除以 0。
- `γ`、`β`：可学习的缩放和偏移，初始化通常取 γ=1、β=0，也就是先照归一化结果用，训练中再学要不要恢复一些幅度和位置。
- `⊙`：逐项相乘。

注意计算方向：是<strong>沿着特征维度</strong>算的，也就是对“这个 token 自己的那一串数”统计，而不是把不同 token 混在一起。

<strong>既然要归一化，为什么还留 γ 和 β？</strong> 因为归一化把尺度信息抹掉了，而某些层可能确实需要更大的幅度来表达。γ 和 β 把“要不要恢复”交给模型自己学：想保持标准化就学到 1 和 0，想要别的尺度就学别的值。这也是 RMSNorm 保留 γ、却常去掉 β 的原因——偏移的作用比缩放小。


### 用 [1, 3] 算一遍

为了好算，先取 γ=[1,1]、β=[0,0]，并忽略 ε：

```text
μ = (1 + 3) / 2 = 2
x − μ = [1−2, 3−2] = [−1, 1]
σ² = ((−1)² + 1²) / 2 = 1
σ = 1
LN([1,3]) = [−1, 1]
```

结果均值是 0（(−1+1)/2 = 0），方差是 1。这就是 LayerNorm 想做成的样子。

<div class="l2-figure-scroll"><svg viewBox="0 0 650 210" role="img" aria-label="LayerNorm 与 RMSNorm 对向量 [1,3] 的处理对比" style="width:100%;max-width:650px"><text x="325" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">LayerNorm：减均值 / RMSNorm：只缩放</text><text x="125" y="43" fill="var(--muted)" font-size="11" text-anchor="middle">输入 [1, 3] →</text><rect x="45" y="55" width="30" height="20" rx="3" fill="var(--diagram-arrow)"/><text x="60" y="50" fill="var(--muted)" font-size="10" text-anchor="middle">1</text><rect x="93" y="15" width="30" height="60" rx="3" fill="var(--diagram-arrow)"/><text x="108" y="10" fill="var(--muted)" font-size="10" text-anchor="middle">3</text><path d="M120 78V128" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm2-arrow)"/><text x="60" y="155" fill="var(--muted)" font-size="10" text-anchor="middle">−1</text><text x="108" y="155" fill="var(--muted)" font-size="10" text-anchor="middle">1</text><rect x="45" y="115" width="30" height="30" rx="3" fill="var(--diagram-arrow)"/><rect x="93" y="115" width="30" height="30" rx="3" fill="var(--accent)"/><text x="125" y="190" fill="var(--muted)" font-size="10.5" text-anchor="middle">均值 0，方差 1</text><text x="435" y="43" fill="var(--muted)" font-size="11" text-anchor="middle">输入 [1, 3] →</text><rect x="355" y="55" width="30" height="20" rx="3" fill="var(--diagram-arrow)"/><text x="370" y="50" fill="var(--muted)" font-size="10" text-anchor="middle">1</text><rect x="403" y="15" width="30" height="60" rx="3" fill="var(--diagram-arrow)"/><text x="418" y="10" fill="var(--muted)" font-size="10" text-anchor="middle">3</text><path d="M430 78V128" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm2-arrow)"/><text x="370" y="155" fill="var(--muted)" font-size="10" text-anchor="middle">0.447</text><text x="418" y="155" fill="var(--muted)" font-size="10" text-anchor="middle">1.342</text><rect x="355" y="133" width="30" height="12" rx="3" fill="var(--diagram-arrow)"/><rect x="403" y="105" width="30" height="40" rx="3" fill="var(--accent)"/><text x="435" y="190" fill="var(--muted)" font-size="10.5" text-anchor="middle">保留 1:3 比例</text><defs><marker id="norm2-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs></svg></div><p class="l2-figure-caption">示意图（教学重绘）</p>

## 6. RMSNorm：不减均值，只按均方根缩放

RMSNorm 的公式：

```text
RMS(x) = √(mean(x²))
RMSNorm(x) = γ ⊙ x / √(mean(x²) + ε)
```

和 LayerNorm 比，它少了两件事：不减均值，通常也没有偏移项 β。只做缩放。

同样用 [1,3]，γ=[1,1]，忽略 ε：

```text
mean(x²) = (1² + 3²) / 2 = (1+9)/2 = 5
RMS = √5 ≈ 2.236
RMSNorm([1,3]) = [1/2.236, 3/2.236] ≈ [0.4472, 1.3416]
```

对比一下：

| 对比项 | LayerNorm | RMSNorm |
| --- | --- | --- |
| 减均值？ | 是 | 否 |
| 缩放依据 | 标准差 | 均方根 |
| 输出均值一定为 0？ | 减均值后是，加 β 后不一定 | 本来就不要求 |
| 可学习参数 | γ 和 β | 通常只有 γ |
| [1,3] 的结果 | [−1, 1] | [0.4472, 1.3416] |

<strong>RMSNorm 的输出为什么不是 0 均值？</strong> 因为它保留了整体偏移，只统一调整尺度。它关心的不是“让数据对称”，而是“让数据的幅度可控”。

<strong>为什么能省？</strong> 少算一次均值、少一组参数、少一次减法，在大模型里累积起来是可观的。经验上效果与 LayerNorm 相当，所以现在很多模型用它。

<div class="l2-figure-scroll"><svg viewBox="0 0 650 190" role="img" aria-label="整体平移对 LayerNorm 与 RMSNorm 的影响：LayerNorm 输出不变，RMSNorm 输出改变" style="width:100%;max-width:650px"><text x="325" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">整体加 2： [1,3] → [3,5]</text><rect x="70" y="45" width="210" height="46" rx="6" fill="var(--soft)" stroke="var(--accent)"/><text x="175" y="65" fill="var(--accent)" font-size="11.5" text-anchor="middle">LayerNorm：相同</text><text x="175" y="82" fill="var(--muted)" font-size="11" text-anchor="middle">[1,3] → [−1, 1]</text><rect x="370" y="45" width="210" height="46" rx="6" fill="var(--soft)" stroke="var(--diagram-arrow)"/><text x="475" y="65" fill="var(--diagram-arrow)" font-size="11.5" text-anchor="middle">RMSNorm：改变</text><text x="475" y="82" fill="var(--muted)" font-size="11" text-anchor="middle">[1,3] → [0.447, 1.213]</text><text x="325" y="125" fill="var(--muted)" font-size="11" text-anchor="middle">LayerNorm 去掉共同偏移；RMSNorm 保留它</text><path d="M325 32V42" stroke="var(--diagram-arrow)" stroke-width="1.3" marker-end="url(#norm3-arrow)"/><defs><marker id="norm3-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs></svg></div><p class="l2-figure-caption">示意图（教学重绘）</p>

## 7. 动手验证“减均值”到底去掉了什么

把输入整体加 2，从 [1,3] 变成 [3,5]。猜猜哪个算子的输出会变？

<strong>LayerNorm</strong>：

```text
μ = (3+5)/2 = 4
x − μ = [−1, 1]
σ² = 1
LN([3,5]) = [−1, 1]
```

和 [1,3] 的结果完全一样。因为“整体平移”这个信息被减均值抹掉了。

<strong>RMSNorm</strong>：

```text
mean(x²) = (9+25)/2 = 17
RMS = √17 ≈ 4.123
RMSNorm([3,5]) = [3/4.123, 5/4.123] ≈ [0.7276, 1.2127]
```

结果变了。RMSNorm 保留了“整体偏移”的信息，只压缩幅度。

这就是两者最本质的差别：<strong>LayerNorm 对整体平移不敏感，RMSNorm 对整体平移敏感。</strong> 至于哪个更好，取决于任务和训练动态，没有普适答案。

## 8. 位置与公式不要混为一谈

用同一个教学子层 `f(u) = 2u`，输入 x=[1,3]，γ、β 照旧：

```text
Post-LN: LN(x + f(x)) = LN([1,3] + [2,6]) = LN([3,9])
       = [−1, 1]

Pre-LN:  x + f(LN(x)) = [1,3] + 2×[−1,1]
       = [1,3] + [−2,2]
       = [−1, 5]
```

两个结果不同。这不是算术巧合，而是说：<strong>归一化的位置和归一化的公式都会改变数值，两者不能互相替代。</strong>

真实子层不是这么简单的线性函数，所以把一层搬来搬去不会“保持原模型不变”。

## 9. 现代模型的常见组合

| 时期 | 常见组合 | 原因 |
| --- | --- | --- |
| 原论文 | Post-Norm + LayerNorm | 当时的标准做法 |
| 后来的深层模型 | Pre-Norm + LayerNorm | 深层更容易训练 |
| 现在的主流 | Pre-Norm + RMSNorm | 训练稳定且更省计算 |

课件字幕里“术前／术后正常化”“色情内容”都是 Pre/Post-Norm 的误译，读的时候按英文原词理解。

## 10. 理解检查

<details><summary>RMSNorm 会不会把每个数都变成 1？</summary><p>不会。它是统一除以一个尺度，保留分量之间的比例。例子中 [1,3] 变成约 [0.4472, 1.3416]，比例仍是 1:3。</p></details>
<details><summary>Pre-Norm 和残差是不是重复的功能？</summary><p>不是。残差提供 x 的直通路径；Pre-Norm 决定归一化在支路中的位置。两者协同影响优化，但职责不同。</p></details>
<details><summary>为什么深层模型偏爱 Pre-Norm？</summary><p>它让残差主通路不被反复归一化，梯度更容易回传，训练更稳。但这不等于 Post-Norm 无法训练，只是通常需要更仔细的超参数设置。</p></details>
<details><summary>LayerNorm 和 BatchNorm 差在哪？</summary><p>统计范围不同：BatchNorm 跨样本统计同一通道，结果依赖 batch 组成；LayerNorm 只统计单个样本自己的特征维，与 batch 无关。变长序列与补齐让前者更难用。</p></details>
<details><summary>归一化把尺度抹掉了，为什么还保留 γ 和 β？</summary><p>让模型自己决定要不要恢复幅度与偏移。初始化 γ=1、β=0 等于先用标准化结果，训练中再按需调整。</p></details>

## 11. 容易记混的地方

- Pre/Post 说的是<strong>位置</strong>，Layer/RMS 说的是<strong>公式</strong>。
- RMSNorm 不减均值，不是“更简化版的减均值”。
- 归一化在特征维度上做，不跨越 token。
- ε 只是防除零，不影响概念。
- γ、β 是可学习的，所以“LayerNorm 输出均值必为 0”在完整公式下不成立。

来源：PDF 第 84–88 页及字幕，第 85–87 页已视觉核对。数值例子省略 ε 并固定 γ、β，为教学补充。
