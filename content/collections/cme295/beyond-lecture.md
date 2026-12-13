---
slug: beyond-lecture
title: "从这一讲到现代大模型"
collection: cme295
lecture: 1
description: "从 Transformer 的计算结构出发，理解现代大模型的训练阶段、架构改动与应用系统。"
order: 120
kind: lesson
status: published
tags: ["架构", "预训练", "LLM"]
---

<section id="beyond-lecture">
<div class="tag">第一讲之后 · 衔接后续课程 · 下面内容是补充，不是 PDF 原文</div>

<p><strong>这一页要回答一个问题：</strong>我们在端到端翻译里看到的“编码、注意力、解码、预测”，后来怎样发展成今天的大语言模型（Large Language Model，LLM）？</p>
<p>先记住一个总原则：<strong>架构、训练、模型、产品不是同一个词。</strong>架构规定数字怎样流动；训练把参数调成有用的数；模型是训练后的参数；产品还可能加上提示、检索、工具和权限。把这四层分开，新闻里的“某模型很强”就不容易和“某架构很新”混为一谈。</p>

<h2 id="part-2">1. 一张图先看完整链路</h2>
<div class="model-pipeline" aria-label="从文本到大模型系统的流程"><div><strong>文本</strong><span>网页、代码、对话</span></div><b>→</b><div><strong>Tokenization</strong><span>切成 token</span></div><b>→</b><div><strong>Transformer</strong><span>注意力与 FFN</span></div><b>→</b><div class="model-pipeline-focus"><strong>基座模型</strong><span>会预测下一个 token</span></div><b>→</b><div><strong>后训练</strong><span>SFT、偏好、推理</span></div><b>→</b><div><strong>应用系统</strong><span>对话、检索、工具</span></div></div>
<p>这条链路中，第一讲主要解释中间的 <strong>Transformer</strong>：token 怎样变成向量，位置怎样交换信息，解码器怎样逐步产生下一个 token。后续课程会解释左边的训练数据和右边的后训练、工具系统。</p>
<div class="note"><strong>基座模型不是聊天机器人。</strong>完成预训练后，模型首先学会的是“根据上下文给下一个 token 分配概率”。它可能会续写一段网页，也可能回答问题；要稳定地理解指令、遵守格式和拒绝危险请求，还需要额外的训练与系统设计。</div>

<h2 id="part-3">2. 三种架构，差别首先是“能看见谁”</h2>
<p>回到第一讲的翻译例子，区别不要先背模型名字，先问：<strong>某个位置计算时，允许读取哪些位置？</strong>下面的眼睛表示可见范围；它是示意，不是模型真实的注意力权重。</p>
<div class="architecture-map" aria-label="三种 Transformer 架构的可见范围"><div><strong>Encoder-only</strong><span class="vision-line"><i>左边</i><em>当前位置</em><i>右边</i></span><small>双向读取输入</small></div><div><strong>Decoder-only</strong><span class="vision-line"><i>左边</i><em>当前位置</em><i class="vision-blocked">右边不可见</i></span><small>因果地预测后续</small></div><div><strong>Encoder–Decoder</strong><span class="vision-line"><i>目标前缀</i><em>＋</em><i>完整源句</i></span><small>逐步生成序列转换结果</small></div></div>
<div class="table-wrap"><table><caption>三类常见架构的任务分工</caption><thead><tr><th>家族</th><th>一个位置能看到什么</th><th>典型训练／输出</th><th>例子</th></tr></thead><tbody><tr><th>Encoder-only</th><td>输入的左边和右边都可以看</td><td>补全被遮住的位置，或输出整句表示</td><td>BERT 类：分类、检索、表示学习</td></tr><tr><th>Decoder-only</th><td>自己和左边的前文；右边的答案不可见</td><td>预测下一个 token，连续生成文本</td><td>GPT 类：续写、对话、代码</td></tr><tr><th>Encoder–Decoder</th><td>编码器双向读源句；解码器因果读目标前缀，并读取源句表示</td><td>输入序列 → 输出序列</td><td>原始 Transformer、T5：翻译、摘要</td></tr></tbody></table></div>
<p>这不是能力排行榜。Decoder-only 也能做分类，只是把分类改写成生成标签；Encoder-only 也可以接生成模块。架构告诉我们计算路径，具体能力还取决于训练目标、数据和接口。</p>
<details><summary>为什么现代 LLM 多采用 decoder-only？</summary><p>把任务都改写成“给定前文，预测下一个 token”，训练目标统一，输入和输出也能用同一个序列接口表达。这样做并不意味着编码器—解码器已经过时：翻译、摘要和严格的源到目标转换仍然可以从交叉注意力中受益。可回看<a href="l2-model-families.html">模型家族</a>，比较三种可见范围。</p></details>

