import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Simulator } from "./index";
import type { SimulatorHandle, SimulatorState } from "./index";

function DemoApp() {
  const simRef = useRef<SimulatorHandle>(null);
  const [mode, setMode] = useState<"guided" | "practice">("guided");
  const [simState, setSimState] = useState<SimulatorState | null>(null);

  return (
    <div className="demo-shell">
      <header className="demo-header">
        <div className="demo-title">
          LabVerse AI · Simulator Preview (DDCO Exp 1A: Y = AB&apos; + CD&apos;)
        </div>
        <div className="demo-controls">
          <button
            className="demo-btn"
            onClick={() => setMode((m) => (m === "guided" ? "practice" : "guided"))}
          >
            Mode: {mode}
          </button>
          <button className="demo-btn" onClick={() => simRef.current?.loadDemo()}>
            ref.loadDemo()
          </button>
          <button className="demo-btn" onClick={() => simRef.current?.verify()}>
            ref.verify()
          </button>
          <button
            className="demo-btn"
            onClick={() => simRef.current?.highlightTerminals(["IN:1", "OUT:1", "SLOT:1:PIN:14"])}
          >
            Highlight Pins
          </button>
          <button className="demo-btn" onClick={() => simRef.current?.clearHighlights()}>
            Clear HL
          </button>
          <button className="demo-btn" onClick={() => simRef.current?.reset()}>
            ref.reset()
          </button>
        </div>
      </header>

      <div className="demo-body">
        <div className="demo-sim-pane">
          <Simulator ref={simRef} mode={mode} onStateChange={setSimState} />
        </div>
        <aside className="demo-side">
          <h3>Integration Contract Live State</h3>
          {simState ? (
            <>
              <div className="demo-kv">
                <span>power</span>
                <span>{String(simState.power)}</span>
              </div>
              <div className="demo-kv">
                <span>ABCD (inputs[0..3])</span>
                <span>{simState.inputs.slice(0, 4).join("")}</span>
              </div>
              <div className="demo-kv">
                <span>LED 1 Y (outputs[0])</span>
                <span>{String(simState.outputs[0])}</span>
              </div>
              <div className="demo-kv">
                <span>ICs placed</span>
                <span>{simState.ics.map((i) => `${i.type}@S${i.slot}`).join(", ") || "none"}</span>
              </div>
              <div className="demo-kv">
                <span>Wires</span>
                <span>{simState.wires.length}</span>
              </div>
              <div className="demo-kv">
                <span>isCorrect</span>
                <span>{String(simState.isCorrect)}</span>
              </div>
              <div className="demo-kv">
                <span>truthTable rows</span>
                <span>{simState.truthTable.length}</span>
              </div>
              <div className="demo-kv">
                <span>diagnostics</span>
                <span>{simState.diagnostics.length}</span>
              </div>
            </>
          ) : (
            <div>Initializing...</div>
          )}
        </aside>
      </div>
    </div>
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <DemoApp />
    </React.StrictMode>
  );
}
