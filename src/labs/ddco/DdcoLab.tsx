import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Cpu,
  HelpCircle,
  Settings,
  RotateCcw,
  PanelRightClose,
  PanelRightOpen,
  ShieldCheck,
  FileBarChart2,
  BookOpen,
  Bot,
  Table2,
  Award,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { SimulatorAdapter } from "../../learning/adapter/SimulatorAdapter";
import type { SimulatorHandle, SimulatorState } from "../../learning/adapter/types";
import { EXPERIMENT_1A, GUIDED_STEPS, hasStepEvidence } from "../../learning/data/experiment1a";
import { useLabStore } from "../../learning/store/useLabStore";
import { GuideTab } from "../../learning/components/GuideTab";
import { AiTutorTab } from "../../learning/components/AiTutorTab";
import { ObservationsTab } from "../../learning/components/ObservationsTab";
import { VivaTab } from "../../learning/components/VivaTab";
import { ResultsModal } from "../../learning/components/ResultsModal";
import {
  HelpModal,
  ResetConfirmModal,
  SettingsModal,
} from "../../learning/components/HelpSettingsModals";
import { adaptDdcoSimulatorState } from "../../labbuddy";

export interface DdcoLabProps {
  onBack?: () => void;
  mode?: "guided" | "practice";
  onLabStateChange?: (state: Record<string, unknown>) => void;
  labBuddyEnabled?: boolean;
  onToggleLabBuddy?: () => void;
}

