"use client";

import { useEffect, useRef, useState } from "react";

interface Message {
  role: "user" | "ai";
  text: string;
  sources?: string[];
}

interface DocInfo {
  name: string;
  pages: number;
  chunks: number;
}

const SAMPLE_QUESTIONS = [
  "What is this document about?",
  "Summarize this document in simple words",
  "What are the key points of this document?",
  "Is document mein sabse important baat kya hai?",
];

export default function Home() {
  const [sessionId, setSessionId] = useState("");
  const [doc, setDoc] = useState<DocInfo | null>(null);
  const [uploading, setUploading] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let id = localStorage.getItem("docchat-session");
    if (!id) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem("docchat-session", id);
    }
    setSessionId(id);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, asking]);

  async function handleUpload(file: File) {
    setError("");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("sessionId", sessionId);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setDoc({ name: data.name, pages: data.pages, chunks: data.chunks });
      setMessages([
        {
          role: "ai",
          text: `Your PDF "${data.name}" is ready (${data.pages} pages, ${data.chunks} chunks). Ask me anything about it.`,
        },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function ask(q: string) {
    const text = q.trim();
    if (!text || !doc || asking) return;
    setError("");
    setQuestion("");
    setMessages((m) => [...m, { role: "user", text }]);
    setAsking(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, question: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      setMessages((m) => [...m, { role: "ai", text: data.answer, sources: data.sources }]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        { role: "ai", text: "Sorry, something went wrong. Please try again." },
      ]);
      setError(e instanceof Error ? e.message : "Chat failed");
    } finally {
      setAsking(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-4 pb-10">
      {/* Header */}
      <header className="py-8 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900">
          DocChat <span className="text-indigo-600">AI</span>
        </h1>
        <p className="mt-2 text-slate-600">
          Upload any PDF and chat with it. Answers come only from your document —
          powered by a RAG pipeline with Google Gemini.
        </p>
      </header>

      {/* Upload card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label
          htmlFor="pdf"
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/60 px-4 py-8 text-center transition hover:bg-indigo-50"
        >
          <span className="text-4xl">📄</span>
          <span className="mt-2 font-medium text-slate-800">
            {uploading ? "Reading your PDF… please wait" : "Click to upload a PDF"}
          </span>
          <span className="text-sm text-slate-500">Max 15 MB · Text-based PDFs work best</span>
        </label>
        <input
          id="pdf"
          type="file"
          accept="application/pdf"
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleUpload(f);
            e.target.value = "";
          }}
        />
        {doc && (
          <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            ✅ <b>{doc.name}</b> — {doc.pages} pages · {doc.chunks} chunks indexed. Ready to chat.
          </p>
        )}
        {error && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">⚠️ {error}</p>
        )}
      </section>

      {/* Sample questions */}
      {doc && (
        <div className="mt-4 flex flex-wrap gap-2">
          {SAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => ask(q)}
              className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm transition hover:border-indigo-400 hover:text-indigo-700"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Chat */}
      <section className="mt-4 flex-1 space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-[15px] leading-relaxed shadow-sm ${
                m.role === "user"
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-800"
              }`}
            >
              {m.text}
              {m.sources && m.sources.length > 0 && (
                <details className="mt-2 text-xs text-slate-500">
                  <summary className="cursor-pointer font-medium">View sources</summary>
                  <ul className="mt-1 space-y-1">
                    {m.sources.map((s, j) => (
                      <li key={j} className="rounded bg-slate-50 p-2">
                        {s}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </div>
        ))}
        {asking && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-500 shadow-sm">
              Thinking from your document…
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </section>

      {/* Input */}
      <form
        className="sticky bottom-4 mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={doc ? "Ask anything about your PDF…" : "Upload a PDF first…"}
          disabled={!doc || asking}
          className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 shadow-sm outline-none focus:border-indigo-500 disabled:bg-slate-100"
        />
        <button
          type="submit"
          disabled={!doc || asking || !question.trim()}
          className="rounded-xl bg-indigo-600 px-5 py-3 font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-40"
        >
          Ask
        </button>
      </form>

      <footer className="mt-6 text-center text-xs text-slate-400">
        Built with Next.js, TypeScript, LangChain RAG concepts and Google Gemini · By Vishesh Srivastava
      </footer>
    </main>
  );
}
