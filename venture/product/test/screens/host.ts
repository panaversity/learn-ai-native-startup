// Why: a small AI app for the browser tests. It shows our screen as Claude and ChatGPT do: in a sandbox, through the standard bridge.
import { AppBridge, PostMessageTransport } from "@modelcontextprotocol/ext-apps/app-bridge";

type Result = { content: { type: "text"; text: string }[]; structuredContent?: Record<string, unknown>; _meta?: Record<string, unknown>; isError?: boolean };
type HostWindow = typeof globalThis & {
  callTool(name: string, args: unknown): Promise<Result>; heard(kind: string, value: unknown): void;
  show(html: string, first: { tool: string; args: Record<string, unknown>; result: Result }, theme: "light" | "dark"): Promise<void>;
  retheme(theme: "light" | "dark"): void;
};
const w = globalThis as HostWindow;
const styles = (theme: string) => ({ variables: { "--color-text-primary": theme === "dark" ? "rgb(250, 250, 240)" : "rgb(20, 20, 30)", "--color-background-primary": theme === "dark" ? "rgb(30, 30, 30)" : "rgb(255, 255, 250)" } });

w.show = async (html, first, theme) => {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts"); // no forms, no other windows, no shared origin
  frame.title = "CloseBook";
  frame.style.cssText = "width:100%;height:1200px;border:0";
  document.body.append(frame);
  const bridge = new AppBridge(null, { name: "test-host", version: "1.0.0" }, { serverTools: {}, openLinks: {}, updateModelContext: { text: {} } }, { hostContext: { theme, styles: styles(theme) as never } });
  bridge.oncalltool = ((params: { name: string; arguments?: unknown }) => w.callTool(params.name, params.arguments ?? {})) as never;
  bridge.onopenlink = (async ({ url }: { url: string }) => { w.heard("link", url); return {}; }) as never;
  bridge.onupdatemodelcontext = (async (params: unknown) => { w.heard("context", params); return {}; }) as never;
  const ready = new Promise<void>((resolve) => { bridge.oninitialized = () => resolve(); });
  await bridge.connect(new PostMessageTransport(frame.contentWindow!, frame.contentWindow!));
  frame.srcdoc = html;
  await ready;
  await bridge.sendToolInput({ arguments: first.args });
  await bridge.sendToolResult(first.result as never);
  w.retheme = (next) => bridge.setHostContext({ theme: next, styles: styles(next) as never });
};
