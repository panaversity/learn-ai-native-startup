// Why: `cf` builds and runs the Worker through Vite. The demo runs the same build with its own made-up secrets.
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
import { buildScreens } from "./scripts/build-screens.ts";

const demo = process.env.DEMO_DIR; // set by scripts/demo.ts only
export default defineConfig(async ({ isPreview }) => {
  if (!isPreview) await buildScreens(); // the screen is part of the Worker
  return {
    plugins: [cloudflare({ remoteBindings: false, inspectorPort: false, ...(demo && { persistState: { path: `${demo}/state` } }) })],
    server: { port: 8787, strictPort: true },
    ...(demo && { envDir: demo, preview: { allowedHosts: [process.env.DEMO_HOST!] } }),
  };
});
