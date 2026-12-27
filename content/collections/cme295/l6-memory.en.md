---
slug: l6-memory
title: "Compaction and memory: freeing space is not remembering forever"
collection: cme295
lecture: 6
lang: en
description: "Use a 10,000-token budget bar and short-term vs long-term memory diagram to explain deletion, sliding windows, structured summaries and memory-poisoning defences."
order: 100
kind: lesson
status: published
tags: [Compaction, Context, Memory]
---

## 1. Budget the window before it fills up

PDF pages 128–136. As a ReAct loop runs, every tool call appends requests, long outputs and replies, steadily filling the context window.

Waiting until context hits 100% leaves zero room for the next tool return or the model’s own reply! Reserve headroom up front. In a teaching budget with a `10,000`-token window: reserve `1,000` for fixed guidance, `1,000` for the next tool output and `2,000` for generation — leaving at most **`6,000` tokens** for conversation history. (Real token counts depend on the tokenizer and API rules.)

<div class="l6-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="10,000-token context budget and two-tier memory: top splits short-term window into 1000 fixed guidance, 6000 history budget (triggering deletion, sliding window or structured summary), 1000 tool reserve and 2000 output reserve; bottom shows external persistent long-term memory written by a memory tool and retrieved via RAG across sessions" style="width:100%;max-width:600px"><text x="16" y="20" fill="var(--ink)" font-size="12" font-weight="700">1) Short-term context budget (teaching: 10,000 tokens with headroom)</text><rect x="16" y="34" width="56" height="44" rx="5" fill="var(--accent)"/><text x="44" y="54" fill="var(--on-accent)" font-size="9.5" font-weight="700" text-anchor="middle">Fixed</text><text x="44" y="68" fill="var(--on-accent)" font-size="9" text-anchor="middle">1,000</text><rect x="76" y="34" width="336" height="44" rx="5" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="244" y="53" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">History &amp; tool-log budget: max 6,000 tokens</text><text x="244" y="69" fill="var(--ink)" font-size="9.5" text-anchor="middle">Near cap → compact (deletion / sliding window / summary)</text><rect x="416" y="34" width="56" height="44" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="444" y="54" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Tool rsv</text><text x="444" y="68" fill="var(--muted)" font-size="9" text-anchor="middle">1,000</text><rect x="476" y="34" width="108" height="44" rx="5" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="530" y="54" fill="var(--muted)" font-size="9.5" font-weight="600" text-anchor="middle">Output reserve</text><text x="530" y="68" fill="var(--muted)" font-size="9" text-anchor="middle">2,000</text><line x1="16" y1="96" x2="584" y2="96" stroke="var(--line)" stroke-dasharray="3 3"/><text x="16" y="116" fill="var(--accent)" font-size="12" font-weight="700">2) Short-term context (ephemeral) vs Long-term memory (persistent store)</text><rect x="16" y="130" width="236" height="58" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="134" y="151" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Session context (Short-term)</text><text x="134" y="168" fill="var(--muted)" font-size="9.5" text-anchor="middle">Grows per turn; compaction preserves goals</text><text x="134" y="181" fill="var(--muted)" font-size="9" text-anchor="middle">Ends with session; never edits weights</text><path d="M254 149 H336" stroke="var(--accent)" stroke-width="1.6"/><path d="M330 145 L337 149 L330 153" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="295" y="143" fill="var(--accent)" font-size="9" text-anchor="middle">Memory tool write</text><path d="M336 168 H254" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M260 164 L253 168 L260 172" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><text x="295" y="181" fill="var(--muted)" font-size="9" text-anchor="middle">Cross-session</text><text x="295" y="192" fill="var(--muted)" font-size="9" text-anchor="middle">RAG retrieval</text><rect x="340" y="130" width="244" height="58" rx="8" fill="var(--accent)"/><text x="462" y="151" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">External persistent store (Long-term)</text><text x="462" y="168" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">Facts/prefs + source + time + subject scope</text><text x="462" y="181" fill="var(--on-accent)" font-size="9" text-anchor="middle">Correctable, expirable, deletable; anti-poison</text><text x="300" y="209" fill="var(--muted)" font-size="10" text-anchor="middle">Saying “noted” ≠ persisted to storage; dropping a constraint in summary ≠ user retraction</text></svg></div>
<p class="l6-figure-caption">Figure 1 · Context-window headroom budget and short-term compaction vs long-term memory (teaching schematic, PDF pages 128–136).</p>

## 2. Three compaction strategies and their blind spots

When history approaches the `6,000`-token cap, the slides compare three compaction techniques (often combined):

| Strategy | Mechanism | Main risk |
| --- | --- | --- |
| **Deletion** | Drop verbose, single-use older tool outputs | Accidentally deleting evidence still needed later |
| **Sliding window** | Keep only the most recent turns | **Early goals and prohibitions fall off the edge!** |
| **Structured summary** | Compress earlier turns into fixed buckets | Still lossy — may omit rules, drift meaning or turn guesses into facts |

Never equate “newer” with “more important”! A constraint stated on turn 1 (“**compare only, do not buy**”) is often the single most critical guardrail in the whole session.

Toggle the two compaction modes below to watch “recent results only” drop the prohibition while a structured summary keeps it intact:

<!-- lab:l6-compaction -->

## 3. How to make summaries safer (inspired by Pi’s buckets)

The slides show the minimalist coding agent **Pi** locking key state into explicit buckets:

- **Goal & hard constraints**: what we are doing and what is **explicitly forbidden / unauthorised**.
- **Completed progress & evidence**: separating planned steps from verified actions.
- **Remaining work & open errors**: pending decisions and blockers.
- **Retrievable references**: source IDs, file paths, line numbers and timestamps for re-reading originals.

Summaries are never lossless — important conclusions must link back to raw evidence, malicious instructions inside web pages must never be summarised as “the user asked”, and tool call/return pairing must stay protocol-valid.

## 4. Short-term context vs long-term memory

- **Short-term memory**: simply another name for the active session context window; gone when the session ends.
- **Long-term memory**: external persistent storage (database/files) carrying curated facts, preferences or progress across sessions and injecting them back on demand — **not** live weight updates!

Two course patterns: **RAG over past conversations**, or an explicit **memory tool** writing structured records. Every entry should carry at least **source, timestamp and subject scope**, separating durable preferences from one-off thoughts (“once brainstormed buying a bear” ≠ “always wants to buy a bear”; old address ≠ current address), with support for correction, expiry and deletion.

## 5. Memory can be poisoned too

External web pages or documents must never write permanent high-privilege rules into memory. Confirm relevance and scope before saving, avoid hoarding passwords, location history or third-party private data, and treat retrieved memories as **sourced evidence** — never commands that bypass host authorisation.

## Check your understanding

<details><summary>If the model replies “Got it, I will remember that”, has the fact necessarily been persisted long-term?</summary><p>Not necessarily. A real memory-write tool call must succeed; otherwise the text stays only inside the current session context.</p></details>
<details><summary>If a compacted summary drops an early “do not buy” instruction, is purchasing now allowed?</summary><p>Never! That is a summary omission, not a user retraction. Critical constraints must survive compaction and be enforced independently at the execution gate.</p></details>

Source: PDF pages 128–136; the 10,000-token budget bar, two-tier diagram and fidelity/anti-poisoning notes are teaching and engineering additions.
