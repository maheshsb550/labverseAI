import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  Crosshair,
  HelpCircle,
  Lightbulb,
  Play,
  BookOpen,
  Cpu,
  GitBranch,
  ListChecks,
} from "lucide-react";
import type { SimulatorHandle, SimulatorState } from "../adapter/types";
import {
  EXPERIMENT_1A,
  GUIDED_STEPS,
  getStepTerminalHighlights,
  hasStepEvidence,
} from "../data/experiment1a";
import { useLabStore } from "../store/useLabStore";
import { KMapInteractive } from "./KMapInteractive";
import { LogicCircuitSvg } from "./LogicCircuitSvg";
import { IcPinoutSvg } from "./IcPinoutSvg";

interface GuideTabProps {
  simulatorState: SimulatorState | null;
  simulatorRef: React.RefObject<SimulatorHandle | null>;
  onAskTutor: (prompt: string) => void;
  onVerify: () => SimulatorState | undefined;
}

type GuideSection = "procedure" | "kmap" | "circuit" | "reference";

export function GuideTab({
  simulatorState,
  simulatorRef,
  onAskTutor,
  onVerify,
}: GuideTabProps) {
  const {
    mode,
    currentStep,
    setCurrentStep,
    nextStep,
    prevStep,
    incrementHintsUsed,
    hintsUsed,
    inputChangedCount,
    manualObservations,
    vivaSessions,
    mistakesEncountered,
    preferences,
  } = useLabStore();

  const [section, setSection] = useState<GuideSection>("procedure");
  const [showHint, setShowHint] = useState(false);
  const [showCircuitModal, setShowCircuitModal] = useState(false);
  const [practiceHintIndex, setPracticeHintIndex] = useState(0);

  const stepObj = GUIDED_STEPS.find((s) => s.id === currentStep) ?? GUIDED_STEPS[0];
  const extras = {
    inputChangedCount,
    recordedCount: Object.keys(manualObservations).length,
    vivaCompleted: vivaSessions.length > 0,
  };
  const stepVerified = hasStepEvidence(stepObj.id, simulatorState, extras);
  const stepHighlights = getStepTerminalHighlights(stepObj.id, simulatorState);

  const practiceHints = [
    "Simplify Σm(2, 6, 8, 9, 10, 11, 14) into two quads of 4 ones on the K-map.",
    "You need 2 NOT gates (IC 7404), 2 AND gates (IC 7408), and 1 OR gate (IC 7432).",
    "Don't forget Pin 14 (+5V VCC) and Pin 7 (GND) on all three 14-pin DIP ICs.",
    "Route B (IN:2) and D (IN:4) through IC 7404 before feeding them to IC 7408.",
  ];

  const handleHighlight = () => {
    if (!preferences.showTerminalHints) return;
    if (stepHighlights.length > 0) {
      simulatorRef.current?.highlightTerminals(stepHighlights);
    }
  };

  return (
    <div className="tab-pane">
      {/* Sub-navigation inside Guide */}
      <div className="subnav-pills" role="tablist" aria-label="Guide sections">
        <button
          type="button"
          className={`subnav-pill ${section === "procedure" ? "is-active" : ""}`}
          onClick={() => setSection("procedure")}
        >
          <ListChecks size={13} />
          {mode === "guided" ? "Steps" : "Problem"}
        </button>
        <button
          type="button"
          className={`subnav-pill ${section === "kmap" ? "is-active" : ""}`}
          onClick={() => setSection("kmap")}
        >
          <GitBranch size={13} />
          K-Map
        </button>
        <button
          type="button"
          className={`subnav-pill ${section === "circuit" ? "is-active" : ""}`}
          onClick={() => setSection("circuit")}
        >
          <Cpu size={13} />
          Circuit &amp; ICs
        </button>
        <button
          type="button"
          className={`subnav-pill ${section === "reference" ? "is-active" : ""}`}
          onClick={() => setSection("reference")}
        >
          <BookOpen size={13} />
          Aim &amp; Theory
        </button>
      </div>

      {section === "procedure" && mode === "guided" && (
        <div className="guided-container">
          <div className="step-card">
            <div className="step-card-top">
              <span className="step-badge">
                Step {stepObj.id} of {GUIDED_STEPS.length}
              </span>
              <span className={`evidence-pill ${stepVerified ? "is-done" : ""}`}>
                {stepVerified ? (
                  <>
                    <CheckCircle2 size={13} /> Evidence Verified
                  </>
                ) : (
                  <>
                    <Circle size={13} />{" "}
                    {stepObj.circuitCheck ? "Awaiting Simulator Evidence" : "Review Step"}
                  </>
                )}
              </span>
            </div>

            <h3 className="step-title">{stepObj.title}</h3>
            <p className="step-instruction">{stepObj.instruction}</p>
            <p className="step-explanation">{stepObj.explanation}</p>

            {showHint && (
              <div className="hint-callout">
                <Lightbulb size={15} />
                <span>{stepObj.hint}</span>
              </div>
            )}

            <div className="step-action-grid">
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() =>
                  onAskTutor(`Explain Step ${stepObj.id}: ${stepObj.title}`)
                }
              >
                <HelpCircle size={13} />
                Explain this step
              </button>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => {
                  if (!showHint) incrementHintsUsed();
                  setShowHint((v) => !v);
                }}
              >
                <Lightbulb size={13} />
                {showHint ? "Hide hint" : "Show hint"}
              </button>
              {stepHighlights.length > 0 && preferences.showTerminalHints && (
                <button
                  type="button"
                  className="btn-secondary btn-xs"
                  onClick={handleHighlight}
                >
                  <Crosshair size={13} />
                  Highlight terminal
                </button>
              )}
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setShowCircuitModal((v) => !v)}
              >
                <Cpu size={13} />
                {showCircuitModal ? "Hide circuit" : "Show circuit diagram"}
              </button>
            </div>

            {showCircuitModal && (
              <div className="inline-circuit-preview">
                <LogicCircuitSvg />
              </div>
            )}

            <div className="step-nav-row">
              <button
                type="button"
                className="btn-secondary"
                disabled={currentStep <= 1}
                onClick={() => {
                  setShowHint(false);
                  simulatorRef.current?.clearHighlights();
                  prevStep();
                }}
              >
                <ChevronLeft size={15} />
                Previous
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={currentStep >= GUIDED_STEPS.length}
                onClick={() => {
                  setShowHint(false);
                  simulatorRef.current?.clearHighlights();
                  nextStep();
                }}
              >
                Next
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="demo-loader-bar">
            <div>
              <strong>Demonstration Circuit</strong>
              <p className="muted-text">
                Auto-wire the simplified circuit for inspection in Guided Mode.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() => simulatorRef.current?.loadDemo()}
            >
              <Play size={13} />
              Load Demo
            </button>
          </div>

          {/* Compact Step Jump List */}
          <div className="step-checklist">
            <div className="checklist-header">Procedure Checklist</div>
            {GUIDED_STEPS.map((s) => {
              const done = hasStepEvidence(s.id, simulatorState, extras);
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`checklist-item ${s.id === currentStep ? "is-current" : ""} ${
                    done ? "is-done" : ""
                  }`}
                  onClick={() => {
                    setShowHint(false);
                    simulatorRef.current?.clearHighlights();
                    setCurrentStep(s.id);
                  }}
                >
                  <span className="checklist-num">{s.id}</span>
                  <span className="checklist-label">{s.title}</span>
                  {done && <CheckCircle2 size={14} className="checklist-check" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {section === "procedure" && mode === "practice" && (
        <div className="practice-container">
          <div className="step-card">
            <div className="step-card-top">
              <span className="step-badge badge-amber">Practice Mode</span>
              <span className="muted-text">Hints used: {hintsUsed}</span>
            </div>
            <h3 className="step-title">Independent Realization</h3>
            <p className="step-instruction">
              <strong>Aim:</strong> {EXPERIMENT_1A.aim}
            </p>
            <div className="problem-box">
              <div className="problem-label">Problem Statement</div>
              <code>{EXPERIMENT_1A.originalExpression}</code>
              <div className="problem-sub">{EXPERIMENT_1A.mintermsLabel}</div>
            </div>
            <p className="muted-text">
              Construct the simplified circuit independently on the trainer kit. Direct
              solutions and auto-wiring are hidden in Practice Mode.
            </p>

            <div className="step-action-grid">
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => {
                  incrementHintsUsed();
                  setPracticeHintIndex((i) => Math.min(practiceHints.length, i + 1));
                }}
                disabled={practiceHintIndex >= practiceHints.length}
              >
                <Lightbulb size={13} />
                Request Hint ({practiceHintIndex}/{practiceHints.length})
              </button>
              <button
                type="button"
                className="btn-primary btn-xs"
                onClick={() => onVerify()}
              >
                <CheckCircle2 size={13} />
                Verify Circuit
              </button>
            </div>

            {practiceHintIndex > 0 && (
              <div className="practice-hints-list">
                {practiceHints.slice(0, practiceHintIndex).map((h, idx) => (
                  <div key={idx} className="hint-callout">
                    <Lightbulb size={14} />
                    <span>{h}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="practice-stats-box">
              <div>
                <span>Mistakes recorded:</span>{" "}
                <strong>{mistakesEncountered.length}</strong>
              </div>
              <div>
                <span>Verification:</span>{" "}
                <strong>
                  {simulatorState?.truthTable.length === 16
                    ? simulatorState.isCorrect
                      ? "Passed (16/16)"
                      : "Needs Correction"
                    : "Not Verified Yet"}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {section === "kmap" && (
        <div className="section-stack">
          {mode === "practice" ? (
            <div className="step-card">
              <h4 className="section-subtitle">Practice Mode — K-Map</h4>
              <p className="muted-text">
                Simplify <code>{EXPERIMENT_1A.mintermsLabel}</code> on paper first, then
                verify your circuit on the trainer kit. Switch to Guided Mode to view
                the solved K-map grouping.
              </p>
            </div>
          ) : (
            <KMapInteractive />
          )}
        </div>
      )}

      {section === "circuit" && (
        <div className="section-stack">
          {mode === "practice" ? (
            <div className="step-card">
              <h4 className="section-subtitle">IC Pinout Reference</h4>
              <p className="muted-text">
                The solved circuit diagram is hidden in Practice Mode. Use the IC pinouts
                below to wire your design.
              </p>
              <IcPinoutSvg />
            </div>
          ) : (
            <>
              <LogicCircuitSvg />
              <IcPinoutSvg />
            </>
          )}
        </div>
      )}

      {section === "reference" && (
        <div className="section-stack">
          <div className="ref-card">
            <h4 className="section-subtitle">1. Aim</h4>
            <p>{EXPERIMENT_1A.aim}</p>

            <h4 className="section-subtitle">2. Boolean Expression</h4>
            <p className="mono-block">{EXPERIMENT_1A.originalExpression}</p>
            <p className="muted-text">
              Minterms: <strong>{EXPERIMENT_1A.mintermsLabel}</strong>
              {mode === "guided" && (
                <>
                  {" "}
                  • Simplified: <strong>{EXPERIMENT_1A.simplifiedExpression}</strong>
                </>
              )}
            </p>

            <h4 className="section-subtitle">3. Required Components</h4>
            <ul className="ref-list">
              {EXPERIMENT_1A.requiredComponents.map((c) => (
                <li key={c.name}>
                  <strong>{c.name}</strong> — {c.spec}
                </li>
              ))}
            </ul>

            <h4 className="section-subtitle">4. Theory</h4>
            {EXPERIMENT_1A.theory.map((para, i) => (
              <p key={i} className="theory-para">
                {para}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
