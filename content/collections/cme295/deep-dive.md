---
slug: deep-dive
title: "补充：规模、训练与现代架构"
collection: cme295
lecture: 1
description: "用预算、训练信号和矩阵形状串起缩放经验、后训练与现代 Transformer 变体。"
order: 130
kind: lesson
status: published
tags: ["Scaling", "Training", "MoE", "GQA"]
---

<section id="deep-dive">
<div class="tag">深入补充 · 第一讲之后 · 不是 PDF 原文</div>

<p>上一页回答了“从 Transformer 到现代大模型，中间发生了什么”。这一页继续追问三个更具体的问题：</p>
<ol><li>模型、数据和计算预算为什么要一起规划？</li><li>训练阶段到底改变了什么？</li><li>现代架构的改动怎样影响计算、显存和能力？</li></ol>
<p>如果你还不熟悉向量、损失、梯度和参数更新，可以先看<a href="basics.html#basics">基础工具箱</a>。本页会使用这些概念，但不重新展开反向传播的全部推导。</p>
<div class="note"><strong>阅读方法：</strong>每个“更大、更快、更强”的说法，都追问四件事：<em>什么量变大？预算是什么？测量指标是什么？有没有改变数据或训练目标？</em></div>

<h2 id="part-2">1. 先画一张“训练到应用”的地图</h2>
<div class="training-map" aria-label="模型训练和应用流程"><div><strong>数据</strong><span>文本、代码、示范、偏好</span></div><b>→</b><div><strong>目标函数</strong><span>下一 token、回答损失、奖励</span></div><b>→</b><div class="training-map-focus"><strong>参数 θ</strong><span>被梯度更新的模型</span></div><b>→</b><div><strong>评测</strong><span>损失、任务、事实、风险</span></div><b>→</b><div><strong>系统</strong><span>提示、检索、工具、权限</span></div></div>
<p>“训练模型”和“使用模型”是两个循环。训练循环用数据产生损失，再用梯度更新参数；推理循环通常固定参数，只把当前上下文送进去并逐 token 生成。接入检索或工具后，系统还会有一个外部执行循环。</p>
<div class="table-wrap"><table><caption>三个容易混淆的“变强”</caption><thead><tr><th>现象</th><th>可能改变的东西</th><th>没有改变什么</th></tr></thead><tbody><tr><th>基座损失下降</th><td>参数、数据、优化器或计算预算</td><td>不自动等于更会遵守指令</td></tr><tr><th>回答更像助手</th><td>SFT、偏好训练、系统提示</td><td>不一定代表事实知识更新</td></tr><tr><th>能查资料、执行任务</th><td>检索、工具、状态和验证循环</td><td>不一定代表模型本身参数改变</td></tr></tbody></table></div>

<h2 id="part-3">2. “规模”到底是哪一种规模？</h2>
<p>至少要区分四个量。它们都可能用“规模”描述，但含义完全不同。</p>
<div class="scale-cards"><div><strong>参数量 N</strong><span>模型中可学习的数字数量</span></div><div><strong>数据量 D</strong><span>训练处理的 token 数量</span></div><div><strong>计算量 C</strong><span>训练或推理做的运算量</span></div><div><strong>上下文长度 L</strong><span>一次输入可放的 token 数</span></div></div>
<p>例如，一个模型可以有很多参数但上下文很短；也可以上下文很长但参数不大。训练看过 1T token，也不代表一次推理能读 1T token。写报告时把 N、D、C、L 分开写，能避免很多误解。</p>
<div class="math">单位提醒：1B = 10⁹，1T = 10¹²。<br>70B 参数 × 20 token／参数 = 1,400B token = 1.4T token。</div>

