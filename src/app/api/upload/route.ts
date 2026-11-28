import { NextRequest, NextResponse } from "next/server";
import { getDocumentProxy, extractText } from "unpdf";
import { embedBatch } from "@/lib/gemini";
import { chunkText, store } from "@/lib/rag";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_CHUNKS = 120; // safety cap for very large PDFs on the free tier

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    const sessionId = (form.get("sessionId") as string) || "default";

    if (!file) {
      return NextResponse.json({ error: "No PDF file received." }, { status: 400 });
    }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json({ error: "Please upload a PDF file." }, { status: 400 });
    }
    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "PDF is too large (max 15 MB)." }, { status: 400 });
    }

    // 1) Extract raw text from the PDF
    const buffer = new Uint8Array(await file.arrayBuffer());
    const pdf = await getDocumentProxy(buffer);
    const { text, totalPages } = await extractText(pdf, { mergePages: true });
    const fullText = Array.isArray(text) ? text.join("\n") : text;

    if (!fullText || fullText.trim().length < 50) {
      return NextResponse.json(
        { error: "Could not read text from this PDF. It may be a scanned image PDF." },
        { status: 422 }
      );
    }

    // 2) Chunk the text  3) Embed every chunk with Gemini
    let chunks = chunkText(fullText);
    const truncated = chunks.length > MAX_CHUNKS;
    if (truncated) chunks = chunks.slice(0, MAX_CHUNKS);
    const embeddings = await embedBatch(chunks);

    // 4) Store chunks + vectors for this session
    store.set(sessionId, {
      name: file.name,
      pages: totalPages,
      chunks: chunks.map((t, i) => ({ text: t, embedding: embeddings[i] })),
      createdAt: Date.now(),
    });

    return NextResponse.json({
      ok: true,
      name: file.name,
      pages: totalPages,
      chunks: chunks.length,
      characters: fullText.length,
      truncated,
    });
  } catch (err) {
    console.error("upload error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed." },
      { status: 500 }
    );
  }
}
