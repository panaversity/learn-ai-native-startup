import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DIAGNOSTIC_COUNTS,
  DIAGNOSTIC_TOTAL,
  runDiagnostic,
  runScoreDiagnostic,
} from './diagnostic.ts';
import { runScore } from './score.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
/** The scorer lives at <repo>/step-52-know-the-exam/exam/scorer/src, so the repo root is four levels up. */
const DEFAULT_REPO_ROOT = resolve(HERE, '../../../..');

const USAGE = `PCSF-F scorer (step 52)

Run from the repo root's step-52-know-the-exam/exam/scorer folder; paths you pass
are resolved relative to the repo root.

  npm run score
      Reads the "### Answers" sections of steps 1 to 51 and
      step-52-know-the-exam/exam/my-answers.md, then writes
      step-52-know-the-exam/exam/readiness.md.
      Options: --answers <path>  --out <path>  --root <path>

  npm run diagnostic -- --seed <seed>
      Draws a seeded 35-question diagnostic (domains 1 to 8 in the counts
      2,4,2,17,3,2,4,1) and writes
      step-52-know-the-exam/exam/diagnostic-<seed>-questions.md
      with no answers or explanations.
      Options: --seed <seed> (default 1)  --out <path>  --root <path>

  npm run score-diagnostic -- --seed <seed>
      Reads your answers to that diagnostic from
      step-52-know-the-exam/exam/diagnostic-<seed>-answers.md (or --answers)
      and writes step-52-know-the-exam/exam/diagnostic-<seed>-score.md,
      scored by domain.
      Options: --seed <seed> (default 1)  --answers <path>  --out <path>  --root <path>
`;

interface ParsedArgs {
  command: string | undefined;
  flags: Map<string, string>;
}

const KNOWN_FLAGS = new Set(['seed', 'answers', 'out', 'root', 'help']);

function parseArgs(argv: readonly string[]): ParsedArgs {
  const flags = new Map<string, string>();
  let command: string | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    if (arg.startsWith('--')) {
      const body = arg.slice(2);
      const eq = body.indexOf('=');
      let name: string;
      let value: string;
      if (eq !== -1) {
        name = body.slice(0, eq);
        value = body.slice(eq + 1);
      } else {
        name = body;
        const next = argv[i + 1];
        if (next === undefined || next.startsWith('--')) {
          throw new Error(`option --${name} needs a value`);
        }
        value = next;
        i += 1;
      }
      if (!KNOWN_FLAGS.has(name)) throw new Error(`unknown option --${name}`);
      flags.set(name, value);
    } else if (command === undefined) {
      command = arg;
    } else {
      throw new Error(`unexpected argument "${arg}"`);
    }
  }
  return { command, flags };
}

function showPath(repoRoot: string, path: string): string {
  const rel = relative(repoRoot, path);
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return path;
  return rel.split(sep).join('/');
}

function main(argv: readonly string[]): number {
  const { command, flags } = parseArgs(argv);
  if (flags.has('help') || command === undefined || command === 'help') {
    console.log(USAGE);
    return command === undefined && !flags.has('help') ? 1 : 0;
  }
  const repoRoot = resolve(flags.get('root') ?? DEFAULT_REPO_ROOT);

  switch (command) {
    case 'score': {
      const result = runScore({
        repoRoot,
        answersPath: flags.get('answers'),
        outPath: flags.get('out'),
      });
      const { report } = result;
      const complete = report.steps.filter((step) => step.status === 'complete').length;
      const partial = report.steps.filter((step) => step.status === 'partial').length;
      console.log(
        `Read ${result.keyCount} keys from ${result.stepCount} step READMEs (${report.keyProblems.length} key parse problem(s)).`,
      );
      console.log(
        `Read ${report.totalAnswered} answers (${report.answerProblems.length} answer problem(s)).`,
      );
      console.log(
        `Overall: ${report.totalAnswered} of ${report.totalQuestions} answered, ${report.totalCorrect} correct. Steps: ${complete} complete, ${partial} partial, ${report.missingSteps.length} missing.`,
      );
      if (report.missingSteps.length > 0) {
        console.log(`Missing steps: ${report.missingSteps.join(', ')}.`);
      }
      if (report.keyProblems.length > 0 || report.answerProblems.length > 0) {
        console.log('Parse problems are listed in the "Parse problems" section of readiness.md.');
      }
      console.log(`Wrote ${showPath(repoRoot, result.outPath)}`);
      return 0;
    }
    case 'diagnostic': {
      const seed = flags.get('seed') ?? '1';
      const result = runDiagnostic({ repoRoot, seed, outPath: flags.get('out') });
      const counts = Object.entries(DIAGNOSTIC_COUNTS)
        .map(([domain, count]) => `D${domain}:${count}`)
        .join(' ');
      console.log(`Seed "${seed}": ${result.items.length} questions (${counts}).`);
      if (result.items.length !== DIAGNOSTIC_TOTAL) {
        console.log(`Warning: expected ${DIAGNOSTIC_TOTAL} questions.`);
      }
      console.log(`Wrote ${showPath(repoRoot, result.outPath)} (no answers or explanations).`);
      return 0;
    }
    case 'score-diagnostic': {
      const seed = flags.get('seed') ?? '1';
      const result = runScoreDiagnostic({
        repoRoot,
        seed,
        answersPath: flags.get('answers'),
        outPath: flags.get('out'),
      });
      const { score } = result;
      console.log(
        `Diagnostic seed "${seed}": ${score.answered} of ${score.total} answered, ${score.correct} correct (${score.percent === null ? '—' : `${score.percent.toFixed(1)}%`}).`,
      );
      for (const domain of score.domains) {
        const pct = domain.percent === null ? '—' : `${domain.percent.toFixed(1)}%`;
        console.log(
          `  Domain ${domain.domain} (${domain.name}): ${domain.correct}/${domain.total} right, ${domain.answered} answered, ${pct}`,
        );
      }
      if (score.problems.length > 0) {
        console.log(`${score.problems.length} malformed or unused answer line(s) are listed in the score file.`);
      }
      console.log(`Wrote ${showPath(repoRoot, result.outPath)}`);
      return 0;
    }
    default: {
      console.error(`Unknown command "${command}".\n`);
      console.error(USAGE);
      return 1;
    }
  }
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Error: ${message}`);
  process.exitCode = 1;
}
