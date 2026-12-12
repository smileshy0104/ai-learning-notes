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

只看总体 loss 曲线，很难区分“清洗时误删了中文”和“从来没打算收中文”。可以先统计清洗前后各语言保留了多少 token，再在独立的中文样本上检查表现。

### 为什么样本多的领域影响更大？

接着[上一节的交叉熵](l3-pretraining.html)算一次。假设在同一模型上，网页平均损失为 1、代码为 3，单位都是 nats/token。为了看清平均值怎么变，先固定模型，只改变评测样本的构成，每个有效 token 等权。

| 教学评测集 | 网页 token | 代码 token | 总体平均损失 |
| --- | ---: | ---: | --- |
| 甲 | 70 | 30 | (70 × 1 + 30 × 3) ÷ 100 = 1.6 |
| 乙 | 90 | 10 | (90 × 1 + 10 × 3) ÷ 100 = 1.2 |

模型一个参数都没动，总体损失却下降了。因为乙里较容易预测的网页占比更高。训练时同样的加权方式也会影响各领域对平均梯度的贡献。比较训练方案时，保留同一套评测集，再分领域看结果。

"数据决策"那一行的"选哪些来源"，其实包含三个具体问题：**能不能用**（版权与隐私）、**该不该放**（敏感信息）、**会不会污染评测**（训练集里混进了测试题）。这三个问题在 loss 上同样看不出来，只能靠数据流程本身去管。

## 2. 混合比例怎样影响训练？

**配比决定各类样本有多少练习机会。** 代码占训练 token 的 30%，表示每处理 100 个 token，平均约有 30 个来自代码。不同长度的样本可能混在一个批次里，不能据此推算代码占用了多少训练时间。固定总预算时，多放代码就要少放别的内容。代码能力是否提升，还要用未见过的任务检验。

假设总训练预算 100 万 token，教学比例设为网页 50%、代码 30%、数学 20%：分别是 50 万、30 万、20 万。这里按 token，不是按文件数。

配比要说清是第一步，第二步是说清**按什么算**。若代码文档平均长度是网页的两倍，"30% 文件来自代码"并不等于"30% token 来自代码"。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 166" role="img" aria-label="配比示意：按文件数是网页七成、代码三成，按 token 数变成五成四与四成六" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">同一个配比，换一个分母就变了</text><text x="112" y="63" fill="var(--muted)" font-size="11" text-anchor="end">按文件数</text><rect x="120" y="44" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="44" width="252" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="372" y="44" width="108" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="246" y="64" fill="var(--ink)" font-size="10.5" text-anchor="middle">网页 70%</text><text x="426" y="64" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">代码 30%</text><text x="112" y="115" fill="var(--muted)" font-size="11" text-anchor="end">按 token 数</text><rect x="120" y="96" width="360" height="30" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><rect x="120" y="96" width="193.8461538461538" height="30" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><rect x="313.8461538461538" y="96" width="166.1538461538462" height="30" rx="4" fill="var(--accent)" stroke="var(--accent)"/><text x="216.9230769230769" y="116" fill="var(--ink)" font-size="10.5" text-anchor="middle">网页 53.8%</text><text x="396.9230769230769" y="116" fill="var(--on-accent)" font-size="10.5" text-anchor="middle">代码 46.2%</text><text x="260" y="152" fill="var(--muted)" font-size="10.5" text-anchor="middle">代码文档平均长度是网页的 2 倍：文件数的 30% 变成 token 数的 46.2%</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：同一个 70/30，按文件数与按 token 数得到不同配比</p>

下面的实验只保留网页和代码两类。假设有 7 份网页，每份 100 token，另有 3 份代码，每份 200 token。代码只占文件数的 `3/10`，却贡献了 `600 ÷ (700 + 600) ≈ 46.2%` 的 token。实验里把网页平均长度记为 1，代码长度 2 就表示网页的两倍。

<!-- lab:l3-mix-ratio -->

**四个不同的分母。** 文件数、字节数、token 数、epoch 数是四个互不相同的量。写"代码占 30%"而不写分母，别人无法复现你的数据；写成"代码占 30% token"才有确定含义。

既然没有通用最佳配比，怎么找？课件提到两类尝试。RegMix：用不同配比训练小模型，再依据结果预测较好的大规模混合方案；DataComp-LM：尝试控制架构变量来比较训练数据。它们说明配比需要实验，不提供一套适合所有模型的固定比例。