<h2 id="part-4">3. 从“会续写”到“像助手”，改变的是训练阶段</h2>
<p>很多后续训练名称并不代表换了一套全新的 Transformer。更常见的情况是：主干架构保持相近，改变数据、目标函数、监督落点和采样方式。</p>
<div class="table-wrap"><table><caption>一条常见的模型成长路径</caption><thead><tr><th>阶段</th><th>给模型什么信号</th><th>主要学到什么</th><th>是否修改参数</th></tr></thead><tbody><tr><th>预训练</th><td>海量文本或代码中的下一个 token</td><td>语言规律、知识线索、代码模式</td><td>是，得到基座模型</td></tr><tr><th>Mid-training</th><td>更有针对性的领域、代码、数学或长上下文数据</td><td>让基座更适合某些分布和长度</td><td>是，边界依方案而定</td></tr><tr><th>SFT</th><td>“问题 → 理想回答”的示范</td><td>回答格式、任务流程和指令遵循</td><td>是，或只更新 LoRA 等参数</td></tr><tr><th>偏好／推理训练</th><td>人类偏好、可验证结果或组内比较</td><td>帮助性、选择质量和特定问题的解题表现</td><td>通常是，也可能蒸馏到另一个模型</td></tr><tr><th>提示与工具</th><td>当前上下文、检索内容、工具返回结果</td><td>临时改变任务条件和执行流程</td><td>提示本身不改参数</td></tr></tbody></table></div>
<p>可以用“洗护泰迪熊”的问题做区分：预训练可能让模型知道洗护相关词语；SFT 让它学会直接回答用户；偏好训练让回答更符合期待；接入检索和洗护标签检查，则让系统有机会依据外部事实核对。每一步解决的问题不同，不能只用“模型更大”解释全部变化。</p>
<details><summary>训练、微调、提示：到底改了什么？</summary><p><strong>预训练和微调</strong>都会更新参数，只是数据规模和目标通常不同；<strong>提示</strong>把任务写进上下文，不更新模型参数。LoRA 是微调参数的一种节省方式，不是提示词，也不是一个独立的模型家族。第三讲会继续展开<a href="l3-overview.html">预训练、SFT、偏好和推理训练</a>。</p></details>

<h2 id="part-5">4. 现代模型改了哪些零件？</h2>
<p>现代模型通常保留 Transformer 的主线：线性投影产生 Q、K、V，注意力混合上下文，FFN 逐位置加工，残差连接传递信息。工程师主要在稳定性、长上下文、吞吐量和推理显存上做改动。</p>
<div class="table-wrap"><table><caption>从原始 Transformer 到常见现代变体</caption><thead><tr><th>部件</th><th>原始讲法</th><th>现代常见变体</th><th>想解决的问题</th></tr></thead><tbody><tr><th>整体结构</th><td>Encoder + Decoder</td><td>Decoder-only 很常见</td><td>统一成下一 token 预测接口</td></tr><tr><th>归一化</th><td>Post-Norm、LayerNorm</td><td>Pre-Norm、RMSNorm 等</td><td>让深层训练更稳定、计算更简洁</td></tr><tr><th>位置</th><td>正弦／余弦位置编码</td><td>RoPE 等旋转式位置表示</td><td>更自然地表达相对位置，支持长上下文改进</td></tr><tr><th>激活与 FFN</th><td>ReLU 的稠密 FFN</td><td>SwiGLU 等门控 FFN，或 MoE</td><td>在效果、参数量和每 token 计算间取折中</td></tr><tr><th>注意力缓存</th><td>每轮重新计算历史 K、V</td><td>KV Cache、MQA／GQA</td><td>减少生成时重复计算和缓存显存</td></tr></tbody></table></div>
<p>这些改动不是把“注意力”换成了另一个原理：RoPE 仍然是在表示位置信息，GQA 仍然是在做 Q、K、V 的匹配，KV Cache 也不改变数学上要计算的结果，只是复用已经算过的中间结果。可以按需阅读<a href="l2-position.html">位置机制</a>、<a href="l2-attention-cache.html">注意力与缓存</a>、<a href="l2-normalization.html">归一化</a>和<a href="l2-moe.html">混合专家</a>。</p>

