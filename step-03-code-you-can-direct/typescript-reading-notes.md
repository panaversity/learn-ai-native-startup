# Just enough TypeScript to read (prompt 2)

Each idea uses a real line from `venture/toolkit/tiny-worker/` or `match-bank-line/`, with a two-line exercise. Answers are at the end.

## 1. Types
A **type** is a label TypeScript checks before the code runs.
`kind: "expense" | "income" | "asset" | "liability"` (tools.ts): `kind` can only be one of those four words. `amountPaisa: number` (types.ts): only a number.
*Exercise 1:* What happens if code sets `direction: "sideways"` on a `BankLine`?

## 2. Interfaces and type aliases
An **interface** (or `type X = { ... }`) names the shape of an object.
`export interface BankLine { id: string; date: string; ... reference?: string }`: the `?` means `reference` may be missing.
*Exercise 2:* In `BankLine`, which field can be left out?

## 3. Functions
`export function callCostUsd(model: string, inputTokens: number, outputTokens: number): number` (cost.ts): three inputs with their types, and after the last `:` the type it returns.
*Exercise 3:* What does `matchBankLines` return?

## 4. async / await
Slow work (a model, a database) returns a **promise**: a value that arrives later. `await` waits for it.
`const response = await opts.callModel({...})` (worker.ts). `async function runWorker(...): Promise<RunResult>`: it returns a promise of a `RunResult`.
*Exercise 4:* If you forgot `await` in that line, what would `response` hold?

## 5. Imports and exports
`export` makes something usable in another file; `import` brings it in.
`import { matchBankLines } from "./match.ts";` (match.test.ts). `import type` brings in only a type, which disappears when the code runs.
*Exercise 5:* Which file must say `export` for that import to work?

## 6. A Vitest test, and how it fails
`it("1. plain match ...", () => { expect(result).toEqual([...]) })`: `it` names one behaviour, `expect(...).toEqual(...)` checks it. When it fails, Vitest prints **Expected** (what the test wanted) and **Received** (what the code gave).
*Exercise 6:* Test 14b first failed with "expected [Function] to throw an error". What did the code do wrong?

## Answers
1. TypeScript refuses it before running: `"sideways"` isn't `"in"` or `"out"`.
2. `reference`.
3. `MatchResult[]`, a list of results, one per bank line.
4. A pending promise, not the model's answer.
5. `match.ts` (`export function matchBankLines`).
6. It accepted `2026-02-30` instead of throwing: JavaScript rolled it over to 2 March.
