---
slug: storage-schema
title: 对话历史与重试分支，怎么安全地落进 SQLite？
description: 拆解 Alma 的线程表与消息树模型，用 Go 事务单测验证重试替换的原子性，以及升级时的无损加列迁移。
collection: alma
order: 70
kind: lesson
status: published
tags: [Alma, SQLite, 消息树, 事务原子性, Go]
---

## 重试回答到一半，切走再回来，后面的对话怎么没了？

假设你在 B17 线程里已经聊了两轮，当前主路径是四条消息：`[u1, a1, u2, a2]`。现在你觉得第一轮的回复 `a1` 不够准确，点了“重新生成（Retry）”。

如果后端按下面两步分开写数据库：

1. 点击重试时，先把线程的 `activePath` 截断成 `[u1]` 并提交。
2. 等模型跑出第一段流式输出（生图或慢模型可能要等几十秒）时，再插入 `a1b` 并追加进 `activePath`。

在第 1 步和第 2 步之间，如果你切到别的会话再切回来，数据库会返回什么？

<details><summary>展开核对，为什么“分两步写”会制造假丢数据？</summary><p>切回来时数据库只会返回 [u1]——a1 以及后面的 u2、a2 全都从主路径里消失了。如果第 2 步还遇到进程崩溃或网络中断，这条线程就会永久停在半截路径上。这就是 CLAUDE.md 第 9 条规则要求“路径替换必须原子化”的原因。</p></details>

## 三张核心表与“线性主路径 + 存档分支”

Alma 把本地数据全部存在 SQLite 里（TypeScript 表定义见 `electron/database-schema.ts`，Go 事务写入实现见 `server-go/internal/msgtree/msgtree.go`）。对初学者而言，先抓住三张表就够看懂 80% 的持久化逻辑：

| 表名 | 存什么 | 关键字段 |
| --- | --- | --- |
| `providers` | 模型服务商与密钥配置 | `id`、`type`、`baseUrl`、启用的 `models` |
| `chat_threads` | 会话元数据与当前分支指针 | `id`、`title`、`metadata`（内含 `activePath` 和 `savedTails`） |
| `chat_messages` | 每条消息的正文与树形位置 | `id`、`thread_id`、`parent_id`、`slot_id`、`depth`、`message` |

注意一个巧妙的设计：**历史版本不会因为重试而被物理删除**。`chat_messages` 里保留所有版本的行；真正决定“当前屏幕上展示哪一条线”的，是 `chat_threads.metadata` 里的两个字段：

- `activePath`：当前活跃分支的消息 ID 列表，比如 `["u1", "a1", "u2", "a2"]`。
- `savedTails`：切换分支时保存下来的“尾巴”。当 `u1` 被编辑成 `u1b` 时，原来的后缀 `["a1", "u2", "a2"]` 会存进 `savedTails["u1"]`，切回 `u1` 时整条尾巴能原样恢复。

<div class="alma-figure-scroll"><svg viewBox="0 0 640 222" role="img" aria-label="SQLite 单事务替换路径示意图：替换前 activePath 为 u1、a1、u2、a2；在同一个 SQLite 事务内依次执行截断并保存 savedTails、插入新行 u1b、更新 activePath 为 u1b；任一步失败全部回滚，并发读连接只能看到旧路径或新路径"><text x="320" y="20" fill="var(--ink)" font-size="12.5" font-weight="700" text-anchor="middle">原子路径替换：同一条 SQLite 事务内完成截断、插行与切路径</text><rect x="14" y="42" width="156" height="126" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="92" y="63" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">替换前（可见状态 A）</text><text x="92" y="88" fill="var(--accent)" font-size="9.5" font-weight="600" text-anchor="middle">activePath</text><text x="92" y="106" fill="var(--ink)" font-size="9" text-anchor="middle">[u1, a1, u2, a2]</text><text x="92" y="132" fill="var(--muted)" font-size="9" text-anchor="middle">savedTails: { old: [q] }</text><text x="92" y="152" fill="var(--muted)" font-size="8.5" text-anchor="middle">编辑 u1 → 新行 u1b</text><path d="M170 105 H198" stroke="var(--accent)" stroke-width="1.6"/><path d="M192 101 L200 105 L192 109" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="202" y="36" width="232" height="138" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.8"/><text x="318" y="56" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">单次 SQLite 事务 (db.BeginTx)</text><rect x="216" y="66" width="204" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="318" y="83" fill="var(--ink)" font-size="9" text-anchor="middle">1. 截断 activePath，尾巴存入 savedTails[u1]</text><rect x="216" y="98" width="204" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="318" y="115" fill="var(--ink)" font-size="9" text-anchor="middle">2. INSERT chat_messages (u1b)</text><rect x="216" y="130" width="204" height="26" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="318" y="147" fill="var(--ink)" font-size="9" text-anchor="middle">3. 追加 u1b 到 activePath → Commit</text><path d="M434 105 H462" stroke="var(--accent)" stroke-width="1.6"/><path d="M456 101 L464 105 L456 109" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="466" y="42" width="160" height="126" rx="8" fill="var(--accent)"/><text x="546" y="63" fill="var(--on-accent)" font-size="10.5" font-weight="700" text-anchor="middle">提交后（可见状态 B）</text><text x="546" y="88" fill="var(--on-accent)" font-size="9.5" font-weight="600" text-anchor="middle">activePath</text><text x="546" y="106" fill="var(--on-accent)" font-size="9" text-anchor="middle">[u1b]</text><text x="546" y="130" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">savedTails[u1] = [a1,u2,a2]</text><text x="546" y="152" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">失败则全量 Rollback 回 A</text><text x="320" y="202" fill="var(--muted)" font-size="9.5" text-anchor="middle">任何并发读者或崩溃重启都不会看到“只截断了旧尾巴、新行还没落盘”的破损中间态</text></svg></div>
<p class="alma-figure-caption">图 8.1 · server-go/internal/msgtree 的单事务替换流程</p>