export function DdcoLab({
  onBack,
  mode: externalMode,
  onLabStateChange,
  labBuddyEnabled = true,
  onToggleLabBuddy,
}: DdcoLabProps) {
  const simulatorRef = useRef<SimulatorHandle | null>(null);
  const [simulatorState, setSimulatorState] = useState<SimulatorState | null>(null);
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const prevInputsRef = useRef<string>("0000");

  const {
    mode,
    setMode,
    activeTab,
    setActiveTab,
    panelCollapsed,
    setPanelCollapsed,
    currentStep,
    inputChangedCount,
    manualObservations,
    vivaSessions,
    incrementInputChanged,
    recordMistake,
    addAttemptHistory,
    resetProgress,
  } = useLabStore();

  // Sync optional external mode prop from router/HomePage into DDCO lab store
  useEffect(() => {
    if (externalMode && externalMode !== useLabStore.getState().mode) {
      setMode(externalMode);
    }
  }, [externalMode, setMode]);

  const LIVE_FAULT_CODES = useRef(
    new Set([
      "POWER_SHORT",
      "REVERSED_POWER",
      "SIGNAL_CONFLICT",
      "OSCILLATION_FEEDBACK",
      "UNUSED_SOCKET_PIN",
    ])
  );

  const handleStateChange = useCallback(
    (next: SimulatorState) => {
      setSimulatorState(next);
      const key = next.inputs.slice(0, 4).join("");
      if (key !== prevInputsRef.current) {
        prevInputsRef.current = key;
        incrementInputChanged();
      }
      for (const diag of next.diagnostics) {
        if (LIVE_FAULT_CODES.current.has(diag.code)) {
          recordMistake(diag.message);
        }
      }
    },
    [incrementInputChanged, recordMistake]
  );

  const handleVerify = useCallback(
    (verifiedState?: SimulatorState): SimulatorState | undefined => {
      const next = verifiedState ?? simulatorRef.current?.verify();
      if (!next) return undefined;
      setSimulatorState(next);
      const matched = next.truthTable.filter((r) => r.correct).length;
      for (const diag of next.diagnostics) {
        if (diag.severity === "error" || diag.severity === "warning") {
          recordMistake(diag.message);
        }
      }
      addAttemptHistory({
        id: `att-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        mode,
        matchedRows: matched,
        isMock: false,
        isCorrect: next.isCorrect,
      });
      return next;
    },
    [addAttemptHistory, mode, recordMistake]
  );

  const handleAskTutor = useCallback(
    (prompt: string) => {
      setQueuedPrompt(prompt);
      setActiveTab("tutor");
    },
    [setActiveTab]
  );

  // Emit unified LabBuddy + platform state via the official DDCO adapter
  const adaptedState = useMemo(() => {
    const base = adaptDdcoSimulatorState(simulatorState, {
      inputChangedCount,
      manualObservations,
      vivaCompleted: vivaSessions.length > 0,
    });
    return {
      ...base,
      subjectId: "ddco",
      experimentId: "ddco-exp-01",
      mode,
    };
  }, [simulatorState, inputChangedCount, manualObservations, vivaSessions.length, mode]);

  useEffect(() => {
    if (!onLabStateChange) return;
    onLabStateChange(adaptedState);
  }, [adaptedState, onLabStateChange]);

  const extras = {
    inputChangedCount,
    recordedCount: Object.keys(manualObservations).length,
    vivaCompleted: vivaSessions.length > 0,
  };
  const completedStepsCount = GUIDED_STEPS.filter((s) =>
    hasStepEvidence(s.id, simulatorState, extras)
  ).length;

  const icCount = simulatorState?.ics.length ?? 0;
  const wireCount = simulatorState?.wires.length ?? 0;
  const verifiedRows = simulatorState?.truthTable ?? [];
  const matchedCount = verifiedRows.filter((r) => r.correct).length;
  const hasErrors =
    simulatorState?.diagnostics.some((d) => d.severity === "error") ?? false;

  return (
    <div className="lab-app-shell">
      {/* Compact Top Navigation Bar */}
      <header className="topbar no-print">
        <div className="topbar-left">
          {onBack && (
            <button
              type="button"
              className="back-labs-btn"
              onClick={onBack}
              aria-label="Back to LabVerse home"
            >
              <ArrowLeft size={14} />
              <span>Labs</span>
            </button>
          )}

          <div className="brand-lockup">
            <div className="brand-icon">
              <Cpu size={18} />
            </div>
            <div>
              <div className="brand-name">LabVerse AI</div>
              <div className="brand-sub">Digital Design &amp; Computer Organization</div>
            </div>
          </div>

          <div className="topbar-divider" />

          <div className="experiment-badge">
            <span className="exp-code">{EXPERIMENT_1A.courseCode}</span>
            <span className="exp-title">
              {EXPERIMENT_1A.experimentNumber} — {EXPERIMENT_1A.title}
            </span>
          </div>
        </div>

        <div className="topbar-right">
          <div className="segmented-control" role="group" aria-label="Learning mode">
            <button
              type="button"
              className={mode === "guided" ? "is-active" : ""}
              onClick={() => setMode("guided")}
            >
              Guided Mode
            </button>
            <button
              type="button"
              className={mode === "practice" ? "is-active" : ""}
              onClick={() => setMode("practice")}
            >
              Practice Mode
            </button>
          </div>

          <div className="progress-pill" title="Evidence-verified progress">
            <span>
              {mode === "guided"
                ? `Step ${currentStep}/15 (${completedStepsCount} verified)`
                : `Verified: ${verifiedRows.length === 16 ? `${matchedCount}/16` : "0/16"}`}
            </span>
          </div>

          {onToggleLabBuddy && (
            <button
              type="button"
              className={`labbuddy-nav-toggle ${labBuddyEnabled ? "is-on" : "is-off"}`}
              onClick={onToggleLabBuddy}
              aria-pressed={labBuddyEnabled}
              title={
                labBuddyEnabled
                  ? "Turn LabBuddy guidance OFF"
                  : "Turn LabBuddy guidance ON"
              }
            >
              <Bot size={14} />
              <span>LabBuddy: {labBuddyEnabled ? "ON" : "OFF"}</span>
            </button>
          )}

          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowHelp(true)}
            title="Help"
            aria-label="Help"
          >
            <HelpCircle size={17} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowSettings(true)}
            title="Settings"
            aria-label="Settings"
          >
            <Settings size={17} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowReset(true)}
            title="Reset Lab"
            aria-label="Reset Lab"
          >
            <RotateCcw size={17} />
          </button>
          <button
            type="button"
            className="icon-btn panel-toggle-btn"
            onClick={() => setPanelCollapsed(!panelCollapsed)}
            title={panelCollapsed ? "Open Assistant Panel" : "Collapse Assistant Panel"}
            aria-label="Toggle Assistant Panel"
          >
            {panelCollapsed ? (
              <PanelRightOpen size={17} />
            ) : (
              <PanelRightClose size={17} />
            )}
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="workspace-main no-print">
        <section
          className={`simulator-stage ${panelCollapsed ? "is-expanded" : ""}`}
          aria-label="Digital IC Trainer Kit Workspace"
        >
          <SimulatorAdapter
            ref={simulatorRef}
            mode={mode}
            onStateChange={handleStateChange}
          />
        </section>

        {!panelCollapsed && (
          <aside className="assistant-panel" aria-label="Educational Assistant">
            <nav className="assistant-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "guide"}
                className={`assistant-tab ${activeTab === "guide" ? "is-active" : ""}`}
                onClick={() => setActiveTab("guide")}
              >
                <BookOpen size={15} />
                <span>Guide</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "tutor"}
                className={`assistant-tab ${activeTab === "tutor" ? "is-active" : ""}`}
                onClick={() => setActiveTab("tutor")}
              >
                <Bot size={15} />
                <span>AI Tutor</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "observations"}
                data-guide-id="ddco-observations-tab"
                className={`assistant-tab ${
                  activeTab === "observations" ? "is-active" : ""
                }`}
                onClick={() => setActiveTab("observations")}
              >
                <Table2 size={15} />
                <span>Observations</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "viva"}
                data-guide-id="ddco-viva-tab"
                className={`assistant-tab ${activeTab === "viva" ? "is-active" : ""}`}
                onClick={() => setActiveTab("viva")}
              >
                <Award size={15} />
                <span>Viva</span>
              </button>
            </nav>

            <div className="assistant-scroll-body">
              {activeTab === "guide" && (
                <GuideTab
                  simulatorState={simulatorState}
                  simulatorRef={simulatorRef}
                  onAskTutor={handleAskTutor}
                  onVerify={() => handleVerify()}
                />
              )}
              {activeTab === "tutor" && (
                <AiTutorTab
                  simulatorState={simulatorState}
                  simulatorRef={simulatorRef}
                  queuedPrompt={queuedPrompt}
                  onClearQueuedPrompt={() => setQueuedPrompt(null)}
                  onVerify={() => handleVerify()}
                />
              )}
              {activeTab === "observations" && (
                <ObservationsTab
                  simulatorState={simulatorState}
                  simulatorRef={simulatorRef}
                  onRecordVerification={(s) => handleVerify(s)}
                />
              )}
              {activeTab === "viva" && <VivaTab />}
            </div>
          </aside>
        )}
      </main>

      {/* Compact Bottom Status Bar */}
      <footer className="status-bar no-print">
        <div className="status-metrics">
          <div className="status-chip">
            <span
              className={`status-dot ${
                simulatorState?.power
                  ? hasErrors
                    ? "dot-amber"
                    : "dot-teal"
                  : "dot-muted"
              }`}
            />
            <span>
              Circuit:{" "}
              <strong>
                {!simulatorState?.power
                  ? "Power Off"
                  : hasErrors
                  ? "Diagnostic Warning"
                  : "Energized"}
              </strong>
            </span>
          </div>

          <div className="status-chip">
            <span>
              ICs Inserted: <strong>{icCount}</strong>
            </span>
          </div>

          <div className="status-chip">
            <span>
              Wires: <strong>{wireCount}</strong>
            </span>
          </div>

          <div className="status-chip">
            {verifiedRows.length === 16 ? (
              simulatorState?.isCorrect ? (
                <span className="status-inline text-teal">
                  <CheckCircle2 size={14} /> Verified ({matchedCount}/16)
                </span>
              ) : (
                <span className="status-inline text-amber">
                  <AlertTriangle size={14} /> Mismatch ({matchedCount}/16)
                </span>
              )
            ) : (
              <span>
                Verification: <strong>Not Run</strong>
              </span>
            )}
          </div>
        </div>

        <div className="status-actions">
          <button
            type="button"
            className="btn-primary btn-sm"
            data-guide-id="ddco-verify-btn"
            onClick={() => handleVerify()}
          >
            <ShieldCheck size={15} />
            Check Circuit
          </button>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => setShowResults(true)}
          >
            <FileBarChart2 size={15} />
            Results
          </button>
        </div>
      </footer>

      {/* Modals */}
      <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />
      <SettingsModal open={showSettings} onClose={() => setShowSettings(false)} />
      <ResetConfirmModal
        open={showReset}
        onClose={() => setShowReset(false)}
        onConfirm={() => {
          prevInputsRef.current = "0000";
          simulatorRef.current?.reset();
          resetProgress();
        }}
      />
      <ResultsModal
        open={showResults}
        onClose={() => setShowResults(false)}
        simulatorState={simulatorState}
      />
    </div>
  );
}

export default DdcoLab;
