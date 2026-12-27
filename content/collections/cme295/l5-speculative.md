---
slug: l5-speculative
title: 推测解码：先起草，怎样保持目标分布？
collection: cme295
lecture: 5
description: 用“实习生起草 + 主编批量审阅”类比和三候选分布柱状图，直观讲清拒绝采样与正残差重采为何能严格恢复目标分布。
order: 100
kind: lesson
status: published
tags: [Speculative decoding, Rejection sampling, Exact sampling]
---

## 1. 核心灵感：实习生先起草，主编一眼批量审阅

PDF 第 138–147 页。前面我们发现，大模型推理最拖后腿的是 **Decode 阶段一个词一个词串行吐出**，而 **Prefill 阶段一次并行看很多词却很快**。

**推测解码（Speculative Decoding）** 巧妙地把这两条性质拼在一起：

1. **便宜的 Draft 模型（实习生）先连续起草 `k` 个 token**：草稿模型小得多、每步极快，哪怕仍是自回归串行生成，跑 `k` 步也花不了多少时间。
2. **昂贵的 Target 大模型（主编）一次前向并行验证全部 `k` 个草稿**：就像做 Prefill 一样，把原前缀加上 `k` 个草稿一次性喂给大模型（因果 mask 依然生效，每个位置只看它之前的草稿），一步前向就能算出全部 `k` 个位置的目标条件概率分布！

注意一个常见误解：大模型验证**不是**去评判“这句话逻辑对不对”，而是严格按照概率规则决定接受还是退回修改。

## 2. 单个位置上的接收/拒绝规则

在同一个已接受前缀下，草稿模型给出概率分布 `D`，目标大模型给出分布 `T`。先从草稿分布采样出一个候选词 `x ~ D`，然后看目标模型有多认可它：

```text
接受概率 a(x) = min(1, T(x) / D(x))
```

三条规则非常符合直觉：

- **如果 `T(x) ≥ D(x)`（目标模型比草稿更看好它）**：直接 **100% 接受**！
- **如果 `T(x) < D(x)`（草稿吹得太高了）**：只以比例 `T(x) / D(x)` 接受，其余时候**拒绝**。
- **一旦拒绝**：绝不能随便重来，而是从**归一化正残差分布 `r(x) ∝ max(T(x) − D(x), 0)`** 中重新采一个纠正 token。

细节边界：比值只在草稿可能采到的词（`D(x) > 0`）上计算；即便草稿给某个词打了 `D = 0`（从不主动提它），只要 `T > 0`，它依然可以通过拒绝后的正残差分支被采出来！若 `T = D` 完全重合，拒绝率为 `0`，不会进入残差分支。

## 3. 直观图解：为什么拒绝后不能直接从 T 重采？

很多同学第一次看这里会纳闷：“既然拒绝了，直接从目标模型 `T` 重采一个不就行了吗？”

看看下面这组三候选教学算例（`D = [0.6, 0.3, 0.1]`，`T = [0.3, 0.4, 0.3]`）的柱状图，答案 5 秒就一目了然：

<div class="l5-figure-scroll"><svg viewBox="0 0 600 225" role="img" aria-label="三候选推测解码概率质量分解：D=[0.6,0.3,0.1]，T=[0.3,0.4,0.3]。接受分支覆盖 min(D,T)=[0.3,0.3,0.1] 合计 0.7；候选 A 超出目标的 0.3 被拒绝，必须全部补给被低估的 B(+0.1) 和 C(+0.2) 才能精确拼回 T" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">直观理解“正残差”：D = [0.6, 0.3, 0.1] vs T = [0.3, 0.4, 0.3]</text><line x1="60" y1="168" x2="560" y2="168" stroke="var(--ink)" stroke-width="1.4"/><line x1="60" y1="42" x2="60" y2="168" stroke="var(--ink)" stroke-width="1.4"/><text x="52" y="172" fill="var(--muted)" font-size="10" text-anchor="end">0.0</text><text x="52" y="112" fill="var(--muted)" font-size="10" text-anchor="end">0.3</text><text x="52" y="52" fill="var(--muted)" font-size="10" text-anchor="end">0.6</text><rect x="96" y="108" width="52" height="60" rx="3" fill="var(--accent)"/><rect x="96" y="48" width="52" height="60" rx="3" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="122" y="82" fill="var(--muted)" font-size="9" text-anchor="middle">超配 0.3</text><text x="122" y="94" fill="var(--muted)" font-size="9" text-anchor="middle">(拒绝!)</text><text x="122" y="142" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">0.3</text><rect x="154" y="108" width="52" height="60" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="180" y="142" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">T=0.3</text><text x="151" y="185" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">候选 A（D=0.6, T=0.3）</text><rect x="266" y="108" width="52" height="60" rx="3" fill="var(--accent)"/><text x="292" y="142" fill="var(--on-accent)" font-size="10" font-weight="600" text-anchor="middle">0.3</text><rect x="324" y="108" width="52" height="60" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="324" y="88" width="52" height="20" rx="3" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="350" y="102" fill="var(--accent)" font-size="9" font-weight="700" text-anchor="middle">缺 +0.1</text><text x="350" y="142" fill="var(--ink)" font-size="10" font-weight="600" text-anchor="middle">0.3</text><text x="321" y="185" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">候选 B（D=0.3, T=0.4）</text><rect x="436" y="148" width="52" height="20" rx="3" fill="var(--accent)"/><text x="462" y="162" fill="var(--on-accent)" font-size="9" font-weight="600" text-anchor="middle">0.1</text><rect x="494" y="148" width="52" height="20" rx="3" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="494" y="108" width="52" height="40" rx="3" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="520" y="132" fill="var(--accent)" font-size="9" font-weight="700" text-anchor="middle">缺 +0.2</text><text x="520" y="162" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">0.1</text><text x="491" y="185" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">候选 C（D=0.1, T=0.3）</text><text x="300" y="210" fill="var(--muted)" font-size="10" text-anchor="middle">深色 = 已接受质量 min(D, T) 共 0.7 ｜ 虚线 = A 被拒绝退回的 0.3 ｜ 高亮 = 残差补齐 B(1/3) 与 C(2/3)</text></svg></div>
<p class="l5-figure-caption">图 1 · 接受质量与正残差补缺示意图：A 已经吃满 0.3，拒绝退回的 0.3 必须全部分给缺口 B(+0.1) 和 C(+0.2)（教学示意，对应 PDF 第 141–144 页）。</p>

