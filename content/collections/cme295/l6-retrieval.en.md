---
slug: l6-retrieval
title: "Retrieval and reranking: find broadly first, compare carefully after"
collection: cme295
lecture: 6
lang: en
description: "Use a wide-net vs magnifying-glass analogy and a bi-encoder vs cross-encoder diagram to compare semantic search, BM25, hybrid fusion, HyDE and contextual retrieval."
order: 30
kind: lesson
status: published
tags: [Retrieval, BM25, HyDE, Reranking]
---

## 1. Why split retrieval into two stages?

PDF pages 26–40. Imagine searching 1 million files for 3 critical pieces of evidence: running your slowest, finest model over all 1 million files is far too slow, while trusting a rough fast scan for the final top 3 easily scrambles the ranking.

Production systems therefore use a two-stage pipeline:

1. **Stage 1: Candidate retrieval (wide net)** — fast search over millions of chunks aimed at **not missing relevant items (high recall)**, returning roughly 100 candidates.
2. **Stage 2: Reranking (magnifying glass)** — a finer, more expensive scorer inspects only those ~100 candidates to put the best evidence at the top (**high precision**).

One hard limit applies: if Stage 1 misses the right document completely, Stage 2 **cannot conjure it out of thin air**. “Recall first, precision second” states each stage’s design focus — Stage 1 still ranks, and Stage 2 can still affect recall at smaller cutoffs.

## 2. Bi-encoders and semantic similarity (fast, yet easy to fool)

Stage 1 semantic search typically uses a **bi-encoder**: query and chunk are encoded **separately** into fixed-length vectors and compared with cosine similarity.

Why is it fast? Every chunk’s vector can be **precomputed offline and stored in a vector database**! At query time you encode just the 1 query and scan millions of vectors in milliseconds via approximate nearest-neighbour (ANN) search. The two towers may share weights or be compatible encoders; they need not be completely separate networks.

Quick 2D teaching check of cosine similarity:

```text
cos(q, d) = (qᵀ d) / (||q|| · ||d||)
q = [1, 0],  d₁ = [0.8, 0.6] → cos = 0.8 (aligned)
d₂ = [0, 1]                  → cos = 0   (orthogonal)
```

(Cosine of a zero vector is undefined and must be guarded explicitly.)

Yet pure semantic similarity has a classic blind spot: **sounding similar is not answering the question!** Asking “Where is Cuddly?” can wrongly pull “Huggy likes to work downstairs” (cuddle ≈ hug) or “Where is Paris located?” (similar question shape). Exact names and identifiers often need lexical matching, and ANN search adds its own approximation error that must be measured separately.

## 3. BM25 and hybrid search

For entity names, product IDs, error codes and exact terms, **BM25** shines. Rather than naively counting shared words, it blends **term-frequency saturation** (repeating a word 20× is not 10× more important than 2×), **inverse document frequency (IDF)** (rare words weigh more), and **document-length normalisation** (long docs do not win merely by length).

A common single-term form (supplementary; IDF conventions vary):

```text
IDF(t) × tf(t, d) · (k₁ + 1)
       / [ tf(t, d) + k₁ · (1 − b + b · |d| / avgdl) ]
```

With `k₁ = 1.2`, `b = 0.75`, document length equal to `avgdl`, `tf = 2` and `IDF = 1`, this term equals **`1.375`**. BM25 is **not a probability** and sits on a completely different scale from cosine similarity — **never add raw BM25 and raw cosine scores without calibration!**

Practice therefore favours **hybrid search**, merging **ranks** from semantic and BM25 search — for example via Reciprocal Rank Fusion (**RRF**):

```text
score(d) = Σ_j 1 / (c + rank_j(d))
```

where `c` is a smoothing constant, ranks start at 1, and absent documents add 0. Hybrid search often beats either alone, though fusion settings must still be tested on real data.

## 4. HyDE and query rewriting: bridging questions and statements

Users usually ask short questions (“Where is Cuddly?”), while documents contain declarative statements (“Cuddly spends most days surrounded by books”), creating a natural gap in embedding space.

**HyDE (Hypothetical Document Embeddings)** prompts an LLM to draft a plausible “fake answer passage” (“Cuddly is in …”), then searches the real store with that passage’s vector so statement matches statement.

Never cross this red line: **a hypothetical document is a search bridge, never source evidence!** The final answer must rest strictly on the real chunks retrieved afterwards. Multi-part queries can also be split into sub-queries, provided rewriting does not silently alter user intent.

## 5. Contextual retrieval: adding brief context to isolated chunks

After chunking, an isolated excerpt like “he moved here in spring” loses who “he” is and where “here” refers to — blinding both vectors and keyword search.

**Contextual retrieval** prompts an LLM offline with the whole document plus one chunk to generate a short framing sentence (e.g. “this describes Cuddly moving in spring”), prepends it before embedding and BM25 indexing. Placing the whole document first across many chunks of the same file can also leverage prefix prompt caching!

