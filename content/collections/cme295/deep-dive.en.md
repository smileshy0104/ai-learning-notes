---
slug: deep-dive
title: "Supplement: scale, training and modern architecture"
collection: cme295
lecture: 1
lang: en
description: "Use budgets, training signals and matrix shapes to connect scaling, post-training and modern Transformer variants."
order: 130
kind: lesson
status: published
tags: ["Scaling", "Training", "MoE", "GQA"]
---

<section id="deep-dive">
<div class="tag">Deeper supplement · after Lecture 1 · not PDF text</div>

<p>The previous page answered “what happened between the Transformer and modern large models”. This page asks three more concrete questions:</p>
<ol><li>Why should model, data and compute budgets be planned together?</li><li>What changes during each training stage?</li><li>How do modern architecture changes affect compute, memory and capability?</li></ol>
<p>If vectors, losses, gradients and parameter updates are unfamiliar, start with the <a href="../../../topics/cme295/basics.html#basics">basic toolbox</a>. This page uses those ideas without re-deriving all of backpropagation.</p>
<div class="note"><strong>How to read:</strong> whenever you hear “larger, faster or stronger”, ask four questions: <em>which quantity grew, what is the budget, what metric was measured, and did the data or objective change?</em></div>

<h2 id="part-2">1. Map the route from training to application</h2>
<div class="training-map" aria-label="Model training and application flow"><div><strong>Data</strong><span>text, code, demos, preferences</span></div><b>→</b><div><strong>Objective</strong><span>next token, answer loss, reward</span></div><b>→</b><div class="training-map-focus"><strong>Parameters θ</strong><span>updated by gradients</span></div><b>→</b><div><strong>Evaluation</strong><span>loss, tasks, facts, risks</span></div><b>→</b><div><strong>System</strong><span>prompts, retrieval, tools, permissions</span></div></div>
<p>“Training a model” and “using a model” are different loops. The training loop turns data into a loss and uses gradients to update parameters. Inference usually fixes parameters and generates token by token from current context. Retrieval or tools add an external execution loop.</p>
<div class="table-wrap"><table><caption>Three things that can look like “getting better”</caption><thead><tr><th>Observation</th><th>What may have changed</th><th>What did not necessarily change</th></tr></thead><tbody><tr><th>Base loss falls</th><td>Parameters, data, optimiser or compute budget</td><td>Instruction following does not follow automatically</td></tr><tr><th>Answers look more assistant-like</th><td>SFT, preference training or system prompts</td><td>Factual knowledge did not necessarily update</td></tr><tr><th>It can find facts or execute tasks</th><td>Retrieval, tools, state and verification loops</td><td>The model parameters did not necessarily change</td></tr></tbody></table></div>

<h2 id="part-3">2. Which kind of “scale” do we mean?</h2>
<p>At least four quantities are involved. They may all be called “scale”, but they mean different things.</p>
<div class="scale-cards"><div><strong>Parameters N</strong><span>learnable numbers in the model</span></div><div><strong>Data D</strong><span>training tokens processed</span></div><div><strong>Compute C</strong><span>operations during training or inference</span></div><div><strong>Context L</strong><span>tokens allowed in one input</span></div></div>
<p>A model can have many parameters but a short context, or a long context but relatively few parameters. Seeing 1T tokens during training does not mean that 1T tokens fit in one inference request. Keep N, D, C and L separate in technical writing.</p>
<div class="math">Unit reminder: 1B = 10⁹ and 1T = 10¹².<br>70B parameters × 20 tokens／parameter = 1,400B tokens = 1.4T tokens.</div>

