---
slug: storage-schema
lang: en
title: How do chat history and retry branches persist safely in SQLite?
description: Inspect Alma's thread and message-tree tables, verify atomic retry replacement with Go transaction tests, and learn the safe schema-migration rule.
collection: alma
order: 70
kind: lesson
status: published
tags: [Alma, SQLite, Message Tree, Transactions, Go]
---

## Switch away mid-retry — where did the rest of the chat go?

Suppose your B17 thread has two turns along `activePath = [u1, a1, u2, a2]`. You click Retry on `a1`.

Imagine the server writes the database in two separate steps:

1. When Retry starts, truncate `activePath` to `[u1]` and commit.
2. When the first streamed chunk arrives (for slow or image models, seconds or minutes later), insert `a1b` and append it to `activePath`.

If you switch to another thread and come back between step 1 and step 2, what does the database return?

<details><summary>Check why splitting the write exposes broken history</summary><p>The database returns only [u1] — a1, u2 and a2 vanish from the active path. Worse, a crash before step 2 leaves the thread permanently truncated. That is why CLAUDE.md rule 9 requires path replacement to happen in one atomic SQLite transaction.</p></details>

## Three core tables and a linear path over a tree

Alma stores all local state in SQLite (TypeScript schema in `electron/database-schema.ts`, Go transactional insert in `server-go/internal/msgtree/msgtree.go`). Three tables cover 80% of the persistence model:

| Table | Purpose | Key columns |
| --- | --- | --- |
| `providers` | Model provider settings and keys | `id`, `type`, `baseUrl`, enabled `models` |
| `chat_threads` | Thread metadata and branch pointers | `id`, `title`, `metadata` (`activePath`, `savedTails`) |
| `chat_messages` | Every message payload and tree slot | `id`, `thread_id`, `parent_id`, `slot_id`, `depth`, `message` |

Notice a key design choice: **retrying or editing does not delete old versions**. Every version stays as a row in `chat_messages`. Which branch appears on screen is controlled by two fields inside `chat_threads.metadata`:

- `activePath`: ordered list of message IDs on the active branch, e.g. `["u1", "a1", "u2", "a2"]`.
- `savedTails`: archived downstream tails keyed by the replaced message ID. Editing `u1` into `u1b` parks `["a1", "u2", "a2"]` under `savedTails["u1"]` so switching back restores the entire branch.

<div class="alma-figure-scroll"><svg viewBox="0 0 640 222" role="img" aria-label="Atomic SQLite path replacement diagram: before the transaction activePath is u1, a1, u2, a2; inside one BeginTx transaction the code truncates and saves savedTails, inserts u1b, and appends u1b to activePath; any failure rolls back completely so readers never see a truncated midpoint"><text x="320" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Atomic path replacement: truncate, insert and update inside one transaction</text><rect x="14" y="42" width="156" height="126" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="92" y="63" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">Before (State A)</text><text x="92" y="88" fill="var(--accent)" font-size="9.5" font-weight="600" text-anchor="middle">activePath</text><text x="92" y="106" fill="var(--ink)" font-size="9" text-anchor="middle">[u1, a1, u2, a2]</text><text x="92" y="132" fill="var(--muted)" font-size="9" text-anchor="middle">savedTails: { old: [q] }</text><text x="92" y="152" fill="var(--muted)" font-size="8.5" text-anchor="middle">Edit u1 → new row u1b</text><path d="M170 105 H198" stroke="var(--accent)" stroke-width="1.6"/><path d="M192 101 L200 105 L192 109" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="202" y="36" width="232" height="138" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.8"/><text x="318" y="56" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">Single SQLite Tx (db.BeginTx)</text><rect x="216" y="66" width="204" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="318" y="83" fill="var(--ink)" font-size="9" text-anchor="middle">1. Truncate path &amp; save savedTails[u1]</text><rect x="216" y="98" width="204" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="318" y="115" fill="var(--ink)" font-size="9" text-anchor="middle">2. INSERT chat_messages (u1b)</text><rect x="216" y="130" width="204" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="318" y="147" fill="var(--ink)" font-size="9" text-anchor="middle">3. Append u1b to activePath → Commit</text><path d="M434 105 H462" stroke="var(--accent)" stroke-width="1.6"/><path d="M456 101 L464 105 L456 109" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="466" y="42" width="160" height="126" rx="8" fill="var(--accent)"/><text x="546" y="63" fill="var(--on-accent)" font-size="10.5" font-weight="700" text-anchor="middle">After (State B)</text><text x="546" y="88" fill="var(--on-accent)" font-size="9.5" font-weight="600" text-anchor="middle">activePath</text><text x="546" y="106" fill="var(--on-accent)" font-size="9" text-anchor="middle">[u1b]</text><text x="546" y="130" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">savedTails[u1] = [a1,u2,a2]</text><text x="546" y="152" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">Any error rolls back to A</text><text x="320" y="202" fill="var(--muted)" font-size="9.5" text-anchor="middle">Concurrent readers and crash recovery see either State A or State B, never a truncated midpoint</text></svg></div>
<p class="alma-figure-caption">Figure 8.1 · Single-transaction path replacement in server-go/internal/msgtree</p>

