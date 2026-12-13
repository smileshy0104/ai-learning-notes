---
slug: introduction
title: "Lecture 1 · Introduction"
collection: cme295
lecture: 1
lang: en
description: "Follow an English sentence into French to see how a Transformer reads and writes, then explore Lecture 1 by question."
order: 10
kind: lesson
status: published
tags: ["Introduction", "History"]
---

<section id="introduction">
<div class="tag">Lecture 1 · Introduction · PDF pages 1–22</div>

<p><strong>How does a translation model decide where a word belongs?</strong> Look at the example on page 115. Even if you know no French, try to spot where the word for “cute” appears in each sentence.</p>
<div class="intro-example">
<div><span>English</span><span lang="en">A <strong>cute</strong> <u>teddy bear</u> is reading.</span></div>
<div><span>French</span><span lang="fr">Un <u>ours en peluche</u> <strong>mignon</strong> lit.</span></div>
</div>
<p>The underlined phrases both mean “teddy bear”. In English, <strong>cute</strong> comes before the bear. In this French sentence, <strong>mignon</strong> comes after it. Replacing each English word with its French equivalent in order would put the adjective in the wrong place.</p>
<details><summary>Take a guess · After writing Un ours en peluche, can the model still look back at cute?</summary>
<p><strong>Yes.</strong> The whole English sentence is available before translation begins. When predicting mignon, the model can consult the entire source, including cute. On the French side it has only Un ours en peluche so far. It cannot see lit yet. This distinction returns in <a href="mask.html#next-token">causal masking</a>.</p>
</details>

<h2 id="part-2">1. What should you take away from Lecture 1?</h2>
<p>The original <strong>Transformer</strong> is a neural network architecture, a design for organising computations. Start with two parts working together. The <strong>encoder</strong> reads the source and produces a list of numbers for each position that reflects its context. The <strong>decoder</strong> consults those numbers and the translation so far to decide what to write next.</p>
<div class="learning-steps">
<a href="tokens.html"><strong>① Split</strong>Break the text into pieces<span>For example, teddy bear</span></a>
<a href="embedding.html"><strong>② Represent</strong>Look up numbers for each piece<span>This list is a vector</span></a>
<a href="attention.html"><strong>③ Read</strong>Share clues across positions<span>What does cute describe?</span></a>
<a href="end-to-end.html#part-6"><strong>④ Write</strong>Use the source and the words so far<span>Next comes mignon</span></a>
</div>
<p class="small muted">A simplified guide to pages 24, 64 and 79–115. A piece of text processed by the model is a token. We follow the example split from the slides. Other tokenisers may split the sentence differently.</p>
<p>How does the model choose useful clues? It assigns different weights to different positions through <strong>attention</strong>. When teddy bear draws on cute in the same English sentence, that is <strong>self-attention</strong>. When the decoder writes French and consults the encoder’s English representations, that is <strong>cross-attention</strong>. The distinction is where the clues come from.</p>
<p>How does the model learn these patterns from examples? How do we put them to work? The course covers both <strong>training</strong> and <strong>applications</strong>. This lecture starts by following information from input to output.</p>

<h2 id="part-3">2. What can you pick up as you go?</h2>
<p>Pages 4–5 outline the goals for students interested in research, careers, personal projects or AI literacy. The course assumes some linear algebra and machine learning. Try these two questions to find a starting point.</p>
<details><summary>How do two vectors give one score? Try [0.5, −0.3] and [1, 0.2]</summary>
<p>Multiply matching entries and add the products. This <strong>dot product</strong> gives 0.5 × 1 + (−0.3) × 0.2 = 0.44. Arrange numbers in rows and columns and you have a matrix. See <a href="basics.html#part-2">vectors, matrices and shapes</a> for where these numbers come from.</p>
</details>
<details><summary>Does a score of 0.44 for “cute” mean a 44% chance of choosing it?</summary>
<p>The other scores matter too. In the toolbox example, a score of 0.44 gives “cute” about 31.3% probability. <a href="basics.html#part-7">Exponentials and softmax</a> show how to find that share. If the text says “cute”, we can use its probability to <a href="basics.html#part-8">compute the loss</a> and measure how closely the prediction matches the target.</p>
</details>
<p>If both questions feel unfamiliar, start with the fill-in exercise in the <a href="basics.html">basic toolbox</a>. It connects prediction, scoring and updating parameters. Parameters are numbers we adjust during training and reuse afterwards.</p>

