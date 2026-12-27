import { describe, expect, it } from 'vitest';
import { loadStepKeys, parseStepReadme } from '../src/keys.ts';

const README_WITH_ANSWERS = `# Step 7: Choose Your Vertical

Some introduction.

## Practice questions

**1.** A synthetic question used only by the scorer tests. *Choose one.*

- **A.** First made-up option
- **B.** Second made-up option
- **C.** Third made-up option
- **D.** Fourth made-up option

## Answers

<details>
<summary>Open the answers only after you have answered all ten</summary>

**1. B.** Synthetic explanation. (A) no; (C) no; (D) no. *Domain 2, Idea Validation and Customer Discovery (2.1 Vertical, Beachhead and Business Model).* Re-read: [Key concepts](#key-concepts)

**2. D, B.** Synthetic explanation. (A) no; (C) no. *Domain 4, Building Universal AI Applications (4.7 Multi-Tenant Data on Neon and Better Auth).* Re-read: [Key concepts](#key-concepts)

</details>

## Submission checklist

- [ ] Something
`;

describe('parseStepReadme: the ### Answers section', () => {
  it('parses a choose-one key row with its step, question, key, domain and objective', () => {
    const result = parseStepReadme(7, README_WITH_ANSWERS);
    expect(result.problems).toEqual([]);
    expect(result.title).toBe('Choose Your Vertical');
    expect(result.keys[0]).toEqual({
      step: 7,
      question: 1,
      keys: ['B'],
      domain: 2,
      domainName: 'Idea Validation and Customer Discovery',
      objective: '2.1',
      objectiveTitle: 'Vertical, Beachhead and Business Model',
    });
  });

  it('parses a choose-two key and normalises it to sorted uppercase', () => {
    const result = parseStepReadme(7, README_WITH_ANSWERS);
    expect(result.keys[1]).toMatchObject({
      step: 7,
      question: 2,
      keys: ['B', 'D'],
      domain: 4,
      objective: '4.7',
    });
  });

  it('reports a malformed answer-section row as a parse problem instead of guessing it', () => {
    const readme = `# Step 7: Choose Your Vertical

### Answers

**1. B.** Good row. *Domain 2, Idea Validation and Customer Discovery (2.1 Vertical, Beachhead and Business Model).*

**2. Q.** Bad letter. *Domain 2, Idea Validation and Customer Discovery (2.1 Vertical, Beachhead and Business Model).*

**3. B.** Missing its domain line.

**4. A, C, D.** Too many letters. *Domain 2, Idea Validation and Customer Discovery (2.1 Vertical, Beachhead and Business Model).*

## Submission checklist
`;
    const result = parseStepReadme(7, readme);
    expect(result.keys.map((k) => k.question)).toEqual([1]);
    expect(result.problems).toHaveLength(3);
    expect(result.problems.map((p) => p.text).join('\n')).toContain('**2. Q.**');
    expect(result.problems.map((p) => p.text).join('\n')).toContain('**3. B.**');
    expect(result.problems.map((p) => p.text).join('\n')).toContain('**4. A, C, D.**');
    expect(result.problems.every((p) => p.step === 7)).toBe(true);
  });

  it('reports a missing ### Answers section rather than returning an empty success', () => {
    const readme = '# Step 3: Code You Can Direct\n\n## Practice questions\n\nNo answers here.\n';
    const result = parseStepReadme(3, readme);
    expect(result.keys).toEqual([]);
    expect(result.problems).toHaveLength(1);
    expect(result.problems[0]?.message).toContain('### Answers');
  });

  it('reports an objective whose prefix disagrees with its domain', () => {
    const readme = `# Step 7: Choose Your Vertical

### Answers

**1. B.** Row with a mismatched objective. *Domain 2, Idea Validation and Customer Discovery (4.7 Multi-Tenant Data on Neon and Better Auth).*

## Submission checklist
`;
    const result = parseStepReadme(7, readme);
    expect(result.keys).toEqual([]);
    expect(result.problems).toHaveLength(1);
  });

  it('reports a duplicate question number in one step', () => {
    const readme = `# Step 7: Choose Your Vertical

### Answers

**1. B.** First. *Domain 2, Idea Validation and Customer Discovery (2.1 Vertical, Beachhead and Business Model).*

**1. C.** Second. *Domain 2, Idea Validation and Customer Discovery (2.1 Vertical, Beachhead and Business Model).*

## Submission checklist
`;
    const result = parseStepReadme(7, readme);
    expect(result.keys).toHaveLength(1);
    expect(result.keys[0]?.keys).toEqual(['B']);
    expect(result.problems).toHaveLength(1);
  });

  it('loads keys from step folders under a repo root and reports a missing step README', () => {
    const result = loadStepKeys('C:/definitely/not/a/real/repo-root', [1]);
    expect(result.keys).toEqual([]);
    expect(result.problems).toHaveLength(1);
    expect(result.problems[0]?.message).toContain('README');
  });
});
