---
slug: l3-sft
title: SFT（监督微调）：教模型怎样回答，损失算在哪里？
collection: cme295
lecture: 3
description: 明确 SFT（监督微调） 和指令微调的关系，通过回答损失掩码对照预训练，并解释为什么忽略提示损失仍可学习利用提示。
order: 40
kind: lesson
status: published
tags: [SFT, Instruction tuning, Loss mask]
---

## 1. SFT（监督微调） 是什么？

SFT = Supervised Fine-Tuning（监督微调），PDF 第 41–52 页。

先看一个场景。你有一个预训练模型，问它"用一句话解释什么是梯度"，它续写了一篇带"梯度"这个词的百科段落——这是它训练时学的：接着上文往下写。但你希望它直接给一句话解释。

可以把“问题”和“一句话回答”配成训练样本，让模型练习按要求回答。要准备多少样本，取决于已有能力、任务难度和数据质量。

**定义：** 给模型示范"输入是什么、期望输出是什么"，通过监督训练更新权重，使其更符合目标行为。使用指令与回答数据进行 SFT（监督微调），常称为 instruction tuning。

**为什么需要：** 预训练擅长延续文本分布，但用户通常希望模型直接遵守请求、回答问题。

### 一条好示范应该交代什么？

沿用[上一章的玩偶档案](l3-data.html)。如果只问“小熊几岁了”，模型没有足够信息。把依据和输出要求写进提示，才容易分清模型学到了什么。下面是教学构造。

<div class="training-stages"><div><strong>给依据</strong>档案记录：小熊在 2020 年 6 月 1 日出生。</div><div><strong>提要求</strong>到 2025 年 6 月 1 日，它满几岁？只写数字和单位。</div><div><strong>给示范</strong>5 岁</div></div>

把出生年份换成 2021，预期回答就该变成“4 岁”。把要求改成“解释怎么算”，示范里就该包含计算依据。用这些变化检查模型是否会读条件，比只重复一种问法更有信息量。

## 2. 与预训练的共同点和不同点

先看数据长什么样。预训练的数据是一段文本；SFT（监督微调）的数据是成对的：

```text
预训练：[BOS] A teddy bear [EOS]
SFT：   （提示 x，回答 y）=（"用一句话解释什么是梯度"，"梯度是……"）
```

训练时把 x 和 y 拼成一条序列送进网络。公式上的差别，都从这个数据形态来。把两个公式并排放：

```text
预训练：L_CE（交叉熵损失） = −(1/T)        Σₜ ln Pθ(xₜ | x_<t)
SFT：   L_SFT（SFT 损失） = −(1/T_answer) Σₜ ln Pθ(yₜ | x, y_<t)
                              ↑                    ↑      ↑
                        分母只数回答         条件多了提示  只对回答位置求和
```

