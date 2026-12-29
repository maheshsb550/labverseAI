import { Printer, X, CheckCircle2 } from "lucide-react";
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
    verifiedTotal === 16 && Boolean(simulatorState?.isCorrect);

  const recommendations: string[] = [];
  if (verifiedTotal < 16) {
    recommendations.push(
      "Run 'Check Circuit' to verify all 16 truth table combinations."
    );
  } else if (matchedRows < 16) {
    recommendations.push(
      `Inspect the ${16 - matchedRows} mismatched truth table rows and trace B' (7404 Pin 2), D' (7404 Pin 4), AB' (7408 Pin 3), and CD' (7408 Pin 6).`
    );
  }
  const joinedMistakes = mistakesEncountered.join(" ").toLowerCase();
  if (joinedMistakes.includes("missing +5v") || joinedMistakes.includes("missing gnd") || joinedMistakes.includes("reversed power")) {
    recommendations.push(
      "Always verify TTL power polarity before testing: Pin 14 connects to +5V (VCC) and Pin 7 connects to GND."
    );
  }
  if (joinedMistakes.includes("short circuit") || joinedMistakes.includes("contention")) {
    recommendations.push(
      "Avoid tying two driving outputs together or shorting +5V to GND on the same wire net."
    );
  }
  if (joinedMistakes.includes("floating") || joinedMistakes.includes("not wired")) {
    recommendations.push(
      "Ensure every active gate input and Switches 1–4 (A, B, C, D) are explicitly connected before verification."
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
