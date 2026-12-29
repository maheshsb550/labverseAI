import { useState } from "react";
import {
  ArrowLeft,
  Compass,
  Play,
  Sliders,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import type { LabMode, SubjectDefinition } from "../data/subjects";
import { SubjectIllustration } from "./Illustrations";

interface ExperimentViewProps {
  subject: SubjectDefinition;
  progress?: number;
  onBack: () => void;
  onStartExperiment: (mode: LabMode) => void;
}

export function ExperimentView({
  subject,
  progress,
  onBack,
  onStartExperiment,
}: ExperimentViewProps) {
  const [selectedMode, setSelectedMode] = useState<LabMode>("guided");
  const { experiment } = subject;

  return (
    <section
      className={`lv-experiment-view lv-accent-${subject.accent}`}
      aria-label={`${subject.title} Experiment Selection`}
    >
      <div className="lv-exp-topbar">
        <button type="button" className="lv-back-btn" onClick={onBack}>
          <ArrowLeft size={16} />
          <span>Back to Laboratories</span>
        </button>
        <div className="lv-exp-subject-meta">
          <span className="lv-short-badge">{subject.shortName}</span>
          <span className="lv-exp-subject-name">{subject.title}</span>
        </div>
      </div>

      <div className="lv-exp-panel">
        <div className="lv-exp-left">
          <div className="lv-exp-illustration-box">
            <SubjectIllustration subject={subject.id} />
          </div>

          <div className="lv-exp-meta-grid">
            <div className="lv-meta-item">
              <span className="lv-meta-label">Difficulty</span>
              <strong className="lv-meta-val">{experiment.difficulty}</strong>
            </div>
            <div className="lv-meta-item">
              <span className="lv-meta-label">Experiment</span>
              <strong className="lv-meta-val">{experiment.number}</strong>
            </div>
            {typeof progress === "number" && (
              <div className="lv-meta-item">
                <span className="lv-meta-label">Recorded Progress</span>
                <strong className="lv-meta-val">{progress}%</strong>
              </div>
            )}
          </div>
        </div>

        <div className="lv-exp-right">
          <div className="lv-exp-header">
            <span className="lv-exp-num-pill">{experiment.number}</span>
            <h1 className="lv-exp-title">{experiment.title}</h1>
            {experiment.subtitle && (
              <p className="lv-exp-subtitle">{experiment.subtitle}</p>
            )}
          </div>

          <div className="lv-exp-section">
            <h2 className="lv-section-label">Aim</h2>
            <p className="lv-exp-aim">{experiment.aim}</p>
          </div>

          <div className="lv-exp-section">
            <h2 className="lv-section-label">Required Components</h2>
            <ul className="lv-components-list">
              {experiment.components.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={14} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lv-exp-section">
            <h2 className="lv-section-label">Select Learning Mode</h2>
            <div className="lv-mode-grid" role="radiogroup" aria-label="Learning mode">
              <button
                type="button"
                role="radio"
                aria-checked={selectedMode === "guided"}
                className={`lv-mode-card ${selectedMode === "guided" ? "is-selected" : ""}`}
                onClick={() => setSelectedMode("guided")}
              >
                <div className="lv-mode-head">
                  <Compass size={16} />
                  <strong>Guided Mode</strong>
                </div>
                <p>
                  Step-by-step instructions, terminal highlights, and interactive guidance.
                </p>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={selectedMode === "practice"}
                className={`lv-mode-card ${selectedMode === "practice" ? "is-selected" : ""}`}
                onClick={() => setSelectedMode("practice")}
              >
                <div className="lv-mode-head">
                  <Sliders size={16} />
                  <strong>Practice Mode</strong>
                </div>
                <p>
                  Independent setup with optional hints and diagnostic verification.
                </p>
              </button>
            </div>
          </div>

          <div className="lv-exp-cta-row">
            <button
              type="button"
              className="lv-start-btn"
              onClick={() => onStartExperiment(selectedMode)}
            >
              <Play size={16} />
              <span>Start Experiment</span>
              <Sparkles size={14} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
