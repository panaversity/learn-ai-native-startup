// Why: a wrong setting must stop a deploy, not a customer. Run: npm run check:deploy -- staging | production
//   --config-only    in CI: compares the two environments, and skips what only the founder can fill in
import { readFileSync } from "node:fs";
import { unstable_readConfig as readConfig } from "wrangler";

const [which, only] = process.argv.slice(2);
if (which !== "staging" && which !== "production") throw new Error("Say staging or production");
const load = (env?: string) => readConfig({ config: "wrangler.jsonc", ...(env && { env }) }, { hideWarnings: true });
const [staging, production] = [load(), load("production")];
const problems: string[] = [];
const wrong = (when: unknown, what: string) => { if (when) problems.push(what); };

/** Everything the code reaches: what it calls it, and what it really is. */
const parts = (c: ReturnType<typeof load>): [kind: string, binding: string, real: string][] => [
  ...c.queues.producers!.map((q) => ["queue", q.binding, q.queue] as [string, string, string]),
  ...c.queues.consumers!.flatMap((q, i) => [["consumer", `${i}`, q.queue], ...(q.dead_letter_queue ? [["failed", `${i}`, q.dead_letter_queue]] : [])] as [string, string, string][]),
  ...c.r2_buckets.map((b) => ["bucket", b.binding, b.bucket_name ?? ""] as [string, string, string]),
  ...c.workflows.map((w) => ["workflow", w.binding, w.name] as [string, string, string]),
  ...c.ratelimits.map((r) => ["limit", r.name, r.namespace_id] as [string, string, string]),
];
const shape = (c: ReturnType<typeof load>) => JSON.stringify({
  parts: parts(c).map(([kind, binding]) => [kind, binding]), objects: c.durable_objects.bindings.map((b) => [b.name, b.class_name]), migrations: c.migrations,
  vars: Object.keys(c.vars).sort(), crons: c.triggers.crons, mail: c.send_email.map((m) => m.name), day: c.compatibility_date, flags: c.compatibility_flags, main: c.main, logs: c.observability,
  retries: c.queues.consumers!.map(({ queue: _, dead_letter_queue: __, ...rest }) => rest), limits: c.ratelimits.map((r) => r.simple),
});
wrong(shape(staging) !== shape(production), "staging and production differ in more than names. What staging tested isn't what production would run");
wrong(staging.name === production.name, "staging and production are one Worker");
const names = new Set(parts(staging).map(([, , real]) => real));
for (const [kind, binding, real] of parts(production)) wrong(!real || names.has(real), `production shares the ${kind} ${binding} (${real}) with staging`);

const c = which === "staging" ? staging : production;
for (const [name, value] of Object.entries(c.vars)) {
  wrong(/^(.*_(SECRET|TOKEN|KEY)|.*DATABASE_URL)$/.test(name), `${name} is in the settings file. Secrets are set with wrangler secret put`);
  wrong(/^(sk-|postgres(ql)?:\/\/)/.test(String(value)), `${name} looks like a secret`);
}
wrong(c.observability.logs?.invocation_logs !== false, "logs would keep addresses, and some hold a signed link");
if (only !== "--config-only") {
  const { BASE_URL, EMAIL_FROM } = c.vars as Record<string, string>;
  wrong(!/^https:\/\/[^/]+$/.test(BASE_URL ?? "") || /localhost|example/.test(BASE_URL ?? ""), "BASE_URL must be the public https address, without a slash at the end");
  wrong(true, "the privacy filter isn't bound yet, so the worker would take no message: docs/personal-data-flows.md, at the end"); // take this out with the binding
  wrong(!c.vars.CLOUDFLARE_ACCOUNT_ID || !c.vars.CLOUDFLARE_GATEWAY_ID, "CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_GATEWAY_ID: every model call goes through AI Gateway. docs/platform.md says how to set it up");
  wrong(!EMAIL_FROM || /example\.com$/.test(EMAIL_FROM), "EMAIL_FROM must be an address on a domain you own and have set up for sending");
  wrong(!c.vars.ALERT_EMAIL, "ALERT_EMAIL is empty: nobody would hear that something is wrong");
  const heard = new Set(c.queues.consumers!.map((q) => q.queue));
  wrong(c.queues.consumers!.some((q) => q.dead_letter_queue && !heard.has(q.dead_letter_queue)), "nobody reads the queue for work that failed");
  wrong(!c.workers_dev && !c.routes?.length && !c.route, "there is no public address: add a route for your domain, or set workers_dev for staging");
  if (which === "production") {
    const review = readFileSync("../docs/security-review.md", "utf8");
    wrong(review.includes("*Nobody yet*"), "docs/security-review.md, section 4: no person has reviewed the code");
  }
  const secrets = readFileSync(".dev.vars.example", "utf8").match(/^\w+(?==)/gm)!.filter((n) => n !== "ANTHROPIC_API_KEY");
  console.log(`Not checked here. Compare with "wrangler secret list": ${secrets.join(", ")}`);
}
for (const p of problems) console.log(`STOP  ${p}`);
console.log(problems.length ? `${which}: not ready` : `${which}: nothing found that stops it`);
if (problems.length) process.exitCode = 1;
