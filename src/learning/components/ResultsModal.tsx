import { Printer, X, CheckCircle2, AlertTriangle } from "lucide-react";
import { IS_MOCK_SIMULATOR } from "../adapter/SimulatorAdapter";
import type { SimulatorState } from "../adapter/types";
import { EXPERIMENT_1A } from "../data/experiment1a";
import { useLabStore } from "../store/useLabStore";

interface ResultsModalProps {
  open: boolean;
  onClose: () => void;
  simulatorState: SimulatorState | null;
}

export function ResultsModal({
  open,
  onClose,
  simulatorState,
}: ResultsModalProps) {
  const {
    mode,
    hintsUsed,
    mistakesEncountered,
    vivaSessions,
    sessionStartedAt,
  } = useLabStore();

  if (!open) return null;

  const matchedRows =
    simulatorState?.truthTable.filter((r) => r.correct).length ?? 0;
  const verifiedTotal = simulatorState?.truthTable.length ?? 0;
  const latestViva = vivaSessions[0] ?? null;
  const elapsedMinutes = Math.max(
    1,
    Math.round((Date.now() - sessionStartedAt) / 60000)
  );

  const circuitVerified =
    !IS_MOCK_SIMULATOR && verifiedTotal === 16 && Boolean(simulatorState?.isCorrect);

  const recommendations: string[] = [];
  if (IS_MOCK_SIMULATOR) {
    recommendations.push(
      "Connect the real simulator (src/simulator/) to earn verified hardware completion."
    );
  }
  if (verifiedTotal < 16) {
    recommendations.push(
      "Run 'Check Circuit' to verify all 16 truth table combinations."
    );
  } else if (matchedRows < 16) {
    recommendations.push(
      `Inspect the ${16 - matchedRows} mismatched truth table rows and check IC 7404 inverter wiring.`
    );
  }
  if (mistakesEncountered.length > 0) {
    recommendations.push(
      "Review the recorded circuit diagnostics before attempting Practice Mode."
    );
  }
  if (!latestViva) {
    recommendations.push("Complete a 5-question Viva session in the Viva tab.");
  } else if (latestViva.score < 4) {
    recommendations.push(
      "Retry the Viva session and review K-map quad grouping and 74xx pinouts."
    );
  }
  if (recommendations.length === 0) {
    recommendations.push("Excellent work! All experiment objectives are satisfied.");
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Experiment Results">
      <div className="modal-card results-modal printable-report">
        <div className="modal-header no-print">
          <div>
            <h3>Experiment Performance Report</h3>
            <p className="muted-text">
              {EXPERIMENT_1A.institution} • {EXPERIMENT_1A.courseCode}
            </p>
          </div>
          <div className="modal-header-actions">
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() => window.print()}
            >
              <Printer size={14} />
              Print Results
            </button>
            <button
              type="button"
              className="icon-btn-xs"
              onClick={onClose}
              aria-label="Close results"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="print-only-header">
          <h2>LabVerse AI — DDCO Experiment 1A Report</h2>
          <p>
            {EXPERIMENT_1A.institution} | Course: {EXPERIMENT_1A.courseCode} (
            {EXPERIMENT_1A.manualYear})
          </p>
        </div>

        <div className="report-grid">
          <div className="report-stat">
            <span className="report-label">Experiment Completion</span>
            <strong className="report-val">
              {circuitVerified ? (
                <span className="text-teal">
                  <CheckCircle2 size={15} /> Completed
                </span>
              ) : IS_MOCK_SIMULATOR ? (
                <span className="text-amber">
                  <AlertTriangle size={15} /> Demo Mode Only
                </span>
              ) : (
                "In Progress"
              )}
            </strong>
          </div>

          <div className="report-stat">
            <span className="report-label">Truth Table Matched</span>
            <strong className="report-val">
              {verifiedTotal === 16 ? `${matchedRows} / 16` : "Not Verified"}
            </strong>
          </div>

          <div className="report-stat">
            <span className="report-label">Viva Performance</span>
            <strong className="report-val">
              {latestViva ? `${latestViva.score} / ${latestViva.total}` : "Not Attempted"}
            </strong>
          </div>

          <div className="report-stat">
            <span className="report-label">Time Spent</span>
            <strong className="report-val">{elapsedMinutes} min</strong>
          </div>

          <div className="report-stat">
            <span className="report-label">Mode / Hints Used</span>
            <strong className="report-val">
              {mode === "guided" ? "Guided" : "Practice"} • {hintsUsed} hints
            </strong>
          </div>

          <div className="report-stat">
            <span className="report-label">Mistakes Encountered</span>
            <strong className="report-val">{mistakesEncountered.length}</strong>
          </div>
        </div>

        {mistakesEncountered.length > 0 && (
          <div className="report-section">
            <h4>Recorded Diagnostics / Mistakes</h4>
            <ul className="ref-list">
              {mistakesEncountered.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="report-section">
          <h4>Recommended Improvements</h4>
          <ul className="ref-list">
            {recommendations.map((rec, i) => (
              <li key={i}>{rec}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
