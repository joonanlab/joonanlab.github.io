---
title: "The Current State of Synthetic Enhancer Design"
date: "2026-04-08"
summary: "This year's omics foundation research is dominated by diffusion models and synthetic enhancers. Tracing the shift from prediction to design in the gLM field."
tags: ["genomics", "deep-learning", "enhancer"]
lang: "en"
category: "Genomics + AI"
---

This year's omics foundation research is dominated by diffusion models and synthetic enhancers. This was expected, but results are emerging faster than anticipated. Omics foundation models are being developed to predict the molecular layers of the central dogma: DNA, RNA, and Protein. For DNA, the question is "What effect do all these variants have?" Google's AlphaGenome and other gLMs (genomic language models) are the main examples. For RNA, it is "How does gene expression influence phenotype?" The premise is that gene expression is cell-type-specific and that expression defines cellular identity. Single-cell foundation models are already established, and concepts like virtual cells and digital cells have emerged. Diffusion models that predict and generate how such cells emerge under specific conditions are now the dominant trend. For protein, structure prediction is already well-established with AlphaFold.

## From Prediction to Design

The gLM field is clearly moving from prediction to design. In synthetic enhancer design, researchers use deep learning models to create entirely new enhancer DNA sequences that function only in desired cell types.

## The Need for This Approach

The human body carries 4 to 5 million variants, and most of them contribute to traits cumulatively. If a variant had a large effect on an organism, it would not have survived through long evolutionary history. So to study associations between variants and traits or diseases, one must remove population-level differences accumulated through evolution and precisely measure only the biological contribution. This is no easy task.

Google DeepMind's AlphaGenome ([Avsec et al. 2026, Nature](https://doi.org/10.1038/s41586-025-10014-0)) and similar gLMs measure how much gene expression changes in a specific cell due to a given variant in a DNA sequence. Gene expression is equated with phenotype, and the cumulative effect of variants can be simulated. But to understand the causal role of a variant in a trait, one must know the functional characteristics of the region where that variant occurs. Most of the millions of variants in humans arise in noncoding regions, which do not encode proteins. Noncoding regions contain functional sequences such as enhancers and promoters that help regulate genes. These functional sequences vary in length, location, and mode of action across cell types and developmental stages, so they are extremely difficult to measure. A rapidly emerging line of research therefore uses gLMs to synthesize enhancers predicted to have specific rules and functions, then measures them directly. If such synthetic enhancers can modulate gene expression levels, they could themselves be therapeutics.

## Generational Progress in Synthetic Enhancer Design

**Generation 1: Inverting Prediction Models (In Silico Evolution, ISE)**

First build a good model that predicts enhancer activity from sequence, then iteratively modify the sequence to maximize the model's output. In 2022, DeepSTARR ([de Almeida et al. 2022, Nat Genet](https://doi.org/10.1038/s41588-022-01048-5)) demonstrated this in Drosophila. It is intuitive and lets you optimize specificity directly, but it can produce adversarial sequences that score high in the model and do not actually work. These sequences lie outside the natural DNA distribution.

**Generation 2: Motif Grammar-Based Design**

First decode the enhancer grammar: which transcription factor binding motifs, in which arrangement, make an enhancer functional in a specific cell type. Then assemble sequences according to those rules. This is the most interpretable approach, but it is limited by dependence on already-known motifs.

**Generation 3: Generative Language Models**

Learn the actual distribution of regulatory DNA, then conditionally sample new sequences. Generation 3 models generate directly from natural DNA distributions, so in theory their sequences should be more biologically realistic than those from Generation 1. ATGC-Gen ([Su et al. 2025, arXiv](https://arxiv.org/abs/2507.19523)) demonstrated conditioning on transcription profiles or cell types, and ARSENAL ([Patel & Kundaje 2026, bioRxiv](https://doi.org/10.64898/2026.02.05.703637)) proposed using a masked LM specialized on ENCODE regulatory elements as a design prior.

**Generation 4: Integrated Pipelines + Experimental Validation**

The emerging Generation 4 puts all of this into a single pipeline and adds experimental validation. CREsted ([Kempynck, De Winter et al. 2026, Nat Methods](https://doi.org/10.1038/s41592-026-03057-2)), recently published in Nature Methods, is the first example. One package covers model training from scATAC-seq data, enhancer grammar interpretation, sequence design, and in vivo reporter assay validation in zebrafish. Cardiac and somatic muscle enhancers succeeded 3/3, and dual-specificity designs targeting both cell types were also attempted.

## Unanswered Questions

No study has directly compared whether Generation 3 language model approaches actually outperform Generation 1 ISE approaches in living organisms. In theory, distribution-based learning should avoid adversarial problems, but whether this makes a real difference in vivo is unknown. So far, the best-known in vivo successes have come from designs guided by predictive models: two studies in Drosophila ([de Almeida et al. 2024, Nature](https://doi.org/10.1038/s41586-023-06905-9); [Taskiran et al. 2024, Nature](https://doi.org/10.1038/s41586-023-06936-2)), one in zebrafish and mice ([Gosai et al. 2024, Nature](https://doi.org/10.1038/s41586-024-08070-z)), and CREsted in zebrafish. A head-to-head comparison is probably the most important next experiment in this field.

## Task-Specific Training

Looking at CREsted, a small task-specific model matched or outperformed fine-tuned large pretrained models like Borzoi ([Linder et al. 2025, Nat Genet](https://doi.org/10.1038/s41588-024-02053-6)), and clearly outperformed fine-tuned genomic language models like HyenaDNA ([Nguyen et al. 2023, NeurIPS](https://arxiv.org/abs/2306.15794)) and Nucleotide Transformer ([Dalla-Torre et al. 2024, Nat Methods](https://doi.org/10.1038/s41592-024-02523-z)). For enhancer design, task-specific training on the relevant dataset may matter more than model size.

## Closing the Loop

This is now becoming a research field of its own. The next stage depends on how quickly we can verify whether the designed sequences actually work in living organisms. This kind of research is also well-suited for model organisms. It can generate a large number of hypotheses about the evolutionary conservation of enhancers and the fundamental principles of cell-type-specific transcriptional regulation.

The CREsted team trained a model on a zebrafish developmental scATAC-seq atlas (20 developmental stages, 639 cell-type-by-timepoint combinations), then computationally designed enhancer sequences active only in cardiac and somatic muscle, and validated them in live zebrafish embryos. Both cardiac and somatic muscle succeeded 3/3. They also attempted dual-specificity designs that target both cell types while modulating expression ratios. It was not perfect, but dual activity was observed in most cases. Separately, a model trained on mouse brain data could predict chicken interneuron enhancers. Enhancers can therefore be found and decoded even in species lacking scATAC-seq data. The result is also evidence that evolutionarily conserved enhancer grammar actually exists and that the model is capturing it.
