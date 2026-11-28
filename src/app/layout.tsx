import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocChat AI — Chat with any PDF",
  description:
    "Upload a PDF and ask questions. Answers come only from your document, powered by a RAG pipeline with Google Gemini.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
