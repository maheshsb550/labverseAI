import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { SubjectDefinition, SubjectId } from "../data/subjects";
import { SubjectIllustration } from "./Illustrations";

interface SubjectCardsProps {
  subjects: SubjectDefinition[];
  progressMap: Partial<Record<SubjectId, number>>;
  hoveredSubject: SubjectId | null;
  onHoverSubject: (subjectId: SubjectId | null, el: HTMLElement | null) => void;
  registerCardRef: (subjectId: SubjectId, el: HTMLElement | null) => void;
  onSelectSubject: (subjectId: SubjectId) => void;
}

export function SubjectCards({
  subjects,
  progressMap,
  hoveredSubject,
  onHoverSubject,
  registerCardRef,
  onSelectSubject,
}: SubjectCardsProps) {
  return (
    <div className="lv-cards-grid" role="list" aria-label="Available laboratories">
      {subjects.map((subject) => {
        const pct = progressMap[subject.id];
        const hasProgress = typeof pct === "number";
        const isHovered = hoveredSubject === subject.id;

        return (
          <article
            key={subject.id}
            ref={(el) => registerCardRef(subject.id, el)}
            role="listitem"
            className={`lv-subject-card lv-accent-${subject.accent} ${
              isHovered ? "is-hovered" : ""
            }`}
            onMouseEnter={(e) => onHoverSubject(subject.id, e.currentTarget)}
            onMouseLeave={() => onHoverSubject(null, null)}
            onFocus={(e) => onHoverSubject(subject.id, e.currentTarget)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                onHoverSubject(null, null);
              }
            }}
            onClick={() => onSelectSubject(subject.id)}
          >
            {/* Animated subtle top accent highlight */}
            <span className="lv-card-highlight" aria-hidden="true" />

            <div className="lv-card-top">
              <span className="lv-short-badge">{subject.shortName}</span>
              {hasProgress ? (
                <span className="lv-progress-chip" aria-label={`Progress ${pct}%`}>
                  <CheckCircle2 size={12} />
                  <span>{pct}%</span>
                </span>
              ) : (
                <span className="lv-exp-count">
                  {subject.experimentCount} Lab Ready
                </span>
              )}
            </div>

            <div className="lv-card-illustration">
              <SubjectIllustration subject={subject.id} />
            </div>

            <div className="lv-card-body">
              <h2 className="lv-card-title">{subject.title}</h2>
              <p className="lv-card-desc">{subject.description}</p>
            </div>

            <div className="lv-card-footer">
              <span className="lv-card-exp-name" title={subject.experiment.title}>
                {subject.experiment.title}
              </span>
              <button
                type="button"
                className="lv-explore-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSubject(subject.id);
                }}
              >
                <span>Open</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
