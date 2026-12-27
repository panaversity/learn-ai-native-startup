import { z } from 'zod';

/** One answer letter, A to D. */
export const LetterSchema = z.enum(['A', 'B', 'C', 'D']);
export type Letter = z.infer<typeof LetterSchema>;

/** One or two distinct letters: choose-one or choose-two. */
export const LettersSchema = z
  .array(LetterSchema)
  .min(1, 'an answer needs at least one letter')
  .max(2, 'an answer has at most two letters')
  .refine((letters) => new Set(letters).size === letters.length, {
    message: 'an answer cannot repeat a letter',
  });
export type Letters = z.infer<typeof LettersSchema>;

/**
 * Parse a raw string such as "a", "B, D" or "d,b" into sorted uppercase letters.
 * Returns null when the text is not exactly one or two distinct letters A to D,
 * so the caller can report a parse problem instead of guessing.
 */
export function parseLetters(raw: string): Letters | null {
  const parts = raw
    .split(/[,\s]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => part.toUpperCase());
  const parsed = LettersSchema.safeParse(parts);
  if (!parsed.success) return null;
  return [...parsed.data].sort();
}

/** Sort and join letters the way keys are stored and displayed ("B, D"). */
export function formatLetters(letters: readonly Letter[]): string {
  return [...letters].sort().join(', ');
}

/** True only when both answers hold exactly the same letters (any order). */
export function sameLetters(expected: readonly Letter[], given: readonly Letter[]): boolean {
  if (expected.length !== given.length) return false;
  const a = [...expected].sort().join('');
  const b = [...given].sort().join('');
  return a === b;
}
