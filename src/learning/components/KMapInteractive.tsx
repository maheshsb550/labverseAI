import { useState } from "react";
import { Eye, Layers, RotateCcw } from "lucide-react";
import { EXPERIMENT_1A } from "../data/experiment1a";

export function KMapInteractive() {
  const [activeGroup, setActiveGroup] = useState<"all" | "ab-bar" | "cd-bar" | "none">("all");
  const [revealedSteps, setRevealedSteps] = useState<number>(1);
  const { kmap, simplificationSteps } = EXPERIMENT_1A;

  const isCellInAbBar = (r: number) => r === 3;
  const isCellInCdBar = (c: number) => c === 3;

  const showAbBar = activeGroup === "all" || activeGroup === "ab-bar";
  const showCdBar = activeGroup === "all" || activeGroup === "cd-bar";

  return (
    <div className="kmap-card">
      <div className="kmap-header">
        <div>
          <h4 className="section-subtitle">4-Variable Karnaugh Map</h4>
          <p className="muted-text">
            {EXPERIMENT_1A.mintermsLabel} → <strong>{EXPERIMENT_1A.simplifiedExpression}</strong>
          </p>
        </div>
        <div className="kmap-group-toggles">
          <button
            type="button"
            className={`chip-btn ${activeGroup === "all" ? "is-active" : ""}`}
            onClick={() => setActiveGroup("all")}
          >
            <Layers size={13} />
            Both Quads
          </button>
          <button
            type="button"
            className={`chip-btn chip-indigo ${activeGroup === "ab-bar" ? "is-active" : ""}`}
            onClick={() => setActiveGroup("ab-bar")}
          >
            AB&apos;
          </button>
          <button
            type="button"
            className={`chip-btn chip-teal ${activeGroup === "cd-bar" ? "is-active" : ""}`}
            onClick={() => setActiveGroup("cd-bar")}
          >
            CD&apos;
          </button>
          <button
            type="button"
            className={`chip-btn ${activeGroup === "none" ? "is-active" : ""}`}
            onClick={() => setActiveGroup("none")}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="kmap-table-wrap">
        <table className="kmap-table" aria-label="4-Variable Karnaugh Map">
          <thead>
            <tr>
              <th className="kmap-corner">
                <span>AB \ CD</span>
              </th>
              {kmap.colHeaders.map((col) => (
                <th key={col} className="kmap-col-head">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {kmap.rowHeaders.map((rowLabel, r) => (
              <tr key={rowLabel}>
                <th className="kmap-row-head">{rowLabel}</th>
                {kmap.values[r].map((val, c) => {
                  const inAb = showAbBar && isCellInAbBar(r);
                  const inCd = showCdBar && isCellInCdBar(c);
                  const minterm = kmap.mintermIndices[r][c];
                  return (
                    <td
                      key={`${r}-${c}`}
                      className={`kmap-cell ${val === 1 ? "is-one" : "is-zero"} ${
                        inAb ? "group-ab" : ""
                      } ${inCd ? "group-cd" : ""}`}
                    >
                      <span className="kmap-minterm">m{minterm}</span>
                      <span className="kmap-val">{val}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="kmap-legend">
        <div className="legend-item">
          <span className="legend-swatch swatch-indigo" />
          <span>Last row (AB = 10) → <strong>AB&apos;</strong></span>
        </div>
        <div className="legend-item">
          <span className="legend-swatch swatch-teal" />
          <span>Last column (CD = 10) → <strong>CD&apos;</strong></span>
        </div>
      </div>

      <div className="simplification-box">
        <div className="simplification-header">
          <span className="simplification-title">Step-by-Step Simplification</span>
          <div className="simplification-actions">
            {revealedSteps < simplificationSteps.length ? (
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setRevealedSteps((n) => Math.min(simplificationSteps.length, n + 1))}
              >
                <Eye size={13} />
                Reveal Next ({revealedSteps}/{simplificationSteps.length})
              </button>
            ) : (
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setRevealedSteps(1)}
              >
                <RotateCcw size={13} />
                Collapse
              </button>
            )}
          </div>
        </div>
        <div className="simplification-list">
          {simplificationSteps.slice(0, revealedSteps).map((step) => (
            <div key={step.title} className="simplification-step">
              <strong>{step.title}</strong>
              <p>{step.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
