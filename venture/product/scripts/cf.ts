// Why: the scripts that touch an account all name the place the same way, and call our own copy of `cf`.
import { spawnSync } from "node:child_process";
import settings from "../cloudflare.config.ts";

export type Place = "staging" | "production";
export const modeOf = (place: Place) => (place === "production" ? "live" : "staging");
export function placeFrom(word: string | undefined): Place {
  if (word !== "staging" && word !== "production") throw new Error("Say staging or production");
  return word;
}

type Worker = { name: string; compatibilityDate: string; compatibilityFlags: string[]; workersDev: boolean; domains?: unknown[]; observability: { logs: { invocationLogs: boolean } }; triggers: ({ type: string } & Record<string, unknown>)[]; env: Record<string, { type: string } & Record<string, unknown>>; exports: Record<string, Record<string, unknown>> };
const read = (mode: string) => (settings as unknown as (ctx: { mode: string }) => { worker: Worker })({ mode }).worker;
/** What cloudflare.config.ts says about a place. */
export const workerOf = (place: Place) => read(modeOf(place));
/** A bare `cf deploy` means the mode "production". It must reach no place at all. */
export function bareDeployIsRefused() {
  try { read("production"); return false; } catch { return true; }
}

/** Runs cf. Never give it a secret here: other programs can read a command's words. */
export function cf(args: string[], show = false) {
  const r = spawnSync(process.execPath, [process.env.CF_PROGRAM ?? "node_modules/cf/bin/cf", ...args], { encoding: "utf8", stdio: ["ignore", show ? "inherit" : "pipe", show ? "inherit" : "pipe"] });
  return { ok: r.status === 0, out: `${r.stdout ?? ""}${r.stderr ?? ""}`, answer: r.stdout ?? "" };
}
export function must(args: string[]) {
  const r = cf(args);
  if (!r.ok) throw new Error(`cf ${args.join(" ")} failed:\n${r.out}`);
  return r;
}
/** Secrets of a Worker that isn't there yet wait here for its first deploy. Git ignores the folder, and scripts/deploy.ts deletes the file. */
export const waitingSecrets = (place: Place) => `.cloudflare/first-secrets.${place}.json`;
