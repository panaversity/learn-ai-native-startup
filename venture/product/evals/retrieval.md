# The retrieval question set (DRAFT)

`retrieval.jsonl` is the fixed question set that keeps search honest: each row is
a question, the company asking it, and the document and lines that should answer
it - or `null` when the documents must not answer.

**This file is a draft prepared by the AI from made-up documents. The step asks
the founder to write and own it before the search is trusted.** Read each row,
rewrite the questions in your customers' words, add the ones only you know, and
only then use the scores.

Rules:
- at least 20 questions; at least 5 the documents don't answer;
- at least 2 that only another company's documents answer (they test the wall);
- the expected document and lines must really answer the question.

`retrieval-docs.json` holds the made-up documents for two companies.
`retrieval-targets.json` holds the pass targets (recall and abstention). The
targets now in the file are proposed by the AI; the founder sets the real ones.

The CI check runs `test/search/retrieval.test.ts` with the deterministic test
embedder, so it measures plumbing - the tenant wall, citations, the threshold,
abstention - not the meaning quality of `bge-m3`. The real-model score is recorded
in the step NOTES when the AI binding is available.