<h2 id="part-6">5. “规模变大”至少有四个维度</h2>
<p>看到“一个模型更大”，先问它指的是哪一个量。参数多不等于一次能读的文本长，也不等于训练数据更多。</p>
<div class="scale-cards"><div><strong>参数量 N</strong><span>模型里可学习的数字数量</span></div><div><strong>数据量 D</strong><span>训练见过多少 token</span></div><div><strong>计算量 C</strong><span>训练或推理做了多少运算</span></div><div><strong>上下文长度</strong><span>一次输入允许放多少 token</span></div></div>
<p>缩放研究常用经验关系来规划预算：在某些稠密模型和训练设置下，损失随参数、数据和计算增加而下降，但收益递减。Chinchilla（2022）常被概括为：固定计算预算时，参数和训练 token 要一起增长；“每个参数约 20 个 token”可以作为一个历史经验例子，<strong>不是适用于所有架构、数据质量和训练目标的定律</strong>。详见<a href="l2-scaling.html">缩放法则</a>。</p>
<div class="math">教学数量级例子：70B 参数 × 20 token／参数 ≈ 1.4T 训练 token<br>注意：B 表示十亿，T 表示万亿；这不是某个具体模型的完整配置。</div>
<details><summary>为什么不能只堆参数？</summary><p>如果数据重复、质量差或目标与任务不匹配，新增参数未必带来同等收益；如果数据很多但计算预算不足，模型也可能没有充分学会。不同分词器、MoE 的激活方式、上下文长度和优化设置都会改变经验比例。把缩放关系当作小规模实验后的规划工具，比当作保证更稳妥。</p></details>

<h2 id="part-7">6. 从模型到产品：外部系统做了什么？</h2>
<p>一个模型输出的是 token 概率或文本。一个应用系统还要负责保存上下文、调用检索或工具、检查结果、处理权限和决定何时结束。下面的循环说明 Agent（智能体）不是“模型突然拥有了手和眼睛”，而是模型与外部执行器组成了闭环。</p>
<div class="system-loop" aria-label="模型与工具组成的执行闭环"><div><strong>用户目标</strong><span>翻译并保留标题</span></div><b>→</b><div><strong>模型提出下一步</strong><span>读取文件或调用工具</span></div><b>→</b><div><strong>外部程序执行</strong><span>按权限返回结果</span></div><b>↺</b><div><strong>验证与继续</strong><span>通过则结束，否则修正</span></div></div>
<p>模型提出“调用什么”和“传入什么参数”，不等于工具已经执行；执行器还要检查权限、参数和结果。检索能提高找到资料的机会，但不自动保证答案真实；验证环节仍然重要。后续可以阅读<a href="l6-overview.html">智能体课程导读</a>，再区分模型能力与系统能力。</p>

<h2 id="part-8">7. 用四个问题检查自己是否串起来了</h2>
<ol><li>看到一张 Transformer 图，能否说清它是架构、训练后的模型，还是完整产品？</li><li>看到 GPT、BERT 或 T5，能否先从“一个位置能看见谁”解释差异，而不是只背名字？</li><li>看到“经过 SFT 或偏好训练”，能否指出数据是什么、监督落在哪里、哪些参数被更新？</li><li>看到“接入工具后更强”，能否区分模型生成调用、外部程序执行和结果验证？</li></ol>
<div class="note"><strong>第一讲的主线没有消失：</strong>现代模型仍然把 token 变成向量，用注意力交换信息，用 FFN 逐位置加工，再预测下一个 token。变化主要发生在训练数据、训练阶段、架构细节和外围系统。先掌握这条主线，再学习 RoPE、GQA、MoE、RLHF 或 Agent，就不会把每个缩写当成完全陌生的魔法。</div>
<p class="source">内容定位：第一讲 PDF 第 17–22 页引出 Transformer、LLM、对话产品与 Agent；本页的训练阶段、现代变体、缩放数字和系统闭环是课程外的入门补充。链接页面分别展开模型家族、缩放、位置、缓存、归一化、MoE、第三讲训练和第六讲智能体。</p>
</section>
