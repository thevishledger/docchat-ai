import { NextRequest, NextResponse } from "next/server";
import { embedText, generateAnswer } from "@/lib/gemini";
import { searchChunks, store } from "@/lib/rag";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const { sessionId = "default", question } = await req.json();

    if (!question || typeof question !== "string" || !question.trim()) {
      return NextResponse.json({ error: "Question is required." }, { status: 400 });
    }
    const doc = store.get(sessionId);
    if (!doc) {
      return NextResponse.json(
        { error: "No PDF uploaded yet. Please upload a PDF first." },
        { status: 404 }
      );
    }

    // 1) Embed the question  2) Retrieve the most relevant chunks
    const qEmbedding = await embedText(question);
    const top = searchChunks(doc, qEmbedding, 4);

    // 3) Ask Gemini to answer ONLY from those chunks
    const answer = await generateAnswer(
      question,
      top.map((c) => c.text)
    );

    return NextResponse.json({
      answer,
      sources: top.map((c) => (c.text.length > 220 ? c.text.slice(0, 220) + "…" : c.text)),
    });
  } catch (err) {
    console.error("chat error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Chat failed." },
      { status: 500 }
    );
  }
}
