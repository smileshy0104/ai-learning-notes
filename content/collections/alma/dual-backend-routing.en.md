---
slug: dual-backend-routing
lang: en
title: How does a request cross Alma's Go and Node dual backend?
description: Unpack Alma's incremental Go migration, verifying lazy Node startup, internal bridge authentication and cross-runtime stop routing with Go tests.
collection: alma
order: 80
kind: lesson
status: published
tags: [Alma, Dual Backend, NodeBridge, Routing, Go]
---

## Why do `server-go/` and `electron/` both exist?

Newcomers opening the Alma repository often wonder why `electron/` already contains a full TypeScript backend (`alma-server`) while `server-go/` sits right next to it.

The answer is an **incremental migration (Strangler Fig pattern)**. Rewriting an entire server in one shot is risky, so Alma splits the work cleanly:

1. `server-go` (`cmd/alma-server`) owns public port `23001` and accepts all HTTP and WebSocket traffic.
2. Features already ported to Go (turns, transactional message tree, settings reads, idle stop) execute directly in Go — **without even starting the Node child process** (Lazy Node).
3. Features still in TypeScript (some plugins, channel bots, legacy proxy routes) wake the Node child on demand and talk over `nodebridge` (`/__alma_go/` endpoints authenticated with a per-launch `X-Alma-Go-Secret` header).

Imagine an agent is investigating B17 when the user clicks Stop. Node might still be idle, or it might already be awake for another task. Should Go stop the turn locally or forward the stop to Node?

<details><summary>Check why an idle-only stop path is not enough</summary><p>Once anything wakes Node, the server is no longer idle. If a room calls only the idle stop helper, it returns false forever after Node starts, leaving Go-owned or Node-owned turns running (postmortem/494). The router must inspect who owns the turn and either stop it locally in Go or send stop_generation over the bridge to Node.</p></details>

<div class="alma-figure-scroll"><svg viewBox="0 0 640 226" role="img" aria-label="Go and Node dual-backend routing diagram: clients connect to server-go on port 23001; ported routes and idle notifications stay in Go with zero Node startup, while unported routes and Node-owned turns traverse nodebridge with X-Alma-Go-Secret to the Node child process"><text x="320" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Dual-backend routing: Go owns port 23001 and wakes Node only on demand</text><rect x="14" y="76" width="122" height="74" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="75" y="100" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">Desktop / Mobile</text><text x="75" y="118" fill="var(--muted)" font-size="9" text-anchor="middle">HTTP /api/*</text><text x="75" y="134" fill="var(--muted)" font-size="9" text-anchor="middle">WS /ws/threads</text><path d="M136 113 H168" stroke="var(--accent)" stroke-width="1.6"/><path d="M162 109 L170 113 L162 117" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="172" y="46" width="198" height="134" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.8"/><text x="271" y="68" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">server-go (:23001)</text><rect x="186" y="80" width="170" height="38" rx="5" fill="var(--card)" stroke="var(--accent)"/><text x="271" y="96" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Native Go paths</text><text x="271" y="111" fill="var(--muted)" font-size="8.5" text-anchor="middle">Turns · SQLite · LocalHub</text><rect x="186" y="128" width="170" height="38" rx="5" fill="var(--card)" stroke="var(--diagram-line)"/><text x="271" y="144" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">nodebridge (lazy gate)</text><text x="271" y="159" fill="var(--muted)" font-size="8.5" text-anchor="middle">Skips cache-only pings while idle</text><path d="M370 98 H420" stroke="var(--accent)" stroke-width="1.6"/><path d="M414 94 L422 98 L414 102" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="395" y="90" fill="var(--accent)" font-size="8.5" font-weight="600" text-anchor="middle">Handled</text><rect x="424" y="72" width="202" height="50" rx="7" fill="var(--accent)"/><text x="525" y="94" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">Node stays asleep</text><text x="525" y="110" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">Direct SQLite · Local WS fan-out</text><path d="M370 150 H420" stroke="var(--diagram-arrow)" stroke-width="1.5" stroke-dasharray="4 3"/><path d="M414 146 L422 150 L414 154" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="395" y="142" fill="var(--muted)" font-size="8.5" text-anchor="middle">/__alma_go/</text><rect x="424" y="132" width="202" height="50" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="525" y="153" fill="var(--ink)" font-size="10" font-weight="700" text-anchor="middle">Node child (electron/)</text><text x="525" y="169" fill="var(--muted)" font-size="8.5" text-anchor="middle">Checks X-Alma-Go-Secret · Unported routes</text><text x="320" y="208" fill="var(--muted)" font-size="9.5" text-anchor="middle">Clients see one port and one API; Go decides internally whether to stay local or bridge to Node</text></svg></div>
<p class="alma-figure-caption">Figure 9.1 · Division of labor between server-go and the lazy Node child process</p>

