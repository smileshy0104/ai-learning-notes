---
slug: l6-metrics
title: "Retrieval evaluation: Precision, Recall, RR and NDCG"
collection: cme295
lecture: 6
lang: en
description: "Use a position-discount visual comparison and binary hand calculations to separate count-only P/R from rank-aware RR/NDCG, plus why code search favours grep."
order: 40
kind: lesson
status: published
tags: [Precision, Recall, RR, NDCG]
---

## 1. Ground truth first, scores second

PDF pages 41–48. Measuring whether retrieval improved requires a labelled evaluation set stating which chunks are truly relevant for each query.

Keep one boundary sharp: **document relevance is not the same as a correct final answer** — a relevant excerpt may still be insufficient, and incomplete ground-truth labels distort every metric.

Let the corpus contain `R` truly relevant documents, take the top `k` results, and let binary relevance at rank `i` (starting at `1`) be `rel_i ∈ {0, 1}`, matching the slides.

## 2. Precision@k and Recall@k: count hits, ignore rank order

```text
Precision@k = relevant items in top k / k      (how much of what came back is useful?)
Recall@k    = relevant items in top k / R      (how much of all true evidence was found?)
```

Raising `k` usually raises recall, though precision may drop as more noise slips in. Both share one blind spot: **they ignore rank order** — putting good chunks at rank 1 vs rank 3 produces the exact same P and R!

## 3. RR@k and MRR@k: only watch the first relevant hit

**RR@k (Reciprocal Rank)** asks: “Where does the **first** relevant chunk appear?” Rank 1 scores `1`, rank 2 scores `1/2 = 0.5`, rank 3 scores `1/3`, and no hit in top `k` scores `0`.

Averaging RR across many queries gives **MRR@k (Mean Reciprocal Rank)** — never call one query’s RR the MRR. Its blind spot: as soon as rank 1 is relevant, RR hits `1` even if every other needed document is missed, so multi-evidence tasks cannot rely on RR alone.

## 4. DCG@k and NDCG@k: reward both hits and top positions

To reward finding relevant chunks *and* placing them near the top, retrieval evaluation leans on **NDCG@k (Normalized Discounted Cumulative Gain)**:

```text
DCG@k  = Σ_{i=1}^k rel_i / log₂(i + 1)
IDCG@k = ideal DCG when truly relevant documents fill the top ranks
NDCG@k = DCG@k / IDCG@k
```

Evaluating the position discount `1 / log₂(i + 1)` makes it concrete:
- **Rank 1**: full weight `1 / log₂(2) = 1.00000`
- **Rank 2**: discounted to `1 / log₂(3) ≈ 0.63093`
- **Rank 3**: discounted further to `1 / log₂(4) = 0.50000`

Dividing by the ideal score `IDCG@k` normalises NDCG cleanly into `[0, 1]`. **Watch out for a frequent bug**: `IDCG@k` must use the **corpus ground-truth count `R`** (up to `min(R, k)` top slots), never just re-sorting the hits already retrieved — otherwise missed documents disappear from the denominator!

Graded relevance (e.g. 0/1/2/3) often uses `2^rel − 1` gains and must not be mixed with binary gain. When `R = 0`, both Recall and NDCG divide by 0; systems must explicitly choose skip or 0 (the lab here records 0, not full marks).

## 5. One figure: same 2 hits, very different rank scores

With `R = 3` and `k = 3` (`IDCG@3 = 1 + 0.63093 + 0.5 = 2.13093`), compare two rankings side by side:

