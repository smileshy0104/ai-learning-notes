---
slug: l6-harness
title: Harness 与 ReAct：让动作进入可控反馈循环
collection: cme295
lecture: 6
description: 用“发动机 vs 车身”类比和 ReAct 闭环示意图，结合 65°F→70°F 温控案例讲清观察、计划、授权执行、核验停止与 A2A 协议。
order: 90
kind: lesson
status: published
tags: [Harness, ReAct, Agent loop, A2A]
---

## 1. Harness 到底是什么？（发动机与车身）

PDF 第 103–106 页。前面讲了检索、工具、路由和缓存，但把它们真正拧成一个能干活的 AI Agent 的外壳，在 2026 年的工程圈里叫 **Harness（工程脚手架 / 运行框架）**。

课件给了一个非常形象的类比：**大模型（Model）就像汽车发动机，Harness 就是包在发动机外面的整套底盘、变速箱、方向盘、油箱和刹车系统**——它涵盖工具集、动作编排顺序、上下文本地状态、压缩策略、长期记忆、外围提示词和 Guardrails（安全护栏）。

发动机太弱，再好的底盘也跑不快；底盘和刹车没做好，再强的发动机也开不上路。两者缺一不可——同时也要知道，这是一种工程概括，并非规定每个 Harness 都必须长着一模一样的模块。

## 2. ReAct 循环的核心：边看结果、边改下一步

PDF 第 107–123 页。有了工具之后，真实任务往往不是调一次就结束，而是像人干活一样<strong>“看一眼现状 → 想下一步 → 动手试 → 再看反馈”</strong>，这就是经典的 **ReAct（Reason + Act）** 闭环：

<div class="l6-figure-scroll"><svg viewBox="0 0 600 205" role="img" aria-label="ReAct 闭环示意图：输入目标进入 Observe 观察现状，流向 Plan 规划工具，经宿主权限确认后进入 Act 执行，再将工具结果回传 Observe 循环，满足证据与停止条件后输出最终回答" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">ReAct 反馈循环（温控例：小熊冷 → 测 65°F → 设 70°F → 核验）</text><rect x="14" y="64" width="84" height="52" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="56" y="86" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">输入目标</text><text x="56" y="103" fill="var(--muted)" font-size="9.5" text-anchor="middle">“小熊好冷”</text><path d="M100 90 H126" stroke="var(--accent)" stroke-width="1.8"/><path d="M120 85 L128 90 L120 95" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="130" y="38" width="328" height="128" rx="10" fill="var(--card)" stroke="var(--accent)" stroke-dasharray="5 3"/><text x="294" y="54" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">Harness 托管的 ReAct 反馈循环（受预算、轮数与权限约束）</text><rect x="144" y="66" width="90" height="44" rx="6" fill="var(--selected)" stroke="var(--accent)"/><text x="189" y="85" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">1. Observe</text><text x="189" y="100" fill="var(--ink)" font-size="9" text-anchor="middle">已知状态/读数</text><path d="M236 88 H254" stroke="var(--accent)" stroke-width="1.6"/><path d="M249 84 L255 88 L249 92" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="257" y="66" width="86" height="44" rx="6" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="300" y="85" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">2. Plan</text><text x="300" y="100" fill="var(--muted)" font-size="9" text-anchor="middle">选工具与参数</text><path d="M345 88 H363" stroke="var(--accent)" stroke-width="1.6"/><path d="M358 84 L364 88 L358 92" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="366" y="66" width="82" height="44" rx="6" fill="var(--accent)"/><text x="407" y="85" fill="var(--on-accent)" font-size="10.5" font-weight="700" text-anchor="middle">3. Act</text><text x="407" y="100" fill="var(--on-accent)" font-size="9" text-anchor="middle">审批后执行</text><path d="M407 112 V134 H189 V114" fill="none" stroke="var(--accent)" stroke-width="1.6"/><path d="M185 119 L189 112 L193 119" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="294" y="154" fill="var(--muted)" font-size="9.5" text-anchor="middle">工具返回新证据（如 65°F、设定 70°F）→ 进入下一轮核验</text><path d="M460 90 H494" stroke="var(--accent)" stroke-width="1.8"/><path d="M488 85 L496 90 L488 95" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="498" y="64" width="88" height="52" rx="7" fill="var(--accent)"/><text x="542" y="86" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">最终输出</text><text x="542" y="103" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">满足证据停止</text><text x="300" y="186" fill="var(--muted)" font-size="10" text-anchor="middle">停止条件必须由系统硬控制（成功证据 / 最大轮数 / 预算 / 连续报错 / 用户取消），不能只靠模型自称满意</text></svg></div>
<p class="l6-figure-caption">图 1 · Harness 托管的 ReAct 反馈循环与停止控制（教学示意，对应 PDF 第 105–123 页）。</p>

