---
slug: l5-overview
title: "Lecture 5 overview: make it fit, make it fast"
collection: cme295
lecture: 5
lang: en
description: "Follow the slides through LLM systems: from GPU bottlenecks and FlashAttention to distributed training and inference optimisation."
order: 10
kind: lesson
status: published
tags: [Lecture 5, LLM Systems, Overview]
---

## Why does this lecture matter?

The first four lectures explained how a model computes and how training makes it better. Once you put a model with tens or hundreds of billions of parameters onto real hardware — feeding it trillions of tokens during training and serving thousands of users at once — you immediately hit two walls: **it does not fit in memory**, and **it runs too slowly or costs too much**.

Two questions therefore run through the whole lecture: **How do we make it fit?** and **How do we make it fast?**

<div class="flow"><span class="chip">single GPU: move less data</span><span class="arrow">→</span><span class="chip">many GPUs: share storage and compute</span><span class="arrow">→</span><span class="chip">inference: cache, compress, verify in parallel</span></div>

Start with one counter-intuitive systems rule: **more arithmetic is not always slower, and fewer parameters do not always feel faster to the user.** Real speed depends not only on how many multiplications happen, but also on how many times data moves through memory, how much crosses between GPUs, how long a request waits in the queue, and how many output tokens the model writes.

## Reading order following the slides

All page numbers are physical PDF pages, with the cover as page 1. Many consecutive pages are a single animated diagram unfolding step by step.

| Thread | Pages | Articles | Core question |
| --- | --- | --- | --- |
| Introduction / motivation and GPUs | 1–12 | This page, [hardware and units](l5-hardware.html) | How do compute, capacity and bandwidth differ, and why is data movement the bottleneck? |
| FlashAttention | 13–62 | [Online softmax and tiling](l5-flash.html) | How can one GPU run attention faster and with less memory without storing the n×n table? |
| Training memory | 63–70 | [Why training stores more than weights](l5-training-memory.html) | Beyond weights, how much memory do activations, gradients and Adam state take? |
| Data parallelism and ZeRO | 71–74 | [Data parallel and sharding](l5-zero.html) | How does ZeRO cut away duplicated training state across data-parallel GPUs? |
| TP / PP / CP / EP and discussion | 75–88 | [Model parallelism](l5-parallel.html) | When one GPU cannot hold the model, how do we split by width, layer, length or expert? |
| Inference latency, cost and roofline | 89–102 | [Prefill, decode and bottlenecks](l5-latency-roofline.html) | Why are long outputs slower than long inputs, and how does the roofline diagnose bottlenecks? |
| KV Cache and paging | 103–120 | [Cache and PagedAttention](l5-kv-paging.html) | Why does KV caching fragment memory, and how does a paged block table fix it? |
| Shared KV heads and low-rank representations | 121–137 | [GQA and MLA](l5-gqa-mla.html) | Beyond tidy layout, how do we store fewer and shorter KV vectors? |
| Speculative decoding | 138–147 | [Speculative decoding and its distribution proof](l5-speculative.html) | How can a small draft model and parallel target verification keep the exact target distribution? |
| Distillation, MTP | 148–151 | [Multi-token prediction](l5-mtp.html) | How do we align drafts better or predict multiple tokens from one shared backbone? |
| Discussion / summary | 152–156 | [Review and self-test](l5-review.html) | When “the model is slow”, in what order should we diagnose and choose a fix? |

## Four kinds of “optimisation”

Seeing so many speed-ups side by side, it is easy to assume they are all free switches you just flip on. In fact they change completely different things:

| Kind | Example | Does it change the model definition or distribution? |
| --- | --- | --- |
| Equivalent rearrangement of computation | FlashAttention | Mathematically the same attention; finite floating-point precision introduces tiny rounding differences |
| Storage / execution scheduling | ZeRO, PagedAttention | The model objective is unchanged, though parallel reduction order can shift rounding slightly |
| Architecture or representation change | GQA, MLA, MTP | Alters layers or training heads; requires matching design and training rather than swapping existing weights |
| Sampling acceleration with correction | Speculative decoding | Preserves the target model’s exact sampling distribution when the algorithm’s conditions hold |

Calling them all “systems optimisations” does not make them the same kind of drop-in lossless switch.

## Prerequisites

- [Self-attention](attention.html): Q, K, V dot products, softmax and weighted sums.
- [Lecture 2 on attention and cache](l2-attention-cache.html): first notions of KV Cache and GQA.
- [Lecture 3 on the training loop](l3-overview.html): forward pass, backward pass and parameter updates.
- [Lecture 4 on distillation](l4-opd.html): note the opposite KL direction when comparing with this lecture’s distillation.

## Reading notes

The material follows the lecture 5 PDF and the English transcript; the schematic diagrams, worked numbers, roofline estimates and speculative-decoding examples are teaching constructions, not real GPU benchmarks or real model output. Hardware specs, API prices, model names and FlashAttention versions in the slides reflect the slide snapshot rather than a current product list.
