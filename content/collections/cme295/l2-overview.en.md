---
slug: l2-overview
title: "Lecture 2 overview: from Transformer to LLM"
collection: cme295
lecture: 2
lang: en
description: "Follow a teddy bear through one prediction. Change the draw and temperature, distinguish scoring from decoding and training, and explore the six lecture topics."
order: 10
kind: lesson
status: published
tags: [Lecture 2, LLM, Beginner, Learning path]
---

## How does the Transformer from Lecture 1 continue a sentence?

```text
A cute teddy bear is ___
```

The first time, the bear is `reading`. The second time, it is `sleeping`. **How can both happen with the same input and no further training?**

Two names help us get started. A **Transformer** is a network architecture. Lecture 1 showed how it lets words exchange information. A **large language model (LLM)** is a large model trained on extensive language data. Here we connect the two by using the Transformer decoder architecture to predict the next token from the text so far.

In the translation example from Lecture 1, an encoder read the source and a decoder consulted it while writing the translation. Here the prompt and continuation form a single sequence. A **decoder-only** model can already draw on `teddy bear` when it reaches `is`, so it can score possible continuations directly.

Pages 1–5 of the Lecture 2 PDF recap Lecture 1 and introduce six topics. The tokenisation, vectors, probabilities and draws below are teaching examples. Try the experiment first and return to the arithmetic as needed.

## From 5 input tokens to token 6

A **token** is a unit of text the model processes. Here we use one token per English word and omit special markers. A real tokeniser may split a word into several pieces.

<div class="l2-journey"><div><strong>① Read the prefix</strong><span>A · cute · teddy · bear · is</span></div><div><strong>② Compute probabilities</strong><span>reading 60% · sleeping 40%</span></div><div><strong>③ Choose and append</strong><span>A cute teddy bear is <b>sleeping</b></span></div></div>

**How does text turn into numbers?** The [tokeniser](tokens.html) assigns an ID to each token. The model uses each ID to look up a row of numbers called an [embedding](embedding.html). With 3 numbers per row, the 5 positions form a table with **5 rows and 3 columns**. Each row represents one position.

**How can the last row use earlier words?** Initially, the row for `is` has only its own word embedding. [Self-attention](attention.html) lets it read itself and the 4 earlier positions. Position information helps distinguish order and distance. A feed-forward network (FFN) then processes each row separately. After several layers, the final row carries information about the prefix.

The output layer uses the last row to assign a raw score, or **logit**, to each vocabulary item. **Softmax** turns the scores into probabilities that sum to 1. To make selection easy to see, suppose there are just two choices at this step, `reading` at 60% and `sleeping` at 40%.

**Does the most likely word always appear?** Taking the highest score every time is called **greedy decoding**. It picks `reading` here. Drawing according to the probabilities is called **sampling**, which gives `sleeping` a chance too. The rule for making a choice is a **decoding strategy**.

## Try it. How can one sentence have two continuations?

Imagine a line from 0 to 1. Give the left 60% to `reading` and the right 40% to `sleeping`. Draw a point uniformly along the line and choose the word whose segment contains it. The vertical marker shows the draw. The two colours meet at the boundary.

Compare the first two draws and watch the marker move. Then try the third case. The marker stays put. Which boundary moves?

<!-- lab:l2-next-token -->

- **First draw.** The point 0.25 falls to the left of 0.60, selecting `reading`.
- **Second draw.** Only the point changes. At 0.65 it crosses 0.60, selecting `sleeping`. The model scores and sampling probabilities are unchanged.
- **Third draw.** Keep 0.65 and lower the temperature from 1 to 0.5. Temperature controls how concentrated the sampling distribution is. The higher-scoring `reading` now occupies about 69.23% of the line. Its segment includes 0.65, so `reading` wins again.

<details><summary>Optional · Where does 69.23% come from?</summary><p>At temperature 1 we use the original scores. At 0.5 we divide each score by 0.5, doubling it. Since exp(2x) = exp(x)², we can square each original probability and divide by the new total.</p><div class="math">reading　0.6² = 0.36<br>sleeping　0.4² = 0.16<br>Total　0.36 + 0.16 = 0.52<br>reading　0.36 ÷ 0.52 ≈ 69.23%<br>sleeping　0.16 ÷ 0.52 ≈ 30.77%</div></details>

**All three trials use the same prefix and raw model scores.** A different draw can change the selected word. A different temperature can change the sampling probabilities too. Once a different word joins the prefix, the model may produce different raw scores on the next round.

## Four tools to revisit as needed

### 1. How do you read vectors and matrices?

`[0.2, −0.5, 0.9]` is a vector, an ordered list of 3 numbers. Stack several vectors as rows to get a matrix. Here are the last two rows of our input.

```text
          Entry 1   Entry 2   Entry 3
bear        0.2      −0.5       0.9
is          0.1       0.4      −0.2
```

Both rows come from the same embedding table. Another sentence may look up different rows. The numbers stored in that table and adjusted during training are **parameters**. Which rows a prompt uses and how many parameters the table holds are separate questions.

### 2. How does attention score positions?

Think of `is` as the position asking a question. The model turns its vector into a query Q describing what to look for. It turns the vector at `bear` into a key K for comparison. Here is a separate pair of vectors chosen for easy arithmetic.

