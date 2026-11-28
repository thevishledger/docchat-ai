# DocChat AI — Chat with any PDF

Upload a PDF and ask questions about it. The answers come **only from your document** — not from the internet and not from the model's imagination.

**Live Demo:** _add your Vercel link here after deploying_

![DocChat AI screenshot](docs/screenshot.png)

## How it works (RAG pipeline)

```
PDF upload ──► Text extraction ──► Chunking (~1000 chars, 150 overlap)
                                          │
                                          ▼
                              Gemini Embeddings (text-embedding-004)
                                          │
                                          ▼
                        Vector store (in-memory, per session)
                                          │
User question ──► Embed question ──► Cosine similarity search (top 4 chunks)
                                          │
                                          ▼
                     Gemini 2.0 Flash answers ONLY from those chunks
                                          │
                                          ▼
                              Answer + "View sources"
```

This is the **RAG (Retrieval-Augmented Generation)** pattern:

1. **Extract** — `unpdf` pulls raw text out of the uploaded PDF on the server.
2. **Chunk** — the text is split into overlapping chunks so no meaning is lost at the borders.
3. **Embed** — every chunk is converted into a vector (list of numbers that captures meaning) with Google's `text-embedding-004` model.
4. **Retrieve** — the user's question is embedded too, and cosine similarity finds the 4 chunks closest in meaning.
5. **Generate** — Gemini receives only those chunks plus the question, with a strict instruction to answer from the document alone and to reply in the user's language (English/Hindi).

## Tech stack

- **Next.js 14** (App Router) + **TypeScript**
- **Tailwind CSS 3** for the UI
- **Google Gemini** — `gemini-2.0-flash` for answers, `text-embedding-004` for embeddings (REST API, no SDK)
- **unpdf** for PDF text extraction
- In-memory vector store (the retrieval layer is isolated in `src/lib/rag.ts`, ready to swap with Pinecone / Supabase / MongoDB Atlas Vector Search)

## Run it locally

```bash
# 1. Install
npm install

# 2. Add your free Gemini API key (https://aistudio.google.com/app/apikey)
cp .env.example .env.local
# edit .env.local and paste your key

# 3. Start
npm run dev
# open http://localhost:3000
```

## Project structure

```
src/
  app/
    page.tsx            -> upload + chat UI (client)
    api/upload/route.ts -> PDF -> text -> chunks -> embeddings -> store
    api/chat/route.ts   -> question -> retrieve top chunks -> grounded answer
  lib/
    gemini.ts           -> Gemini REST calls (embed + generate)
    rag.ts              -> chunking, cosine similarity, session store
```

## What I learned building this

- Why a plain LLM call is not enough for document Q&A, and how RAG fixes hallucination by grounding answers in retrieved context.
- Embeddings and cosine similarity — searching by *meaning* instead of keywords.
- Chunk size/overlap trade-offs, and why answers must show their sources.
- Keeping API keys server-side with Next.js route handlers.

## Limitations & next steps

- The vector store is in-memory, so documents reset when the server restarts. Next step: persist vectors in MongoDB Atlas Vector Search or Supabase.
- Scanned/image PDFs need OCR (planned).
- Large PDFs are capped at 120 chunks on the free tier.

---

Built by **Vishesh Srivastava** — MERN Stack Developer (Fresher, B.Tech CSE 2026)
