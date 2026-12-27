---
slug: l6-retrieval
title: 检索与重排：先尽量找到，再仔细比较
collection: cme295
lecture: 6
description: 用“撒大网初筛 + 放大镜精挑”类比与 Bi-encoder/Cross-encoder 对比示意图，讲清语义搜索、BM25、混合检索、HyDE 与 Contextual Retrieval。
order: 30
kind: lesson
status: published
tags: [Retrieval, BM25, HyDE, Reranking]
---

## 1. 为什么检索要拆成“初筛 + 重排”两步？

PDF 第 26–40 页。想象你要从 100 万份档案里找 3 份最关键的证据：如果拿最精细、最耗时的模型把 100 万份逐篇精读一遍，速度根本吃不消；但如果只靠粗糙快搜直接取前 3 篇，又很容易把真正沾边的证据排错顺序。

于是工业界普遍采用两阶段流水线：

1. **第一步：候选检索（Candidate Retrieval / 粗排）**——像“撒大网捞鱼”，面向百万级文档追求**快、尽量不漏掉（高召回 Recall）**，先捞出约 100 条候选。
2. **第二步：重排（Reranking / 精排）**——像“拿放大镜精挑细选”，只对这 100 条候选动用更细致、更贵的模型逐一打分，把最准的排到最前面（高精确度 Precision）。

注意一条硬边界：如果第一步把真正相关的文档漏掉了，第二步再强的重排模型也**凭空变不出来**。“召回优先、精度优先”是两步的分工目标，不代表第一步没有排序、也不代表第二步绝不影响召回指标。

## 2. Bi-encoder 与语义相似度（为什么快，又为何会认错？）

第一阶段做语义搜索最常用 **Bi-encoder（双塔编码器）**：把“用户问题”和“每个文档块”**分开独立**送进编码器，各自变成一个固定长度的向量，然后算余弦相似度。

为什么它快？因为全部文档块的向量都可以**离线提前算好存进向量数据库**！线上来一个新问题，只需要编码这 1 个问题，再通过近似最近邻（ANN）算法毫秒级扫完百万向量。两个塔可以共享同一套编码器权重，也可以是兼容的双塔，不必是两个完全无关的模型。

用人工构造的二维向量直观算一下余弦相似度：

```text
cos(q, d) = (qᵀ d) / (||q|| · ||d||)
q = [1, 0]，d₁ = [0.8, 0.6] → cos = 0.8（方向接近）
d₂ = [0, 1]                 → cos = 0  （正交无关）
```

（零向量的余弦无定义，工程实现须单独防御。）

但纯语义搜索有个经典痛点：**语义听起来像，不代表能回答你的问题！** 课件举了问 “Where is Cuddly?”（Cuddly 在哪儿）的例子：语义向量可能因为 “Cuddly” 和 “Huggy” 词义相近而捞回 “Huggy likes to work downstairs”，或者因为句式都是 “Where is ...?” 而捞回 “Where is Paris located?”——精准的人名、专有名词反而不如字面匹配稳。此外，ANN 索引本身也会引入近似误差，需要单独评测。

## 3. BM25 与混合检索（Hybrid Search）

针对人名、产品型号、报错码和术语，字面关键词算法 **BM25** 非常拿手。它不是傻傻地数“出现了几个相同词”，而是综合了三件事：**词频饱和**（同一个词出现 20 次不会比出现 2 次重要 10 倍）、**逆文档频率 IDF**（越稀有的词越值钱）和**文档长度归一化**（防止长文章靠字数占便宜）。

常见的单词项得分形式如下（补充公式，不同实现 IDF 口径略有差异）：

```text
IDF(t) × tf(t, d) · (k₁ + 1)
       / [ tf(t, d) + k₁ · (1 − b + b · |d| / avgdl) ]
```

其中 `tf` 是词频，`|d|` 是文档长度，`avgdl` 是平均文档长度。代入典型参数 `k₁ = 1.2`、`b = 0.75`、文档恰好等于平均长度、`tf = 2`、`IDF = 1`，该项得分为 **`1.375`**。注意 BM25 得分**不是概率**，数值尺度与余弦相似度完全不同，**不能不经校准直接把两个原始分相加**！

