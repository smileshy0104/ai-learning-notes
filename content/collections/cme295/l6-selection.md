---
slug: l6-selection
title: 工具选择：越多不等于越好
collection: cme295
lecture: 6
description: 用“找玩具熊还是找照片”的歧义和工具路由过滤图，讲清工具冲突、上下文膨胀（Context Rot）、权限边界与主动澄清。
order: 60
kind: lesson
status: published
tags: [Tool selection, Routing, Ambiguity]
---

## 1. 一句简单请求，为什么会让多工具“打架”？

PDF 第 72–86 页。如果平台把几十上百个工具全塞进系统提示里，会立刻冒出两类冲突：

- **良性重叠（Benign overlap）**：用户问“看看我玩具熊的早晨作息”，`get_drive` 和 `get_doc` 都能把同一份文档找出来。表面看结果一样，但实际工程里两者的权限、来源、计费和审计路径仍可能不同，也不能完全放任不管。
- **危险歧义（Problematic conflict）**：用户说<strong>“Can you find me my teddy bear?（帮我找我的熊）”</strong>。`list_files` 会跑去翻你的电脑硬盘，找出 `teddy-profile-pic.jpg`；而 `find_teddy_bear` 会调用定位去找实体玩具熊！工具定义一多，模型就容易猜偏用户意图。

## 2. Router（工具路由）怎么帮模型“减负”？

即便所有工具语义完全不冲突，全塞进提示词还有另一个隐形杀手——**Context Bloat / Context Rot（上下文膨胀导致的退化）**：几百个工具的冗长 JSON Schema 在第一轮对话就把上下文挤满，既烧钱又拖低工具调用准确率。

解决办法是加一层**两步工具选择**：先按权限过滤出允许集合，再让 **Router（路由）** 结合当前问题、对话历史、用户画像与个人开关，从中挑出最相关的少量候选工具（比如 3–5 个），**只把这一小子集放进主模型的上下文**：

<div class="l6-figure-scroll"><svg viewBox="0 0 600 195" role="img" aria-label="工具路由与权限过滤流程：全量工具库先经过权限与用户开关硬过滤，再由 Router 结合对话、画像与记忆选出少量候选工具进入 LLM 上下文，歧义不清时主动向用户澄清" style="width:100%;max-width:600px"><text x="300" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">两步工具选择：先过权限硬边界，再由 Router 精简子集</text><rect x="14" y="42" width="110" height="84" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="69" y="64" fill="var(--ink)" font-size="11" font-weight="700" text-anchor="middle">全量工具库</text><text x="69" y="83" fill="var(--muted)" font-size="9.5" text-anchor="middle">get_drive / get_doc</text><text x="69" y="98" fill="var(--muted)" font-size="9.5" text-anchor="middle">list_files / find_bear</text><text x="69" y="114" fill="var(--muted)" font-size="9.5" text-anchor="middle">…（几十上百个）</text><path d="M126 84 H150" stroke="var(--accent)" stroke-width="1.8"/><path d="M144 79 L152 84 L144 89" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="154" y="42" width="122" height="84" rx="8" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/><text x="215" y="64" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">① 权限与开关过滤</text><text x="215" y="84" fill="var(--ink)" font-size="9.5" text-anchor="middle">用户禁用 / 无权限的</text><text x="215" y="100" fill="var(--ink)" font-size="9.5" text-anchor="middle">工具直接踢出候选</text><text x="215" y="117" fill="var(--muted)" font-size="9" text-anchor="middle">（安全硬边界）</text><path d="M278 84 H302" stroke="var(--accent)" stroke-width="1.8"/><path d="M296 79 L304 84 L296 89" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="306" y="42" width="134" height="84" rx="8" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.5"/><text x="373" y="64" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">② 轻量 Router 筛选</text><text x="373" y="84" fill="var(--ink)" font-size="9.5" text-anchor="middle">参考：对话 / 画像 / 记忆</text><text x="373" y="100" fill="var(--ink)" font-size="9.5" text-anchor="middle">仅挑出 3–5 个相关工具</text><text x="373" y="117" fill="var(--muted)" font-size="9" text-anchor="middle">（减少膨胀与冲突）</text><path d="M442 84 H466" stroke="var(--accent)" stroke-width="1.8"/><path d="M460 79 L468 84 L460 89" fill="none" stroke="var(--accent)" stroke-width="1.8"/><rect x="470" y="42" width="116" height="84" rx="8" fill="var(--accent)"/><text x="528" y="64" fill="var(--on-accent)" font-size="11" font-weight="700" text-anchor="middle">主 LLM 决策</text><text x="528" y="85" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">意图清晰 → 提议调用</text><text x="528" y="103" fill="var(--on-accent)" font-size="9.5" text-anchor="middle">仍有歧义 → 主动追问</text><text x="300" y="156" fill="var(--ink)" font-size="10.5" text-anchor="middle">例：“帮我找我的熊” → 既可能搜本地照片（list_files），也可能查实体定位（find_teddy_bear）</text><text x="300" y="176" fill="var(--muted)" font-size="10" text-anchor="middle">Router 只是相关性优化，绝不能越权激活被用户关闭的工具；把温度调成 0 也消不掉语义歧义</text></svg></div>
<p class="l6-figure-caption">图 1 · 权限硬过滤与 Router 工具筛选流程（教学示意，对应 PDF 第 74–86 页）。</p>

