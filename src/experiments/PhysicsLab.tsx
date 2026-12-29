import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Atom, Play, Pause, RotateCcw } from "lucide-react";

interface PhysicsLabProps {
  onBackHome: () => void;
}

const GRAVITY_PRESETS = [
  { label: "Earth", g: 9.81 },
  { label: "Moon", g: 1.62 },
  { label: "Mars", g: 3.71 },
  { label: "Jupiter", g: 24.79 },
];

export function PhysicsLab({ onBackHome }: PhysicsLabProps) {
  const [lengthM, setLengthM] = useState(1.4);
  const [gravity, setGravity] = useState(9.81);
  const [damping, setDamping] = useState(0.08);
  const [initialDeg, setInitialDeg] = useState(35);
  const [running, setRunning] = useState(true);

  const [telemetry, setTelemetry] = useState({
    angleDeg: 35,
    angularVel: 0,
    kineticRatio: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paramsRef = useRef({ lengthM, gravity, damping, running });
  const simRef = useRef({
    theta: (35 * Math.PI) / 180,
    omega: 0,
    trail: [] as Array<{ x: number; y: number }>,
  });

  useEffect(() => {
    paramsRef.current = { lengthM, gravity, damping, running };
  }, [lengthM, gravity, damping, running]);

  const theoreticalPeriod = 2 * Math.PI * Math.sqrt(lengthM / gravity);
  const frequency = 1 / theoreticalPeriod;

  const resetPendulum = (deg = initialDeg) => {
    simRef.current.theta = (deg * Math.PI) / 180;
    simRef.current.omega = 0;
    simRef.current.trail = [];
    setTelemetry({ angleDeg: deg, angularVel: 0, kineticRatio: 0 });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let uiTick = 0;

    const step = (now: number) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;

      const { lengthM: L, gravity: g, damping: damp, running: isRunning } = paramsRef.current;
      const state = simRef.current;

      if (isRunning) {
        // Semi-implicit Euler integration for stable pendulum oscillation
        const substeps = 4;
        const h = dt / substeps;
        for (let i = 0; i < substeps; i++) {
          const alpha = -(g / L) * Math.sin(state.theta) - damp * state.omega;
          state.omega += alpha * h;
          state.theta += state.omega * h;
        }
      }

      const w = canvas.width;
      const hCanvas = canvas.height;
      ctx.clearRect(0, 0, w, hCanvas);

      // Subtle physics grid
      ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, hCanvas);
        ctx.stroke();
      }
      for (let y = 0; y < hCanvas; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const pivotX = w / 2;
      const pivotY = 58;
      const pxPerMeter = 128;
      const rodPx = Math.min(hCanvas - 105, Math.max(85, L * pxPerMeter));
      const bobX = pivotX + rodPx * Math.sin(state.theta);
      const bobY = pivotY + rodPx * Math.cos(state.theta);

      if (isRunning) {
        state.trail.push({ x: bobX, y: bobY });
        if (state.trail.length > 52) state.trail.shift();
      }

      // Vertical reference line
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(pivotX, pivotY + rodPx + 24);
      ctx.stroke();
      ctx.setLineDash([]);

      // Angle arc
      ctx.strokeStyle = "rgba(168, 85, 247, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      const startAngle = Math.PI / 2;
      const endAngle = Math.PI / 2 - state.theta;
      ctx.arc(pivotX, pivotY, 44, Math.min(startAngle, endAngle), Math.max(startAngle, endAngle));
      ctx.stroke();

      // Motion trail
      for (let i = 1; i < state.trail.length; i++) {
        const alpha = (i / state.trail.length) * 0.55;
        ctx.strokeStyle = `rgba(168, 85, 247, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(state.trail[i - 1].x, state.trail[i - 1].y);
        ctx.lineTo(state.trail[i].x, state.trail[i].y);
        ctx.stroke();
      }

      // Support beam
      ctx.fillStyle = "#334155";
      ctx.fillRect(pivotX - 75, pivotY - 12, 150, 12);

      // Rod
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      // Pivot bolt
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 6, 0, Math.PI * 2);
      ctx.fill();

      // Bob glow & sphere
      const glow = ctx.createRadialGradient(bobX, bobY, 4, bobX, bobY, 34);
      glow.addColorStop(0, "rgba(168, 85, 247, 0.65)");
      glow.addColorStop(1, "rgba(168, 85, 247, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bobX, bobY, 34, 0, Math.PI * 2);
      ctx.fill();

      const bobGrad = ctx.createRadialGradient(bobX - 6, bobY - 6, 3, bobX, bobY, 20);
      bobGrad.addColorStop(0, "#e9d5ff");
      bobGrad.addColorStop(0.45, "#a855f7");
      bobGrad.addColorStop(1, "#581c87");
      ctx.fillStyle = bobGrad;
      ctx.beginPath();
      ctx.arc(bobX, bobY, 19, 0, Math.PI * 2);
      ctx.fill();

      uiTick += 1;
      if (uiTick % 4 === 0) {
        const ke = 0.5 * L * L * state.omega * state.omega;
        const pe = g * L * (1 - Math.cos(state.theta));
        const total = ke + pe;
        setTelemetry({
          angleDeg: (state.theta * 180) / Math.PI,
          angularVel: state.omega,
          kineticRatio: total > 1e-5 ? Math.min(100, (ke / total) * 100) : 0,
        });
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="mini-lab-shell theme-physics">
      <header className="mini-lab-topbar">
        <div className="mini-lab-top-left">
          <button type="button" className="home-back-btn" onClick={onBackHome}>
            <ArrowLeft size={16} />
            <span>All Subjects</span>
          </button>
          <div className="mini-lab-divider" />
          <div className="mini-lab-brand">
            <div className="mini-lab-icon">
              <Atom size={17} />
            </div>
            <div>
              <div className="mini-lab-title">Physics — Simple Pendulum &amp; Harmonic Motion</div>
              <div className="mini-lab-sub">PHY-102 • Period T = 2π√(L/g) • Energy Exchange Analyzer</div>
            </div>
          </div>
        </div>

        <div className="mini-lab-top-right">
          <button
            type="button"
            className="mini-btn-primary"
            onClick={() => setRunning((r) => !r)}
          >
            {running ? <Pause size={14} /> : <Play size={14} />}
            <span>{running ? "Pause" : "Resume"}</span>
          </button>
          <button
            type="button"
            className="mini-btn-ghost"
            onClick={() => resetPendulum(initialDeg)}
          >
            <RotateCcw size={15} />
            <span>Release Again</span>
          </button>
        </div>
      </header>

      <main className="mini-lab-grid">
        <section className="mini-lab-stage">
          <div className="physics-stage-wrap">
            <canvas
              ref={canvasRef}
              width={680}
              height={390}
              className="physics-canvas"
            />
            <div className="physics-kpi-strip">
              <div className="mini-kpi">
                <span>Theoretical Period (T)</span>
                <strong>{theoreticalPeriod.toFixed(2)} s</strong>
              </div>
              <div className="mini-kpi">
                <span>Frequency (f)</span>
                <strong>{frequency.toFixed(2)} Hz</strong>
              </div>
              <div className="mini-kpi">
                <span>Live Angle (θ)</span>
                <strong>{telemetry.angleDeg.toFixed(1)}°</strong>
              </div>
              <div className="mini-kpi">
                <span>Angular Vel (ω)</span>
                <strong>{telemetry.angularVel.toFixed(2)} rad/s</strong>
              </div>
            </div>
          </div>
        </section>

        <aside className="mini-lab-sidebar">
          <div className="mini-panel-box">
            <h3>Pendulum Parameters</h3>

            <label className="mini-slider-label">
              <span>String Length (L)</span>
              <strong>{lengthM.toFixed(2)} m</strong>
            </label>
            <input
              type="range"
              min={0.5}
              max={2.4}
              step={0.05}
              value={lengthM}
              onChange={(e) => setLengthM(Number(e.target.value))}
              className="mini-range"
            />

            <label className="mini-slider-label">
              <span>Gravity (g)</span>
              <strong>{gravity.toFixed(2)} m/s²</strong>
            </label>
            <input
              type="range"
              min={1.5}
              max={25}
              step={0.1}
              value={gravity}
              onChange={(e) => setGravity(Number(e.target.value))}
              className="mini-range"
            />

            <div className="mini-preset-row">
              {GRAVITY_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className={`mini-preset-btn ${
                    Math.abs(gravity - preset.g) < 0.2 ? "is-active" : ""
                  }`}
                  onClick={() => setGravity(preset.g)}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <label className="mini-slider-label">
              <span>Air Damping</span>
              <strong>{damping.toFixed(2)}</strong>
            </label>
            <input
              type="range"
              min={0}
              max={0.6}
              step={0.02}
              value={damping}
              onChange={(e) => setDamping(Number(e.target.value))}
              className="mini-range"
            />

            <label className="mini-slider-label">
              <span>Release Angle</span>
              <strong>{initialDeg}°</strong>
            </label>
            <input
              type="range"
              min={10}
              max={75}
              step={1}
              value={initialDeg}
              onChange={(e) => {
                const deg = Number(e.target.value);
                setInitialDeg(deg);
                resetPendulum(deg);
              }}
              className="mini-range"
            />
          </div>

          <div className="mini-panel-box">
            <h3>Live Energy Split</h3>
            <div className="energy-bar-labels">
              <span>Kinetic ({telemetry.kineticRatio.toFixed(0)}%)</span>
              <span>Potential ({(100 - telemetry.kineticRatio).toFixed(0)}%)</span>
            </div>
            <div className="energy-bar-track">
              <div
                className="energy-bar-fill"
                style={{ width: `${telemetry.kineticRatio}%` }}
              />
            </div>
            <p className="mini-helper-text">
              Notice how kinetic energy peaks at θ = 0° (bottom of swing) while potential energy
              peaks at the turning points.
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
