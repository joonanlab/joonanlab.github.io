---
title: "Using LLM-Wiki to Mentor Lab Students"
date: "2026-04-14"
summary: "A few ways to connect Karpathy's LLM-Wiki with lab mentoring and teaching — building a shared knowledge base, absorbing student questions, and preparing for meetings."
tags: ["LLM", "knowledge-management", "mentoring", "teaching", "Claude"]
lang: "en"
category: "Lab Notes"
---

LLM-Wiki has brought back the joy of studying. It reminds me of my first days as a graduate student, filling Endnote entries as I worked through paper after paper. Here is what I have noticed after using it for a while.

## What It Means to Build a Wiki

Each time you ask a question or organize a concept after reading, LLM-Wiki generates a wiki page. It feels a lot like everyday ChatGPT use, except that the sources are papers you have selected, read, and judged important for your own research.

I will be honest with anyone just starting out: building the initial knowledge base and generating good questions takes a considerable amount of time. Once you get past that first stretch, though, studying becomes a lot more fun.

## How I Now Write Textbooks

I have been working on a few papers related to single-cell foundation models recently. This is a field I was learning from scratch. Over the past year I produced lecture materials and wrote a textbook, and all of that now lives inside my LLM-Wiki as I continue.

At some point it occurred to me that I could use this knowledge base to write a textbook specifically for my lab students. So I pulled up past conversations and email threads with students, mapped out where they tend to get stuck and what confuses them most, and organized that into a textbook-style document. For now it lives on Notion, which fits better while the work is still active in the lab. Eventually it will go up on chaek as well.

## How Students Connect

Students can read the textbook on Notion and leave comments whenever a question comes up. They can also pull the textbook content via the Notion API into their own LLM-Wiki and connect it to their research. When they need a concept while writing a paper or running an analysis, they work it out in their own knowledge base.

When Gmail is connected to Claude Code, emails students send about papers or analysis results can be brought in via MCP and read alongside LLM-Wiki. When there is feedback on a manuscript or results, that feedback gets organized and written back to Notion via the API. This way, conversations in the inbox go into the knowledge base instead of getting buried.

## A Different Kind of Meeting Prep

I also use LLM-Wiki before meeting with collaborating groups. I read their recent papers in advance, organize them in LLM-Wiki, and write out how their work might connect with the research directions we have been developing. The meeting materials are ready before I walk in, and we cover much more in the conversation.

## The One Drawback, and How to Handle It

If LLM-Wiki has a single weakness, it is bias. Because the system is grounded in literature and questions the user has selected, knowledge accumulates in particular directions. So when organizing the wiki, I periodically go back to the original texts, and I explicitly ask Claude whether there are topics it has not been able to address. I also check whether any of the cited references need to be supplemented. Claude typically responds along the lines of "if you have a paper on this, I can take a look," and we go on reading together. For example, when studying noncoding variants, I tend to prefer the categorical approach I have published on over TAD-based (3D chromatin structure) methods. Because my materials reflect my own reading history, LLM-Wiki does not go very deep into TAD-related knowledge for noncoding variants. But I know exactly where that bias comes from, so I can point it out directly to Claude and keep the conversation going from there.

## No Push-Button LLM-Wiki

The user has to ask enough questions, and then read and absorb the answers and organized results that come back. An AI's answer does not automatically become your own knowledge. A researcher ends up studying more and knowing more. As the number of wiki pages grows, Claude's grep-based search also starts to weaken. Karpathy himself recommended tools like [qmd](https://github.com/tobi/qmd) for this, and I have been thoroughly satisfied with it.

## The Same Approach in Undergraduate Teaching

I use LLM-Wiki in my undergraduate courses as well. The textbook I use in class is loaded into LLM-Wiki. When students post questions on Slack, where my courses take questions 24 hours a day and seven days a week, I bring those questions in via Claude MCP and draft answers grounded in LLM-Wiki. Each student question then gets folded back into the wiki, and the wiki gradually fits the course better.

One amusing side effect is that the answers I send back to students sound unmistakably like Claude. The fix is simple: just talk like Claude in real life too. "I have found sufficient information and will now compose a response," that sort of thing.
