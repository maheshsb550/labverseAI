import React, { useMemo, useState } from "react";
import {
  DEFAULT_HCL_VOLUME_ML,
  PHENOLPHTHALEIN_MAX_PH,
  PHENOLPHTHALEIN_MIN_PH,
  clamp,
  generateTheoreticalTitrationCurve,
} from "../engine/chemistryEngine";
import {
  getCalculationState,
  useChemistryStore,
} from "../store/useChemistryStore";

export const TitrationCurveSvg: React.FC = () => {
  const state = useChemistryStore();
  const calc = useMemo(() => getCalculationState(state), [state]);
  const [hoverVol, setHoverVol] = useState<number | null>(null);
  const [showTheoretical, setShowTheoretical] = useState<boolean>(true);

  // In Practice Mode, hide theoretical curve until calculation is submitted or revealed
  const canShowTheoretical =
    state.mode === "guided" ||
    state.calculationAttempt.revealed ||
    state.calculationAttempt.isCorrect === true;

  const maxVol = Math.max(
    40,
    Math.ceil((calc.equivalenceVolumeMl + 10) / 5) * 5,
    Math.ceil((state.flaskNaohAddedMl + 5) / 5) * 5
  );

  const theoreticalPoints = useMemo(() => {
    if (!canShowTheoretical || !showTheoretical) return [];
    return generateTheoreticalTitrationCurve({
      acidVolumeMl: state.flaskAcidVolumeMl || DEFAULT_HCL_VOLUME_ML,
      acidMolarity: state.hiddenAcidMolarity,
      baseMolarity: state.naohMolarity,
      maxVolumeMl: maxVol,
      extraWaterMl: state.flaskWaterVolumeMl,
    });
  }, [
    canShowTheoretical,
    showTheoretical,
    state.flaskAcidVolumeMl,
    state.hiddenAcidMolarity,
    state.naohMolarity,
    maxVol,
    state.flaskWaterVolumeMl,
  ]);

  const W = 380;
  const H = 205;
  const padL = 38;
  const padR = 14;
  const padT = 14;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xOf = (v: number) => padL + (clamp(v, 0, maxVol) / maxVol) * plotW;
  const yOf = (ph: number) => padT + ((14 - clamp(ph, 0, 14)) / 14) * plotH;

  const toPath = (pts: { volumeMl: number; pH: number }[]) =>
    pts
      .map(
        (p, idx) =>
          `${idx === 0 ? "M" : "L"} ${xOf(p.volumeMl).toFixed(1)} ${yOf(p.pH).toFixed(1)}`
      )
      .join(" ");

  const theoreticalPath = useMemo(
    () => (theoreticalPoints.length > 1 ? toPath(theoreticalPoints) : ""),
    [theoreticalPoints]
  );

  const measuredPath = useMemo(
    () =>
      state.measuredCurvePoints.length > 1
        ? toPath(state.measuredCurvePoints)
        : "",
    [state.measuredCurvePoints]
  );

  const hoverPoint = useMemo(() => {
    if (hoverVol === null) return null;
    const source =
      theoreticalPoints.length > 0
        ? theoreticalPoints
        : state.measuredCurvePoints;
    if (source.length === 0) return null;
    let nearest = source[0];
    let bestD = Math.abs(source[0].volumeMl - hoverVol);
    for (const p of source) {
      const d = Math.abs(p.volumeMl - hoverVol);
      if (d < bestD) {
        bestD = d;
        nearest = p;
      }
    }
    return nearest;
  }, [hoverVol, theoreticalPoints, state.measuredCurvePoints]);

  const bandTop = yOf(PHENOLPHTHALEIN_MAX_PH);
  const bandBottom = yOf(PHENOLPHTHALEIN_MIN_PH);

  return (
    <div className="chem-curve-card">
      <div className="chem-card-header-row">
        <div>
          <h4 className="chem-card-title">Interactive Titration Curve (25 °C)</h4>
          <p className="chem-card-sub">
            pH vs Volume of 0.10 M NaOH added (phenolphthalein band: pH 8.2–10.0)
          </p>
        </div>
        {canShowTheoretical && (
          <label className="chem-inline-check">
            <input
              type="checkbox"
              checked={showTheoretical}
              onChange={(e) => setShowTheoretical(e.target.checked)}
            />
            <span>Theory curve</span>
          </label>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chem-curve-svg"
        role="img"
        aria-label="Titration curve plotting pH against volume of NaOH added"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const svgX = ((e.clientX - rect.left) / rect.width) * W;
          if (svgX >= padL && svgX <= W - padR) {
            setHoverVol(((svgX - padL) / plotW) * maxVol);
          } else {
            setHoverVol(null);
          }
        }}
        onMouseLeave={() => setHoverVol(null)}
      >
        {/* Plot background */}
        <rect
          x={padL}
          y={padT}
          width={plotW}
          height={plotH}
          fill="#ffffff"
          stroke="#cbd5e1"
          strokeWidth="1"
        />

        {/* Horizontal pH gridlines */}
        {[0, 2, 4, 7, 10, 12, 14].map((ph) => {
          const y = yOf(ph);
          return (
            <g key={ph}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke={ph === 7 ? "#94a3b8" : "#e2e8f0"}
                strokeDasharray={ph === 7 ? "3 3" : undefined}
                strokeWidth={ph === 7 ? "1" : "0.7"}
              />
              <text
                x={padL - 5}
                y={y + 3}
                textAnchor="end"
                fontSize="8.5"
                fill="#64748b"
                fontFamily="ui-monospace, monospace"
              >
                {ph}
              </text>
            </g>
          );
        })}

        {/* Vertical volume gridlines */}
        {Array.from({ length: Math.floor(maxVol / 5) + 1 }, (_, i) => i * 5).map(
          (v) => {
            const x = xOf(v);
            return (
              <g key={v}>
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={padT + plotH}
                  stroke="#f1f5f9"
                  strokeWidth="0.8"
                />
                {v % 10 === 0 && (
                  <text
                    x={x}
                    y={H - 13}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="#64748b"
                    fontFamily="ui-monospace, monospace"
                  >
                    {v}
                  </text>
                )}
              </g>
            );
          }
        )}

        {/* Phenolphthalein indicator transition band (pH 8.2 – 10.0) */}
        <rect
          x={padL}
          y={bandTop}
          width={plotW}
          height={Math.max(2, bandBottom - bandTop)}
          fill="#ec4899"
          fillOpacity="0.16"
        />
        <text
          x={W - padR - 4}
          y={bandTop + 9}
          textAnchor="end"
          fontSize="7.5"
          fontWeight="600"
          fill="#be185d"
        >
          Phenolphthalein (pH 8.2–10.0)
        </text>

        {/* Theoretical curve (dashed slate/indigo) */}
        {theoreticalPath && (
          <path
            d={theoreticalPath}
            fill="none"
            stroke="#6366f1"
            strokeOpacity="0.55"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
        )}

        {/* Exact equivalence marker (pH 7.00) if theoretical visible */}
        {canShowTheoretical && showTheoretical && calc.equivalenceVolumeMl > 0 && (
          <g>
            <line
              x1={xOf(calc.equivalenceVolumeMl)}
              y1={padT}
              x2={xOf(calc.equivalenceVolumeMl)}
              y2={padT + plotH}
              stroke="#0d9488"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <circle
              cx={xOf(calc.equivalenceVolumeMl)}
              cy={yOf(7)}
              r="3.5"
              fill="#0d9488"
              stroke="#ffffff"
              strokeWidth="1"
            />
            <text
              x={xOf(calc.equivalenceVolumeMl) + 4}
              y={yOf(7) + 3}
              fontSize="7.5"
              fontWeight="700"
              fill="#0f766e"
            >
              Eq ({calc.equivalenceVolumeMl.toFixed(1)} mL, pH 7.0)
            </text>
          </g>
        )}

        {/* Live measured trajectory */}
        {measuredPath && (
          <path
            d={measuredPath}
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}

        {/* Recorded trial endpoint pins */}
        {state.trials.map((t) => (
          <circle
            key={t.trialNumber}
            cx={xOf(t.volumeConsumedMl)}
            cy={yOf(t.endpointPH)}
            r="3.8"
            fill={t.wasOvershot ? "#dc2626" : "#db2777"}
            stroke="#ffffff"
            strokeWidth="1.1"
          />
        ))}

        {/* Current live titration point */}
        {state.flaskAcidVolumeMl > 0 && (
          <circle
            cx={xOf(state.flaskNaohAddedMl)}
            cy={yOf(calc.pH)}
            r="4.8"
            fill="#2563eb"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        )}

        {/* Hover crosshair & tooltip */}
        {hoverPoint && (
          <g pointerEvents="none">
            <line
              x1={xOf(hoverPoint.volumeMl)}
              y1={padT}
              x2={xOf(hoverPoint.volumeMl)}
              y2={padT + plotH}
              stroke="#0f172a"
              strokeOpacity="0.35"
              strokeDasharray="2 2"
            />
            <circle
              cx={xOf(hoverPoint.volumeMl)}
              cy={yOf(hoverPoint.pH)}
              r="3.5"
              fill="#0f172a"
            />
            <rect
              x={clamp(xOf(hoverPoint.volumeMl) - 48, padL + 2, W - padR - 98)}
              y={padT + 4}
              width="96"
              height="20"
              rx="4"
              fill="#0f172a"
              fillOpacity="0.9"
            />
            <text
              x={clamp(xOf(hoverPoint.volumeMl), padL + 50, W - padR - 50)}
              y={padT + 17}
              textAnchor="middle"
              fontSize="8.5"
              fill="#f8fafc"
              fontFamily="ui-monospace, monospace"
            >
              {hoverPoint.volumeMl.toFixed(2)} mL · pH {hoverPoint.pH.toFixed(2)}
            </text>
          </g>
        )}

        {/* Axis labels */}
        <text
          x={padL + plotW / 2}
          y={H - 2}
          textAnchor="middle"
          fontSize="9"
          fontWeight="600"
          fill="#475569"
        >
          Volume of 0.10 M NaOH Added (mL)
        </text>
        <text
          x="11"
          y={padT + plotH / 2}
          textAnchor="middle"
          fontSize="9"
          fontWeight="600"
          fill="#475569"
          transform={`rotate(-90, 11, ${padT + plotH / 2})`}
        >
          pH
        </text>
      </svg>

      <div className="chem-curve-legend">
        <span>
          <i className="chem-dot dot-blue" /> Measured run
        </span>
        {canShowTheoretical && showTheoretical && (
          <span>
            <i className="chem-dot dot-indigo" /> Theoretical (25 °C)
          </span>
        )}
        <span>
          <i className="chem-dot dot-pink" /> Recorded endpoint
        </span>
      </div>
    </div>
  );
};
