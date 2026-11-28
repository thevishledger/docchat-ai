// Google Gemini access through the REST API (no SDK needed).
// Used for two jobs in the RAG pipeline:
//  1) Embeddings  -> turn text chunks and questions into vectors
//  2) Generation  -> write the final answer from the retrieved chunks

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const EMBED_MODEL = "text-embedding-004";
const CHAT_MODEL = "gemini-2.0-flash";

function apiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error(
      "GEMINI_API_KEY is not set. Copy .env.example to .env.local and add your free key from Google AI Studio."
    );
  }
  return key;
}

/** Embed one piece of text -> number[] vector */
export async function embedText(text: string): Promise<number[]> {
  const res = await fetch(
    `${API_BASE}/models/${EMBED_MODEL}:embedContent?key=${apiKey()}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: { parts: [{ text }] } }),
    }
  );
  if (!res.ok) {
    throw new Error(`Gemini embedContent failed: ${res.status} ${await res.text()}`);
  }
  const data = await res.json();
  return data.embedding.values as number[];
}

/** Embed many chunks in batches of 25 (Gemini batch endpoint limit friendly). */
export async function embedBatch(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  const BATCH = 25;
  for (let i = 0; i < texts.length; i += BATCH) {
    const slice = texts.slice(i, i + BATCH);
    const res = await fetch(
      `${API_BASE}/models/${EMBED_MODEL}:batchEmbedContents?key=${apiKey()}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requests: slice.map((t) => ({
            model: `models/${EMBED_MODEL}`,
            content: { parts: [{ text: t }] },
          })),
        }),
      }
    );
    if (!res.ok) {
      throw new Error(`Gemini batchEmbedContents failed: ${res.status} ${await res.text()}`);
    }
    const data = await res.json();
    for (const e of data.embeddings) out.push(e.values as number[]);
  }
  return out;
}

/** Generate a grounded answer from the retrieved context chunks. */
export async function generateAnswer(question: string, contextChunks: string[]): Promise<string> {
  const context = contextChunks
    .map((c, i) => `[Source ${i + 1}]\n${c}`)
    .join("\n\n---\n\n");

  const prompt = `You are DocChat AI, a helpful assistant that answers questions about a PDF document.

RULES:
- Answer ONLY from the document context below. Do not use outside knowledge.
- If the answer is not in the context, say clearly that the document does not contain this information.
- Answer in the same language as the user's question (English or Hindi/Hinglish).
- Be clear and structured. Use short paragraphs or bullet points when helpful.

DOCUMENT CONTEXT:
${context}

USER QUESTION:
${question}

ANSWER:`;

  const res = await fetch(
    `${API_BASE}/models/${CHAT_MODEL}:generateContent?key=${apiKey()}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Gemini generateContent failed: ${res.status} ${await res.text()}`);
  }
  const data = await res.json();
  const text =
    data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  return text.trim() || "The document does not contain this information.";
}
