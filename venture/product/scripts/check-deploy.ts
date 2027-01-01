// Why: a wrong setting must stop a deploy, not a customer. Run: npm run check:deploy -- staging | production
//   --config-only    in CI: compares the two environments, and skips what only the founder can fill in
import { readFileSync } from "node:fs";
import { bareDeployIsRefused, placeFrom, workerOf } from "./cf.ts";

const which = placeFrom(process.argv[2]);
const only = process.argv[3];
const [staging, production] = [workerOf("staging"), workerOf("production")];
const problems: string[] = [];
const wrong = (when: unknown, what: string) => { if (when) problems.push(what); };
type Worker = typeof staging;

const consumers = (w: Worker) => w.triggers.filter((t) => t.type === "queue") as { name: string; deadLetterQueue?: string }[];
/** Everything the code reaches outside itself: what it calls it, and what it really is. */
const parts = (w: Worker): [kind: string, binding: string, real: string][] => [
  ...Object.entries(w.env).flatMap(([binding, b]) => (["queue", "r2", "workflow"].includes(b.type) ? [[b.type, binding, b.name]] : b.type === "rate-limit" ? [["limit", binding, b.namespace]] : []) as [string, string, string][]),
  ...consumers(w).flatMap((q, i) => [["consumer", `${i}`, q.name], ...(q.deadLetterQueue ? [["failed", `${i}`, q.deadLetterQueue]] : [])] as [string, string, string][]),
];
/** All of it with the Worker's own name taken out, and without what may differ. */
const shape = (w: Worker) => JSON.stringify(
  { ...w, domains: null, workersDev: null, env: Object.fromEntries(Object.entries(w.env).map(([k, b]) => [k, b.type === "text" ? b.type : b.type === "rate-limit" ? { ...b, namespace: null } : b])) },
).replaceAll(w.name, "*");
wrong(shape(staging) !== shape(production), "staging and production differ in more than names. What staging tested isn't what production would run");
wrong(!bareDeployIsRefused(), "a deploy that doesn't say where it goes would be let through");
wrong(staging.name === production.name, "staging and production are one Worker");
const names = new Set(parts(staging).map(([, , real]) => real));
for (const [kind, binding, real] of parts(production)) wrong(!real || names.has(real), `production shares the ${kind} ${binding} (${real}) with staging`);

const c = workerOf(which);
const vars = Object.fromEntries(Object.entries(c.env).filter(([, b]) => b.type === "text").map(([name, b]) => [name, String(b.value)]));
for (const [name, value] of Object.entries(vars)) {
  wrong(/^(.*_(SECRET|TOKEN|KEY)|.*DATABASE_URL)$/.test(name), `${name} is in the settings file. Secrets are set with cf workers secrets update`);
  wrong(/^(sk-|postgres(ql)?:\/\/)/.test(value), `${name} looks like a secret`);
}
wrong(c.observability.logs.invocationLogs !== false, "logs would keep addresses, and some hold a signed link");
if (only !== "--config-only") {
  const { BASE_URL, EMAIL_FROM } = vars;
  wrong(!/^https:\/\/[^/]+$/.test(BASE_URL ?? "") || /localhost|example/.test(BASE_URL ?? ""), "BASE_URL must be the public https address, without a slash at the end");
  wrong(true, "the privacy filter isn't bound yet, so the worker would take no message: docs/personal-data-flows.md, at the end"); // take this out with the binding
  wrong(!vars.CLOUDFLARE_ACCOUNT_ID || !vars.CLOUDFLARE_GATEWAY_ID, "CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_GATEWAY_ID: every model call goes through AI Gateway. docs/platform.md says how to set it up");
  wrong(!EMAIL_FROM || /example\.com$/.test(EMAIL_FROM), "EMAIL_FROM must be an address on a domain you own and have set up for sending");
  wrong(!vars.ALERT_EMAIL, "ALERT_EMAIL is empty: nobody would hear that something is wrong");
  const heard = new Set(consumers(c).map((q) => q.name));
  wrong(consumers(c).some((q) => q.deadLetterQueue && !heard.has(q.deadLetterQueue)), "nobody reads the queue for work that failed");
  wrong(!c.workersDev && !c.domains?.length, "there is no public address: add domains for your own, or set workersDev for staging");
  if (which === "production") {
    const review = readFileSync("../docs/security-review.md", "utf8");
    wrong(review.includes("*Nobody yet*"), "docs/security-review.md, section 4: no person has reviewed the code");
  }
  const secrets = readFileSync(".dev.vars.example", "utf8").match(/^\w+(?==)/gm)!.filter((n) => n !== "ANTHROPIC_API_KEY");
  console.log(`Not checked here. Compare with "cf workers secrets list": ${secrets.join(", ")}`);
}
for (const p of problems) console.log(`STOP  ${p}`);
console.log(problems.length ? `${which}: not ready` : `${which}: nothing found that stops it`);
if (problems.length) process.exitCode = 1;
