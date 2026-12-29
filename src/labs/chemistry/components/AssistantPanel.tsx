import React, { useRef, useState } from "react";
import { Bot, Send, Sparkles, WifiOff, AlertTriangle } from "lucide-react";
import { askChemistryAssistant } from "../ai/chemistryInstructor";
import { useChemistryStore } from "../store/useChemistryStore";

interface TutorMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: "gemini" | "offline";
}

const QUICK_PROMPTS = [
  "What should I do next?",
  "Why does the pink disappear when I swirl?",
  "Equivalence point vs endpoint?",
  "How do I calculate M₁V₁ = M₂V₂?",
  "Check my lab mistakes.",
];

export const AssistantPanel: React.FC = () => {
  const state = useChemistryStore();
  const [messages, setMessages] = useState<TutorMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hello! I am your Chemistry Lab Assistant for Acid–Base Titration (HCl vs 0.10 M NaOH). Ask me about apparatus technique, phenolphthalein colour changes, meniscus readings, or stoichiometry calculations.",
      source: "offline",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sourceNote, setSourceNote] = useState(
    "Offline Chemistry Instructor ready (uses /api/tutor automatically when configured)."
  );
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const handleAsk = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: trimmed },
    ]);
    setInput("");
    setLoading(true);

    const res = await askChemistryAssistant(trimmed, useChemistryStore.getState());
    if (res.reason) setSourceNote(res.reason);

    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: res.reply,
        source: res.source,
      },
    ]);
    setLoading(false);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 30);
  };

  const recentIssues = state.diagnostics
    .filter((d) => d.severity === "error" || d.severity === "warning")
    .slice(0, 4);

  return (
    <div className="chem-panel-stack">
      {/* Live Diagnostics Log */}
      {recentIssues.length > 0 && (
        <section className="chem-card chem-diag-card">
          <h4 className="chem-card-title">
            <AlertTriangle size={14} className="text-amber" /> Recent Feedback &amp;
            Diagnostics
          </h4>
          <div className="chem-diag-list">
            {recentIssues.map((d) => (
              <div key={d.id} className={`chem-diag-item is-${d.severity}`}>
                <strong>{d.title}</strong>
                <p>{d.message}</p>
                <span className="chem-diag-tip">Tip: {d.tip}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Contextual Chemistry Tutor Chat */}
      <section className="chem-card chem-chat-card">
        <div className="chem-chat-status">
          <WifiOff size={12} />
          <span>{sourceNote}</span>
        </div>

        <div className="chem-quick-chips">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="chem-chip-btn"
              onClick={() => void handleAsk(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="chem-chat-messages" aria-live="polite">
          {messages.map((m) => (
            <div key={m.id} className={`chem-msg is-${m.role}`}>
              <div className="chem-msg-meta">
                {m.role === "assistant" ? (
                  <>
                    {m.source === "gemini" ? (
                      <Sparkles size={11} />
                    ) : (
                      <Bot size={11} />
                    )}
                    <span>
                      {m.source === "gemini" ? "Gemini Tutor" : "Chemistry Instructor"}
                    </span>
                  </>
                ) : (
                  <span>You</span>
                )}
              </div>
              <div className="chem-msg-text">{m.text}</div>
            </div>
          ))}
          {loading && (
            <div className="chem-msg is-assistant">
              <div className="chem-msg-text">Analyzing titration state...</div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          className="chem-chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            void handleAsk(input);
          }}
        >
          <input
            type="text"
            placeholder="Ask about titration, pH, endpoint, or M₁V₁ = M₂V₂..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button
            type="submit"
            className="chem-btn chem-btn-primary"
            disabled={loading || !input.trim()}
            aria-label="Send question"
          >
            <Send size={14} />
          </button>
        </form>
      </section>
    </div>
  );
};
