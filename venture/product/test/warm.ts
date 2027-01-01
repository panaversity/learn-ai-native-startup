// Why: the first request loads the whole Worker, which can take long on a busy computer. That isn't what a test measures.
import { exports } from "cloudflare:workers";
import { beforeAll } from "vitest";
import { seam } from "../src/privacy/filter.ts";

// A made-up filter that knows a few made-up names. Tests of the filter itself put their own here.
seam.ask = async (_env, text) => [...text.matchAll(/Zanele Canary|Ayesha Khan/g)].map((m) => ({ label: "private_person" as const, start: m.index, end: m.index + m[0].length, score: 0.99 }));

beforeAll(async () => {
  await (await exports.default.fetch("https://closebook.test/not-a-page")).text();
}, 90_000);
