import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  Copy,
  Mic,
  MicOff,
  Send,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import type { SimulatorHandle, SimulatorState } from "../adapter/types";
import { useLabStore } from "../store/useLabStore";
import { runLocalInstructor } from "../ai/localInstructor";
import { useVoiceAssistant } from "../ai/useVoiceAssistant";
import {
  checkTutorHealth,
  getStatusLabel,
  streamTutorRequest,
  type TutorConnectionStatus,
} from "../../ai/tutorClient";
import { TutorMessageContent } from "../../ai/TutorMessageContent";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: "gemini" | "offline";
}

interface AiTutorTabProps {
  simulatorState: SimulatorState | null;
  simulatorRef: React.RefObject<SimulatorHandle | null>;
  queuedPrompt: string | null;
  onClearQueuedPrompt: () => void;
  onVerify: () => SimulatorState | undefined;
}

const WELCOME_MSG: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "Ask me anything about **Experiment 1A** (`Y = AB' + CD'`), wiring your `7404`/`7408`/`7432` ICs, K-maps, or debugging what's on your board right now. English, Hindi, Kannada, or Hinglish all work!",
  source: "offline",
};

const SUGGESTED_QUESTIONS = [
  "What should I do next?",
  "Why is this not working?",
  "Explain 7404, 7408 & 7432 like I am a beginner",
  "Check my circuit.",
  "Explain the K-map.",
];