<h2 id="part-4">3. From translation models to assistants with tools</h2>
<p>Pages 18–22 trace four overlapping stages in natural language processing (NLP). Follow a request for help with translation to see what changed.</p>
<details id="era-task" open><summary>2010s · Translation and sentiment analysis often used different models</summary>
<p>Given one restaurant review, a translation model might produce French text, a sentiment model might classify the opinion, and a named entity recogniser might pick out restaurant and place names. Each task often had its own model. Recurrent neural networks (RNNs) passed information along in sequence, so distant words needed many steps to influence each other.</p>
</details>
<details id="era-transformer" open><summary>2017 · The Transformer changed how information travels within a sentence</summary>
<p>“Attention Is All You Need” introduced the Transformer with translation as its main task. Its <strong>self-attention</strong> lets each source position read information directly from other positions in the same sentence. For instance, the model can use cute when computing a representation of teddy bear.</p>
<p>Many positions in a layer can be processed in parallel during training. This helps training scale, though results also depend on data and training methods. During generation, the model still has to choose a word before feeding it back in.</p>
</details>
<details id="era-chat"><summary>2022 · Translate, ask a follow-up and revise in one conversation</summary>
<p>The slides use the launch of ChatGPT to illustrate the spread of conversational products. You might ask for a French translation, follow up with “Why does the adjective come last in that phrase?” and then ask for a version suitable for children. Each request can draw on the earlier conversation.</p>
</details>
<details id="era-agent"><summary>Agents · From producing a translation to checking a document</summary>
<p>Suppose the goal is to translate a document and preserve its headings. With the right tools and permissions, a system can read the file, generate a translation, check the headings and fill in any omissions. The model proposes a step, external software runs authorised tools and the results return to the model. Checking the output tells us whether the task is complete.</p>
<p class="small muted">Page 22 uses coding tools. Document translation is a teaching example of how an agent can act on feedback.</p>
</details>

<h2 id="part-5">4. How do Transformer, LLM, ChatGPT and agent fit together?</h2>
<p>Imagine opening a chat product to request a document translation. Four questions help separate the terms.</p>
<ul>
<li><strong>How is computation organised?</strong> A Transformer is an architecture that specifies how components such as attention fit together.</li>
<li><strong>What generates text?</strong> A large language model (LLM) uses learned parameters to process language. Many LLMs use variants of the Transformer.</li>
<li><strong>Where do you ask?</strong> ChatGPT is an example of a conversational product that lets users interact with a model.</li>
<li><strong>What follows up on a multi-step task?</strong> An AI agent can combine a model, tools and a record of progress to decide what to do with each result.</li>
</ul>
<details><summary>Check yourself · Is a Transformer diagram enough to translate the sentence?</summary>
<p>You still need parameters that capture patterns in language. A network built from the diagram with random numbers has yet to learn the connection between cute and mignon. Training gives the model parameters it can use to produce a translation in context.</p>
</details>

<h2 id="part-6">5. Lecture 1 reading guide</h2>
<p>You are reading chapter 1 of 13. The other 12 follow in order. PDF page numbers count the cover as page 1. Supplements are additional material prepared for this site.</p>
<ol class="intro-route" start="2">
<li><a href="basics.html">Basic toolbox</a> · Supplement<span>How does filling in a blank lead to a parameter update?</span></li>
<li><a href="background.html">From counting to learned representations</a> · Supplement<span>Can word counts predict a sentence we have never seen?</span></li>
<li><a href="tokens.html">Tokens and vocabulary</a> · pp. 23–31<span>Does teddy bear have to be two tokens?</span></li>
<li><a href="embedding.html">Token representations</a> · pp. 32–44<span>How does an ID retrieve a list of numbers?</span></li>
<li><a href="neural-nets.html">Word2Vec, RNNs and LSTMs</a> · pp. 34–55<span>Why can earlier clues get lost as information travels word by word?</span></li>
<li><a href="attention.html">Self-attention</a> · pp. 56–62<span>How much information does a position read from its neighbours?</span></li>
<li><a href="components.html">Transformer components</a> · pp. 68–78<span>How does word order enter the calculation? How can deep stacks preserve inputs?</span></li>
<li><a href="architecture.html">Encoder and decoder</a> · pp. 63–78<span>How does the part writing the translation consult the source?</span></li>
<li><a href="mask.html">Causal masking</a> · p. 75<span>Why allow the whole source but hide future translation tokens?</span></li>
<li><a href="end-to-end.html">End-to-end translation</a> · pp. 79–115<span>From A to Un, how does the model generate the French sentence?</span></li>
<li><a href="beyond-lecture.html">From this lecture to modern models</a> · Supplement<span>Which parts of the original architecture do later models keep?</span></li>
<li><a href="deep-dive.html">Scale, training and modern architectures</a> · Supplement<span>What changes when we scale a model, fine-tune it or rewrite a prompt?</span></li>
</ol>
<p><strong>Return to the opening question.</strong> Which English and French words are available when the model predicts mignon? The discussion and closing slides on pages 116–118 look ahead to a broader question. How do we get from translation to systems that converse and use tools?</p>
<p class="source">Lecture 1 PDF pages 1–16 open the course, page 17 gives the outline and pages 18–22 trace the timeline. The sentence comes from pages 64 and 115. Phrase markings, the document task, calculations and self-checks are teaching additions.</p>
</section>
