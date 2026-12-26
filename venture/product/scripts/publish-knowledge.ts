// Why: makes the rules our expert approved searchable for every shop. Run after `ksor build`: npm run knowledge
//   Set OWNER_URL, the connection string of the tables' owner. For search by meaning also CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.
import { database } from "../src/db.ts";
import { publish } from "../src/search/knowledge.ts";
import { admitted } from "./admitted.ts";
import { workersAi } from "./workers-ai.ts";

const { OWNER_URL } = process.env;
if (!OWNER_URL) throw new Error("Set OWNER_URL");
const { all, documents } = admitted(process.argv[2] ?? "../ksor");
console.log(`${await publish(database(OWNER_URL), documents, workersAi)} passages, from ${documents.length} admitted of ${all} documents.`);
if (!process.env.CLOUDFLARE_API_TOKEN) console.log("Without a Cloudflare token they can only be found by their words.");
process.exit(0);
