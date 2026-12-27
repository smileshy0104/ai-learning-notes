---
slug: l6-memory
title: 压缩与记忆：腾空间不等于永久记住
collection: cme295
lecture: 6
description: 用 10,000 token 上下文预算条与短期压缩/长期记忆分层图，讲清删除、滑窗、结构化摘要怎样保住早期约束，以及记忆污染防控。
order: 100
kind: lesson
status: published
tags: [Compaction, Context, Memory]
---

## 1. 窗口塞满之前，就必须留好“余量”

PDF 第 128–136 页。Agent 跑起 ReAct 循环后，每多调一次工具，就把请求、大段返回结果和回答继续往上下文里追加，窗口很快就会吃紧。

一个常见工程失误是“等上下文刚好 100% 塞满才压缩”——到那时连下一次工具返回和模型自己的回答都装不下了！必须提前做好**上下文预算切分**。看一个教学预算：假设可用窗口 `10,000` token，先划出固定指导 `1,000`、预留给下次工具返回 `1,000`、预留给模型输出 `2,000`，留给历史对话的上限就只有 **`6,000` token**！（真实计数依赖具体 tokenizer 与 API 规则，这里只是清晰展示预留思路。）

<div class="l6-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="10,000 token 上下文预算与双层记忆架构：上方展示短期上下文窗口切分为固定指导 1000、历史预算 6000（满前触发删除/滑窗/结构化摘要）、工具返回预留 1000、输出预留 2000；下方展示外部持久化长期记忆库通过记忆工具写入或 RAG 跨会话回流" style="width:100%;max-width:600px"><text x="16" y="20" fill="var(--ink)" font-size="12" font-weight="700">1）短期上下文窗口预算（教学例：10,000 token，提前留余量）</text><rect x="16" y="34" width="56" height="44" rx="5" fill="var(--accent)"/><text x="44" y="54" fill="var(--on-accent)" font-size="9.5" font-weight="700" text-anchor="middle">固定指导</text><text x="44" y="68" fill="var(--on-accent)" font-size="9" text-anchor="middle">1,000</text><rect x="76" y="34" width="336" height="44" rx="5" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="244" y="53" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">对话与工具历史预算：最多 6,000 token</text><text x="244" y="69" fill="var(--ink)" font-size="9.5" text-anchor="middle">逼近上限 → 触发 Compaction（删除 / 滑窗 / 结构化摘要）</text><rect x="416" y="34" width="56" height="44" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="444" y="54" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">工具预留</text><text x="444" y="68" fill="var(--muted)" font-size="9" text-anchor="middle">1,000</text><rect x="476" y="34" width="108" height="44" rx="5" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="530" y="54" fill="var(--muted)" font-size="9.5" font-weight="600" text-anchor="middle">生成输出预留</text><text x="530" y="68" fill="var(--muted)" font-size="9" text-anchor="middle">2,000</text><line x1="16" y1="96" x2="584" y2="96" stroke="var(--line)" stroke-dasharray="3 3"/><text x="16" y="116" fill="var(--accent)" font-size="12" font-weight="700">2）短期上下文（会清/会压缩） vs 长期记忆（跨会话外部持久化）</text><rect x="16" y="130" width="236" height="58" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="134" y="151" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">当前会话上下文（Short-term）</text><text x="134" y="168" fill="var(--muted)" font-size="9.5" text-anchor="middle">随任务推进膨胀；压缩必保留目标与禁令</text><text x="134" y="181" fill="var(--muted)" font-size="9" text-anchor="middle">会话结束即散，不自动改写模型权重</text><path d="M254 149 H336" stroke="var(--accent)" stroke-width="1.6"/><path d="M330 145 L337 149 L330 153" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="295" y="143" fill="var(--accent)" font-size="9" text-anchor="middle">Memory 工具写入</text><path d="M336 168 H254" stroke="var(--diagram-arrow)" stroke-width="1.6"/><path d="M260 164 L253 168 L260 172" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.6"/><text x="295" y="181" fill="var(--muted)" font-size="9" text-anchor="middle">跨会话 RAG</text><text x="295" y="192" fill="var(--muted)" font-size="9" text-anchor="middle">检索注入</text><rect x="340" y="130" width="244" height="58" rx="8" fill="var(--accent)"/><text x="462" y="151" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">外部持久记忆库（Long-term）</text><text x="462" y="168" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">记录偏好/事实 + 来源 + 时间 + 主体范围</text><text x="462" y="181" fill="var(--on-accent)" font-size="9" text-anchor="middle">支持更正、过期失效与删除；防注入污染</text><text x="300" y="209" fill="var(--muted)" font-size="10" text-anchor="middle">模型嘴上说“我记住了”≠ 已写入持久库；摘要里漏掉禁令 ≠ 用户取消了限制</text></svg></div>
<p class="l6-figure-caption">图 1 · 上下文窗口预算切分与短期压缩 / 长期持久记忆分层示意（教学示意，对应 PDF 第 128–136 页）。</p>

