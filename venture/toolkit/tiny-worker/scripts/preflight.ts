// Preflight: ask the provider how many free-model calls are left today before an
// eval spends them. OpenRouter's /key reports free_model_daily_requests; when the
// remaining count is lower than the calls planned, exit 1 so the run does not start.
// The key is read from .env and never printed. On providers without this endpoint
// the check prints a note and exits 0: the eval still runs.

import { readConfig } from "../src/config.js";

const planned = Number.parseInt(process.argv[2] ?? "30", 10);
if (!Number.isFinite(planned) || planned < 1) {
  console.error("Usage: tsx scripts/preflight.ts <planned model calls>");
  process.exit(2);
}

try {
  process.loadEnvFile(".env");
} catch {
  // No .env: readConfig names what is missing.
}

type KeyBody = {
  data?: {
    is_free_tier?: boolean;
    free_model_daily_requests?: { used: number; limit: number; remaining: number };
  };
};

const config = readConfig(process.env);
if (config.provider !== "openai-compatible") {
  console.log("Preflight skipped: the Anthropic provider has no free daily request cap to check.");
  process.exit(0);
}

const url = `${config.baseUrl.trim().replace(/\/+$/, "")}/key`;
let response: Response;
try {
  response = await fetch(url, {
    method: "GET",
    headers: { authorization: `Bearer ${config.apiKey}` },
  });
} catch (error) {
  console.log(`Preflight skipped: could not reach ${url} (${(error as Error).message}).`);
  process.exit(0);
}

if (!response.ok) {
  console.log(`Preflight skipped: ${url} answered ${response.status} (is this OpenRouter?).`);
  process.exit(0);
}

let body: KeyBody;
try {
  body = (await response.json()) as KeyBody;
} catch {
  console.log("Preflight skipped: the /key reply was not JSON.");
  process.exit(0);
}

const daily = body.data?.free_model_daily_requests;
if (!daily || typeof daily.remaining !== "number" || typeof daily.limit !== "number") {
  console.log("Preflight: this provider reports no free-model daily cap; continuing.");
  process.exit(0);
}

console.log(
  `Preflight: free-model calls remaining today ${daily.remaining} of ${daily.limit} (${daily.used} used); ` +
    `planned calls ${planned}.`,
);
if (daily.remaining < planned) {
  console.error(
    `Preflight: only ${daily.remaining} free-model calls left but ${planned} planned. ` +
      "Wait for the UTC-day reset (or add credit) before running the eval.",
  );
  process.exit(1);
}
