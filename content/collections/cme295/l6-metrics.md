---
slug: l6-metrics
title: 检索评估：Precision、Recall、RR 与 NDCG
collection: cme295
lecture: 6
description: 用位置折扣柱状图和二值排序手算，直观分清只看数量的 P/R 与看排名的 RR/NDCG，以及为何代码检索常用 grep。
order: 40
kind: lesson
status: published
tags: [Precision, Recall, RR, NDCG]
---

## 1. 先有“标准答案”，再给检索系统打分

PDF 第 41–48 页。要客观评价检索系统到底变好了还是变差了，先得有一份标注好“针对这个问题，库里哪几块真的相关”的测试集。

也要先划清一条边界：**“文档相关”不等于“最终回答一定正确”**——相关片段可能只是背景之一、不足以回答问题，而且人工标注漏标也会扭曲分数。

设全库真正相关的文档共有 `R` 篇，系统返回前 `k` 篇，第 `i` 名（从 `1` 开始数）的相关性标签 `rel_i ∈ {0, 1}`。本页与课件一致，采用二值增益。

## 2. Precision@k 与 Recall@k：只数“对了几篇”，不管排第几

```text
Precision@k = 前 k 篇里的相关数 / k        （拿回来的里面，有多少真的有用？）
Recall@k    = 前 k 篇里的相关数 / 全库相关数 R （该找到的里面，一共捞回来多少？）
```

这两个指标直觉很清晰：调大 `k`（多捞几篇），Recall 通常会上升，但混进来的无关文档也可能增多，Precision 未必提高。它们的共同盲区是**不区分排名先后**——把好文档排第 1 名还是排第 3 名，P 和 R 完全看不出差别！

## 3. RR@k 与 MRR@k：只盯“第一个对的排第几”

**RR@k（Reciprocal Rank，倒数排名）** 问的是：“用户从上往下扫，**第一个**相关文档排在第几位？”排第 1 得 `1`，排第 2 得 `1/2 = 0.5`，排第 3 得 `1/3`，前 `k` 里完全没命中则得 `0`。

把很多条查询各自的 RR 取平均，才叫 **MRR@k（Mean Reciprocal Rank）**——别把单条查询的 RR 直接喊成 MRR。注意 RR 的局限：只要第 1 名碰巧相关，哪怕后面全漏掉了，RR 也拿满分 `1`，因此需要多条证据拼凑答案的任务不能只看 RR。

## 4. DCG@k 与 NDCG@k：既数数量，又给“排前面”更高权重

如果既想奖励找得全，又想奖励把相关文档排在越靠前的位置，就要请出检索界最常用的 **NDCG@k（Normalized Discounted Cumulative Gain）**：

```text
DCG@k  = Σ_{i=1}^k rel_i / log₂(i + 1)
IDCG@k = 把真实相关文档全排到最前面时的理想 DCG
NDCG@k = DCG@k / IDCG@k
```

把公式里的“位置折扣 `1 / log₂(i + 1)`”算出来就立刻亲切了：
- **第 1 名**不打折，权重 `1 / log₂(2) = 1.00000`
- **第 2 名**打折，权重 `1 / log₂(3) ≈ 0.63093`
- **第 3 名**继续打折，权重 `1 / log₂(4) = 0.50000`

因为 `DCG` 本身不落在 `[0, 1]` 之间，除以理想满分 `IDCG@k` 做归一化后，分数就稳稳落在 `[0, 1]`，越接近 `1` 越好。**千万注意一个高频踩坑点**：计算 `IDCG@k` 时，理想相关篇数必须来自**全库真值 `R`**（最多取 `min(R, k)` 篇排前面），绝不能只拿“当前已经捞回来的那几篇”重新排序当满分——否则漏检就被藏起来了！

另外，多级相关性（如 0/1/2/3 分）常用 `2^rel − 1` 增益，不要和本页二值公式混用；当全库真值 `R = 0` 时，Recall 和 NDCG 分母为 0，系统须显式约定跳过或记 0（本页实验记 0，不当满分）。

## 5. 一图看懂：同样找到 2 篇，位置不同分数差多少？

设全库共有 `R = 3` 篇相关文档，取前 `k = 3` 篇（所以理想满分 `IDCG@3 = 1 + 0.63093 + 0.5 = 2.13093`）。对比重排前后的两个结果：

