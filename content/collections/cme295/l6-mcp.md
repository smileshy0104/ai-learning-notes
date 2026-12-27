---
slug: l6-mcp
title: MCP：统一连接方式，不替你授权
collection: cme295
lecture: 6
description: 用“USB-C 接口”类比与 M×N→M+N 拓扑及 Host/Client/Server 角色示意图，讲清 MCP 的三类能力与信任边界。
order: 70
kind: lesson
status: published
tags: [MCP, Protocol, Tools, Resources]
---

## 1. 为什么需要 MCP？（AI 世界的“USB-C 统一接口”）

PDF 第 87–90 页。假设你有 `3` 个不同的 AI 应用（例如桌面客户端、IDE 插件、内部助手），要对接 `4` 套外部服务（代码仓库、文档库、诗集数据库、日程系统）。如果没有统一标准，每对组合都要手写一套专属连接器，最多要维护 `3 × 4 = 12` 条对接代码，换个模型或换个应用就得重写！

**MCP（Model Context Protocol，模型上下文协议）** 就像硬件里的 USB-C 标准：应用端按同一套协议接入，服务端也按同一套协议暴露能力——概念上把 `3 × 4 = 12` 条网状连线简化成 **`3 + 4 = 7`** 个适配点！（现实中依然存在认证、版本差异、特性支持与部署运维，不能保证总工作量严格按 12 降到 7。）

<div class="l6-figure-scroll"><svg viewBox="0 0 600 245" role="img" aria-label="上半部分对比 3 个应用接 4 个服务的 12 条网状连线与通过 MCP 标准化后的 3+4=7 连接；下半部分展示 User 与 Host 内 MCP Client 通信，再经 MCP 连接 Server 暴露的 Tools、Resources 与 Prompts" style="width:100%;max-width:600px"><text x="142" y="20" fill="var(--ink)" font-size="11.5" font-weight="700" text-anchor="middle">无标准：3 × 4 = 12 条逐对连接</text><rect x="24" y="34" width="66" height="22" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="57" y="49" fill="var(--ink)" font-size="9.5" text-anchor="middle">应用 1</text><rect x="24" y="64" width="66" height="22" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="57" y="79" fill="var(--ink)" font-size="9.5" text-anchor="middle">应用 2</text><rect x="24" y="94" width="66" height="22" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="57" y="109" fill="var(--ink)" font-size="9.5" text-anchor="middle">应用 3</text><rect x="192" y="28" width="68" height="19" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="226" y="41" fill="var(--muted)" font-size="9" text-anchor="middle">服务 1</text><rect x="192" y="52" width="68" height="19" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="226" y="65" fill="var(--muted)" font-size="9" text-anchor="middle">服务 2</text><rect x="192" y="76" width="68" height="19" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="226" y="89" fill="var(--muted)" font-size="9" text-anchor="middle">服务 3</text><rect x="192" y="100" width="68" height="19" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="226" y="113" fill="var(--muted)" font-size="9" text-anchor="middle">服务 4</text><path d="M90 45 L192 38 M90 45 L192 62 M90 45 L192 86 M90 45 L192 110 M90 75 L192 38 M90 75 L192 62 M90 75 L192 86 M90 75 L192 110 M90 105 L192 38 M90 105 L192 62 M90 105 L192 86 M90 105 L192 110" stroke="var(--muted)" stroke-width="0.9" opacity="0.65"/><line x1="292" y1="16" x2="292" y2="124" stroke="var(--line)" stroke-dasharray="3 3"/><text x="446" y="20" fill="var(--accent)" font-size="11.5" font-weight="700" text-anchor="middle">MCP 标准化：3 + 4 = 7 个适配点</text><rect x="314" y="34" width="64" height="22" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="346" y="49" fill="var(--ink)" font-size="9.5" text-anchor="middle">应用 1</text><rect x="314" y="64" width="64" height="22" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="346" y="79" fill="var(--ink)" font-size="9.5" text-anchor="middle">应用 2</text><rect x="314" y="94" width="64" height="22" rx="5" fill="var(--soft)" stroke="var(--accent)"/><text x="346" y="109" fill="var(--ink)" font-size="9.5" text-anchor="middle">应用 3</text><rect x="418" y="34" width="52" height="82" rx="7" fill="var(--accent)"/><text x="444" y="79" fill="var(--on-accent)" font-size="12" font-weight="700" text-anchor="middle">MCP</text><rect x="508" y="28" width="68" height="19" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="542" y="41" fill="var(--ink)" font-size="9" text-anchor="middle">服务 1</text><rect x="508" y="52" width="68" height="19" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="542" y="65" fill="var(--ink)" font-size="9" text-anchor="middle">服务 2</text><rect x="508" y="76" width="68" height="19" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="542" y="89" fill="var(--ink)" font-size="9" text-anchor="middle">服务 3</text><rect x="508" y="100" width="68" height="19" rx="4" fill="var(--selected)" stroke="var(--accent)"/><text x="542" y="113" fill="var(--ink)" font-size="9" text-anchor="middle">服务 4</text><path d="M378 45 H418 M378 75 H418 M378 105 H418 M470 38 H508 M470 62 H508 M470 86 H508 M470 110 H508" stroke="var(--accent)" stroke-width="1.5"/><line x1="16" y1="136" x2="584" y2="136" stroke="var(--line)" stroke-dasharray="3 3"/><text x="300" y="155" fill="var(--ink)" font-size="11.5" font-weight="700" text-anchor="middle">MCP 架构里的三个角色与三类能力（诗集服务例）</text><rect x="18" y="174" width="70" height="46" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="53" y="201" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">用户</text><path d="M90 197 H118" stroke="var(--accent)" stroke-width="1.6"/><path d="M112 193 L119 197 L112 201" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="122" y="164" width="174" height="66" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="209" y="182" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">MCP Host（如桌面应用）</text><text x="209" y="197" fill="var(--muted)" font-size="9" text-anchor="middle">管界面、模型、上下文与权限</text><rect x="148" y="203" width="122" height="20" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="209" y="216" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">内置 MCP Client</text><path d="M298 197 H344" stroke="var(--accent)" stroke-width="1.8"/><path d="M338 192 L346 197 L338 202" fill="none" stroke="var(--accent)" stroke-width="1.8"/><text x="321" y="189" fill="var(--muted)" font-size="8.5" text-anchor="middle">标准协议</text><rect x="348" y="164" width="234" height="66" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="465" y="182" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">MCP Server（能力提供方）</text><rect x="358" y="192" width="68" height="28" rx="4" fill="var(--accent)"/><text x="392" y="210" fill="var(--on-accent)" font-size="9.5" font-weight="600" text-anchor="middle">Tools</text><rect x="432" y="192" width="70" height="28" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="467" y="210" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Resources</text><rect x="508" y="192" width="64" height="28" rx="4" fill="var(--card)" stroke="var(--accent)"/><text x="540" y="210" fill="var(--ink)" font-size="9.5" font-weight="600" text-anchor="middle">Prompts</text></svg></div>
<p class="l6-figure-caption">图 1 · MCP 如何将网状适配标准化，以及 Host / Client / Server 与三类能力的关系（教学示意，对应 PDF 第 87–90 页）。</p>

