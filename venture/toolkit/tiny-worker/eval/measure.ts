// Why: one command for the whole measurement, on Windows as well. It stops at
// the first real error, and a failing case isn't one: Promptfoo exits with 100.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const key = existsSync(".env") && /^ANTHROPIC_API_KEY=(.+)$/m.exec(readFileSync(".env", "utf8"))?.[1]?.trim();
if (!key || key.includes("your-key-here")) {
  console.error("No key yet. Copy .env.example to .env and put your key in it.");
  process.exit(1);
}

const steps: { say: string; command: string; heldOut?: boolean }[] = [
  { say: "One real run of the worker", command: "node --env-file=.env src/run.ts" },
  { say: "15 cases on two models", command: "npx promptfoo eval --env-file .env --no-cache -o results.json" },
  {
    say: "5 held-out cases on two models",
    command: "npx promptfoo eval --env-file .env --no-cache -o held-out.json",
    heldOut: true,
  },
  { say: "The report", command: "node eval/report.ts" },
];

for (const [index, step] of steps.entries()) {
  console.log(`\n=== ${index + 1} of ${steps.length}: ${step.say}`);
  const env = {
    ...process.env,
    HELD_OUT: step.heldOut ? "1" : "",
    PROMPTFOO_DISABLE_TELEMETRY: "1",
    PROMPTFOO_DISABLE_SHARING: "1",
    PROMPTFOO_DISABLE_UPDATE: "1",
  };
  const { status } = spawnSync(step.command, { stdio: "inherit", shell: true, env });
  if (status !== 0 && !(status === 100 && step.command.includes("promptfoo"))) {
    console.error(`\nStopped at: ${step.say}. Send the lines above to your AI developer, without the key.`);
    process.exit(1);
  }
}
console.log("\nDone: trace.json, results.json, held-out.json and eval-report.md are ready.");
