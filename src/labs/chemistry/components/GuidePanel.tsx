import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  ShieldAlert,
  FlaskConical,
  BookOpen,
  Beaker,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import {
  CHEMISTRY_EXPERIMENT,
  PRACTICE_PRESETS,
  guidanceSteps,
} from "../data/experimentData";
import {
  computeCompletedStepIds,
  computeCurrentStepId,
  useChemistryStore,
} from "../store/useChemistryStore";

export const GuidePanel: React.FC = () => {
  const state = useChemistryStore();
  const [openSection, setOpenSection] = useState<
    "procedure" | "theory" | "apparatus" | "safety"
  >("procedure");

  const completedIds = useMemo(() => computeCompletedStepIds(state), [state]);
  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);
  const currentStepId = useMemo(
    () => computeCurrentStepId(completedIds),
    [completedIds]
  );

  return (
    <div className="chem-panel-stack">
      {/* Experiment Overview Card */}
      <section className="chem-card">
        <div className="chem-badge-row">
          <span className="chem-badge chem-badge-blue">
            {CHEMISTRY_EXPERIMENT.number}
          </span>
          <span className="chem-badge chem-badge-slate">
            Volumetric Analysis
          </span>
        </div>
        <h3 className="chem-section-heading">{CHEMISTRY_EXPERIMENT.title}</h3>
        <p className="chem-body-text">
          <strong>Aim:</strong> {CHEMISTRY_EXPERIMENT.aim}
        </p>

        {/* Balanced Chemical Equation Box */}
        <div className="chem-equation-box">
          <div className="chem-equation-label">Balanced Chemical Equation</div>
          <div className="chem-equation-main">{CHEMISTRY_EXPERIMENT.equation}</div>
          <div className="chem-equation-sub">
            Net Ionic: {CHEMISTRY_EXPERIMENT.ionicEquation} · Stoichiometry 1 : 1
          </div>
        </div>
      </section>

      {/* Practice Mode Unknown Sample Selector */}
      <section className="chem-card">
        <div className="chem-card-header-row">
          <h4 className="chem-card-title">
            <FlaskConical size={14} /> Acid Sample Selection
          </h4>
          <span className="chem-badge chem-badge-teal">
            {state.mode === "guided" ? "Guided Mode" : "Practice Mode"}
          </span>
        </div>
        <p className="chem-card-sub">
          {state.mode === "guided"
            ? "Default Sample A has a 0.10 M unknown HCl solution (equivalence at 20.00 mL). Switch to Practice Mode to test alternate hidden concentrations."
            : "Practice Mode hides the true HCl molarity until you submit your M₁V₁ = M₂V₂ calculation!"}
        </p>
        <div className="chem-preset-list">
          {PRACTICE_PRESETS.map((preset) => {
            const active = state.activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={`chem-preset-btn ${active ? "is-active" : ""}`}
                onClick={() => state.selectPreset(preset.id)}
              >
                <div className="chem-preset-top">
                  <strong>{preset.label}</strong>
                  <span className="chem-preset-diff">{preset.difficulty}</span>
                </div>
                <span className="chem-preset-desc">{preset.description}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Collapsible Procedure / Theory / Apparatus / Safety Accordion */}
      <section className="chem-card">
        <button
          type="button"
          className="chem-accordion-trigger"
          onClick={() => setOpenSection("procedure")}
        >
          <span>
            <CheckCircle2 size={14} /> Live Procedure Checklist ({completedIds.length}/
            {guidanceSteps.length})
          </span>
          {openSection === "procedure" ? (
            <ChevronDown size={15} />
          ) : (
            <ChevronRight size={15} />
          )}
        </button>

        {openSection === "procedure" && (
          <ol className="chem-step-list">
            {guidanceSteps.map((step, idx) => {
              const done = completedSet.has(step.id);
              const isCurrent = step.id === currentStepId && !done;
              return (
                <li
                  key={step.id}
                  className={`chem-step-item ${done ? "is-done" : ""} ${
                    isCurrent ? "is-current" : ""
                  }`}
                >
                  <span className="chem-step-icon">
                    {done ? (
                      <CheckCircle2 size={15} className="text-teal" />
                    ) : (
                      <Circle size={15} className={isCurrent ? "text-blue" : "text-muted"} />
                    )}
                  </span>
                  <div className="chem-step-body">
                    <div className="chem-step-title">
                      Step {idx + 1}
                      {isCurrent && (
                        <span className="chem-current-tag">Active</span>
                      )}
                    </div>
                    <p>{step.message}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="chem-card">
        <button
          type="button"
          className="chem-accordion-trigger"
          onClick={() =>
            setOpenSection(openSection === "theory" ? "procedure" : "theory")
          }
        >
          <span>
            <BookOpen size={14} /> Theory &amp; Indicator Principle
          </span>
          {openSection === "theory" ? (
            <ChevronDown size={15} />
          ) : (
            <ChevronRight size={15} />
          )}
        </button>
        {openSection === "theory" && (
          <ul className="chem-bullet-list">
            {CHEMISTRY_EXPERIMENT.theory.map((para, i) => (
              <li key={i}>{para}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="chem-card">
        <button
          type="button"
          className="chem-accordion-trigger"
          onClick={() =>
            setOpenSection(
              openSection === "apparatus" ? "procedure" : "apparatus"
            )
          }
        >
          <span>
            <Beaker size={14} /> Apparatus &amp; Reagents
          </span>
          {openSection === "apparatus" ? (
            <ChevronDown size={15} />
          ) : (
            <ChevronRight size={15} />
          )}
        </button>
        {openSection === "apparatus" && (
          <ul className="chem-bullet-list">
            {CHEMISTRY_EXPERIMENT.apparatus.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="chem-card chem-safety-card">
        <button
          type="button"
          className="chem-accordion-trigger"
          onClick={() =>
            setOpenSection(openSection === "safety" ? "procedure" : "safety")
          }
        >
          <span>
            <ShieldAlert size={14} className="text-amber" /> Laboratory Safety Reminders
          </span>
          {openSection === "safety" ? (
            <ChevronDown size={15} />
          ) : (
            <ChevronRight size={15} />
          )}
        </button>
        {openSection === "safety" && (
          <ul className="chem-bullet-list">
            {CHEMISTRY_EXPERIMENT.safetyReminders.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
