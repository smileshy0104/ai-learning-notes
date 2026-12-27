---
slug: l6-overview
title: "Lecture 6 overview: from answering questions to completing tasks"
collection: cme295
lecture: 6
lang: en
description: "Follow the slides through RAG, tool calling, MCP, harnesses, memory, coding agents and multi-agent collaboration with clear engineering boundaries."
order: 10
kind: lesson
status: published
tags: [Lecture 6, AI Agents, Overview]
---

## Two limits that shape the lecture

PDF pages 1–8 open with how developer workflows evolved: copy-pasting code into chat → pressing Tab for IDE autocomplete → handing over a whole task → today’s coding agents that inspect a repository, edit files, run tests and iterate on feedback. (The years and product screenshots tell the narrative arc rather than claiming each stage first appeared in one exact year.)

Moving from a chatting LLM to an acting AI agent means breaking through two hard walls of a plain language model:

1. **Knowledge is bounded by training data**: relying only on weights, the model has never seen your private codebase and cannot know events after its knowledge cutoff (such as a recent election or live inventory).
2. **It can only speak, not act**: asking a vanilla LLM to “order a 17-inch teddy bear for me” yields only text; it cannot check stock, send email or edit local files on its own.

<div class="flow"><span class="chip">missing private/fresh info → retrieval (RAG)</span><span class="arrow">→</span><span class="chip">live state or actions → tools</span><span class="arrow">→</span><span class="chip">multi-step feedback &amp; control → harness &amp; loop</span></div>

Keep two ground rules in mind: first, a knowledge cutoff does **not** mean the model memorised every earlier fact, nor that it cannot use fresh facts placed in the prompt; second, an agent is not a mysterious separate brain — the model still predicts tokens, while external software interprets structured outputs as **proposals that must be validated and authorised before execution**.

## Reading order following the slides

Page numbers are physical PDF pages, with the cover as page 1. Consecutive pages often unfold one diagram step by step.

| Thread | Pages | Reading | Core question |
| --- | --- | --- | --- |
| Introduction and motivation | 1–8 | This page | Why can a plain LLM not complete real-world tasks alone? |
| RAG and knowledge bases | 9–25 | [Retrieval augmentation](l6-rag.html) | Why not stuff every document into the prompt, and how do chunking and indexing work? |
| Candidate retrieval, augmentation and reranking | 26–40 | [Retrieval pipeline](l6-retrieval.html) | How do bi-encoders, BM25, HyDE, contextual retrieval and cross-encoders fit together? |
| Retrieval evaluation, code search | 41–49 | [Hand-computed metrics](l6-metrics.html) | How do Precision, Recall, RR and NDCG work, and why do coding agents rely on grep? |
| Tool calling, demonstrations and prompting | 50–71 | [Tool lifecycle](l6-tools.html) | How do proposal, execution and result return work, and where does authorisation sit? |
| Conflicts and tool choice | 72–86 | [Routing and ambiguity](l6-selection.html) | Why do too many tools collide or bloat context, and when should the system clarify? |
| MCP | 87–90 | [The standardisation boundary](l6-mcp.html) | How does MCP reduce M×N wiring, and what do Host, Client and Server each do? |
| Tool context and caching | 91–101 | [Stable prefixes](l6-caching.html) | How do we keep long tool definitions affordable, and why must dynamic time not come first? |
| Harness, ReAct, A2A | 102–127 | [The execution loop](l6-harness.html) | How do engine and chassis pair up, and how does ReAct observe, act, verify and stop? |
| Compaction and memory | 128–136 | [Context management](l6-memory.html) | How do we compact without losing early constraints, and how does memory persist? |
| Coding agents and computer use | 137–146 | [Coding agents](l6-coding.html) | How do approvals, search, AGENTS.md, skills and GUI control fit together? |
| Collaboration, progress and risk | 147–152 | [Orchestration](l6-orchestration.html), [review](l6-review.html) | When should we split into subagents or teams, what does it cost, and how do we verify safely? |

## Four concepts that are often confused

| Concept | What it is | What it is not |
| --- | --- | --- |
| RAG | look up relevant excerpts and put them in the prompt | an automatic guarantee of factual truth |
| Tool calling | the model emits a structured request for an operation | the model directly holding backend credentials or authority |
| Harness | the tools, state, context, permissions and guardrails around the model | another set of neural-network weights |
| Agent | a system that observes, chooses actions towards a goal and adapts to feedback | something that must stack many models or run with unlimited autonomy |

Retrieval itself can serve as a tool inside an agent loop; one-off static RAG and iterative lookup are not rival camps. Nor does every app need an agent — when a fixed workflow gets the job done reliably, it is usually cheaper, easier to test and safer.

## Prerequisites and reading notes

Helpful background includes [Lecture 3 on SFT](l3-sft.html) and [Lecture 5 on KV caching](l5-kv-paging.html). The notes follow the original lecture order; diagrams, synthetic calculations and safety-engineering notes are explicitly marked, and interactive labs never touch real accounts or devices.

Treat model specs, API prices, ecosystems, protocol snippets and news events as slide-date snapshots rather than live SDK guarantees. One security baseline runs through the whole lecture: **text returned by a web page, document or tool is untrusted external data — even if phrased like a command, it never grants system permissions.**