共同点没变：teacher forcing、下一 token [交叉熵](basics.html#part-8)、整条序列一次前向。变了三处，全在"哪些位置算、以什么为条件、分母是什么"。逐项看：

- **条件多了 x。** 预测回答里的每个词时，模型不仅看回答已写部分 y_<t，还看完整提示 x——所以回答是在"读了问题之后"写的。
- **只对回答位置求和。** 提示位置的目标项不进损失。
- **分母是 T_answer。** 回答有多少个 token 就除以几，不是整条序列长度。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 178" role="img" aria-label="SFT（监督微调） 序列拼接示意：前三个提示 token 的 loss mask 为 0，后三个回答 token 为 1，只有回答位置产生损失项" style="width:100%;max-width:520px"><text x="260" y="16" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">提示与回答拼成一条序列，只有回答位置计分</text><rect x="20" y="44" width="232" height="6" rx="3" fill="var(--diagram-line)" stroke="var(--diagram-line)"/><rect x="260" y="44" width="232" height="6" rx="3" fill="var(--accent)" stroke="var(--accent)"/><text x="136" y="38" fill="var(--muted)" font-size="10" text-anchor="middle">提示：loss mask = 0</text><text x="376" y="38" fill="var(--accent)" font-size="10" text-anchor="middle">回答：loss mask = 1</text><rect x="20" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="56" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">解释</text><rect x="100" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="136" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">熊</text><rect x="180" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="216" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">的年龄</text><rect x="260" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="296" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">5</text><rect x="340" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="376" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">岁</text><rect x="420" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="456" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">[EOS]</text><path d="M256 40V136" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="4 4"/><text x="56" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="136" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="216" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="296" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="376" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="456" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="20" y="126" fill="var(--muted)" font-size="9.5">loss mask</text><text x="56" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="136" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="216" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="296" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="376" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="456" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="260" y="168" fill="var(--muted)" font-size="10" text-anchor="middle">分母是 3 个回答 token，不是 6 个位置</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：一条序列，两组角色，只有回答位置进入损失</p>

图里能看到这三处：提示三个位置 mask = 0、回答三个位置 mask = 1；一条序列一次前向。

课件这里讨论的是 response-only loss；其他工程配方也可能对不同角色或部分提示计分，需说明自己的约定。

## 3. 一个连续的教学例子

把这个例子从头走一遍，下一节讲梯度时还会回到它。

为了单独看清计分过程，图里把完整提示缩写成 `解释 / 熊 / 的年龄`，省略档案和角色标记，回答切成 `5 / 岁 / [EOS]`。这个短提示本身无法推出年龄。以下切分和概率只用于教学。

### 第一个回答 token 到底由谁预测？

回想[预训练里的错位一位](l3-pretraining.html)。先把 `[BOS]` 放进输入，再把原文向前错开一位作为目标。每一列竖着读，上面是模型刚读到的内容，下面是它要预测的下一个 token。

```text
预测行       1       2       3        4        5     6
输入       [BOS]    解释     熊      的年龄      5     岁
目标        解释     熊     的年龄      5        岁   [EOS]
计分         0       0       0        1        1     1
```

第 3 行读到“熊”，要预测提示里的“的年龄”，跳过计分。**第 4 行读到最后一个提示 token“的年龄”，要预测回答里的“5”，从这里开始计分。** 等模型真正读到“5”，已经是第 5 行，该预测“岁”了。这里按预测行编号，掩码跟着目标走。

若教学词表大小为 V，省略批次维度，六行 logits 的形状是 `6 × V`。取出每行目标的概率，得到 6 个数。掩码同样有 6 项，决定平均时保留哪些项。

上图那条序列，假设模型对六个位置的真实 token 分别给出概率：

| 位置 | 目标 token | 概率 p | 本项 −ln p | 属于提示还是回答 |
| --- | --- | --- | --- | --- |
| 1 | 解释 | 0.10 | 2.3026 | 提示 |
| 2 | 熊 | 0.20 | 1.6094 | 提示 |
| 3 | 的年龄 | 0.25 | 1.3863 | 提示 |
| 4 | 5 | 0.50 | 0.6931 | 回答 |
| 5 | 岁 | 0.80 | 0.2231 | 回答 |
| 6 | [EOS] | 0.90 | 0.1054 | 回答 |

这些概率来自不同位置的分布，所以这一列加起来不等于 1——每个位置自己的完整词表分布才加起来等于 1。

<!-- lab:l3-loss-mask -->

只看后三行（回答），用原始概率计算，最后再舍入。`−ln(0.50 × 0.80 × 0.90) ÷ 3 ≈ 0.3406`。
六行全算：`(2.3026 + 1.6094 + 1.3863 + 0.6931 + 0.2231 + 0.1054) / 6 ≈ 1.0533`。

例子里提示的损失较大是人为设定的，换一组概率也可能更小。选择只给回答计分，是为了把直接监督集中在助手该写的内容上。

两个损失的计分集合与分母不同，不能比较谁更小就说哪个模型更强。

### 动手找错，为什么损失更小反而要警惕？

固定上面的六个概率，把计分起点向前或向后挪一行。先找出哪一档漏掉了年龄数字，再看平均损失。实验里高亮的是参与计分的目标。

<!-- lab:l3-sft-boundary -->

| 从哪一行开始 | 实际监督的内容 | 平均损失 |
| --- | --- | ---: |
| 第 3 行，过早 | 多算了提示末尾的“的年龄” | 0.6020 |
| 第 4 行，对齐 | 数字、单位和结束标记 | 0.3406 |
| 第 5 行，过晚 | 只剩单位和结束标记 | 0.1643 |

最后一档看起来损失最低，却跳过了最想让模型答对的数字。排查自己的训练数据时，可以打印第一项和最后一项参与计分的目标，核对它们是不是预期的回答开头和结尾。

**分母也可能写错。** 记每行的开关为 `mᵢ`，单项损失为 `ℓᵢ`。按有效 token 平均时，`L = Σ(mᵢ × ℓᵢ) / Σmᵢ`。本例回答的损失总和约为 1.0217，若把提示项乘零后仍除以 6，会得到 0.1703，连梯度也缩小了一半。若截断后整条样本只剩提示，分母为 0，需要重新切分或跳过该样本。

## 4. 提示不计损失，梯度去哪里？

先把疑问说出来：提示不计分，那我改提示那边的东西干什么？改了不也没有损失变化吗？

有。因为回答不是凭空算出来的，是**读着提示**算出来的。打个比方：做数学题，题目（提示）不计分，只看答案（回答）。但想让答案更对，你得改的是**读题的方式**——不是改题目本身。

回到位置 4：它要预测"5"，这个预测是用注意力读了提示的三个 token 才做出来的。想让 p("5") 从 0.5 变高，有两条路：

```text
① 改"读提示"的方式——注意力权重，以及处理提示的那些参数
② 改"写回答"的方式——从读到的内容到输出 logits 的那几层
```

①②都用到了参数。Transformer 里所有位置过的是同一套权重，所以"处理提示的参数"不是另一套东西，就是这套共享权重。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 188" role="img" aria-label="梯度回传示意：回答损失反向经过回答表示，再沿注意力路径回到提示表示" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">提示不计损失，但梯度仍能回到提示</text><rect x="20" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="85" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">提示表示</text><text x="85" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">mask = 0</text><rect x="195" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="260" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">回答表示</text><text x="260" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">mask = 1</text><rect x="370" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="435" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">回答损失 L</text><text x="435" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">−ln p 求和</text><path d="M150 83H185" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M187 79L195 83L187 87" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M325 83H360" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M362 79L370 83L362 87" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M435 110V140H85V116" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="5 4"/><path d="M80 122L85 112L90 122" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="260" y="158" fill="var(--accent)" font-size="10" text-anchor="middle">梯度沿注意力路径回传，可更新处理提示的共享参数</text><text x="260" y="178" fill="var(--muted)" font-size="10" text-anchor="middle">“不计损失”不等于“不参与计算”</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：损失从回答位置反向经过注意力路径回到提示表示</p>

用位置 4 把路径走一遍。它的损失是 −ln 0.5 = 0.693。反向传播问的是："每个参数动一点点，这个 0.693 会怎么变？"

```text
预测目标“5”的损失
  ↓ 经输出层回传
第 4 行“的年龄”的隐藏表示
  ↓ 经残差连接和注意力回传
前面层中参与计算的提示表示（第 2、3、4 行）
  ↓
产生这些表示的可训练参数
```

第 1、2、3 行的**预测目标**被排除。提示本身却是第 2、3、4 行的**输入**。把这两组行号分清，就能看懂为什么梯度可以回到提示。

### 补充手算，一个读提示的参数也能变

把模型缩成一个二选一分类器。假设从提示中读出的特征 `h = 1`，可训练权重为 w，预测“5”的概率是 `p = σ(w × h)`。为单独看清这条路径，假设另外两项损失与 w 无关。

1. 初始 `w = 0`，所以 `p = 0.5`。预测“5”的单项损失对 w 的导数为 `(p − 1) × h = −0.5`。
2. 三个回答目标取平均，得到 `∂L/∂w = −0.5 ÷ 3 ≈ −0.1667`。
3. 取教学学习率 1，梯度下降让 w 从 0 变成约 0.1667，`p` 从 0.5 升到约 0.5416。

这里没有给预测提示文字的任务加分，模型仍学会了怎样利用提示特征。真实网络里的共享权重往往同时影响多个位置。

### 两种 mask 要分清

两个东西都叫 mask、都和提示有关、都写成 0/1，很容易混。最常见的误解："loss mask = 0" 就是"把提示遮住"——好像模型看不到提示了。

不是。它们是两个独立的开关，管的事不同：

| | 因果 attention mask | loss mask |
| --- | --- | --- |
| 管什么 | 位置能**读**哪些位置 | 哪些位置的**目标项**进损失 |
| 对提示来说 | 回答可读提示（只能向前看） | 提示的 −ln p 不进损失 |
| 改它会怎样 | 改变模型看到的信息 | 只改变损失的范围，模型看到的没变 |

一句话：attention mask 管"看得见什么"，loss mask 管"算不算分"。把提示的 loss mask 设 0，提示还是看得见；只有把提示从 attention mask 里去掉（一般不这么做），提示才真的看不见。

所以优化器更新的也不只是输出回答那几行参数。如果做全参数 SFT（监督微调），所有参与计算且可训练的权重都可能得到梯度；如果做 LoRA，仅指定的增量参数可训练。

## 5. 提示越长，算力花在哪？

response-only loss 有一个直接后果：前向要处理全部 token，但只有回答位置产生损失项。

<!-- lab:l3-prompt-share -->

这不是说长提示不能训。它意味着：

- 计分占比描述有效目标的数量，不能直接换算成算力占比或样本价值。一条很短的答案也可能需要读完整份档案。
- 如果希望模型练习跨段查证，要保留关键证据。盲目截断开头，可能把出生日期删掉，只留下要求模型猜年龄的问题。
- 若问题是资料经常更新，可以用 RAG 提供新记录，同时用 SFT 教模型按记录作答。打包可减少 padding，但不会自动增加每条样本里的回答长度。

## 6. 什么是高质量 SFT（监督微调）数据？

高质量不等于数量多。课件列出人工对话、合成指令、数学／代码及安全对齐等类型，数量可从较少样本到大规模指令集——但一条样本好不好，看的不是数量，是下面三组东西。每组都说清楚了"错了会怎样"。

**内容对不对**

- 回答正确、有事实依据。错了的样本会教模型说错话。
- 拒答和可回答的平衡。大多数样本都以"不能"开头，模型会学会过度拒答。

**风格像不像**

- 风格要与指令对应。“只写年龄”和“解释怎么算”可以有不同长度的示范。相同指令下互相冲突的示范才值得排查。
- 长度匹配任务。只示范超长解释，需要简短回答的任务会变差。

**数据干不干净**

- 任务覆盖和提示分布要贴近真实使用场景。
- 训练集和验证集要隔离，否则验证分数是假的。

行为异常应先查数据，不要默认再加一阶段训练就能修好——上面任何一条出问题，表现都像"模型变笨了"。

还有一个容易漏的细节。**多轮对话要额外标注：** 一条多轮样本里通常有多个 assistant 回合，哪些回合参与监督、工具调用字段怎么处理，都需要在模板里写清楚。把所有回合都计分，可能把中间的错误尝试也当成要模仿的目标。

## 7. SFT（监督微调）、提示工程与 RAG 的区别

一句话：三者改的是不同的东西。

```text
提示工程：改当前这次输入。权重不变。
RAG：     改当前这次输入（加上检索到的资料）。权重不变。
SFT：     改权重。输入不变，模型的倾向变了。
```

什么时候用哪个？看你缺的是什么：

| 你缺的是 | 用什么 | 为什么 |
| --- | --- | --- |
| 模型不知道某条信息 | RAG | 信息在变，写进权重很快过期 |
| 模型不知道怎么按格式回答 | 提示工程 | 一次说清就行，不用训 |
| 提示写了也没用，每次都答不到点上 | SFT | 行为模式要练进权重 |
| 模型缺某个领域的整体能力 | mid-training 或继续预训练 | 几条样本不够，要一批数据 |

可以先用提示验证需求，再根据失败原因选择检索或微调。若决定训练，下一章的 [LoRA](l3-lora.html) 会讨论哪些参数需要更新。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 156" role="img" aria-label="对比示意：提示工程与 RAG 改变上下文而权重不变，SFT（监督微调） 改变权重" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">三种改法：改上下文，还是改权重？</text><rect x="20" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="93" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">提示工程</text><text x="93" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">系统提示、few-shot</text><text x="93" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">权重不变</text><rect x="186" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="259" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">RAG</text><text x="259" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">检索资料进上下文</text><text x="259" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">权重不变</text><rect x="352" y="38" width="146" height="78" rx="6" fill="var(--soft)" stroke="var(--accent)"/><text x="425" y="60" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">SFT（监督微调）</text><text x="425" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">示范回答训练</text><text x="425" y="98" fill="var(--accent)" font-size="9.5" text-anchor="middle" font-weight="600">权重改变</text><text x="260" y="142" fill="var(--muted)" font-size="10" text-anchor="middle">改上下文立即生效、可撤销；改权重持久，需要训练与版本管理</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：前两者只改上下文，SFT（监督微调）改权重</p>

Mid-training 和 SFT 的边界不固定——都是"用数据改权重"，差别主要在数据规模和目标（领域知识 vs 回答行为），名称依训练方案而异。

## 理解检查

<details><summary>输入行已经读到“5”，它还在学习预测“5”吗？</summary><p>这一行的目标是“岁”。预测“5”的那一行刚读完“的年龄”。</p></details>
<details><summary>计分起点晚了一行，为什么数字 5 还出现在输入里？</summary><p>原文照常作为输入。模型仍会练习看到 5 后写“岁”，只是失去了直接预测 5 的那一项损失。</p></details>

<details><summary>提示 token 不计损失，是否意味着它的 embedding 永远不更新？</summary><p>不意味着。回答位置可通过注意力依赖提示表示，梯度可能沿这条路径回传。只要该参数可训练，就可能更新。</p></details>
<details><summary>为什么把全文 CE 和回答 CE 的大小拿来排名不合理？</summary><p>它们在不同目标项和不同分母上取平均；提示本身可能更难或更易。要比较模型，必须固定评分集合与数据。</p></details>
<details><summary>一条样本提示 2000 token、回答 100 token，意味着什么？</summary><p>前向要处理 2100 个位置，但只有约 4.8% 产生损失项。算力主要花在读提示上，监督信号密度低。</p></details>
<details><summary>loss mask 设为 0 和 attention mask 屏蔽，效果一样吗？</summary><p>不一样。前者只把该位置的目标项移出损失，信息仍可被后续位置读取；后者直接切断可见性。两者控制的对象不同。</p></details>

