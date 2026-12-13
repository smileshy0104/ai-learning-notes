---
slug: l2-model-families
title: "Model families: BERT, GPT and three architectures"
collection: cme295
lecture: 2
lang: en
description: "BERT and GPT both predict cute. Which clues can they use? Switch between filling a gap, continuing a sentence and translating it, then trace which rows contribute to the loss."
order: 20
kind: lesson
status: published
tags: [BERT, GPT, T5, MLM, NSP, Cross-attention, Beginner]
---

## 1. Two ways to predict cute

Try filling each blank with one English word.

```text
1. A ___ teddy bear is reading
2. A ___
```

In the first line, `teddy bear` makes `cute` a natural choice. In the second, all you have is `A`. You do not even know that a bear is coming. Both exercises use the text `A cute teddy bear is reading`. **The target is the same, but the clues differ.**

The first exercise illustrates one of BERT’s pretraining tasks. The second illustrates GPT’s next-token prediction. Add the translation exercise from Lecture 1 and we can compare three Transformer architectures.

This chapter follows pages 6–21 of the Lecture 2 PDF. Follow one prediction before learning the abbreviations. Tokenisation, vector dimensions, probabilities and outputs are teaching examples. We treat each English word as one token.

## 2. Find the row making the prediction

Recall that each token enters the network as a row of numbers. After several layers, the row carries information about its surroundings. We call it a **contextual representation**. A position is visible if attention can read from it when computing this row. Visible positions can receive very different attention weights.

- An **encoder** lets each position read the entire valid input to its left and right, including itself. This is **bidirectional attention**.
- A **decoder** can read the current position and earlier positions in the sequence it is writing. The current row predicts the next token. This is **causal self-attention**.
- In an **encoder–decoder** model, the decoder can also consult the encoded source through **cross-attention**.

The original Transformer and T5 use both components in an **encoder–decoder** architecture. BERT keeps just the encoder, making it **encoder-only**. GPT is **decoder-only** and also drops the cross-attention that would query a separate encoder.

**Switch between the three tasks.** Look at the target at the bottom and find the tile marked “Current”. This row can read itself and all tiles marked “Visible”. Dashed tiles are inaccessible to it. The diagram isolates one prediction. Other rows can be scored at the same time in training.

<!-- lab:l2-family-view -->

| Architecture | Prediction row → target | Available clues |
| --- | --- | --- |
| Encoder-only · BERT | `[MASK]` → `cute` | English on both sides |
| Decoder-only · GPT | `A` → `cute` | The initial `A` |
| Encoder–decoder | `Un` → `ours` | All the English and the French so far |

`[MASK]` is a placeholder that replaces a word. `[BOS]` marks the start of an output sequence. The first two views omit boundary tokens. The translation keeps the French start marker so you can see where generation begins.

## 3. How can a decoder consult the source while writing?

Return to the [English-to-French example in Lecture 1](architecture.html). `Un ours` means “a bear”. We have written `Un` and are about to predict `ours`.

```text
A cute teddy bear is reading
   ↓ Encoder reads the sentence
One row per English word
   ↓ Cross-attention reads the rows
[BOS] Un → predict ours
```

Within a decoder layer, the same French position uses attention twice. **Self-attention** reads the French prefix `[BOS] Un`. **Cross-attention** then looks up information in the English source, including `teddy bear` and even the final `reading`. The full source is supplied before translation starts, so reading its last word reveals no future French token. Later generation steps can reuse the same encoded English source.

<details><summary>Optional · Where do Q, K and V come from, and how large are the matrices?</summary><p>A query Q describes what to find, keys K are used for matching, and values V supply the content. In decoder self-attention all three come from the French side. In cross-attention Q comes from the French side and K and V come from the English encoder output.</p><p>Take just the row for Un and 6 English positions. Assume a single head with 4 components each for queries, keys and values. Omit the batch dimension. Kᵀ swaps the rows and columns of K.</p><div class="math">Q (1 × 4) times Kᵀ (4 × 6) → scores (1 × 6)<br>Divide by √4 = 2, then softmax → weights (1 × 6)<br>Weights (1 × 6) times V (6 × 4) → result (1 × 4)</div><p>The 6 weights allocate a share to each English position. The final 4 entries form the vector read from the source. Later computations and the output layer score French candidates.</p></details>

<details><summary>Extra · How does T5 practise filling gaps with two stacks?</summary><p>T5 can replace a span of words with a special marker. Replace cute teddy with 〈gap A〉. The encoder reads A 〈gap A〉 bear is reading, and the decoder writes the marker followed by the missing words. We omit the final marker here. One gap can correspond to several output tokens.</p></details>

## 4. What exactly gets hidden?

### BERT replaces a word in the text

Replace token 2, `cute`, with `[MASK]`. That row can read itself, where it finds a placeholder. It can also read `teddy` to the right. **Row 2 recovers token 2.**

### GPT sets a reading boundary for each row

Keep the sentence intact and use a [causal mask](mask.html) to block positions to the right of each row. **Row 1 reads A and predicts token 2.** The row for `cute` can read `cute` because its next target is `teddy`.