<div class="l6-figure-scroll"><svg viewBox="0 0 600 215" role="img" aria-label="排序 A [0, 1, 1] 与排序 B [1, 1, 0] 的位置折扣对比：第 1/2/3 位权重为 1.000、0.631、0.500；两者 P 和 R 均为 2/3，但排序 B 把相关项移到第 1 位后 RR 从 0.500 升至 1.000，NDCG 从 0.53072 升至 0.76536" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">全库 R = 3、k = 3（IDCG = 2.13093）：P/R 相同，为何位置分大不相同？</text><text x="150" y="44" fill="var(--muted)" font-size="11" font-weight="700" text-anchor="middle">排序 A：[0, 1, 1]（先无关后相关）</text><rect x="18" y="56" width="84" height="58" rx="6" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="60" y="76" fill="var(--muted)" font-size="9.5" text-anchor="middle">第 1 位 (×1.00)</text><text x="60" y="96" fill="var(--muted)" font-size="11" font-weight="700" text-anchor="middle">0（漏）</text><rect x="108" y="56" width="84" height="58" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="150" y="76" fill="var(--accent)" font-size="9.5" text-anchor="middle">第 2 位 (×0.631)</text><text x="150" y="96" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">1（+0.631）</text><rect x="198" y="56" width="84" height="58" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="240" y="76" fill="var(--accent)" font-size="9.5" text-anchor="middle">第 3 位 (×0.500)</text><text x="240" y="96" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">1（+0.500）</text><text x="150" y="136" fill="var(--ink)" font-size="10.5" text-anchor="middle">P = 2/3 ｜ R = 2/3 ｜ RR = 0.50</text><text x="150" y="156" fill="var(--muted)" font-size="10.5" text-anchor="middle">DCG = 1.13093 → NDCG ≈ 0.53072</text><line x1="300" y1="36" x2="300" y2="174" stroke="var(--line)" stroke-dasharray="3 3"/><text x="450" y="44" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">排序 B：[1, 1, 0]（重排前移）</text><rect x="318" y="56" width="84" height="58" rx="6" fill="var(--accent)"/><text x="360" y="76" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">第 1 位 (×1.00)</text><text x="360" y="96" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">1（+1.000）</text><rect x="408" y="56" width="84" height="58" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="450" y="76" fill="var(--accent)" font-size="9.5" text-anchor="middle">第 2 位 (×0.631)</text><text x="450" y="96" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">1（+0.631）</text><rect x="498" y="56" width="84" height="58" rx="6" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="540" y="76" fill="var(--muted)" font-size="9.5" text-anchor="middle">第 3 位 (×0.500)</text><text x="540" y="96" fill="var(--muted)" font-size="11" font-weight="700" text-anchor="middle">0</text><text x="450" y="136" fill="var(--ink)" font-size="10.5" text-anchor="middle">P = 2/3 ｜ R = 2/3 ｜ RR = 1.00</text><text x="450" y="156" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">DCG = 1.63093 → NDCG ≈ 0.76536</text><text x="300" y="196" fill="var(--muted)" font-size="10" text-anchor="middle">重排把命中项推到第 1 位大幅拉高 RR 与 NDCG，但仍没找回第 3 篇相关文档，因此 Recall 停在 2/3</text></svg></div>
<p class="l6-figure-caption">图 1 · 位置折扣直观对比：排序 A `[0, 1, 1]` vs 排序 B `[1, 1, 0]` 的 DCG、NDCG 与 RR 变化（教学示意，对应 PDF 第 44–48 页）。</p>

在下面实验里切换“先无关后相关”“相关项前移”和“全命中”，亲自核对每一项指标：

<!-- lab:l6-metrics -->

- **排序 A `[0, 1, 1]`**：`P = 2/3`、`R = 2/3`、`RR = 1/2`；`DCG = 0.63093 + 0.5 = 1.13093`，`NDCG ≈ 0.53072`。
- **排序 B `[1, 1, 0]`**：`P` 与 `R` 仍是 `2/3`，但 `RR = 1`；`DCG = 1 + 0.63093 = 1.63093`，`NDCG ≈ 0.76536`。

所以汇报检索效果时，需要**多指标并列**，才能一眼分辨“是没找全，还是找对了但排太靠后”。

## 6. 分层评估，以及为什么代码检索偏爱 grep

做完整 RAG 系统评测，要把各层分开验收：**候选召回 Recall**、**最终重排 NDCG/RR**、**生成忠实性与引用准确性**、以及**端到端任务成功与成本延迟**。一定要留出固定测试集，切忌反复拿着同一批样例调完提示就宣称泛化良好。

PDF 第 49 页特别点出了**代码检索的特殊性**：写代码时往往要找精确的函数名、错误码或路径，此时语义相近反而容易帮倒忙，用 **`grep`（Global Regular Expression Print）** 或符号索引做精确/正则匹配既快又准。不过也不要把话说太满——“代码只需 grep”并不全面，遇到跨文件调用链影响分析时，AST、调用图、依赖图和语义检索仍能互补；搜到一处函数定义，也不等于已经理清所有调用点的影响。

## 理解检查

<details><summary>RR = 1 能不能说明回答所需的所有证据都已经找齐了？</summary><p>不能。RR = 1 只说明排在第 1 位的结果是相关的，后面仍可能漏掉其他必需的证据文档。</p></details>
<details><summary>算 IDCG 时，直接把当前 top 3 里捞回来的 2 篇相关文档排到最前当满分，为什么不对？</summary><p>因为全库真正相关的有 3 篇，理想的 top 3 应该全部相关（IDCG = 2.13093）。只用已捞回的 2 篇算理想值会把漏检的惩罚藏起来，虚高 NDCG。</p></details>

来源：PDF 第 41–49 页；二值排序手算、位置折扣图与空真值约定为教学补充。
