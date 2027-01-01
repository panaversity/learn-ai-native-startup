// Lets a test read a page of ours as text.
declare module "*.md?raw" {
  const text: string;
  export default text;
}
declare module "*.jsonl?raw" { const text: string; export default text; }
interface ImportMeta { glob(paths: string[], how: { query: "?raw"; import: "default"; eager: true }): Record<string, string> }
declare module "*.csv?raw" { const text: string; export default text; }