务必分清两件事：**权限过滤是安全硬边界，语义路由只是相关性优化。** Router 判断某个工具“非常相关”，绝不能私自打开被用户关闭的开关，更不能绕过权限执行操作。

## 3. 什么时候该猜，什么时候该开口追问？

上下文能帮大忙：如果用户前两轮一直在整理相册，大概率是在找照片；如果刚才在聊客厅里的东西，更像在找实体玩具熊。但**历史偏好不是永久授权**——尤其涉及定位、文件或敏感数据时，更不能擅自替用户做主。

如果上下文依然说不准，礼貌追问一句“你是想找电脑里的照片文件，还是查实体玩具熊的位置？”，远远好过默默选错一个高风险工具，也绝不该甩锅给用户“谁让你没说清楚”。

## 4. 工具变少也有代价，以及“温度设 0”的误区

把工具筛少了，上下文确实更清爽、冲突更少，但代价是**可能漏召回真正需要的工具**！工程上常配一条受权限和预算约束的回退路径：当现有子集完不成任务时，再按需检索补充工具。

另外澄清课堂上的两个常见提问：
- **Router 不一定是小语言模型**：它可以是轻量级 LLM，也可以是规则、分类器或向量检索，按延迟和准确率权衡。
- **把采样温度设成 0 不能解决冲突！** 温度为 0 既不保证跨硬件/版本的逐位确定性，也不会消除语义歧义——它顶多保证模型**非常稳定地每次都选错同一个工具**。

## 5. 怎么全面评估工具选择？

只看“选对工具名的准确率”会掩盖严重问题。完整评估应覆盖：**正确工具召回率、混入无关工具的比例、参数填写准确率、不需要调工具时能否克制不乱调、歧义时的澄清质量、权限边界、端到端成功率与延迟**。

测试集应刻意纳入同义问法、功能相近的工具、缺权限场景、工具报错不可用和对抗性返回。课件用大海捞针图说明多工具造成上下文膨胀的动机，不代表每多加 1 个工具就必然单调掉分。

## 理解检查

<details><summary>Router 觉得某个工具高度相关，但用户设置里把它关闭了，系统该怎么办？</summary><p>绝不能静默开启并执行。应严格遵守用户开关，按产品规则询问是否愿意开启授权，或如实说明当前能力未启用。</p></details>
<details><summary>两个工具返回的文本正文一模一样，就能把它们当成完全等价的工具吗？</summary><p>不一定。它们背后的数据权限、更新时效、来源审计与潜在副作用可能不同，接口文档与路由策略仍需区分清楚。</p></details>

来源：PDF 第 72–86 页；权限硬过滤、流程图与澄清评估为工程补充。
