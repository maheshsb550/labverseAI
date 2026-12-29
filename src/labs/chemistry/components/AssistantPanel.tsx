import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  Send,
  Sparkles,
  Square,
  Trash2,
  WifiOff,
} from "lucide-react";
import { runLocalChemistryInstructor } from "../ai/chemistryInstructor";
import { calculateTitrationState } from "../engine/chemistryEngine";
import { CHEMISTRY_EXPERIMENT, guidanceSteps } from "../data/experimentData";
import {
  computeCompletedStepIds,
  computeCurrentStepId,
  getBuretteReadingMl,
  useChemistryStore,
} from "../store/useChemistryStore";
import {
  checkTutorHealth,
  getStatusLabel,
  streamTutorRequest,
  type TutorConnectionStatus,
} from "../../../ai/tutorClient";
import { TutorMessageContent } from "../../../ai/TutorMessageContent";

interface TutorMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: "gemini" | "offline";
}

const WELCOME_MSG: TutorMessage = {
  id: "welcome",
  role: "assistant",
  text: "Ask me anything about **Acid–Base Titration** (HCl vs 0.10 M NaOH), meniscus reading, phenolphthalein colour changes, or `M₁V₁ = M₂V₂`. English, Hindi, Kannada, or Hinglish all work!",
  source: "offline",
};

const QUICK_PROMPTS = [
  "What should I do next?",
  "Why is phenolphthalein turning pink?",
  "Equivalence point vs endpoint?",
  "How do I calculate M₁V₁ = M₂V₂?",
  "Check my lab mistakes.",
];

