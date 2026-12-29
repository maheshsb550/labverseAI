import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  FlaskConical,
  RotateCcw,
  PanelRightClose,
  PanelRightOpen,
  BookOpen,
  Table2,
  Award,
  Bot,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";
import { CHEMISTRY_EXPERIMENT, guidanceSteps } from "./data/experimentData";
import {
  buildExternalLabState,
  computeCompletedStepIds,
  useChemistryStore,
} from "./store/useChemistryStore";
import { WorkbenchSvg } from "./components/WorkbenchSvg";
import { MeniscusMagnifier } from "./components/MeniscusMagnifier";
import { GuidePanel } from "./components/GuidePanel";
import { ObservationsPanel } from "./components/ObservationsPanel";
import { VivaPanel } from "./components/VivaPanel";
import { AssistantPanel } from "./components/AssistantPanel";
import type { LabProps } from "./types";
import "./styles/chemistry.css";

type SidebarTab = "guide" | "observations" | "viva" | "assistant";

export const ChemistryLab: React.FC<LabProps> = ({
  onBack,
  mode: externalMode,
  onLabStateChange,
  labBuddyEnabled = true,
  onToggleLabBuddy,
}) => {
  const [activeTab, setActiveTab] = useState<SidebarTab>("guide");
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  const state = useChemistryStore();
  const lastEmittedRef = useRef<string>("");

  // Sync optional external mode prop into store
  useEffect(() => {
    if (externalMode && externalMode !== useChemistryStore.getState().mode) {
      useChemistryStore.getState().setMode(externalMode);
    }
  }, [externalMode]);

  // Real-time physics & liquid animation loop via requestAnimationFrame
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const s = useChemistryStore.getState();
      const needsStep =
        s.stopcock !== "closed" ||
        s.fallingDrops.length > 0 ||
        s.swirlIntensity > 0 ||
        s.localPinkPlume > 0 ||
        s.activePour !== null;

      if (needsStep && dt > 0) {
        s.stepSimulation(dt);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Emit structured integration state whenever meaningful lab state changes
  const externalState = useMemo(() => buildExternalLabState(state), [
    state.mode,
    state.buretteMounted,
    state.buretteFilledOnce,
    state.buretteVolumeMl,
    state.initialBuretteReadingMl,
    state.pipetteVolumeMl,
    state.pipetteSolution,
    state.flaskAcidVolumeMl,
    state.flaskNaohAddedMl,
    state.flaskWaterVolumeMl,
    state.flaskIndicatorDrops,
    state.flaskOnTile,
    state.stopcock,
    state.hasOpenedStopcock,
    state.swirlCount,
    state.selectedComponent,
    state.diagnostics,
    state.trialNumber,
    state.trials,
    state.concordanceToleranceMl,
    state.calculationAttempt,
    state.hiddenAcidMolarity,
    state.naohMolarity,
  ]);

  useEffect(() => {
    if (!onLabStateChange) return;
    const signature = JSON.stringify({
      mode: externalState.mode,
      currentStep: externalState.currentStep,
      completedStepIds: externalState.completedStepIds,
      selectedComponent: externalState.selectedComponent,
      diagCount: externalState.diagnostics.length,
      latestDiag: externalState.diagnostics[0]?.id ?? null,
      readings: externalState.readings,
      isComplete: externalState.isComplete,
    });
    if (signature !== lastEmittedRef.current) {
      lastEmittedRef.current = signature;
      onLabStateChange(externalState);
    }
  }, [externalState, onLabStateChange]);

  const completedSteps = useMemo(() => computeCompletedStepIds(state), [state]);

  return (
    <div className="chemistry-lab">
      {/* Top Laboratory Navigation Bar */}
      <header className="chem-topbar">
        <div className="chem-topbar-left">
          {onBack && (
            <button
              type="button"
              className="chem-back-btn"
              onClick={onBack}
              aria-label="Back to LabVerse subjects"
            >
              <ArrowLeft size={14} />
              <span>Back</span>
            </button>
          )}
          <div className="chem-brand">
            <div className="chem-brand-icon">
              <FlaskConical size={16} />
            </div>
            <div>
              <div className="chem-brand-title">
                Chemistry Lab · {CHEMISTRY_EXPERIMENT.number}: Acid–Base Titration
              </div>
              <div className="chem-brand-sub">
                HCl (aq) + Standard 0.10 M NaOH (aq) · Phenolphthalein Indicator
              </div>
            </div>
          </div>
        </div>

        <div className="chem-topbar-right">
          <div className="chem-segmented" role="group" aria-label="Chemistry lab mode">
            <button
              type="button"
              className={state.mode === "guided" ? "is-active" : ""}
              onClick={() => state.setMode("guided")}
            >
              Guided
            </button>
            <button
              type="button"
              className={state.mode === "practice" ? "is-active" : ""}
              onClick={() => state.setMode("practice")}
            >
              Practice
            </button>
          </div>

          {onToggleLabBuddy && (
            <button
              type="button"
              className={`chem-labbuddy-toggle ${labBuddyEnabled ? "is-on" : "is-off"}`}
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

          <div className="chem-progress-pill">
            Steps: {completedSteps.length}/{guidanceSteps.length}
          </div>

          <button
            type="button"
            className="chem-icon-btn"
            onClick={() => state.resetApparatus()}
            title="Reset all laboratory apparatus and readings"
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>

          <button
            type="button"
            className="chem-icon-btn"
            onClick={() => setPanelCollapsed((c) => !c)}
            title={panelCollapsed ? "Show Educational Panel" : "Collapse Panel"}
            aria-label="Toggle Educational Panel"
          >
            {panelCollapsed ? (
              <PanelRightOpen size={15} />
            ) : (
              <PanelRightClose size={15} />
            )}
          </button>
        </div>
      </header>

      {/* Main Split Stage */}
      <div
        className={`chem-workspace ${
          panelCollapsed ? "is-panel-collapsed" : ""
        }`}
      >
        {/* Left Virtual Chemistry Workbench */}
        <section
          className="chem-stage"
          aria-label="Virtual Chemistry Titration Workbench"
        >
          {/* Live Educational Feedback / Mistake Alert Banner */}
          {state.activeAlert && (
            <div
              className={`chem-alert-banner is-${state.activeAlert.severity}`}
              role="status"
            >
              <div className="chem-alert-content">
                {state.activeAlert.severity === "error" ||
                state.activeAlert.severity === "warning" ? (
                  <AlertTriangle size={16} />
                ) : state.activeAlert.severity === "success" ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <Info size={16} />
                )}
                <div>
                  <div className="chem-alert-title">
                    {state.activeAlert.title}
                  </div>
                  <div className="chem-alert-msg">
                    {state.activeAlert.message}
                  </div>
                  <div className="chem-alert-tip">
                    Tip: {state.activeAlert.tip}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="chem-alert-close"
                onClick={() => state.dismissAlert()}
                aria-label="Dismiss notification"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* Interactive SVG Workbench */}
          <WorkbenchSvg />

          {/* Magnified Meniscus & Precision Titration Controls */}
          <MeniscusMagnifier />
        </section>

        {/* Right Collapsible Educational Sidebar */}
        {!panelCollapsed && (
          <aside className="chem-sidebar" aria-label="Chemistry Lab Companion">
            <nav className="chem-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "guide"}
                className={`chem-tab ${activeTab === "guide" ? "is-active" : ""}`}
                onClick={() => setActiveTab("guide")}
              >
                <BookOpen size={14} />
                <span>Guide</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "observations"}
                data-guide-id={activeTab !== "observations" ? "chem-calculate" : undefined}
                className={`chem-tab ${
                  activeTab === "observations" ? "is-active" : ""
                }`}
                onClick={() => setActiveTab("observations")}
              >
                <Table2 size={14} />
                <span>Obs &amp; Calc</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "viva"}
                className={`chem-tab ${activeTab === "viva" ? "is-active" : ""}`}
                onClick={() => setActiveTab("viva")}
              >
                <Award size={14} />
                <span>Viva</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "assistant"}
                className={`chem-tab ${
                  activeTab === "assistant" ? "is-active" : ""
                }`}
                onClick={() => setActiveTab("assistant")}
              >
                <Bot size={14} />
                <span>Assistant</span>
              </button>
            </nav>

            <div className="chem-sidebar-scroll">
              {activeTab === "guide" && <GuidePanel />}
              {activeTab === "observations" && <ObservationsPanel />}
              {activeTab === "viva" && <VivaPanel />}
              {activeTab === "assistant" && <AssistantPanel />}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};

export default ChemistryLab;
