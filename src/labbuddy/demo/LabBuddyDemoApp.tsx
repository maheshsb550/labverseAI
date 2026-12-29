import React, { useCallback, useMemo, useRef, useState } from "react";
import { Simulator } from "../../simulator";
import type { SimulatorHandle, SimulatorState } from "../../simulator";
import { LabBuddySvg } from "../character/LabBuddySvg";
import {
  LabBuddy,
  adaptDdcoSimulatorState,
  chemistryGuidanceSteps,
  ddcoGuidanceSteps,
  iotGuidanceSteps,
  type CharacterAction,
  type LabConnection,
  type LabDiagnostic,
  type PlacedLabComponent,
} from "../index";

type DemoTab = "ddco" | "iot" | "chemistry" | "animations";

export const LabBuddyDemoApp: React.FC = () => {
  const [activeTab, setActiveTab] = useState<DemoTab>("ddco");
  const [mode, setMode] = useState<"guided" | "practice">("guided");
  const [enabled, setEnabled] = useState<boolean>(true);

  // =========================================================================
  // 1. DDCO Live Simulator State (using real unmodified <Simulator />)
  // =========================================================================
  const simRef = useRef<SimulatorHandle>(null);
  const [ddcoSimState, setDdcoSimState] = useState<SimulatorState | null>(null);
  const [ddcoInputChanges, setDdcoInputChanges] = useState(0);
  const [ddcoObservationsCount, setDdcoObservationsCount] = useState(0);
  const [ddcoVivaCompleted, setDdcoVivaCompleted] = useState(false);
  const prevInputsKey = useRef("0000");

  const handleDdcoStateChange = useCallback((next: SimulatorState) => {
    setDdcoSimState(next);
    const key = next.inputs.slice(0, 4).join("");
    if (key !== prevInputsKey.current) {
      prevInputsKey.current = key;
      setDdcoInputChanges((c) => c + 1);
    }
  }, []);

  const ddcoLabState = useMemo(
    () =>
      adaptDdcoSimulatorState(ddcoSimState, {
        inputChangedCount: ddcoInputChanges,
        recordedObservationsCount: ddcoObservationsCount,
        vivaCompleted: ddcoVivaCompleted,
      }),
    [ddcoSimState, ddcoInputChanges, ddcoObservationsCount, ddcoVivaCompleted]
  );

  // =========================================================================
  // 2. IoT Interactive Smart Light Sandbox State
  // =========================================================================
  const [iotSelectedTray, setIotSelectedTray] = useState<string | null>(null);
  const [iotPlaced, setIotPlaced] = useState<PlacedLabComponent[]>([]);
  const [iotActivePin, setIotActivePin] = useState<string | null>(null);
  const [iotWires, setIotWires] = useState<LabConnection[]>([]);
  const [iotLightLux, setIotLightLux] = useState<number>(75);
  const [iotLightAdjusted, setIotLightAdjusted] = useState<boolean>(false);
  const [iotVerified, setIotVerified] = useState<boolean>(false);
  const [iotDiagnostics, setIotDiagnostics] = useState<LabDiagnostic[]>([]);

  const handleIotPlaceSlot = (expectedType: string, slotId: string) => {
    if (iotSelectedTray !== expectedType) return;
    if (!iotPlaced.some((p) => p.type === expectedType)) {
      setIotPlaced((prev) => [...prev, { id: `iot-${expectedType}`, type: expectedType, slot: slotId }]);
    }
    setIotSelectedTray(null);
    setIotVerified(false);
  };

  const handleIotPinClick = (pinId: string) => {
    if (!iotActivePin) {
      setIotActivePin(pinId);
      return;
    }
    if (iotActivePin === pinId) {
      setIotActivePin(null);
      return;
    }
    const pair = [iotActivePin, pinId].sort().join("<->");
    const exists = iotWires.some((w) => [w.from, w.to].sort().join("<->") === pair);
    if (!exists) {
      const newWire: LabConnection = {
        id: `iot-w-${Date.now()}`,
        from: iotActivePin,
        to: pinId,
      };
      const nextWires = [...iotWires, newWire];
      setIotWires(nextWires);

      // Detect wrong GPIO pin mistake (e.g. wiring LDR to 3V3 directly or wrong pin)
      if (
        (iotActivePin === "iot-esp32-3v3" && pinId === "iot-rail-gnd") ||
        (pinId === "iot-esp32-3v3" && iotActivePin === "iot-rail-gnd")
      ) {
        setIotDiagnostics([
          {
            code: "IOT_POWER_SHORT",
            severity: "error",
            message: "Whoa! ESP32 3.3V is shorted directly to GND!",
            hint: "Click 'Clear Last IoT Wire' to remove the 3.3V-to-GND short.",
            terminalIds: ["iot-esp32-3v3", "iot-rail-gnd"],
          },
        ]);
      } else {
        setIotDiagnostics([]);
      }
    }
    setIotActivePin(null);
    setIotVerified(false);
  };

  const iotLabState = useMemo<Record<string, unknown>>(() => {
    const completedStepIds: string[] = [];
    if (iotLightAdjusted) completedStepIds.push("iot-adjust-light");
    if (iotVerified) completedStepIds.push("iot-verify-circuit");

    return {
      completedStepIds,
      selectedComponent: iotSelectedTray,
      activeTerminal: iotActivePin,
      connections: iotWires,
      placedComponents: iotPlaced,
      diagnostics: iotDiagnostics,
      readings: { ambientLux: iotLightLux },
      isVerified: iotVerified,
      isComplete: iotVerified,
    };
  }, [
    iotSelectedTray,
    iotActivePin,
    iotWires,
    iotPlaced,
    iotDiagnostics,
    iotLightLux,
    iotLightAdjusted,
    iotVerified,
  ]);

  // =========================================================================
  // 3. Chemistry Interactive Acid-Base Titration Sandbox State
  // =========================================================================
  const [chemCompleted, setChemCompleted] = useState<string[]>([]);
  const [chemVolumeAdded, setChemVolumeAdded] = useState<number>(0);
  const [chemDiagnostics, setChemDiagnostics] = useState<LabDiagnostic[]>([]);

  const markChemStep = (stepId: string) => {
    setChemDiagnostics([]);
    setChemCompleted((prev) => (prev.includes(stepId) ? prev : [...prev, stepId]));
  };

  const chemLabState = useMemo<Record<string, unknown>>(() => {
    return {
      completedStepIds: chemCompleted,
      connections: [],
      placedComponents: [],
      diagnostics: chemDiagnostics,
      readings: { buretteReadingMl: chemVolumeAdded.toFixed(2) },
      isComplete: chemCompleted.includes("chem-record-reading"),
    };
  }, [chemCompleted, chemDiagnostics, chemVolumeAdded]);

  // =========================================================================
  // 4. Animation Showcase Inspector State
  // =========================================================================
  const [previewAction, setPreviewAction] = useState<CharacterAction>("pointing");
  const [previewAngle, setPreviewAngle] = useState<number>(-25);
  const [previewFacing, setPreviewFacing] = useState<"left" | "right">("right");

  return (
    <div className="lb-demo-shell">
      <header className="lb-demo-header">
        <div className="lb-demo-brand">
          <span className="lb-demo-badge">LabBuddy</span>
          <span className="lb-demo-title">
            Reusable Animated Laboratory Instructor · Standalone Showcase
          </span>
        </div>

        <nav className="lb-demo-tabs" aria-label="Laboratory Subject Demo Tabs">
          <button
            type="button"
            className={`lb-demo-tab ${activeTab === "ddco" ? "is-active" : ""}`}
            onClick={() => setActiveTab("ddco")}
          >
            1. DDCO Lab (Y = AB&apos; + CD&apos;)
          </button>
          <button
            type="button"
            className={`lb-demo-tab ${activeTab === "iot" ? "is-active" : ""}`}
            onClick={() => setActiveTab("iot")}
          >
            2. IoT Smart Light Lab
          </button>
          <button
            type="button"
            className={`lb-demo-tab ${activeTab === "chemistry" ? "is-active" : ""}`}
            onClick={() => setActiveTab("chemistry")}
          >
            3. Chemistry Titration Lab
          </button>
          <button
            type="button"
            className={`lb-demo-tab ${activeTab === "animations" ? "is-active" : ""}`}
            onClick={() => setActiveTab("animations")}
          >
            4. Character Poses &amp; 360° Pointing
          </button>
        </nav>

        <div className="lb-demo-global-ctrls">
          <button
            type="button"
            className={`lb-demo-pill ${mode === "guided" ? "is-guided" : "is-practice"}`}
            onClick={() => setMode((m) => (m === "guided" ? "practice" : "guided"))}
          >
            Mode: {mode === "guided" ? "Guided" : "Practice"}
          </button>
          <button
            type="button"
            className="lb-demo-pill"
            onClick={() => setEnabled((v) => !v)}
          >
            {enabled ? "Enabled: ON" : "Enabled: OFF"}
          </button>
        </div>
      </header>

      {/* =====================================================================
          TAB 1: REAL DDCO SIMULATOR + LABBUDDY
          ===================================================================== */}
      {activeTab === "ddco" && (
        <div className="lb-demo-ddco-layout">
          <div className="lb-demo-sim-stage">
            <Simulator
              ref={simRef}
              mode={mode}
              onStateChange={handleDdcoStateChange}
            />
          </div>

          <aside className="lb-demo-side-panel">
            <h3>DDCO Workspace Actions</h3>
            <p className="lb-demo-muted">
              Interact directly with the real Digital IC Trainer Kit on the left.
              LabBuddy dynamically adapts to whichever IC sockets (1–4) you choose!
            </p>

            <div className="lb-demo-card">
              <div className="lb-demo-card-title">Post-Circuit Lab Steps</div>
              <button
                type="button"
                data-guide-id="ddco-observations-tab"
                className="lb-demo-action-btn"
                onClick={() => setDdcoObservationsCount((c) => c + 1)}
              >
                Record Observation ({ddcoObservationsCount} logged)
              </button>
              <button
                type="button"
                data-guide-id="ddco-verify-btn"
                className="lb-demo-action-btn is-teal"
                onClick={() => simRef.current?.verify()}
              >
                Verify 16-Row Truth Table
              </button>
              <button
                type="button"
                data-guide-id="ddco-viva-tab"
                className="lb-demo-action-btn"
                onClick={() => setDdcoVivaCompleted(true)}
              >
                {ddcoVivaCompleted ? "Viva Completed ✓" : "Complete Viva Check"}
              </button>
            </div>

            <div className="lb-demo-card">
              <div className="lb-demo-card-title">Quick Test Helpers</div>
              <button
                type="button"
                className="lb-demo-action-btn"
                onClick={() => simRef.current?.loadDemo()}
              >
                Load Reference Circuit (Skip 18 Steps)
              </button>
              <button
                type="button"
                className="lb-demo-action-btn"
                onClick={() => {
                  prevInputsKey.current = "0000";
                  setDdcoInputChanges(0);
                  setDdcoObservationsCount(0);
                  setDdcoVivaCompleted(false);
                  simRef.current?.reset();
                }}
              >
                Reset Full DDCO Experiment
              </button>
            </div>

            <div className="lb-demo-card">
              <div className="lb-demo-card-title">Live Adapter Telemetry</div>
              <div className="lb-demo-kv">
                <span>Completed Steps</span>
                <strong>
                  {(ddcoLabState.completedStepIds as string[]).length} /{" "}
                  {ddcoGuidanceSteps.length}
                </strong>
              </div>
              <div className="lb-demo-kv">
                <span>ICs Installed</span>
                <strong>
                  {ddcoSimState?.ics
                    .map((i) => `${i.type}@S${i.slot}`)
                    .join(", ") || "None"}
                </strong>
              </div>
              <div className="lb-demo-kv">
                <span>Patch Cords</span>
                <strong>{ddcoSimState?.wires.length ?? 0}</strong>
              </div>
              <div className="lb-demo-kv">
                <span>Verified</span>
                <strong>{String(Boolean(ddcoLabState.isVerified))}</strong>
              </div>
            </div>
          </aside>

          <LabBuddy
            subjectId="ddco"
            mode={mode}
            labState={ddcoLabState}
            steps={ddcoGuidanceSteps}
            enabled={enabled}
          />
        </div>
      )}

      {/* =====================================================================
          TAB 2: IOT SMART LIGHT LABORATORY SANDBOX
          ===================================================================== */}
      {activeTab === "iot" && (
        <div className="lb-demo-bench-wrap">
          <div className="lb-demo-bench">
            <div className="lb-demo-bench-top">
              <div>
                <h2>IoT Laboratory — Ambient LDR Smart Streetlight</h2>
                <p className="lb-demo-muted">
                  Click a component in the tray, place it on the breadboard, click
                  GPIO pins to wire, adjust light lux, and verify!
                </p>
              </div>
              <div className="lb-demo-bench-btns">
                {iotWires.length > 0 && (
                  <button
                    type="button"
                    className="lb-demo-pill"
                    onClick={() => {
                      setIotWires((w) => w.slice(0, -1));
                      setIotDiagnostics([]);
                    }}
                  >
                    Clear Last IoT Wire
                  </button>
                )}
                <button
                  type="button"
                  className="lb-demo-pill"
                  onClick={() => {
                    setIotSelectedTray(null);
                    setIotPlaced([]);
                    setIotActivePin(null);
                    setIotWires([]);
                    setIotLightLux(75);
                    setIotLightAdjusted(false);
                    setIotVerified(false);
                    setIotDiagnostics([]);
                  }}
                >
                  Reset IoT Lab
                </button>
              </div>
            </div>

            {/* IoT Component Tray */}
            <div className="lb-demo-tray-row">
              {[
                { type: "esp32", id: "iot-tray-esp32", label: "ESP32 DevKit" },
                { type: "ldr", id: "iot-tray-ldr", label: "LDR Sensor" },
                { type: "resistor", id: "iot-tray-resistor", label: "10kΩ Resistor" },
                { type: "led", id: "iot-tray-led", label: "Status LED" },
              ].map((item) => {
                const isPlaced = iotPlaced.some((p) => p.type === item.type);
                const isSelected = iotSelectedTray === item.type;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-guide-id={item.id}
                    className={`lb-demo-chip ${isSelected ? "is-selected" : ""} ${
                      isPlaced ? "is-placed" : ""
                    }`}
                    onClick={() =>
                      setIotSelectedTray((cur) => (cur === item.type ? null : item.type))
                    }
                  >
                    <span>{item.label}</span>
                    <small>{isPlaced ? "Placed ✓" : isSelected ? "Selected" : "Pick up"}</small>
                  </button>
                );
              })}
            </div>

            {/* IoT Breadboard Grid */}
            <div className="lb-demo-iot-board">
              {/* ESP32 Slot */}
              <div
                data-guide-id="iot-board-esp32-slot"
                className={`lb-demo-slot ${
                  iotPlaced.some((p) => p.type === "esp32") ? "is-filled" : ""
                }`}
                onClick={() => handleIotPlaceSlot("esp32", "iot-board-esp32-slot")}
              >
                <div className="lb-demo-slot-title">
                  {iotPlaced.some((p) => p.type === "esp32")
                    ? "ESP32-WROOM-32 Mounted"
                    : "ESP32 Socket (Click to place)"}
                </div>
                <div className="lb-demo-pin-row">
                  {[
                    { id: "iot-esp32-gpio34", label: "GPIO 34 (ADC)" },
                    { id: "iot-esp32-gpio2", label: "GPIO 2 (OUT)" },
                    { id: "iot-esp32-3v3", label: "3V3" },
                    { id: "iot-esp32-gnd", label: "GND" },
                  ].map((pin) => (
                    <button
                      key={pin.id}
                      type="button"
                      data-guide-id={pin.id}
                      className={`lb-demo-pin ${
                        iotActivePin === pin.id ? "is-active" : ""
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleIotPinClick(pin.id);
                      }}
                    >
                      {pin.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* LDR + Pull-down Divider Section */}
              <div className="lb-demo-slot-col">
                <div
                  data-guide-id="iot-board-ldr-slot"
                  className={`lb-demo-slot ${
                    iotPlaced.some((p) => p.type === "ldr") ? "is-filled" : ""
                  }`}
                  onClick={() => handleIotPlaceSlot("ldr", "iot-board-ldr-slot")}
                >
                  <div className="lb-demo-slot-title">
                    {iotPlaced.some((p) => p.type === "ldr")
                      ? "LDR Photoresistor ✓"
                      : "LDR Sensor Bay"}
                  </div>
                  <button
                    type="button"
                    data-guide-id="iot-ldr-out"
                    className={`lb-demo-pin ${
                      iotActivePin === "iot-ldr-out" ? "is-active" : ""
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleIotPinClick("iot-ldr-out");
                    }}
                  >
                    LDR Divider Node
                  </button>
                </div>

                <div
                  data-guide-id="iot-board-resistor-slot"
                  className={`lb-demo-slot ${
                    iotPlaced.some((p) => p.type === "resistor") ? "is-filled" : ""
                  }`}
                  onClick={() => handleIotPlaceSlot("resistor", "iot-board-resistor-slot")}
                >
                  <div className="lb-demo-slot-title">
                    {iotPlaced.some((p) => p.type === "resistor")
                      ? "10kΩ Pull-Down Resistor ✓"
                      : "10kΩ Resistor Slot"}
                  </div>
                </div>
              </div>

              {/* LED & Common GND Rail */}
              <div className="lb-demo-slot-col">
                <div
                  data-guide-id="iot-board-led-slot"
                  className={`lb-demo-slot ${
                    iotPlaced.some((p) => p.type === "led") ? "is-filled" : ""
                  }`}
                  onClick={() => handleIotPlaceSlot("led", "iot-board-led-slot")}
                >
                  <div className="lb-demo-slot-title">
                    {iotPlaced.some((p) => p.type === "led")
                      ? `Status LED (${iotLightLux < 40 ? "GLOWING ON" : "STANDBY"})`
                      : "Status LED Socket"}
                  </div>
                  <button
                    type="button"
                    data-guide-id="iot-led-anode"
                    className={`lb-demo-pin ${
                      iotActivePin === "iot-led-anode" ? "is-active" : ""
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleIotPinClick("iot-led-anode");
                    }}
                  >
                    LED Anode (+)
                  </button>
                </div>

                <div className="lb-demo-slot">
                  <div className="lb-demo-slot-title">Breadboard Power Bus</div>
                  <button
                    type="button"
                    data-guide-id="iot-rail-gnd"
                    className={`lb-demo-pin ${
                      iotActivePin === "iot-rail-gnd" ? "is-active" : ""
                    }`}
                    onClick={() => handleIotPinClick("iot-rail-gnd")}
                  >
                    Common GND Bus (0V)
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Controls: Environmental Light Slider & Verify */}
            <div className="lb-demo-iot-footer">
              <div
                data-guide-id="iot-light-slider"
                className="lb-demo-slider-box"
              >
                <label htmlFor="iot-lux-input">
                  Ambient Light: <strong>{iotLightLux} lux</strong>
                </label>
                <input
                  id="iot-lux-input"
                  type="range"
                  min={5}
                  max={100}
                  value={iotLightLux}
                  onChange={(e) => {
                    setIotLightLux(Number(e.target.value));
                    setIotLightAdjusted(true);
                  }}
                />
              </div>

              <div className="lb-demo-wire-count">
                Wires connected: <strong>{iotWires.length}</strong>
              </div>

              <button
                type="button"
                data-guide-id="iot-verify-btn"
                className="lb-demo-action-btn is-teal"
                onClick={() => {
                  if (iotPlaced.length >= 4 && iotWires.length >= 3 && iotDiagnostics.length === 0) {
                    setIotVerified(true);
                  } else {
                    setIotDiagnostics([
                      {
                        code: "IOT_INCOMPLETE",
                        severity: "warning",
                        message: "Almost there! Place all 4 components and connect GPIO34, GPIO2, and GND before verifying.",
                      },
                    ]);
                  }
                }}
              >
                {iotVerified ? "IoT Circuit Verified ✓" : "Verify IoT Circuit"}
              </button>
            </div>
          </div>

          <LabBuddy
            subjectId="iot"
            mode={mode}
            labState={iotLabState}
            steps={iotGuidanceSteps}
            enabled={enabled}
          />
        </div>
      )}

      {/* =====================================================================
          TAB 3: CHEMISTRY ACID-BASE TITRATION LABORATORY SANDBOX
          ===================================================================== */}
      {activeTab === "chemistry" && (
        <div className="lb-demo-bench-wrap">
          <div className="lb-demo-bench">
            <div className="lb-demo-bench-top">
              <div>
                <h2>Chemistry Laboratory — NaOH vs HCl Acid-Base Titration</h2>
                <p className="lb-demo-muted">
                  Click each apparatus item as LabBuddy guides you through setup,
                  filling, pipetting, indicator addition, dropwise titration, and endpoint reading!
                </p>
              </div>
              <div className="lb-demo-bench-btns">
                <button
                  type="button"
                  className="lb-demo-pill"
                  onClick={() =>
                    setChemDiagnostics([
                      {
                        code: "OVERSHOT_ENDPOINT",
                        severity: "error",
                        message: "Oops! Deep magenta colour means the titration endpoint was overshot.",
                        hint: "Click 'Reset Titration' or switch to dropwise addition near 20.0 mL!",
                        terminalIds: ["chem-conical-flask"],
                      },
                    ])
                  }
                >
                  Test Mistake (Overshoot Endpoint)
                </button>
                <button
                  type="button"
                  className="lb-demo-pill"
                  onClick={() => {
                    setChemCompleted([]);
                    setChemVolumeAdded(0);
                    setChemDiagnostics([]);
                  }}
                >
                  Reset Titration
                </button>
              </div>
            </div>

            <div className="lb-demo-chem-grid">
              <button
                type="button"
                data-guide-id="chem-burette-stand"
                className={`lb-demo-chem-card ${
                  chemCompleted.includes("chem-burette-setup") ? "is-done" : ""
                }`}
                onClick={() => markChemStep("chem-burette-setup")}
              >
                <strong>Retort Stand &amp; Clamp</strong>
                <span>Click to mount 50 mL burette</span>
              </button>

              <div
                data-guide-id="chem-burette"
                className={`lb-demo-chem-card ${
                  chemCompleted.includes("chem-fill-burette") ? "is-done" : ""
                }`}
              >
                <div data-guide-id="chem-burette-top">
                  <strong>50 mL Burette</strong>
                </div>
                <span>
                  Meniscus:{" "}
                  {chemCompleted.includes("chem-fill-burette")
                    ? `${chemVolumeAdded.toFixed(2)} mL`
                    : "Empty"}
                </span>
                <button
                  type="button"
                  data-guide-id="chem-stopcock"
                  className="lb-demo-sub-btn"
                  onClick={() => {
                    setChemVolumeAdded(18.5);
                    markChemStep("chem-open-stopcock");
                  }}
                >
                  Stopcock (Run to 18.50 mL)
                </button>
              </div>

              <button
                type="button"
                data-guide-id="chem-naoh-bottle"
                className={`lb-demo-chem-card ${
                  chemCompleted.includes("chem-fill-burette") ? "is-done" : ""
                }`}
                onClick={() => markChemStep("chem-fill-burette")}
              >
                <strong>0.1 M NaOH Titrant</strong>
                <span>Click to fill burette to 0.00 mL</span>
              </button>

              <button
                type="button"
                data-guide-id="chem-pipette"
                className={`lb-demo-chem-card ${
                  chemCompleted.includes("chem-pipette-transfer") ? "is-done" : ""
                }`}
                onClick={() => markChemStep("chem-pipette-transfer")}
              >
                <strong>20.0 mL Volumetric Pipette</strong>
                <span>Transfer HCl analyte to flask</span>
              </button>

              <button
                type="button"
                data-guide-id="chem-indicator-dropper"
                className={`lb-demo-chem-card ${
                  chemCompleted.includes("chem-add-indicator") ? "is-done" : ""
                }`}
                onClick={() => markChemStep("chem-add-indicator")}
              >
                <strong>Phenolphthalein Dropper</strong>
                <span>Add 2–3 indicator drops</span>
              </button>

              <button
                type="button"
                data-guide-id="chem-conical-flask"
                className={`lb-demo-chem-card ${
                  chemVolumeAdded >= 20 ? "is-pale-pink" : ""
                }`}
                onClick={() => {
                  if (!chemCompleted.includes("chem-place-flask")) {
                    markChemStep("chem-place-flask");
                  } else if (chemCompleted.includes("chem-dropwise-addition")) {
                    markChemStep("chem-observe-endpoint");
                  }
                }}
              >
                <strong>250 mL Conical Flask</strong>
                <span>
                  {chemVolumeAdded >= 20
                    ? "Faint Pale Pink Endpoint! (Click to confirm)"
                    : "Click to place / inspect solution"}
                </span>
              </button>

              <div
                data-guide-id="chem-white-tile"
                className={`lb-demo-chem-card ${
                  chemCompleted.includes("chem-place-flask") ? "is-done" : ""
                }`}
              >
                <strong>White Porcelain Tile</strong>
                <span>
                  {chemCompleted.includes("chem-place-flask")
                    ? "Flask positioned under burette ✓"
                    : "Base stage under burette tip"}
                </span>
              </div>

              <button
                type="button"
                data-guide-id="chem-dropwise-btn"
                className={`lb-demo-chem-card ${
                  chemCompleted.includes("chem-dropwise-addition") ? "is-done" : ""
                }`}
                onClick={() => {
                  setChemVolumeAdded(20.05);
                  markChemStep("chem-dropwise-addition");
                }}
              >
                <strong>Dropwise Addition (+0.05 mL)</strong>
                <span>Add single drops to reach 20.05 mL</span>
              </button>

              <button
                type="button"
                data-guide-id="chem-record-btn"
                className={`lb-demo-chem-card is-teal-border ${
                  chemCompleted.includes("chem-record-reading") ? "is-done" : ""
                }`}
                onClick={() => markChemStep("chem-record-reading")}
              >
                <strong>Record Burette Reading</strong>
                <span>Log {chemVolumeAdded.toFixed(2)} mL concordance</span>
              </button>
            </div>
          </div>

          <LabBuddy
            subjectId="chemistry"
            mode={mode}
            labState={chemLabState}
            steps={chemistryGuidanceSteps}
            enabled={enabled}
          />
        </div>
      )}

      {/* =====================================================================
          TAB 4: CHARACTER POSES & 360° POINTING INSPECTOR
          ===================================================================== */}
      {activeTab === "animations" && (
        <div className="lb-demo-anim-wrap">
          <div className="lb-demo-anim-panel">
            <h2>LabBuddy Inline SVG Pose &amp; 360° Pointing Inspector</h2>
            <p className="lb-demo-muted">
              Verify every required animation state, articulated body part, and
              360-degree directional pointing angle.
            </p>

            <div className="lb-demo-pose-buttons">
              {(
                [
                  "idle",
                  "waving",
                  "walking",
                  "pointing",
                  "speaking",
                  "thinking",
                  "head-shake",
                  "thumbs-up",
                  "celebrating",
                ] as CharacterAction[]
              ).map((act) => (
                <button
                  key={act}
                  type="button"
                  className={`lb-demo-pill ${previewAction === act ? "is-guided" : ""}`}
                  onClick={() => setPreviewAction(act)}
                >
                  {act}
                </button>
              ))}
            </div>

            <div className="lb-demo-angle-controls">
              <label>
                Pointing Angle: <strong>{previewAngle}°</strong>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={previewAngle}
                  onChange={(e) => {
                    const ang = Number(e.target.value);
                    setPreviewAngle(ang);
                    setPreviewFacing(Math.abs(ang) > 90 ? "left" : "right");
                  }}
                />
              </label>

              <button
                type="button"
                className="lb-demo-pill"
                onClick={() =>
                  setPreviewFacing((f) => (f === "right" ? "left" : "right"))
                }
              >
                Facing: {previewFacing}
              </button>
            </div>

            <div className="lb-demo-stage-preview lab-buddy">
              <div className="lb-demo-character-pedestal">
                <LabBuddySvg
                  action={previewAction}
                  facing={previewFacing}
                  pointingAngleDeg={previewAngle}
                  walkPhase={performance.now() * 0.01}
                  isSpeaking={previewAction === "speaking"}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
