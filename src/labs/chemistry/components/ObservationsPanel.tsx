import React, { useMemo } from "react";
import {
  Calculator,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Table2,
  Sparkles,
} from "lucide-react";
import {
  DEFAULT_HCL_VOLUME_ML,
  analyzeConcordantReadings,
  calculateAcidConcentration,
  calculatePercentageError,
} from "../engine/chemistryEngine";
import { useChemistryStore } from "../store/useChemistryStore";
import { TitrationCurveSvg } from "./TitrationCurveSvg";

const TOLERANCE_OPTIONS = [0.05, 0.1, 0.2];

export const ObservationsPanel: React.FC = () => {
  const state = useChemistryStore();
  const concordance = useMemo(
    () => analyzeConcordantReadings(state.trials, state.concordanceToleranceMl),
    [state.trials, state.concordanceToleranceMl]
  );

  const lastTrial = state.trials[state.trials.length - 1] ?? null;
  const recommendedVolume =
    concordance.meanVolumeMl ?? lastTrial?.volumeConsumedMl ?? null;
  const acidVol = lastTrial?.acidVolumeMl ?? DEFAULT_HCL_VOLUME_ML;
  const officialCalcM =
    recommendedVolume !== null
      ? calculateAcidConcentration(state.naohMolarity, recommendedVolume, acidVol)
      : null;
  const officialPctError =
    officialCalcM !== null
      ? calculatePercentageError(officialCalcM, state.hiddenAcidMolarity)
      : null;

  const { calculationAttempt } = state;

  return (
    <div className="chem-panel-stack">
      {/* Observation Table */}
      <section className="chem-card">
        <div className="chem-card-header-row">
          <div>
            <h4 className="chem-card-title">
              <Table2 size={14} /> Observation Table ({state.trials.length} / 3+ Trials)
            </h4>
            <p className="chem-card-sub">
              Standard NaOH = {state.naohMolarity.toFixed(2)} M · Pipetted HCl ={" "}
              {acidVol.toFixed(2)} mL
            </p>
          </div>
          <div className="chem-tolerance-box">
            <label htmlFor="chem-tol-select">Tolerance:</label>
            <select
              id="chem-tol-select"
              value={state.concordanceToleranceMl}
              onChange={(e) =>
                state.setConcordanceTolerance(parseFloat(e.target.value))
              }
            >
              {TOLERANCE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  ±{t.toFixed(2)} mL
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="chem-table-wrap">
          <table className="chem-obs-table">
            <thead>
              <tr>
                <th>Trial</th>
                <th>Initial (mL)</th>
                <th>Final (mL)</th>
                <th>Consumed (mL)</th>
                <th>Calc [HCl] (M)</th>
              </tr>
            </thead>
            <tbody>
              {state.trials.length === 0 ? (
                <tr>
                  <td colSpan={5} className="chem-table-empty">
                    No trials recorded yet. Reach the faint pink endpoint, close the
                    stopcock, and click <strong>Record Reading</strong>.
                  </td>
                </tr>
              ) : (
                state.trials.map((t) => {
                  const isConcordant = concordance.concordantTrialNumbers.includes(
                    t.trialNumber
                  );
                  return (
                    <tr
                      key={t.trialNumber}
                      className={
                        t.wasOvershot
                          ? "row-overshot"
                          : isConcordant
                          ? "row-concordant"
                          : ""
                      }
                    >
                      <td>
                        <strong>#{t.trialNumber}</strong>
                        {isConcordant && (
                          <span className="chem-mini-badge badge-teal">Conc.</span>
                        )}
                        {t.wasOvershot && (
                          <span className="chem-mini-badge badge-red">Over</span>
                        )}
                      </td>
                      <td>{t.initialReadingMl.toFixed(2)}</td>
                      <td>{t.finalReadingMl.toFixed(2)}</td>
                      <td>
                        <strong>{t.volumeConsumedMl.toFixed(2)}</strong>
                      </td>
                      <td>{t.calculatedConcentrationM.toFixed(4)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Concordance Banner */}
        <div
          className={`chem-concordance-bar ${
            concordance.hasConcordantPair ? "is-ok" : ""
          }`}
        >
          {concordance.hasConcordantPair ? (
            <>
              <CheckCircle2 size={15} className="text-teal" />
              <span>
                Concordant trials{" "}
                <strong>#{concordance.concordantTrialNumbers.join(", #")}</strong>{" "}
                (±{state.concordanceToleranceMl.toFixed(2)} mL) · Mean V(NaOH) ={" "}
                <strong>{concordance.meanVolumeMl?.toFixed(2)} mL</strong>
              </span>
            </>
          ) : (
            <>
              <AlertTriangle size={15} className="text-amber" />
              <span>
                {state.trials.length < 2
                  ? "Record at least 2–3 trials to check concordant readings."
                  : `Trials differ by more than ±${state.concordanceToleranceMl.toFixed(
                      2
                    )} mL. Run another careful trial!`}
              </span>
            </>
          )}
        </div>
      </section>

      {/* Interactive Titration Curve */}
      <TitrationCurveSvg />

      {/* Interactive Calculation & Result Panel (M1V1 = M2V2) */}
      <section className="chem-card" data-guide-id="chem-calculate">
        <div className="chem-card-header-row">
          <h4 className="chem-card-title">
            <Calculator size={14} /> Stoichiometry Calculation &amp; Result
          </h4>
          {recommendedVolume !== null && (
            <button
              type="button"
              className="chem-link-btn"
              onClick={() =>
                state.setCalculationInputs(
                  recommendedVolume.toFixed(2),
                  calculationAttempt.molarityInput
                )
              }
            >
              Use {concordance.hasConcordantPair ? "Concordant" : "Latest"} V (
              {recommendedVolume.toFixed(2)} mL)
            </button>
          )}
        </div>

        <div className="chem-formula-strip">
          <code>M₁V₁ = M₂V₂</code>
          <span>⇒</span>
          <code>
            M(HCl) = (M(NaOH) × V(NaOH)) / V(HCl)
          </code>
        </div>

        <div className="chem-knowns-row">
          <span>
            M₂ (NaOH) = <strong>{state.naohMolarity.toFixed(2)} M</strong>
          </span>
          <span>
            V₁ (HCl) = <strong>{acidVol.toFixed(2)} mL</strong>
          </span>
        </div>

        <div className="chem-calc-grid">
          <label className="chem-input-group">
            <span>Volume of NaOH consumed, V₂ (mL)</span>
            <input
              type="number"
              step="0.01"
              min="0"
              max="50"
              placeholder={
                recommendedVolume !== null
                  ? recommendedVolume.toFixed(2)
                  : "e.g. 20.05"
              }
              value={calculationAttempt.volumeInput}
              onChange={(e) =>
                state.setCalculationInputs(
                  e.target.value,
                  calculationAttempt.molarityInput
                )
              }
            />
          </label>

          <label className="chem-input-group">
            <span>Your Calculated M₁ [HCl] (mol/L)</span>
            <input
              type="number"
              step="0.0001"
              min="0"
              max="2"
              placeholder="e.g. 0.1003"
              value={calculationAttempt.molarityInput}
              onChange={(e) =>
                state.setCalculationInputs(
                  calculationAttempt.volumeInput,
                  e.target.value
                )
              }
            />
          </label>
        </div>

        <div className="chem-calc-actions">
          <button
            type="button"
            className="chem-btn chem-btn-primary"
            onClick={() => state.submitCalculation()}
          >
            <Sparkles size={14} /> Check My Calculation
          </button>
          <button
            type="button"
            className="chem-btn chem-btn-secondary"
            onClick={() => state.revealCalculation()}
          >
            <Eye size={14} /> Reveal Worked Solution
          </button>
        </div>

        {/* Feedback after attempt or reveal */}
        {(calculationAttempt.submitted || calculationAttempt.revealed) && (
          <div
            className={`chem-result-box ${
              calculationAttempt.isCorrect === true
                ? "is-success"
                : calculationAttempt.isCorrect === false &&
                  !calculationAttempt.revealed
                ? "is-error"
                : "is-info"
            }`}
          >
            {calculationAttempt.isCorrect === true && (
              <div className="chem-result-title">
                <CheckCircle2 size={15} /> Accurate Calculation!
              </div>
            )}
            {calculationAttempt.isCorrect === false &&
              !calculationAttempt.revealed && (
                <div className="chem-result-title">
                  <AlertTriangle size={15} /> Arithmetic Mismatch — Try Again
                </div>
              )}
            {calculationAttempt.revealed && (
              <div className="chem-result-title">
                Worked Solution &amp; Official Result
              </div>
            )}

            {(calculationAttempt.isCorrect === true ||
              calculationAttempt.revealed) && (() => {
                const usedVol =
                  parseFloat(calculationAttempt.volumeInput) ||
                  recommendedVolume ||
                  20;
                const exactFormulaM = calculateAcidConcentration(
                  state.naohMolarity,
                  usedVol,
                  acidVol
                );
                return (
                  <div className="chem-worked-lines">
                    <div>
                      M(HCl) = ({state.naohMolarity.toFixed(2)} M ×{" "}
                      {usedVol.toFixed(2)} mL) / {acidVol.toFixed(2)} mL ={" "}
                      <strong>{exactFormulaM.toFixed(4)} M</strong>
                    </div>
                    <div>
                      True Unknown [HCl]:{" "}
                      <strong>{state.hiddenAcidMolarity.toFixed(4)} M</strong> ·
                      Percentage Error:{" "}
                      <strong>
                        {(
                          calculationAttempt.percentageError ??
                          officialPctError ??
                          0
                        ).toFixed(2)}
                        %
                      </strong>
                    </div>
                  </div>
                );
              })()}
          </div>
        )}
      </section>
    </div>
  );
};
