---
slug: l6-rag
title: RAG 与知识库：只带需要的资料进上下文
collection: cme295
lecture: 6
description: 用开卷考试类比与 RAG 全流程/重叠切块示意图，讲清为什么不把全部文档塞进提示，以及切块、重叠与向量存储预算。
order: 20
kind: lesson
status: published
tags: [RAG, Chunking, Embedding]
---

## 1. 为什么不能把公司全部资料直接塞进提示？

PDF 第 10–20 页。遇到模型不知道的新资料，最朴素的想法是：“把所有文档一股脑全贴进输入框不就行了？”但现实立刻会撞上三堵墙：

1. **上下文窗口有限**：就算模型号称支持 `100 万` token，也远远装不下整个公司的代码库、文档库和每天新增的网页。
2. **无关信息会分散注意力**：课件引用了经典的 **Needle-in-a-Haystack（大海捞针）** 测试——把一条事实藏在越来越长的文本的不同深度里，随着输入变长，许多模型在长文特定位置找回关键信息的准确率会明显下降。（注意：单项历史测试图不能代表所有任务和最新模型必然以同一形态退化，但“别往上下文塞垃圾”仍是铁律。）
3. **输入 token 按量计费**：每多贴一页无关背景，每次请求都要白花钱，而且还会拉长首字延迟（TTFT）。

因此就有了 **RAG（Retrieval-Augmented Generation，检索增强生成）**。把它想象成**开卷考试**：考试前先把厚厚的参考书做成索引（知识库），做题时先翻索引**挑出最相关的 3 页纸（Retrieve）**，把题目和这 3 页纸一起摊在桌上（Augment），最后再落笔作答（Generate）。注意：RAG 更新的是外部知识库和本次上下文，**通常不需要重新训练模型权重**。

## 2. 一次完整的 RAG 流程

<div class="flow"><span class="chip">用户问题</span><span class="arrow">→ 检索相关证据 →</span><span class="chip">问题 ＋ 证据片段</span><span class="arrow">→ 模型生成 →</span><span class="chip">带来源的回答</span></div>

看课件里的教学例子：用户问“Cuddly 通常在哪里？”检索到的资料写着“Cuddly 大多数时间待在书籍周围”。忠实的回答应该是“资料只说明它常在书籍旁”，而**不能脑补升级成**“它现在一定在某图书馆里”。

必须记住一条边界：**检索到的资料本身也可能过时、写错，甚至藏着恶意提示注入。** RAG 只是把证据递到模型面前，并不自动保证生成的回答忠于证据——工程上应区分直接陈述、合理推测与未知，并保留来源定位。

## 3. 知识库是怎么建出来的？（离线建库 + 在线检索）

PDF 第 22–25 页把整个系统拆成两条线：**离线先把文档切块、编码存入向量库；在线来问题时只搜相关块再拼进提示。**

<div class="l6-figure-scroll"><svg viewBox="0 0 600 225" role="img" aria-label="RAG 两阶段与重叠切块示意：上方为离线建库（收集文档、按 400 token 且重叠 100 切成 [0,400)、[300,700)、[600,1000) 三块、编码向量入库）；下方为在线推理（问题编码、检索相关块、拼装提示、模型生成回答）" style="width:100%;max-width:600px"><text x="16" y="20" fill="var(--ink)" font-size="12" font-weight="700">1）离线建库：文档 → 带重叠切块 → 向量与元数据入库</text><rect x="16" y="34" width="88" height="58" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="60" y="59" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">原始文档</text><text x="60" y="76" fill="var(--muted)" font-size="10" text-anchor="middle">例：1000 tok</text><path d="M106 63 H130" stroke="var(--accent)" stroke-width="1.6"/><path d="M124 59 L131 63 L124 67" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="134" y="30" width="222" height="68" rx="8" fill="var(--card)" stroke="var(--accent)"/><text x="245" y="45" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">切块（块长 400，重叠 100，步长 300）</text><rect x="144" y="52" width="86" height="14" rx="3" fill="var(--selected)" stroke="var(--accent)"/><text x="187" y="62" fill="var(--ink)" font-size="8.5" text-anchor="middle">[0, 400)</text><rect x="206" y="67" width="86" height="14" rx="3" fill="var(--selected)" stroke="var(--accent)"/><text x="249" y="77" fill="var(--ink)" font-size="8.5" text-anchor="middle">[300, 700)</text><rect x="264" y="82" width="82" height="14" rx="3" fill="var(--selected)" stroke="var(--accent)"/><text x="305" y="92" fill="var(--ink)" font-size="8.5" text-anchor="middle">[600, 1000)</text><path d="M358 63 H382" stroke="var(--accent)" stroke-width="1.6"/><path d="M376 59 L383 63 L376 67" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="386" y="34" width="80" height="58" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="426" y="59" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Embedding</text><text x="426" y="76" fill="var(--muted)" font-size="10" text-anchor="middle">编码为向量</text><path d="M468 63 H490" stroke="var(--accent)" stroke-width="1.6"/><path d="M484 59 L491 63 L484 67" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="494" y="34" width="90" height="58" rx="7" fill="var(--accent)"/><text x="539" y="58" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">知识库</text><text x="539" y="75" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">文本+向量+权限</text><line x1="16" y1="112" x2="584" y2="112" stroke="var(--line)" stroke-dasharray="3 3"/><text x="16" y="132" fill="var(--accent)" font-size="12" font-weight="700">2）在线推理：只取相关 Top-k 片段，拼装进提示再生成</text><rect x="16" y="146" width="96" height="48" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="64" y="168" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">用户问题</text><text x="64" y="184" fill="var(--muted)" font-size="9.5" text-anchor="middle">Query</text><path d="M114 170 H142" stroke="var(--accent)" stroke-width="1.6"/><path d="M136 166 L143 170 L136 174" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="146" y="146" width="128" height="48" rx="7" fill="var(--selected)" stroke="var(--accent)"/><text x="210" y="168" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">检索 + 权限过滤</text><text x="210" y="184" fill="var(--muted)" font-size="9.5" text-anchor="middle">从库里挑出相关块</text><path d="M276 170 H304" stroke="var(--accent)" stroke-width="1.6"/><path d="M298 166 L305 170 L298 174" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="308" y="146" width="136" height="48" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="376" y="168" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">增强提示（Augment）</text><text x="376" y="184" fill="var(--muted)" font-size="9.5" text-anchor="middle">问题 ＋ 证据片段</text><path d="M446 170 H474" stroke="var(--accent)" stroke-width="1.6"/><path d="M468 166 L475 170 L468 174" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="478" y="146" width="106" height="48" rx="7" fill="var(--accent)"/><text x="531" y="168" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">LLM 生成回答</text><text x="531" y="184" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">带来源引用</text><text x="300" y="214" fill="var(--muted)" font-size="10" text-anchor="middle">检索出的片段同样计入输入 token 成本；权限过滤必须在检索与重排阶段就生效</text></svg></div>
<p class="l6-figure-caption">图 1 · RAG 离线建库（含重叠切块）与在线检索增强生成流程（教学示意，对应 PDF 第 17–25 页）。</p>

