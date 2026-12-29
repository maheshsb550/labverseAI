import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
  VolumeX,
  WifiOff,
  Sparkles,
} from "lucide-react";
import type { SimulatorHandle, SimulatorState } from "../adapter/types";
import { useLabStore } from "../store/useLabStore";
import { runLocalInstructor } from "../ai/localInstructor";
import { useVoiceAssistant } from "../ai/useVoiceAssistant";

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

const SUGGESTED_QUESTIONS = [
  "What should I do next?",
  "Explain this IC.",
  "Why is my output incorrect?",
  "Check my circuit.",
  "Explain the K-map.",
  "Start my viva.",
];

export function AiTutorTab({
  simulatorState,
  simulatorRef,
  queuedPrompt,
  onClearQueuedPrompt,
  onVerify,
}: AiTutorTabProps) {
  const { mode, currentStep, setActiveTab, nextStep, prevStep } = useLabStore();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hello! I am your DDCO Lab Instructor for Experiment 1A (Y = AB' + CD'). Ask me about K-map simplification, IC 7404/7408/7432 wiring, or click a quick question below.",
      source: "offline",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(true);
  const [offlineReason, setOfflineReason] = useState<string>(
    "Local rule-based instructor active (connect GEMINI_API_KEY on server for Gemini AI)."
  );

  const listEndRef = useRef<HTMLDivElement | null>(null);

  const handleVoiceCommandOrAsk = useCallback(
    async (text: string) => {
      const normalized = text.toLowerCase().trim().replace(/[.!?]+$/, "");
      let effectiveState = simulatorState;

      // Voice / text quick navigation commands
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

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text,
      };
      setMessages((prev) => [...prev, userMsg]);
      setLoading(true);

      let replyText = "";
      let source: "gemini" | "offline" = "offline";

      try {
        const res = await fetch("/api/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: text,
            context: {
              subjectId: "ddco",
              experimentId: "ddco-exp-01",
              mode,
              currentStep,
              simulatorState: effectiveState,
            },
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            offlineFallback?: boolean;
            reply?: string;
            reason?: string;
          };
          if (!data.offlineFallback && data.reply) {
            replyText = data.reply;
            source = "gemini";
            setIsOfflineMode(false);
            setOfflineReason("");
          } else if (data.reason) {
            setIsOfflineMode(true);
            setOfflineReason(data.reason);
          }
        }
      } catch {
        setIsOfflineMode(true);
        setOfflineReason("Server endpoint unreachable — using local rule-based instructor.");
      }

      if (!replyText) {
        replyText = runLocalInstructor(text, {
          mode,
          currentStep,
          simulatorState: effectiveState,
        });
        source = "offline";
      }

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: replyText,
        source,
      };
      setMessages((prev) => [...prev, botMsg]);
      setLoading(false);
      return replyText;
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
      <div className={`tutor-status-bar ${isOfflineMode ? "is-offline" : "is-online"}`}>
        <div className="tutor-status-left">
          {isOfflineMode ? <WifiOff size={14} /> : <Sparkles size={14} />}
          <span>
            {isOfflineMode ? "Offline Guidance Mode" : "Gemini AI Connected"}
          </span>
        </div>
        <div className="tutor-voice-controls">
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

      {isOfflineMode && offlineReason && (
        <div className="tutor-offline-note">{offlineReason}</div>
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
            <div className="chat-bubble-meta">
              {m.role === "assistant" ? (
                <>
                  <Bot size={13} />
                  <span>
                    LabVerse Instructor{" "}
                    {m.source === "offline" ? "(Offline)" : "(Gemini)"}
                  </span>
                </>
              ) : (
                <span>You</span>
              )}
            </div>
            <div className="chat-bubble-text">{m.text}</div>
          </div>
        ))}
        {loading && (
          <div className="chat-bubble is-assistant">
            <div className="chat-bubble-text muted-text">Analyzing circuit state…</div>
          </div>
        )}
        <div ref={listEndRef} />
      </div>

      {voice.voiceError && <div className="voice-error-bar">{voice.voiceError}</div>}

      {/* Input + Mic Bar */}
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
          placeholder="Ask about wiring, LEDs, K-map, or ICs…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          type="submit"
          className="btn-primary btn-send"
          disabled={!input.trim() || loading}
          aria-label="Send question"
        >
          <Send size={15} />
        </button>
      </form>
    </div>
  );
}
