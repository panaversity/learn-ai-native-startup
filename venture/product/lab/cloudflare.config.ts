// The step 16 lab. Never deployed: it answers only on localhost, and has no sign-in.
import { bindings, defineConfig, exports } from "cf/config";

const name = "closebook-lab";
export default defineConfig({
  worker: {
    name,
    entrypoint: "index.ts",
    compatibilityDate: "2026-12-15",
    env: {
      PI_MODEL: bindings.text(process.env.PI_MODEL ?? "claude-sonnet-5-5"),
      SDK_MODEL: bindings.text("gpt-6.1-terra"),
      PI_WORKER: bindings.durableObject({ worker: name, exportName: "PiWorker" }),
      SDK_WORKER: bindings.durableObject({ worker: name, exportName: "SdkWorker" }),
    },
    exports: { PiWorker: exports.durableObject({ storage: "sqlite" }), SdkWorker: exports.durableObject({ storage: "sqlite" }) },
  },
});
