// Step 38: the generated dashboard as one self-contained MCP App screen.
// Standard MCP Apps messaging only. Every customer value is escaped and shown as
// text, never as code; clicks are tool calls the server checks as the signed-in person.

import { escapeHtml, jsonForScript } from "../screens/review.js";
import type { DashboardPart, DashboardPayload, PartValue } from "./types.js";

/** The `ui://` resource the dashboard is served as. */
export const DASHBOARD_SCREEN_URI = "ui://ledger-desk/dashboard.html";
export const DASHBOARD_SCREEN_MIME = "text/html;profile=mcp-app";

function renderValue(value: PartValue): string {
  if ("unavailable" in value) {
    return `<p class="muted">Not available yet: ${escapeHtml(value.unavailable)}</p>`;
  }
  if ("entries" in value) {
    const rows = value.entries
      .map((entry) => `<tr><th scope="row">${escapeHtml(entry.label)}</th><td>${escapeHtml(entry.value)}</td><td>${escapeHtml(entry.share)}</td></tr>`)
      .join("");
    return `<table><caption class="sr-only">${escapeHtml(value.heading)}</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount (${escapeHtml(value.unit)})</th><th scope="col">Share</th></tr></thead><tbody>${rows || '<tr><td colspan="3">Nothing recorded.</td></tr>'}</tbody></table>`;
  }
  if ("rows" in value) {
    const rows = value.rows
      .map((row) => `<tr><th scope="row">${escapeHtml(row.label)}</th><td>${escapeHtml(row.value)}</td><td><span class="state state-${escapeHtml(row.state)}">${escapeHtml(row.state)}</span></td></tr>`)
      .join("");
    return `<table><caption class="sr-only">${escapeHtml(value.heading)}</caption><thead><tr><th scope="col">Item</th><th scope="col">Value</th><th scope="col">State</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
  if ("left" in value) {
    return `<div class="pair"><div><span class="label">${escapeHtml(value.left.label)}</span><strong>${escapeHtml(value.left.value)}</strong></div><div><span class="label">${escapeHtml(value.right.label)}</span><strong>${escapeHtml(value.right.value)}</strong></div><div><span class="label">Change</span><strong>${escapeHtml(value.delta)}</strong></div></div>`;
  }
  if ("points" in value) {
    const points = value.points
      .map((point) => `<tr><th scope="row">${escapeHtml(point.label)}</th><td>${escapeHtml(String(point.value))} ${escapeHtml(value.unit)}</td></tr>`)
      .join("");
    return `<table><caption class="sr-only">${escapeHtml(value.heading)}</caption><tbody>${points || '<tr><td>No points yet.</td></tr>'}</tbody></table>`;
  }
  if ("items" in value) {
    const items = value.items
      .map(
        (item) => `<li><button type="button" data-action="open_review" data-period="${escapeHtml(item.period)}" aria-label="Open the review screen for ${escapeHtml(item.detail)}">${escapeHtml(item.label)}</button> <span class="muted">${escapeHtml(item.detail)}</span></li>`,
      )
      .join("");
    return `<ul class="items">${items || "<li>Nothing open.</li>"}</ul>`;
  }
  return `<p class="figure">${escapeHtml(value.value)}</p><p class="muted">Source: ${escapeHtml(value.source)}</p>`;
}

function renderPart(part: DashboardPart): string {
  return `<section class="card" aria-labelledby="h-${escapeHtml(part.part)}-${escapeHtml(part.query)}">
  <h2 id="h-${escapeHtml(part.part)}-${escapeHtml(part.query)}">${escapeHtml(part.value.heading)}</h2>
  ${renderValue(part.value)}
</section>`;
}

/**
 * The dashboard as one HTML resource: the host's theme, a phone-width layout,
 * visible focus, headings and table headers for screen readers, and a status
 * region that announces what happened after each click.
 */
export function renderDashboardScreen(payload: DashboardPayload): string {
  const cards = payload.parts.map(renderPart).join("\n");
  return `<!doctype html>
<html lang="en" data-theme="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dashboard - ${escapeHtml(payload.company)}</title>
<style>
  :root {
    color-scheme: light dark;
    --bg: var(--color-background-primary, #ffffff);
    --fg: var(--color-text-primary, #1a1a1a);
    --muted: var(--color-text-secondary, #5a5a5a);
    --accent: var(--color-accent, #0b6bcb);
    --border: var(--color-border, #d5d5d5);
  }
  [data-theme="dark"] { --bg: #16181c; --fg: #f2f2f2; --muted: #b8b8b8; --accent: #6fb3ff; --border: #3a3d44; }
  @media (prefers-color-scheme: dark) { [data-theme="auto"] { --bg: #16181c; --fg: #f2f2f2; --muted: #b8b8b8; --accent: #6fb3ff; --border: #3a3d44; } }
  body { margin: 0; padding: 16px; background: var(--bg); color: var(--fg); font: 15px/1.45 system-ui, sans-serif; }
  h1 { font-size: 1.1rem; margin: 0 0 4px; }
  h2 { font-size: 1rem; margin: 0 0 8px; }
  .meta, .muted { color: var(--muted); }
  .meta { margin: 0 0 12px; }
  .card { border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; margin: 0 0 10px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 4px 6px; border-bottom: 1px solid var(--border); vertical-align: top; }
  .state { text-transform: uppercase; font-size: 0.75rem; letter-spacing: 0.03em; }
  .pair { display: flex; gap: 16px; flex-wrap: wrap; }
  .pair .label { display: block; color: var(--muted); font-size: 0.8rem; }
  .figure { font-size: 1.5rem; margin: 0; }
  .items { list-style: none; padding: 0; margin: 0; }
  .items li { margin: 0 0 8px; }
  button { font: inherit; padding: 6px 10px; border-radius: 6px; border: 1px solid var(--border); background: transparent; color: inherit; cursor: pointer; text-align: left; }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  @media (max-width: 480px) { body { padding: 10px; } .pair { gap: 10px; } }
</style>
</head>
<body>
<main aria-label="Dashboard for ${escapeHtml(payload.company)}">
  <h1>Dashboard</h1>
  <p class="meta">${escapeHtml(payload.company)} · ${escapeHtml(payload.period)} · as of ${escapeHtml(payload.asOf)}${payload.moreParts > 0 ? ` · ${payload.moreParts} more not shown` : ""}</p>
  ${cards}
  <p id="status" role="status" aria-live="polite"></p>
</main>
<script>
  // Standard MCP Apps messaging only. The page never names an arbitrary tool:
  // one fixed action opens the review screen, and the server checks it like any call.
  const pending = new Map();
  let nextId = 1;
  function request(method, params) {
    return new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      window.parent.postMessage({ jsonrpc: "2.0", id, method, params }, "*");
    });
  }
  function notify(method, params) {
    window.parent.postMessage({ jsonrpc: "2.0", method, params }, "*");
  }
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent) return;
    const message = event.data;
    if (!message || message.jsonrpc !== "2.0") return;
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
    }
    if (message.method === "ui/notifications/tool-result" && message.params && message.params.hostContext) {
      const theme = message.params.hostContext.theme;
      if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
    }
  });
  const actions = {
    open_review: (period) => request("tools/call", { name: "review_open_questions", arguments: { period } }),
  };
  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", async () => {
      const run = actions[button.dataset.action];
      const status = document.getElementById("status");
      if (!run) { status.textContent = "That action is not available."; return; }
      button.disabled = true;
      try {
        const result = await run(button.dataset.period || "");
        status.textContent = result && result.isError ? "The server refused: read the answer above." : "Opened.";
      } catch (error) {
        status.textContent = "Could not open: " + error.message;
      } finally {
        button.disabled = false;
      }
    });
  });
  request("ui/initialize", { appInfo: { name: "ledger-desk-dashboard", version: "0.1.0" }, appCapabilities: {} })
    .then(() => notify("ui/notifications/initialized", {}))
    .catch(() => { document.getElementById("status").textContent = "This app cannot talk to the host."; });
</script>
</body>
</html>`;
}
