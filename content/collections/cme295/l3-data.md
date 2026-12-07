---
slug: l3-data
title: 数据、Mid-training 与长上下文
collection: cme295
lecture: 3
description: 从语料筛选和混合，到重复训练、RoPE 扩展与长距离监督，区分数据量、质量与任务覆盖。
order: 30
kind: lesson
status: published
tags: [Data mixture, Mid-training, Long context, YaRN]
---

## 1. 训练目标一样，数据为什么仍决定效果？

PDF 第 23–40 页。下一词损失只告诉模型匹配训练分布；如果语料本身包含重复、错误、缺少某种语言或代码，模型不会因为公式正确就自动补齐这些问题。

课件列举网页、知识文本、代码、数学和科学数据，强调筛选与配比是实际训练的重要工作。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 160" role="img" aria-label="数据流水线示意：原始来源、清洗筛选、混合分词、训练与评估四步，每一步各有对应风险" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">数据流程：每一步都会改变最终分布</text><rect x="20" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="75" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">原始来源</text><text x="75" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">网页、代码</text><text x="75" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">数学、文档</text><rect x="148" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="203" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">清洗筛选</text><text x="203" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">去重、质量</text><text x="203" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">权利与隐私</text><rect x="276" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="331" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">混合分词</text><text x="331" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">按 token 配比</text><text x="331" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">分词、装箱</text><rect x="404" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="459" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">训练与评估</text><text x="459" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">训练</text><text x="459" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">独立验证集</text><path d="M130 73H144" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M140 69L148 73L140 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M258 73H272" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M268 69L276 73L268 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M386 73H400" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M396 69L404 73L396 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><text x="75" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">来源偏差</text><text x="203" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">重复、污染、缺语言</text><text x="331" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">配比与分母不清</text><text x="459" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">评测污染</text><text x="260" y="148" fill="var(--muted)" font-size="10.5" text-anchor="middle">下一词损失只会忠实反映这些选择，不会替你发现它们。</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：四个阶段各自可能悄悄改变数据分布</p>

这里要区分两类工作。它们都改变最终模型，但出错的位置和需要的技能不同：

| 类别 | 决定什么 | 典型错误 |
| --- | --- | --- |
| 数据工程 | 抓取、清洗、去重、格式统一、分词、装箱 | 实现有 bug、边界处理错 |
| 数据决策 | 选哪些来源、各占多少、看几轮、保留哪些能力 | 分布偏差、覆盖缺口 |

下一词损失对两者都忠实反映，也都不会替你发现问题。损失下降只说明模型更会拟合你给的数据。

过滤、数据权利、敏感信息处理与污染控制是数据流程问题。本站不把互联网内容多视为可以随意收集或发布的许可。

## 2. 混合比例怎样影响训练？

假设总训练预算 100 万 token，教学比例设为网页 50%、代码 30%、数学 20%：分别是 50 万、30 万、20 万。这里按 token，不是按文件数。

若代码文档平均长度是网页的两倍，"30% 文件来自代码"并不等于"30% token 来自代码"。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 166" role="img" aria-label="配比示意：按文件数是网页七成、代码三成，按 token 数变成五成四与四成六" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">同一个配比，换一个分母就变了</text><text x="112" y="63" fill="var(--muted)" font-size="11" text-anchor="end">按文件数</text><rect x="120" y="44" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="44" width="252" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="372" y="44" width="108" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="246" y="64" fill="var(--ink)" font-size="10.5" text-anchor="middle">网页 70%</text><text x="426" y="64" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">代码 30%</text><text x="112" y="115" fill="var(--muted)" font-size="11" text-anchor="end">按 token 数</text><rect x="120" y="96" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="96" width="193.8461538461538" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="313.8461538461538" y="96" width="166.1538461538462" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="216.9230769230769" y="116" fill="var(--ink)" font-size="10.5" text-anchor="middle">网页 53.8%</text><text x="396.9230769230769" y="116" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">代码 46.2%</text><text x="260" y="152" fill="var(--muted)" font-size="10.5" text-anchor="middle">代码文档平均长度是网页的 2 倍：文件数的 30% 变成 token 数的 46.2%</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：同一个 70/30，按文件数与按 token 数得到不同配比</p>

<!-- lab:l3-mix-ratio -->

**四个不同的分母。** 文件数、字节数、token 数、epoch 数是四个互不相同的量。写"代码占 30%"而不写分母，别人无法复现你的数据；写成"代码占 30% token"才有确定含义。

课件提到 RegMix：用不同配比训练小模型，再依据结果预测较好的大规模混合方案；DataComp-LM 尝试控制架构变量来比较训练数据。它们说明需要实验，不提供一套适合所有模型的固定比例。

## 3. 重复数据是否永远没用？

课件引用数据受限研究，指出有限重复可能仍有价值。应把它理解为研究设定下的结果，**不是"所有语料重复四遍一定最好"**。

- 高质量资料重复几次可能继续提供训练信号。
- 相同数据反复看不等于新增独立知识，也可能过拟合。
- 验证集必须独立，不能把重复训练材料拿来证明泛化。
- 处理 token 总数、独立 token 量、epoch 数是不同指标。

举个数值感受：10 亿 token 的语料训练 4 个 epoch，处理量是 40 亿 token，但独立 token 仍是 10 亿。若另一个方案用 40 亿不重复 token，两者处理量相同，模型看到的信息量不同。

## 4. Mid-training 是什么？

**定义：** 在大规模预训练之后，用更针对目标能力的数据继续训练的一种阶段划分。课件用它介绍高质量数学、代码和长上下文能力的加强，常仍采用下一 token 目标。

