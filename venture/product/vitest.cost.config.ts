import { mergeConfig } from "vitest/config";
import base from "./vitest.config.ts";

export default mergeConfig(base, { test: { include: ["test/jobs.cost.ts"], silent: false, reporters: ["default"] } });
