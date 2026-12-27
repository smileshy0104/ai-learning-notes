---
slug: l6-caching
title: 缓存与成本：稳定前缀放前面
collection: cme295
lecture: 6
description: 用前缀顺序对比示意图与 10 次请求省 64.8% 的账单手算，讲清为什么把固定工具定义放最前能命中 Prompt Caching，以及 TTL 与记忆边界。
order: 80
kind: lesson
status: published
tags: [Prompt caching, Prefix, Cost]
---

## 1. 工具定义很长，每次都重新付全价吗？

PDF 第 91–101 页。前面我们强调要把工具描述、参数 Schema 和系统指令写得清清楚楚——但写得越细，提示词就越长！如果每来一条新问题都要为上千 token 的固定工具定义重新做 Prefill 并付全价，账单很快就会飙升。

解决方案直接连回 [第五讲的跨请求前缀 KV 缓存](l5-kv-paging.html)（**Prompt Caching**）：只要连续请求开头的 token 序列一字不差，服务端就可以直接复用之前算好的 KV 块，缓存命中的输入价格往往比普通输入便宜一个数量级（课件快照示意 10–40 倍，按当时价格表理解）。注意这复用的是**前缀计算**，不是直接缓存整条回答——每条新问题仍要正常解码生成新输出。

## 2. 为什么“摆放顺序”决定能不能省钱？

前缀缓存有一条铁律：**必须从第 1 个 token 开始连续完全一致，一旦遇到第一个变化的 token，后面的内容就不再共享前缀了！**

假设每次请求包含三块内容：**固定不变的工具定义（T）**、**每次精确到分钟的动态时间/IP 上下文（C）**、**每次不同的用户问题（U）**。看下面两种排法，高下立判：

<div class="l6-figure-scroll"><svg viewBox="0 0 600 205" role="img" aria-label="前缀缓存顺序对比：上方错误排法把动态用户问题或时间放在最前面，请求 1 和请求 2 在首块就分叉导致后面的固定工具定义全部缓存失效；下方正确排法把固定工具定义放在最前，两次请求共享 T 前缀并命中缓存" style="width:100%;max-width:600px"><text x="16" y="20" fill="var(--muted)" font-size="11.5" font-weight="700">不利排法：动态内容放前面 → 首块一变，后面的固定工具全部失效</text><text x="16" y="48" fill="var(--ink)" font-size="10" font-weight="600">请求 1</text><rect x="64" y="32" width="150" height="24" rx="5" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="139" y="48" fill="var(--muted)" font-size="10" text-anchor="middle">动态问题 U1（变化）</text><rect x="218" y="32" width="210" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="323" y="48" fill="var(--ink)" font-size="10" text-anchor="middle">固定工具定义 T（相同却未命中！）</text><rect x="432" y="32" width="144" height="24" rx="5" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="504" y="48" fill="var(--muted)" font-size="10" text-anchor="middle">动态时间 C1</text><text x="16" y="80" fill="var(--ink)" font-size="10" font-weight="600">请求 2</text><rect x="64" y="64" width="150" height="24" rx="5" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="139" y="80" fill="var(--muted)" font-size="10" text-anchor="middle">动态问题 U2（首块不同）</text><rect x="218" y="64" width="210" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="323" y="80" fill="var(--ink)" font-size="10" text-anchor="middle">固定工具定义 T（被迫重算！）</text><rect x="432" y="64" width="144" height="24" rx="5" fill="var(--card)" stroke="var(--muted)" stroke-dasharray="4 3"/><text x="504" y="80" fill="var(--muted)" font-size="10" text-anchor="middle">动态时间 C2</text><line x1="16" y1="102" x2="584" y2="102" stroke="var(--line)" stroke-dasharray="3 3"/><text x="16" y="122" fill="var(--accent)" font-size="11.5" font-weight="700">推荐排法：固定前缀放最前 → 请求 2 直接命中复用 T 的 KV 缓存</text><text x="16" y="148" fill="var(--ink)" font-size="10" font-weight="600">请求 1</text><rect x="64" y="132" width="234" height="24" rx="5" fill="var(--accent)"/><text x="181" y="148" fill="var(--on-accent)" font-size="10" font-weight="700" text-anchor="middle">固定工具与指令 T（写入缓存）</text><rect x="302" y="132" width="128" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="366" y="148" fill="var(--ink)" font-size="10" text-anchor="middle">动态时间 C1</text><rect x="434" y="132" width="142" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="505" y="148" fill="var(--ink)" font-size="10" text-anchor="middle">用户问题 U1</text><text x="16" y="180" fill="var(--ink)" font-size="10" font-weight="600">请求 2</text><rect x="64" y="164" width="234" height="24" rx="5" fill="var(--selected)" stroke="var(--accent)" stroke-width="1.6"/><text x="181" y="180" fill="var(--accent)" font-size="10" font-weight="700" text-anchor="middle">固定工具与指令 T（命中缓存 ✓）</text><rect x="302" y="164" width="128" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="366" y="180" fill="var(--ink)" font-size="10" text-anchor="middle">动态时间 C2</text><rect x="434" y="164" width="142" height="24" rx="5" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="505" y="180" fill="var(--ink)" font-size="10" text-anchor="middle">用户问题 U2</text></svg></div>
<p class="l6-figure-caption">图 1 · 前缀缓存顺序对比：只有把固定部分前置，连续请求才能命中共享前缀（教学示意，对应 PDF 第 96–101 页）。</p>

