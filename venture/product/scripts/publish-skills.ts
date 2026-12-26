// Why: serves the shared skills that our expert approved: npm run skills. Set OWNER_URL, the tables' owner's connection string.
import { existsSync, readFileSync } from "node:fs";
import { z } from "zod";
import { database } from "../src/db.ts";
import { Approval, publishSkills } from "../src/skills/shared.ts";

const { OWNER_URL } = process.env;
const FILE = "../skills/approvals.json";
const approvals = existsSync(FILE) ? z.array(Approval).parse(JSON.parse(readFileSync(FILE, "utf8"))) : [];
if (!OWNER_URL) throw new Error(`Set OWNER_URL. Approved skills: ${approvals.length}`);
console.log(`${await publishSkills(database(OWNER_URL), approvals, (skill) => readFileSync(`../skills/${skill}/SKILL.md`, "utf8"))} shared skills are served.`);
process.exit(0);
