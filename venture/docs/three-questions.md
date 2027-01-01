# Three questions

**Demo Day opens with this page.** Drafted by the AI on 2026-12-26.

## 1. What did you build?

A **Universal AI Application** that gets a small shop's month ready, so that a qualified accountant can sign it. One product with two faces: [a worker of our own](../product/docs/architecture.md), and [a connector with screens](../product/docs/mcp-tools.md) for Claude and ChatGPT. The five tests, and which we don't pass: [here](universal-ai-application.md).

**It is built and tested with made-up shops. It isn't deployed, and nobody uses it.**

## 2. How did you build it?

One founder directed, and an AI wrote the code and drafted the papers. [Who decided what](decision-log.md) is written down.

| Part | What it does | Shown by |
| --- | --- | --- |
| **Durable workers** | A conversation goes on after a crash. A close waits days for an answer | `product/test/closing.test.ts`, `product/lab/` |
| **MCP Apps** | Questions, review and overview, as screens in the chat | `product/test/screens/`, `product/test/mcp/` |
| **KSoR knows** | Only rules that an expert approved | [learning rules](../product/docs/learning-rules.md). **Twenty were approved on 2026-12-28** |
| **SSoR tracks** | A case file for each month. Corrections are added, never written over | `product/test/closing.test.ts` |
| **DSoR acts** | One door to the books, which decides before it acts | `product/test/door.test.ts`, `product/test/contract/` |

`npm run reference` runs these proofs with one command.

## 3. How did you enter your market?

**We haven't.** What is decided, and what is only planned:

| | |
| --- | --- |
| **Route** | Native first, [with the reasons against it](vertical-decision.md). A way into QuickBooks is built and was tried only against [a stand-in of ours](../product/docs/quickbooks.md) |
| **Channel** | Three experiments are planned in `../evidence/channel/`. [0 messages, 0 replies, 0 shops](funnel.md) |
| **Pivot** | [Six triggers with limits](moat.md), proposed by the AI. The founder hasn't set them. None can fire at zero shops |

**What we would tell the next founder:** answer the third question first. We answered it last.
