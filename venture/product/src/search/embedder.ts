// Step 32: embeddings. The production embedder is bge-m3 on Workers AI (1,024
// dimensions, called through the AI binding in deploy/). CI uses a deterministic
// test embedder - the book's field guide F4 idea - so the retrieval check runs
// with no key and no network. A test embedder measures plumbing, not meaning.

export interface Embedder {
  readonly model: string;
  readonly dimensions: number;
  embed(texts: string[]): Promise<number[][]>;
}

/** Cosine similarity of two equal-length vectors, in [-1, 1]. */
export function cosine(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) throw new Error(`vectors differ in length: ${a.length} vs ${b.length}`);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

const STOPWORDS = new Set(["the", "and", "for", "are", "was", "were", "with", "this", "that", "from", "have", "has", "had", "you", "your", "our", "their", "its", "not", "but", "can", "could", "should", "would", "does", "did", "what", "when", "where", "which", "who", "how", "why", "there", "here", "into", "over", "under", "about", "only", "also", "all", "any", "each", "per", "get", "gets", "got", "is", "am", "be", "been", "being", "do", "done", "will", "may", "must", "if", "it", "as", "at", "by", "on", "of", "or", "to", "in", "my", "me", "we", "us", "he", "she", "they", "them", "his", "her", "said", "says"]);

/** Lower-case content words: the shared tokenization of the test embedder and word search. */
export function contentWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9\u0600-\u06ff]+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

function hash(token: string, buckets: number): number {
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % buckets;
}

/**
 * Deterministic bag-of-words embedder for tests and CI: shared words land in the
 * same dimensions. It cannot match paraphrases - only the real model does that -
 * so a retrieval score from it is a floor for the plumbing, never a quality claim.
 */
export function testEmbedder(dimensions = 1024): Embedder {
  return {
    model: "test-embedder",
    dimensions,
    async embed(texts) {
      return texts.map((text) => {
        const vector = new Array<number>(dimensions).fill(0);
        for (const token of contentWords(text)) vector[hash(token, dimensions)]! += 1;
        const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
        return norm === 0 ? vector : vector.map((value) => value / norm);
      });
    },
  };
}

/** The Workers AI binding, as the Worker sees it (only what we use). */
export interface WorkersAiBinding {
  run(model: string, input: { text: string[] }): Promise<{ data: number[][] }>;
}

/** bge-m3 on Workers AI: the book's model, 1,024 dimensions. */
export function workersAiEmbedder(ai: WorkersAiBinding): Embedder {
  return {
    model: "@cf/baai/bge-m3",
    dimensions: 1024,
    async embed(texts) {
      const answer = await ai.run("@cf/baai/bge-m3", { text: texts });
      return answer.data;
    },
  };
}
