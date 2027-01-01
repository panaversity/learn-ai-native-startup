// Why: a shop leaves and asks us to delete its data. What it does and doesn't: docs/deletion.md
//   npm run delete:company -- --company <ID> --asked-by owner --handed-over
import { run } from "./erase.ts";

await run("company");
