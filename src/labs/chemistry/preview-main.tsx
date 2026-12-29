import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { ChemistryLab, guidanceSteps } from "./index";
import type { LabMode } from "./index";

function ChemistryPreviewApp() {
  const [mode, setMode] = useState<LabMode>("guided");
  const [showInspector, setShowInspector] = useState(false);
  const [liveState, setLiveState] = useState<Record<string, unknown> | null>(
    null
  );

  return (
    <div className="chem-preview-shell">
      <div className="chem-preview-bar">
        <div>
          <strong>LabVerse AI · Standalone Chemistry Lab Preview</strong>{" "}
          (guidanceSteps: {guidanceSteps.length})
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            onClick={() =>
              setMode((m) => (m === "guided" ? "practice" : "guided"))
            }
          >
            Host Prop Mode: {mode}
          </button>
          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
          >
            {showInspector ? "Hide" : "Inspect"} onLabStateChange
          </button>
        </div>
      </div>

      <div className="chem-preview-body">
        <div className="chem-preview-main">
          <ChemistryLab
            mode={mode}
            onBack={() => {
              // Standalone preview back handler
              window.alert("onBack() callback invoked — ready for host router.");
            }}
            onLabStateChange={setLiveState}
          />
        </div>

        {showInspector && (
          <aside className="chem-preview-inspector">
            <div>
              <strong>onLabStateChange Payload</strong>
            </div>
            <pre>{JSON.stringify(liveState, null, 2)}</pre>
          </aside>
        )}
      </div>
    </div>
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <ChemistryPreviewApp />
    </React.StrictMode>
  );
}