export const AssistantPanel: React.FC = () => {
  const state = useChemistryStore();
  const [messages, setMessages] = useState<TutorMessage[]>([WELCOME_MSG]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<TutorConnectionStatus>("offline");
  const [sourceNote, setSourceNote] = useState(
    "Checking Gemini AI connection..."
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void checkTutorHealth().then((h) => {
      if (!active) return;
      setStatus(h.status);
      setSourceNote(h.note);
    });
    return () => {
      active = false;
    };
  }, []);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<TutorMessage[]>(messages);
  messagesRef.current = messages;

  const stopGenerating = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  }, []);

  const handleCopy = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1400);
    } catch {
      // Ignore clipboard errors
    }
  }, []);

  const handleAsk = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const latest = useChemistryStore.getState();
    const calc = calculateTitrationState({
      acidVolumeMl: latest.flaskAcidVolumeMl,
      acidMolarity: latest.hiddenAcidMolarity,
      baseAddedMl: latest.flaskNaohAddedMl,
      baseMolarity: latest.naohMolarity,
      extraWaterMl: latest.flaskWaterVolumeMl,
      indicatorDrops: latest.flaskIndicatorDrops,
    });
    const completed = computeCompletedStepIds(latest);

    const historySnapshot = messagesRef.current
      .filter((m) => m.id !== "welcome")
      .map((m) => ({ role: m.role, text: m.text }));

    const assistantId = `a-${Date.now() + 1}`;
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: trimmed },
      { id: assistantId, role: "assistant", text: "", source: "gemini" },
    ]);
    setInput("");
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const result = await streamTutorRequest({
      question: trimmed,
      context: {
        subjectId: "chemistry",
        experimentId: "acid-base-titration",
        experimentTitle: CHEMISTRY_EXPERIMENT.title,
        equation: CHEMISTRY_EXPERIMENT.equation,
        mode: latest.mode,
        currentStep: computeCurrentStepId(completed),
        completedSteps: `${completed.length}/${guidanceSteps.length}`,
        buretteMounted: latest.buretteMounted,
        buretteReadingMl: getBuretteReadingMl(latest),
        flaskAcidVolumeMl: latest.flaskAcidVolumeMl,
        flaskNaohAddedMl: latest.flaskNaohAddedMl,
        flaskIndicatorDrops: latest.flaskIndicatorDrops,
        flaskOnTile: latest.flaskOnTile,
        stopcock: latest.stopcock,
        currentPH: calc.pH,
        colourPhase: calc.colourPhase,
        isEndpointReached: calc.isEndpointReached,
        isOvershot: calc.isOvershot,
        trialsCount: latest.trials.length,
        recentDiagnostics: latest.diagnostics.slice(0, 4).map((d) => ({
          code: d.code,
          title: d.title,
          message: d.message,
        })),
      },
      history: historySnapshot,
      signal: controller.signal,
      onDelta: (_chunk, accumulated) => {
        setStatus("online");
        setSourceNote("");
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: accumulated, source: "gemini" } : m
          )
        );
      },
    });

    abortRef.current = null;
    setLoading(false);

    if (result.aborted) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, text: m.text || "*(Generation stopped)*" } : m
        )
      );
      return;
    }

    if (result.source === "gemini" && result.reply) {
      setStatus("online");
      setSourceNote("");
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, text: result.reply, source: "gemini" } : m
        )
      );
    } else {
      setStatus(result.status);
      setSourceNote(result.reason || "Offline guidance active.");
      const fallback = runLocalChemistryInstructor(trimmed, latest);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, text: fallback, source: "offline" } : m
        )
      );
    }

    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 30);
  };

  const recentIssues = state.diagnostics
    .filter((d) => d.severity === "error" || d.severity === "warning")
    .slice(0, 4);

  return (
    <div className="chem-panel-stack">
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

      <section className="chem-card chem-chat-card">
        <div
          className="chem-chat-status"
          style={{ justifyContent: "space-between", alignItems: "center" }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            {status === "online" ? (
              <Sparkles size={12} />
            ) : status === "rate_limit" || status === "error" ? (
              <AlertTriangle size={12} />
            ) : (
              <WifiOff size={12} />
            )}
            <strong>{getStatusLabel(status)}</strong>
            {status !== "online" && sourceNote ? ` — ${sourceNote}` : ""}
          </span>
          <button
            type="button"
            className="chem-chip-btn"
            onClick={() => {
              stopGenerating();
              setMessages([WELCOME_MSG]);
            }}
            title="Clear conversation"
            aria-label="Clear conversation"
          >
            <Trash2 size={11} />
          </button>
        </div>

        <div className="chem-quick-chips">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="chem-chip-btn"
              disabled={loading}
              onClick={() => void handleAsk(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="chem-chat-messages" aria-live="polite">
          {messages.map((m) => (
            <div key={m.id} className={`chem-msg is-${m.role}`}>
              <div
                className="chem-msg-meta"
                style={{ justifyContent: "space-between", width: "100%" }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  {m.role === "assistant" ? (
                    <>
                      {m.source === "gemini" ? <Sparkles size={11} /> : <Bot size={11} />}
                      <span>
                        {m.source === "gemini" ? "Gemini Tutor" : "Chemistry Instructor"}
                      </span>
                    </>
                  ) : (
                    <span>You</span>
                  )}
                </span>
                {m.role === "assistant" && m.text && (
                  <button
                    type="button"
                    style={{ border: "none", background: "transparent", cursor: "pointer", padding: 2 }}
                    onClick={() => void handleCopy(m.id, m.text)}
                    title="Copy response"
                    aria-label="Copy response"
                  >
                    {copiedId === m.id ? <Check size={11} /> : <Copy size={11} />}
                  </button>
                )}
              </div>
              <div className="chem-msg-text">
                {m.role === "assistant" ? (
                  m.text ? (
                    <TutorMessageContent text={m.text} />
                  ) : (
                    <span>Analyzing titration state…</span>
                  )
                ) : (
                  m.text
                )}
              </div>
            </div>
          ))}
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
            placeholder="Ask in English, Hindi, Kannada or Hinglish..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          {loading ? (
            <button
              type="button"
              className="chem-btn"
              onClick={stopGenerating}
              title="Stop generating"
              aria-label="Stop generating"
            >
              <Square size={13} />
            </button>
          ) : (
            <button
              type="submit"
              className="chem-btn chem-btn-primary"
              disabled={!input.trim()}
              aria-label="Send question"
            >
              <Send size={14} />
            </button>
          )}
        </form>
      </section>
    </div>
  );
};
