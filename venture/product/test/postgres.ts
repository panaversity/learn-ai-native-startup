// Why: a throwaway local Postgres for the tests. No Neon account and no key.
import { execFileSync } from "node:child_process";
import { chownSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const PORT = Number(process.env.PG_PORT ?? 25431); // below 32768, where the system picks ports of its own
export const APP_URL = `postgresql://app_worker@127.0.0.1:${PORT}/closebook`;
export const AUTH_URL = `postgresql://app_auth@127.0.0.1:${PORT}/closebook`;
// As on Neon, the tables' owner stands above row-level security. So the tests that prepare data use a login
// that may do the same, but stays inside one shop.
export const OWNER_URL = `postgresql://test_hands@127.0.0.1:${PORT}/closebook`;
const REAL_OWNER_URL = `postgresql://owner@127.0.0.1:${PORT}/closebook`;

export default function setup() {
  const bin = process.env.PG_BIN ?? execFileSync("pg_config", ["--bindir"], { encoding: "utf8" }).trim();
  const dir = mkdtempSync(join(tmpdir(), "closebook-pg-"));
  // Postgres refuses to run as root, so in a container it runs as the postgres user.
  const root = process.getuid?.() === 0;
  if (root) chownSync(dir, Number(execFileSync("id", ["-u", "postgres"], { encoding: "utf8" })), -1);
  const run = (tool: string, ...args: string[]) => {
    const command = root ? ["setpriv", "--reuid=postgres", "--regid=postgres", "--clear-groups", join(bin, tool), ...args] : [join(bin, tool), ...args];
    execFileSync(command[0]!, command.slice(1), { cwd: "/", stdio: "ignore" });
  };
  const psql = (url: string, ...args: string[]) => execFileSync(join(bin, "psql"), ["-qv", "ON_ERROR_STOP=1", url, ...args], { stdio: ["ignore", "ignore", "inherit"] });
  run("initdb", "-D", join(dir, "data"), "-U", "admin", "-A", "trust");
  run("pg_ctl", "-D", join(dir, "data"), "-w", "-l", join(dir, "log"), "-o", `-p ${PORT} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off`, "start");
  const stop = () => {
    run("pg_ctl", "-D", join(dir, "data"), "-m", "immediate", "stop");
    rmSync(dir, { recursive: true, force: true });
  };
  try {
    psql(`postgresql://admin@127.0.0.1:${PORT}/postgres`, "-c", "CREATE ROLE owner LOGIN CREATEROLE BYPASSRLS", "-c", "CREATE ROLE test_hands LOGIN IN ROLE owner", "-c", "CREATE DATABASE closebook OWNER owner");
    psql(`postgresql://admin@127.0.0.1:${PORT}/closebook`, "-c", "CREATE EXTENSION vector"); // on Neon its owner may do this
    const files = readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort();
    for (const file of files) psql(REAL_OWNER_URL, "-f", join("migrations", file));
  } catch (error) {
    console.error(readFileSync(join(dir, "log"), "utf8"));
    stop();
    throw error;
  }
  return stop;
}
