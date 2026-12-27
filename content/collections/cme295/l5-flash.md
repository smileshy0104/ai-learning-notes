---
slug: l5-flash
title: FlashAttention：在线 Softmax 为何不用存整张表？
collection: cme295
lecture: 5
description: 用“换比例尺”直觉和分块示意图讲透在线 Softmax，手算三步重缩放，理解 FlashAttention 为何少搬运、能反向重算且数学精确。
order: 30
kind: lesson
status: published
tags: [FlashAttention, Online softmax, Tiling, Recompute]
---

## 1. 大矩阵在哪里？为什么标准注意力慢？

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

## 2. 拆解痛点：Softmax 真的要先存完一整行吗？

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

## 3. 工程陷阱：直接算 `exp(s)` 会爆炸，怎么用“换比例尺”解决？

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

### 一步步手算三元素（`s = [0, ln 2, ln 4]`, `v = [2, 4, 8]`）

- **第 1 步（来 `s₁ = 0, v₁ = 2`）**：当前最大值 `m₁ = 0`，直接初始化 `ℓ₁ = 1`，`u₁ = 2`（此时 `u₁ / ℓ₁ = 2`）。
- **第 2 步（来 `s₂ = ln 2, v₂ = 4`）**：新最大值 `m₂ = ln 2`，换算系数 `α = exp(0 − ln 2) = 0.5`。旧账本缩半再加新项：`ℓ₂ = 0.5 × 1 + 1 = 1.5`，`u₂ = 0.5 × 2 + 1 × 4 = 5`（此时 `u₂ / ℓ₂ = 3.3333`）。
- **第 3 步（来 `s₃ = ln 4, v₃ = 8`）**：新最大值 `m₃ = ln 4`，换算系数 `α = exp(ln 2 − ln 4) = 0.5`。旧账本再缩半加新项：`ℓ₃ = 0.5 × 1.5 + 1 = 1.75`，`u₃ = 0.5 × 5 + 1 × 8 = 10.5`。最终 `O = 10.5 / 1.75 = 6`！

现在在下面的实验里切换“得分整体加 1000”，看看 `m` 变成 `1000+` 后，稳定算法怎样在不算 `exp(1000)` 的情况下依然算出精确的 `6`：

<!-- lab:l5-online -->

实作边界提醒：第一项可直接初始化 `m = s₁, ℓ = 1, u = v₁`。如果某一行被 mask 完全遮住，不能直接计算 `−∞ − (−∞)`（会得到 `NaN`），真实 kernel 必须单独处理边界。

## 4. 从单个元素到 GPU 分块（Tiling）

上面为了看清公式，每次只读 1 个 key。真实 GPU 一次只算一个数太浪费并行度了，因此 FlashAttention 把 `Q、K、V` 切成适合放进 SRAM 的**小块（tile）**：

<div class="flow"><span class="chip">HBM 读一小块 Q, K, V</span><span class="arrow">→</span><span class="chip">SRAM 算局部得分并重缩放合并</span><span class="arrow">→ 下一块 →</span><span class="chip">写回最终 O</span></div>

每个小块内部先算局部最大值和局部 `ℓ、u`，再套用完全相同的重缩放公式合并进当前总账本。整个过程只是**大幅减少 HBM 读写**，并不是完全不用 HBM，也不是把整张 `n × n` 矩阵硬塞进 SRAM；块大小仍受片上资源、线程调度和数据类型限制。

## 5. 反直觉的加速：反向传播为什么“重算”反而更快？

PDF 第 58–60 页。训练时做反向传播求梯度，需要用到前向的注意力矩阵。按直觉，算过的东西存起来直接用应该更快，为什么 FlashAttention 偏偏在前向把 `S、P` 扔掉，反向时再**现场重算**一遍？

答案依然是**搬运比计算贵得多**：把几十 MB 甚至几 GB 的 `S、P` 写进 HBM 再读回来，时间开销远大于“只把极小的每行统计量（如最大值与归一化因子）留下来，反向时分块在 SRAM 里重新算一遍”。用一点额外的 FLOPs 换取 HBM 读写暴降，总耗时反而大幅缩短。

课件第 60 页给了一个历史配置实测对比：

| 指标 | 标准注意力 | FlashAttention | 变化方向 |
| --- | --- | --- | --- |
| 计算量 | 66.6 GFLOPs | 75.2 GFLOPs | 算得更多（反向重算） |
| HBM 读写量 | 40.3 GB | 4.4 GB | 搬运骤降约 9 倍 |
| 运行时间 | 41.7 ms | 7.3 ms | 快了约 5.71 倍 |

这组数字是特定长度、精度和硬件下的历史快照，不是所有 GPU 上的固定承诺。也要注意：这种取舍针对的是“巨大且易重建的中间矩阵”，不意味着任何算子重算都更划算；它与通用 activation checkpointing 理念相通，但范围与实现细节并不相同。

## 6. “Exact（精确）”具体指什么？

FlashAttention 被称为 Exact Attention，意思是它**没有**用稀疏窗口或低秩分解去近似原注意力——在实数数学意义下，输出与标准密集注意力完全等价。但在计算机有限浮点精度下，分块改变加法顺序仍会带来微小舍入差异，不保证逐位（bitwise）完全相同。

另外，标准密集注意力的算术复杂度依然随 `n²` 增长。FlashAttention 解决的是**显存占用与 IO 瓶颈**，并没有把密集注意力变成线性复杂度。后续的 FlashAttention 2 / 3（Hopper）/ 4（Blackwell）在此核心上继续针对新硬件特性优化并行调度与指令流水。

## 理解检查

<details><summary>新最大值 m 变大时，为什么分子 u 和分母 ℓ 必须一起乘 α？</summary><p>它们之前都按 exp(−m_old) 的尺子记账，现在必须统一换算成 exp(−m_new) 的新尺子。只改一边，或者只缩放新项不缩放旧账本，都会把不同比例尺的数混加，算错结果。</p></details>
<details><summary>不保存完整的 n×n 权重表，是否意味着模型忽略了某些较远的 key？</summary><p>不是。所有未被 mask 遮住的 key 依然全部参与计算，区别只是按块累加进 (m, ℓ, u)，而不是同时把整张表存在 HBM 里。</p></details>

来源：PDF 第 13–62 页；三元素手算、比例尺类比与内存换算为教学补充。