<h2 id="part-4">3. 缩放法则：固定预算时怎样分配 N、D、C？</h2>
<p>经验研究常用幂律描述一种趋势：增加参数、数据或计算，验证损失通常下降，但每增加一倍带来的收益会递减。可以把它想成爬楼梯：前几级很有用，越往后同样的投入换来的下降越小。</p>
<div class="formula-card"><strong>教学化写法</strong><span>Loss ≈ A · N<sup>−α</sup> + B · D<sup>−β</sup> + C · ε</span><small>N 是参数量，D 是数据量，A、B、C 和指数由数据、架构与训练设置决定。</small></div>
<p>这不是一个可以脱离实验直接套用的精确公式。指数、常数和最佳配比都依赖模型结构、tokenizer、数据质量、优化方法、上下文长度和评测方式。</p>
<details><summary>“每个参数 20 个 token”到底是什么意思？</summary>
<p>它是 Chinchilla（2022）一类计算最优讨论中常被引用的数量级经验：在特定稠密模型、数据和训练设定下，固定计算预算时，参数和训练 token 应大致同步增长。举例，70B 参数乘以 20 token／参数约为 1.4T token。</p>
<p>这里的“参数”是模型参数数量，“token”是训练处理的位置数，不是 20 个不同单词；同一个 token 可能在语料中重复出现。它也不是所有现代模型的硬规则：换成 MoE、不同数据质量、不同训练目标或不同硬件约束，都应重新做小规模实验。</p>
</details>
<div class="table-wrap"><table><caption>固定计算预算下的直觉比较（教学示意）</caption><thead><tr><th>方案</th><th>参数 N</th><th>训练 token D</th><th>可能的问题</th></tr></thead><tbody><tr><th>小模型、少数据</th><td>1×</td><td>1×</td><td>知识和表示容量都有限</td></tr><tr><th>大模型、数据不增</th><td>4×</td><td>1×</td><td>可能“吃不饱”，数据不足</td></tr><tr><th>小模型、数据暴增</th><td>1×</td><td>4×</td><td>可能“学不动”，容量不足</td></tr><tr><th>配套增长</th><td>约 2×</td><td>约 2×</td><td>更接近合理的预算搜索方向</td></tr></tbody></table></div>
<p class="small muted">上表只表达资源分配直觉，不声称四种方案的真实损失可以按倍数直接比较。真正的选择需要小规模 sweep（多组实验）和独立验证集。</p>

<h2 id="part-5">4. “涌现能力”该怎样谨慎理解？</h2>
<p>有时评测图像看起来像这样：模型规模增加到某处，准确率突然从 0 变成 1，于是人们说能力“涌现”了。这里至少有两种可能：</p>
<div class="emergence-grid"><div><strong>真实的非线性</strong><span>模型内部组合了多个能力，某个阈值后才足够完成任务。</span></div><div><strong>指标的非连续</strong><span>答案只有全对才记分；小幅概率提升可能被离散指标放大。</span></div><div><strong>训练与数据变化</strong><span>规模变大时，数据、配方或后训练也可能同时变化。</span></div></div>
<p>因此更稳妥的说法是“在某些设置和指标上，能力随规模出现快速提升”，而不是把“某个参数量必然出现某能力”当作物理定律。要验证，应该看连续指标、多个任务、独立数据和完整训练配方。</p>

<h2 id="part-6">5. 预训练、微调、提示：谁被更新？</h2>
<div class="table-wrap"><table><caption>三种适配方式的对照</caption><thead><tr><th>方式</th><th>输入信号</th><th>参数是否更新</th><th>适合回答的问题</th></tr></thead><tbody><tr><th>预训练</th><td>海量文本或代码中的下一个 token</td><td>是，通常更新主模型</td><td>模型怎样获得语言与世界知识线索？</td></tr><tr><th>监督微调 SFT</th><td>问题—理想回答示范</td><td>是；也可只更新 LoRA</td><td>模型怎样学会按指令回答？</td></tr><tr><th>偏好优化</th><td>回答 A 比 B 好，或奖励高低</td><td>通常是</td><td>模型怎样更符合偏好？</td></tr><tr><th>提示 prompting</th><td>当前上下文和少量示例</td><td>否</td><td>不用训练，怎样临时改变任务条件？</td></tr></tbody></table></div>
<p>一个简单判断法：如果删掉这次对话，模型以后还会不会保留改变？会保留，通常是参数训练；不会保留，只影响当前请求，通常是上下文提示。真实产品可能同时使用系统提示、检索、微调和安全分类器。</p>
<details><summary>“微调只用几千条数据”是不是硬规则？</summary><p>不是。数据量取决于任务、格式、质量、重复次数、学习率和是否使用参数高效方法。少量高质量示范可能足够改变格式，大量低质量数据也可能把模型教坏。应该报告样本数、token 数、epoch、验证集和更新的参数范围，而不是只说“做了微调”。</p></details>

