---
slug: l6-orchestration
title: 多 Agent 编排：分工不是免费能力放大器
collection: cme295
lecture: 6
description: 用 Subagents vs Agent Team 拓扑与并行耗时/上下文复制示意图，讲清任务拆分、文件写冲突隔离、多数票幻觉与最小权限防守。
order: 120
kind: lesson
status: published
tags: [Subagents, Agent teams, Orchestration, Safety]
---

## 1. 两种多 Agent 协作图景：主从派活 vs 队友协作

PDF 第 147–149 页。当单个 Agent 忙不过来、或者想把独立子调查并行跑完时，课件展示了两种典型编排模式：

- **Subagents（主从派活）**：主 Agent 把清晰子任务派发给多个子 Agent，子 Agent 各自干完只向主 Agent 回报结果，彼此不直接聊天。
- **Agent Team / Swarm（队友协作）**：多个成员共享一张任务板与消息通道，能互相同步进展、认领和协同推进。

澄清两点边界：课件里“Subagents 无通信”指的是图中子 Agent 之间没有直连，不是所有框架都禁止通信；而 Agent Team 也**绝不意味着**队员可以绕过主控、权限边界或费用预算。

<div class="l6-figure-scroll"><svg viewBox="0 0 600 225" role="img" aria-label="Subagents 主从模式与 Agent Team 队友模式拓扑对比，以及并行耗时与上下文复制成本示意：4s 与 6s 两独立任务加 1s 汇总，串行 11s 并行理想 7s，但主任务加 3 子任务各带 1000 token 背景共消耗 4000 token" style="width:100%;max-width:600px"><text x="142" y="20" fill="var(--ink)" font-size="11.5" font-weight="700" text-anchor="middle">Subagents（主从派活）</text><rect x="92" y="32" width="100" height="28" rx="6" fill="var(--accent)"/><text x="142" y="50" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">主 Agent</text><path d="M120 60 L66 86 M142 60 V86 M164 60 L218 86" stroke="var(--accent)" stroke-width="1.5"/><rect x="26" y="88" width="70" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="61" y="106" fill="var(--ink)" font-size="9.5" text-anchor="middle">子 Agent A</text><rect x="107" y="88" width="70" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="142" y="106" fill="var(--ink)" font-size="9.5" text-anchor="middle">子 Agent B</text><rect x="188" y="88" width="70" height="28" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="223" y="106" fill="var(--ink)" font-size="9.5" text-anchor="middle">子 Agent C</text><text x="142" y="132" fill="var(--muted)" font-size="9" text-anchor="middle">各自干完回报主控，互不直连</text><line x1="292" y1="16" x2="292" y2="140" stroke="var(--line)" stroke-dasharray="3 3"/><text x="446" y="20" fill="var(--accent)" font-size="11.5" font-weight="700" text-anchor="middle">Agent Team（队友协作）</text><rect x="372" y="32" width="148" height="24" rx="5" fill="var(--selected)" stroke="var(--accent)"/><text x="446" y="48" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">共享任务板 + 消息通道</text><rect x="318" y="84" width="74" height="28" rx="5" fill="var(--accent)"/><text x="355" y="102" fill="var(--on-accent)" font-size="9.5" font-weight="600" text-anchor="middle">队友 1</text><rect x="409" y="84" width="74" height="28" rx="5" fill="var(--accent)"/><text x="446" y="102" fill="var(--on-accent)" font-size="9.5" font-weight="600" text-anchor="middle">队友 2</text><rect x="500" y="84" width="74" height="28" rx="5" fill="var(--accent)"/><text x="537" y="102" fill="var(--on-accent)" font-size="9.5" font-weight="600" text-anchor="middle">队友 3</text><path d="M355 84 L408 56 M446 84 V56 M537 84 L484 56 M392 98 H409 M483 98 H500" stroke="var(--accent)" stroke-width="1.4"/><text x="446" y="132" fill="var(--muted)" font-size="9" text-anchor="middle">可互通进展，但仍须划分写文件边界</text><line x1="16" y1="146" x2="584" y2="146" stroke="var(--line)" stroke-dasharray="3 3"/><text x="300" y="166" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">算清两笔账：墙钟时间变短 ≠ 总成本变便宜</text><rect x="20" y="176" width="268" height="34" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="154" y="191" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">两独立任务（4s + 6s）+ 汇总 1s</text><text x="154" y="204" fill="var(--accent)" font-size="9.5" font-weight="700" text-anchor="middle">串行 11s → 并行理想 max(4, 6) + 1 = 7s</text><rect x="306" y="176" width="274" height="34" rx="6" fill="var(--card)" stroke="var(--accent)"/><text x="443" y="191" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">主控 + 3 子任务各带 1,000 token 背景</text><text x="443" y="204" fill="var(--muted)" font-size="9.5" text-anchor="middle">仅背景副本就达 4 × 1,000 = 4,000 token</text></svg></div>
<p class="l6-figure-caption">图 1 · Subagents 与 Agent Team 拓扑对比，以及并行耗时与上下文复制成本示意（教学示意，对应 PDF 第 147–149 页）。</p>