它没有全行业统一精确定义。不要把"mid-training 数据一定全部无指令""所有模型一定有独立中期阶段"当成必要条件。

| 阶段 | 重点 | 教学例子 |
| --- | --- | --- |
| 预训练 | 广泛语言与代码模式 | 多来源文本 |
| Mid-training | 强化某类能力或长度 | 长代码修改、数学资料 |
| SFT | 模仿期望输入输出行为 | 给用户问题输出指定回答 |

判断一个阶段属于哪一类，看它改了什么（数据分布、目标函数、还是监督位置），而不是看名字。

## 5. 长上下文为什么还要训练？

第二讲说 RoPE 可以为新位置计算角度，但模型在短序列训练时没见过所有长距离模式。**公式能算出 ≠ 模型会可靠使用。**

课件介绍 RoPE 扩展（例如 YaRN）与课程式长度训练：4K→32K→128K→1M。这是方法与量级示意，不代表每个模型固定按这些长度训练。

YaRN 等方法会调整位置频率或尺度规则并配合适当训练。它们有具体设计细节，不能缩成"把所有角度随意除一个数就完全等价"。推理需要使用与训练/适配一致的位置设置。

**课程式训练为什么有用：** 直接把长度从 4K 跳到 1M，模型要在大量从未见过的相对距离上同时学习，收敛困难；分段放大让每一档都有足够的样本覆盖。

## 6. "长"本身不是有效监督

一个长文件如果末尾句子不依赖开头事实，未必教会长距离检索。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 196" role="img" aria-label="长距离监督示意：上行末尾问题依赖开头事实，下行问题与开头无关，只有长度没有信号" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">长度不是监督：末尾的问题必须真的依赖开头</text><text x="14" y="52" fill="var(--accent)" font-size="10.5" font-weight="600">有效</text><text x="14" y="66" fill="var(--muted)" font-size="9.5">依赖开头</text><rect x="110" y="40" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar 可烘干</text><rect x="226" y="40" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="61" fill="var(--muted)" font-size="9.5" text-anchor="middle">……大量无关段落……</text><rect x="406" y="40" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">哪只可烘干？</text><path d="M168 72V84H453V78" fill="none" stroke="var(--accent)" stroke-width="1.6"/><path d="M449 86L453 76L457 86" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="305" y="102" fill="var(--muted)" font-size="10" text-anchor="middle">答案必须引用第 1 段，删掉它就答不出</text><text x="14" y="142" fill="var(--muted)" font-size="10.5" font-weight="600">无效</text><text x="14" y="156" fill="var(--muted)" font-size="9.5">只是长</text><rect x="110" y="130" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar 可烘干</text><rect x="226" y="130" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="151" fill="var(--muted)" font-size="9.5" text-anchor="middle">……大量无关段落……</text><rect x="406" y="130" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">今天天气如何？</text><text x="305" y="184" fill="var(--muted)" font-size="10" text-anchor="middle">删掉第 1 段答案不变 → 长度没有换来长距离信号</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：只有末尾问题依赖开头时，长度才提供了监督信号</p>

**教学样本：** 第一段明确"Polar 的洗护标签允许烘干"，在长文后部提出"哪只玩偶能烘干？"；加入可区分的其他标签，并验证答案必须利用前面的事实。

需要同时控制位置、多跳关系、干扰项和数据真实性，避免只是重复关键词就能猜答案。常见的做法是构造必须跨距离才能回答的样本，并把它和"看起来很长但答案局部可得"的样本区分开。

### 计算为何更贵？

注意力分数连接数随长度平方增长。以 4096 为基准：

| 上下文长度 | 相对 4K | 注意力分数连接数（相对） |
| --- | --- | --- |
| 4,096 | 1× | 1× |
| 32,768 | 8× | 64× |
| 131,072 | 32× | 1,024× |
| 1,048,576 | 256× | 65,536× |

这只比较注意力连接数量，不是实际端到端训练费用必然同比增长；内存算法、稀疏模式、并行与其他算子会影响结果。

## 7. 知识截止日期与知识编辑

课件讨论成本、知识时效、难修改与文本复现风险。知识截止日期通常反映训练资料和产品说明的时间范围，不能保证此前每个事实都知道，也不意味着后来信息绝对无法通过提示或检索获得。

外部检索补充当前资料，并不等于权重已经更新。SFT 或继续预训练可以改变行为与知识表现，但也不等于精确编辑一条数据库记录。

## 理解检查

<details><summary>只把 max_context 参数调大就算长上下文训练了吗？</summary><p>不算。还要考虑位置机制、训练数据中真正的长依赖、算力与内存支持，以及任务评测。</p></details>
<details><summary>为什么所有资料都来自"高质量网站"仍可能不够？</summary><p>还可能缺领域与语言覆盖、存在重复和评测污染，配比也可能不适合目标任务。来源声誉不替代数据层面的检查。</p></details>
<details><summary>"代码占 30%"这句话缺了什么？</summary><p>缺分母。按文件数、按字节、按 token 得到的是不同的训练集；文档平均长度不同时，30% 的文件可能是 46% 甚至 63% 的 token。</p></details>
<details><summary>一篇文章很长，是否就等于一条好的长上下文训练样本？</summary><p>不等于。若末尾答案不依赖远处内容，这条样本只是在增加长度，没有提供长距离依赖的监督信号。</p></details>

来源：PDF 第 23–40 页及字幕；数据配比、epoch 与长度平方计算为教学补充。课件具体产品名称与训练规模按原资料快照理解。
