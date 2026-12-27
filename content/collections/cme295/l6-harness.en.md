---
slug: l6-harness
title: "Harness and ReAct: putting actions into a controlled feedback loop"
collection: cme295
lecture: 6
lang: en
description: "Use an engine-and-chassis analogy, a ReAct loop diagram and the 65°F→70°F thermostat case to clarify observation, authorisation, stopping rules and A2A."
order: 90
kind: lesson
status: published
tags: [Harness, ReAct, Agent loop, A2A]
---

## 1. What is a harness? (Engine vs chassis)

PDF pages 103–106. Retrieval, tools, routing and caching only become a working AI agent once wrapped in what 2026 engineering teams call a **harness** — everything around the model that makes it controllable and useful.

The slides offer a memorable analogy: **the model is the engine, and the harness is the entire chassis, transmission, steering wheel, fuel tank and brakes around it** — tools, action orchestration, state, compaction, memory, surrounding prompts and guardrails.

A weak engine cannot go fast even in a great car, and a powerful engine without brakes cannot safely leave the garage. Both matter — though this is an engineering lens, not a mandate that every harness look identical.

## 2. The heart of ReAct: act, observe feedback, adapt

PDF pages 107–123. Real tasks rarely finish in one shot. Like a human troubleshooting, the agent cycles through **observe → plan → act → observe again**, formalised as **ReAct (Reason + Act)**:

<div class="l6-figure-scroll"><svg viewBox="0 0 600 205" role="img" aria-label="ReAct feedback loop diagram: input goal enters Observe, moves to Plan, passes approval into Act, loops tool results back to Observe until evidence or stop limits trigger final output" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">ReAct feedback loop (thermostat: bear cold → reads 65°F → sets 70°F → verifies)</text><rect x="14" y="64" width="84" height="52" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="56" y="86" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">Input goal</text><text x="56" y="103" fill="var(--muted)" font-size="9.5" text-anchor="middle">“Bear is cold”</text><path d="M100 90 H126" stroke="var(--accent)" stroke-width="1.8"/><path d="M120 85 L128 90 L120 95" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="130" y="38" width="328" height="128" rx="10" fill="var(--card)" stroke="var(--accent)" stroke-dasharray="5 3"/><text x="294" y="54" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">Harness-managed ReAct loop (bounded by budget, turns &amp; auth)</text><rect x="144" y="66" width="90" height="44" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="189" y="85" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">1. Observe</text><text x="189" y="100" fill="var(--ink)" font-size="9" text-anchor="middle">State / sensor</text><path d="M236 88 H254" stroke="var(--accent)" stroke-width="1.6"/><path d="M249 84 L255 88 L249 92" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="257" y="66" width="86" height="44" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="300" y="85" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">2. Plan</text><text x="300" y="100" fill="var(--muted)" font-size="9" text-anchor="middle">Pick tool/args</text><path d="M345 88 H363" stroke="var(--accent)" stroke-width="1.6"/><path d="M358 84 L364 88 L358 92" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="366" y="66" width="82" height="44" rx="6" fill="var(--accent)"/><text x="407" y="85" fill="var(--on-accent)" font-size="10.5" font-weight="700" text-anchor="middle">3. Act</text><text x="407" y="100" fill="var(--on-accent)" font-size="9" text-anchor="middle">Gate &amp; run</text><path d="M407 112 V134 H189 V114" fill="none" stroke="var(--accent)" stroke-width="1.6"/><path d="M185 119 L189 112 L193 119" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="294" y="154" fill="var(--muted)" font-size="9.5" text-anchor="middle">Tool returns new evidence (65°F, setpoint 70°F) → next check</text><path d="M460 90 H494" stroke="var(--accent)" stroke-width="1.8"/><path d="M488 85 L496 90 L488 95" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="498" y="64" width="88" height="52" rx="7" fill="var(--accent)"/><text x="542" y="86" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">Output</text><text x="542" y="103" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">Verified stop</text><text x="300" y="186" fill="var(--muted)" font-size="10" text-anchor="middle">Hard stopping rules belong to the harness (evidence / max turns / budget / error cap / cancel), not model whim</text></svg></div>
<p class="l6-figure-caption">Figure 1 · Harness-controlled ReAct loop and stopping boundaries (teaching schematic, PDF pages 105–123).</p>

