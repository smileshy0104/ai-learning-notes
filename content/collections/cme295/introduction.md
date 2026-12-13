---
slug: introduction
title: "导读 · Introduction"
collection: cme295
lecture: 1
description: "从一句英译法看懂 Transformer 怎样读原文、写译文，再按问题找到第一讲的学习入口。"
order: 10
kind: lesson
status: published
tags: ["导读","发展脉络"]
---

<section id="introduction">
<div class="tag">第一讲 · Introduction · PDF 第 1–22 页</div>

<p><strong>翻译时，模型怎么知道一个词该放在哪里？</strong>先看课件第 115 页的例句。两句都在说“一只可爱的泰迪熊正在读书”。不懂法语也可以试一试，找找“可爱”在两句话里的位置。</p>
<div class="intro-example">
<div><span>英语原文</span><span lang="en">A <strong>cute</strong> <u>teddy bear</u> is reading.</span></div>
<div><span>法语译文</span><span lang="fr">Un <u>ours en peluche</u> <strong>mignon</strong> lit.</span></div>
</div>
<p>有下划线的部分是“泰迪熊”。英语把 <strong>cute</strong> 放在它前面，这句法语却把 <strong>mignon</strong> 放在它后面。如果从左到右把每个英语词换成法语词，就会排错顺序。</p>
<details><summary>先猜一猜 · 写到 Un ours en peluche 时，模型还能回头看 cute 吗？</summary>
<p><strong>能。</strong>翻译开始前，整句英语已经给定。要写 mignon 时，模型可以查阅包括 cute 在内的整句英语。法语这一边，它只读到了 Un ours en peluche，还看不到后面的 lit。这里的区别会在<a href="mask.html#next-token">因果掩码</a>里再次出现。</p>
</details>

<h2 id="part-2">1. 第一讲要弄懂什么？</h2>
<p>原始 <strong>Transformer</strong> 是一种神经网络架构，也就是一套组织计算的设计。先把它想成两个配合工作的部分。<strong>编码器</strong>读完原文，给每个位置留下一组包含上下文的数字。<strong>解码器</strong>一边看已写的译文，一边从这些数字里找线索，决定接着写什么。</p>
<div class="learning-steps">
<a href="tokens.html"><strong>① 分词</strong>先把句子切成小块<span>例如 teddy bear</span></a>
<a href="embedding.html"><strong>② 表示</strong>给每一块查一组数字<span>这组数叫向量</span></a>
<a href="attention.html"><strong>③ 读原文</strong>让各处的信息互相补充<span>cute 修饰谁？</span></a>
<a href="end-to-end.html#part-6"><strong>④ 写译文</strong>结合原文和已写部分<span>接着写 mignon</span></a>
</div>
<p class="small muted">这是对第 24、64、79–115 页的简化导览。模型处理的一小块文字叫 token（词元）。这里沿用课件的示例切分，实际分词可能不同。</p>
<p>模型怎样挑选有用的线索？它给不同位置分配不同的比重，这叫<strong>注意力</strong>。读英语时，teddy bear 参考同一句里的 cute，叫<strong>自注意力</strong>。写法语时，解码器回头查阅编码器给出的英语信息，叫<strong>交叉注意力</strong>。区别在于去哪里找线索。</p>
<p>整门课还会追问，模型怎样从例子中学到这些规律，又怎样用于真实任务？这分别涉及<strong>训练</strong>和<strong>应用</strong>。第一讲先沿着上面这句话，追踪信息怎样从输入走到输出。</p>

<h2 id="part-3">2. 哪些基础可以边学边补？</h2>
<p>无论是为了研究、职业发展、个人项目，还是单纯想了解 AI，都可以从这门课开始。课件第 4–5 页列出的前置知识包括线性代数和机器学习基础。第一次接触时，先试下面两题就好。</p>
<details><summary>向量怎样变成一个分数？用 [0.5, −0.3] 和 [1, 0.2] 试试</summary>
<p>把对应位置的数相乘再相加，叫<strong>点积</strong>。这里得到 0.5 × 1 + (−0.3) × 0.2 = 0.44。把几组数排成行和列就得到了矩阵。想知道这些数从哪来，可以看<a href="basics.html#part-2">向量、矩阵与形状</a>。</p>
</details>
<details><summary>给“可爱”打了 0.44 分，就有 44% 的概率猜它吗？</summary>
<p>还需要看其他候选词的分数。工具箱的教学例子里，0.44 分最后只分到约 31.3% 的概率。<a href="basics.html#part-7">取指数与 softmax</a>解释怎么算出这个比例。若原文写的是“可爱”，就能用它的概率<a href="basics.html#part-8">计算损失</a>，衡量这次预测与目标的差距。</p>
</details>
<p>如果两题都陌生，从下一篇<a href="basics.html">基础工具箱</a>的填空题开始。它会把预测、评分和更新参数连起来。参数就是训练时可以调整、之后反复使用的数。</p>

