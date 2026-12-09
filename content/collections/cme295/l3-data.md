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

PDF 第 23–40 页。先看一个场景：公式完全正确、代码没有 bug、训练 loss 正常下降，但模型就是不会写中文——因为语料里没有中文。

为什么？因为下一词损失只说"匹配数据"，没说"数据是什么"。**目标一样，数据不同，匹配出来的东西就不同。** 语料里有重复、有错误、缺某种语言或代码，模型不会因为公式正确就自动补齐。损失下降只说明模型更会拟合你给的数据，不说明数据是对的。

课件列举网页、知识文本、代码、数学和科学数据，强调筛选与配比是实际训练的重要工作。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 160" role="img" aria-label="数据流水线示意：原始来源、清洗筛选、混合分词、训练与评估四步，每一步各有对应风险" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">数据流程：每一步都会改变最终分布</text><rect x="20" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="75" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">原始来源</text><text x="75" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">网页、代码</text><text x="75" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">数学、文档</text><rect x="148" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="203" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">清洗筛选</text><text x="203" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">去重、质量</text><text x="203" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">权利与隐私</text><rect x="276" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="331" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">混合分词</text><text x="331" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">按 token 配比</text><text x="331" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">分词、装箱</text><rect x="404" y="44" width="110" height="58" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="459" y="63" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">训练与评估</text><text x="459" y="79" fill="var(--muted)" font-size="9" text-anchor="middle">训练</text><text x="459" y="93" fill="var(--muted)" font-size="9" text-anchor="middle">独立验证集</text><path d="M130 73H144" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M140 69L148 73L140 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M258 73H272" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M268 69L276 73L268 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M386 73H400" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M396 69L404 73L396 77" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><text x="75" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">来源偏差</text><text x="203" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">重复、污染、缺语言</text><text x="331" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">配比与分母不清</text><text x="459" y="122" fill="var(--faint)" font-size="9.5" text-anchor="middle">评测污染</text><text x="260" y="148" fill="var(--muted)" font-size="10.5" text-anchor="middle">下一词损失只会忠实反映这些选择，不会替你发现它们。</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：四个阶段各自可能悄悄改变数据分布</p>

图是按**流程**看的：每一步都可能悄悄改变分布。换一个角度，按**谁负责**看，可以分成两类工作。它们都改变最终模型，但出错的位置和需要的技能不同：

| 类别 | 决定什么 | 典型错误 |
| --- | --- | --- |
| 数据工程 | 抓取、清洗、去重、格式统一、分词、装箱 | 实现有 bug、边界处理错 |
| 数据决策 | 选哪些来源、各占多少、看几轮、保留哪些能力 | 分布偏差、覆盖缺口 |

下一词损失对两者都忠实反映，也都不会替你发现问题——上面那个"不会写中文"的例子，可能是清洗时误删了中文（工程问题），也可能是从来没打算收中文（决策问题），从 loss 曲线上看完全一样。

"数据决策"那一行的"选哪些来源"，其实包含三个具体问题：**能不能用**（版权与隐私）、**该不该放**（敏感信息）、**会不会污染评测**（训练集里混进了测试题）。这三个问题在 loss 上同样看不出来，只能靠数据流程本身去管。

## 2. 混合比例怎样影响训练？

**配比决定模型见到各类型数据的次数，进而决定它哪方面能力强。** 代码占 30%，模型就有 30% 的训练时间在学代码模式；把代码提到 60%，模型更会写代码，但网页文本里的常识和语言表达就少练了——预算固定时，多练一样就少练另一样。所以"最佳配比"不是一个通用数字，而是"你想让模型擅长什么"的函数。

假设总训练预算 100 万 token，教学比例设为网页 50%、代码 30%、数学 20%：分别是 50 万、30 万、20 万。这里按 token，不是按文件数。

配比要说清是第一步，第二步是说清**按什么算**。若代码文档平均长度是网页的两倍，"30% 文件来自代码"并不等于"30% token 来自代码"。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 166" role="img" aria-label="配比示意：按文件数是网页七成、代码三成，按 token 数变成五成四与四成六" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">同一个配比，换一个分母就变了</text><text x="112" y="63" fill="var(--muted)" font-size="11" text-anchor="end">按文件数</text><rect x="120" y="44" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="44" width="252" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="372" y="44" width="108" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="246" y="64" fill="var(--ink)" font-size="10.5" text-anchor="middle">网页 70%</text><text x="426" y="64" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">代码 30%</text><text x="112" y="115" fill="var(--muted)" font-size="11" text-anchor="end">按 token 数</text><rect x="120" y="96" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="96" width="193.8461538461538" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="313.8461538461538" y="96" width="166.1538461538462" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="216.9230769230769" y="116" fill="var(--ink)" font-size="10.5" text-anchor="middle">网页 53.8%</text><text x="396.9230769230769" y="116" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">代码 46.2%</text><text x="260" y="152" fill="var(--muted)" font-size="10.5" text-anchor="middle">代码文档平均长度是网页的 2 倍：文件数的 30% 变成 token 数的 46.2%</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：同一个 70/30，按文件数与按 token 数得到不同配比</p>

