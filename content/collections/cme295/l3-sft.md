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

怎么办？准备几百条"（问题 → 一句话回答）"这样的样本，让模型学。这就是 SFT（监督微调）。

**定义：** 给模型示范"输入是什么、期望输出是什么"，通过监督训练更新权重，使其更符合目标行为。使用指令与回答数据进行 SFT（监督微调），常称为 instruction tuning。

**为什么需要：** 预训练擅长延续文本分布，但用户通常希望模型直接遵守请求、回答问题。

## 2. 与预训练的共同点和不同点

共同点是仍常使用 teacher forcing 与下一 token [交叉熵](basics.html#part-8)。不同点是条件与计分位置：

```text
L_SFT（SFT 损失）= −(1/T_answer) Σₜ ln Pθ(yₜ | x, y_<t)
x：完整提示；y：期望回答；y_<t：回答里第 t 个词之前已写的部分
```

读法：对回答里的每个位置，算"给定提示 + 回答已写部分时，下一个回答词的概率"，取负对数，再对回答位置取平均——分母是回答长度 T_answer，不是整条序列长度。

通常把提示与回答串接送入网络，**对回答位置的目标项计分**。课件这里讨论的是 response-only loss；其他工程配方也可能对不同角色或部分提示计分，需说明自己的约定。

<div class="l3-figure-scroll"><svg viewBox="0 0 520 178" role="img" aria-label="SFT（监督微调） 序列拼接示意：前三个提示 token 的 loss mask 为 0，后三个回答 token 为 1，只有回答位置产生损失项" style="width:100%;max-width:520px"><text x="260" y="16" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">提示与回答拼成一条序列，只有回答位置计分</text><rect x="20" y="44" width="232" height="6" rx="3" fill="var(--diagram-line)" stroke="var(--diagram-line)"/><rect x="260" y="44" width="232" height="6" rx="3" fill="var(--accent)" stroke="var(--accent)"/><text x="136" y="38" fill="var(--muted)" font-size="10" text-anchor="middle">提示：loss mask = 0</text><text x="376" y="38" fill="var(--accent)" font-size="10" text-anchor="middle">回答：loss mask = 1</text><rect x="20" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="56" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">解释</text><rect x="100" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="136" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">熊</text><rect x="180" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="216" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">的年龄</text><rect x="260" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="296" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">5</text><rect x="340" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="376" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">岁</text><rect x="420" y="56" width="72" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="456" y="77" fill="var(--ink)" font-size="10.5" text-anchor="middle">[EOS]</text><path d="M256 40V136" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="4 4"/><text x="56" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="136" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="216" y="108" fill="var(--faint)" font-size="10.5" text-anchor="middle">0</text><text x="296" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="376" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="456" y="108" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">1</text><text x="20" y="126" fill="var(--muted)" font-size="9.5">loss mask</text><text x="56" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="136" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="216" y="150" fill="var(--faint)" font-size="10.5" text-anchor="middle">—</text><text x="296" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="376" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="456" y="150" fill="var(--accent)" font-size="10.5" text-anchor="middle">−ln p</text><text x="260" y="168" fill="var(--muted)" font-size="10" text-anchor="middle">分母是 3 个回答 token，不是 6 个位置</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：一条序列，两组角色，只有回答位置进入损失</p>

注意这张图里有两件事同时发生：序列是**一条**（提示和回答共用同一次前向），但计分的只有后三个位置。分母 T_answer 取回答 token 数，不是序列长度。

## 3. 一个连续的教学例子

上图那条序列，假设模型对六个位置的真实 token 分别给出概率：

| 目标 token | 概率 | 属于提示还是回答 |
| --- | --- | --- |
| 解释 | 0.10 | 提示 |
| 熊 | 0.20 | 提示 |
| 的年龄 | 0.25 | 提示 |
| 5 | 0.50 | 回答 |
| 岁 | 0.80 | 回答 |
| [EOS] | 0.90 | 回答 |

这是人为分词和概率，不是实际 tokenizer 输出；这些目标概率来自不同预测位置，不要求这一列相加等于1。

<!-- lab:l3-loss-mask -->

只看表格的后三行（回答）：`[−ln0.5−ln0.8−ln0.9]/3≈0.3406`。六行全算：约 1.0533。**两个损失的计分集合与分母不同，不能比较谁更小就说哪个模型更强。**

## 4. 提示不计损失，梯度去哪里？

直觉上容易以为"提示不计分，所以提示不参与学习"。这两件事要分开：

<div class="l3-figure-scroll"><svg viewBox="0 0 520 188" role="img" aria-label="梯度回传示意：回答损失反向经过回答表示，再沿注意力路径回到提示表示" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">提示不计损失，但梯度仍能回到提示</text><rect x="20" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="85" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">提示表示</text><text x="85" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">mask = 0</text><rect x="195" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="260" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">回答表示</text><text x="260" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">mask = 1</text><rect x="370" y="56" width="130" height="54" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="435" y="78" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">回答损失 L</text><text x="435" y="94" fill="var(--muted)" font-size="9.5" text-anchor="middle">−ln p 求和</text><path d="M150 83H185" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M187 79L195 83L187 87" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M325 83H360" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M362 79L370 83L362 87" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M435 110V140H85V116" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="5 4"/><path d="M80 122L85 112L90 122" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="260" y="158" fill="var(--accent)" font-size="10" text-anchor="middle">梯度沿注意力路径回传，可更新处理提示的共享参数</text><text x="260" y="178" fill="var(--muted)" font-size="10" text-anchor="middle">“不计损失”不等于“不参与计算”</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：损失从回答位置反向经过注意力路径回到提示表示</p>

把提示的 loss mask 设为 0，只是把该位置的**目标项**从损失里去掉。回答位置在计算时通过注意力读取提示的表示，所以梯度可以沿这条路径回传，更新处理提示的共享参数。

### 两种 mask 要分清

| mask | 限制什么 | 提示是否还可被读？ |
| --- | --- | --- |
| 因果 attention mask | 每个位置不能看到未来 | 回答可读已给提示 |
| loss mask | 哪些目标项进入损失 | 不改变注意力可见范围 |

**优化器更新的也不只是输出回答那几行参数。** 如果做全参数 SFT（监督微调），所有参与计算且可训练的权重都可能得到梯度；如果做 LoRA，仅指定的增量参数可训练。

## 5. 提示越长，算力花在哪？

response-only loss 有一个直接后果：前向要处理全部 token，但只有回答位置产生损失项。

<!-- lab:l3-prompt-share -->

这不是说长提示不能训。它意味着：

- 长文档问答式 SFT（监督微调） 样本的算力效率低，**同样的预算能提供的监督信号更少**。
- 这类任务往往更适合 RAG（把长文档放进推理时的上下文），而把 SFT（监督微调） 用在"回答风格与格式"上。
- 若确实要训，常见做法是截断提示、提高回答占比，或用打包让一个 batch 里少些 padding。

## 6. 什么是高质量 SFT（监督微调） 数据？

课件列出人工对话、合成指令、数学／代码及安全对齐等类型。数量可从较少样本到大规模指令集，不是越多越好。

要看：回答正确性、事实依据、风格一致性、任务覆盖、提示分布、训练验证隔离、拒答与可回答任务的平衡。

如果大多数样本都以"不能"开头，模型可能学到过度拒答。若只示范超长解释，可能损害需要简短输出的任务。行为异常应先查数据，不要默认再加一阶段训练就能修好。

还有一个容易漏的细节。**多轮对话要额外标注：** 一条多轮样本里通常有多个 assistant 回合，哪些回合参与监督、工具调用字段怎么处理，都需要在模板里写清楚。把所有回合都计分，可能把中间的错误尝试也当成要模仿的目标。

## 7. SFT（监督微调）、提示工程与 RAG 的区别

<div class="l3-figure-scroll"><svg viewBox="0 0 520 156" role="img" aria-label="对比示意：提示工程与 RAG 改变上下文而权重不变，SFT（监督微调） 改变权重" style="width:100%;max-width:520px"><text x="260" y="18" fill="var(--ink)" font-size="12.5" text-anchor="middle" font-weight="600">三种改法：改上下文，还是改权重？</text><rect x="20" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="93" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">提示工程</text><text x="93" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">系统提示、few-shot</text><text x="93" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">权重不变</text><rect x="186" y="38" width="146" height="78" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="259" y="60" fill="var(--ink)" font-size="10.5" text-anchor="middle" font-weight="600">RAG</text><text x="259" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">检索资料进上下文</text><text x="259" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-weight="600">权重不变</text><rect x="352" y="38" width="146" height="78" rx="6" fill="var(--soft)" stroke="var(--accent)"/><text x="425" y="60" fill="var(--accent)" font-size="10.5" text-anchor="middle" font-weight="600">SFT（监督微调）</text><text x="425" y="80" fill="var(--muted)" font-size="9.5" text-anchor="middle">示范回答训练</text><text x="425" y="98" fill="var(--accent)" font-size="9.5" text-anchor="middle" font-weight="600">权重改变</text><text x="260" y="142" fill="var(--muted)" font-size="10" text-anchor="middle">改上下文立即生效、可撤销；改权重持久，需要训练与版本管理</text></svg></div>
<p class="l3-figure-caption">示意图（教学重绘）：前两者只改上下文，SFT（监督微调） 改权重</p>

- 改系统提示：权重不变，改变当前条件。
- RAG：把检索到的资料送进上下文，权重通常不变。
- SFT（监督微调）：更新权重或适配器，改变模型对输入输出模式的倾向。
- Mid-training：偏向继续学习目标领域或更长序列，名称与边界依训练方案而异。

任务应该用哪种方法，要结合评估、成本与维护，不要求所有应用都微调。

## 理解检查

<details><summary>提示 token 不计损失，是否意味着它的 embedding 永远不更新？</summary><p>不意味着。回答位置可通过注意力依赖提示表示，梯度可能沿这条路径回传。只要该参数可训练，就可能更新。</p></details>
<details><summary>为什么把全文 CE 和回答 CE 的大小拿来排名不合理？</summary><p>它们在不同目标项和不同分母上取平均；提示本身可能更难或更易。要比较模型，必须固定评分集合与数据。</p></details>
<details><summary>一条样本提示 2000 token、回答 100 token，意味着什么？</summary><p>前向要处理 2100 个位置，但只有约 4.8% 产生损失项。算力主要花在读提示上，监督信号密度低。</p></details>
<details><summary>loss mask 设为 0 和 attention mask 屏蔽，效果一样吗？</summary><p>不一样。前者只把该位置的目标项移出损失，信息仍可被后续位置读取；后者直接切断可见性。两者控制的对象不同。</p></details>

来源：PDF 第 42–52 页及对应问答；第 46 页公式已视觉核对。损失掩码、梯度回传与算力占比为教学构造。
