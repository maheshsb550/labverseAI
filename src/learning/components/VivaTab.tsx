import { useMemo, useState } from "react";
import { Award, CheckCircle2, History, Play, RotateCcw, XCircle } from "lucide-react";
import { VIVA_QUESTION_BANK, type VivaQuestion } from "../data/vivaQuestions";
import { useLabStore, type VivaAttemptRecord } from "../store/useLabStore";

function pickRandomQuestions(count: number): VivaQuestion[] {
  const pool = [...VIVA_QUESTION_BANK];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export function VivaTab() {
  const { vivaSessions, addVivaSession } = useLabStore();
  const [questions, setQuestions] = useState<VivaQuestion[]>(() =>
    pickRandomQuestions(5)
  );
  const [started, setStarted] = useState(false);
  const [answerMode, setAnswerMode] = useState<"mcq" | "short">("mcq");
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [shortAnswers, setShortAnswers] = useState<Record<string, string>>({});
  const [submittedRecord, setSubmittedRecord] = useState<VivaAttemptRecord | null>(
    null
  );
  const [reviewingAttemptId, setReviewingAttemptId] = useState<string | null>(null);

  const startNewSession = () => {
    setQuestions(pickRandomQuestions(5));
    setSelected({});
    setShortAnswers({});
    setSubmittedRecord(null);
    setReviewingAttemptId(null);
    setStarted(true);
  };

  const handleSubmit = () => {
    const answers = questions.map((q) => {
      if (answerMode === "mcq") {
        const sel = selected[q.id] ?? null;
        return {
          questionId: q.id,
          question: q.question,
          selectedIndex: sel,
          correct: sel === q.correctIndex,
          explanation: q.explanation,
        };
      }
      const text = (shortAnswers[q.id] ?? "").toLowerCase().trim();
      const matched =
        text.length > 0 && q.keywords.some((kw) => text.includes(kw.toLowerCase()));
      return {
        questionId: q.id,
        question: q.question,
        selectedIndex: null,
        shortAnswer: shortAnswers[q.id] ?? "",
        correct: matched,
        explanation: q.explanation,
      };
    });

    const score = answers.filter((a) => a.correct).length;
    const record: VivaAttemptRecord = {
      id: `viva-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      score,
      total: questions.length,
      answers,
    };
    addVivaSession(record);
    setSubmittedRecord(record);
    setStarted(false);
  };

  const reviewedAttempt = useMemo(
    () => vivaSessions.find((s) => s.id === reviewingAttemptId) ?? null,
    [reviewingAttemptId, vivaSessions]
  );

  const activeReport = submittedRecord ?? reviewedAttempt;

  return (
    <div className="tab-pane">
      {!started && !activeReport && (
        <div className="viva-intro-card">
          <div className="viva-intro-head">
            <Award size={20} />
            <div>
              <h3 className="step-title">Experiment 1A Viva Voce</h3>
              <p className="muted-text">
                5 randomized questions drawn from a {VIVA_QUESTION_BANK.length}-question
                DDCO bank.
              </p>
            </div>
          </div>

          <div className="viva-mode-row">
            <span className="muted-text">Answer format:</span>
            <div className="segmented-control">
              <button
                type="button"
                className={answerMode === "mcq" ? "is-active" : ""}
                onClick={() => setAnswerMode("mcq")}
              >
                Multiple Choice
              </button>
              <button
                type="button"
                className={answerMode === "short" ? "is-active" : ""}
                onClick={() => setAnswerMode("short")}
              >
                Short Answer
              </button>
            </div>
          </div>

          <button type="button" className="btn-primary" onClick={startNewSession}>
            <Play size={15} />
            Start Viva Session
          </button>

          {vivaSessions.length > 0 && (
            <div className="viva-history-box">
              <div className="checklist-header">
                <History size={13} /> Previous Attempts ({vivaSessions.length})
              </div>
              {vivaSessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="viva-history-item"
                  onClick={() => setReviewingAttemptId(s.id)}
                >
                  <span>Attempt at {s.timestamp}</span>
                  <strong>
                    {s.score} / {s.total}
                  </strong>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {started && (
        <div className="viva-quiz-list">
          <div className="viva-quiz-header">
            <span>
              <strong>5 Questions</strong> ({answerMode === "mcq" ? "MCQ" : "Short Answer"})
            </span>
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() => setStarted(false)}
            >
              Cancel
            </button>
          </div>

          {questions.map((q, idx) => (
            <div key={q.id} className="viva-question-card">
              <div className="viva-q-topic">
                Q{idx + 1} • {q.topic}
              </div>
              <p className="viva-q-text">{q.question}</p>

              {answerMode === "mcq" ? (
                <div className="viva-options">
                  {q.options.map((opt, optIdx) => (
                    <label
                      key={opt}
                      className={`viva-option ${
                        selected[q.id] === optIdx ? "is-selected" : ""
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={selected[q.id] === optIdx}
                        onChange={() =>
                          setSelected((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  className="tutor-text-input"
                  placeholder="Type a concise technical answer…"
                  value={shortAnswers[q.id] ?? ""}
                  onChange={(e) =>
                    setShortAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                />
              )}
            </div>
          ))}

          <button type="button" className="btn-primary" onClick={handleSubmit}>
            Submit Viva
          </button>
        </div>
      )}

      {!started && activeReport && (
        <div className="viva-results-box">
          <div className="viva-score-banner">
            <div>
              <div className="viva-score-label">Viva Score</div>
              <div className="viva-score-value">
                {activeReport.score} / {activeReport.total}
              </div>
            </div>
            <div className="viva-result-actions">
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => {
                  setSubmittedRecord(null);
                  setReviewingAttemptId(null);
                }}
              >
                All Attempts
              </button>
              <button
                type="button"
                className="btn-primary btn-xs"
                onClick={startNewSession}
              >
                <RotateCcw size={13} />
                Retry Viva
              </button>
            </div>
          </div>

          <div className="viva-review-list">
            {activeReport.answers.map((ans, idx) => (
              <div
                key={ans.questionId}
                className={`viva-review-item ${ans.correct ? "is-pass" : "is-fail"}`}
              >
                <div className="viva-review-head">
                  {ans.correct ? (
                    <CheckCircle2 size={15} className="text-teal" />
                  ) : (
                    <XCircle size={15} className="text-red" />
                  )}
                  <strong>
                    Q{idx + 1}: {ans.question}
                  </strong>
                </div>
                {ans.shortAnswer !== undefined && (
                  <p className="muted-text">Your answer: {ans.shortAnswer || "—"}</p>
                )}
                <p className="viva-explanation">{ans.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
