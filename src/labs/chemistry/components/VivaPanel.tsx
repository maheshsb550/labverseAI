import React from "react";
import { Award, CheckCircle2, XCircle, RotateCcw } from "lucide-react";
import { VIVA_QUESTIONS } from "../data/experimentData";
import { useChemistryStore } from "../store/useChemistryStore";

export const VivaPanel: React.FC = () => {
  const { vivaAnswers, vivaSubmitted, answerViva, submitViva, resetViva } =
    useChemistryStore();

  const answeredCount = Object.keys(vivaAnswers).length;
  const score = VIVA_QUESTIONS.reduce(
    (acc, q) => acc + (vivaAnswers[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  return (
    <div className="chem-panel-stack">
      <section className="chem-card">
        <div className="chem-card-header-row">
          <div>
            <h4 className="chem-card-title">
              <Award size={15} /> Experiment 01 Viva Voce (5 Questions)
            </h4>
            <p className="chem-card-sub">
              Test your understanding of titration stoichiometry, indicator pH
              transition, meniscus reading, and volumetric error analysis.
            </p>
          </div>
          {vivaSubmitted && (
            <span className="chem-score-pill">
              Score: {score} / {VIVA_QUESTIONS.length}
            </span>
          )}
        </div>

        <div className="chem-viva-list">
          {VIVA_QUESTIONS.map((q, idx) => {
            const selected = vivaAnswers[q.id];
            const isCorrect = selected === q.correctIndex;
            return (
              <div key={q.id} className="chem-viva-item">
                <div className="chem-viva-meta">
                  <span className="chem-badge chem-badge-slate">
                    Q{idx + 1} · {q.concept}
                  </span>
                </div>
                <p className="chem-viva-question">{q.question}</p>
                <div className="chem-viva-options">
                  {q.options.map((opt, optIdx) => {
                    const isPicked = selected === optIdx;
                    let statusClass = "";
                    if (vivaSubmitted) {
                      if (optIdx === q.correctIndex) statusClass = "is-correct";
                      else if (isPicked) statusClass = "is-wrong";
                    } else if (isPicked) {
                      statusClass = "is-selected";
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={vivaSubmitted}
                        className={`chem-viva-opt ${statusClass}`}
                        onClick={() => answerViva(q.id, optIdx)}
                      >
                        <span className="chem-viva-letter">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {vivaSubmitted && (
                  <div
                    className={`chem-viva-explain ${
                      isCorrect ? "is-correct" : "is-wrong"
                    }`}
                  >
                    <div className="chem-viva-explain-head">
                      {isCorrect ? (
                        <>
                          <CheckCircle2 size={14} /> Correct
                        </>
                      ) : (
                        <>
                          <XCircle size={14} /> Review Concept
                        </>
                      )}
                    </div>
                    <p>{q.explanation}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="chem-viva-footer">
          {!vivaSubmitted ? (
            <button
              type="button"
              className="chem-btn chem-btn-primary"
              disabled={answeredCount < VIVA_QUESTIONS.length}
              onClick={submitViva}
            >
              Submit Viva ({answeredCount}/{VIVA_QUESTIONS.length} Answered)
            </button>
          ) : (
            <button
              type="button"
              className="chem-btn chem-btn-secondary"
              onClick={resetViva}
            >
              <RotateCcw size={14} /> Retake Viva
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
