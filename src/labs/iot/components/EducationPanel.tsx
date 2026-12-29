import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Award,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Code2,
  Copy,
  Crosshair,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Table2,
  Trash2,
  WifiOff,
  XCircle,
} from "lucide-react";
import {
  checkTutorHealth,
  getStatusLabel,
  streamTutorRequest,
  type TutorConnectionStatus,
} from "../../../ai/tutorClient";
import { TutorMessageContent } from "../../../ai/TutorMessageContent";
import type {
  IoTCircuitEvaluation,
  IoTVerificationResult,
  ObservationRow,
  ParsedCodeConfig,
  SerialLogEntry,
  TelemetrySample,
} from "../types";
import {
  IOT_EXPERIMENT,
  IOT_VIVA_QUESTIONS,
  guidanceSteps,
  runIoTLocalInstructor,
} from "../data/experimentData";
import { CodeSerialPanel } from "./CodeSerialPanel";
import { IoTDashboardPanel } from "./IoTDashboardPanel";

export type IoTPanelTab = "guide" | "code" | "dashboard" | "observations" | "tutor";

interface EducationPanelProps {
  mode: "guided" | "practice";
  activeTab: IoTPanelTab;
  onSelectTab: (tab: IoTPanelTab) => void;
  completedStepIds: string[];
  usbPower: boolean;
  simulationRunning: boolean;
  componentsCount: number;
  wiresCount: number;
  codeText: string;
  codeConfig: ParsedCodeConfig;
  evaluation: IoTCircuitEvaluation;
  verification: IoTVerificationResult | null;
  serialLogs: SerialLogEntry[];
  telemetryHistory: TelemetrySample[];
  observations: ObservationRow[];
  vivaScore: number | null;
  onCodeChange: (text: string) => void;
  onUpdateCodeParam: (
    param: "sensorPin" | "ledPin" | "threshold" | "hysteresis" | "intervalMs",
    value: number
  ) => void;
  onRunSim: () => void;
  onStopSim: () => void;
  onResetCode: () => void;
  onClearSerial: () => void;
  onLoadExample: () => void;
  onVerify: () => void;
  onHighlightTerminals: (ids: string[]) => void;
  onRecordObservation: () => void;
  onClearObservations: () => void;
  onSubmitViva: (score: number, total: number) => void;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: "gemini" | "offline";
}

function stepTargetToTerminals(targetId: string, destId?: string): string[] {
  const map: Record<string, string[]> = {
    "iot-3v3": ["ESP:3V3"],
    "iot-gpio34": ["ESP:GPIO34"],
    "iot-gpio23": ["ESP:GPIO23"],
    "iot-gnd": ["ESP:GND1", "ESP:GND2"],
  };
  return [...(map[targetId] ?? []), ...(destId ? map[destId] ?? [] : [])];
}

