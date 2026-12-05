---
slug: l2-decoding
title: 解码策略：贪心、Beam、温度与约束生成
collection: cme295
lecture: 2
description: 用一条线段和两次抽样，弄清贪心、Beam、Top-k、Top-p、温度，以及为什么要求 JSON 不等于答案正确。
order: 80
kind: lesson
status: published
tags: [Decoding, Temperature, Top-p, Beam search, JSON, 入门]
---

## 1. 模型只给概率，文字是选出来的

对应 PDF 第 89–123 页。

先接住上一节的结论：模型最后输出的是词表上每个候选的分数（logit），经 softmax 变成概率。比如只有两个候选时：

```text
reading  : 0.6
sleeping : 0.4
```

这一节的全部内容，就是回答一个问题：<strong>拿到这份概率之后，怎么变成一个 token？</strong>

```text
上下文 → 网络 → logits → 概率 → 【选择策略】→ token → 追加 → 重复
```

把方框里的东西换掉，模型其实一点没变。这是理解这一节最重要的一句话，也是很多初学者困惑的来源：同一个问题两次答案不同，往往不是模型变了，而是选择策略带了随机性。

## 2. 贪心：每一步都挑当前最高分

<div class="l2-figure-scroll"><svg viewBox="0 0 680 125" role="img" aria-label="解码流程：模型输出 logits 和概率，解码策略选择 token，再把 token 接回上下文" style="width:100%;max-width:680px"><rect x="15" y="35" width="104" height="42" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="67" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">模型输出</text><text x="67" y="68" fill="var(--ink)" font-size="11" text-anchor="middle">logits</text><path d="M121 56H139" stroke="var(--diagram-arrow)" stroke-width="1.5" marker-end="url(#dec-arrow)"/><rect x="147" y="35" width="104" height="42" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="199" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">softmax</text><text x="199" y="68" fill="var(--ink)" font-size="11" text-anchor="middle">概率</text><path d="M253 56H271" stroke="var(--diagram-arrow)" stroke-width="1.5" marker-end="url(#dec-arrow)"/><rect x="279" y="35" width="104" height="42" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="331" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">解码策略</text><text x="331" y="68" fill="var(--ink)" font-size="11" text-anchor="middle"></text><path d="M385 56H403" stroke="var(--diagram-arrow)" stroke-width="1.5" marker-end="url(#dec-arrow)"/><rect x="411" y="35" width="104" height="42" rx="7" fill="var(--accent)" stroke="var(--accent)"/><text x="463" y="53" fill="var(--on-accent)" font-size="11" text-anchor="middle">选中的</text><text x="463" y="68" fill="var(--on-accent)" font-size="11" text-anchor="middle">token</text><path d="M517 56H535" stroke="var(--diagram-arrow)" stroke-width="1.5" marker-end="url(#dec-arrow)"/><rect x="543" y="35" width="104" height="42" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="595" y="53" fill="var(--ink)" font-size="11" text-anchor="middle">追加到</text><text x="595" y="68" fill="var(--ink)" font-size="11" text-anchor="middle">上下文</text><path d="M610 83V108H67V79" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="4 4" marker-end="url(#dec-arrow)"/><text x="340" y="121" fill="var(--muted)" font-size="10.5" text-anchor="middle">每次生成一个 token，然后重复</text><defs><marker id="dec-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs></svg></div><p class="l2-figure-caption">示意图（教学重绘）</p>



<strong>Greedy decoding</strong> 规则极简：`argmax`，取概率最大的那个。

对上面的分布，永远选 `reading`。

<strong>好处</strong>：简单、确定、快。

<strong>坏处</strong>：每一步局部最优，不等于整条序列最优。举个完整的两步反例，第一步 A 概率 0.6、B 概率 0.4，第二步的条件分布是：

| 已选前缀 | 下个选 X | 下个选 Y | 两步联合概率 |
| --- | --- | --- | --- |
| A | 0.51 | 0.49 | P(AX)=0.6×0.51=0.306 |
| B | 0.99 | 0.01 | P(BX)=0.4×0.99=0.396 |

贪心第一步选 A，第二步在 A 后面选 X，得到 AX，概率 0.306。但 BX 的概率是 0.396，更高。

原因很清楚：贪心在第一步把 B 整条路径丢掉了，而 B 后面接 X 几乎是必然。<strong>要避免这个损失，就得保留多个前缀</strong>，这正是 beam search 的思路。

## 3. Beam search：同时保留 k 条路

<div class="l2-figure-scroll"><svg viewBox="0 0 680 190" role="img" aria-label="Greedy 与 Beam Search 搜索树对比：贪心丢掉 B 路径，Beam 保留两条路径" style="width:100%;max-width:680px"><text x="160" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">贪心：只保留一条</text><text x="510" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">Beam width=2：保留两条</text><rect x="60" y="70" width="82" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="101" y="88" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">start</text><rect x="150" y="45" width="82" height="28" rx="5" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="191" y="63" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">A (0.6)</text><rect x="150" y="105" width="82" height="28" rx="5" fill="var(--muted)" stroke="var(--diagram-line)"/><text x="191" y="123" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">B (0.4)</text><rect x="245" y="45" width="82" height="28" rx="5" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="286" y="63" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">AX 0.306</text><path d="M142 84L150 59M142 84L150 119M232 59H245" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.3"/><text x="155" y="158" fill="var(--muted)" font-size="10.5">第一步就丢掉 B</text><rect x="390" y="70" width="82" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="431" y="88" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">start</text><rect x="480" y="40" width="82" height="28" rx="5" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="521" y="58" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">A (0.6)</text><rect x="480" y="100" width="82" height="28" rx="5" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="521" y="118" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">B (0.4)</text><rect x="575" y="25" width="82" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="616" y="43" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">AX 0.306</text><rect x="575" y="75" width="82" height="28" rx="5" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="616" y="93" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">BX 0.396</text><rect x="575" y="125" width="82" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="616" y="143" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">AY 0.294</text><rect x="575" y="160" width="82" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="616" y="178" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">BY 0.004</text><path d="M472 84L480 53M472 84L480 113M562 53L575 38M562 53L575 88M562 113L575 138M562 113L575 173" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.2"/><text x="510" y="188" fill="var(--muted)" font-size="10.5" text-anchor="middle">保留 BX 与 AX</text></svg></div><p class="l2-figure-caption">示意图（教学重绘）</p>



<strong>Beam search</strong> 不贪心地丢掉次优项，而是每一步都保留 k 条最优前缀（k 叫 beam width）。

k=2 时，沿用上面的概率：

```text
第一步保留：A(0.6)、B(0.4)
第二步扩展：
  AX = 0.6 × 0.51 = 0.306
  AY = 0.6 × 0.49 = 0.294
  BX = 0.4 × 0.99 = 0.396
  BY = 0.4 × 0.01 = 0.004
保留前两名：BX(0.396)、AX(0.306)
```

于是它找到了贪心错过的 BX。

实现上通常用对数概率相加，而不是直接乘，因为长序列连乘会下溢到 0：

```text
log P = Σ log pᵢ
```

<strong>边界</strong>：beam search 是受限搜索，不是全局最优；不同长度的序列概率不能直接比较（需要长度归一化）；beam 越大越慢；而且“概率最高”不等于“最有用、最真实、最有创意”。

## 4. 采样：按概率抽，而不是总取第一

回到 `[0.6, 0.4]`。<strong>采样（sampling）</strong>的做法是：按概率抽一次。

在纸上模拟：画一条单位长的线段，`reading` 占左段 0.6，`sleeping` 占右段 0.4。均匀随机取一个数：

- 取到 0.3 → 落在左段 → 选 `reading`
- 取到 0.7 → 落在右段 → 选 `sleeping`

长期平均下，`reading` 被选中的比例约为 60%，但单次可能选到任何一个非零候选。

<strong>为什么这很重要？</strong> 因为贪心是确定性的：同一提示永远同一答案。课件举的例子是，如果你和你的朋友问同一句“你好”，得到一模一样的回复，会显得机械。人类对相似问题也会给出不同措辞。

<strong>随机性不总是好事。</strong> 课件也说明了什么时候需要确定性：

- 需要可复现的实验和评测；
- 文本摘要这类希望稳定输出的任务；
- 作为评审（LLM-as-a-judge）时，希望打分一致。

所以这不是二选一，而是可调的参数。

## 5. Top-k 与 Top-p：先剪枝，再采样

直接从整个词表采样有风险：词表几万到几十万，长尾里的荒谬词也可能被抽中。两种常见剪枝方法：

### Top-k：固定保留前 k 个

k=2，保留前两名，总概率 0.65，重新归一化：

```text
[0.40, 0.25] / 0.65 ≈ [0.6154, 0.3846]
```

然后从这两个里抽。

注意：Top-k 不是“强制每 k 步换一个词”，也不是“取前 k 个词拼成句子”，它只是限制候选集合。

### Top-p（nucleus sampling）：固定保留多少概率质量

按概率从大到小累加，取<strong>第一次达到或超过 p</strong> 的最小前缀。

用分布 `[0.40, 0.25, 0.20, 0.10, 0.05]`：

| p 阈值 | 保留 | 原质量 | 归一化后 |
| --- | --- | --- | --- |
| 0.60 | [0.40, 0.25] | 0.65 | [0.6154, 0.3846] |
| 0.80 | [0.40, 0.25, 0.20] | 0.85 | [0.4706, 0.2941, 0.2353] |
| 0.90 | [0.40, 0.25, 0.20, 0.10] | 0.95 | [0.4211, 0.2632, 0.2105, 0.1053] |

关键点：<strong>p=0.8 不代表保留“概率小于 0.8 的词”</strong>，也不是固定保留几个词。加入第三项后累计从 0.65 跳到 0.85，已经超过 0.8，就停在这里。

Top-k 与 Top-p 同时用时，先后顺序和具体约定要看服务实现。

## 6. 温度：调分布的“陡峭程度”

<div class="l2-figure-scroll"><svg viewBox="0 0 650 190" role="img" aria-label="温度示意：低温使概率分布更尖，高温使概率分布更平" style="width:100%;max-width:650px"><text x="140" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">T<1：更尖</text><text x="85" y="50" fill="var(--muted)" font-size="10">A</text><text x="225" y="50" fill="var(--muted)" font-size="10">B</text><rect x="85" y="64" width="140" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="85" y="64" width="114.8" height="24" rx="4" fill="var(--accent)"/><text x="142.4" y="80" fill="var(--on-accent)" font-size="10" text-anchor="middle">0.82</text><text x="212.4" y="80" fill="var(--muted)" font-size="10" text-anchor="middle">0.18</text><text x="140" y="125" fill="var(--muted)" font-size="10.5" text-anchor="middle">高分候选更占优势</text><text x="345" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">T=1：原分布</text><text x="290" y="50" fill="var(--muted)" font-size="10">A</text><text x="430" y="50" fill="var(--muted)" font-size="10">B</text><rect x="290" y="64" width="140" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="290" y="64" width="84.0" height="24" rx="4" fill="var(--accent)"/><text x="332.0" y="80" fill="var(--on-accent)" font-size="10" text-anchor="middle">0.60</text><text x="402.0" y="80" fill="var(--muted)" font-size="10" text-anchor="middle">0.40</text><text x="345" y="125" fill="var(--muted)" font-size="10.5" text-anchor="middle">采样机会原样</text><text x="550" y="18" fill="var(--ink)" font-size="12" font-weight="600" text-anchor="middle">T>1：更平</text><text x="495" y="50" fill="var(--muted)" font-size="10">A</text><text x="635" y="50" fill="var(--muted)" font-size="10">B</text><rect x="495" y="64" width="140" height="24" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="495" y="64" width="70.0" height="24" rx="4" fill="var(--accent)"/><text x="530.0" y="80" fill="var(--on-accent)" font-size="10" text-anchor="middle">0.50</text><text x="600.0" y="80" fill="var(--muted)" font-size="10" text-anchor="middle">0.50</text><text x="550" y="125" fill="var(--muted)" font-size="10.5" text-anchor="middle">低分候选机会增加</text></svg></div><p class="l2-figure-caption">示意图（教学重绘）</p>



温度 T 直接在 softmax 里起作用：

```text
pᵢ(T) = exp(zᵢ / T) / Σⱼ exp(zⱼ / T)
```

- T < 1：分布更<strong>尖</strong>，高分候选更占优势。
- T = 1：原样。
- T > 1：分布更<strong>平</strong>，低分候选机会更大。

### 用单位线段再模拟一次

原始分布 `[0.6, 0.4]`，现在把 T 从 1 调到 0.5。分数除以 0.5 等于乘 2，指数运算后相当于把原概率各自平方再归一化：

```text
0.6² = 0.36，0.4² = 0.16
归一化：0.36/(0.36+0.16) = 0.36/0.52 ≈ 0.6923
新分布 ≈ [0.6923, 0.3077]
```

线段左段从 0.6 拉长到 0.6923。如果这次抽到 0.7，<strong>调整前后都落在右段</strong>，选的还是 `sleeping`。但如果抽到 0.65：

- 原分布：0.65 > 0.6 → 选 `sleeping`
- 新分布：0.65 < 0.6923 → 选 `reading`

同一个随机数，温度不同，结果不同。

<strong>注意两个容易误解的点：</strong>

1. 温度不改变候选的排序。除以正数不改变大小关系，它改变的是概率差距。
2. 温度不是“开关”，是连续可调的旋钮。

<!-- lab:l2-temperature -->

### T=0 是怎么回事

数学上 T=0 会让公式除零，没有定义。API 里的 `temperature=0` 通常是约定：进入贪心或近似确定性模式。

而“T→0⁺ 时集中到最大项”也有前提：最大项必须唯一。如果有并列最大值，还要看 tie-break 规则。

## 7. 为什么 T=0 也不能保证完全复现

课件第 115–116 页讨论了这一点。直觉上，权重固定、输入固定、运算固定，结果应该固定。但实际服务中有个因素被忽略了：<strong>批处理</strong>。

推理引擎会把你的请求和其他请求打包成一个 batch 一起算。而浮点加法不满足结合律：

```text
(10¹⁶ + (−10¹⁶)) + 1 = 1
10¹⁶ + ((−10¹⁶) + 1) = 0
```

（IEEE 754 双精度下）

加法顺序变了，结果就可能差一点点。当两个候选分数极其接近时，这一点差别就能翻转 argmax 的结果。

这个现象叫“批处理不变性（batch invariance）不存在”。课件推荐了 Horace He 关于这一点的博客文章。

<strong>要真正复现，需要固定的不止温度</strong>：模型版本、提示模板、工具返回结果、随机种子、运行环境与批处理配置都需要控制。

## 8. 约束解码：只允许合法的下一步

<div class="l2-figure-scroll"><svg viewBox="0 0 650 145" role="img" aria-label="约束解码示意：语法状态屏蔽非法 token，只在合法候选中选择" style="width:100%;max-width:650px"><rect x="20" y="42" width="116" height="38" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="78" y="65" fill="var(--ink)" font-size="11" text-anchor="middle">模型 logits</text><path d="M138 61H170" stroke="var(--diagram-arrow)" stroke-width="1.4" marker-end="url(#con-arrow)"/><rect x="180" y="42" width="116" height="38" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="238" y="65" fill="var(--ink)" font-size="11" text-anchor="middle">语法状态</text><path d="M298 61H330" stroke="var(--diagram-arrow)" stroke-width="1.4" marker-end="url(#con-arrow)"/><rect x="340" y="42" width="116" height="38" rx="6" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="398" y="65" fill="var(--on-accent)" font-size="11" text-anchor="middle">合法候选</text><path d="M458 61H490" stroke="var(--diagram-arrow)" stroke-width="1.4" marker-end="url(#con-arrow)"/><rect x="500" y="42" width="116" height="38" rx="6" fill="var(--accent)" stroke="var(--diagram-line)"/><text x="558" y="65" fill="var(--on-accent)" font-size="11" text-anchor="middle">输出</text><text x="178" y="112" fill="var(--muted)" font-size="10.5" text-anchor="middle">{"age":</text><text x="338" y="112" fill="var(--muted)" font-size="10.5" text-anchor="middle">屏蔽非法续写 / mask</text><text x="498" y="112" fill="var(--muted)" font-size="10.5" text-anchor="middle">合法 JSON</text><defs><marker id="con-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--diagram-arrow)"/></marker></defs></svg></div><p class="l2-figure-caption">示意图（教学重绘）</p>



工业场景常需要结构化输出，比如 JSON。如果格式错了，下游解析就会失败。

<strong>第一种做法</strong>：直接要求。“请用 JSON 输出。” 今天大多数模型能做到，但不是 100%。

<strong>第二种做法</strong>：<strong>受约束解码（guided / constrained decoding）</strong>。它根据目标语法限制下一步可选的 token：

```text
模型 logits → 语法状态检查 → 把不合法候选的分数设为 −∞
→ 在合法集合内归一化 → 选择
```

例如目标 `{"age": 33}`，当已经生成到 `{"age":` 时，语法状态知道下一个必须是一个整数的开头，于是所有不可能是数字起点的 token 都被屏蔽。

<div class="flow"><span class="chip">模型 logits</span><span class="arrow">＋ 语法状态 →</span><span class="chip">屏蔽不合法候选</span><span class="arrow">→ 选择 →</span><span class="chip">更新语法状态</span></div>

<strong>一个必须说清的边界</strong>：字符级和 token 级不是一一对应的。一个 token 可能包含多个字符，所以实现需要做 token 到语法状态的转换，不能简单把每个 token 当一个字符处理。

<strong>更重要的边界</strong>：<strong>格式合法不等于事实正确。</strong> 符合 Schema 的 `age: 33` 完全可能是编造的。要保证正确，还需要字段校验、来源核对和业务验证。

## 9. 一张表记住各策略

| 策略 | 是否随机 | 主要优点 | 主要风险 |
| --- | --- | --- | --- |
| Greedy | 否 | 简单、可复现 | 局部最优陷阱 |
| Beam search | 否 | 兼顾多个前缀 | 慢；最高概率≠最有价值 |
| 纯采样 | 是 | 多样、自然 | 可能抽到荒谬词 |
| Top-k | 是 | 剪掉长尾 | k 固定，不适应分布形状 |
| Top-p | 是 | 随分布自适应 | 阈值需要调 |
| 温度 | 是（配合采样） | 连续调控多样性 | 高温更易跑题 |
| 约束解码 | 视情况 | 保证格式 | 不保证内容正确 |

## 10. 理解检查

<details><summary>Top-p=0.8 时，累计质量为什么可能是 0.85？</summary><p>因为候选不能拆成半个。加入第三项后从 0.65 跳到 0.85，首次达到阈值就停止，再把保留集合归一化。</p></details>
<details><summary>温度调低会不会改变最可能 token 的排序？</summary><p>不会。除以正温度不改变 logit 的大小顺序，只改变概率差距。但实际输出仍可能因采样、舍入和并列规则而不同。</p></details>
<details><summary>约束解码能保证输出正确吗？</summary><p>不能。它只保证语法或结构合法，内容的真假仍要靠数据校验和事实核对。</p></details>

来源：PDF 第 89–123 页及字幕，第 108、112 页已视觉核对。Beam 反例、线段采样模拟、温度算例和浮点例子为教学补充。