<div class="l6-figure-scroll"><svg viewBox="0 0 600 215" role="img" aria-label="Position-discount comparison of Ranking A [0, 1, 1] vs Ranking B [1, 1, 0]: weights at ranks 1, 2, 3 are 1.000, 0.631, 0.500; both have P and R of 2/3, yet moving relevant items to rank 1 lifts RR from 0.500 to 1.000 and NDCG from 0.53072 to 0.76536" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">R = 3, k = 3 (IDCG = 2.13093): same P/R, very different position scores</text><text x="150" y="44" fill="var(--muted)" font-size="11" font-weight="700" text-anchor="middle">Ranking A: [0, 1, 1] (irrelevant first)</text><rect x="18" y="56" width="84" height="58" rx="6" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="60" y="76" fill="var(--muted)" font-size="9.5" text-anchor="middle">Rank 1 (×1.00)</text><text x="60" y="96" fill="var(--muted)" font-size="11" font-weight="700" text-anchor="middle">0 (miss)</text><rect x="108" y="56" width="84" height="58" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="150" y="76" fill="var(--accent)" font-size="9.5" text-anchor="middle">Rank 2 (×0.631)</text><text x="150" y="96" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">1 (+0.631)</text><rect x="198" y="56" width="84" height="58" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="240" y="76" fill="var(--accent)" font-size="9.5" text-anchor="middle">Rank 3 (×0.500)</text><text x="240" y="96" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">1 (+0.500)</text><text x="150" y="136" fill="var(--ink)" font-size="10.5" text-anchor="middle">P = 2/3 | R = 2/3 | RR = 0.50</text><text x="150" y="156" fill="var(--muted)" font-size="10.5" text-anchor="middle">DCG = 1.13093 → NDCG ≈ 0.53072</text><line x1="300" y1="36" x2="300" y2="174" stroke="var(--line)" stroke-dasharray="3 3"/><text x="450" y="44" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">Ranking B: [1, 1, 0] (reranked up)</text><rect x="318" y="56" width="84" height="58" rx="6" fill="var(--accent)"/><text x="360" y="76" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">Rank 1 (×1.00)</text><text x="360" y="96" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">1 (+1.000)</text><rect x="408" y="56" width="84" height="58" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="450" y="76" fill="var(--accent)" font-size="9.5" text-anchor="middle">Rank 2 (×0.631)</text><text x="450" y="96" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">1 (+0.631)</text><rect x="498" y="56" width="84" height="58" rx="6" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="540" y="76" fill="var(--muted)" font-size="9.5" text-anchor="middle">Rank 3 (×0.500)</text><text x="540" y="96" fill="var(--muted)" font-size="11" font-weight="700" text-anchor="middle">0</text><text x="450" y="136" fill="var(--ink)" font-size="10.5" text-anchor="middle">P = 2/3 | R = 2/3 | RR = 1.00</text><text x="450" y="156" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">DCG = 1.63093 → NDCG ≈ 0.76536</text><text x="300" y="196" fill="var(--muted)" font-size="10" text-anchor="middle">Reranking lifts RR and NDCG by moving hits to rank 1, while Recall stays 2/3 because the 3rd doc is still missing</text></svg></div>
<p class="l6-figure-caption">Figure 1 · Position-discount comparison of Ranking A `[0, 1, 1]` vs Ranking B `[1, 1, 0]` (teaching schematic, PDF pages 44–48).</p>

Toggle “irrelevant first”, “relevant moved up” and “all hits” in the lab below to check every number:

<!-- lab:l6-metrics -->

- **Ranking A `[0, 1, 1]`**: `P = 2/3`, `R = 2/3`, `RR = 1/2`; `DCG = 0.63093 + 0.5 = 1.13093`, `NDCG ≈ 0.53072`.
- **Ranking B `[1, 1, 0]`**: `P` and `R` remain `2/3`, while `RR = 1`; `DCG = 1 + 0.63093 = 1.63093`, `NDCG ≈ 0.76536`.

Reporting multiple metrics together immediately distinguishes missing evidence from poorly ordered evidence.

## 6. Evaluate in layers, and why code search loves grep

Evaluate a RAG system layer by layer: **candidate recall**, **final ranking (NDCG/RR)**, **generation faithfulness and citations**, and **end-to-end task success, cost and latency**. Keep a held-out test set instead of tuning prompts on the same examples and claiming generalisation.

PDF page 49 singles out **code search**: developers usually look for exact function names, error strings or paths, where **`grep` (Global Regular Expression Print)** or symbol indexes beat fuzzy semantic similarity in speed and precision. Still, “code only needs grep” goes too far: call graphs, ASTs, dependency graphs and semantic retrieval complement grep for impact analysis, and finding one definition does not automatically reveal every call site.

## Check your understanding

<details><summary>Does RR = 1 prove every required piece of evidence was found?</summary><p>No. RR = 1 only confirms rank 1 is relevant; other needed documents can still be missing.</p></details>
<details><summary>Why is it wrong to compute IDCG by re-sorting only the 2 relevant items currently in the top 3?</summary><p>Because the corpus contains 3 relevant items, so an ideal top 3 should be all relevant (IDCG = 2.13093). Using only what was found hides the miss and inflates NDCG.</p></details>

Source: PDF pages 41–49; binary hand calculations, position-discount diagram and empty-ground-truth convention are teaching additions.