## 本地实验：验证替换与中途崩溃回滚

在 Alma 仓库根目录运行 `msgtree` 的两条测试，直接观察路径切换和触发器注错后的全量回滚。

```bash
go -C server-go test ./internal/msgtree -run '^TestInsert(ReplaceMidPath|RollsBackWhole)$' -count=1 -v
```

| 测试用例 | 做了什么 | 验证结果 |
| --- | --- | --- |
| `TestInsertReplaceMidPath` | 在 `[u1, a1, u2, a2]` 里用 `u1b` 替换 `u1` | `activePath` 变成 `["u1b"]`，`savedTails["u1"]` 完整保留 `["a1","u2","a2"]` |
| `TestInsertRollsBackWhole` | 用 SQLite 触发器在 `INSERT` 阶段强行报错 `boom` | 前面已经执行过的截断全部回滚，`activePath` 保持 `["u1","a1"]` 不变 |

### 源码跟读：事务边界与 `defer tx.Rollback()`

先看入口函数 `Insert`。Go 里 `defer tx.Rollback()` 是保护事务的惯用写法：只要后面的任何一步提前返回错误，或者在 `Commit()` 之前失败，整个事务都会自动回滚；一旦 `Commit()` 成功，再调用 `Rollback()` 就是无害的空操作。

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

再往里看 `insertTx` 的第 1 步和第 2 步：截断旧尾巴并写入 `savedTails`，紧接着插入新行，全部共用同一个 `tx`。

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

留意第 214 行和第 233 行返回的 `ErrDefer`。这是 Alma 双后端协作的一个重要习惯：Go 侧只承接它能字节级精确复现的写入；遇到异常数据或特殊边界时，先完整回滚，再返回 `ErrDefer` 交给 Node 侧的 `electron/database-sqlite.ts` 处理。Node 侧对应的重试回滚函数叫 `rollbackFailedReplacement`，同样包在 `this.sqlite.transaction(...)` 中。

## 本地数据库的升级纪律：加字段必须写迁移

如果你打算给 Alma 提 PR 加一个新表字段，只改 `electron/database-schema.ts` 会直接把老用户的桌面端搞崩——因为 Drizzle schema 只影响全新创建的库，老用户磁盘上的 SQLite 文件里还没有那一列。

因此 Alma 在 `electron/database-sqlite.ts` 的启动迁移里采用了幂等的 `try { this.sqlite.exec('ALTER TABLE ... ADD COLUMN ...'); } catch {}` 写法：老库自动补齐新列，已经补过的库安静跳过，既不需要维护复杂的版本号表，也不会丢失用户的历史对话。

## 贯穿练习：推演一次失败的 B17 重试

B17 线程当前路径为 `[u1, a1, u2, a2]`，你对 `a1` 发起重试，新回复 ID 为 `a1v2`。

1. 重试成功落库后，`activePath` 和 `savedTails["a1"]` 分别是什么？
2. 如果模型还没吐出有效文字就报错中断，调用 `rollbackFailedReplacement` 之后，旧的 `a1`、后面的 `[u2, a2]` 以及半成品 `a1v2` 各自处于什么状态？

<details><summary>展开核对</summary><p>1. 成功后 activePath 变为 [u1, a1v2]，savedTails["a1"] 存着 [u2, a2]，原来的 a1、u2、a2 行仍然留在 chat_messages 表里。2. 失败回滚后，activePath 恢复为完整的 [u1, a1, u2, a2]，savedTails["a1"] 被清理，半成品 a1v2 从表里物理删除。</p></details>

看清了数据库里“Go 做不完就 `ErrDefer` 回退给 Node”的分工后，下一章我们直接追踪[一条消息怎样穿过 Go 与 Node 双后端](dual-backend-routing.html)。

源码节选自 Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
