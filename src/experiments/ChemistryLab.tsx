import { useMemo, useState } from "react";
import {
  ArrowLeft,
  FlaskConical,
  Droplets,
  RotateCcw,
  CheckCircle2,
  Beaker,
  Info,
} from "lucide-react";

interface ChemistryLabProps {
  onBackHome: () => void;
}

// Strong acid (25 mL of 0.1 M HCl) titrated with strong base (0.1 M NaOH)
function calculatePH(naohMl: number, hclMolarity = 0.1, hclVolMl = 25, naohMolarity = 0.1): number {
  const molesAcid = (hclMolarity * hclVolMl) / 1000;
  const molesBase = (naohMolarity * naohMl) / 1000;
  const totalVolL = (hclVolMl + naohMl) / 1000;

  if (Math.abs(molesAcid - molesBase) < 1e-7) {
    return 7.0;
  }
  if (molesAcid > molesBase) {
    const hConc = (molesAcid - molesBase) / totalVolL;
    return Math.max(0.5, -Math.log10(hConc));
  }
  const ohConc = (molesBase - molesAcid) / totalVolL;
  const pOH = -Math.log10(ohConc);
  return Math.min(13.5, 14 - pOH);
}

function getSolutionColor(ph: number): { fill: string; label: string; glow: string } {
  if (ph < 8.2) {
    return {
      fill: "rgba(224, 242, 254, 0.55)",
      label: "Colorless (Acidic / Neutral)",
      glow: "rgba(56, 189, 248, 0.25)",
    };
  }
  if (ph < 9.2) {
    return {
      fill: "rgba(244, 114, 182, 0.45)",
      label: "Faint Pink (Endpoint Reached!)",
      glow: "rgba(244, 114, 182, 0.45)",
    };
  }
  return {
    fill: "rgba(219, 39, 119, 0.72)",
    label: "Deep Magenta (Excess Base)",
    glow: "rgba(219, 39, 119, 0.45)",
  };
}