<h2 id="part-4">3. Scaling laws: how should N, D and C share a budget?</h2>
<p>Empirical studies often describe a trend with power laws: increasing parameters, data or compute usually lowers validation loss, but each additional doubling brings diminishing returns. Think of climbing stairs: the first steps help a lot, while later steps buy less for the same effort.</p>
<div class="formula-card"><strong>Teaching-style form</strong><span>Loss ≈ A · N<sup>−α</sup> + B · D<sup>−β</sup> + C · ε</span><small>N is parameter count and D is data; constants and exponents depend on data, architecture and training setup.</small></div>
<p>This is not an exact formula that can be applied without experiments. Exponents, constants and the best allocation depend on architecture, tokenizer, data quality, optimisation, context length and evaluation.</p>
<details><summary>What does “20 tokens per parameter” actually mean?</summary><p>It is a widely cited order-of-magnitude lesson from Chinchilla (2022) and related compute-optimal discussions: under a particular dense-model, data and training setup, parameters and training tokens should grow together at a fixed compute budget. For example, 70B parameters times 20 tokens per parameter is about 1.4T tokens.</p><p>“Parameter” means model parameter count and “token” means processed training positions, not 20 distinct words; tokens can repeat in a corpus. It is not a hard rule for every modern model: MoE, data quality, objectives and hardware constraints require fresh small-scale experiments.</p></details>
<div class="table-wrap"><table><caption>Intuition for a fixed compute budget (teaching sketch)</caption><thead><tr><th>Plan</th><th>Parameters N</th><th>Training tokens D</th><th>Possible issue</th></tr></thead><tbody><tr><th>Small model, little data</th><td>1×</td><td>1×</td><td>Limited capacity and knowledge</td></tr><tr><th>Large model, no more data</th><td>4×</td><td>1×</td><td>May be under-trained</td></tr><tr><th>Small model, much more data</th><td>1×</td><td>4×</td><td>May lack capacity</td></tr><tr><th>Grow both</th><td>about 2×</td><td>about 2×</td><td>A more plausible direction to search</td></tr></tbody></table></div>
<p class="small muted">The table expresses allocation intuition, not a claim that real loss scales directly with these multiples. A real choice needs a small sweep and an independent validation set.</p>

<h2 id="part-5">4. How should we interpret “emergent abilities”?</h2>
<p>Sometimes an evaluation plot appears to jump from 0 to 1 as the model grows, leading to the claim that an ability “emerged”. At least three explanations are possible:</p>
<div class="emergence-grid"><div><strong>Real nonlinearity</strong><span>The model combines several abilities and crosses a threshold for the task.</span></div><div><strong>Discontinuous metric</strong><span>Only fully correct answers count; small probability gains can look like a large jump.</span></div><div><strong>Changing recipe</strong><span>Data, training recipe or post-training may also change with scale.</span></div></div>
<p>A safer statement is “under some settings and metrics, performance rises quickly with scale”, not “a fixed parameter count guarantees an ability”. Check continuous metrics, multiple tasks, independent data and the full training recipe.</p>

<h2 id="part-6">5. Pretraining, fine-tuning and prompting: what is updated?</h2>
<div class="table-wrap"><table><caption>Comparing adaptation methods</caption><thead><tr><th>Method</th><th>Signal</th><th>Are parameters updated?</th><th>Question it answers</th></tr></thead><tbody><tr><th>Pretraining</th><td>Next tokens in large text or code collections</td><td>Yes, usually the main model</td><td>How does a model acquire language and knowledge clues?</td></tr><tr><th>Supervised fine-tuning (SFT)</th><td>Question–ideal answer demonstrations</td><td>Yes; or only LoRA</td><td>How does it learn to follow instructions?</td></tr><tr><th>Preference optimisation</th><td>Answer A is better than B, or reward scores</td><td>Usually yes</td><td>How does it better match preferences?</td></tr><tr><th>Prompting</th><td>Current context and a few examples</td><td>No</td><td>How can a task change temporarily without training?</td></tr></tbody></table></div>
<p>A simple test is: if the conversation is deleted, will the change remain? If yes, it was probably parameter training; if it only affected the current request, it was probably context. A real product may use system prompts, retrieval, fine-tuning and safety classifiers together.</p>
<details><summary>Is “fine-tuning uses a few thousand examples” a hard rule?</summary><p>No. It depends on task, format, quality, repetition, learning rate and parameter-efficient methods. A small set of high-quality demonstrations can change formatting; a large low-quality set can teach harmful patterns. Report examples, tokens, epochs, validation and updated parameter ranges instead of only saying “we fine-tuned it”.</p></details>

