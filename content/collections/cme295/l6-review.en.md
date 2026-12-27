---
slug: l6-review
title: "Lecture 6 review: checking information, action and control in layers"
collection: cme295
lecture: 6
lang: en
description: "Tie RAG, tools, MCP, harnesses, memory and orchestration together with a 7-layer acceptance table, 9 worked self-test questions and a transcript-correction guide."
order: 130
kind: lesson
status: published
tags: [Review, AI Agents, Evaluation]
---

## 1. One thread across the whole lecture

<div class="flow"><span class="chip">user goal &amp; hard constraints</span><span class="arrow">→</span><span class="chip">retrieve or clarify</span><span class="arrow">→</span><span class="chip">model proposes action</span><span class="arrow">→ host authorises &amp; runs →</span><span class="chip">observe, verify &amp; stop</span></div>

The real takeaway of Lecture 6 is not “models can emit JSON to call functions”, but disciplined systems layering: **where information comes from, who authorises actions, who verifies results and how state persists without breaking boundaries**.

## 2. Accept all 7 layers separately

| Layer | What to verify | What cannot substitute for it |
| --- | --- | --- |
| Candidate retrieval | Evidence recall + upfront ACL filtering | A fluent-looking generated answer |
| Reranking | Top-rank relevance and RR / NDCG | A high cosine score alone |
| Generation | Faithfulness, grounded citations and stated unknowns | One RAG chunk matching |
| Tool calling | Name, argument range, permissions, error handling and idempotency | Valid JSON syntax |
| Harness | Budgets, turn caps, confirmation gates, auditing and isolation | The model promising “I will be safe” |
| Compaction &amp; memory | Provenance, freshness, scope, preserved rules and deletion | Verbal “Got it, I noted that” |
| Multi-agent orchestration | Clear scope, independent evidence, write isolation and total cost | More agents or “3 votes agree” |

## 3. Numbers and concepts self-test (9 questions)

Work out each answer before revealing the solution:

<details><summary>1. Corpus has R = 3 relevant docs and top-3 relevance is [0, 1, 1]. What are Precision, Recall, RR and NDCG?</summary><p>Precision = 2/3, Recall = 2/3 and RR = 1/2 (first hit at rank 2). IDCG uses all 3 true docs: 1 + 0.63093 + 0.5 = 2.13093; DCG = 0.63093 + 0.5 = 1.13093, giving NDCG ≈ 0.53072.</p></details>
<details><summary>2. After reranking to [1, 1, 0], which metrics change and which stay the same?</summary><p>Precision and Recall stay 2/3 (still 2 hits and 1 miss), while RR rises to 1, DCG rises to 1.63093 and NDCG rises to about 0.76536.</p></details>
<details><summary>3. If a HyDE hypothetical passage reads like a perfect answer, can it be cited as source evidence?</summary><p>No. HyDE output is only a retrieval bridge narrowing query–document distance; real retrieved documents must verify any factual claim.</p></details>
<details><summary>4. Tool name, types and schema all validate — why might the host still reject execution?</summary><p>Valid syntax is not execution authority. The user or task may lack permission, or confirmation, safety bounds and budget rules may not be met.</p></details>
<details><summary>5. Among MCP Host, Client and Server, which faces the user and which exposes capabilities?</summary><p>The Host is the user-facing app managing model, context and policy; the Client lives inside the Host to speak MCP; the Server exposes Tools / Resources / Prompts and need not be an autonomous agent.</p></details>
<details><summary>6. What happens to prompt caching if a per-minute timestamp comes before fixed tool definitions?</summary><p>As soon as the timestamp changes, prefix matching breaks at the start, so identical fixed tool definitions after it miss ordinary prefix caching.</p></details>
<details><summary>7. How many degrees Celsius is 70°F minus 65°F, and does “setpoint 70°F” mean the room is already 70°F?</summary><p>The difference is 5 × 5/9 ≈ 2.778°C (never subtract 32 again for a difference). Updating a setpoint does not instantly heat the room air; a later sensor reading is needed.</p></details>
<details><summary>8. If a sliding window pushes out an early “compare only, do not buy”, is that constraint cancelled?</summary><p>No. That is a compaction failure, not a user retraction; key prohibitions must survive structured summaries and be enforced independently at execution time.</p></details>
<details><summary>9. Are AGENTS.md, SKILL.md and A2A’s AgentSkill the same thing?</summary><p>No. AGENTS.md holds persistent repo rules, SKILL.md bundles reusable task recipes/scripts, and A2A AgentSkill advertises agent capabilities over an inter-agent protocol.</p></details>

## 4. Subtitle errors and spoken simplifications

When reviewing the raw transcript or recording, keep these corrections handy:

| Subtitle or spoken phrasing | Accurate reading |
| --- | --- |
| built / build (about bills) | billed |
| time to leave | time to live (TTL) |
| tension relationships | attention relationships |
| “knowledge only up to cutoff” | parameter knowledge is incomplete even before cutoff, while prompts can supply post-cutoff facts |
| “RAG is static, only tools are live” | teaching contrast only; retrieval can query live indices and tools can be read-only |
| “bigger encoders / dimensions are better” | verify on task evals; higher dimension does not guarantee better retrieval |
| “temperature 0 guarantees determinism &amp; accuracy” | guarantees neither; ambiguity can still pick the wrong tool consistently |
| “all approvals are now small models” | reflects some products, not universal removal of rules, sandboxes and human checks |
| “code execution is not a tool” | can be a controlled tool interface; naming never lowers its risk |
| “subagents do not communicate” | refers to missing peer links in that slide diagram, not a universal definition |

## 5. Paper leads and scope

This lecture threads together RAG (Lewis et al., 2020), Sentence-BERT (2019), HyDE, contextual retrieval, cross-encoders, ReAct (Yao et al., 2023), MCP, A2A and modern coding-agent architectures. Extra calculations, diagrams and safety gates are explicitly marked as teaching and engineering additions.

None of these examples installs a real MCP server, touches real accounts/devices or reproduces exploits; models, prices, product lists and news screenshots reflect the slide snapshot rather than live deployment guarantees. Genuine mastery still comes from hands-on self-testing and practice.