```text
Query Q      [1, 2, 3]
Key K        [0, 1, 0]
Dot product  1×0 + 2×1 + 3×0 = 2
Scaled       2 ÷ √3 ≈ 1.155
```

The **dot product** multiplies matching entries and adds the products. Each key has 3 components, so scaled dot-product attention divides by √3. Both direction and length affect the score. We need scores for all visible positions to compute each position’s share.

### 3. Where do we use softmax?

Inside **attention**, it determines how much information to read from each position. At the **output**, it assigns probabilities to candidate words. The calculation is the same, but the recipients differ.

For the output, choose two convenient raw scores, `ln 3` and `ln 2`. The natural logarithm ln and the exponential function exp undo each other, so exponentiation gives exactly 3 and 2.

```text
reading    exp(ln 3) = 3
sleeping   exp(ln 2) = 2
Total      3 + 2 = 5
Shares     3 ÷ 5 = 60%, 2 ÷ 5 = 40%
```

That recovers the starting probabilities in the experiment. For a refresher on why `exp(0)` equals 1, revisit [exponentiation and softmax in Lecture 1](basics.html#part-7).

### 4. What happens to the original information across layers?

Write the original numbers at a position as `x` and the change produced by a sublayer as `f(x)`. A **residual connection** adds them entry by entry, giving the original information a direct path forward.

```text
Original x       [1,  3]
Sublayer f(x)    [2, −1]
Sum              [3,  2]
```

The next layer receives the sum. The scale of these numbers can change as layers accumulate. The normalisation chapter explores how to adjust that scale and where to do so.

## What happens after we pick sleeping?

Append `sleeping` from the second draw. Generating one new token from the current prefix and then including it in the next prefix is **autoregressive generation**. Stop at an end marker or a length limit.

```text
Round 1   A cute teddy bear is          → sleeping
Round 2   A cute teddy bear is sleeping → ?
```

<details><summary>Do we need to recompute all 5 earlier positions?</summary><p>A KV cache stores the keys K and values V already computed for the first 5 positions at each layer. Keys are used for matching and values provide information. The causal mask keeps earlier positions from seeing later additions, so the old keys and values remain valid with the fixed model and positions in our example. The new position still uses its query to read them.</p></details>

<details><summary>Has the model learned something new by choosing a different word?</summary><p>The context changed. During inference here, the trained model computes outputs with its parameters fixed. During training, we compute loss and gradients from data and an optimiser updates the parameters.</p></details>

<details><summary>Does 60% for reading mean the bear has a 60% chance of actually reading?</summary><p>That number describes how the model allocates probability to the next word given the prefix. To establish what a real bear is doing, we would need independent observations or evidence.</p></details>

## Six themes and their PDF pages

Page numbers count the cover as page 1. Page 5 lists six themes. The site splits the fourth into three articles. Take one question into each reading.

1. **Model families · pages 6–21**　When predicting `cute`, why can BERT use the later `teddy bear` as a clue while GPT sees only the initial `A`? See [BERT, GPT and the three architectures](l2-model-families.html).
2. **Scaling laws · pages 22–34**　If the model grows, how much training text can it still read on a fixed budget? See [parameters, data and compute](l2-scaling.html).
3. **Expert routing · pages 35–50**　If a layer has several feed-forward networks, must each token visit all of them? See [how MoE selects experts](l2-moe.html).
4. **Architecture optimisations · pages 51–88**　[Position](l2-position.html) explores how order influences matching (pages 51–74). [Attention and caching](l2-attention-cache.html) covers visibility and reuse (pages 75–83). [Normalisation](l2-normalization.html) covers scale across layers (pages 84–88).
5. **Decoding strategies · pages 89–123**　Beyond temperature, how can we restrict candidates or compare multiple continuations? See [greedy decoding, beam search, sampling and constraints](l2-decoding.html).
6. **Prompting and reasoning · pages 124–137**　How might the prediction change if the prompt mentioned an open book? See [context, examples and reasoning](l2-context-reasoning.html).

Page 138 closes the slides. The site adds a [Lecture 2 review](l2-review.html) with a JSON exercise that separates finding information, calculating an answer and checking its format.

## A first reading

Read the opening question of each article in order. When you meet a formula, identify its input and output. Budget calculations, rotation matrices and memory estimates can wait for a second reading.

Try the five experiments in the following chapters. Switch between filling a gap, continuing a sentence and translating it to see which clues are available. Then explore how to split a budget between parameters and data, change the number of active experts, add layers to see how far information can travel, and adjust temperature to watch probabilities change. Predict the outcome before switching each setting.

## Close the notes and explain one continuation

<details><summary>What changes first when you add “The bear holds a book” to the prompt or lower the temperature?</summary><p>Adding text changes what the model reads, so its raw scores may change. Lowering temperature alone lets you reuse the same raw scores while changing the sampling probabilities.</p></details>

<details><summary>The text says reading but the draw picked sleeping. Which word supplies the probability for training loss?</summary><p>Standard next-token pretraining uses the recorded target reading. With the original distribution in our example, its loss is −ln(0.6) ≈ 0.5108. Training can look up that probability directly without sampling. Free generation continues from the sampled sleeping.</p></details>

This connects Lecture 2, **how a model generates**, to [pretraining in Lecture 3](l3-pretraining.html), **how it learns those scores**. For now, start with [two prediction tasks on the same sentence](l2-model-families.html).