看图里的候选 A：目标只要 `0.3`，接受分支就已经把 `0.3` **给满了**！如果拒绝退回的 `0.3` 概率再直接按 `T` 重采，A 就会又白捡走 `0.3 × 0.3 = 0.09`，总概率涨到 `0.39`（严重超标），而 B 和 C 永远补不齐！

正残差 `max(T − D, 0) = [0, 0.1, 0.2]` 归一化成 `[0, 1/3, 2/3]` 后，刚好把 A 的份额设为 0，把退回的 `0.3` 严丝合缝地填进 B（`+0.1`）和 C（`+0.2`）的缺口里！在下面实验里切一下“正确”和“错误”两种重采方式，对比最后一列：

<!-- lab:l5-speculative -->

```text
接受率：[0.5, 1, 1]
各候选接受分支的无条件质量 = min(D, T) = [0.3, 0.3, 0.1]
总接受概率 = 0.7，总拒绝概率 = 0.3
正残差 = [0, 0.1, 0.2]，归一化 = [0, 1/3, 2/3]
最终质量 = [0.3, 0.3, 0.1] + 0.3 × [0, 1/3, 2/3] = [0.3, 0.4, 0.3] = T
```

而错误地直接从 `T` 重采，最终分布会歪成 `[0.39, 0.42, 0.19]`。

## 4. 两行公式严格证明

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

## 5. 从单个位置走到一整段 `k` 步草稿

把上面的规则顺序套到草稿起草的 `k` 个词上：

1. 从第 1 个草稿词开始逐一检验，通过就保留。
2. 一旦在某个位置遇到**第一次拒绝**：立刻用正残差采出 1 个纠正词，并**丢弃其后的所有草稿**（因为后面的草稿是在“旧错词”的前提下写的，前缀已经变了）。
3. **如果 `k` 个草稿全部通过**：大模型这次并行验证本身已经算出了第 `k + 1` 个位置的分布，可以直接再顺手采出 1 个 **bonus token**（一次验证最多产出 `k + 1` 个词！）。

工程细节：被拒绝丢弃的草稿对应的 **KV Cache 必须回滚清理**，否则后续条件会串味；同时 EOS、停止符与最大长度限制也必须一致处理。另外，“bonus token”虽省了一次完整大模型前向，但仍需过输出头、采样和调度，并非零开销。

## 6. 满足哪些条件才算“严格保持目标分布”？

- `D` 和 `T` 必须是**同一词表、同一前缀**下经过完全一致采样变换（如温度、top-p）后的**实际归一化概率分布**——不能一边按截断后的 top-p 分布采样，一边拿未截断的原始概率去算接受率。
- 数学分布完全相同，**不等于**固定同一个随机种子时输出的每个词逐字一致；有限浮点精度和实现细节也仍需回归测试。
- 贪心解码（greedy）的逐字比对属于另一套设定，不能直接照搬这里的随机采样证明。

## 7. 到底能快多少？

推测解码能否真正提速，取决于三个条件：**草稿明显比目标便宜、草稿和目标足够像（接受率高）、草稿长度 `k` 选得合理**（拒绝太早会浪费后面草稿，`k` 太大也会拖重验证和 KV）。

教学近似模型：假设每个位置独立以固定概率 `α` 被接受，每轮起草 `k` 个词，无论中途拒绝后的纠正词还是全接受后的 bonus 词都计 1 个，则每轮期望产出 token 数为等比数列求和：

```text
E[N] = 1 + α + α² + … + α^k
```

当 `α = 0.8`、`k = 3` 时，`E[N] = 1 + 0.8 + 0.64 + 0.512 = 2.952`；若全接受（`α = 1`）则是 `4` 个。假设草稿每步 `2 ms`（3 步共 6 ms）、大模型一次验证 `20 ms`，整轮耗时 `26 ms`；对比大模型一步 `20 ms` 只出 1 个词，理论速度比约为 `(2.952 × 20) / 26 ≈ 2.27` 倍。实际序列各位置接受率并不独立，且有额外调度开销，此数仅作直觉估算，非实测跑分。

## 理解检查

<details><summary>为什么目标模型给某个词的概率比草稿更高（T(x) ≥ D(x)），就能直接 100% 接受？</summary><p>因为草稿提出这个词的概率质量本来就不超过目标分布想要的份额，全盘接受绝不会“超配”；还没凑够的那部分质量，会在其他词被拒绝时由正残差分支补齐。</p></details>
<details><summary>第 2 个草稿词被拒绝并纠正后，为什么不能接着用第 3 个草稿词？</summary><p>第 3 个草稿词是以“原先那个被拒绝的第 2 个词”作为前缀起草的。纠正后上下文已经改变，后续草稿不再对应正确的条件分布，必须丢弃重来（或使用另有正确性证明的树状验证等算法）。</p></details>

来源：PDF 第 138–147 页及课堂黑板全概率证明；三候选柱状图、接受期望与耗时算例为教学构造。