<h2 id="part-7">6. 从损失到行为：为什么训练目标很重要？</h2>
<p>预训练的下一 token 损失会奖励“预测参考文本”，但它没有直接告诉模型“怎样礼貌、怎样遵守用户格式或怎样拒绝危险请求”。这就是后训练存在的原因：换一种监督信号，模型会被推向另一类行为。</p>
<div class="objective-chain"><div><strong>下一 token</strong><span>给正确 token 更高概率</span></div><b>→</b><div><strong>示范回答</strong><span>给整段理想回答更高概率</span></div><b>→</b><div><strong>偏好／验证</strong><span>让更好的结果更常出现</span></div></div>
<p>注意“更好”必须先定义：人工偏好适合表达帮助性、清晰度和风格；程序验证适合答案可计算的数学、代码或格式任务；事实性还需要独立资料核验。一个奖励信号不能自动代表所有价值。</p>

<h2 id="part-8">7. 现代架构：保留主线，改变瓶颈</h2>
<p>现代模型通常仍保留 Q、K、V、注意力、FFN、残差连接和归一化。改动主要围绕四个瓶颈：深层训练稳定性、长上下文、每 token 计算量、生成时显存。</p>
<div class="table-wrap"><table><caption>从原始 Transformer 到现代常见变体</caption><thead><tr><th>部件</th><th>原始 Transformer</th><th>现代常见做法</th><th>形状或代价上的影响</th></tr></thead><tbody><tr><th>整体结构</th><td>Encoder + Decoder</td><td>Decoder-only 常见</td><td>统一成下一 token 接口；没有交叉注意力</td></tr><tr><th>归一化</th><td>Post-Norm、LayerNorm</td><td>Pre-Norm、RMSNorm</td><td>改变残差路径上的数值稳定性</td></tr><tr><th>位置</th><td>正弦／余弦</td><td>RoPE 等</td><td>在 Q、K 表示中加入位置关系</td></tr><tr><th>FFN</th><td>ReLU 稠密层</td><td>SwiGLU、MoE</td><td>门控改变特征通道；MoE 只激活部分专家</td></tr><tr><th>注意力头</th><td>每个头有自己的 K、V</td><td>MQA／GQA 共享 K、V</td><td>减少 KV Cache 的头数和显存</td></tr><tr><th>生成缓存</th><td>重复计算历史 K、V</td><td>KV Cache</td><td>缓存随层、头、序列长度增长</td></tr></tbody></table></div>

<h3 id="part-8a">7.1 Pre-Norm、RMSNorm：先看残差路径</h3>
<p>把一层 Transformer 简化成输入 <code>x</code> 加上子层输出 <code>F(x)</code>。Post-Norm 先相加再归一化：<code>y = Norm(x + F(x))</code>；Pre-Norm 先归一化再进入子层：<code>y = x + F(Norm(x))</code>。两者都叫残差结构，但归一化所处的位置不同。</p>
<p>RMSNorm 则是归一化公式的另一种选择。它使用向量均方根控制整体尺度，通常不减去均值。不要把“Pre-Norm”和“RMSNorm”当作同一件事：前者说<strong>放在哪里</strong>，后者说<strong>怎么算</strong>。</p>

<h3 id="part-8b">7.2 RoPE：位置关系怎样进入 Q、K？</h3>
<p>原始正弦／余弦编码把位置向量加到 token embedding 上。RoPE 的直觉是：按位置对 Q、K 的成对维度做旋转，再计算点积。这样两个位置的匹配分数会携带相对位移的信息。</p>
<div class="math">二维示意：<br>旋转后 q′ = [q₁ cos θ − q₂ sin θ，q₁ sin θ + q₂ cos θ]<br>位置不同，θ 不同；实际模型在多对维度上同时旋转。</div>
<p>RoPE 不是“自动拥有无限上下文”。训练长度、频率设计、外推方法和评测都会限制效果。上下文窗口变大，也不代表模型能同样可靠地使用每个位置。</p>

<h3 id="part-8c">7.3 MQA、GQA：为什么能省 KV Cache？</h3>
<p>生成第一个 token 时，模型要为每层的历史位置保存 K、V，下一轮查询会读取它们。假设 batch = 1、序列长度 L = 4096、每个头维度 d<sub>head</sub> = 128、层数 = 32、使用 16-bit（2 bytes）：</p>
<div class="math">标准多头，32 个 KV 头：<br>4096 × 32 × 32 × 128 × 2 × 2 bytes ≈ 2.15 GB<br>GQA，8 个 KV 头：约 2.15 × 8／32 ≈ 0.54 GB</div>
<p>这里的第二个“2”是 K 和 V 两份，数字是单个请求的教学估算，忽略 batch、对齐和框架额外开销。MQA 进一步让所有 query head 共享一组 K、V；GQA 则把 query head 分成若干组共享。它们减少缓存，不等于减少 query head 的数量，也不保证质量完全不变。</p>