export function AiTutorTab({
  simulatorState,
  simulatorRef,
  queuedPrompt,
  onClearQueuedPrompt,
  onVerify,
}: AiTutorTabProps) {
  const { mode, currentStep, setActiveTab, nextStep, prevStep } = useLabStore();
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MSG]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<TutorConnectionStatus>("offline");
  const [statusNote, setStatusNote] = useState<string>(
    "Checking Gemini AI connection..."
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void checkTutorHealth().then((h) => {
      if (!active) return;
      setStatus(h.status);
      setStatusNote(h.note);
    });
    return () => {
      active = false;
    };
  }, []);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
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
      // Ignore clipboard permission errors
    }
  }, []);

  const handleClear = useCallback(() => {
    stopGenerating();
    setMessages([WELCOME_MSG]);
  }, [stopGenerating]);

  const handleVoiceCommandOrAsk = useCallback(
    async (text: string) => {
      const normalized = text.toLowerCase().trim().replace(/[.!?]+$/, "");
      let effectiveState = simulatorState;

      if (normalized === "next step") {
        nextStep();
      } else if (normalized === "previous step") {
        prevStep();
      } else if (normalized === "check my circuit") {
        effectiveState = onVerify() ?? simulatorRef.current?.verify() ?? simulatorState;
      } else if (normalized === "show truth table") {
        setActiveTab("observations");
      } else if (normalized === "start viva" || normalized === "start my viva") {
        setActiveTab("viva");
      }

      const historySnapshot = messagesRef.current
        .filter((m) => m.id !== "welcome")
        .map((m) => ({ role: m.role, text: m.text }));

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text,
      };
      const assistantId = `a-${Date.now() + 1}`;
      setMessages((prev) => [
        ...prev,
        userMsg,
        { id: assistantId, role: "assistant", text: "", source: "gemini" },
      ]);
      setLoading(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const result = await streamTutorRequest({
        question: text,
        context: {
          subjectId: "ddco",
          experimentId: "ddco-exp-01",
          mode,
          currentStep,
          simulatorState: effectiveState,
        },
        history: historySnapshot,
        signal: controller.signal,
        onDelta: (_chunk, accumulated) => {
          setStatus("online");
          setStatusNote("");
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
            m.id === assistantId
              ? {
                  ...m,
                  text: m.text || "*(Generation stopped)*",
                }
              : m
          )
        );
        return "";
      }

      if (result.source === "gemini" && result.reply) {
        setStatus("online");
        setStatusNote("");
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: result.reply, source: "gemini" } : m
          )
        );
        return result.reply;
      }

      setStatus(result.status);
      setStatusNote(result.reason || "Offline guidance active.");
      const fallbackReply = runLocalInstructor(text, {
        mode,
        currentStep,
        simulatorState: effectiveState,
      });
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, text: fallbackReply, source: "offline" }
            : m
        )
      );
      return fallbackReply;
    },
    [currentStep, mode, nextStep, onVerify, prevStep, setActiveTab, simulatorRef, simulatorState]
  );

  const voice = useVoiceAssistant((transcript) => {
    void sendAndSpeak(transcript);
  });

  const sendAndSpeak = useCallback(
    async (text: string) => {
      const reply = await handleVoiceCommandOrAsk(text);
      if (reply) voice.speak(reply);
    },
    [handleVoiceCommandOrAsk, voice]
  );

  useEffect(() => {
    if (queuedPrompt) {
      void sendAndSpeak(queuedPrompt);
      onClearQueuedPrompt();
    }
  }, [queuedPrompt, onClearQueuedPrompt, sendAndSpeak]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setInput("");
    void sendAndSpeak(trimmed);
  };

  return (
    <div className="tab-pane tutor-pane">
      {/* Mode / Status Banner */}
      <div className={`tutor-status-bar ${status === "online" ? "is-online" : "is-offline"}`}>
        <div className="tutor-status-left">
          {status === "online" ? (
            <Sparkles size={14} />
          ) : status === "rate_limit" || status === "error" ? (
            <AlertTriangle size={14} />
          ) : (
            <WifiOff size={14} />
          )}
          <span>{getStatusLabel(status)}</span>
        </div>
        <div className="tutor-voice-controls">
          <button
            type="button"
            className="icon-btn-xs"
            onClick={handleClear}
            title="Clear conversation"
            aria-label="Clear conversation"
          >
            <Trash2 size={13} />
          </button>
          {voice.isSpeaking && (
            <button
              type="button"
              className="icon-btn-xs"
              onClick={voice.stopSpeaking}
              title="Stop speaking"
            >
              <Square size={13} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn-xs"
            onClick={voice.toggleMute}
            title={voice.muted ? "Unmute instructor voice" : "Mute instructor voice"}
          >
            {voice.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
        </div>
      </div>

      {status !== "online" && statusNote && (
        <div className="tutor-offline-note">{statusNote}</div>
      )}

      {/* Suggested Questions */}
      <div className="suggested-questions">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            className="chip-btn"
            disabled={loading}
            onClick={() => void sendAndSpeak(q)}
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Messages */}
      <div className="chat-scroll-area">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`chat-bubble ${m.role === "user" ? "is-user" : "is-assistant"}`}
          >
            <div className="chat-bubble-meta" style={{ justifyContent: "space-between" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                {m.role === "assistant" ? (
                  <>
                    <Bot size={13} />
                    <span>
                      LabVerse Tutor {m.source === "offline" ? "(Offline)" : "(Gemini)"}
                    </span>
                  </>
                ) : (
                  <span>You</span>
                )}
              </span>
              {m.role === "assistant" && m.text && (
                <button
                  type="button"
                  className="icon-btn-xs"
                  style={{ width: 20, height: 20, border: "none", background: "transparent" }}
                  onClick={() => void handleCopy(m.id, m.text)}
                  title="Copy response"
                  aria-label="Copy response"
                >
                  {copiedId === m.id ? <Check size={11} /> : <Copy size={11} />}
                </button>
              )}
            </div>
            <div className="chat-bubble-text">
              {m.role === "assistant" ? (
                m.text ? (
                  <TutorMessageContent text={m.text} />
                ) : (
                  <span className="muted-text">Analyzing live circuit…</span>
                )
              ) : (
                m.text
              )}
            </div>
          </div>
        ))}
        <div ref={listEndRef} />
      </div>

      {voice.voiceError && <div className="voice-error-bar">{voice.voiceError}</div>}

      {/* Input + Mic + Stop/Send Bar */}
      <form className="tutor-input-bar" onSubmit={handleSubmit}>
        <button
          type="button"
          className={`mic-btn ${voice.isListening ? "is-listening" : ""}`}
          onClick={voice.toggleListening}
          title={
            voice.sttSupported
              ? voice.isListening
                ? "Stop listening"
                : "Speak to instructor"
              : "Speech recognition unsupported in this browser"
          }
        >
          {voice.isListening ? <MicOff size={16} /> : <Mic size={16} />}
        </button>
        <input
          type="text"
          className="tutor-text-input"
          placeholder="Ask in English, Hindi, Kannada or Hinglish…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        {loading ? (
          <button
            type="button"
            className="btn-secondary btn-send"
            onClick={stopGenerating}
            title="Stop generating"
            aria-label="Stop generating"
          >
            <Square size={14} />
          </button>
        ) : (
          <button
            type="submit"
            className="btn-primary btn-send"
            disabled={!input.trim()}
            aria-label="Send question"
          >
            <Send size={15} />
          </button>
        )}
      </form>
    </div>
  );
}