## 2. 三种 Compaction（上下文压缩）策略与隐患

当历史快撞上 `6,000` token 上限时，课件总结了三种常见腾空间策略（工程上常组合使用）：

| 策略 | 做法 | 最大隐患 |
| --- | --- | --- |
| **删除（Deletion）** | 删掉早先用完即弃的冗长工具输出 | 误删后面还要核对的原始证据 |
| **滑动窗口（Sliding window）** | 按时间只保留最近几轮对话 | **把最早交代的目标和禁止事项顺手挤丢了！** |
| **结构化摘要（Summarization）** | 把前面一大段压缩成带固定栏位的短摘要 | 仍是有损压缩——可能漏条件、改语义、把猜测写成既成事实 |

最要命的教训是：**“越新”不等于“越重要”！** 用户在第一句立下的禁令（例如“**不要购买，只比较**”），往往是整场任务最重要的红线，绝不能因为经过三轮比价搜索就被滑窗挤出上下文。

点击下面实验切换两种压缩方式，看“只留最近结果”怎样把禁令弄丢，而结构化摘要如何稳住关键约束：

<!-- lab:l6-compaction -->

## 3. 结构化摘要怎么写才稳？（参考 Pi 栏目思路）

课件以极简编程 Agent **Pi** 的压缩格式为例，把关键信息按固定栏位锁死：

- **当前目标与硬约束**：要做什么，以及哪些动作**明确未授权/禁止**。
- **已完成进度与证据**：分清“计划过”和“已实际执行成功”。
- **剩余待办与未解错误**：接下来还要核对或请用户拍板的事。
- **可回查引用（References）**：来源 ID、文件路径、行号与时间戳，方便随时翻回原记录。

摘要永远不是无损压缩——关键结论要能回查原文；同时绝不能把网页里夹带的恶意注入指令总结成“用户的要求”，且要保持工具调用与返回在协议上的合法配对。

## 4. Short-term（短期上下文）与 Long-term（长期记忆）

- **短期记忆（Short-term memory）**：其实就是“当前对话窗口”的通俗说法，会话一关就没了。
- **长期记忆（Long-term memory）**：把跨会话需要保留的偏好、事实或进度写进**外部持久存储**（数据库或文件），下次新会话再捞回来注入上下文——注意这**不是**实时修改大模型权重！

课件给出两条长期记忆路线：**对过往对话跑 RAG 检索**，或者提供显式的 **Memory 工具**（检测到用户偏好线索后写入结构化条目）。每条记忆至少应附带**来源、时间、主体范围**，并分清长期稳定偏好与临时念头：“去年考虑买过熊”不等于“每次都要买熊”，旧住址不等于现在的地址——过时、冲突和隐私信息必须允许更正、过期和删除。

## 5. 长期记忆也会被“投毒”（Memory Poisoning）

外部网页或陌生文档里的文本，绝不能自行触发写入一条高权限的“永久规则”。写入记忆前要核实它确实来自授权用户且在允许范围内，避免无必要地永久保存密码、精确行踪或他人隐私。即使检索命中了历史记忆，它也只是**带来源的参考证据**，绝不是能绕过当前宿主权限的新命令。

## 理解检查

<details><summary>模型在对话框里回复“好的，我记住了”，就能说明信息已经写进长期持久存储了吗？</summary><p>不一定。必须有实际的 Memory 写入工具调用并返回成功结果；否则这句话只停留在当前对话上下文里，换新会话就丢了。</p></details>
<details><summary>上下文压缩后的摘要里漏掉了早期的“禁止购买”，是不是就代表可以执行购买了？</summary><p>绝对不是！那是摘要遗漏，不是用户撤回限制。高风险约束不仅要在结构化摘要里重点保留，更必须在执行端的权限与确认闸门里独立把关。</p></details>

来源：PDF 第 128–136 页；10,000 token 预算图、双层记忆示意与保真/防污染原则为教学与工程补充。