## 3. 重复数据是否永远没用？

课件引用数据受限研究，指出有限重复可能仍有价值。应把它理解为研究设定下的结果，**不是"所有语料重复四遍一定最好"**。

- 高质量资料重复几次可能继续提供训练信号。
- 相同数据反复看不等于新增独立知识，也可能过拟合。
- 验证集必须独立，不能把重复训练材料拿来证明泛化。
- 处理 token 总数、独立 token 量、epoch 数是不同指标。

**Epoch 是把一份数据完整遍历一轮。** 10 亿 token 的语料完整遍历 4 轮，处理量是 40 亿 token，原始语料规模仍为 10 亿 token。这里数的是语料里的位置，同一个词可以出现许多次。重复阅读一本习题册能加深练习，却不会凭空多出新题。

还要区分主动重复和意外重复。假设一道题在训练集里，换个标题又出现在测试集里，模型可能靠记忆得分。这叫评测污染。可以先把原文和近似副本归到一组，再按组切分训练集与测试集。

## 4. Mid-training 是什么？

假设模型能续写短代码，却总在长文件末尾用错开头定义的参数。怎样让它多练习这种任务？课件第 30 页给出的思路是从已有模型出发，调整后续练习的内容。

**定义：** 在大规模预训练之后，用更针对目标能力的数据继续训练的一种阶段划分。课件用它介绍高质量数学、代码和长上下文能力的加强，常仍采用下一 token 目标。

它没有全行业统一精确定义，不要把"mid-training 数据一定全部无指令""所有模型一定有独立中期阶段"当成必要条件。

| 阶段 | 重点 | 教学例子 |
| --- | --- | --- |
| 预训练 | 广泛语言与代码模式 | 多来源文本 |
| Mid-training | 强化某类能力或长度 | 长代码修改、数学资料 |
| SFT（监督微调） | 模仿期望输入输出行为 | 给用户问题输出指定回答 |

判断一个阶段属于哪一类，看它改了什么（数据分布、目标函数、还是监督位置），而不是看名字。

### 同一份玩偶档案，三个阶段怎么用？

<div class="training-stages"><div><strong>预训练 · 读广泛资料</strong>看到“玩偶洗护标签说明……”，从大量文本学习常见词语和表达。</div><div><strong>Mid-training · 练跨段关联</strong>档案开头定义代号，后文用代号记录检查结果，结尾写出对应玩偶。训练时让这些关联同时落在窗口内。</div><div><strong>SFT · 练按要求回答</strong>把档案和问题放进提示，示范“只输出玩偶名称”，按本讲配方只给回答计分。</div></div>

补充一个可检查的教学方案。假设后续还有 100 万 token 的预算，其中 60 万用于长档案，40 万保留通用文本。训练前后都测“新代号配对”和“普通短问答”。前者检查目标能力，后者检查是否遗忘。这里的比例只用于演示怎样安排对照。

## 5. 长上下文为什么还要训练？

模型训练时最长只见过 4K 的序列。即使推理系统允许放进 100K，位置 50,000 和位置 3 相距 49,997 个位置，已超出原来直接练习过的范围。能否稳定关联这两处信息，需要测试。

你可能会想：第二讲讲过 RoPE 可以为任意新位置算出角度，公式不是现成的吗？是，**公式能算出 ≠ 模型会可靠使用**。角度算得出来，但模型在短序列训练时没学过怎么用这么远的信息。

课件介绍 RoPE 扩展（例如 YaRN）与课程式长度训练：4K→32K→128K→1M。这是方法与量级示意，不代表每个模型固定按这些长度训练。

YaRN 做的事是调整位置频率或尺度规则，并配合训练。具体怎么调、调多少，取决于原模型的训练配置——所以推理时要用和训练一致的位置设置。

**为什么分阶段增加长度？** 可以先在较短的距离练习，再逐步引入更远的关联。每一档都能检查开头、中间、末尾的证据是否用得上，再决定是否继续扩展。长度增加本身不会自动补齐训练样本。

### 计算为何更贵？

先固定一层、一个注意力头、一条序列，采用标准稠密因果注意力。第一个位置能看自己，第二个能看两个位置，依此类推。长度为 4 时，有效的分数矩阵如下。每个圆点代表一对可以互相匹配的查询与键。