因此实践里流行 **混合检索（Hybrid Search）**——把语义搜索和 BM25 的<strong>排名（Rank）</strong>融合起来，例如常用的倒数排名融合 **RRF**：

```text
score(d) = Σ_j 1 / (c + rank_j(d))
```

`c` 是平滑常数、`rank` 从 1 开始计，没进某路排名的文档贡献 0。混合检索常比单路更稳，但融合权重与常数仍需在真实测试集上验证，不保证每次必胜单路。

## 4. HyDE 与查询改写：把“问句”变成像“答案”的样子

很多时候，用户问的是一个简短问句（“Where is Cuddly?”），而知识库里存的是陈述句（“Cuddly spends most days surrounded by books”），两者在向量空间里天然隔着一层“文体差距”。

**HyDE（Hypothetical Document Embeddings，假想文档嵌入）** 的思路很有趣：先让 LLM 凭猜测写一段“长得像答案的假想文档”（比如 “Cuddly is in ...”），再拿这段假想文档的向量去搜真实知识库！因为陈述句和陈述句长得更像，往往更容易撞上真实文档。

但有一条红线绝对不能踩：**假想文档只是找资料的桥梁，绝不是真实证据！** 最终回答必须严格依据后面搜出来的真实文档，否则模型瞎编的假设就会变成“事实”。遇到一句里夹杂多个子问题的复杂查询，还可以先做**查询拆解/改写**，但要防改写把用户原意改歪。

## 5. Contextual Retrieval（给孤立切块补上“前情提要”）

切块之后，经常出现这种让人一头雾水的孤立片段：“他在春天搬到了这里。”——“他”是谁？“这里”是哪儿？光看这一小块，向量和关键词都抓瞎。

**Contextual Retrieval** 的做法是在离线建库时，把整篇原文和这个小块一起发给 LLM，请它为该块生成一两句简短背景（例如“本文描述玩具熊 Cuddly 在春季搬家后的住处”），拼在块前再做向量和 BM25 索引。同一篇文档要反复处理几十个 chunk 时，把整篇原文放在提示最前面，还能顺便吃满前缀 Prompt Caching 的低价折扣！

注意边界：生成的背景必须校验，写错实体反而会污染索引；且应清晰区分“原文”与“生成背景”。

## 6. Cross-encoder 如何精排？（为什么准，又为什么慢？）

经过第一步捞出约 100 个候选后，第二步登场的是 **Cross-encoder（交叉编码器）**。看下面的对比图，一秒就能分清它和 Bi-encoder 的根本差别：

