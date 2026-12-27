---
slug: l6-rag
title: "RAG and knowledge bases: bring only the needed material into context"
collection: cme295
lecture: 6
lang: en
description: "Use an open-book exam analogy and a RAG pipeline + overlap-chunking diagram to explain why we retrieve rather than stuff every document into the prompt."
order: 20
kind: lesson
status: published
tags: [RAG, Chunking, Embedding]
---

## 1. Why not dump every company document into the prompt?

PDF pages 10–20. When a model lacks fresh or private facts, the tempting shortcut is “paste everything into the prompt”. Reality hits three walls immediately:

1. **Finite context window**: even a `1 million`-token window cannot fit an entire company codebase, wiki and daily web updates.
2. **Irrelevant text distracts the model**: the slides cite the **Needle-in-a-Haystack** test — hiding a fact at varying depths inside longer and longer prompts shows retrieval accuracy dropping in long inputs. (One historical chart does not prove every task or newer model degrades identically, yet keeping junk out of context remains essential.)
3. **You pay per input token**: every irrelevant page increases both your bill and time to first token (TTFT).

That motivates **RAG (Retrieval-Augmented Generation)**. Picture an **open-book exam**: index your textbooks beforehand (knowledge base), look up **only the 3 most relevant pages (Retrieve)** when a question arrives, put the question plus those 3 pages on the desk (Augment), and write the answer (Generate). RAG updates the external knowledge base and this request’s prompt — **normally without changing model weights**.

## 2. One complete RAG run

<div class="flow"><span class="chip">user question</span><span class="arrow">→ retrieve evidence →</span><span class="chip">question + excerpts</span><span class="arrow">→ generate →</span><span class="chip">answer with sources</span></div>

Take the course’s teaching example: the user asks “Where is Cuddly usually?”, and the retrieved text says “Cuddly spends most of its time around books”. A faithful answer states what the source says, rather than upgrading it to “it is definitely in a library right now”.

Keep one boundary front and centre: **retrieved material can itself be stale, wrong or laced with prompt injections.** RAG makes evidence available; it does not automatically make the answer faithful — distinguish direct statements, inferences and unknowns, and preserve source pointers.

## 3. How is a knowledge base built? (Offline indexing + online retrieval)

PDF pages 22–25 split the workflow in two: **offline chunking and embedding into a store, then online retrieval and prompt augmentation.**

<div class="l6-figure-scroll"><svg viewBox="0 0 600 225" role="img" aria-label="Two-stage RAG and overlap chunking: top shows offline indexing (1000-token doc cut into [0,400), [300,700), [600,1000) with 100 overlap, embedded into store); bottom shows online inference (query, permission-filtered retrieval, augmented prompt, LLM answer)" style="width:100%;max-width:600px"><text x="16" y="20" fill="var(--ink)" font-size="12" font-weight="700">1) Offline indexing: documents → overlapping chunks → vectors &amp; metadata</text><rect x="16" y="34" width="88" height="58" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="60" y="59" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Raw docs</text><text x="60" y="76" fill="var(--muted)" font-size="10" text-anchor="middle">e.g. 1000 tok</text><path d="M106 63 H130" stroke="var(--accent)" stroke-width="1.6"/><path d="M124 59 L131 63 L124 67" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="134" y="30" width="222" height="68" rx="8" fill="var(--card)" stroke="var(--accent)"/><text x="245" y="45" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">Chunking (size 400, overlap 100, stride 300)</text><rect x="144" y="52" width="86" height="14" rx="3" fill="var(--selected)" stroke="var(--accent)"/><text x="187" y="62" fill="var(--ink)" font-size="8.5" text-anchor="middle">[0, 400)</text><rect x="206" y="67" width="86" height="14" rx="3" fill="var(--selected)" stroke="var(--accent)"/><text x="249" y="77" fill="var(--ink)" font-size="8.5" text-anchor="middle">[300, 700)</text><rect x="264" y="82" width="82" height="14" rx="3" fill="var(--selected)" stroke="var(--accent)"/><text x="305" y="92" fill="var(--ink)" font-size="8.5" text-anchor="middle">[600, 1000)</text><path d="M358 63 H382" stroke="var(--accent)" stroke-width="1.6"/><path d="M376 59 L383 63 L376 67" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="386" y="34" width="80" height="58" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="426" y="59" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Embedding</text><text x="426" y="76" fill="var(--muted)" font-size="10" text-anchor="middle">To vectors</text><path d="M468 63 H490" stroke="var(--accent)" stroke-width="1.6"/><path d="M484 59 L491 63 L484 67" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="494" y="34" width="90" height="58" rx="7" fill="var(--accent)"/><text x="539" y="58" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">Store</text><text x="539" y="75" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">Text+vec+ACL</text><line x1="16" y1="112" x2="584" y2="112" stroke="var(--line)" stroke-dasharray="3 3"/><text x="16" y="132" fill="var(--accent)" font-size="12" font-weight="700">2) Online serving: retrieve only relevant Top-k chunks into the prompt</text><rect x="16" y="146" width="96" height="48" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="64" y="168" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">User query</text><text x="64" y="184" fill="var(--muted)" font-size="9.5" text-anchor="middle">Prompt</text><path d="M114 170 H142" stroke="var(--accent)" stroke-width="1.6"/><path d="M136 166 L143 170 L136 174" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="146" y="146" width="128" height="48" rx="7" fill="var(--selected)" stroke="var(--accent)"/><text x="210" y="168" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">Retrieve + ACL filter</text><text x="210" y="184" fill="var(--muted)" font-size="9.5" text-anchor="middle">Pick relevant chunks</text><path d="M276 170 H304" stroke="var(--accent)" stroke-width="1.6"/><path d="M298 166 L305 170 L298 174" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="308" y="146" width="136" height="48" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="376" y="168" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Augmented prompt</text><text x="376" y="184" fill="var(--muted)" font-size="9.5" text-anchor="middle">Query + evidence</text><path d="M446 170 H474" stroke="var(--accent)" stroke-width="1.6"/><path d="M468 166 L475 170 L468 174" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="478" y="146" width="106" height="48" rx="7" fill="var(--accent)"/><text x="531" y="168" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">LLM response</text><text x="531" y="184" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">With citations</text><text x="300" y="214" fill="var(--muted)" font-size="10" text-anchor="middle">Retrieved chunks still count towards input token bills; enforce access checks during retrieval &amp; reranking</text></svg></div>
<p class="l6-figure-caption">Figure 1 · Offline RAG indexing (with overlap chunking) and online retrieval-augmented generation (teaching schematic, PDF pages 17–25).</p>