```text
        键 1  2  3  4
查询 1     ●  ·  ·  ·
查询 2     ●  ●  ·  ·
查询 3     ●  ●  ●  ·
查询 4     ●  ●  ●  ●
```

`Q` 和 `K` 的形状都是 `n × d`，`QKᵀ` 的形状是 `n × n`。下三角含对角线共有 `1 + 2 + … + n = n(n + 1)/2` 个有效分数。4 个位置有 10 个，4,096 个位置有 8,390,656 个。下表按单条序列的 `n²` 近似比较，K 和 M 采用二进制倍数。

| 上下文长度 | 相对 4K | 注意力分数数量（相对） |
| --- | --- | --- |
| 4,096 | 1× | 1×（约 840 万个分数） |
| 32,768 | 8× | 64× |
| 131,072 | 32× | 1,024× |
| 1,048,576 | 256× | 65,536× |

**如果总 token 数固定呢？** 同样处理 32,768 个 token，可以用 8 条独立的 4K 序列，或 1 条 32K 序列。前者共有 `8 × 8,390,656 = 67,125,248` 个有效分数，后者有 `536,887,296` 个，约为前者的 8 倍。上表的 64 倍比较的是单条对单条。短序列方案也失去了跨片段的直接注意力连接。

这些数字只统计有效位置对。实际耗时和显存还受实现、并行、其他算子等因素影响，并不要求把整个分数矩阵同时存进显存。

## 6. "长"本身不是有效监督

两份 10 万字的文件，末尾各有一个问题：

- 文件 A 开头写"Polar 的洗护标签允许烘干"，末尾问"哪只玩偶能烘干？"——答案必须从开头找。
- 文件 B 开头写"Polar 的洗护标签允许烘干"，末尾问"今天天气如何？"——答案和开头无关。

两份一样长。只看末尾这道题，文件 A 要用到开头的证据，文件 B 的天气问题没有检验这种能力。文件 B 的其他段落仍可能包含有用的长距离关联。

### 试一试，窗口里到底缺哪条证据？

下面是教学档案，共 9 段。第 2 段写着“蓝标对应 Polar，绿标对应 Panda”，第 6 段写着“本次只有蓝标通过检查”。第 9 段问“哪只玩偶通过了检查？”其余段落是无关记录。

从末尾向前保留 3、6 或 9 段。先猜只读最后 6 段能不能说出名字。这里用等长段落模拟截断，实际窗口按 token 计。实验按证据是否齐全给出规则判断，不调用模型。

<!-- lab:l3-context-window -->

最后 3 段只有问题。最后 6 段知道蓝标通过了，却缺少“蓝标是谁”。全部 9 段都在时，才能连接 `通过检查 → 蓝标 → Polar`。这叫多跳关联，因为需要串起两条信息。

**怎样排除模型只是猜中了 Polar？** 保持问题和第 6 段不变，只交换第 2 段的两个名字。此时答案应变成 Panda。再把证据移到中间，比较正确率。这样才能分开检验“证据有没有放进来”和“模型有没有用上它”。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 196" role="img" aria-label="长距离监督示意：上行末尾问题依赖开头事实，下行问题与开头无关，只有长度没有信号" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">长度不是监督：末尾的问题必须真的依赖开头</text><text x="14" y="52" fill="var(--accent)" font-size="10.5" font-weight="600">有效</text><text x="14" y="66" fill="var(--muted)" font-size="9.5">依赖开头</text><rect x="110" y="40" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar 可烘干</text><rect x="226" y="40" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="61" fill="var(--muted)" font-size="9.5" text-anchor="middle">……大量无关段落……</text><rect x="406" y="40" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="61" fill="var(--ink)" font-size="9.5" text-anchor="middle">哪只可烘干？</text><path d="M168 72V84H453V78" fill="none" stroke="var(--accent)" stroke-width="1.6"/><path d="M449 86L453 76L457 86" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="305" y="102" fill="var(--muted)" font-size="10" text-anchor="middle">答案必须引用第 1 段，删掉它就答不出</text><text x="14" y="142" fill="var(--muted)" font-size="10.5" font-weight="600">无效</text><text x="14" y="156" fill="var(--muted)" font-size="9.5">只是长</text><rect x="110" y="130" width="116" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="168" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">Polar 可烘干</text><rect x="226" y="130" width="180" height="32" rx="4" fill="var(--diagram-bg)" stroke="var(--diagram-line)"/><text x="316" y="151" fill="var(--muted)" font-size="9.5" text-anchor="middle">……大量无关段落……</text><rect x="406" y="130" width="94" height="32" rx="4" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="453" y="151" fill="var(--ink)" font-size="9.5" text-anchor="middle">今天天气如何？</text><text x="305" y="184" fill="var(--muted)" font-size="10" text-anchor="middle">删掉第 1 段答案不变 → 长度没有换来长距离信号</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：只有末尾问题依赖开头时，长度才提供了监督信号</p>