<!-- lab:l3-mix-ratio -->

**四个不同的分母。** 文件数、字节数、token 数、epoch 数是四个互不相同的量。写"代码占 30%"而不写分母，别人无法复现你的数据；写成"代码占 30% token"才有确定含义。

既然没有通用最佳配比，怎么找？课件提到两类尝试。RegMix：用不同配比训练小模型，再依据结果预测较好的大规模混合方案；DataComp-LM：尝试控制架构变量来比较训练数据。它们说明配比需要实验，不提供一套适合所有模型的固定比例。

## 3. 重复数据是否永远没用？

课件引用数据受限研究，指出有限重复可能仍有价值。应把它理解为研究设定下的结果，**不是"所有语料重复四遍一定最好"**。

- 高质量资料重复几次可能继续提供训练信号。
- 相同数据反复看不等于新增独立知识，也可能过拟合。
- 验证集必须独立，不能把重复训练材料拿来证明泛化。
- 处理 token 总数、独立 token 量、epoch 数是不同指标。

举个数值感受：10 亿 token 的语料训练 4 个 epoch，处理量是 40 亿 token，但独立 token 仍是 10 亿。若另一个方案用 40 亿不重复 token，两者处理量相同，模型看到的信息量不同。

## 4. Mid-training 是什么？

先看一个场景：模型预训练完了，通用能力有了，但数学不够强、代码看不了长文件。再拿通用语料训一遍？浪费——通用语料里数学和长代码本来就不多。换一批集中了数学和长代码的数据继续训，这就是 mid-training 做的事。

**定义：** 在大规模预训练之后，用更针对目标能力的数据继续训练的一种阶段划分。课件用它介绍高质量数学、代码和长上下文能力的加强，常仍采用下一 token 目标。

它没有全行业统一精确定义，不要把"mid-training 数据一定全部无指令""所有模型一定有独立中期阶段"当成必要条件。

| 阶段 | 重点 | 教学例子 |
| --- | --- | --- |
| 预训练 | 广泛语言与代码模式 | 多来源文本 |
| Mid-training | 强化某类能力或长度 | 长代码修改、数学资料 |
| SFT（监督微调） | 模仿期望输入输出行为 | 给用户问题输出指定回答 |

判断一个阶段属于哪一类，看它改了什么（数据分布、目标函数、还是监督位置），而不是看名字。

## 5. 长上下文为什么还要训练？

先看问题：模型训练时最长只见过 4K 的序列，推理时给它 100K。位置 50,000 和位置 3 之间的关系，模型从没见过——它会乱。

你可能会想：第二讲讲过 RoPE 可以为任意新位置算出角度，公式不是现成的吗？是，**公式能算出 ≠ 模型会可靠使用**。角度算得出来，但模型在短序列训练时没学过怎么用这么远的信息。

课件介绍 RoPE 扩展（例如 YaRN）与课程式长度训练：4K→32K→128K→1M。这是方法与量级示意，不代表每个模型固定按这些长度训练。

YaRN 做的事是调整位置频率或尺度规则，并配合训练。具体怎么调、调多少，取决于原模型的训练配置——所以推理时要用和训练一致的位置设置。

**课程式训练为什么有用：** 直接把长度从 4K 跳到 1M，模型要在大量从未见过的相对距离上同时学习，收敛困难；分段放大让每一档都有足够的样本覆盖。

### 计算为何更贵？

分段而不是一步到位，还有成本上的原因。注意力是**每个位置和它前面的每个位置**各算一个分数，所以长度为 n 时分数数量大约是 n²——长度翻 8 倍，分数翻 64 倍。以 4096 为基准：

| 上下文长度 | 相对 4K | 注意力分数数量（相对） |
| --- | --- | --- |
| 4,096 | 1× | 1×（约 840 万个分数） |
| 32,768 | 8× | 64× |
| 131,072 | 32× | 1,024× |
| 1,048,576 | 256× | 65,536× |

这只比较注意力分数数量，不是实际端到端训练费用必然同比增长；内存算法、稀疏模式、并行与其他算子会影响结果。但量级上能看出：长上下文训练贵，所以每一档都要用足够多的样本把成本花值。

## 6. "长"本身不是有效监督

两份 10 万字的文件，末尾各有一个问题：

- 文件 A 开头写"Polar 的洗护标签允许烘干"，末尾问"哪只玩偶能烘干？"——答案必须从开头找。
- 文件 B 开头写"Polar 的洗护标签允许烘干"，末尾问"今天天气如何？"——答案和开头无关。

两份一样长。文件 A 教模型"跨距离找信息"；文件 B 只教模型"写一段长文本"。**长度本身不是监督，依赖关系才是。**