## 2. 什么任务适合拆？写冲突怎么防？

最适合拆给子 Agent 的，是**边界清晰、输入输出明确、可以独立验收**的任务（例如并行查文档、分模块跑测试、独立审阅代码）。注意：需要强推理和能否委派是两回事，子任务未必都是简单活。

两条铁律决定拆完会不会越帮越忙：
1. **有依赖按顺序，真独立才并行**。
2. **绝不让多个 Agent 同时乱改同一个文件**——否则极易互相覆盖。工程上应通过独立工作区/Git 分支（worktree）、明确单一写入负责人和受控合并来隔离写冲突。

## 3. 时延账和成本账要分开算

- **墙钟时间（Latency）**：假设两项真正独立的任务分别耗时 `4` 秒和 `6` 秒，主控调度与汇总花 `1` 秒。串行要 `4 + 6 + 1 = 11` 秒，并行理想只需 `max(4, 6) + 1 = 7` 秒（前提是无依赖、无排队、无资源争抢）。
- **Token 成本（Cost）**：每个子 Agent 都是一个全新的上下文会话！如果主任务加 `3` 个子任务各自重复携带 `1,000` token 背景，单单背景副本就计入 `(1 + 3) × 1,000 = 4,000` token 输入——**没有所谓“共享一份免费上下文”**（尽管前缀缓存可能分摊部分费用，通信和返工仍可能推高总账单）。这也解释了为什么像 Pi 这样的极简 Harness 刻意克制滥用子 Agent。

## 4. 汇总结果时警惕“三票一致”的幻觉

主控接收子 Agent 回报时，必须要求附带**原始来源、操作记录、实际测试输出、未解问题和明确产物**，由主控独立核查再合并。

千万警惕“多数票幻觉”：如果 3 个 Agent 用的是同一个底层模型、读的是同一份过时文档，它们的错法高度相关，**“三份报告结论一致”绝不等于独立的事实证据**！同样，工具返回、子 Agent 报告和队友消息全都是待核查数据，绝不能自动升级成新权限；取消任务后还要核实是否存在在途未停的副作用。

## 5. 辩证阅读进展新闻与安全漏洞

PDF 第 150–151 页并列展示了两面：多 Agent 协作在数学/科研探索上已能产出亮眼进展，但赋予 Agent 过大权限也在现实里引发过真实安全事故（课件提及 Hugging Face 安全事件与 METR 研究线索——按课件时点作学习线索，不作独立事实核验）。

防守的核心永远是五件事：**最小权限、网络/文件隔离、外部内容一律不可信、敏感动作人工确认、全链路审计与随时急停**。绝不能因为“大家是合作队友”，就让任意成员拿到其他成员的全部凭据，或让外部消息直接触发本机命令。

## 6. 最小可行系统往往更强

先问自己：**单个 Agent + 清晰工具能不能把活干完？** 如果固定工作流能稳稳搞定，就别上单 Agent；单 Agent 能搞定，就别硬拆多 Agent。多加成员必须有可测量的速度或质量收益，**Agent 数量本身绝不是质量指标**。

## 理解检查

<details><summary>让两个 Agent 同时编辑同一个源代码文件，一定会让任务更快完成吗？</summary><p>不会。无隔离的并发写入极易造成相互覆盖、语法冲突和反复返工；通常需要切分不相交文件范围、使用独立分支/工作区或指定单一写入者。</p></details>
<details><summary>三个子 Agent 分别汇报了完全一致的结论，就可以省掉核对原始来源这一步吗？</summary><p>不能。它们可能共享同一个底层模型偏差或同一份错误资料，错误高度相关；独立证据与核查不可省略。</p></details>

来源：PDF 第 147–152 页；拓扑与时延/上下文成本示意图、写隔离与独立验收原则为教学与工程补充。文中未启动真实子 Agent 或远程操作。
