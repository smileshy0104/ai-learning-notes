---
slug: thread-ledger
lang: en
title: Why do streamed messages vanish or float in twice?
description: Trace two real Alma postmortems and verify snapshot reconciliation, recency fences and SendKey identity with Go ledger tests.
collection: alma
order: 60
kind: lesson
status: published
tags: [Alma, Reconciliation, Ledger, WebSocket, Go]
---

## The reply arrived — then disappeared

Chapters 1–6 stayed on the server side of the agent loop. Now step into the chat window in front of the user. You send “Check B17.” While the assistant streams its reply, the client also fetches the thread snapshot from the server.

Follow this timeline:

1. `t = 100`: the client starts `GET /api/threads/t1`. At that instant the database only holds `user1`.
2. `t = 200`: WebSocket delivers the live assistant message `assistant1` (`B17 expected 200, got 500`).
3. `t = 300`: the fetch from step 1 finishes and returns `[user1]`.

If the client blindly runs `setMessages(snapshot.messages)`, what happens on screen?

<details><summary>Check why an older snapshot wipes a newer message</summary><p>assistant1 vanishes until the user reloads the page. The database never lost it; the client overwrote newer live state (t=200) with a snapshot that was requested earlier (t=100).</p></details>

This is the recurring P0 bug family documented in `postmortem/011-thread-state-snapshot-clobber.md`. The root cause was not a single typo, but competing sources of truth — live WebSocket updates, pre-warmed cache objects, async refetches and optimistic bubbles — each performing wholesale overwrites.

## One rulebook: removal requires proof

Alma consolidates reconciliation into a single rulebook: the TypeScript reference lives in `shared/lib/threadStateLedger.ts`, and the desktop Go port lives in `desktop-native/internal/ledger/ledger.go`.

The core invariant fits in one sentence: **a snapshot may remove a message only with proof** — either the ID is tombstoned (explicit delete or rollback), or the snapshot comes from a server fetch **requested after** the message's last live write (for example, switching to another branch). Everything else is merge-only, and cache-originated objects (such as an `isGenerating` flag patch) must never touch the message array.

<div class="alma-figure-scroll"><svg viewBox="0 0 640 228" role="img" aria-label="Thread ledger three-way decision diagram: DecideSnapshotApplication routes genuine fetches to ReconcileSnapshot with a requestedAt fence, blocks stale cache objects when no live state exists outside a new-chat handshake, and applies metadata only for cache patches"><text x="320" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">How the ledger stops stale thread snapshots from wiping live messages</text><rect x="14" y="82" width="136" height="66" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="82" y="104" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">Incoming thread</text><text x="82" y="121" fill="var(--ink)" font-size="9" text-anchor="middle">Fetch or cache patch</text><text x="82" y="136" fill="var(--muted)" font-size="8.5" text-anchor="middle">DecideSnapshotApplication</text><path d="M150 115 H182 M182 56 V174 M182 56 H206 M182 115 H206 M182 174 H206" fill="none" stroke="var(--accent)" stroke-width="1.5"/><path d="M201 52 L208 56 L201 60 M201 111 L208 115 L201 119 M201 170 L208 174 L201 178" fill="none" stroke="var(--accent)" stroke-width="1.5"/><rect x="210" y="36" width="148" height="40" rx="6" fill="var(--accent)"/><text x="284" y="53" fill="var(--on-accent)" font-size="9.5" font-weight="700" text-anchor="middle">① Reconcile</text><text x="284" y="68" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">isGenuineFetch == true</text><rect x="210" y="95" width="148" height="40" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="284" y="112" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">② Block</text><text x="284" y="127" fill="var(--muted)" font-size="8.5" text-anchor="middle">No live state &amp; not handshake</text><rect x="210" y="154" width="148" height="40" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="284" y="171" fill="var(--ink)" font-size="9.5" font-weight="700" text-anchor="middle">③ CacheMetadata</text><text x="284" y="186" fill="var(--muted)" font-size="8.5" text-anchor="middle">Flag patch or re-delivery</text><path d="M358 56 H386 M358 115 H386 M358 174 H386" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M381 52 L388 56 L381 60 M381 111 L388 115 L381 119 M381 170 L388 174 L381 178" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><rect x="390" y="36" width="236" height="40" rx="6" fill="var(--card)" stroke="var(--accent)"/><text x="508" y="53" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">Compare liveWriteTime vs requestedAt</text><text x="508" y="68" fill="var(--muted)" font-size="8.5" text-anchor="middle">Keep newer writes; drop only older ones</text><rect x="390" y="95" width="236" height="40" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="508" y="112" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">Keep loading; never seed stale cache</text><text x="508" y="127" fill="var(--muted)" font-size="8.5" text-anchor="middle">Wait for a post-entry server fetch</text><rect x="390" y="154" width="236" height="40" rx="6" fill="var(--card)" stroke="var(--diagram-line)"/><text x="508" y="171" fill="var(--ink)" font-size="9" font-weight="600" text-anchor="middle">Update title / isGenerating only</text><text x="508" y="186" fill="var(--muted)" font-size="8.5" text-anchor="middle">Leave prev.Messages untouched</text><text x="320" y="216" fill="var(--muted)" font-size="9.5" text-anchor="middle">Branch order is fixed; VanishGuard provides a self-healing safety net if a caller breaks the rule</text></svg></div>
<p class="alma-figure-caption">Figure 7.1 · Three-way routing in DecideSnapshotApplication and the requestedAt recency fence</p>

## Run the desktop ledger tests locally

Run these pure Go unit tests from the Alma repository root — no API keys or GUI window required.

