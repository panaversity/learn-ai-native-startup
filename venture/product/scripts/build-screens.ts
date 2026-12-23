// Why: an AI app shows a screen from one file, with nothing loaded from outside. This makes that file.
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import { STYLE } from "../src/screens/style.ts";

const OUT = "dist/screens"; // outside src: `wrangler dev` watches src, and would build without end

export async function buildScreens(): Promise<number> {
  const { outputFiles } = await build({ entryPoints: ["src/screens/app.tsx"], bundle: true, minify: true, format: "iife", target: "es2022", jsx: "automatic", charset: "utf8", legalComments: "none", write: false, define: { "process.env.NODE_ENV": '"production"' } });
  const script = outputFiles[0]!.text.replaceAll(/<\/(script)/gi, "<\\/$1").replaceAll("<!--", "<\\!--"); // or the page would end inside its own script
  const css = `:root{color-scheme:light dark}body{margin:0;padding:1rem;color:var(--color-text-primary,light-dark(#1c1c1a,#f3f2ee));background:var(--color-background-primary,light-dark(#fff,#1c1c1a))}${STYLE}`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CloseBook</title><style>${css}</style></head><body><div id="root"></div><script>${script}</script></body></html>`;
  mkdirSync(OUT, { recursive: true });
  // The Worker imports the JSON; the browser tests open the page. Renaming means that nobody reads half a file.
  for (const [name, text] of [["review.html", html], ["review.json", JSON.stringify({ html })]] as const) {
    const half = `${OUT}/.${name}.${process.pid}`;
    writeFileSync(half, text);
    renameSync(half, `${OUT}/${name}`);
  }
  return html.length;
}

if (import.meta.main) console.log(`The review screen: ${Math.round((await buildScreens()) / 1024)} KiB`);