课堂上还有个常见误解：ReAct 里的 Observe / Plan 只是每步工具交互前后必需的归纳与决策步骤，**并不等于一定要开启专门的推理模型，也不要求把隐藏思维链全盘晒给用户**——界面完全可以只展示简明计划、工具调用记录和可核实的证据。

## 3. 温控案例：别把“改了设定值”当成“房间瞬间变暖”

课件例子：用户说“我的泰迪熊冷了”。Agent 第 1 轮先读室温，传感器报 **65°F**；判断偏凉，第 2 轮提议调到 **70°F**。

先补一个容易算错的单位换算：
- `65°F = (65 − 32) × 5/9 ≈ 18.333°C`
- `70°F = (70 − 32) × 5/9 ≈ 21.111°C`
- **温差 `5°F = 5 × 5/9 ≈ 2.778°C`**（注意算**温差**时绝不能再减 32！）

再看工程上两条至关重要的细节：
1. **设定值 ≠ 真实室温**：温控器返回“已设定 70°F”只证明指令生效，暖气把房间空气加热需要时间，绝不能立刻对用户撒谎说“房间现在已经 70°F 了”！
2. **绝对设定优于增量重试**：课件示范了 `increase_temperature(value=5)`，但工程里“加 5°F”这种非幂等增量调用一旦遇到网络超时重试，就会被加两次变成 +10°F！实际工程更偏好**绝对目标设定（set to 70°F）+ 操作 ID + 读回核验**。

在下面合成实验里依次点过三步，体会“观察 → 计划 → 设定已核验”三者证据边界的差异（无真实设备连接）：

<!-- lab:l6-react -->

## 4. 停止条件绝不能只靠“模型觉得满意”

一个失控的 Agent 循环会一直调工具烧光预算，甚至把报错反复重试到编造出“成功”。Harness 必须提供硬性停止条件：**明确的任务成功证据、最大循环轮数、时间/费用预算上限、连续报错熔断、工具不可用降级和用户随时取消**。涉及外部副作用时，取消也未必能撤回已发出去的请求，必须如实回报当前状态。

## 5. 什么时候用普通 Workflow，什么时候才用 Agent？

像“低于 68°F 就自动开暖气”这种固定规则，用十行普通 `if/else` 程序写完既省钱又 100% 可控，根本不需要上 LLM！只有当目标用自然语言表达、条件模糊、需要动态选工具和根据反馈灵活调整时，才轮到 Agent 出场。

而且让 LLM 参与决策，**不代表把安全刹车也交给 LLM 自己踩**——权限、沙箱、数值安全范围和人类确认必须在 Harness 里设独立代码校验点，不能只在系统提示词里写一句“请你安全操作”。

## 6. A2A（Agent2Agent）：当多个 Agent 需要跨边界协作

PDF 第 124–127 页把视野放大一步：如果屋里同时有温控 Agent、人体感应 Agent、空气质量 Agent 和能耗管理 Agent，它们怎么互相说话？

**A2A（Agent2Agent Protocol）** 为跨 Agent 协作提供标准约定：
- **AgentCard**：像一张名片，写明这个 Agent 的地址、版本和擅长的 **AgentSkill**（例如 `maintain_comfort`、`prepare_home`、`optimize_energy`——注意这是协议里的能力描述，不同于编程 Agent 本地目录里的 `SKILL.md`）。
- **AgentExecutor**：提供标准的任务执行（`execute`）与取消（`cancel`）接口。

对比层次：**MCP** 管“应用连工具/数据”，**A2A** 管“Agent 之间委派任务”，两者完全可以共存。但和 MCP 一样，标准协议不保证远端 Agent 可信，更不会自动扩大调用方的权限。

## 理解检查

<details><summary>温控器工具返回“已成功将设定值改为 70°F”，Agent 可以回复“房间现在已经暖到 70°F 了”吗？</summary><p>不能。设定值改变和房间空气真实温度达到 70°F 是两个不同状态；后者需要热传导时间，必须稍后再次读取传感器才能确认。</p></details>
<details><summary>采用 ReAct 循环，是否必须把模型每一步的完整内部思考过程全部展示给用户？</summary><p>不用。工程界面通常只需展示简明计划、工具调用与返回证据和最终结论，不要求暴露隐藏推理链。</p></details>

来源：PDF 第 102–127 页；ReAct 闭环图、温差换算、幂等改写与停止条件为教学与工程补充。
