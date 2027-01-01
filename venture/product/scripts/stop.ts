// Why: stops new work at once, for one shop or everyone, or starts it again.
//   npm run stop -- stop all        npm run stop -- start all        npm run stop -- stop <company ID>
// BASE_URL and OPS_SECRET come from the environment, or from .dev.vars for a local run.
import { createHmac } from "node:crypto";

const [what, whom] = process.argv.slice(2);
const { BASE_URL = "http://localhost:8787", OPS_SECRET = "" } = process.env;
if ((what !== "stop" && what !== "start") || !whom) throw new Error("Say: stop or start, and then all or a company ID");
if (OPS_SECRET.length < 32) throw new Error("Set OPS_SECRET to the same value the Worker has");

const body = JSON.stringify({ whom, stop: what === "stop" });
const at = Date.now();
const signature = `t=${at},v1=${createHmac("sha256", OPS_SECRET).update(`ops:${at}.${body}`).digest("hex")}`;
const response = await fetch(`${BASE_URL}/ops/switch`, { method: "POST", headers: { "x-closebook-signature": signature }, body });
console.log(response.status, await response.text());
if (!response.ok) process.exitCode = 1;
