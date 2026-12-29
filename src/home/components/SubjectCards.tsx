import { ArrowRight, Layers } from "lucide-react";
import type { SubjectDefinition, SubjectId } from "../data/subjects";
import { SubjectIllustration } from "./Illustrations";

interface SubjectCardsProps {
  subjects: SubjectDefinition[];
  progressMap: Partial<Record<SubjectId, number>>;
  onSelectSubject: (subjectId: SubjectId) => void;
}

export function SubjectCards({
  subjects,
  progressMap,
  onSelectSubject,
}: SubjectCardsProps) {
  return (
    <div className="lv-cards-grid" role="list" aria-label="Available laboratories">
      {subjects.map((subject) => {
        const pct = progressMap[subject.id];
        const hasProgress = typeof pct === "number";

        return (
          <article
            key={subject.id}
            role="listitem"
            className={`lv-subject-card lv-accent-${subject.accent}`}
          >
            <div className="lv-card-top">
              <span className="lv-short-badge">{subject.shortName}</span>
              <span className="lv-exp-count">
                <Layers size={13} />
                {subject.experimentCount} Experiment
              </span>
            </div>

            <div className="lv-card-illustration">
              <SubjectIllustration subject={subject.id} />
            </div>

            <div className="lv-card-body">
              <h2 className="lv-card-title">{subject.title}</h2>
              <p className="lv-card-desc">{subject.description}</p>
              <div className="lv-card-exp-preview">
                <span className="lv-exp-label">Available:</span>{" "}
                <strong>{subject.experiment.title}</strong>
              </div>
            </div>

            <div className="lv-card-footer">
              {hasProgress ? (
                <div className="lv-progress-block" aria-label={`Progress ${pct}%`}>
                  <div className="lv-progress-row">
                    <span>Progress</span>
                    <strong>{pct}%</strong>
                  </div>
                  <div className="lv-progress-track">
                    <div
                      className="lv-progress-fill"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="lv-progress-empty">Ready to begin</div>
              )}

              <button
                type="button"
                className="lv-explore-btn"
                onClick={() => onSelectSubject(subject.id)}
              >
                <span>Explore Laboratory</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
