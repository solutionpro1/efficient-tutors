import { useState, useRef, useEffect } from "react";
import { Sparkles, X, Send, Bot } from "lucide-react";
import { useAuth } from "../lib/AuthContext";

const QUICK_PROMPTS = [
  "How do I enroll in a course?",
  "How do I join a live class?",
  "Explain quadratic equations simply",
  "Give me WAEC study tips",
];

function cleanFormatting(text) {
  return String(text || "")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1/$2")
    .replace(/\\sqrt\{([^}]+)\}/g, "√($1)")
    .replace(/\$/g, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/^\s*\*\s+/gm, "• ")
    .replace(/\*/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .trim();
}

function getFallbackReply(text) {
  const q = text.toLowerCase();
  if (q.includes("name") || q.includes("who are you")) {
    return "I'm the Efficient Tutors Study Assistant! I'm here to help you with Math, English, Science, WAEC/JAMB prep, and navigating your portal.";
  }
  if (q.includes("enroll") || q.includes("course") || q.includes("program")) {
    return "To enroll, log in to your Dashboard, open Programs & Classes to join an Exam Program or General Class immediately, or open 1-on-1 Plan to build a custom tutoring schedule.";
  }
  if (q.includes("live") || q.includes("class") || q.includes("video") || q.includes("meet")) {
    return "Go to Dashboard > Live Classes. When your tutor launches a session, click Join Google Meet Now from your Dashboard banner or Live Classes page.";
  }
  if (q.includes("chat") || q.includes("tutor") || q.includes("message")) {
    return "Open Dashboard > Chat, pick your 1-on-1 or class channel on the left, and send your question directly to your tutor.";
  }
  return "I hit a brief connection hiccup—please send your question again in a few seconds!";
}

export default function StudyAssistant() {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hi! I'm the Efficient Tutors Study Assistant. Ask me a study question or how to use the portal.",
    },
  ]);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  async function sendMessage(textToSend) {
    const clean = (textToSend ?? input).trim();
    if (!clean || thinking) return;

    const currentHistory = [...messages];
    setMessages((prev) => [...prev, { role: "user", text: clean }]);
    setInput("");
    setThinking(true);

    try {
      const res = await fetch("/api/study-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          userName: profile?.full_name || "Guest",
          history: currentHistory,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.reply) {
        throw new Error(data.error || "Assistant unavailable");
      }

      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: cleanFormatting(data.reply) },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: getFallbackReply(clean) },
      ]);
    } finally {
      setThinking(false);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 print:hidden">
      {open ? (
        <div className="w-[calc(100vw-2rem)] max-w-[380px] h-[min(500px,74vh)] bg-white rounded-3xl border border-navy/15 shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 bg-navy text-cream flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gold/20 text-gold flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white leading-none">
                  AI Study Assistant
                </h3>
                <span className="text-[11px] text-cream/70">
                  Efficient Tutors Guide
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-cream"
              aria-label="Close assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-cream/40">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-navy text-cream rounded-br-sm"
                      : "bg-white text-navy border border-navy/10 rounded-bl-sm"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {thinking && (
              <div className="text-xs text-navy/60 italic px-1">Thinking...</div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick Prompts */}
          <div className="px-3 py-2 bg-white border-t border-navy/5 flex gap-1.5 overflow-x-auto">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-cream text-navy text-[11px] font-semibold border border-navy/10 hover:border-gold transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-navy/10 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a study or portal question..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-navy/15 text-xs sm:text-sm focus:outline-none focus:border-gold"
            />
            <button
              type="submit"
              disabled={thinking}
              className="p-2.5 rounded-xl bg-navy text-gold hover:bg-navy-light transition-colors disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Study Assistant"
          title="Study Assistant"
          className="inline-flex items-center justify-center gap-2 w-12 h-12 sm:w-auto sm:h-auto sm:px-5 sm:py-3.5 rounded-full bg-navy text-cream font-bold text-sm shadow-xl hover:bg-navy-light transition-all border border-gold/40"
        >
          <Sparkles className="w-5 h-5 sm:w-4 sm:h-4 text-gold" />
          <span className="hidden sm:inline">Study Assistant</span>
        </button>
      )}
    </div>
  );
}