import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [cloudflare({ types: { generate: false }, inspectorPort: false, persistState: { path: process.env.LAB_STATE ?? ".cloudflare/state" } })] });
