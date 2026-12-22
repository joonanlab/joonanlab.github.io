---
title: "Karpathy's LLM-Wiki and Research in the Age of Agents"
date: "2026-04-06"
summary: "RAG vs LLM-Wiki, and reflections from Karpathy's talk on the direction of biology research in the agentic era. From information retrieval to knowledge construction, from coding to orchestration."
tags: ["LLM", "RAG", "knowledge-management", "agentic-AI", "biology"]
lang: "en"
category: "Essay"
---

I was preparing for tomorrow's graduate lecture, organizing materials on how students should read and organize papers, and by extension, how to use RAG systems. I had been building a simple RAG pipeline myself, exploring different ways to collect literature and structure it for retrieval. Then, over the weekend, Karpathy shared an idea called [LLM-Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f). Once again, he set the weekend on fire.

Just a few months ago, building RAG systems with Obsidian was getting considerable attention. Embedding personal collections of papers, notes, and code and connecting them to an LLM for question-answering is clearly practical. A related study even appeared in Nature, and people began to treat it as an established methodology. When you build one yourself, it is convenient. It quickly retrieves relevant information and generates answers based on your accumulated materials.

## The Limits of RAG

But once you actually build and use one, it does not feel particularly useful. The retrieval works well, but thinking does not flow the way you expect. RAG is a "system that retrieves related materials well." Researchers need to understand relationships between materials, build context, and organize importance by their own criteria. Some RAG practitioners say this is achievable. But each researcher structures and connects knowledge and questions in a personal way. A researcher who has completed a PhD already has a sense, built over many years, of which papers matter, what results are meaningful in what context, and what is not particularly important. When you bundle new materials through RAG, they often sit apart from what you already know. Sometimes they conflict with it, or information you do not consider important keeps surfacing. The problem lies in how knowledge is structured.

## LLM-Wiki: A Different Approach

LLM-Wiki hands the reading, organizing, and connecting of materials to the LLM. It breaks papers and notes into concept-level documents, links them together, and gradually builds a wiki. When you ask a question, the answer comes from that already organized wiki. The human carries the back-and-forth of questions and answers. I spent the weekend trying it, and it felt far more natural than conventional RAG, probably for this reason.

## Building Knowledge Rather Than Finding It

A system that finds information and a system that builds knowledge are different things. The difference shows in university and graduate education. Graduate training is about learning to ask your own questions, explore the literature around them, and connect disparate results into a way of thinking. There are no right answers, and the work depends on each person's questions and experiences. That is why approaches like LLM-Wiki interest me. If what students read and organize keeps accumulating as structured knowledge, they can look at their own thinking from the outside and refine it.

---

## Karpathy's Talk on Orchestration

Karpathy's talk went up on YouTube. Many readers of this post are probably spending sleepless nights with his [autoresearch](https://github.com/karpathy/autoresearch). I am too. With tools like Agentic Kit and Claw emerging, these are truly exhilarating days. Here are some thoughts on his talk.

The first thing that struck me while listening was that people now step into the work at a different stage. Karpathy says the word "coding" no longer applies to what he does. He spends 16 hours a day expressing his will to agents. It may sound exaggerated at first, but on reflection it is precise. The work now is to define objectives, set constraints, supply context, run multiple agents in parallel, evaluate their outputs, and readjust direction. By "manifesting" he means structuring intent so that a desired outcome can emerge in reality, and designing the loop that makes it happen. The implementer becomes supervisor, designer, editor, orchestrator.

## Already Reality in Software

This shift already looks quite real in software. Karpathy talks about delegating to multiple agents by feature, research, and planning units. One agent writes code, another does research, yet another builds implementation plans. The human moves between them to set direction, check quality, and make sure nothing conflicts. He even wants to remove himself from the loop, so that he sets things up once and they run autonomously for extended periods.

## Loops in Biology Research

Not all topics in biology fit inside such a loop, and I have long felt this as a problem. Topics that cannot enter the loop lack throughput and are difficult to scale. If the loop of hypothesis, experiment, measurement, judgment, and next hypothesis does not close cleanly, the research depends on human intuition and tacit knowledge, takes a lot of waiting, and stays ambiguous to interpret. Biology is particularly prone to this. Measurements are slow and expensive, judgment functions are fuzzy, sample preparation carries heavy tacit knowledge, and failures often do not become structured data. This is why the "agent loop" that works in software does not close easily in biology. I think this difference will grow. Research that scales going forward will likely involve important topics that can be loopified. The ability to translate an idea into a repeatable experiment-judgment loop may matter more and more.

## Confirmation Bias in the Age of Agents

Even with high-throughput technology, researchers have always adjusted analysis conditions until the desired result appeared. With agents this problem becomes much larger, because confirmation bias can become the objective function. Give the system a target outcome, and it can endlessly explore by changing cohorts, covariates, batch corrections, subgroups, and pathway-level detours. Confirmation bias gets automated and parallelized. After the talk I thought most about the discipline of handling evidence. In the age of agents, you have to decide what should and should not be run before anything starts. Define questions in advance, set success and falsification criteria, separate discovery analyses from confirmatory analyses, keep a record of where every exploration path went, and check conclusions against independent data, perturbations, or other kinds of evidence.

## Research That Enters the Loop, and Research That Stays Outside

I believe a continuously running experiment-judgment loop can become the basic unit of research in biology. Stronger labs will be those that design the hypothesis-experiment-measurement-judgment loop faster and more rigorously. This change will not arrive uniformly across all of biology. Fields with standardizable perturbations, measurable phenotypes, automatable assays, and designable surrogate metrics will change first. Fields where judgment is ambiguous and physical preparation carries heavy tacit knowledge will move much more slowly. Since listening to Karpathy's talk, I keep wondering which tasks will enter the loop and which will remain outside it. In biology, many of the truly important problems sit right on that boundary. Researchers will need to hold on to the truly important questions in their field and also translate those questions into loops that machines can run. The former remains squarely in the human domain. The latter will increasingly become the decisive competitive advantage.