## Run the bridge and stop-routing tests locally

Run both Go test groups from the Alma repository root. The first checks that cache-only notifications never wake an idle Node child; the second checks stop routing whether Node is idle or awake.

```bash
go -C server-go test ./internal/nodebridge -run '^TestIdleNotificationsSkipNode$' -count=1 -v
go -C server-go test ./internal/threads -run '^Test(G181StopIdle|StopWithNodeAwake)$' -count=1 -v
```

| Test case | State | Key assertion |
| --- | --- | --- |
| `TestIdleNotificationsSkipNode` | `Idle() == true` | 8 cache-sync notifications hit Node 0 times, while a DB-writing `unindex` still reaches Node once |
| `TestG181StopIdle` | Node idle | Go-owned `th1` stops locally; idle `th2` emits `reason: "reset"`; claimed `th3` is left to Node |
| `TestStopWithNodeAwake` | Node awake | `StopIdle` steps aside and `Stop` takes over: Go-only turns still stop locally, while Node-touched `th3` receives `stop_generation` over the bridge |

### Source walkthrough: routing a stop by turn ownership

Start with `StopIdle`, which runs only while Node is idle (`s.local()`).

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>threads/<wbr>stopidle.go:19–35</code></figcaption>

```go
func (s *Service) StopIdle(threadID string) bool {
	if s == nil || threadID == "" || !s.local() {
		return false
	}
	if s.stopPrep(threadID) {
		return true
	}
	if s.nodeLessTurn(s.goTurnOf(threadID)) {
		return s.localStopTurn(threadID)
	}
	if !TurnEntryInGo() || s.ctl.Gen.Busy(threadID) {
		return false
	}
	ctx, cancel := context.WithTimeout(context.Background(), controlTimeout)
	defer cancel()
	return s.resetStop(ctx, threadID)
}
```

</figure>

Then read `Stop`, which handles every owner whether Node is asleep or awake.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>threads/<wbr>stopidle.go:43–65</code></figcaption>

```go
func (s *Service) Stop(threadID string) bool {
	if s == nil || s.ctl == nil || threadID == "" {
		return false
	}
	if s.ctl.StopSubagents != nil {
		if ids := s.ctl.StopSubagents(threadID); len(ids) > 0 {
			log.Printf("[threads] thread %s: stop ended subagents %v", threadID, ids)
		}
	}
	if s.StopIdle(threadID) || s.stopPrep(threadID) {
		return true
	}
	if s.nodeLessTurn(s.goTurnOf(threadID)) {
		return s.localStopTurn(threadID) // Go's alone, with Node up too
	}
	if !s.ctl.Gen.Busy(threadID) || s.Channel == nil {
		return false
	}
	// A turn Node has a hand in (its own, a claimed send, a Go turn it
	// prepared): Node's stopGeneration, on the bridge the send went over, so
	// a stop never overtakes its send.
	ctx, cancel := context.WithTimeout(context.Background(), controlTimeout)
	defer cancel()
```

</figure>

Read lines 61–63 carefully: `stop_generation` must travel **over the exact same bridge channel as the send**. Taking a separate HTTP shortcut could let a stop overtake the start frame, missing the turn that begins moments later.

## Bridge security and the `ALMA_GO_ROUTES` escape hatch

Two practical migration safeguards stand out in `server-go/cmd/alma-server/main.go` and `server-go/internal/nodebridge/nodebridge.go`:

- **Per-launch shared secret (`X-Alma-Go-Secret`)**: Node's `/__alma_go/*` routes check this secret, and the external proxy never forwards `/__alma_go/` from outside clients.
- **Route-group rollback (`ALMA_GO_ROUTES`)**: defaults to `all`, but setting `ALMA_GO_ROUTES=off` (pure proxy) or `-settings` (exclude one group) instantly shifts traffic back to Node when debugging a migration regression.

## Practice: trace a settings write and a mid-turn stop

Assume Alma just started and Node is still idle:

1. You change a UI setting. Go writes SQLite and calls `nodebridge.SettingsWritten`. Does that spawn Node? Why or why not?
2. Next, Go starts a Node-less turn to inspect B17 while a channel plugin wakes Node. You click Stop mid-turn. Which branch inside `Stop` handles it?

<details><summary>Check your answer</summary><p>1. No. When c.idle() is true, cache-sync notifications short-circuit in Go (only consulting IdleSettings for features that actually need Node); whenever Node launches later, it reads fresh settings from SQLite. 2. StopIdle returns false because Node is awake, then line 55 sees s.nodeLessTurn(s.goTurnOf(threadID)) is true and terminates the turn locally via s.localStopTurn without unnecessarily forwarding to Node.</p></details>

With both halves of the backend clear, the final chapter zooms out to [Alma's skill-first philosophy, multi-client architecture and E2E encrypted relay](ecosystem-overview.html).

Source excerpts from Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