<div class="l3-figure-scroll"><svg viewBox="0 0 520 196" role="img" aria-label="长距离监督示意：上行末尾问题依赖开头事实，下行问题与开头无关，只有长度没有信号" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">长度不是监督：末尾的问题必须真的依赖开头</text><text x="14" y="52" fill="var(--accent)" font-size="10.5" font-weight="600">有效</text><text x="14" y="66" fill="var(--muted)" font-size="9.5">依赖开头</text><rect x="110" y="40" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar 可烘干</text><rect x="226" y="40" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="61" fill="var(--muted)" font-size="9.5" text-anchor="middle">……大量无关段落……</text><rect x="406" y="40" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">哪只可烘干？</text><path d="M168 72V84H453V78" fill="none" stroke="var(--accent)" stroke-width="1.6"/><path d="M449 86L453 76L457 86" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="305" y="102" fill="var(--muted)" font-size="10" text-anchor="middle">答案必须引用第 1 段，删掉它就答不出</text><text x="14" y="142" fill="var(--muted)" font-size="10.5" font-weight="600">无效</text><text x="14" y="156" fill="var(--muted)" font-size="9.5">只是长</text><rect x="110" y="130" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar 可烘干</text><rect x="226" y="130" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="151" fill="var(--muted)" font-size="9.5" text-anchor="middle">……大量无关段落……</text><rect x="406" y="130" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">今天天气如何？</text><text x="305" y="184" fill="var(--muted)" font-size="10" text-anchor="middle">删掉第 1 段答案不变 → 长度没有换来长距离信号</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：只有末尾问题依赖开头时，长度才提供了监督信号</p>

所以构造长上下文训练数据时，不是把文件拼长就行。要保证末尾的问题**必须**依赖远处的事实，同时控制位置、多跳关系、干扰项和数据真实性，避免只是重复关键词就能猜答案。常见的做法是把"必须跨距离才能回答"的样本和"看起来很长但答案局部可得"的样本区分开，只把前者算作长距离监督。

## 7. 知识截止日期与知识编辑

长上下文是"能不能用"的问题；知识截止是另一个问题——模型知道的东西有多新。

**知识截止日期是什么：** 训练数据采集到哪一天。打开任何模型卡片都会看到这个日期，比如"训练数据截至 2026 年 4 月 30 日"。它是一个描述，不是一个承诺。

为什么会有这个日期？因为模型的知识是从训练数据里学的，数据采到哪天，知识就到哪天。训练完之后权重就固定了——**知识被冻在时间里**。你问它截止日期之后发生的事，它没见过，只能瞎猜。

课件用四个原因解释为什么不能"随时更新"：预训练成本、知识时效（有些事实本身会变）、训练完后难以修改、以及重新训练可能带来的文本复现风险。

### 三个容易误解的地方

**它不保证此前每个事实都知道。** 截止日期只说明资料采到哪天，不说明资料里有什么。资料里没有的，截止日期之前也不会。

**它不意味着后来信息绝对无法用。** 两条路都能绕过：提示里直接给（"以下是今天的新闻……"），或接检索系统（RAG）让模型查。但这两条路都是**把新资料放进上下文**，权重没变。

**它和"权重已更新"是两回事。**

| 做法 | 权重变了吗 | 效果 |
| --- | --- | --- |
| 提示里给资料 | 不变 | 当前这次对话能用 |
| RAG 检索 | 不变 | 每次查到都能用，但依赖检索质量 |
| SFT（监督微调） / 继续预训练 | 变 | 行为与知识表现改变，但是"整体微调"，不是精确改一条 |
| 知识编辑（研究课题） | 变 | 目标是精确修改单条事实，但可能影响其他知识，还不成熟 |

最后一行是"知识编辑"（knowledge editing）研究想做的事：像改数据库一样，只改"X 的 CEO 是 Y"这一条，别的不动。目前的方法要么改不干净，要么改了这边坏了那边，还不是可靠工具。

所以实际系统里，"让模型知道新东西"主要靠 RAG，不靠改权重。

## 理解检查

<details><summary>只把 max_context 参数调大就算长上下文训练了吗？</summary><p>不算。还要考虑位置机制、训练数据中真正的长依赖、算力与内存支持，以及任务评测。</p></details>
<details><summary>为什么所有资料都来自"高质量网站"仍可能不够？</summary><p>还可能缺领域与语言覆盖、存在重复和评测污染，配比也可能不适合目标任务。来源声誉不替代数据层面的检查。</p></details>
<details><summary>"代码占 30%"这句话缺了什么？</summary><p>缺分母。按文件数、按字节、按 token 得到的是不同的训练集；文档平均长度不同时，30% 的文件可能是 46% 甚至 63% 的 token。</p></details>
<details><summary>一篇文章很长，是否就等于一条好的长上下文训练样本？</summary><p>不等于。若末尾答案不依赖远处内容，这条样本只是在增加长度，没有提供长距离依赖的监督信号。</p></details>