Note one nuance from class Q&amp;A: the Observe/Plan turns are simply the required recap and decision steps around tools — they **do not require a dedicated reasoning model**, nor must the UI expose a raw hidden chain of thought; concise plans, tool logs and verified results suffice.

## 3. Thermostat case: setpoint ≠ actual room temperature

The slides start with “My teddy bear is cold”: turn 1 reads **65°F**, decides it is chilly, and turn 2 raises the target to **70°F**.

Quick unit-conversion check (watch the difference trap!):
- `65°F = (65 − 32) × 5/9 ≈ 18.333°C`
- `70°F = (70 − 32) × 5/9 ≈ 21.111°C`
- **Temperature difference `5°F = 5 × 5/9 ≈ 2.778°C`** (never subtract 32 again for a difference!)

Two crucial engineering lessons:
1. **Setpoint ≠ live room air**: confirming “thermostat set to 70°F” only proves the target changed; heating the room takes time, so never claim the room is already 70°F!
2. **Absolute targets beat incremental retries**: the slide shows `increase_temperature(value=5)`, yet retrying a relative +5°F call after a timeout can add +10°F! Production interfaces prefer **absolute setpoints (70°F) + operation IDs + read-back verification**.

Step through the three stages below to see what each piece of evidence actually proves (synthetic state, no real device):

<!-- lab:l6-react -->

## 4. Stopping cannot depend solely on “the model feels done”

An unbounded loop burns budget or retries errors until it hallucinates success. The harness must enforce hard stop conditions: **verified success evidence, max rounds, time/cost budgets, consecutive-error breakers, tool unavailability and user cancellation**. For external side effects, cancellation may not undo already-executed actions, so always report actual state.

## 5. Plain workflow vs AI agent

Fixed rules like “turn on heat below 68°F” belong in ten lines of ordinary `if/else` code — cheaper and 100% deterministic. Reach for an LLM agent only when goals are natural language, conditions are fuzzy, or tool selection must adapt to feedback.

Even then, **never hand safety brakes solely to the LLM** — permissions, sandboxes, safe ranges and human confirmations need independent code enforcement inside the harness, not just “please be safe” in the prompt.

## 6. A2A (Agent2Agent): coordinating across independent agents

PDF pages 124–127 widen the view: if a smart home runs separate Thermostat, Occupancy, Air Quality and Energy agents, how do they talk?

**A2A (Agent2Agent Protocol)** standardises cross-agent collaboration:
- **AgentCard**: a business card advertising an agent’s URL, version and **AgentSkills** (e.g. `maintain_comfort`, `prepare_home`, `optimize_energy` — protocol capability descriptors, distinct from a coding agent’s `SKILL.md` folder).
- **AgentExecutor**: standard `execute` and `cancel` task hooks.

Layer contrast: **MCP** connects apps to tools/data; **A2A** coordinates tasks between agents. Both can coexist — and like MCP, standard messaging neither proves a remote agent trustworthy nor widens caller permissions.

## Check your understanding

<details><summary>If the thermostat tool reports “setpoint updated to 70°F”, may the agent say “the room is now 70°F”?</summary><p>No. Updating the setpoint and warming the room air to 70°F are distinct states; confirming actual room temperature requires time and a later sensor read.</p></details>
<details><summary>Must a ReAct loop display every step of the model’s hidden internal thoughts to the user?</summary><p>No. Interfaces can show a brief plan, tool logs, verified evidence and the conclusion without exposing hidden reasoning traces.</p></details>

Source: PDF pages 102–127; ReAct diagram, temperature-difference conversion, idempotency note and stopping rules are teaching and engineering additions.