建库时除了存文本和向量，还要把<strong>元数据（Metadata）</strong>一并存好：文档 ID、版本号、页码/段落号、更新时间和访问权限。**权限检查绝不能拖到最后展示界面才做**——检索和重排阶段就必须先筛掉无权查看的文档，避免敏感内容进入模型上下文或日志。

## 4. Chunk 大小与 Overlap（重叠）怎么选？

切块是 RAG 效果好坏的第一道关口：

- **切太小**：一句话被截成半截，丢失主语和上下文，模型看不懂。
- **切太大**：一块里混进好几个无关主题，检索向量被稀释，放进提示也浪费钱。
- **为什么要有 Overlap（重叠）？** 课堂上同学问过这个问题：如果恰好一刀切在关键句子的正中间，前半句和后半句被拆散在不同块里，两块可能都搜不到！留一点重叠，就能提高完整语义被留在至少一块里的机会。

手算一个教学例子：一篇 `1000` token 的文档，设定块长 `400`、重叠 `100`（所以每步前进 `300`），采用覆盖到末尾即停的规则：

- 切出 3 块：`[0, 400)`、`[300, 700)`、`[600, 1000)`。
- 总存储为 `400 + 400 + 400 = 1200` token；对比无重叠的 3 块（总 `1000` token），多出的 `200` token 正好来自两处 `100` 的交叠。

工程上常见按固定长度切、按标题/段落切或结构感知切块；重叠会增大索引体积并可能召回重复内容（需要去重）。课件提到的“约 10% 重叠”是经验起点，不是放之四海而皆准的最优值。

## 5. 向量矩阵的形状与存储预算

如果知识库有 `N` 个 chunk、每个向量 `d` 维，全部文档向量拼成矩阵 `E`（形状 `N × d`），用户问题编码成 `d` 维向量 `q`。用内积 `E q` 一次就能算出问题和全部 `N` 个块的相似度得分（余弦相似度再各自除以向量范数即可）。

算一笔直观的存储账：设 `N = 10,000` 个块、`d = 768` 维、用 FP32（每元素 `4` bytes）存储：

```text
纯向量数组 = 10,000 × 768 × 4 = 30,720,000 bytes = 30.72 MB ≈ 29.30 MiB
```

注意这还没算原文文本、向量索引结构（如 HNSW）、权限元数据和数据库开销。也要澄清一个常见误区：**向量维度更大，不必然检索效果更好**——编码模型本身的质量、训练目标、语种和切块方式往往影响更大。并且**查询和文档必须共用兼容的嵌入空间**（绝不是“维度数恰好一样就行”），换了嵌入模型通常需要重建整个向量索引。

## 6. 知识库更新后，回答会立刻变吗？

业务文档每天都在改，建库不是一锤子买卖：更新文档时必须同步处理旧 chunk 的删除、版本替换与索引刷新。模型看到的是“本次检索实际拉回来的版本”，**数据库里有新文件不等于每次请求都已经读到它**。

另外，后面要讲的 HyDE 等检索技巧会用模型生成“假想文档”来辅助搜索——千万别把假想文本当真实证据，下一篇会专门区分“检索桥梁”和“真实来源”。

## 理解检查

<details><summary>使用 RAG 需要重新预训练大模型吗？</summary><p>不需要。典型 RAG 更新的是外部知识库和每次请求的提示上下文，不改生成模型的权重；当然也可以单独微调检索器，但这不是 RAG 定义的必需条件。</p></details>
<details><summary>向量知识库越建越大，是不是意味着模型每次回答都要把整个库读一遍？</summary><p>不是。每次请求只先用高效检索从库里筛出少量候选（如几十或上百个），再挑最相关的少数几个片段塞进生成模型的上下文。</p></details>

来源：PDF 第 9–25 页；开卷考试类比、切块与向量内存算例及流程图为教学补充，权限与版本管理为工程补充。