## Run the transaction tests locally

Run two `msgtree` tests from the Alma repository root to verify both mid-path replacement and rollback on an injected failure.

```bash
go -C server-go test ./internal/msgtree -run '^TestInsert(ReplaceMidPath|RollsBackWhole)$' -count=1 -v
```

| Test case | What it runs | Verified outcome |
| --- | --- | --- |
| `TestInsertReplaceMidPath` | Replaces `u1` with `u1b` in `[u1, a1, u2, a2]` | `activePath` becomes `["u1b"]` while `savedTails["u1"]` preserves `["a1","u2","a2"]` |
| `TestInsertRollsBackWhole` | Injects a SQLite trigger that aborts on `INSERT` | Earlier truncation rolls back completely; `activePath` stays `["u1","a1"]` |

### Source walkthrough: transaction scope and `defer tx.Rollback()`

Start with `Insert`. Calling `defer tx.Rollback()` right after `db.BeginTx` is a standard Go safety pattern: any early error return unwinds every write, while calling `Rollback` after a successful `Commit` is a no-op.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>msgtree/<wbr>msgtree.go:94–111</code></figcaption>

```go
func Insert(ctx context.Context, db *sql.DB, req Request) error {
	if !insertable(req) {
		return ErrDefer
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err := insertTx(ctx, tx, req); err != nil {
		return err
	}
	if TxHook != nil {
		TxHook()
	}
	if err := tx.Commit(); err != nil {
		return err
	}
```

</figure>

Inside `insertTx`, steps 1 and 2 truncate the tail into `savedTails` and insert the new row on the exact same `tx`.

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>msgtree/<wbr>msgtree.go:196–234</code></figcaption>

```go
	// 1. beginReplaceAtSlot.
	if req.ReplaceAt != "" {
		path := pathOf(meta)
		idx := -1
		for i, v := range path {
			if s, ok := v.(string); ok && s == req.ReplaceAt {
				idx = i
				break
			}
		}
		if idx != -1 {
			tail := append([]any{}, path[idx+1:]...)
			saved := jsonx.NewObject()
			switch st := meta.Val("savedTails"); {
			case !jsonx.Truthy(st):
			default:
				so, ok := jsonx.AsObject(st)
				if !ok {
					return ErrDefer // {...array}/{...string}: not reproduced
				}
				saved = so.Clone()
			}
			saved.Set(req.ReplaceAt, tail)
			upd := meta.Clone()
			upd.Set("activePath", append([]any{}, path[:idx]...))
			upd.Set("savedTails", saved)
			if err := t.updateMetadata(upd, true); err != nil {
				return err
			}
		}
	}

	// 2. The row.
	if _, err := tx.ExecContext(ctx, `INSERT INTO "chat_messages" ("id", "thread_id", "parent_id", "slot_id", "depth", "parent_tool_call_id", "message", "timestamp", "metadata", "created_at", "updated_at")
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		req.Row.ID, req.ThreadID, nullable(req.Row.ParentID), req.Row.SlotID, int64(req.Row.Depth), nullable(req.Row.ParentToolCallID),
		req.Row.Message, t.now, metaText(req.Row.Metadata), t.now, t.now); err != nil {
		return fmt.Errorf("%w: insert: %v", ErrDefer, err)
	}
```

</figure>

Notice `ErrDefer` on lines 214 and 233. That pattern recurs across Alma's dual backend: Go handles writes it can reproduce byte-for-byte, and on edge cases it rolls back cleanly and defers to Node's `electron/database-sqlite.ts`. On the Node side, `rollbackFailedReplacement` uses the same `this.sqlite.transaction(...)` wrapper to undo a failed retry.

## Schema upgrade discipline: never edit the schema without a migration

If you add a new column to `electron/database-schema.ts` without a migration, existing desktop installs will crash with `no such column` — Drizzle's schema only defines fresh databases.

Alma runs idempotent `try { this.sqlite.exec('ALTER TABLE ... ADD COLUMN ...'); } catch {}` statements at startup in `electron/database-sqlite.ts`. Older databases pick up the new column automatically, already-migrated databases skip it silently, and user chat history stays intact.

## Practice: trace a failed B17 retry

Your B17 thread sits at `[u1, a1, u2, a2]`. You retry `a1` to produce `a1v2`.

1. After `a1v2` commits, what are `activePath` and `savedTails["a1"]`?
2. If generation fails before any usable text arrives and `rollbackFailedReplacement` runs, what happens to `a1`, `[u2, a2]` and `a1v2`?

<details><summary>Check your answer</summary><p>1. activePath becomes [u1, a1v2], savedTails["a1"] stores [u2, a2], and the old rows stay in chat_messages. 2. After rollback, activePath returns to [u1, a1, u2, a2], savedTails["a1"] is cleared, and the provisional a1v2 row is deleted.</p></details>

Having seen Go return `ErrDefer` to fall back to Node, the next chapter traces [how a single request crosses Alma's Go and Node dual backend](dual-backend-routing.html).

Source excerpts from Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