<h2 id="part-7">6. From loss to behaviour: why does the objective matter?</h2>
<p>Next-token pretraining rewards assigning high probability to reference text. It does not directly tell the model how to be polite, follow a requested format or refuse a dangerous request. Post-training exists partly because changing the supervision signal pushes the model toward different behaviour.</p>
<div class="objective-chain"><div><strong>Next token</strong><span>raise the correct token probability</span></div><b>→</b><div><strong>Demonstration</strong><span>raise probability of an ideal answer</span></div><b>→</b><div><strong>Preference / verification</strong><span>make better outcomes more likely</span></div></div>
<p>“Better” must be defined. Human preference can express helpfulness, clarity and style; programmatic verification fits mathematics, code or constrained formats; factuality still needs independent evidence. One reward signal cannot represent every value.</p>

<h2 id="part-8">7. Modern architecture: keep the backbone, move the bottleneck</h2>
<p>Modern models usually keep Q, K, V, attention, FFN, residual connections and normalisation. Changes target four bottlenecks: stable deep training, long context, per-token compute and generation memory.</p>
<div class="table-wrap"><table><caption>From the original Transformer to common variants</caption><thead><tr><th>Component</th><th>Original Transformer</th><th>Common today</th><th>Effect on shape or cost</th></tr></thead><tbody><tr><th>Overall structure</th><td>Encoder + Decoder</td><td>Decoder-only is common</td><td>Unifies next-token interface; no cross-attention</td></tr><tr><th>Normalisation</th><td>Post-Norm, LayerNorm</td><td>Pre-Norm, RMSNorm</td><td>Changes numerical stability along residual path</td></tr><tr><th>Position</th><td>Sinusoidal</td><td>RoPE and similar</td><td>Adds position relations in Q and K representations</td></tr><tr><th>FFN</th><td>Dense ReLU layer</td><td>SwiGLU, MoE</td><td>Gating changes channels; MoE activates some experts</td></tr><tr><th>Attention heads</th><td>Each head has its own K and V</td><td>MQA / GQA share K and V</td><td>Fewer KV heads and less cache memory</td></tr><tr><th>Generation cache</th><td>Recompute historical K and V</td><td>KV Cache</td><td>Cache grows with layers, heads and sequence length</td></tr></tbody></table></div>

<h3 id="part-8a">7.1 Pre-Norm and RMSNorm: start with the residual path</h3>
<p>Reduce one Transformer layer to input <code>x</code> plus sublayer output <code>F(x)</code>. Post-Norm adds first and normalises after: <code>y = Norm(x + F(x))</code>. Pre-Norm normalises before the sublayer: <code>y = x + F(Norm(x))</code>. Both are residual designs; they place normalisation differently.</p>
<p>RMSNorm is a different choice of normalisation formula. It controls overall scale using the root mean square and usually does not subtract the mean. Do not treat Pre-Norm and RMSNorm as the same idea: one says <strong>where</strong>, the other says <strong>how</strong>.</p>

<h3 id="part-8b">7.2 RoPE: how do position relations enter Q and K?</h3>
<p>Original sinusoidal encoding adds a position vector to the token embedding. RoPE rotates paired Q and K dimensions by an angle determined by position before taking their dot product. The matching score can therefore carry information about relative displacement.</p>
<div class="math">Two-dimensional sketch:<br>q′ = [q₁ cos θ − q₂ sin θ, q₁ sin θ + q₂ cos θ]<br>Different positions use different θ; real models rotate many pairs of dimensions.</div>
<p>RoPE is not automatic infinite context. Training length, frequency design, extrapolation and evaluation limit performance. A larger context window also does not mean every position is used equally reliably.</p>

<h3 id="part-8c">7.3 MQA and GQA: why can they save KV Cache?</h3>
<p>During generation, each layer stores K and V for historical positions so the next query can read them. Suppose batch = 1, sequence length L = 4096, head dimension d<sub>head</sub> = 128, layers = 32 and 16-bit values (2 bytes):</p>
<div class="math">Standard multi-head, 32 KV heads:<br>4096 × 32 × 32 × 128 × 2 × 2 bytes ≈ 2.15 GB<br>GQA, 8 KV heads: about 2.15 × 8／32 ≈ 0.54 GB</div>
<p>The second “2” is for K and V. This is a teaching estimate for one request, ignoring batch, alignment and framework overhead. MQA makes all query heads share one K/V set; GQA groups query heads to share. They reduce cache, not the number of query heads, and quality need not remain identical.</p>