Compare the first 4 positions. Rows are readers and columns are input positions. A ✓ permits reading and a × blocks it. Column 2 contains `[MASK]` for BERT and the original `cute` for GPT.

```text
        BERT         GPT
Column  1 2 3 4      1 2 3 4
Row 1   ✓ ✓ ✓ ✓      ✓ × × ×
Row 2   ✓ ✓ ✓ ✓      ✓ ✓ × ×
Row 3   ✓ ✓ ✓ ✓      ✓ ✓ ✓ ×
Row 4   ✓ ✓ ✓ ✓      ✓ ✓ ✓ ✓
```

**Find the row predicting `cute`.** Look at row 2 on the left and row 1 on the right. Each row can read itself. Neither can read the original answer at position 2 in this exercise.

## 5. How does BERT turn a row of numbers into a label?

Pages 7–9 introduce BERT (Bidirectional Encoder Representations from Transformers). **Bidirectional** means that information can come from either side. Consider two sentences with the same beginning up to `bank`.

- The **bank** approved the loan. Here `bank` is a financial institution.
- The **bank** was covered in mud. Here `bank` is the side of a river.

An encoder can use `loan` or `mud` on the right to produce different representations of `bank`. Every position has a row. The task determines which rows we use.

Suppose we want the sentiment of “I love this teddy bear.” BERT places `[CLS]` at the start and uses its row to gather information about the sentence. `[SEP]` marks a segment boundary. A **classification head** is a small network that turns a row of numbers into scores for the possible labels.

```text
[CLS] I love this teddy bear [SEP]
   ↓ Bidirectional encoding
Take the [CLS] row
   ↓ Classification head
Positive and negative scores
```

The ability to gather useful information at `[CLS]` comes from training. For a task such as marking names in a sentence, a classifier can instead produce a label for each token’s own row.

## 6. How does BERT practise without human labels?

Pages 10–14 introduce two **proxy tasks** for the original BERT. The text supplies the answers automatically. Training on these exercises prepares the encoder for later tasks such as sentiment classification.

### Exercise one · Masked language modelling (MLM)

Masked language modelling asks the model to recover the original tokens at selected positions. Take the two gaps on page 12. Record the original answers before replacing the words. We omit `[CLS]` and `[SEP]` here. A dash means that the position has no prediction target.

| Text | A | cute | teddy | bear | is | reading |
| --- | --- | --- | --- | --- | --- | --- |
| Input | A | `[MASK]` | teddy | bear | is | `[MASK]` |
| Target | — | `cute` | — | — | — | `reading` |

**Providing a clue and receiving a score are different roles.** `teddy` and `bear` provide clues. Only the two selected positions for `cute` and `reading` contribute to this exercise’s loss. Suppose the model assigns the original tokens probabilities of 0.6 and 0.5 respectively.

**Loss** measures prediction error. Here we use cross-entropy to score each target. Let `p` be the probability assigned to the original token. Take the natural logarithm `ln` and negate it to get `−ln(p)`. Higher probability for the original token means lower loss.

| Target | Probability | Loss |
| --- | --- | --- |
| `cute` | 0.6 | −ln(0.6) ≈ 0.5108 |
| `reading` | 0.5 | −ln(0.5) ≈ 0.6931 |