Boundary: generated context must be validated so wrong entities do not poison the index, and original text should stay distinguishable from generated context.

## 6. How does a cross-encoder rerank? (Accurate, yet slower)

Once Stage 1 yields ~100 candidates, Stage 2 runs a **cross-encoder**. One glance at the diagram below separates it from a bi-encoder:

<div class="l6-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="Bi-encoder vs cross-encoder: left encodes query and chunk separately so chunk vectors can be precomputed across millions; right concatenates query and chunk into one shared bidirectional encoder for full token interaction, accurate yet only practical on top-100 reranking" style="width:100%;max-width:600px"><text x="142" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Stage 1: Bi-encoder (separate)</text><rect x="24" y="36" width="102" height="32" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="75" y="56" fill="var(--ink)" font-size="10.5" font-weight="600" text-anchor="middle">Query (online)</text><rect x="158" y="36" width="102" height="32" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="209" y="56" fill="var(--accent)" font-size="10.5" font-weight="600" text-anchor="middle">Chunk (cached)</text><path d="M75 68 V88 M209 68 V88" stroke="var(--diagram-arrow)" stroke-width="1.5"/><rect x="24" y="90" width="102" height="30" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="75" y="109" fill="var(--ink)" font-size="10" text-anchor="middle">Encoder → q</text><rect x="158" y="90" width="102" height="30" rx="6" fill="var(--card)" stroke="var(--accent)"/><text x="209" y="109" fill="var(--ink)" font-size="10" text-anchor="middle">Encoder → d</text><path d="M75 120 L122 146 M209 120 L162 146" stroke="var(--accent)" stroke-width="1.5"/><rect x="92" y="146" width="100" height="30" rx="6" fill="var(--accent)"/><text x="142" y="165" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">cos(q, d) score</text><text x="142" y="198" fill="var(--muted)" font-size="9.5" text-anchor="middle">Fast (precompute millions) | loses fine token ties</text><line x1="292" y1="22" x2="292" y2="206" stroke="var(--line)" stroke-dasharray="3 3"/><text x="448" y="20" fill="var(--accent)" font-size="12" font-weight="700" text-anchor="middle">Stage 2: Cross-encoder (joint)</text><rect x="330" y="36" width="236" height="32" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="448" y="56" fill="var(--ink)" font-size="10.5" font-weight="600" text-anchor="middle">[CLS] Query [SEP] Chunk (one sequence)</text><path d="M448 68 V88" stroke="var(--accent)" stroke-width="1.6"/><path d="M443 83 L448 89 L453 83" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="330" y="90" width="236" height="36" rx="7" fill="var(--soft)" stroke="var(--accent)" stroke-width="1.4"/><text x="448" y="107" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">Shared bidirectional encoder (full attention)</text><text x="448" y="120" fill="var(--muted)" font-size="9" text-anchor="middle">Separates “red scarf, blue socks” vs “blue scarf, red socks”</text><path d="M448 126 V144" stroke="var(--accent)" stroke-width="1.6"/><path d="M443 139 L448 145 L453 139" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="380" y="146" width="136" height="30" rx="6" fill="var(--accent)"/><text x="448" y="165" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">CLS head → relevance s</text><text x="448" y="198" fill="var(--muted)" font-size="9.5" text-anchor="middle">Accurate | cannot precompute, run on top-100 only</text></svg></div>
<p class="l6-figure-caption">Figure 1 · Bi-encoder candidate retrieval vs cross-encoder reranking (teaching redraw, PDF pages 29 and 39–40).</p>

The lecture gives a vivid example: searching for a teddy bear with a **“red scarf and blue socks”** vs a document describing “blue scarf and red socks”. Two separate embeddings contain the exact same words and look very similar; concatenating `[CLS] Query [SEP] Chunk` into one bidirectional encoder lets “red” attend directly to “scarf”, separating the two cleanly!

Shapes: with combined length `L` and hidden size `d`, output `H` is `L × d`; taking the `[CLS]` vector `h` (`d`-dim) and linear head `w` (`d`-dim) gives scalar `s = wᵀ h + b` (a sigmoid maps it to 0–1 without guaranteeing calibrated probability). Because scoring depends on the live query, **cross-encoders cannot precompute vectors offline**, limiting them to reranking the top tens or hundreds from Stage 1. (BERT-style encoders are the slide example; LLM rerankers also exist.)

## Check your understanding

<details><summary>If Stage 1 misses the right document completely, can a stronger cross-encoder reranker recover it?</summary><p>Usually not. Reranking only reorders the candidates already fetched; misses require fixing Stage 1 recall, chunking, hybrid retrieval or query rewriting.</p></details>
<details><summary>If HyDE writes “Cuddly is in the kitchen”, can you cite that directly as fact?</summary><p>No. HyDE output is only a retrieval bridge to narrow the query-to-document gap; real retrieved documents must verify the answer.</p></details>

Source: PDF pages 26–40; cosine, BM25, RRF, bi/cross comparison diagram and reranker shapes are teaching expansions, not a tested retrieval service.
