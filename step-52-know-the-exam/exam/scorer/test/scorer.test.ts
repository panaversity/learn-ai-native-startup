// Why: a scorer that is quietly wrong would mislead every later decision. Made-up steps first, then the real READMEs.
import { describe, expect, it } from "vitest";
import { DRAW, drawQuestions, grade, readAnswers, readBook, readStep, score, sheet } from "../src/scorer.ts";
import { askedBook, loadBook } from "../src/files.ts";

const step = (answers: string) => `## Practice questions

**1.** Which one? *Choose one.*

- **A.** Red
- **B.** Blue

**2.** Which TWO? *Choose two.*

- **A.** One
- **B.** Two
- **C.** Three
- **D.** Four

### Answers

<details>
${answers}
</details>
`;
const good = step(`**1. B.** Because. (A) no. *Domain 1, The Toolkit (1.2 Directing Code).* Re-read: [x](#x)

**2. B, D.** Because. *Domain 4, Building (4.10 Long Work).* Re-read: [x](#x)`);
const book = readBook([[7, good]]);

describe("the keys", () => {
  it("reads one letter, two letters, and an objective with two digits", () => {
    expect(readStep(7, good).map(({ step, number, key, domain, objective }) => ({ step, number, key, domain, objective }))).toEqual([
      { step: 7, number: 1, key: ["B"], domain: 1, objective: "1.2" },
      { step: 7, number: 2, key: ["B", "D"], domain: 4, objective: "4.10" },
    ]);
  });
  it.each([
    ["a question without a key", step("**1. B.** x *Domain 1, T (1.2 D).*")],
    ["two letters for a choose-one", step("**1. A, B.** x *Domain 1, T (1.2 D).*\n\n**2. B, D.** x *Domain 4, B (4.1 L).*")],
    ["a domain that isn't the objective's", step("**1. B.** x *Domain 2, T (1.2 D).*\n\n**2. B, D.** x *Domain 4, B (4.1 L).*")],
  ])("stops at %s", (_, text) => expect(() => readStep(7, text)).toThrow(/step 7/));
});

describe("my answers", () => {
  it("counts a choose-one", () => {
    expect(score(book, readAnswers("7.1: B", book)).steps[0]).toMatchObject({ step: 7, right: 1, of: 2, unanswered: [2] });
    expect(score(book, readAnswers("7.1: A", book)).steps[0]).toMatchObject({ right: 0 });
  });
  it.each(["7.2: B, D", "7.2: D, B", "7.2: d,b"])("counts a choose-two in any order: %s", (line) => {
    expect(score(book, readAnswers(line, book)).steps[0]).toMatchObject({ right: 1 });
  });
  it.each(["7.2: B", "7.2: B, C", "7.1: A, B"])("gives nothing for half or too much: %s", (line) => {
    expect(score(book, readAnswers(line, book)).steps[0]).toMatchObject({ right: 0 });
  });
  it.each(["7.1 B", "7.1: E", "7.1: ", "7.1: B or C", "7.2: B, B", "7: B", "7.3: A", "8.1: A"])("reports a line it can't read, and never guesses: %s", (line) => {
    const read = readAnswers(`7.2: B, D\n${line}`, book);
    expect(read.problems).toHaveLength(1);
    expect(read.problems[0]).toContain("line 2");
    expect(read.answers.size).toBe(1);
  });
  it("reports a second answer to the same question, and keeps the first", () => {
    const read = readAnswers("7.1: A\n7.1: B", book);
    expect(read.problems).toHaveLength(1);
    expect(read.answers.get("7.1")).toEqual(["A"]);
  });
  it("passes over headings, notes and empty lines", () => {
    expect(readAnswers("# Mine\n\n> a note\n\n7.1: B\n", book).problems).toEqual([]);
  });
  it("calls a step without answers missing, and leaves it out of every percentage", () => {
    const two = readBook([[7, good], [8, good]]);
    const s = score(two, readAnswers("7.1: B\n7.2: B, D", two));
    expect(s.missing).toEqual([8]);
    expect(s.domains.get(1)).toEqual({ right: 1, of: 1 });
    expect(s.objectives.get("4.10")).toEqual({ right: 1, of: 1 });
  });
});

describe("the real practice questions", () => {
  const real = loadBook();
  it("holds ten questions or more in each of 51 steps, on all 34 objectives", () => {
    expect(real).toHaveLength(542);
    expect(new Set(real.map((q) => q.step)).size).toBe(51);
    expect(new Set(real.map((q) => q.objective)).size).toBe(34);
  });
  it("gives a question on a shared case its case, and no question the case after it", () => {
    const cases = real.filter((q) => /^> /.test(q.text));
    expect(cases.length).toBeGreaterThan(200);
    for (const q of real) expect(q.text).not.toMatch(/^#### /m);
    for (const q of real) expect(q.text.match(/^- \*\*[A-D]\.\*\*/gm)).toHaveLength(4);
    for (const q of real) expect(q.text.trim()).toMatch(/- \*\*D\.\*\*[^\n]*$/);
  });
  it("scores an old answer against the question that was asked", () => {
    const asked = askedBook();
    expect(asked.filter((q) => q.step === 2)).toHaveLength(10);
    expect(asked.filter((q) => q.step === 37)).toEqual(real.filter((q) => q.step === 37));
  });
  it("draws 35 in the exam's proportions, none twice", () => {
    expect(DRAW.reduce((a, b) => a + b)).toBe(35);
    for (const seed of [1, 2, 77]) {
      const drawn = drawQuestions(real, seed);
      expect(new Set(drawn).size).toBe(35);
      expect(DRAW.map((_, i) => drawn.filter((q) => q.domain === i + 1).length)).toEqual(DRAW);
    }
  });
  it("draws the same for the same seed, and others for another", () => {
    expect(drawQuestions(real, 5)).toEqual(drawQuestions(real, 5));
    expect(drawQuestions(real, 5)).not.toEqual(drawQuestions(real, 6));
  });
  it("prints a sheet with every option and no trace of an answer or a source", () => {
    const drawn = drawQuestions(real, 5);
    const text = sheet(drawn, 5);
    expect(text.match(/^\*\*\d+\.\*\* /gm)).toHaveLength(35);
    expect(text.match(/^- \*\*[A-D]\.\*\*/gm)).toHaveLength(35 * 4);
    expect(text).not.toMatch(/Re-read|Domain \d|<details>|### Answers|step-\d\d/);
  });
  it("grades a sheet by domain, and names what to revise without telling the answer", () => {
    const drawn = drawQuestions(real, 5);
    const all = drawn.map((q, i) => `${i + 1}: ${q.key.join(", ")}`);
    expect(grade(drawn, all.join("\n"))).toMatchObject({ right: 35, missed: [], unanswered: [], problems: [] });
    const result = grade(drawn, all.slice(1).join("\n"));
    expect(result).toMatchObject({ right: 34, unanswered: [1] });
    expect(result.missed).toEqual([{ number: 1, objective: drawn[0]!.objective, step: drawn[0]!.step }]);
  });
});
