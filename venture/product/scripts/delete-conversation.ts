// Why: a person asks us to forget one conversation. What it does and doesn't: docs/deletion.md
//   npm run delete:conversation -- --company <ID> --conversation <ID> --asked-by member
import { run } from "./erase.ts";

await run("conversation");
