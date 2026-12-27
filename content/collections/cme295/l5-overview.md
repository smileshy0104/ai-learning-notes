---
slug: l5-overview
title: 第五讲导读：放得下，也跑得快
collection: cme295
lecture: 5
description: 按课件顺序理解 LLM 系统：从 GPU 硬件瓶颈、FlashAttention 到分布式训练与推理优化。
order: 10
kind: lesson
status: published
tags: [Lecture 5, LLM Systems, 导读]
---

## 这一讲为什么重要？

前四讲都在回答“模型应该怎么算、怎么训练才能变聪明”。但当你真的要把一个百亿、千亿参数的大模型放到真实显卡上，喂进几万亿 token 去训练、再同时服务成千上万名用户时，会立刻撞上两堵硬墙：**显卡装不下**，以及 **算起来太慢、太贵**。

因此，第五讲全程只围绕两条主线展开：**How do we make it fit?**（怎么放得下）和 **How do we make it fast?**（怎么跑得快）。

<div class="flow"><span class="chip">单 GPU：减少来回搬运</span><span class="arrow">→</span><span class="chip">多 GPU：分摊显存与计算</span><span class="arrow">→</span><span class="chip">推理：缓存、压缩与并行验证</span></div>

读这一讲时，先建立一个反直觉但非常关键的系统观念：**算术步骤更多，不一定更慢；模型参数更少，也不一定让用户感觉更快。** 决定真实速度的，往往不只是“算了多少次加减乘除”，还有数据在显存里搬运了多少次、显卡之间传了多少数据、请求排了多久队，以及模型一共输出了多少个 token。

## 按课件顺序阅读

所有页码均为 PDF 物理页码，封面计为第 1 页。课件里许多连续页其实是同一张动画图一步步展开的过程。

| 主线 | 页码 | 文章 | 解决的核心问题 |
| --- | --- | --- | --- |
| Introduction／动机与 GPU | 1–12 | 本页、[硬件与单位](l5-hardware.html) | 算力、容量、带宽怎么分？为什么常卡在“搬运”？ |
| FlashAttention | 13–62 | [在线 Softmax 与分块](l5-flash.html) | 不存整张 n×n 大表，单卡注意力怎么既省显存又更快？ |
| 训练内存 | 63–70 | [训练为什么不只存权重](l5-training-memory.html) | 权重之外，激活、梯度和 Adam 状态各自吃多少显存？ |
| Data Parallelism 与 ZeRO | 71–74 | [数据并行与分片](l5-zero.html) | 多卡跑数据并行时，如何砍掉每卡重复存的训练状态？ |
| TP／PP／CP／EP 与讨论 | 75–88 | [模型并行](l5-parallel.html) | 单卡放不下模型时，按宽、按层、按长度、按专家分别怎么切？ |
| 推理延迟、成本与 Roofline | 89–102 | [Prefill、Decode 与瓶颈](l5-latency-roofline.html) | 为什么长输出比长输入更慢？如何用 Roofline 判断瓶颈？ |
| KV Cache、分页 | 103–120 | [缓存与 PagedAttention](l5-kv-paging.html) | 为什么缓存历史 KV 会产生碎片？分页块表怎么治理？ |
| KV 头共享与低维表示 | 121–137 | [GQA 与 MLA](l5-gqa-mla.html) | 除了摆得整齐，怎样把 KV 向量变少、变短？ |
| Speculative decoding | 138–147 | [推测解码及分布证明](l5-speculative.html) | 小模型先起草、大模型并行审，怎样严格保住原分布？ |
| 蒸馏、MTP | 148–151 | [多 Token 预测](l5-mtp.html) | 如何让草稿更准，甚至用同一个主干一次预测多个 token？ |
| Discussion／总结 | 152–156 | [复习与自测](l5-review.html) | 遇到“模型太慢”，按什么顺序排查并对症下药？ |

## 先区分四种“优化”

看到这么多提速方法，初学者最容易把它们混成一谈，以为都是“打开开关就免费变快”。其实它们动的东西完全不同：

| 类型 | 例子 | 是否改变模型定义或输出分布？ |
| --- | --- | --- |
| 等价计算重排 | FlashAttention | 数学上算的是同一个注意力；有限浮点精度下可能有微小舍入差异 |
| 存储／执行调度 | ZeRO、PagedAttention | 模型数学目标不变；并行归约顺序不同可能带来微小数值差异 |
| 架构或表示改变 | GQA、MLA、MTP | 改了网络结构或训练头，需要配套设计与训练，不能直接硬套旧权重 |
| 有校正的采样加速 | 推测解码 | 满足采样与校验条件时，数学上严格保持目标模型的输出分布 |

不能因为都叫“系统优化”，就把它们都理解成同一种即插即用的无损开关。

## 必要前置知识

- [自注意力](attention.html)：Q、K、V 矩阵点积、Softmax 与加权求和。
- [第二讲注意力与缓存](l2-attention-cache.html)：KV Cache 与 GQA 的入门概念。
- [第三讲训练流程](l3-overview.html)：前向、反向传播与参数更新循环。
- [第四讲蒸馏](l4-opd.html)：对照本讲知识蒸馏时，注意 KL 散度的方向相反。

## 阅读说明

内容依据第五讲 PDF 与英文字幕整理；文中的示意图、简化算例、Roofline 估算和推测解码数值均为教学构造，不是真实 GPU 跑分或真实模型输出。课件中的硬件规格、API 价格、模型名与 FlashAttention 版本信息均按资料时点理解，不作为当前市场事实。
