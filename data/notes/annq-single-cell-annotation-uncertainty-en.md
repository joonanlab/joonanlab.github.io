---
title: "Reading annotation uncertainty as a biological signal"
date: "2026-05-31"
summary: "A short note on AnnQ, a framework for quantifying cellular abnormality from reference-based single-cell annotation uncertainty."
tags: ["AnnQ", "single-cell", "annotation", "perturbation", "virtual-cell"]
lang: "en"
category: "Genomics + AI"
---

Paper: [Briefings in Bioinformatics](https://academic.oup.com/bib/article/27/3/bbag278/8698826)

Single-cell RNA sequencing has become a standard tool in modern biology. By measuring gene expression in individual cells, we can infer what type of cell each one is and how its state may differ across conditions. In many biological studies, this is used to compare two experimental conditions, such as a genetically modified animal versus a wild type, a drug-treated sample versus a control, or patient tissue versus normal tissue. In real collaborative projects, though, we keep running into the same problem. Many experiments are done to see whether a perturbation, treatment, or disease state creates a change that has not been observed before. The most interesting cells may then be the ones that do not fit cleanly into the reference. Conventional annotation pipelines often treat this ambiguity as noise or as a low-confidence label.

We developed AnnQ to measure this ambiguity. It uses the reference-based annotation probabilities to estimate how stable the cell identity is and how far the cell appears to move away from the reference. It classifies cells into uncertainty states such as G0, G1, G2, and G3, and it also estimates out-of-reference scores. This way we can see subtle lineage-level shifts even when no clearly separated new cluster appears. For example, a Fezf2 perturbation may not produce a distinct new cluster. But if G1 increases within a specific neuronal lineage and the OOR tail expands, we can begin to say that the identity of those cells is becoming unstable. In cancer datasets, even malignant cells that are forcibly annotated against a normal reference can be examined through G1 and OOR shifts, so we can trace drug-tolerant persister states, EMT-like transitions, or metastatic precursor states.

This AnnQ paper is a short methods paper. I see many opportunities to apply it to experimental and patient-derived datasets, and it keeps giving us unusual and interesting ideas. This work was led by Davin Lee and Gaeun Byeon. I am grateful to them for trusting an unusual idea from their PI and turning it into a working method. I hope to take this further in virtual cells and perturbation biology.