Using the [cross-entropy loss from Lecture 1](basics.html#part-8), the mean MLM loss is about `(0.5108 + 0.6931) ÷ 2 ≈ 0.602`. The denominator is 2 because we selected two targets. Even a longer sentence would use 2 if only these positions were selected.

<details><summary>From the original paper · Can we count [MASK] tokens to find the denominator?</summary><p>Original BERT first selects about 15% of tokens as targets. It then replaces about 80% of the selected tokens with [MASK], replaces 10% with a random token and leaves 10% unchanged. All three groups predict the original tokens and contribute to MLM loss.</p><p>Suppose we have 200 eligible positions and the proportions work out exactly. Of 30 selected positions, 24 get [MASK], 3 get random tokens and 3 retain the original tokens. Divide by 30 for the mean. The short sentence above illustrates two gaps without sampling at those proportions.</p></details>

### Exercise two · Next sentence prediction (NSP)

Next sentence prediction asks whether the second segment immediately followed the first in the source. Original BERT uses the `[CLS]` row for this binary decision.

- **Adjacent** · I took out a book. / Then I started reading.
- **Random pair** · I took out a book. / Mars has two moons.

The sampling procedure determines the label. A random pair is still labelled random even if the sentences flow naturally. Other encoders can use different pretraining tasks.

## 7. Which parameters change when the task changes?

Pages 15–17 switch to sentiment classification. Follow the same encoder through the following choices.

1. **Pretraining** uses text completion and sentence-pair exercises to update the encoder and its task heads.
2. **Full fine-tuning** replaces those heads with a sentiment classifier and uses labelled reviews to update both the classifier and the encoder.
3. **Frozen feature extraction** keeps the encoder fixed and trains only the new classifier. This saves the cost of updating the encoder but keeps its representations fixed for the new task.

<details><summary>If the sentiment prediction is wrong, must both the encoder and the classifier change?</summary><p>It depends on which parameters can be updated. Full fine-tuning can use gradients to update the encoder. When it is frozen, even a large loss only drives updates to the classifier. Both usually stay fixed when predicting on new reviews.</p></details>

## 8. How does GPT practise many continuations with one sentence?

Pages 18–19 introduce GPT (Generative Pre-trained Transformer). It keeps causal self-attention and feed-forward networks in the decoder and removes the cross-attention that reads a separate encoder. Prompt and answer form one sequence.

Adding `[BOS]` at the start moves the earlier row numbers forward by one. Find the row containing `A`. It still predicts `cute`. We omit the end marker here.

| Current input | English prefix available | Target |
| --- | --- | --- |
| `[BOS]` | No text yet | `A` |
| `A` | A | `cute` |
| `cute` | A cute | `teddy` |
| `teddy` | A cute teddy | `bear` |
| `bear` | A cute teddy bear | `is` |
| `is` | A cute teddy bear is | `reading` |

There are 6 targets here. Each row scores the next token using its own prefix. During training the recorded inputs are available, and the causal mask lets rows in the same layer run in parallel. During free generation, a new token must be chosen before it joins the prefix. Try the [sampling experiment in the overview](l2-overview.html).

<details><summary>Optional · What is the probability of generating two particular words in a row?</summary><p>Suppose the model gives cute probability 0.6 after A. Once cute joins the prefix, it gives teddy probability 0.5. Sampling from those distributions gives the continuation cute teddy probability 0.6 × 0.5 = 0.3. The second probability already accounts for cute. Multiplying the conditional probabilities gives the probability of a whole continuation. This is the probability chain rule.</p></details>

## 9. Both can translate. Where does the input go?

Pages 20–21 compare two generative architectures. Suppose both translate English into French.

- An **encoder–decoder** lets the English words read each other in both directions. The decoder consults English through cross-attention and reads the French prefix through causal self-attention.
- A **standard decoder-only model** puts the instruction, English source and French continuation in one sequence. The English `A` cannot read the later `bear`. By the time French generation begins, the entire English prompt is to the left and available to the generating position.

That explains how GPT can use the entire question without a separate encoder. Classification, translation and extraction can share a single continuation interface. Actual performance also depends on training data and adaptation to the task.

<details><summary>Optional · Must a single sequence always read only to the left?</summary><p>The attention mask determines visibility. In a prefix language model (prefix LM), prompt positions can read each other in both directions. Continuation positions can read the entire prompt and the continuation so far. The diagrams here compare standard causal GPT with bidirectional BERT.</p></details>

## 10. How can different architectures handle the same task?

Consider sentiment classification for “This bear is adorable.”

| Approach | How to obtain the result |
| --- | --- |
| BERT-style classification | Use a classifier on `[CLS]` to compare positive and negative scores |
| GPT-style continuation | Append “The sentiment is” and generate “positive” |
| Encoder–decoder | Encode the review, then generate the label “positive” |

For token labels, consider reading each encoder row. For a passage of text, consider autoregressive generation. For a clearly separated source and target, the two paths in our translation example are a natural fit. **Architecture determines how information flows. The task determines how we read and evaluate the result.**

## 11. Change one word. Which predictions might change?

Change `A cute teddy bear is reading` to `A cute teddy bear is sleeping`. Fix tokenisation, model parameters and computation, and disable randomness. Predict the outcome before revealing each answer.

<details><summary>BERT masks cute. Can its prediction change?</summary><p>Yes. The gap can read the last word, so replacing reading with sleeping changes the available evidence. Access to that evidence does not guarantee a different top choice.</p></details>
<details><summary>GPT reads A. Can its probability for cute change?</summary><p>No. Both prefixes are A. The edited word lies outside the visible range of this row.</p></details>
<details><summary>GPT reads is. Can the loss for the last word change?</summary><p>The distribution stays the same but the target changes. In the overview’s example, reading has probability 0.6 and sleeping has 0.4. The loss moves from −ln(0.6) ≈ 0.5108 to −ln(0.4) ≈ 0.9163. Lower target probability means higher loss.</p></details>
<details><summary>After writing Un, can the translator see the change at the end of the English source?</summary><p>Yes. Cross-attention can consult the entire encoded English sentence. Future French words remain inaccessible.</p></details>

## 12. Keep three questions separate

- **What is in the input?** `[MASK]` is an actual placeholder. It can appear in training or when asking the model to fill a gap at inference.
- **How far can a row read?** An attention mask limits the sources of information. Standard GPT can read the current row and predicts the next token.
- **Which positions count towards the loss?** Check the training targets. BERT’s MLM scores selected positions, including those selected but left unchanged.

Next we ask how many resources these models require in [parameters, data and compute budgets](l2-scaling.html).

Lecture material follows pages 6–21 of the Lecture 2 PDF, counting the cover as page 1. The 80/10/10 input procedure comes from section 3.1 of *BERT* by Devlin et al. The T5 span exercise and prefix visibility draw on sections 3.1 and 3.2 of *Exploring the Limits of Transfer Learning with a Unified Text-to-Text Transformer* by Raffel et al. The interactive diagram, loss calculations and comparison exercises are teaching supplements.