```bash
go -C desktop-native test ./internal/ledger -run '^Test(ApplyCacheMetadataKeepsLive|ReconcileKeepsLaterLiveWrites|ReconcileVersionSwitchDrops|SendKey)$' -count=1 -v
```

| Test case | Scenario | Rule guarded |
| --- | --- | --- |
| `TestApplyCacheMetadataKeepsLive` | Cache only holds `user1` and flips `IsGenerating` to `false` | Metadata updates, while live `assistant1` stays intact |
| `TestReconcileKeepsLaterLiveWrites` | `requestedAt` predates `assistant1`'s live write | Missing from the stale fetch does not delete `assistant1` |
| `TestReconcileVersionSwitchDrops` | `requestedAt` is later than `assistant1-v1`'s write | Server authoritatively switched to `v2`, so `v1` drops into `pathDropped` |
| `TestSendKey` | Optimistic bubble replaced by the persisted server row | Both share the same `SendKey`, preserving UI identity |

### Source walkthrough: precedence and the recency fence

Start with the decision function. It is 8 lines long, and the order of checks is load-bearing.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>desktop-native/<wbr>internal/<wbr>ledger/<wbr>ledger.go:167–176</code></figcaption>

```go
// DecideSnapshotApplication is THE decision (precedence matters).
func DecideSnapshotApplication(isGenuineFetch, hasLiveState, isNewChatHandshake bool) Application {
	if isGenuineFetch {
		return Reconcile
	}
	if !hasLiveState && !isNewChatHandshake {
		return Block
	}
	return CacheMetadata
}
```

</figure>

Now inspect how `ReconcileSnapshot` handles messages present locally but absent from the server snapshot. Watch the `lt > requestedAt` fence.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>desktop-native/<wbr>internal/<wbr>ledger/<wbr>ledger.go:343–360</code></figcaption>

```go
	for k, lm := range prev.Messages {
		if baseIDs[lm.ID] || l.IsTombstoned(lm.ID) {
			continue
		}
		if IsOptimistic(lm.ID) {
			if claims[lm.ID] {
				continue
			}
			if s := lm.Metadata.SlotID; s != "" && slots[s] {
				continue
			}
			cur = l.mergeHeld(cur, lm, prev.Messages, k)
			continue
		}
		if lt, ok := l.LiveWriteTime(lm.ID); ok && lt > requestedAt {
			cur = l.mergeHeld(cur, lm, prev.Messages, k)
		} else {
			dropped = append(dropped, lm.ID)
```

</figure>

Trace the three branches in order:

1. If the message is already in the snapshot or marked with a tombstone (`IsTombstoned`), move on.
2. If it is a client-side optimistic placeholder (`optimistic-...`), check whether a persisted row claimed it via `claims[lm.ID]` (echoed `optimisticId`) or occupied the same `SlotID`. Once claimed, drop the placeholder; otherwise keep it in place.
3. For real messages, compare the last live write timestamp `lt` against `requestedAt`. When `lt > requestedAt`, the message arrived after the fetch began and must stay; otherwise the server had every chance to include it and omitted it authoritatively.

<details><summary>What breaks if requestedAt is recorded when the response arrives instead of when the request starts?</summary><p>In the t=100 request / t=300 response timeline, recording t=300 makes the stale snapshot look newer than the t=200 live write, wiping assistant1. The fence must be captured before the fetch starts.</p></details>

## Another recurring bug: why a sent bubble floats in twice

Even when messages stop vanishing, UI state can still glitch (`postmortem/364-sent-bubble-floats-in-twice.md`): a sent bubble animates into view, then half a second later floats in a second time.

The cause is **keying UI state by an ID that changes**. At send time the client inserts `optimistic-1700000`. Half a second later the server persists the row as `msg-981`. If list row keys or entry animations are indexed by `m.ID`, the swap looks like a brand-new row and replays the animation.

Alma fixes this with a stable `SendKey`:

<figure class="source-excerpt">
<figcaption>Alma · Go <code>desktop-native/<wbr>internal/<wbr>ledger/<wbr>ledger.go:65–70</code></figcaption>

```go
func SendKey(m *api.Message) string {
	if oid := m.Metadata.OptimisticID; oid != "" {
		return oid
	}
	return m.ID
}
```

</figure>

The client sends `optimisticId` to the server, which stores it in the persisted row's metadata. Across the live echo and every later fetch, `SendKey` stays constant so row keys, measured heights and animations survive the swap.

Broadcast events follow a similar discipline (`postmortem/012-ambiguous-broadcast-semantics.md`): an idle state reset carries `reason: 'reset'` so clients never mistake a reset frame for a completed turn and clear active retry UI.

## Practice: debug a missing B17 report

Suppose you send “Check B17” along this timeline:

- `t = 10`: client inserts optimistic bubble `optimistic-b17`.
- `t = 20`: route entry starts a fetch with `requestedAt = 20`.
- `t = 30`: server broadcasts `u-b17` carrying `optimisticId: "optimistic-b17"`; at `t = 40`, assistant report `a-b17` streams in (`MarkLiveWrite` = `40`).
- `t = 50`: the `t = 20` fetch returns `[u-b17]`.

Which messages remain after reconciliation, and what is `u-b17`'s `SendKey`?

<details><summary>Check your answer</summary><p>Both u-b17 and a-b17 remain: u-b17 is in the snapshot, and a-b17 has live write time 40 > requestedAt 20 so the recency fence protects it. u-b17 has SendKey "optimistic-b17", matching the optimistic bubble so it never floats in twice.</p></details>

With client reconciliation locked down, the next chapter opens the database to see [how threads, retry branches and rollbacks persist atomically](storage-schema.html).

Source excerpts from Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