export const EducationPanel: React.FC<EducationPanelProps> = ({
  mode,
  activeTab,
  onSelectTab,
  completedStepIds,
  usbPower,
  simulationRunning,
  componentsCount,
  wiresCount,
  codeText,
  codeConfig,
  evaluation,
  verification,
  serialLogs,
  telemetryHistory,
  observations,
  vivaScore,
  onCodeChange,
  onUpdateCodeParam,
  onRunSim,
  onStopSim,
  onResetCode,
  onClearSerial,
  onLoadExample,
  onVerify,
  onHighlightTerminals,
  onRecordObservation,
  onClearObservations,
  onSubmitViva,
}) => {
  const [guideSub, setGuideSub] = useState<"procedure" | "theory" | "schematic">("procedure");
  const [vivaAnswers, setVivaAnswers] = useState<Record<string, number>>({});
  const [vivaSubmitted, setVivaSubmitted] = useState(false);

  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [tutorStatus, setTutorStatus] = useState<TutorConnectionStatus>("offline");
  const [tutorNote, setTutorNote] = useState(
    "Checking Gemini AI connection..."
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void checkTutorHealth().then((h) => {
      if (!active) return;
      setTutorStatus(h.status);
      setTutorNote(h.note);
    });
    return () => {
      active = false;
    };
  }, []);
  const abortRef = useRef<AbortController | null>(null);
  const welcomeMsg: ChatMsg = {
    id: "iot-welcome",
    role: "assistant",
    text: "Ask me anything about your **ESP32 Smart Street Light** — wiring `GPIO34`/`GPIO23`, LDR voltage divider math, resistors, or debugging live readings. English, Hindi, Kannada, or Hinglish all work!",
    source: "offline",
  };
  const [messages, setMessages] = useState<ChatMsg[]>([welcomeMsg]);
  const messagesRef = useRef<ChatMsg[]>(messages);
  messagesRef.current = messages;

  const completedSet = new Set(completedStepIds);

  const stopGenerating = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setChatLoading(false);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1400);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleAsk = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || chatLoading) return;

    const historySnapshot = messagesRef.current
      .filter((m) => m.id !== "iot-welcome")
      .map((m) => ({ role: m.role, text: m.text }));

    const assistantId = `a-${Date.now() + 1}`;
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: trimmed },
      { id: assistantId, role: "assistant", text: "", source: "gemini" },
    ]);
    setChatLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const result = await streamTutorRequest({
      question: trimmed,
      context: {
        subjectId: "iot",
        experimentId: "smart-street-light",
        mode,
        usbPower,
        simulationRunning,
        componentsCount,
        wiresCount,
        codeConfig,
        readings: evaluation.readings,
        diagnostics: evaluation.diagnostics,
        completedStepIds,
      },
      history: historySnapshot,
      signal: controller.signal,
      onDelta: (_chunk, accumulated) => {
        setTutorStatus("online");
        setTutorNote("");
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: accumulated, source: "gemini" } : m
          )
        );
      },
    });

    abortRef.current = null;
    setChatLoading(false);

    if (result.aborted) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, text: m.text || "*(Generation stopped)*" } : m
        )
      );
      return;
    }

    if (result.source === "gemini" && result.reply) {
      setTutorStatus("online");
      setTutorNote("");
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, text: result.reply, source: "gemini" } : m
        )
      );
    } else {
      setTutorStatus(result.status);
      setTutorNote(result.reason || "Offline guidance active.");
      const fallback = runIoTLocalInstructor(trimmed, {
        evaluation,
        codeConfig,
        usbPower,
        simulationRunning,
        componentsCount,
        wiresCount,
      });
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, text: fallback, source: "offline" } : m
        )
      );
    }
  };

  const handleSubmitViva = () => {
    const score = IOT_VIVA_QUESTIONS.filter((q) => vivaAnswers[q.id] === q.correctIndex).length;
    setVivaSubmitted(true);
    onSubmitViva(score, IOT_VIVA_QUESTIONS.length);
  };

  const errors = evaluation.diagnostics.filter((d) => d.severity === "error");

  return (
    <aside className="iot-side-panel" aria-label="IoT Educational Assistant">
      <nav className="iot-side-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "guide"}
          className={`iot-side-tab ${activeTab === "guide" ? "is-active" : ""}`}
          onClick={() => onSelectTab("guide")}
        >
          <BookOpen size={14} />
          <span>Guide</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "code"}
          className={`iot-side-tab ${activeTab === "code" ? "is-active" : ""}`}
          onClick={() => onSelectTab("code")}
        >
          <Code2 size={14} />
          <span>Code</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "dashboard"}
          className={`iot-side-tab ${activeTab === "dashboard" ? "is-active" : ""}`}
          onClick={() => onSelectTab("dashboard")}
        >
          <Activity size={14} />
          <span>IoT</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "observations"}
          className={`iot-side-tab ${activeTab === "observations" ? "is-active" : ""}`}
          onClick={() => onSelectTab("observations")}
        >
          <Table2 size={14} />
          <span>Obs/Viva</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "tutor"}
          className={`iot-side-tab ${activeTab === "tutor" ? "is-active" : ""}`}
          onClick={() => onSelectTab("tutor")}
        >
          <Bot size={14} />
          <span>AI</span>
        </button>
      </nav>

      <div className="iot-side-body">
        {/* ================= GUIDE TAB ================= */}
        {activeTab === "guide" && (
          <div className="iot-panel-stack">
            <div className="iot-subpills">
              <button
                type="button"
                className={guideSub === "procedure" ? "is-active" : ""}
                onClick={() => setGuideSub("procedure")}
              >
                Procedure
              </button>
              <button
                type="button"
                className={guideSub === "theory" ? "is-active" : ""}
                onClick={() => setGuideSub("theory")}
              >
                Aim &amp; Theory
              </button>
              <button
                type="button"
                className={guideSub === "schematic" ? "is-active" : ""}
                onClick={() => setGuideSub("schematic")}
              >
                Schematic
              </button>
            </div>

            {guideSub === "procedure" && (
              <>
                {mode === "guided" ? (
                  <div className="iot-card">
                    <div className="iot-card-row">
                      <div>
                        <strong>Reference Example Circuit</strong>
                        <p className="iot-muted">Auto-wire ESP32 + Breadboard to inspect &amp; test.</p>
                      </div>
                      <button
                        type="button"
                        className="iot-btn iot-btn-secondary"
                        onClick={onLoadExample}
                      >
                        <Play size={12} /> Load Example
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="iot-card">
                    <strong>Practice Mode</strong>
                    <p className="iot-muted">
                      Wire the LDR voltage divider (3.3V → LDR → GPIO34 → 10kΩ → GND) and LED output
                      (GPIO23 → 220Ω → LED → GND) independently, then click Verify Circuit.
                    </p>
                  </div>
                )}

                {/* Live Diagnostics Card */}
                {errors.length > 0 && (
                  <div className="iot-diag-box">
                    <div className="iot-diag-head">
                      <AlertCircle size={14} /> Live Mistake Detection ({errors.length})
                    </div>
                    {errors.map((d, idx) => (
                      <div
                        key={`${d.code}-${idx}`}
                        className="iot-diag-item"
                        onMouseEnter={() => {
                          if (d.terminalIds?.length) onHighlightTerminals(d.terminalIds);
                        }}
                        onMouseLeave={() => onHighlightTerminals([])}
                      >
                        <div>{d.message}</div>
                        {d.hint && <small>{d.hint}</small>}
                      </div>
                    ))}
                  </div>
                )}

                {/* Interactive Guidance Checklist */}
                <div className="iot-steps-list">
                  <div className="iot-section-label">
                    Procedure Steps ({completedStepIds.length}/{guidanceSteps.length} verified)
                  </div>
                  {guidanceSteps.map((step, idx) => {
                    const done = completedSet.has(step.id);
                    const hlTerms = stepTargetToTerminals(step.targetId, step.destinationId);
                    return (
                      <div key={step.id} className={`iot-step-row ${done ? "is-done" : ""}`}>
                        <span className="iot-step-icon">
                          {done ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                        </span>
                        <div className="iot-step-content">
                          <div className="iot-step-num">Step {idx + 1}</div>
                          <div className="iot-step-msg">{step.message}</div>
                        </div>
                        {hlTerms.length > 0 && (
                          <button
                            type="button"
                            className="iot-icon-mini"
                            title="Highlight target pins on board"
                            onClick={() => onHighlightTerminals(hlTerms)}
                          >
                            <Crosshair size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {guideSub === "theory" && (
              <div className="iot-card iot-theory-stack">
                <h4>1. Aim</h4>
                <p>{IOT_EXPERIMENT.aim}</p>

                <h4>2. Required Components</h4>
                <ul className="iot-list">
                  {IOT_EXPERIMENT.components.map((c) => (
                    <li key={c.name}>
                      <strong>{c.name}</strong> — {c.spec}
                    </li>
                  ))}
                </ul>

                <h4>3. Theory &amp; Working Principle</h4>
                {IOT_EXPERIMENT.theory.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}

                <h4>4. Voltage Divider &amp; 12-Bit ADC Math</h4>
                <div className="iot-formula-box">
                  <div>Vout = 3.3 × 10000 / (R_LDR + 10000)</div>
                  <div>ADC = round((Vout / 3.3) × 4095)</div>
                </div>
                <table className="iot-mini-table">
                  <thead>
                    <tr>
                      <th>Condition</th>
                      <th>R_LDR</th>
                      <th>Vout</th>
                      <th>ADC</th>
                      <th>Lamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {IOT_EXPERIMENT.voltageDividerExamples.map((row) => (
                      <tr key={row.label}>
                        <td>{row.label}</td>
                        <td>{row.rLdr}</td>
                        <td>{row.vout}</td>
                        <td>{row.adc}</td>
                        <td>{row.lamp}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {guideSub === "schematic" && (
              <div className="iot-card">
                <h4>Reference Circuit Schematic</h4>
                {mode === "practice" ? (
                  <p className="iot-muted">
                    Full schematic is hidden in Practice Mode. Switch to Guided Mode to view the
                    reference wiring diagram.
                  </p>
                ) : (
                  <svg viewBox="0 0 360 220" className="iot-schematic-svg" role="img" aria-label="ESP32 Smart Street Light Schematic">
                    <rect x="0" y="0" width="360" height="220" rx="6" fill="#f8fafc" />
                    {/* ESP32 Block */}
                    <rect x="16" y="24" width="96" height="172" rx="6" fill="#1e293b" />
                    <text x="64" y="54" fill="#f8fafc" fontSize="11" fontWeight="700" textAnchor="middle">
                      ESP32
                    </text>
                    <text x="104" y="74" fill="#f87171" fontSize="9.5" textAnchor="end" fontFamily="monospace">3.3V</text>
                    <text x="104" y="114" fill="#38bdf8" fontSize="9.5" textAnchor="end" fontFamily="monospace">GPIO34</text>
                    <text x="104" y="152" fill="#4ade80" fontSize="9.5" textAnchor="end" fontFamily="monospace">GPIO23</text>
                    <text x="104" y="182" fill="#cbd5e1" fontSize="9.5" textAnchor="end" fontFamily="monospace">GND</text>

                    {/* Divider Path: 3.3V -> LDR -> Junction -> 10k -> GND */}
                    <line x1="112" y1="70" x2="184" y2="70" stroke="#dc2626" strokeWidth="2" />
                    <rect x="164" y="76" width="40" height="18" rx="4" fill="#fef3c7" stroke="#b45309" strokeWidth="1.5" />
                    <text x="184" y="88" fontSize="9" fontWeight="700" fill="#92400e" textAnchor="middle">LDR</text>
                    <line x1="184" y1="70" x2="184" y2="76" stroke="#dc2626" strokeWidth="2" />
                    <line x1="184" y1="94" x2="184" y2="124" stroke="#2563eb" strokeWidth="2" />
                    <circle cx="184" cy="110" r="3.5" fill="#2563eb" />
                    <line x1="112" y1="110" x2="184" y2="110" stroke="#2563eb" strokeWidth="2" />
                    <rect x="164" y="124" width="40" height="18" rx="4" fill="#f1f5f9" stroke="#334155" strokeWidth="1.5" />
                    <text x="184" y="136" fontSize="9" fontWeight="700" fill="#0f172a" textAnchor="middle">10kΩ</text>
                    <line x1="184" y1="142" x2="184" y2="178" stroke="#1e293b" strokeWidth="2" />

                    {/* LED Output Path: GPIO23 -> 220Ω -> LED -> GND */}
                    <line x1="112" y1="148" x2="236" y2="148" stroke="#16a34a" strokeWidth="2" />
                    <rect x="236" y="139" width="38" height="18" rx="4" fill="#f1f5f9" stroke="#334155" strokeWidth="1.5" />
                    <text x="255" y="151" fontSize="9" fontWeight="700" fill="#0f172a" textAnchor="middle">220Ω</text>
                    <line x1="274" y1="148" x2="310" y2="148" stroke="#16a34a" strokeWidth="2" />
                    <polygon points="300,154 320,154 310,168" fill="#fde047" stroke="#b45309" strokeWidth="1.5" />
                    <line x1="300" y1="168" x2="320" y2="168" stroke="#b45309" strokeWidth="2" />
                    <text x="334" y="163" fontSize="9" fontWeight="700" fill="#0f172a">LED</text>
                    <line x1="310" y1="148" x2="310" y2="154" stroke="#16a34a" strokeWidth="2" />
                    <line x1="310" y1="168" x2="310" y2="178" stroke="#1e293b" strokeWidth="2" />

                    {/* Common GND Bus */}
                    <line x1="112" y1="178" x2="310" y2="178" stroke="#1e293b" strokeWidth="2" />
                  </svg>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= CODE & SERIAL TAB ================= */}
        {activeTab === "code" && (
          <CodeSerialPanel
            codeText={codeText}
            codeConfig={codeConfig}
            readings={evaluation.readings}
            usbPower={usbPower}
            simulationRunning={simulationRunning}
            serialLogs={serialLogs}
            onCodeChange={onCodeChange}
            onUpdateParam={onUpdateCodeParam}
            onRun={onRunSim}
            onStop={onStopSim}
            onResetCode={onResetCode}
            onClearSerial={onClearSerial}
          />
        )}

        {/* ================= IOT DASHBOARD TAB ================= */}
        {activeTab === "dashboard" && (
          <IoTDashboardPanel
            usbPower={usbPower}
            simulationRunning={simulationRunning}
            readings={evaluation.readings}
            telemetryHistory={telemetryHistory}
          />
        )}

        {/* ================= OBSERVATIONS, RESULT & VIVA TAB ================= */}
        {activeTab === "observations" && (
          <div className="iot-panel-stack">
            {/* Observation Table (strictly live simulation readings) */}
            <div className="iot-card">
              <div className="iot-card-row">
                <strong>Live Observation Table</strong>
                <div className="iot-btn-row">
                  <button
                    type="button"
                    className="iot-btn iot-btn-primary"
                    onClick={onRecordObservation}
                  >
                    <ClipboardCheck size={12} /> Record Live
                  </button>
                  <button
                    type="button"
                    className="iot-btn iot-btn-secondary"
                    onClick={onClearObservations}
                    disabled={observations.length === 0}
                    aria-label="Clear observations"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
              <p className="iot-muted">
                Adjust the Day/Night slider and click Record Live to log real voltage-divider and
                LED readings from your simulated circuit.
              </p>

              <table className="iot-mini-table">
                <thead>
                  <tr>
                    <th>Light</th>
                    <th>R_LDR</th>
                    <th>Vout</th>
                    <th>ADC</th>
                    <th>LED</th>
                  </tr>
                </thead>
                <tbody>
                  {observations.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="iot-table-empty">
                        No observations recorded yet.
                      </td>
                    </tr>
                  ) : (
                    observations.map((row) => (
                      <tr key={row.id}>
                        <td>{row.lightIntensity}%</td>
                        <td>{row.ldrResistanceKOhm}kΩ</td>
                        <td>{row.voltageV.toFixed(2)}V</td>
                        <td>{row.adcValue}</td>
                        <td className={row.ledStatus === "ON" ? "iot-text-teal" : "iot-text-muted"}>
                          <strong>{row.ledStatus}</strong>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Automated Verification Result */}
            <div className="iot-card">
              <div className="iot-card-row">
                <strong>Experiment Verification Result</strong>
                <button
                  type="button"
                  className="iot-btn iot-btn-primary"
                  onClick={onVerify}
                >
                  <ShieldCheck size={12} /> Verify
                </button>
              </div>
              {verification ? (
                <>
                  <div className={`iot-verify-banner ${verification.passed ? "is-pass" : "is-fail"}`}>
                    {verification.passed ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                    <span>
                      {verification.passed
                        ? "Experiment Verified — Automatic day/night street light operates accurately!"
                        : "Verification Failed — Check wiring diagnostics."}
                    </span>
                  </div>
                  <table className="iot-mini-table">
                    <thead>
                      <tr>
                        <th>Scene</th>
                        <th>ADC</th>
                        <th>Expected</th>
                        <th>Observed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {verification.points.map((pt) => (
                        <tr key={pt.label}>
                          <td>{pt.label}</td>
                          <td>{pt.observedAdc}</td>
                          <td>{pt.expectedLedOn ? "ON" : "OFF"}</td>
                          <td className={pt.passed ? "iot-text-teal" : "iot-text-red"}>
                            {pt.observedLedOn ? "ON" : "OFF"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              ) : (
                <p className="iot-muted">
                  Click Verify to sweep Night, Evening, Morning, and Afternoon lighting automatically.
                </p>
              )}
            </div>

            {/* 5-Question IoT Viva */}
            <div className="iot-card">
              <div className="iot-card-row">
                <strong>
                  <Award size={14} /> 5-Question IoT Viva
                </strong>
                {vivaScore !== null && (
                  <span className="iot-viva-score">
                    Score: {vivaScore}/{IOT_VIVA_QUESTIONS.length}
                  </span>
                )}
              </div>

              <div className="iot-viva-list">
                {IOT_VIVA_QUESTIONS.map((q, idx) => (
                  <div key={q.id} className="iot-viva-q">
                    <div className="iot-viva-prompt">
                      <strong>Q{idx + 1}.</strong> {q.question}
                    </div>
                    <div className="iot-viva-opts">
                      {q.options.map((opt, optIdx) => (
                        <label
                          key={opt}
                          className={`iot-viva-opt ${
                            vivaAnswers[q.id] === optIdx ? "is-selected" : ""
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={vivaAnswers[q.id] === optIdx}
                            onChange={() => {
                              setVivaSubmitted(false);
                              setVivaAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                            }}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                    {vivaSubmitted && (
                      <div
                        className={`iot-viva-fb ${
                          vivaAnswers[q.id] === q.correctIndex ? "is-pass" : "is-fail"
                        }`}
                      >
                        {vivaAnswers[q.id] === q.correctIndex ? "Correct: " : "Review: "}
                        {q.explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                className="iot-btn iot-btn-primary iot-btn-full"
                onClick={handleSubmitViva}
              >
                Submit Viva Answers
              </button>
            </div>
          </div>
        )}

        {/* ================= AI TUTOR TAB ================= */}
        {activeTab === "tutor" && (
          <div className="iot-tutor-wrap">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "6px 8px",
                borderRadius: 6,
                fontSize: 11,
                background: tutorStatus === "online" ? "#ecfdf5" : "#f8fafc",
                border: `1px solid ${tutorStatus === "online" ? "#86efac" : "#cbd5e1"}`,
                color: tutorStatus === "online" ? "#166534" : "#334155",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                {tutorStatus === "online" ? (
                  <Sparkles size={12} />
                ) : tutorStatus === "rate_limit" || tutorStatus === "error" ? (
                  <AlertTriangle size={12} />
                ) : (
                  <WifiOff size={12} />
                )}
                <strong>{getStatusLabel(tutorStatus)}</strong>
              </span>
              <button
                type="button"
                className="iot-icon-mini"
                onClick={() => {
                  stopGenerating();
                  setMessages([welcomeMsg]);
                }}
                title="Clear conversation"
                aria-label="Clear conversation"
              >
                <Trash2 size={11} />
              </button>
            </div>
            {tutorStatus !== "online" && tutorNote && (
              <div style={{ fontSize: 10.5, color: "#64748b" }}>{tutorNote}</div>
            )}

            <div className="iot-quick-chips">
              {[
                "Check my circuit",
                "Why do we use a resistor here?",
                "Why is my LED not glowing?",
                "Explain analog vs digital signals",
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  className="iot-chip"
                  disabled={chatLoading}
                  onClick={() => void handleAsk(q)}
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="iot-chat-log">
              {messages.map((m) => (
                <div key={m.id} className={`iot-chat-msg is-${m.role}`}>
                  <div
                    className="iot-chat-meta"
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                  >
                    <span>
                      {m.role === "assistant"
                        ? `IoT Instructor (${m.source === "gemini" ? "Gemini" : "Offline"})`
                        : "You"}
                    </span>
                    {m.role === "assistant" && m.text && (
                      <button
                        type="button"
                        style={{ border: "none", background: "transparent", cursor: "pointer", padding: 1 }}
                        onClick={() => void handleCopy(m.id, m.text)}
                        title="Copy response"
                        aria-label="Copy response"
                      >
                        {copiedId === m.id ? <Check size={11} /> : <Copy size={11} />}
                      </button>
                    )}
                  </div>
                  <div className="iot-chat-text">
                    {m.role === "assistant" ? (
                      m.text ? (
                        <TutorMessageContent text={m.text} />
                      ) : (
                        <span className="iot-muted">Analyzing live IoT circuit…</span>
                      )
                    ) : (
                      m.text
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form
              className="iot-chat-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                const q = chatInput;
                setChatInput("");
                void handleAsk(q);
              }}
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask in English, Hindi, Kannada or Hinglish…"
              />
              {chatLoading ? (
                <button
                  type="button"
                  className="iot-btn iot-btn-secondary"
                  onClick={stopGenerating}
                  title="Stop generating"
                  aria-label="Stop generating"
                >
                  <Square size={13} />
                </button>
              ) : (
                <button
                  type="submit"
                  className="iot-btn iot-btn-primary"
                  disabled={!chatInput.trim()}
                  aria-label="Send question"
                >
                  <Send size={14} />
                </button>
              )}
            </form>
          </div>
        )}
      </div>
    </aside>
  );
};
