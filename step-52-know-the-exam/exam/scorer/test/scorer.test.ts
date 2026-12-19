// Step 52: tests written before the code. Made-up README text, not academy questions.
import { describe, expect, it } from "vitest";
import { parseKeys, parseQuestions, parseMyAnswers, score, drawDiagnostic, DOMAIN_COUNTS, type Key } from "../src/scorer.ts";

const readme = (step: number) => `# Step ${step}: Made up

## Practice questions

**1.** A made-up founder does something. What next? *Choose one.*

- **A.** first
- **B.** second
- **C.** third
- **D.** fourth

**2.** Which TWO are right? *Choose two.*

- **A.** one
- **B.** two
- **C.** three
- **D.** four

### Answers

<details>
<summary>Open</summary>

**1. C.** Because. *Domain 2, Idea Validation and Customer Discovery (2.1 Vertical, Beachhead and Business Model).* Re-read: x

**2. B, D.** Because. *Domain 4, Building Universal AI Applications (4.7 Multi-Tenant Data on Neon and Better Auth).* Re-read: y

</details>

## Submission checklist
`;

describe("keys", () => {
  it("reads a choose-one key and a choose-two key with their domain and objective", () => {
    expect(parseKeys(readme(7), 7)).toEqual([
      { step: 7, n: 1, key: ["C"], domain: 2, objective: "2.1" },
      { step: 7, n: 2, key: ["B", "D"], domain: 4, objective: "4.7" },
    ]);
  });
  it("reads each question's text and options, without the answers", () => {
    const q = parseQuestions(readme(7), 7);
    expect(q).toHaveLength(2);
    expect(q[1].text).toContain("Which TWO are right?");
    expect(q[1].text).not.toMatch(/Because|Domain 4/);
  });
});

describe("my answers", () => {
  const keys = parseKeys(readme(7), 7);
  it("a choose-one answer is right only when it matches", () => {
    const { answers, errors } = parseMyAnswers("7.1: C\n7.2: A, B\n");
    expect(errors).toEqual([]);
    expect(score(keys, answers, [7]).objectives["2.1"]).toEqual({ right: 1, of: 1 });
    expect(score(keys, parseMyAnswers("7.1: A\n7.2: A, B").answers, [7]).objectives["2.1"]).toEqual({ right: 0, of: 1 });
  });
  it("a choose-two answer is right in either order, wrong if one letter differs", () => {
    expect(score(keys, parseMyAnswers("7.2: D, B").answers, [7]).objectives["4.7"]).toEqual({ right: 1, of: 1 });
    expect(score(keys, parseMyAnswers("7.2: B, C").answers, [7]).objectives["4.7"]).toEqual({ right: 0, of: 1 });
  });
  it("in the letters form, a question left unanswered in an answered step counts as wrong", () => {
    expect(score(keys, parseMyAnswers("7.1: C").answers, [7]).steps[7]).toEqual({ right: 1, of: 2 });
  });
  it("the wrong-numbers form ('7 wrong: 2') marks every other question of that step right", () => {
    const r = score(keys, parseMyAnswers("7 wrong: 2").answers, [7]);
    expect(r.steps[7]).toEqual({ right: 1, of: 2 });
    expect(r.domains[4]).toEqual({ right: 0, of: 1 });
    expect(r.objectives["2.1"]).toEqual({ right: 1, of: 1 });
  });
  it("questions added to a step after I answered it are left out, not counted right", () => {
    const r = score(keys, parseMyAnswers("7 wrong: none | not answered: 2").answers, [7]);
    expect(r.steps[7]).toEqual({ right: 1, of: 1 });
    expect(r.objectives["4.7"]).toBeUndefined();
  });
  it("a step with no answers is reported as missing, not scored as zero", () => {
    const r = score([...keys, ...parseKeys(readme(8), 8)], parseMyAnswers("7 wrong: none").answers, [7, 8]);
    expect(r.missing).toEqual([8]);
    expect(r.steps[7]).toEqual({ right: 2, of: 2 });
    expect(r.steps[8]).toBeUndefined();
  });
  it("a malformed line is reported, never guessed", () => {
    const { answers, errors } = parseMyAnswers("7.1: C\n7.2 B D\nseven wrong: 1\n");
    expect(answers).toHaveLength(1);
    expect(errors.map((e) => e.line)).toEqual([2, 3]);
  });
});

describe("the diagnostic", () => {
  it("the guide's domain counts add up to 35", () => {
    expect(Object.values(DOMAIN_COUNTS).reduce((a, b) => a + b, 0)).toBe(35);
  });
  it("draws 35 in those proportions, the same draw for the same seed, with no keys in the output", () => {
    const keys: Key[] = [], questions: { step: number; n: number; text: string }[] = [];
    for (let s = 1; s <= 60; s++) {
      for (let d = 1; d <= 8; d++) {
        keys.push({ step: s, n: d, key: ["A"], domain: d, objective: `${d}.1` });
        questions.push({ step: s, n: d, text: `**${d}.** made-up question ${s}-${d}` });
      }
    }
    const a = drawDiagnostic(keys, questions, 42), b = drawDiagnostic(keys, questions, 42);
    expect(a.picked).toHaveLength(35);
    expect(a.picked).toEqual(b.picked);
    for (const [d, c] of Object.entries(DOMAIN_COUNTS)) expect(a.picked.filter((p) => p.domain === Number(d))).toHaveLength(c);
    expect(a.markdown).not.toMatch(/key|answer/i);
    expect(a.markdown).toMatch(/^\*\*1\.\*\* made-up/m);
  });
});
