// The screen in a real browser. The other tests run in the Workers runtime, which has none.
import { defineConfig } from "vitest/config";
import { buildScreens } from "./scripts/build-screens.ts";

await buildScreens();
export default defineConfig({ test: { include: ["test/screens/*.browser.ts"], testTimeout: 15_000, hookTimeout: 30_000 } });