<h3 id="part-8d">7.4 MoE：总参数很多，但每个 token 只走几位专家</h3>
<p>稠密 FFN 对每个 token 都执行同一套参数。Mixture of Experts（MoE）准备多个 FFN 专家，再由 router 为每个 token 选择 top-k 个。这样可以让<strong>总参数量</strong>很大，同时控制<strong>每 token 激活参数量</strong>。</p>
<div class="expert-diagram"><div><strong>token</strong><span>“mignon”</span></div><b>→ router</b><div><strong>top-k</strong><span>专家 2、专家 5</span></div><b>→</b><div><strong>加权合并</strong><span>得到 FFN 输出</span></div></div>
<p>路由不是“模型自己选择知识库”。专家通常是训练中形成的子网络，router 也需要训练与负载均衡。总参数、激活参数和 FLOPs 不是同一个数；序列长度、batch、通信和路由开销仍会影响真实速度。</p>

<h2 id="part-9">8. KV Cache：不改变答案，只改变生成成本</h2>
<p>自回归生成第 t 个 token 时，当前 query 要与前面 1…t 个位置的 K、V 交互。没有缓存时，每轮都重新处理历史；有 KV Cache 时，历史 K、V 保留下来，新 token 只计算自己的 K、V，并把它追加进去。</p>
<div class="cache-compare"><div><strong>没有缓存</strong><span>第 1 轮算 1 个位置<br>第 2 轮重算 2 个位置<br>……</span></div><b>对比</b><div class="cache-focus"><strong>有 KV Cache</strong><span>历史 K、V 复用<br>每轮主要新增 1 个位置</span></div></div>
<p>KV Cache 加速的是解码阶段的重复工作，却需要显存保存缓存。序列越长、层越多、KV 头越多，缓存越大；GQA／MQA 通过减少 K、V 头数降低它。KV Cache 不会让模型看到训练时没有的知识，也不改变 logits 的定义。</p>
<details><summary>为什么训练时常不需要同样的 KV Cache？</summary><p>训练时已知完整序列，可以用因果掩码一次并行计算所有位置；推理时下一个 token 尚未生成，必须逐步循环。缓存是为这个逐步循环复用历史中间结果。</p></details>

<h2 id="part-10">9. 模型能力、系统能力与评测边界</h2>
<div class="table-wrap"><table><caption>能力来自哪里？</caption><thead><tr><th>层次</th><th>例子</th><th>主要来源</th><th>如何验证</th></tr></thead><tbody><tr><th>基座能力</th><td>语言模式、代码、知识线索</td><td>预训练数据与参数</td><td>独立测试集、损失、任务评测</td></tr><tr><th>后训练行为</th><td>指令遵循、格式、语气、拒答</td><td>SFT、偏好或策略训练</td><td>行为测试、偏好评测、安全集</td></tr><tr><th>系统增强</th><td>检索、计算、文件操作、外部 API</td><td>工具、状态、执行与验证</td><td>端到端成功率、工具审计、事实核验</td></tr></tbody></table></div>
<p>“会检索”不等于“检索结果正确”，“能调用工具”不等于“有执行权限”，“损失下降”也不等于“所有真实任务都变好”。评测必须与目标对应，还要留出独立数据检测过拟合。</p>
<div class="note"><strong>最后的检查句：</strong>当你看到一个现代模型的改进时，先标记它属于“更多数据／参数／计算”“不同训练信号”“更高效的架构”还是“模型外的系统”。一个发布版本可能同时改变四者，所以不能从单个数字推断全部原因。</div>
<p class="source">本页的数字、矩阵形状、缓存估算和模型对照均为教学示例；不代表某个具体模型的完整配置或真实运行记录。推荐继续阅读<a href="l2-scaling.html">缩放法则</a>、<a href="l2-model-families.html">模型家族</a>、<a href="l2-attention-cache.html">注意力与缓存</a>、<a href="l2-normalization.html">归一化</a>、<a href="l2-moe.html">MoE</a>和<a href="l3-overview.html">第三讲训练导读</a>。</p>
</section>