<h2 id="part-4">3. 从翻译模型到能用工具的助手</h2>
<p>课件第 18–22 页用四个阶段回顾自然语言处理（NLP）的发展。沿着“帮我翻译”这个请求，看看每一步改变了什么。这些阶段有重叠。</p>
<details id="era-task" open><summary>2010 年代 · 翻译和情感分析常用不同模型</summary>
<p>同一句餐厅评论，翻译模型可以给出法文，情感模型可以判断褒贬，实体识别模型则能标出餐厅名和地名。不同任务常常各自训练模型。当时常用的循环神经网络（RNN）按顺序传递信息，相隔很远的词要经过许多步才能互相影响。</p>
</details>
<details id="era-transformer" open><summary>2017 年 · Transformer 改变了句子内部传递信息的方式</summary>
<p>论文《Attention Is All You Need》以翻译为主要任务，提出了 Transformer。它的<strong>自注意力</strong>让原文中每个位置直接从同一句话的其他位置取信息。例如，在计算 teddy bear 的表示时，可以参考 cute。</p>
<p>训练时，同一层的多个位置可以并行计算。这种设计便于扩大训练规模，效果也取决于训练数据和方法。逐步写译文时，仍然要等上一步选出了词，才能把它接回去。</p>
</details>
<details id="era-chat"><summary>2022 年 · 可以在同一段对话里翻译、追问、改写</summary>
<p>课件用 ChatGPT 的发布说明对话式产品的普及。你可以先说“译成法语”，再接着问“为什么形容词在后面”，最后要求“换成适合儿童读的表达”。这些请求可以共用前面的对话内容。</p>
</details>
<details id="era-agent"><summary>代理系统 · 从给出译文到检查整份文档</summary>
<p>假设目标是翻译一份文档并保留标题。具备相应工具和权限的系统可以读取文件、生成译文、检查标题是否齐全，发现遗漏后再补译。模型提出下一步，外部程序按权限执行工具，结果再交给模型。是否完成任务还要看检查结果。</p>
<p class="small muted">第 22 页使用编程工具举例，这里换成了文档翻译，帮助理解代理如何根据结果继续工作。</p>
</details>

<h2 id="part-5">4. Transformer、LLM、ChatGPT 和 Agent 有什么关系？</h2>
<p>想象你打开一个对话产品，请它翻译文档。下面四个问题可以帮助你判断自己在谈哪一层。</p>
<ul>
<li><strong>计算怎样组织？</strong>Transformer 是一种架构，规定了注意力等模块怎样连接。</li>
<li><strong>谁生成文字？</strong>大语言模型（Large Language Model，LLM）用训练得到的参数处理语言。许多大语言模型采用 Transformer 的变体。</li>
<li><strong>在哪里提问？</strong>ChatGPT 是对话产品的例子，提供与模型交互的入口。</li>
<li><strong>谁跟进多步任务？</strong>AI Agent（智能体，也称代理）可以把模型、工具和任务进度组织在一起，根据执行结果继续工作。</li>
</ul>
<details><summary>自测 · 拿到一张 Transformer 结构图，就能翻译这句话了吗？</summary>
<p>还缺学过语言规律的参数。即使照图搭好网络，随机填入的数也没有学过 cute 和 mignon 的对应关系。通过训练获得合适的参数后，才有可能按上下文生成合理的译文。</p>
</details>

<h2 id="part-6">5. 第一讲阅读路线</h2>
<p>本站把第一讲整理成 13 篇，你正在读第 1 篇。下面按顺序列出其余 12 篇。页码按 PDF 封面为第 1 页计算，标有“补充”的内容由本站另行整理。</p>
<ol class="intro-route" start="2">
<li><a href="basics.html">基础工具箱</a> · 补充<span>一次填空怎样变成一次参数更新？</span></li>
<li><a href="background.html">从计数到学习表示</a> · 补充<span>没见过的句子，能靠数词频预测吗？</span></li>
<li><a href="tokens.html">分词与词表</a> · 第 23–31 页<span>teddy bear 一定要切成两块吗？</span></li>
<li><a href="embedding.html">词元表示</a> · 第 32–44 页<span>一个编号怎样查出一组数？</span></li>
<li><a href="neural-nets.html">Word2Vec、RNN 与 LSTM</a> · 第 34–55 页<span>逐词传递信息时，为什么容易丢掉前面的线索？</span></li>
<li><a href="attention.html">自注意力</a> · 第 56–62 页<span>每个位置从别处读取多少信息？</span></li>
<li><a href="components.html">Transformer 的核心组件</a> · 第 68–78 页<span>词序怎样进入计算？叠很多层时怎样保留输入？</span></li>
<li><a href="architecture.html">编码器与解码器</a> · 第 63–78 页<span>负责写译文的部分怎样查阅原文？</span></li>
<li><a href="mask.html">因果掩码</a> · 第 75 页<span>为什么能看完整原文，却要遮住未来的译文？</span></li>
<li><a href="end-to-end.html">端到端翻译</a> · 第 79–115 页<span>从 A 到 Un，怎样一步步生成整句法语？</span></li>
<li><a href="beyond-lecture.html">从这一讲到现代大模型</a> · 补充<span>后来的模型保留了原始架构的哪些部分？</span></li>
<li><a href="deep-dive.html">规模、训练与现代架构</a> · 补充<span>扩大模型、微调和改写提示分别改变什么？</span></li>
</ol>
<p><strong>读完再回头想一想。</strong>预测 mignon 时，模型能读到哪些英语和法语内容？第 116–118 页的讨论和结尾把视线转向后续课程。从翻译出发，怎样才能做出会对话、会使用工具的系统？</p>
<p class="source">依据第一讲 PDF 第 1–16 页的课程开场、第 17 页的大纲和第 18–22 页的发展脉络。例句见第 64、115 页。词组标记、文档任务、手算与自测均为教学补充。</p>
</section>