export function ChemistryLab({ onBackHome }: ChemistryLabProps) {
  const [naohMl, setNaohMl] = useState(0);
  const [hclMolarity, setHclMolarity] = useState(0.1);
  const [observations, setObservations] = useState<Array<{ vol: number; ph: number; note: string }>>([]);

  const equivalenceMl = Number(((hclMolarity * 25) / 0.1).toFixed(1));
  const ph = useMemo(() => calculatePH(naohMl, hclMolarity, 25, 0.1), [naohMl, hclMolarity]);
  const colorState = getSolutionColor(ph);
  const isAtEndpoint = Math.abs(naohMl - equivalenceMl) <= 0.6;

  // Build titration curve SVG path
  const curvePoints = useMemo(() => {
    const pts: string[] = [];
    for (let v = 0; v <= 50; v += 0.5) {
      const yPh = calculatePH(v, hclMolarity, 25, 0.1);
      const x = 36 + (v / 50) * 320;
      const y = 180 - (yPh / 14) * 155;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(" ");
  }, [hclMolarity]);

  const currentX = 36 + (naohMl / 50) * 320;
  const currentY = 180 - (ph / 14) * 155;

  const addDrops = (delta: number) => {
    setNaohMl((prev) => Number(Math.min(50, Math.max(0, prev + delta)).toFixed(1)));
  };

  const recordReading = () => {
    setObservations((prev) => [
      { vol: naohMl, ph: Number(ph.toFixed(2)), note: colorState.label },
      ...prev.slice(0, 7),
    ]);
  };

  const resetLab = () => {
    setNaohMl(0);
    setObservations([]);
  };

  return (
    <div className="mini-lab-shell theme-chemistry">
      <header className="mini-lab-topbar">
        <div className="mini-lab-top-left">
          <button type="button" className="home-back-btn" onClick={onBackHome}>
            <ArrowLeft size={16} />
            <span>All Subjects</span>
          </button>
          <div className="mini-lab-divider" />
          <div className="mini-lab-brand">
            <div className="mini-lab-icon">
              <FlaskConical size={17} />
            </div>
            <div>
              <div className="mini-lab-title">Chemistry — Acid-Base Titration</div>
              <div className="mini-lab-sub">CHEM-101 • 0.1 M NaOH vs 25 mL HCl (Phenolphthalein)</div>
            </div>
          </div>
        </div>

        <div className="mini-lab-top-right">
          <div className={`mini-status-pill ${isAtEndpoint ? "is-success" : ""}`}>
            {isAtEndpoint ? (
              <>
                <CheckCircle2 size={14} /> Endpoint Zone (~{equivalenceMl} mL)
              </>
            ) : (
              <>pH {ph.toFixed(2)} • {naohMl.toFixed(1)} mL added</>
            )}
          </div>
          <button type="button" className="mini-btn-ghost" onClick={resetLab}>
            <RotateCcw size={15} />
            <span>Reset</span>
          </button>
        </div>
      </header>

      <main className="mini-lab-grid">
        {/* Interactive Apparatus Bench */}
        <section className="mini-lab-stage">
          <div className="chem-bench-layout">
            <div className="chem-apparatus-card">
              <div className="mini-card-label">Virtual Burette &amp; Conical Flask</div>
              <svg viewBox="0 0 260 320" className="chem-svg" role="img" aria-label="Titration apparatus">
                {/* Retort stand */}
                <rect x="24" y="290" width="212" height="10" rx="4" fill="#334155" />
                <rect x="44" y="24" width="8" height="270" rx="3" fill="#475569" />
                <rect x="52" y="70" width="76" height="8" rx="3" fill="#64748b" />

                {/* Burette tube */}
                <rect x="118" y="24" width="24" height="140" rx="4" fill="#0f172a" stroke="#94a3b8" strokeWidth="2" />
                {/* Burette liquid */}
                <rect
                  x="120"
                  y={32 + (naohMl / 50) * 120}
                  width="20"
                  height={Math.max(4, 130 - (naohMl / 50) * 120)}
                  fill="#38bdf8"
                  opacity="0.72"
                />
                {/* Tick marks */}
                {[0, 10, 20, 30, 40, 50].map((tick) => {
                  const y = 32 + (tick / 50) * 120;
                  return (
                    <g key={tick}>
                      <line x1="142" y1={y} x2="150" y2={y} stroke="#94a3b8" strokeWidth="1.2" />
                      <text x="154" y={y + 3} fontSize="9" fill="#94a3b8" fontFamily="JetBrains Mono">
                        {tick} mL
                      </text>
                    </g>
                  );
                })}

                {/* Stopcock */}
                <path d="M126 164 L134 164 L131 182 L129 182 Z" fill="#cbd5e1" />
                <rect x="114" y="168" width="32" height="6" rx="3" fill="#10b981" />

                {/* Falling droplet indicator */}
                {naohMl > 0 && naohMl < 50 && (
                  <circle cx="130" cy="196" r="3" fill="#38bdf8">
                    <animate attributeName="cy" values="185;235" dur="1.1s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.9;0.1" dur="1.1s" repeatCount="indefinite" />
                  </circle>
                )}

                {/* Conical Flask */}
                <defs>
                  <clipPath id="flask-clip">
                    <path d="M115 205 L145 205 L178 278 Q182 288 170 288 L90 288 Q78 288 82 278 Z" />
                  </clipPath>
                </defs>

                {/* Liquid inside flask */}
                <g clipPath="url(#flask-clip)">
                  <rect
                    x="74"
                    y={264 - (naohMl / 50) * 32}
                    width="112"
                    height={36 + (naohMl / 50) * 32}
                    fill={colorState.fill}
                    style={{ transition: "fill 0.25s ease, y 0.2s ease" }}
                  />
                </g>

                {/* Flask outline */}
                <path
                  d="M115 194 L115 206 L82 278 Q78 288 90 288 L170 288 Q182 288 178 278 L145 206 L145 194"
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth="2.5"
                />
                <line x1="110" y1="194" x2="150" y2="194" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
              </svg>

              <div className="chem-color-readout" style={{ boxShadow: `0 0 24px ${colorState.glow}` }}>
                <span className="chem-swatch" style={{ background: colorState.fill }} />
                <div>
                  <div className="chem-readout-title">{colorState.label}</div>
                  <div className="chem-readout-sub">
                    Total Flask Volume: {(25 + naohMl).toFixed(1)} mL
                  </div>
                </div>
              </div>
            </div>

            {/* Live Titration Curve */}
            <div className="chem-curve-card">
              <div className="mini-card-label">Live pH Titration Curve</div>
              <svg viewBox="0 0 380 210" className="chem-curve-svg">
                {/* Grid lines */}
                {[0, 3.5, 7, 10.5, 14].map((val) => {
                  const y = 180 - (val / 14) * 155;
                  return (
                    <g key={val}>
                      <line x1="36" y1={y} x2="356" y2={y} stroke="rgba(148,163,184,0.16)" strokeDasharray="3 3" />
                      <text x="28" y={y + 3} textAnchor="end" fontSize="9.5" fill="#94a3b8" fontFamily="JetBrains Mono">
                        {val}
                      </text>
                    </g>
                  );
                })}
                {/* Axes */}
                <line x1="36" y1="22" x2="36" y2="180" stroke="#64748b" strokeWidth="1.5" />
                <line x1="36" y1="180" x2="356" y2="180" stroke="#64748b" strokeWidth="1.5" />

                {/* Equivalence reference line */}
                <line
                  x1={36 + (equivalenceMl / 50) * 320}
                  y1="24"
                  x2={36 + (equivalenceMl / 50) * 320}
                  y2="180"
                  stroke="#10b981"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                />

                {/* Curve */}
                <polyline
                  fill="none"
                  stroke="#2dd4bf"
                  strokeWidth="2.5"
                  points={curvePoints}
                />

                {/* Current marker */}
                <circle cx={currentX} cy={currentY} r="5.5" fill="#10b981" stroke="#ffffff" strokeWidth="2" />

                <text x="196" y="202" textAnchor="middle" fontSize="10.5" fill="#94a3b8">
                  Volume of 0.1 M NaOH Added (mL)
                </text>
              </svg>

              <div className="chem-kpi-row">
                <div className="mini-kpi">
                  <span>Current pH</span>
                  <strong>{ph.toFixed(2)}</strong>
                </div>
                <div className="mini-kpi">
                  <span>NaOH Added</span>
                  <strong>{naohMl.toFixed(1)} mL</strong>
                </div>
                <div className="mini-kpi">
                  <span>Equivalence Pt</span>
                  <strong>{equivalenceMl.toFixed(1)} mL</strong>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Controls & Observations Panel */}
        <aside className="mini-lab-sidebar">
          <div className="mini-panel-box">
            <h3>
              <Droplets size={16} /> Burette Dispenser
            </h3>
            <label className="mini-slider-label">
              <span>NaOH Volume Dispensed</span>
              <strong>{naohMl.toFixed(1)} mL</strong>
            </label>
            <input
              type="range"
              min={0}
              max={50}
              step={0.1}
              value={naohMl}
              onChange={(e) => setNaohMl(Number(e.target.value))}
              className="mini-range"
            />

            <div className="mini-btn-grid">
              <button type="button" className="mini-btn-primary" onClick={() => addDrops(0.2)}>
                +0.2 mL (Drop)
              </button>
              <button type="button" className="mini-btn-primary" onClick={() => addDrops(1)}>
                +1.0 mL
              </button>
              <button type="button" className="mini-btn-secondary" onClick={() => addDrops(5)}>
                +5.0 mL
              </button>
              <button type="button" className="mini-btn-secondary" onClick={recordReading}>
                Log Reading
              </button>
            </div>
          </div>

          <div className="mini-panel-box">
            <h3>
              <Beaker size={16} /> Analyte Concentration (HCl)
            </h3>
            <label className="mini-slider-label">
              <span>HCl Molarity (25 mL)</span>
              <strong>{hclMolarity.toFixed(2)} M</strong>
            </label>
            <input
              type="range"
              min={0.05}
              max={0.16}
              step={0.01}
              value={hclMolarity}
              onChange={(e) => setHclMolarity(Number(e.target.value))}
              className="mini-range"
            />
            <p className="mini-helper-text">
              <Info size={13} /> Change HCl concentration to shift the equivalence point and test
              finding the faint-pink phenolphthalein endpoint.
            </p>
          </div>

          <div className="mini-panel-box">
            <h3>Observation Log</h3>
            {observations.length === 0 ? (
              <p className="mini-empty-note">
                Dispense NaOH and click <strong>Log Reading</strong> to capture data points.
              </p>
            ) : (
              <div className="mini-log-list">
                {observations.map((obs, idx) => (
                  <div key={`${obs.vol}-${idx}`} className="mini-log-row">
                    <span>{obs.vol.toFixed(1)} mL</span>
                    <strong>pH {obs.ph.toFixed(2)}</strong>
                    <span className="mini-log-note">{obs.note.split(" ")[0]}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
