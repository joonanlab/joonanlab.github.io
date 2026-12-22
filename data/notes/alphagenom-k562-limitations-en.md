---
title: "AlphaGenome, K562, and the Reality of Drug Discovery"
date: "2026-01-30"
summary: "The architecture and limitations of AlphaGenome, its dependence on K562 data, and why data investment matters in drug discovery."
tags: ["AlphaGenome", "drug-discovery", "K562", "foundation-model", "genomics"]
lang: "en"
category: "Genomics + AI"
---

AlphaGenome ([Avsec et al. 2026, Nature](https://doi.org/10.1038/s41586-025-10014-0)) uses deep learning to predict the effects of variants in noncoding regions. Deep learning models predicting noncoding variant effects have been developed over the past decade.

## The Difficulty of Studying Noncoding Variants

The opposite of noncoding is coding. Here "coding" refers to gene sequences that can become proteins, more precisely protein-coding sequences, and has nothing to do with programming. Coding sequences are intuitive. The flow from DNA to RNA to amino acids to proteins follows clear rules. A protein is determined by triplets of DNA bases. This is as deterministic as the sun rising in the east.

Noncoding regions, by contrast, lack such clear rules. They do not directly encode proteins, but critical regulatory elements bind within them during protein production. This is why humans can do more diverse things than potatoes despite having fewer genes. Highly evolved organisms achieve complexity by diversifying the combinations of elements that participate in the protein production process. These "binding" events follow some rules. For instance, a factor called FOXP1 recognizes and binds to the sequence CGATACAA. But this binding is not perfectly deterministic. On top of that, three-dimensional structure exponentially increases the complexity.

## Deep Learning Models Before AlphaGenome

When organisms produce proteins, that is, when genes are transcribed, regulatory elements bind to the DNA sequence. This binding does not occur in a one-dimensional space. The DNA sequence folds and loops into three-dimensional configurations. Sequences that are physically distant can come together at a single "moment of transcription."

To study noncoding genome transcription with language models, BERT was initially used. This was years ago, in the early days. BERT could only train on very short sequences with short tokens, making it unable to learn long-range transcriptional interactions. On the other side, CNN-based approaches attempted to capture sequence motif rules of regulatory elements, but these also trained on very short regions. Then Google developed Enformer ([Avsec et al. 2021, Nat Methods](https://doi.org/10.1038/s41592-021-01252-x)), which attached a transformer to a CNN model, enabling training on 100,000 base pairs at once. The transformer era followed, bringing diverse models. Transformers handle long-range dependencies well, yet their computational cost scales quadratically with sequence length. For genomic problems involving tens to hundreds of thousands of base pairs, a large gap emerged between "theoretically possible" and "practically trainable."

A different approach tried to bridge this gap: state space models like Mamba ([Gu & Dao 2023](https://arxiv.org/abs/2312.00752)). Mamba processes the sequence from left to right, passing information through a hidden state that summarizes prior context instead of attending over it. Its computational complexity is near-linear, and its advantages grow with sequence length (bi-directional Mamba also emerged, since DNA is a double helix). The structure looked appealing for genomic problems. DNA is sequential. Transcriptional regulation is the result of accumulated context along the sequence. Mamba represents this context through an evolving state rather than pairwise comparisons of all positions. In theory, it can process hundreds of thousands or even millions of base pairs in a single pass. While Mamba handles length well, it struggles to explicitly reveal how two spatially distant points connect. Its interpretability for enhancer-promoter interactions, when and in what combinations they meet, is weaker than attention-based models. A trade-off exists between "the ability to read long" and "the ability to dissect interactions."

## AlphaGenome's Architectural Choice

Against this backdrop, AlphaGenome made yet another architectural choice. It uses a UNet to compress long sequences into multi-resolution summaries and then reconstruct them. This reframes the "how long can we read" problem as one of spatial compression and restoration. A UNet first compresses the sequence progressively to capture broad context. This gathers regulatory signals tens of thousands of base pairs apart into a single representation space. It then restores the original resolution, preserving local information through skip connections. The structure was originally designed for medical imaging, where local lesions and global context must be seen at once, and AlphaGenome adapted it for genomics. The result is a model that asks what position the sequence block containing a variant occupies in the entire transcriptional regulatory network, not just whether the variant disrupts a motif. At least architecturally, that is what it aims to do.

## K562 as a Data Limitation

A substantial portion of AlphaGenome's training data comes from K562 and a small number of other well-characterized cell lines. K562 is an excellent model system. Experimental data is abundant, reproducibility is high, and vast amounts of ChIP-seq, ATAC-seq, and RNA-seq data have accumulated. From a deep learning perspective, it is an ideal training target. But K562 is a leukemia cell line. It is neither normal tissue nor a developmental context, and it is far removed from the actual patient cells where we hope drugs will work. What AlphaGenome predicts is "in the cellular state of K562, what functional signal might this sequence produce." That is a data limitation, not a modelling mistake. For drug discovery, the immediate question is whether a signal seen in K562 is reproduced in actual patient tissue.

In drug discovery, what we truly want to know is whether a variant causes disease, whether perturbing a regulatory axis changes the phenotype, and whether that effect is reproducible in specific tissues, developmental stages, and patient populations. AlphaGenome provides only the methodology. More precisely, it opens a possibility space: "this sequence may have regulatory potential." Causal direction is unclear, cell-type specificity is limited, and developmental stages or pathological states are barely represented. AlphaGenome expands the candidate pool. This is where the ideals and reality of drug discovery diverge. The model says "this variant looks important," but the experiment asks back "important when, where, and how?" Bridging that gap still requires classical but expensive experiments: primary cells, organoids, patient-derived samples.

## The Importance of Data Investment

Pharmaceutical companies looking to use AlphaGenome must generate patient-derived sample data. Publicly available data alone will not provide the answers. Enformer uses the Basenji2 dataset ([Kelley 2020, PLoS Comput Biol](https://doi.org/10.1371/journal.pcbi.1008050)) created by David Kelley at Calico, built from ENCODE and FANTOM data. With 5,313 human and 1,643 mouse tracks, this dataset has been used by multiple companies and research groups to develop models. But this level of data only demonstrates proof of concept, and real drug development demands purpose-built data.

Major international pharmaceutical companies generate their own data. While they also use public resources like UK Biobank, these companies invested directly in creating those datasets and secured early access. In Korea, public data initiatives like the National Integrated Bio Big Data project are being discussed, but active corporate data investment must proceed in parallel.

The noncoding genome is governed by loose, combinatorial, context-dependent rules. Patient-derived cell line data, cell line data treated with diverse drugs, and linkage to medical records are all necessary.

## Quantitative Genetics as the Key to Drug Discovery

Why did Google bother developing AlphaGenome? AlphaFold predicts protein structures. It can also assess how variants alter protein activity and develop drugs targeting those proteins. But there is a domain AlphaFold cannot reach. Humans are diverse. We have quantitative traits. Even among people diagnosed with the same disease, there are diverse subtypes and clinical distributions. Many genes and many variants are involved at once.

With whole-genome sequencing, more than 4 million variants can be found in a single individual. In a traditional experiment, one researcher studies one variant at a time. When will we get through 4 million? And that is just one patient.

AlphaGenome predicts the effect of one variant in under a second on a single GPU. From those predictions, the truly important one or two variants can be identified and experimentally validated.

## Reasons to Watch AlphaGenome's Progress

Those who have used AlphaGenome know: you can access its API for research. But currently, it predicts using limited cell information at the K562 level. For someone like me who studies autism, fetal brain data is needed, and such data is extremely rare. If I want to apply my own fetal brain data, I would need to fine-tune the AlphaGenome model. That is currently not straightforward.

Google will likely provide the AlphaGenome framework to various pharmaceutical companies. These companies will train it on their own high-quality proprietary data for drug discovery applications. What decides the outcome is producing good data, and companies investing directly in that effort.