Store **metadata** alongside text and vectors: document ID, version, page/section, update time and access permissions. **Never wait until final UI rendering to check permissions** — enforce access control during retrieval and reranking so unauthorised documents never enter the prompt or logs.

## 4. How should you choose chunk size and overlap?

Chunking is the first make-or-break knob in RAG:

- **Too small**: a sentence gets sliced in half without its subject or context.
- **Too large**: unrelated topics dilute the vector and bloat input token bills.
- **Why add overlap?** As asked in class, slicing right through a key sentence splits it across two chunks so neither may match well; overlapping keeps boundary facts intact in at least one chunk.

Hand check: a `1000`-token document with chunk size `400`, overlap `100` (stride `300`), stopping once the end is covered:

- Produces 3 chunks: `[0, 400)`, `[300, 700)`, `[600, 1000)`.
- Total stored tokens: `400 + 400 + 400 = 1200` tokens; compared with 3 non-overlapping chunks (`1000` tokens), the extra `200` tokens come from two `100`-token overlaps.

Fixed-length, sentence/heading-based and structure-aware chunking trade off differently; overlap grows the index and can return duplicate evidence (needing deduplication). The slides’ “about 10% overlap” is a rule of thumb, not a universal optimum.

## 5. Embedding matrix shape and storage budget

With `N` chunks of dimension `d`, document vectors form matrix `E` (`N × d`) and the query vector `q` has length `d`. The dot product `E q` scores all `N` chunks at once (dividing by vector norms gives cosine similarity).

Quick storage calculation: `N = 10,000` chunks, `d = 768`, FP32 (`4` bytes per float):

```text
raw vector array = 10,000 × 768 × 4 = 30,720,000 bytes = 30.72 MB ≈ 29.30 MiB
```

That excludes raw text, vector index structures (e.g. HNSW), permission metadata and database overhead. Avoid one common myth: **higher embedding dimension does not automatically beat lower dimension** — model quality, training objective, language coverage and chunking matter far more. Queries and documents must also live in a **compatible embedding space** (“same dimension” is not enough), so changing embedding models usually requires rebuilding the index.

## 6. How do document updates affect answers?

Documents evolve constantly, so updating a knowledge base must track stale chunk deletion, version replacement and index refresh. The model only sees whichever version retrieval returned — **“the database has a new file” does not guarantee every request sees it yet**.

Later techniques such as HyDE generate hypothetical text to help search; never treat generated hypotheses as real evidence — the next page keeps retrieval bridges strictly separate from real sources.

## Check your understanding

<details><summary>Does using RAG require pretraining the LLM again?</summary><p>No. Typical RAG updates the external knowledge base and per-request prompt context without modifying generator weights; retrievers can be fine-tuned separately, though that is not required by the RAG definition.</p></details>
<details><summary>As the vector store grows larger, does the model read the entire store on every query?</summary><p>No. Fast retrieval narrows the store down to a small candidate set (tens or hundreds), and only the top few excerpts enter the generator’s context window.</p></details>

Source: PDF pages 9–25; the open-book analogy, chunking/vector calculations and workflow diagram are teaching additions, and permission/versioning notes are engineering additions.
