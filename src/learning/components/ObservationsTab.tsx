import { CheckCircle2, XCircle, HelpCircle, Trash2, ClipboardCheck, ShieldCheck } from "lucide-react";
import { IS_MOCK_SIMULATOR } from "../adapter/SimulatorAdapter";
import type { LogicValue, SimulatorHandle, SimulatorState } from "../adapter/types";
import { EXPECTED_TRUTH_VALUES } from "../data/experiment1a";
import { useLabStore } from "../store/useLabStore";

interface ObservationsTabProps {
  simulatorState: SimulatorState | null;
  simulatorRef: React.RefObject<SimulatorHandle | null>;
  onRecordVerification: (state: SimulatorState) => void;
}

export function ObservationsTab({
  simulatorState,
  simulatorRef,
  onRecordVerification,
}: ObservationsTabProps) {
  const {
    manualObservations,
    recordManualObservation,
    clearManualObservations,
  } = useLabStore();

  const currentInputs = simulatorState?.inputs ?? [0, 0, 0, 0];
  const currentRowIndex =
    ((currentInputs[0] ?? 0) << 3) |
    ((currentInputs[1] ?? 0) << 2) |
    ((currentInputs[2] ?? 0) << 1) |
    (currentInputs[3] ?? 0);
  const liveObserved: LogicValue = simulatorState?.outputs[0] ?? "Z";

  const verifiedRows = simulatorState?.truthTable ?? [];
  const hasVerified = verifiedRows.length === 16;

  let matchedCount = 0;
  const rows = Array.from({ length: 16 }, (_, idx) => {
    const a = (idx >> 3) & 1;
    const b = (idx >> 2) & 1;
    const c = (idx >> 1) & 1;
    const d = idx & 1;
    const expected = EXPECTED_TRUTH_VALUES[idx];
    const verifiedRow = hasVerified ? verifiedRows[idx] : undefined;
    const observed: LogicValue | undefined = verifiedRow
      ? verifiedRow.observed
      : manualObservations[idx];

    const isUnknown = observed === undefined || observed === "X" || observed === "Z";
    const isCorrect = !isUnknown && observed === expected;
    if (isCorrect) matchedCount++;

    return {
      idx,
      a,
      b,
      c,
      d,
      expected,
      observed,
      isUnknown,
      isCorrect,
    };
  });

  const handleRecordCurrent = () => {
    // Observed values ALWAYS come from the actual simulator output, never expected values
    recordManualObservation(currentRowIndex, liveObserved);
  };

  const handleVerifyAll = () => {
    const next = simulatorRef.current?.verify();
    if (next) onRecordVerification(next);
  };

  return (
    <div className="tab-pane">
      {IS_MOCK_SIMULATOR && (
        <div className="mock-notice-banner">
          <span>
            <strong>Demonstration Data:</strong> Observed outputs are currently read from the
            temporary mock simulator. Completion is not awarded until integrated with the real
            simulator.
          </span>
        </div>
      )}

      <div className="obs-toolbar">
        <div className="obs-summary">
          <span className="obs-score">
            Matched: <strong>{matchedCount} / 16</strong>
          </span>
          <span className="muted-text">
            Live Input: <code>{currentInputs.slice(0, 4).join("")}</code> → Y ={" "}
            <code>{String(liveObserved)}</code>
          </span>
        </div>
        <div className="obs-actions">
          <button
            type="button"
            className="btn-secondary btn-xs"
            onClick={handleRecordCurrent}
            title="Record live simulator output for the current switch combination"
          >
            <ClipboardCheck size={13} />
            Record Current
          </button>
          <button
            type="button"
            className="btn-primary btn-xs"
            onClick={handleVerifyAll}
          >
            <ShieldCheck size={13} />
            Verify All (16)
          </button>
          <button
            type="button"
            className="btn-secondary btn-xs"
            onClick={() => clearManualObservations()}
            title="Clear manually recorded observations"
          >
            <Trash2 size={13} />
            Clear
          </button>
        </div>
      </div>

      <div className="truth-table-wrap">
        <table className="truth-table" aria-label="16-combination truth table">
          <thead>
            <tr>
              <th>A</th>
              <th>B</th>
              <th>C</th>
              <th>D</th>
              <th>Exp Y</th>
              <th>Obs Y</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isCurrent = r.idx === currentRowIndex;
              return (
                <tr
                  key={r.idx}
                  className={`${isCurrent ? "is-current-row" : ""} ${
                    r.observed !== undefined
                      ? r.isCorrect
                        ? "is-match"
                        : r.isUnknown
                        ? "is-unknown"
                        : "is-mismatch"
                      : ""
                  }`}
                  onClick={() => {
                    simulatorRef.current?.setInput(0, r.a as 0 | 1);
                    simulatorRef.current?.setInput(1, r.b as 0 | 1);
                    simulatorRef.current?.setInput(2, r.c as 0 | 1);
                    simulatorRef.current?.setInput(3, r.d as 0 | 1);
                  }}
                  title="Click row to apply this input combination on the trainer kit"
                >
                  <td>{r.a}</td>
                  <td>{r.b}</td>
                  <td>{r.c}</td>
                  <td>{r.d}</td>
                  <td className="mono-cell">{r.expected}</td>
                  <td className="mono-cell">
                    {r.observed === undefined ? "—" : String(r.observed)}
                  </td>
                  <td>
                    {r.observed === undefined ? (
                      <span className="status-tag tag-muted">Unrecorded</span>
                    ) : r.isUnknown ? (
                      <span className="status-tag tag-amber">
                        <HelpCircle size={12} /> {r.observed === "Z" ? "Off (Z)" : "Disc (X)"}
                      </span>
                    ) : r.isCorrect ? (
                      <span className="status-tag tag-teal">
                        <CheckCircle2 size={12} /> Pass
                      </span>
                    ) : (
                      <span className="status-tag tag-red">
                        <XCircle size={12} /> Fail
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
