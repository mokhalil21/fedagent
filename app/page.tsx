"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Citation = { uri: string };
type Message =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; citations: Citation[] };

const PART_OPTIONS = [
  { label: "All regulations", value: "" },
  { label: "General Industry (1910)", value: "1910" },
  { label: "Construction (1926)", value: "1926" },
  { label: "Shipyard (1915)", value: "1915" },
  { label: "Marine Terminals (1917)", value: "1917" },
  { label: "Longshoring (1918)", value: "1918" },
  { label: "Agriculture (1928)", value: "1928" },
];

const CONTENT_OPTIONS = [
  { label: "Sections + Appendices", value: "" },
  { label: "Sections only", value: "section" },
  { label: "Appendices only", value: "appendix" },
];

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [part, setPart] = useState("");
  const [contentType, setContentType] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send() {
    const query = input.trim();
    if (!query || loading) return;
    setError(null);
    setInput("");
    setMessages((m) => [...m, { role: "user", text: query }]);
    setLoading(true);
    try {
      const r = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, part, contentType }),
      });
      if (!r.ok) {
        const body = await r.text();
        throw new Error(`${r.status}: ${body}`);
      }
      const data = (await r.json()) as {
        answer: string;
        citations: Citation[];
      };
      setMessages((m) => [
        ...m,
        { role: "assistant", text: data.answer, citations: data.citations },
      ]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-neutral-200 bg-white">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">FedRegs AI — OSHA</h1>
            <p className="text-sm text-neutral-600 mt-0.5">
              Natural-language Q&amp;A over 29 CFR Chapter XVII (OSHA workplace
              safety regulations). Answers cite specific sections.
            </p>
          </div>
          <button
            onClick={async () => {
              await fetch("/api/logout", { method: "POST" });
              window.location.href = "/login";
            }}
            className="text-xs text-neutral-500 hover:text-neutral-800 self-start shrink-0"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-6 flex flex-col gap-4">
        {/* Filter bar */}
        <div className="flex flex-wrap gap-3 items-center text-sm">
          <label className="flex items-center gap-2">
            <span className="text-neutral-600">Scope:</span>
            <select
              value={part}
              onChange={(e) => setPart(e.target.value)}
              className="border border-neutral-300 rounded px-2 py-1 bg-white"
            >
              {PART_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-neutral-600">Type:</span>
            <select
              value={contentType}
              onChange={(e) => setContentType(e.target.value)}
              className="border border-neutral-300 rounded px-2 py-1 bg-white"
            >
              {CONTENT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Messages */}
        <div className="flex-1 flex flex-col gap-4">
          {messages.length === 0 && !loading && (
            <div className="text-neutral-500 text-sm mt-6">
              Try: <em>&ldquo;What does OSHA require for fall protection in
              construction?&rdquo;</em>
            </div>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={
                m.role === "user"
                  ? "self-end max-w-[85%] bg-blue-600 text-white rounded-lg px-4 py-2"
                  : "self-start max-w-[92%] bg-white border border-neutral-200 rounded-lg px-4 py-3"
              }
            >
              {m.role === "user" ? (
                <p className="whitespace-pre-wrap">{m.text}</p>
              ) : (
                <>
                  <div className="prose-msg">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {m.text}
                    </ReactMarkdown>
                  </div>
                  {m.citations.length > 0 && (
                    <details className="mt-3 text-xs text-neutral-600">
                      <summary className="cursor-pointer select-none">
                        Sources ({m.citations.length})
                      </summary>
                      <ul className="mt-2 space-y-1 font-mono">
                        {m.citations.map((c, j) => (
                          <li key={j} className="break-all">
                            {c.uri}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </>
              )}
            </div>
          ))}
          {loading && (
            <div className="self-start text-sm text-neutral-500 italic">
              Searching regulations and generating answer…
            </div>
          )}
          {error && (
            <div className="self-stretch text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
              {error}
            </div>
          )}
          <div ref={scrollRef} />
        </div>

        {/* Input */}
        <div className="sticky bottom-0 bg-neutral-50 pt-2">
          <div className="flex gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Ask about OSHA regs…"
              rows={2}
              className="flex-1 border border-neutral-300 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              disabled={loading}
            />
            <button
              onClick={send}
              disabled={loading || !input.trim()}
              className="bg-blue-600 text-white rounded-lg px-4 py-2 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 self-end"
            >
              Send
            </button>
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            Answers typically take 15–25 seconds (Sonnet 4.6 generation).
          </p>
        </div>
      </main>
    </div>
  );
}