<h3 id="part-8d">7.4 MoE: many total parameters, only some experts per token</h3>
<p>A dense FFN runs the same parameters for every token. Mixture of Experts (MoE) prepares multiple FFN experts, then a router selects top-k experts for each token. This makes <strong>total parameter count</strong> large while controlling <strong>active parameters per token</strong>.</p>
<div class="expert-diagram"><div><strong>token</strong><span>“mignon”</span></div><b>→ router</b><div><strong>top-k</strong><span>experts 2 and 5</span></div><b>→</b><div><strong>weighted merge</strong><span>FFN output</span></div></div>
<p>Routing is not the model selecting a database of facts. Experts are sub-networks formed during training, and the router also needs training and load balancing. Total parameters, active parameters and FLOPs are different quantities; length, batch, communication and routing overhead still affect speed.</p>

<h2 id="part-9">8. KV Cache: same answer target, different generation cost</h2>
<p>When generating token t, the current query attends to K and V for positions 1…t. Without caching, history is processed again each round. With KV Cache, historical K and V remain available; the new token only computes its own K and V and appends them.</p>
<div class="cache-compare"><div><strong>Without cache</strong><span>round 1 computes 1 position<br>round 2 recomputes 2<br>…</span></div><b>versus</b><div class="cache-focus"><strong>With KV Cache</strong><span>reuse historical K and V<br>mostly add 1 position per round</span></div></div>
<p>KV Cache accelerates repeated decoding work but consumes memory. Longer sequences, more layers and more KV heads make it larger; GQA / MQA reduce it by using fewer K/V heads. KV Cache does not add knowledge missing from training and does not redefine the logits.</p>
<details><summary>Why is the same KV Cache often unnecessary during training?</summary><p>During training the full sequence is known, so causal masking lets all positions be computed in parallel. During inference the next token is not known and the loop is sequential. The cache reuses historical intermediate results in that loop.</p></details>

<h2 id="part-10">9. Model capability, system capability and evaluation boundaries</h2>
<div class="table-wrap"><table><caption>Where does a capability come from?</caption><thead><tr><th>Layer</th><th>Examples</th><th>Main source</th><th>How to verify</th></tr></thead><tbody><tr><th>Base capability</th><td>Language patterns, code, knowledge clues</td><td>Pretraining data and parameters</td><td>Independent sets, loss, task evaluations</td></tr><tr><th>Post-training behaviour</th><td>Instruction following, format, tone, refusal</td><td>SFT, preference or policy training</td><td>Behaviour, preference and safety evaluations</td></tr><tr><th>System augmentation</th><td>Retrieval, calculation, file operations, external APIs</td><td>Tools, state, execution and verification</td><td>End-to-end success, tool audit, fact checking</td></tr></tbody></table></div>
<p>“Can retrieve” does not mean “retrieves correct evidence”; “can call a tool” does not mean “has execution permission”; and lower loss does not mean every real task improved. Match evaluation to the target and keep independent data to detect overfitting.</p>
<div class="note"><strong>Final check:</strong> when you see a modern model improvement, label it as “more data / parameters / compute”, “a different training signal”, “a more efficient architecture” or “an external system”. A release can change all four, so one number cannot explain everything.</div>
<p class="source">All numbers, shapes, cache estimates and comparisons are teaching examples, not a complete configuration or runtime trace of a particular model. Continue with <a href="l2-scaling.html">scaling laws</a>, <a href="l2-model-families.html">model families</a>, <a href="l2-attention-cache.html">attention and caching</a>, <a href="l2-normalization.html">normalisation</a>, <a href="l2-moe.html">MoE</a> and the <a href="l3-overview.html">Lecture 3 training overview</a>.</p>
</section>
