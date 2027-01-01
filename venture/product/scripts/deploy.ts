// Why: nothing goes out unchecked, or to the wrong place. Run: npm run deploy -- staging | production     (--dry-run uploads nothing)
import { existsSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { cf, modeOf, placeFrom, waitingSecrets } from "./cf.ts";

const place = placeFrom(process.argv[2]);
const dry = process.argv.includes("--dry-run");
if (spawnSync(process.execPath, ["scripts/check-deploy.ts", place], { stdio: "inherit" }).status !== 0 && !dry) process.exit(1);
const first = waitingSecrets(place);
const secrets = existsSync(first) ? ["--secrets-file", first] : [];
const out = cf(["deploy", "--mode", modeOf(place), ...secrets, ...(dry ? ["--dry-run"] : [])], true);
if (!out.ok) process.exit(1);
if (secrets.length && !dry) {
  rmSync(first);
  console.log("The Worker has its secrets now, and the file they waited in is deleted.");
}
