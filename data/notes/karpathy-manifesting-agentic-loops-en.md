---
title: "Manifesting: The Researcher in the Age of Agentic Loops"
date: "2026-03-22"
summary: "Reflections on Karpathy's latest talk. From coding to manifesting, and the difference between questions that enter the loop and those that remain outside it in biology research."
tags: ["agentic-AI", "biology", "research", "Karpathy", "confirmation-bias"]
lang: "en"
category: "Essay"
---

Karpathy's talk just dropped on YouTube. Many of you reading this are probably spending sleepless nights with his autoresearch tool. I am too. Between agentic kits and Claw, these have been absurdly exciting days. Here are some thoughts on his talk.

## Manifesting Instead of Coding

The first thing that struck me while listening was how much the point at which humans intervene has changed. Karpathy says the word "coding" no longer fits what he does. He spends sixteen hours a day expressing his will to agents. It sounds like hyperbole at first, but if you sit with it, it is precise. You now need to be able to define goals, set constraints, seed context, run multiple agents in parallel, evaluate their outputs, and redirect. What he calls manifesting is structuring intent so that a desired outcome can emerge in reality, then designing the loop that makes it happen. The implementer turns into a supervisor, designer, editor, and orchestrator.

## Already Real in Software

This shift already looks quite real in software. Karpathy talks about delegating work to multiple agents by feature, by research task, and by planning unit. One agent writes code, another does research, another drafts the implementation plan. The human moves between them to set direction, check quality, and resolve conflicts. He wants to remove himself from the loop entirely, with a structure that runs autonomously for extended periods once configured.

## Biology's Hard-to-Close Loops

In biology, not every topic fits inside such a loop. I have long felt this as a problem. Topics that cannot enter the loop never gain throughput, so they are hard to scale. When the loop of hypothesis, experiment, measurement, judgment, and next hypothesis does not close cleanly, the research stays dependent on human intuition, tacit knowledge, long waits, and ambiguous interpretation. It becomes something a person endures and pushes through. Biology is especially this way. Measurements are slow and expensive, judgment functions are blurry, sample preparation carries heavy tacit knowledge, and failures rarely leave behind structured data. So the "agentic loop" that works in software does not close easily in biology. I think this gap will matter more over time. The research that scales going forward will be research on important topics that can be looped. Translating an idea into a repeatable experiment-judgment loop is the hard part.

## The Automation of Confirmation Bias

This reminds me of something I experienced years ago. I was helping someone with RNA-seq analysis, and the gene their hypothesis predicted did not appear in the results. They asked me to keep running different analyses until it did: change the normalization, change the comparison group, change the cutoff, change the interpretive frame. I felt then that this person was using high-throughput technology but that their epistemology was not yet high-throughput. They could not revise the hypothesis in light of the data, and kept pressing the data to fit the hypothesis. RNA-seq reads how the system actually responded. They were treating it as a machine that validates their hypothesis.

The approach felt wrong even then, and it is about to become a much larger problem. Back then, a biased researcher could only try a handful of alternative analysis paths. With agents, that bias becomes the objective function. Give the system the goal "make gene X appear," and it can change cohorts, swap covariates, adjust batch correction, slice subgroups, reroute through pathway-level analysis, and overlay literature narratives, searching indefinitely. Confirmation bias is now automated and parallelized, and you can push a wrong question far more efficiently than ever before.

## Evidentiary Discipline

During the talk I kept thinking about the discipline of handling evidence. With agents, you have to decide in advance what may be run and what may not. Define the question first. Set success criteria and falsification criteria. Separate exploratory analysis from confirmatory analysis. Log where every search path went. Then check the conclusion against independent data, perturbation experiments, or a different kind of evidence. Otherwise we will only produce our preferred narratives faster.

## Questions That Enter the Loop, and Those That Stay Outside

I believe continuously running experiment-judgment loops can become the fundamental unit of research in biology. Stronger labs will be the ones that design the hypothesis-experiment-measurement-judgment loop to run faster and more rigorously. This change will not arrive uniformly across all of biology. Fields with standardizable perturbations, measurable phenotypes, automatable assays, and designable surrogate metrics will change first. Fields where judgment is ambiguous and physical preparation carries heavy tacit knowledge will move far more slowly. Listening to Karpathy, I became more curious about which tasks will enter the loop and which will remain forever outside it. In biology, many of the truly important problems sit right on that boundary. Researchers going forward will need to hold onto the questions that matter in their field while translating those questions into loops that machines can run. The former remains a human domain. The latter will become an increasingly decisive competitive advantage.
