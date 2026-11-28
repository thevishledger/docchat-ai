// The "RAG store": chunking, cosine similarity search and an in-memory
// per-session document store. In production this layer is where a vector
// database (Pinecone / Supabase / MongoDB Atlas Vector Search) would plug in.

export interface StoredChunk {
  text: string;
  embedding: number[];
}

export interface StoredDoc {
  name: string;
  pages: number;
  chunks: StoredChunk[];
  createdAt: number;
}

// Keep documents on globalThis so Next.js hot reloads / route bundles share it.
const globalStore = globalThis as unknown as { __docchatStore?: Map<string, StoredDoc> };
if (!globalStore.__docchatStore) globalStore.__docchatStore = new Map();
export const store = globalStore.__docchatStore;

/** Split long text into overlapping chunks (default ~1000 chars, 150 overlap). */
export function chunkText(text: string, size = 1000, overlap = 150): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(start + size, clean.length);
    // Try to break on a sentence/word boundary instead of mid-word.
    if (end < clean.length) {
      const slice = clean.slice(start, end);
      const lastBreak = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf(" "));
      if (lastBreak > size * 0.5) end = start + lastBreak + 1;
    }
    const piece = clean.slice(start, end).trim();
    if (piece.length > 30) chunks.push(piece);
    if (end >= clean.length) break;
    start = end - overlap;
  }
  return chunks;
}

/** Cosine similarity between two vectors (1 = same meaning direction). */
export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0,
    normA = 0,
    normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
}

/** Return the top-k chunks most similar to the question embedding. */
export function searchChunks(doc: StoredDoc, questionEmbedding: number[], k = 4): StoredChunk[] {
  return doc.chunks
    .map((c) => ({ chunk: c, score: cosineSimilarity(questionEmbedding, c.embedding) }))
    .sort((x, y) => y.score - x.score)
    .slice(0, k)
    .map((x) => x.chunk);
}
