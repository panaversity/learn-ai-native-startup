import { z } from 'zod';
import { LettersSchema, parseLetters } from './letters.ts';

/** One line of the founder's practice-answer file: step, question and one or two letters. */
export const AnswerRowSchema = z.object({
  step: z.number().int().min(1, 'step must be between 1 and 51').max(51, 'step must be between 1 and 51'),
  question: z.number().int().min(1, 'question must be 1 or more'),
  answers: LettersSchema,
});
export type AnswerRow = z.infer<typeof AnswerRowSchema>;

/** One line of the founder's plain-text answers to a diagnostic (numbered 1 to 35). */
export const DiagnosticAnswerRowSchema = z.object({
  question: z.number().int().min(1, 'question must be 1 or more'),
  answers: LettersSchema,
});
export type DiagnosticAnswerRow = z.infer<typeof DiagnosticAnswerRowSchema>;

export interface AnswerProblem {
  /** 1-based line number in the answer file. */
  line: number;
  text: string;
  message: string;
}

export interface AnswersResult {
  answers: AnswerRow[];
  problems: AnswerProblem[];
}

export interface DiagnosticAnswersResult {
  answers: DiagnosticAnswerRow[];
  problems: AnswerProblem[];
}

const ANSWER_LINE = /^(?:step[- ]?(\d{1,2})\s+)?(?:(\d{1,2})\.)?(\d{1,3})\s*:\s*(.+)$/i;
const DIAGNOSTIC_LINE = /^(\d{1,3})\s*:\s*(.+)$/;

function cleanLines(text: string): string[] {
  const normalised = text.replace(/\r\n?/g, '\n');
  // Blank out HTML comments while keeping their newlines, so line numbers stay true.
  const withoutComments = normalised.replace(/<!--[\s\S]*?(?:-->|$)/g, (comment) =>
    comment.replace(/[^\n]/g, ' '),
  );
  return withoutComments.split('\n');
}

function stripInlineComment(line: string): string {
  return line.replace(/\s+#.*$/, '').trim();
}

/** The bold banner at the top of a founder-owned skeleton file is not an answer line. */
const SKELETON_BANNER = /^\*\*TO BE WRITTEN BY THE FOUNDER\b.*\*\*$/;

/**
 * Parse the founder's practice answers: one line per question, such as
 * "7.3: A" or "7.2: B, D". Inside a "## Step 7" heading, "3: A" is accepted,
 * and an explicit "step-07 3: A" prefix is accepted too. Blank lines, lines
 * starting with "#", and HTML comments are ignored. Anything else that does
 * not parse is reported in problems and never guessed.
 */
export function parseAnswers(text: string): AnswersResult {
  const answers: AnswerRow[] = [];
  const problems: AnswerProblem[] = [];
  const seen = new Map<string, number>();
  let currentStep: number | undefined;

  const lines = cleanLines(text);
  for (let i = 0; i < lines.length; i += 1) {
    const lineNumber = i + 1;
    const rawLine = (lines[i] ?? '').trim();
    if (rawLine === '' || SKELETON_BANNER.test(rawLine)) continue;
    if (rawLine.startsWith('#')) {
      const heading = /^#{1,3}\s+Step\s+(\d{1,2})\b/i.exec(rawLine);
      if (heading) currentStep = Number(heading[1]);
      continue;
    }
    const line = stripInlineComment(rawLine);
    if (line === '') continue;

    const pushProblem = (message: string) => problems.push({ line: lineNumber, text: rawLine, message });
    const match = ANSWER_LINE.exec(line);
    if (!match) {
      pushProblem('not in the form "<step>.<question>: <letter>" (for example 7.3: A or 7.2: B, D)');
      continue;
    }
    const prefixStep = match[1] !== undefined ? Number(match[1]) : undefined;
    const dotStep = match[2] !== undefined ? Number(match[2]) : undefined;
    const question = Number(match[3]);
    const rawAnswer = (match[4] ?? '').trim();

    if (prefixStep !== undefined && dotStep !== undefined && prefixStep !== dotStep) {
      pushProblem(`step prefix ${prefixStep} does not match the step ${dotStep} before the dot`);
      continue;
    }
    const step = prefixStep ?? dotStep ?? currentStep;
    if (step === undefined) {
      pushProblem('no step number: write "<step>.<question>: <letter>" or put the line under a "## Step N" heading');
      continue;
    }
    const letters = parseLetters(rawAnswer);
    if (!letters) {
      pushProblem(`answer "${rawAnswer}" is not one or two distinct letters A to D`);
      continue;
    }
    const parsed = AnswerRowSchema.safeParse({ step, question, answers: letters });
    if (!parsed.success) {
      pushProblem(parsed.error.issues.map((issue) => issue.message).join('; '));
      continue;
    }
    const id = `${parsed.data.step}:${parsed.data.question}`;
    const previousLine = seen.get(id);
    if (previousLine !== undefined) {
      pushProblem(`duplicate answer for ${parsed.data.step}.${parsed.data.question}; the line ${previousLine} answer was kept`);
      continue;
    }
    seen.set(id, lineNumber);
    answers.push(parsed.data);
  }

  return { answers, problems };
}

/**
 * Parse plain-text answers to a diagnostic: one line per renumbered question,
 * such as "1: C" or "2: B, D". Comments are ignored; malformed lines are reported.
 */
export function parseDiagnosticAnswers(text: string, total = 35): DiagnosticAnswersResult {
  const answers: DiagnosticAnswerRow[] = [];
  const problems: AnswerProblem[] = [];
  const seen = new Map<number, number>();
  const schema = DiagnosticAnswerRowSchema.extend({
    question: z.number().int().min(1, 'question must be 1 or more').max(total, `question must be between 1 and ${total}`),
  });

  const lines = cleanLines(text);
  for (let i = 0; i < lines.length; i += 1) {
    const lineNumber = i + 1;
    const rawLine = (lines[i] ?? '').trim();
    if (rawLine === '' || rawLine.startsWith('#') || SKELETON_BANNER.test(rawLine)) continue;
    const line = stripInlineComment(rawLine);
    if (line === '') continue;

    const match = DIAGNOSTIC_LINE.exec(line);
    if (!match) {
      problems.push({
        line: lineNumber,
        text: rawLine,
        message: 'not in the form "<question>: <letter>" (for example 1: C or 2: B, D)',
      });
      continue;
    }
    const question = Number(match[1]);
    const rawAnswer = (match[2] ?? '').trim();
    const letters = parseLetters(rawAnswer);
    if (!letters) {
      problems.push({
        line: lineNumber,
        text: rawLine,
        message: `answer "${rawAnswer}" is not one or two distinct letters A to D`,
      });
      continue;
    }
    const parsed = schema.safeParse({ question, answers: letters });
    if (!parsed.success) {
      problems.push({
        line: lineNumber,
        text: rawLine,
        message: parsed.error.issues.map((issue) => issue.message).join('; '),
      });
      continue;
    }
    const previousLine = seen.get(question);
    if (previousLine !== undefined) {
      problems.push({
        line: lineNumber,
        text: rawLine,
        message: `duplicate answer for question ${question}; the line ${previousLine} answer was kept`,
      });
      continue;
    }
    seen.set(question, lineNumber);
    answers.push(parsed.data);
  }

  return { answers, problems };
}
