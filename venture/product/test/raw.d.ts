// Lets a test read a page of ours as text.
declare module "*.md?raw" {
  const text: string;
  export default text;
}
