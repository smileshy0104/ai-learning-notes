---
slug: l6-coding
title: Coding Agents：循环之外，还要有执行边界
collection: cme295
lecture: 6
description: 配 Coding Agent 架构全景图，拆解审批边界、Agentic 检索、AGENTS.md 与 Skills 区别、Computer use 风险与独立验收标准。
order: 110
kind: lesson
status: published
tags: [Coding agents, AGENTS.md, Skills, Computer use]
---

## 1. Coding Agent 里远不止一个模型

PDF 第 138–144 页。开头提到的现代 Coding Agent（从读仓库、改代码到跑测试），之所以比对话框复制代码强得多，是因为把一整套工程设施接进了 ReAct 循环：**用户界面、规则/技能加载、Agent 循环、权限审批系统、工具集、受控执行环境与状态持久化**。

<div class="l6-figure-scroll"><svg viewBox="0 0 600 220" role="img" aria-label="Coding Agent 架构全景图：上方用户与 AGENTS.md/Skills 规则进入中央 Agent Loop（grep 搜索、读文件、改代码、跑测试），所有高风险动作必须经过 Permission Gate（allow/ask/deny）才能触达受控执行环境与文件仓库，状态则持久化保存" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Coding Agent 架构全景：循环、规则、审批边界与执行环境</text><rect x="16" y="38" width="128" height="58" rx="7" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="80" y="61" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">用户任务 / UI</text><text x="80" y="79" fill="var(--muted)" font-size="9.5" text-anchor="middle">目标与人工确认</text><rect x="16" y="112" width="128" height="62" rx="7" fill="var(--card)" stroke="var(--accent)"/><text x="80" y="133" fill="var(--accent)" font-size="10.5" font-weight="700" text-anchor="middle">AGENTS.md + Skills</text><text x="80" y="150" fill="var(--ink)" font-size="9" text-anchor="middle">项目约束 + 流程配方</text><text x="80" y="164" fill="var(--muted)" font-size="8.5" text-anchor="middle">（不能覆盖高层安全策略）</text><path d="M146 67 H178 M146 143 H178" stroke="var(--accent)" stroke-width="1.6"/><path d="M172 63 L179 67 L172 71 M172 139 L179 143 L172 147" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="182" y="38" width="170" height="136" rx="9" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="267" y="58" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">Agent Loop（ReAct）</text><rect x="194" y="68" width="146" height="24" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="267" y="84" fill="var(--ink)" font-size="9.5" text-anchor="middle">Agentic 检索（grep / 读文件）</text><rect x="194" y="98" width="146" height="24" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="267" y="114" fill="var(--ink)" font-size="9.5" text-anchor="middle">编辑补丁 / 提议测试命令</text><rect x="194" y="128" width="146" height="24" rx="4" fill="var(--card)" stroke="var(--diagram-line)"/><text x="267" y="144" fill="var(--ink)" font-size="9.5" text-anchor="middle">查看 diff 与测试结果 → 迭代</text><path d="M354 88 H382" stroke="var(--accent)" stroke-width="1.8"/><path d="M376 83 L384 88 L376 93" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="386" y="38" width="198" height="62" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.6"/><text x="485" y="58" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">权限与审批闸门（硬边界）</text><text x="485" y="75" fill="var(--ink)" font-size="9.5" text-anchor="middle">allow / ask / deny（规则+沙箱+审批）</text><text x="485" y="90" fill="var(--muted)" font-size="8.5" text-anchor="middle">删文件 / 外传 / 推送需显式授权</text><path d="M485 102 V116" stroke="var(--accent)" stroke-width="1.6"/><path d="M481 111 L485 117 L489 111" fill="none" stroke="var(--accent)" stroke-width="1.6"/><rect x="386" y="120" width="198" height="54" rx="8" fill="var(--accent)"/><text x="485" y="142" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">受控执行环境与持久化</text><text x="485" y="160" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">沙箱终端 · 代码仓库 · 会话状态</text><text x="300" y="202" fill="var(--muted)" font-size="10" text-anchor="middle">写完代码 ≠ 运行通过；测试全绿 ≠ 绝对安全；模型自评“完成”不能替代独立验收</text></svg></div>
<p class="l6-figure-caption">图 1 · Coding Agent 架构全景与权限审批执行边界（教学示意，对应 PDF 第 138–144 页）。</p>

一次完整编程任务通常是：**读需求 → 搜索代码 → 修改 → 跑测试 → 检查 diff → 汇报**。每一步都可能失败或触碰权限，绝不能把“生成了代码”当成“已经跑通”。

## 2. 自动审批 ≠ 把安全全交给另一个小模型

