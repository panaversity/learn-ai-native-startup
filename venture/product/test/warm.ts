// Why: the first request loads the whole Worker, which can take long on a busy computer. That isn't what a test measures.
import { exports } from "cloudflare:workers";
import { beforeAll } from "vitest";

beforeAll(async () => {
  await (await exports.default.fetch("https://closebook.test/not-a-page")).text();
}, 90_000);