<div class="l6-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="Bi-encoder 与 Cross-encoder 对比：左侧 Bi-encoder 将 Query 和 Chunk 分开编码再算余弦，Chunk 向量可预先缓存，适合百万级快搜；右侧 Cross-encoder 将 Query 和 Chunk 拼成一条序列送入共享编码器做全 token 交互，准确但不能预计算，只用于 Top-100 重排" style="width:100%;max-width:600px"><text x="142" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">粗排：Bi-encoder（分开编码）</text><rect x="24" y="36" width="102" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="75" y="56" fill="var(--ink)" font-size="10.5" font-weight="600" text-anchor="middle">Query（在线）</text><rect x="158" y="36" width="102" height="32" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="209" y="56" fill="var(--accent)" font-size="10.5" font-weight="600" text-anchor="middle">Chunk（可预存）</text><path d="M75 68 V88 M209 68 V88" stroke="var(--diagram-arrow)" stroke-width="1.5"/><rect x="24" y="90" width="102" height="30" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="75" y="109" fill="var(--ink)" font-size="10" text-anchor="middle">Encoder → q</text><rect x="158" y="90" width="102" height="30" rx="6" fill="var(--card)" stroke="var(--accent)"/><text x="209" y="109" fill="var(--ink)" font-size="10" text-anchor="middle">Encoder → d</text><path d="M75 120 L122 146 M209 120 L162 146" stroke="var(--accent)" stroke-width="1.5"/><rect x="92" y="146" width="100" height="30" rx="6" fill="var(--accent)"/><text x="142" y="165" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">cos(q, d) 得分</text><text x="142" y="198" fill="var(--muted)" font-size="9.5" text-anchor="middle">极快（离线缓存百万向量）｜易丢词间细节</text><line x1="292" y1="22" x2="292" y2="206" stroke="var(--line)" stroke-dasharray="3 3"/><text x="448" y="20" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">精排：Cross-encoder（联合交互）</text><rect x="330" y="36" width="236" height="32" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="448" y="56" fill="var(--ink)" font-size="10.5" font-weight="600" text-anchor="middle">[CLS] Query [SEP] Chunk（拼在一起）</text><path d="M448 68 V88" stroke="var(--accent)" stroke-width="1.6"/><path d="M443 83 L448 89 L453 83" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="330" y="90" width="236" height="36" rx="7" fill="var(--soft)" stroke="var(--accent)" stroke-width="1.4"/><text x="448" y="107" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">共享双向 Encoder（全 token 互相看）</text><text x="448" y="120" fill="var(--muted)" font-size="9" text-anchor="middle">分辨“红围巾蓝袜子” vs “蓝围巾红袜子”</text><path d="M448 126 V144" stroke="var(--accent)" stroke-width="1.6"/><path d="M443 139 L448 145 L453 139" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="380" y="146" width="136" height="30" rx="6" fill="var(--accent)"/><text x="448" y="165" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">CLS 投影 → 相关性分 s</text><text x="448" y="198" fill="var(--muted)" font-size="9.5" text-anchor="middle">精准（细粒度交互）｜无法离线预存，只排 Top-100</text></svg></div>
<p class="l6-figure-caption">图 1 · Bi-encoder 粗排召回 vs Cross-encoder 精排重排结构对比（教学重绘，对应 PDF 第 29、39–40 页）。</p>

课堂上举了一个非常传神的例子：你想找<strong>“戴红围巾、穿蓝袜子的小熊”</strong>，文档里写着“戴蓝围巾、穿红袜子的小熊”。如果分开压缩成两个单向量（Bi-encoder），两句话包含一模一样的词，向量非常接近；而 Cross-encoder 把 `[CLS] Query [SEP] Chunk` 拼成一条序列送进双向编码器，让“红”直接和“围巾”在注意力里核对，立刻就能把两者精准拆开！

看一眼维度：拼接序列长度 `L`、隐藏维 `d`，编码输出 `H` 为 `L × d`；取出 `[CLS]` 位置向量 `h`（`d` 维），经过线性头 `w`（`d` 维）得标量 `s = wᵀ h + b`（再经 sigmoid 可映射到 0–1，但未必校准为真实概率）。正因为每次打分都要把新 Query 和候选 Chunk 现场拼起来过一遍网络，**Cross-encoder 不能像向量库一样离线预计算**，因此只适合拿来精排第一步筛出来的几十到上百条候选。（BERT 式是课件经典例子，业界也常用 LLM 做重排。）

## 理解检查

<details><summary>如果第一步候选检索完全漏掉了正确文档，第二步换再强的 Cross-encoder 重排能补救吗？</summary><p>通常不能。重排只能在已捞出的候选集里调整顺序；漏检必须回到第一步排查召回策略、切块、混合检索或查询改写。</p></details>
<details><summary>HyDE 生成的假想文档写着“Cuddly 在厨房”，回答用户时可以直接把它当证据引用吗？</summary><p>绝对不能。HyDE 产物只是用来缩短问句与文档向量距离的搜索桥梁，最终回答必须依据之后从真实知识库检索出的证据。</p></details>

来源：PDF 第 26–40 页；余弦、BM25、RRF、Bi/Cross 对比图与重排维度为教学展开，非已测试检索服务。