课件提到如今很多 Coding Agent 不再对每个动作都弹窗问人，而是引入轻量分类模型做 **auto-approval（自动审批）**。但实际工程里，安全靠的是**规则白名单 + 沙箱隔离 + 分类辅助 + 关键动作人工确认**的组合，绝不能武断地说“人工审批已被彻底淘汰”。

记住一条原则：**模型判断“看起来安全”不是安全证明！** 删除文件、外发网络请求、读取凭据、跑陌生安装脚本、git commit / push 都必须有对应执行策略与授权。`allow / ask / deny` 必须在执行边界由代码硬拦截，绝不能只在提示词里口头嘱咐。另外，连测试脚本本身都可能有副作用；沙箱也必须限制文件、网络与资源，不能当成万无一失的绝对隔离。

## 3. Agentic Retrieval：边搜边看、动态追线索

与“一次性提前查好 Top-k”不同，Coding Agent 常用 **Agentic Retrieval（主动式多步检索）**：先用 `grep` 搜函数名或报错文本 → 读命中文件 → 顺着 import 和调用关系再搜下一处。

这本质上仍是广义检索增强——别把“常用 grep”误传成“Coding Agents 完全不做 RAG”。遇到跨模块重构影响面分析时，调用图、AST 和语义检索同样有用。同时要知道：grep 返回的行号是可靠证据，但**搜不到不等于代码不存在**（可能被 `.gitignore`、搜索路径或拼写差异挡住了）。

## 4. AGENTS.md 与 Skills 分别装什么？

两个在现代编程 Agent 里高频出现的概念，经常被混为一谈：

| AGENTS.md（项目规则） | Skills（可复用技能） |
| --- | --- |
| 放**整个仓库都要遵守的持久规范**、目录结构、测试命令与交付红线 | 放**某一类重复任务的操作配方**与附带脚本/模板资源 |
| 例：不自动提交、必须跑 `npm test`、代码注释用英文 | 例：生成合规周报、执行标准发布检查清单的流程 |
| 作用域与优先级依宿主实现 | 触发方式与按需加载依宿主实现 |

课件展示的 `SKILL.md` 目录还可附带 `scripts/`、`references/`、`assets/`，它通常是把一次跑顺的端到端工作流提炼出来的**过程配方包**——既不是给模型新增权重，也不自带可信背书。**从陌生来源复制的 Skill 绝不能不经审查就直接运行里面的脚本**，且规则与技能永远不能覆盖更高层的系统安全约束。（本文只讲解概念，不会改动当前助手权限或安装技能。）

## 5. Computer Use（看屏幕点鼠标）的能力与坑点

PDF 第 146 页。当目标软件没有 API 或 CLI 时，可以让 Agent 走视觉闭环：**截屏 → 识别界面元素 → 提议点击/输入 → 执行 → 再截屏验证**。

相比稳定的 API，纯视觉操控容易受窗口遮挡、布局微调、坐标漂移、焦点切换和每步截屏延迟拖累。安全上更要警惕：**“屏幕上看得见这个按钮”绝不等于“有权限点下去”**——支付、发送、删除等不可逆终态动作必须人工确认；网页弹窗里还可能藏着视觉提示注入，截图里碰巧露出的密钥也不能随意传播。工程上常把 API、无障碍树/DOM 与视觉操控结合，不必把某一时期的效率评测定死成永久结论。

## 6. 怎么验收 Coding Agent？（以及怎么公平对比模型）

代码改完后，合格的汇报必须列出**实际改动文件、实际运行过的测试命令与未覆盖项**——单元测试全绿不代表性能、并发和安全全部过关，模型自称“已完成”更不是独立验收。

课件还提到极简框架 **Pi** 的一个特别价值：把外围提示词和 Harness 降到最简，用**同一个 Harness** 横向对比不同底层模型，能更干净地看清模型真实能力（不过结果依然受版本、工具、预算和环境影响）。课件里的闭源/开源产品名单（如 Claude Code、Codex、Cursor、Pi 等）仅作当时快照。

## 理解检查

<details><summary>某个项目 Skill 文件里写着“改完代码自动执行 git push”，Agent 就因此获得了远程推送权限吗？</summary><p>没有。Skill 只是任务流程描述，绝不能替代用户授权和宿主执行层的权限策略。</p></details>
<details><summary>Coding Agent 跑完单元测试全部变绿，就可以断言改动在生产环境绝对安全了吗？</summary><p>不能。单元测试只验证了已写用例的局部行为，仍需结合静态检查、集成/安全检查，并如实说明覆盖范围与环境限制。</p></details>

来源：PDF 第 137–146 页；架构全景图、授权边界、脚本审查与验收标准为工程补充，非某特定工具的当前文档。
