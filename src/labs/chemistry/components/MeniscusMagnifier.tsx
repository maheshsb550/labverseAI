import React, { useMemo } from "react";
import {
  Droplets,
  RefreshCw,
  ClipboardCheck,
  RotateCw,
  Gauge,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  BURETTE_CAPACITY_ML,
  clamp,
  roundTo,
} from "../engine/chemistryEngine";
import {
  getBuretteReadingMl,
  getCalculationState,
  useChemistryStore,
} from "../store/useChemistryStore";
import type { StopcockState } from "../types";

const STOPCOCK_OPTIONS: { value: StopcockState; label: string }[] = [
  { value: "closed", label: "Closed" },
  { value: "dropwise", label: "Dropwise" },
  { value: "slow", label: "Slow" },
  { value: "fast", label: "Fast" },
];

export const MeniscusMagnifier: React.FC = () => {
  const state = useChemistryStore();
  const calc = useMemo(() => getCalculationState(state), [state]);
  const readingMl = getBuretteReadingMl(state);

  // Magnifier window displays ±1.4 mL around current meniscus (0.1 mL fine graduations)
  const centerMl = state.buretteFilledOnce ? readingMl : 0;
  const pxPerMl = 52; // Crisp high-magnification scale
  const viewH = 144;
  const centerY = viewH / 2;

  const ticks = useMemo(() => {
    const startTenth = Math.max(0, Math.floor((centerMl - 1.5) * 10));
    const endTenth = Math.min(BURETTE_CAPACITY_ML * 10, Math.ceil((centerMl + 1.5) * 10));
    const items: { ml: number; y: number; kind: "major" | "half" | "minor" }[] = [];
    for (let t = startTenth; t <= endTenth; t++) {
      const ml = t / 10;
      const y = centerY + (ml - centerMl) * pxPerMl;
      const kind =
        t % 10 === 0 ? "major" : t % 5 === 0 ? "half" : "minor";
      items.push({ ml, y, kind });
    }
    return items;
  }, [centerMl, centerY]);

  const naohConsumedMl = roundTo(
    Math.max(0, readingMl - state.initialBuretteReadingMl),
    2
  );

  return (
    <div className="chem-control-strip">
      {/* Magnified Burette Meniscus Loupe */}
      <div className="chem-meniscus-card" aria-label="Magnified burette meniscus reader">
        <div className="chem-meniscus-header">
          <span className="chem-meniscus-title">
            <Gauge size={13} /> Burette Meniscus (6×)
          </span>
          <span className="chem-meniscus-readout">
            {state.buretteFilledOnce ? `${readingMl.toFixed(2)} mL` : "Empty"}
          </span>
        </div>

        <div className="chem-meniscus-body">
          <svg
            viewBox={`0 0 144 ${viewH}`}
            className="chem-meniscus-svg"
            role="img"
            aria-label={`Magnified burette reading ${readingMl.toFixed(2)} millilitres`}
          >
            <defs>
              <linearGradient id="mag-glass" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.45" />
                <stop offset="18%" stopColor="#ffffff" stopOpacity="0.7" />
                <stop offset="50%" stopColor="#f8fafc" stopOpacity="0.15" />
                <stop offset="86%" stopColor="#ffffff" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#64748b" stopOpacity="0.45" />
              </linearGradient>
              <clipPath id="mag-tube-clip">
                <rect x="34" y="4" width="76" height={viewH - 8} rx="3" />
              </clipPath>
            </defs>

            {/* White lab background card behind burette for clarity */}
            <rect x="0" y="0" width="144" height={viewH} rx="8" fill="#f8fafc" />

            {/* Clipped magnified liquid + meniscus */}
            <g clipPath="url(#mag-tube-clip)">
              {state.buretteFilledOnce && state.buretteVolumeMl > 0.01 && (
                <>
                  {/* Aqueous NaOH column below the meniscus */}
                  <path
                    d={`M 34 ${centerY - 7} Q 72 ${centerY + 7} 110 ${centerY - 7} L 110 ${viewH} L 34 ${viewH} Z`}
                    fill="#38bdf8"
                    fillOpacity="0.28"
                  />
                  {/* Upper meniscus edge reflection */}
                  <path
                    d={`M 34 ${centerY - 7} Q 72 ${centerY + 4} 110 ${centerY - 7}`}
                    fill="none"
                    stroke="#0ea5e9"
                    strokeOpacity="0.5"
                    strokeWidth="1.5"
                  />
                  {/* Dark refractive lower meniscus curve (the exact reading line!) */}
                  <path
                    d={`M 34 ${centerY - 5} Q 72 ${centerY + 7} 110 ${centerY - 5}`}
                    fill="none"
                    stroke="#0369a1"
                    strokeWidth="2.4"
                  />
                </>
              )}
            </g>

            {/* Glass cylinder walls */}
            <rect
              x="34"
              y="4"
              width="76"
              height={viewH - 8}
              rx="3"
              fill="url(#mag-glass)"
              stroke="#64748b"
              strokeWidth="1.4"
            />

            {/* Fine 0.1 mL graduation ticks */}
            {ticks.map((t) => {
              const len =
                t.kind === "major" ? 30 : t.kind === "half" ? 21 : 13;
              return (
                <g key={t.ml.toFixed(1)}>
                  <line
                    x1="34"
                    y1={t.y}
                    x2={34 + len}
                    y2={t.y}
                    stroke={t.kind === "major" ? "#0f172a" : "#475569"}
                    strokeWidth={t.kind === "major" ? "1.6" : "0.95"}
                  />
                  {t.kind === "major" && (
                    <text
                      x="115"
                      y={t.y + 4}
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="ui-monospace, monospace"
                      fill="#0f172a"
                    >
                      {t.ml.toFixed(0)}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Parallax-free Eye-Level Sightline aligned to bottom of meniscus */}
            <line
              x1="6"
              y1={centerY + 1}
              x2="138"
              y2={centerY + 1}
              stroke="#dc2626"
              strokeWidth="1.1"
              strokeDasharray="3 2.5"
            />
            <polygon
              points={`8,${centerY - 2.5} 15,${centerY + 1} 8,${centerY + 4.5}`}
              fill="#dc2626"
            />
          </svg>

          {/* Compact numeric telemetry right next to the loupe */}
          <div className="chem-telemetry-grid">
            <div className="chem-tele-item">
              <span>Trial</span>
              <strong>#{state.trialNumber}</strong>
            </div>
            <div className="chem-tele-item">
              <span>Initial</span>
              <strong>{state.initialBuretteReadingMl.toFixed(2)} mL</strong>
            </div>
            <div className="chem-tele-item">
              <span>Consumed</span>
              <strong className="text-blue">{naohConsumedMl.toFixed(2)} mL</strong>
            </div>
            <div className="chem-tele-item">
              <span>HCl Vol</span>
              <strong>{state.flaskAcidVolumeMl.toFixed(2)} mL</strong>
            </div>
            <div className="chem-tele-item chem-tele-ph">
              <span>
                pH (25 °C)
                <button
                  type="button"
                  className="chem-tiny-toggle"
                  onClick={() => state.setShowLivePH(!state.showLivePH)}
                  title={state.showLivePH ? "Hide live pH meter" : "Show live pH meter"}
                >
                  {state.showLivePH ? <Eye size={11} /> : <EyeOff size={11} />}
                </button>
              </span>
              <strong>
                {state.showLivePH
                  ? calc.pH.toFixed(2)
                  : "Hidden"}
              </strong>
            </div>
            <div className="chem-tele-item">
              <span>Indicator</span>
              <strong>{state.flaskIndicatorDrops} drops</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Stopcock & Precision Titration Controls */}
      <div className="chem-titration-controls">
        <div className="chem-control-row">
          <div className="chem-stopcock-panel" data-guide-id="chem-stopcock">
            <span className="chem-control-label">Stopcock Valve:</span>
            <div className="chem-segmented" role="group" aria-label="Stopcock flow rate">
              {STOPCOCK_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={state.stopcock === opt.value ? "is-active" : ""}
                  onClick={() => state.setStopcock(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            data-guide-id="chem-add-drop"
            className="chem-btn chem-btn-drop"
            onClick={() => state.addOneDrop()}
            title="Dispense a single precise 0.05 mL drop of NaOH"
          >
            <Droplets size={15} />
            <span>Add One Drop (+0.05 mL)</span>
          </button>

          <button
            type="button"
            data-guide-id="chem-swirl"
            className={`chem-btn chem-btn-swirl ${state.swirlIntensity > 0.15 ? "is-swirling" : ""}`}
            onClick={() => state.swirlFlask()}
            title="Swirl conical flask to mix solution thoroughly"
          >
            <RotateCw size={15} />
            <span>Swirl Flask</span>
          </button>
        </div>

        <div className="chem-control-row chem-control-row-secondary">
          <button
            type="button"
            data-guide-id="chem-record"
            className="chem-btn chem-btn-record"
            onClick={() => state.recordTrialReading()}
          >
            <ClipboardCheck size={15} />
            <span>Record Reading (Trial #{state.trialNumber})</span>
          </button>

          <button
            type="button"
            className="chem-btn chem-btn-secondary"
            onClick={() => state.startNextTrial(true)}
            title="Rinse flask and refill burette to 0.00 mL for the next trial"
          >
            <RefreshCw size={14} />
            <span>New Trial (Repeat)</span>
          </button>

          <div className="chem-moles-pill" title="Live stoichiometric moles in conical flask">
            <span>
              n(HCl)₀: <strong>{(calc.initialMolesHCl * 1000).toFixed(3)} mmol</strong>
            </span>
            <span>·</span>
            <span>
              n(NaOH): <strong>{(calc.addedMolesNaOH * 1000).toFixed(3)} mmol</strong>
            </span>
            {calc.remainingMolesHCl > 0 ? (
              <span className="chem-tag-acid">
                Acid left: {(calc.remainingMolesHCl * 1000).toFixed(3)} mmol
              </span>
            ) : calc.excessMolesNaOH > 0 ? (
              <span className="chem-tag-base">
                Excess OH⁻: {(calc.excessMolesNaOH * 1000).toFixed(3)} mmol
              </span>
            ) : (
              state.flaskAcidVolumeMl > 0 && (
                <span className="chem-tag-eq">Stoichiometric Equivalence!</span>
              )
            )}
          </div>
        </div>

        {/* Burette capacity visual progress bar */}
        <div className="chem-burette-bar-wrap" aria-hidden="true">
          <div className="chem-burette-bar-label">
            <span>Burette Remaining: {state.buretteVolumeMl.toFixed(2)} / 50.00 mL</span>
            <span>{clamp((state.buretteVolumeMl / BURETTE_CAPACITY_ML) * 100, 0, 100).toFixed(0)}% full</span>
          </div>
          <div className="chem-burette-bar-track">
            <div
              className="chem-burette-bar-fill"
              style={{
                width: `${clamp((state.buretteVolumeMl / BURETTE_CAPACITY_ML) * 100, 0, 100)}%`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