## 2. 三个角色各自管什么？

| 角色 | 职责 |
| --- | --- |
| **Host（宿主应用）** | 直接面向用户的程序（如 Claude Desktop、IDE），统一管理模型、连接、上下文和权限策略 |
| **Client（客户端组件）** | 藏在 Host 内部，负责按 MCP 协议与某一个 Server 建立通信 |
| **Server（能力服务端）** | 对外暴露工具、资源和提示模板，背后可以去调自己的数据库或业务 API |

再次提醒：不是大模型权重自己连上网去调 Server，而是 Host / Client 代为通信；接了 5 个 MCP Server 也绝不等于系统里有 5 个自主 Agent。

## 3. MCP 暴露的三类能力：Tools、Resources、Prompts

以课件里的<strong>“给爱读诗的泰迪熊推荐诗集”</strong> MCP Server 为例，三者的分工非常清晰：

- **Tools（工具，可执行动作）**：如 `find`（查某本诗集）、`recommend`（推荐新书）等可调用接口。
- **Resources（资源，可读数据）**：如经用户授权的“泰迪熊已有藏书清单”“热门榜单”，供宿主读取并塞进上下文参考。
- **Prompts（提示模板，快捷工作流入口）**：如“按泰迪熊口味推荐诗集”的可复用模板。

切记区分边界：Resource 不是“另一个带副作用的工具”，Server 提供的 Prompt 模板也绝不会凭空拥有比宿主规则更高的指令优先级；具体控制权和调用方式仍由客户端和协议版本决定。

## 4. 标准化不解决哪些关键问题？（协议兼容 ≠ 安全可信）

好比所有插头都换成了 USB-C，并不代表路边捡来的陌生 U 盘就可以随便插进电脑！MCP 同样**不自动解决**：

- **工具描述写得好不好**：前面讲的工具文档打磨与评估问题在 MCP 里完全一样存在。
- **服务可不可信、权限够不够小**：仍需要身份认证、最小权限、来源审查、输入输出校验与操作审计。
- **密钥与数据防泄漏**：后端密钥绝不能交给模型或塞进普通工具结果；远程 Server 返回的一切文本都必须当作外部不可信数据，且只在用户授权范围内外传必要信息。

本文仅讲解协议角色，没有安装真实 Server，也没有访问任何账户；课件里的协议片段按时点理解，不承诺直接兼容当前所有 SDK 版本。

## 5. MCP 和普通 Function Calling、A2A 有什么区别？

三者处在完全不同的层次，**不是互相取代的关系**：

- **Function Calling**：定义**模型本身**怎样输出结构化工具请求。
- **MCP**：定义**宿主应用**怎样用统一协议连接外部工具和数据提供方（宿主常把 MCP Server 里的工具翻译成模型懂的 Function Calling Schema）。
- **A2A（Agent2Agent）**：在 [Harness 篇](l6-harness.html) 讨论，关注的是**多个 Agent 之间**如何互相发现能力并委派任务。

## 理解检查

<details><summary>接入一个 MCP Server，就意味着系统多了一个自主思考的 AI Agent 吗？</summary><p>不是。MCP Server 可以只是普通的数据查询或接口服务，内部完全不需要有大模型或自主循环。</p></details>
<details><summary>只要某个远程服务严格遵守 MCP 协议标准，就可以放心直接授权给它吗？</summary><p>绝对不行。协议兼容只说明“接口说同一种语言”，不代表服务可信；来源审查、身份认证、最小权限和确认边界依然必不可少。</p></details>

来源：PDF 第 87–90 页；连接数对比、USB-C 类比、角色图与信任边界为教学补充。
