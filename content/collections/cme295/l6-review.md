---
slug: l6-review
title: 第六讲复习：信息、行动与控制分层检查
collection: cme295
lecture: 6
description: 用端到端流程、7 层验收对照表、9 题数字与概念自测和字幕校正清单，把 RAG、工具、MCP、Harness、记忆与协作全部串通。
order: 130
kind: lesson
status: published
tags: [复习, AI Agents, Evaluation]
---

## 1. 一条主线串起全讲

<div class="flow"><span class="chip">用户目标与硬约束</span><span class="arrow">→</span><span class="chip">检索 / 追问澄清</span><span class="arrow">→</span><span class="chip">模型提议动作</span><span class="arrow">→ 宿主授权执行 →</span><span class="chip">观察、核验与停止</span></div>

学完第六讲，最核心的收获不是“大模型会吐 JSON 调函数”，而是建立起清晰的工程分层观：**信息从哪里来、动作由谁审批执行、结果由谁独立验证、状态怎样保留又不越界**。

## 2. 七层分别验收：别拿错指标骗自己

| 层次 | 真正该验收什么 | 绝不能拿什么蒙混过关 |
| --- | --- | --- |
| 候选检索 | 证据召回覆盖率 + 权限前置过滤 | 生成回答读起来很流畅 |
| 精排重排 | 前列相关性与 RR / NDCG 指标 | 余弦分数看起来很高 |
| 答案生成 | 忠于证据、可定位引用与诚实声明未知 | RAG 随便命中了一个 chunk |
| 工具调用 | 工具名、参数范围、权限、容错与幂等 | JSON 语法能正常解析 |
| Harness | 预算、轮数上限、确认闸门、审计与隔离 | 模型口头承诺“我会安全操作” |
| 压缩与记忆 | 来源、时效、范围、保留禁令与可删改 | 模型嘴上回复“好的，我记住了” |
| 多 Agent 编排 | 清晰分工、独立证据、写文件隔离与成本 | 开了更多 Agent 或“三票一致” |

## 3. 数字与概念自测（9 题）

合上正文，先自己心算或简答，再点开对照解析：

<details><summary>1. 全库相关数 R = 3，top 3 相关性为 [0, 1, 1]，Precision、Recall、RR 与 NDCG 各是多少？</summary><p>Precision = 2/3，Recall = 2/3，RR = 1/2（首个命中在第 2 位）。IDCG 用全库 3 篇算得 1 + 0.63093 + 0.5 = 2.13093，DCG = 0.63093 + 0.5 = 1.13093，因此 NDCG ≈ 0.53072。</p></details>
<details><summary>2. 重排后变成 [1, 1, 0]，哪些指标变了，哪些没变？</summary><p>Precision 和 Recall 依然是 2/3（因为还是命中 2 篇、漏掉第 3 篇）；但 RR 升到 1，DCG 升到 1.63093，NDCG 升到约 0.76536。</p></details>
<details><summary>3. HyDE 生成的假想文档写得很像标准答案，能直接拿来当来源证据引用吗？</summary><p>不能。HyDE 产物只是缩短问句与文档向量距离的检索桥梁，最终事实必须以之后从真实库取回的文档为准。</p></details>
<details><summary>4. 工具名、参数类型和 Schema 校验全通过了，为什么宿主系统依然可能拒绝执行？</summary><p>格式合法不代表获得授权。用户或当前任务可能没有该写操作权限，或者尚未满足人工确认、安全范围和费用预算等条件。</p></details>
<details><summary>5. MCP 的 Host、Client、Server 三个角色里，谁直接面向用户、谁暴露工具能力？</summary><p>Host 是面向用户的宿主应用（管模型、上下文与策略），Client 在 Host 内部负责和 Server 协议通信，Server 暴露 Tools / Resources / Prompts 能力——Server 未必是自主 Agent。</p></details>
<details><summary>6. 把精确到分钟的动态时间放在固定工具定义前面，会对 Prompt Caching 造成什么后果？</summary><p>每次时间一变，前缀匹配就会在开头立刻断开，导致后面一字不差的固定工具定义也无法命中普通前缀缓存。</p></details>
<details><summary>7. 70°F 比 65°F 高多少摄氏度？温控器返回“已设 70°F”是否代表室温立刻到 70°F？</summary><p>温差是 5 × 5/9 ≈ 2.778°C（算温差不要再减 32）。设定值生效不代表房间空气瞬间升温，仍需等待并再次读传感器确认。</p></details>
<details><summary>8. 滑动窗口把早期对话里的“不要购买，只比较”挤丢了，这项限制就算自动取消了吗？</summary><p>没有。那是上下文压缩失误，不是用户撤回限制；关键禁令既要在结构化摘要中保留，也应在执行侧独立把关。</p></details>
<details><summary>9. AGENTS.md、SKILL.md 和 A2A 里的 AgentSkill 是同一个东西吗？</summary><p>不是。AGENTS.md 写项目级持久规则，SKILL.md 封装某类可复用任务配方与脚本资源，A2A AgentSkill 是跨 Agent 协议里对外声明的能力名片。</p></details>

## 4. 字幕误识别与课堂口头简化校正

回看英文字幕或录像时，注意下面这些常见识别错词与口头简化：

| 字幕或口头表述 | 准确理解 |
| --- | --- |
| built / build（谈账单时） | billed（计费） |
| time to leave | time to live（TTL，缓存存活时间） |
| tension relationships | attention relationships（注意力关系） |
| 知识只到截止日 | 参数知识本就有限且不完整，但提示词里仍可提供截止日后的新资料 |
| RAG 只能静态、工具才实时 | 只是课件教学对比；实际检索也可接实时源，工具也可只读 |
| 编码器越大／维度越大越好 | 需在任务集上实测，维度大不保证检索单调变好 |
| 温度 0 保证确定与正确 | 两者都不保证；歧义下温度 0 只会稳定地选错同一个工具 |
| 所有审批已由小模型完成 | 仅描述部分产品实践，高风险动作仍常需规则、沙箱与人工确认 |
| Code 执行不算 tool | 在 Agent 架构里完全可作为受控工具接口，称呼不改变高风险本质 |
| 子 Agent 没有通信 | 特指课件图里子 Agent 间无直连，不是所有框架的普遍定义 |

## 5. 参考脉络与学习边界

本讲脉络串联了：RAG（Lewis 等，2020）、Sentence-BERT（2019）、HyDE、Contextual Retrieval、Cross-encoder、ReAct（Yao 等，2023）、MCP、A2A 与现代 Coding Agent 架构实例。文中额外算例、示意图和安全闸门设计均标明为教学与工程补充。

本讲所有示例均不安装真实 MCP 服务、不操控真实账户或设备、也不复现漏洞利用步骤；课件截图中的模型、价格、软件名单与新闻均保留为当时快照，不作实时事实或生产部署承诺。真正的理解仍需通过动手自测与工程实践来印证。