工程提醒：调整顺序必须在**保持消息角色与安全边界正确**的前提下进行——绝不能为了蹭缓存把不可信的用户输入塞进系统指令区；不同 API 对工具定义的序列化和缓存边界约定也各有不同。

在下面实验里切换三种摆放顺序，亲眼看动态时间 `C` 或问题 `U` 放最前面怎样让共同前缀直接清零：

<!-- lab:l6-prefix -->

## 3. 到底能省多少钱？亲手算一笔账

假设每次请求有 **800 token 固定前缀**（系统提示 + 工具定义）和 **200 token 动态部分**，一共发 **10 次**请求；普通输入价 `2` 货币单位/百万 token，缓存命中价 `0.2`（1/10），第 1 次按普通输入计且不额外收写入费：

```text
不缓存：10 × 1000 × 2 / 10^6 = 0.02000
开缓存：第 1 次固定 800×2 + 后 9 次命中 9×800×0.2 + 10 次动态 10×200×2（再除 10^6）
      = 0.00160 + 0.00144 + 0.00400 = 0.00704
节省比例：(0.02000 − 0.00704) / 0.02000 = 64.8%
```

注意：**即便缓存读取便宜了 10 倍，总输入费用也不是直接降 10 倍（这里是 64.8%）！** 因为首次冷启动、每次动态部分、输出 token、工具后端、检索路由以及部分厂商的缓存写入费都不享有 1/10 折扣。课件里的 10–40 倍价差特指“缓存读 vs 普通读”的单价对比。

## 4. TTL、写入与缓存失效

- **TTL = Time To Live（存活时间）**，注意纠正字幕里的误识别 “time to leave”。超过 TTL（如 5 分钟或 1 小时）缓存就会过期。
- 改了工具描述、换了模型版本或调了相关参数都会导致缓存失效（miss），不过工具描述通常按天发布，高并发下重新预热一次代价极小。
- 部分服务对缓存写入另行收费，或要求前缀达到最小 token 阈值才生效，实际成本须核对厂商计费条款。
- 如果前面用了动态工具路由导致前缀频繁变化，可合理按常用工具组归类——但**绝不能为了凑缓存命中率，硬塞无关或越权工具给模型**；安全、隔离与正确性永远优先于缓存命中率。

## 5. 缓存不是长期记忆

初学者常把 Prompt Caching 和“模型记住了我”混在一起：
- **Prompt Caching** 是底层算力复用——只认前缀 token 是否一字不差，哪怕底层 KV 还在，新请求没带上那段前缀模型也不会凭空想起它。
- **长期记忆** 是应用层的持久知识管理——存在数据库或文件里，需要时再检索放进上下文，完全不依赖某块 KV 缓存有没有过期。

## 理解检查

<details><summary>把固定工具定义放在动态用户问题后面，连续两次请求里的相同工具文本还能自动命中前缀缓存吗？</summary><p>不一定（在普通前缀缓存下通常不能）。因为前缀匹配在第一个变化的 token 处就会断开，后面虽然有相同片段，也不构成共同前缀。</p></details>
<details><summary>API 写着“缓存读取便宜 10 倍”，是不是开启缓存后总账单就必然便宜 10 倍？</summary><p>不是。首次写入、每轮变化的动态输入、输出 token 费用以及其他服务开销都不享有同等 10 倍折扣。</p></details>

来源：PDF 第 91–101 页；顺序对比图、token 块与 64.8% 成本算例为明确假设的教学计算，非实时 API 报价。