所以构造长上下文训练数据时，不是把文件拼长就行。要保证末尾的问题**必须**依赖远处的事实，同时控制位置、多跳关系、干扰项和数据真实性，避免只是重复关键词就能猜答案。常见的做法是把"必须跨距离才能回答"的样本和"看起来很长但答案局部可得"的样本区分开，只把前者算作长距离监督。

## 7. 知识截止日期与知识编辑

长上下文是"能不能用"的问题；知识截止是另一个问题——模型知道的东西有多新。

**知识截止日期**通常概括训练资料的时间覆盖范围。不同来源的更新进度可能不同。训练完成后如果权重保持固定，外部世界发生变化不会自动写进模型。遇到新事实时，可以提供可核查的材料，让模型依据材料回答。

课件用四个原因解释为什么不能"随时更新"：预训练成本、知识时效（有些事实本身会变）、训练完后难以修改、以及重新训练可能带来的文本复现风险。

### 三个容易误解的地方

**它不保证此前每个事实都知道。** 某条记录可能未被收录、在清洗时被删掉，或者模型无法稳定复述。

**它不意味着后来信息绝对无法用。** 两条路都能绕过：提示里直接给（"以下是今天的新闻……"），或接检索系统（RAG）让模型查。但这两条路都是**把新资料放进上下文**，权重没变。

**它和"权重已更新"是两回事。**

| 做法 | 权重变了吗 | 效果 |
| --- | --- | --- |
| 提示里给资料 | 不变 | 当前这次对话能用 |
| RAG 检索 | 不变 | 每次查到都能用，但依赖检索质量 |
| SFT（监督微调） / 继续预训练 | 变 | 行为与知识表现改变，但是"整体微调"，不是精确改一条 |
| 知识编辑（研究课题） | 变 | 目标是精确修改单条事实，但可能影响其他知识，还不成熟 |

最后一行是"知识编辑"（knowledge editing）研究想做的事：像改数据库一样，只改"X 的 CEO 是 Y"这一条，别的不动。目前的方法要么改不干净，要么改了这边坏了那边，还不是可靠工具。

回到课件第 39–40 页。面对“泰迪熊能机洗吗”，基座模型可能顺着话题继续介绍玩偶。即使资料里有洗护知识，按用户要求给出条件明确的答复仍需要练习。这就引出了[下一章的监督微调](l3-sft.html)。

## 理解检查

<details><summary>为什么长度扩大 8 倍，有时说分数数量约增至 64 倍，有时说约 8 倍？</summary><p>固定序列条数时，单条的分数数量近似随长度平方增长。固定总 token 数时，序列条数同时减少到原来的八分之一。</p></details>
<details><summary>只读到“蓝标通过”时碰巧答对 Polar，能证明模型用到了远处信息吗？</summary><p>不能。交换代号对应的名字，检查模型能否随证据改变回答，再和缺失证据时的结果对照。</p></details>

<details><summary>只把 max_context 参数调大就算长上下文训练了吗？</summary><p>不算。还要考虑位置机制、训练数据中真正的长依赖、算力与内存支持，以及任务评测。</p></details>
<details><summary>为什么所有资料都来自"高质量网站"仍可能不够？</summary><p>还可能缺领域与语言覆盖、存在重复和评测污染，配比也可能不适合目标任务。来源声誉不替代数据层面的检查。</p></details>
<details><summary>"代码占 30%"这句话缺了什么？</summary><p>缺分母。按文件数、按字节、按 token 得到的是不同的训练集；文档平均长度不同时，30% 的文件可能是 46% 甚至 63% 的 token。</p></details>
<details><summary>一篇文章很长，是否就等于一条好的长上下文训练样本？</summary><p>不等于。若末尾答案不依赖远处内容，这条样本只是在增加长度，没有提供长距离依赖的监督信号。</p></details>

