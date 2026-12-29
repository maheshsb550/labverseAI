import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Power, RotateCcw, Cpu, Cable, AlertTriangle, Zap } from "lucide-react";
import type {
  Diagnostic,
  LogicValue,
  SimulatorHandle,
  SimulatorProps,
  SimulatorState,
  TruthRow,
} from "./types";

const EXPECTED_OUTPUTS = [0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 0];

const DEMO_ICS = [
  { id: "ic-7404", type: "7404", slot: 1 },
  { id: "ic-7408", type: "7408", slot: 2 },
  { id: "ic-7432", type: "7432", slot: 3 },
];

const DEMO_WIRES = [
  { id: "w-vcc-1", from: "VCC:1", to: "SLOT:1:PIN:14", color: "#dc2626" },
  { id: "w-gnd-1", from: "GND:1", to: "SLOT:1:PIN:7", color: "#1e293b" },
  { id: "w-vcc-2", from: "VCC:1", to: "SLOT:2:PIN:14", color: "#dc2626" },
  { id: "w-gnd-2", from: "GND:1", to: "SLOT:2:PIN:7", color: "#1e293b" },
  { id: "w-vcc-3", from: "VCC:1", to: "SLOT:3:PIN:14", color: "#dc2626" },
  { id: "w-gnd-3", from: "GND:1", to: "SLOT:3:PIN:7", color: "#1e293b" },
  { id: "w-b-not", from: "IN:2", to: "SLOT:1:PIN:1", color: "#2563eb" },
  { id: "w-d-not", from: "IN:4", to: "SLOT:1:PIN:3", color: "#2563eb" },
  { id: "w-a-and1", from: "IN:1", to: "SLOT:2:PIN:1", color: "#0284c7" },
  { id: "w-bbar-and1", from: "SLOT:1:PIN:2", to: "SLOT:2:PIN:2", color: "#0d9488" },
  { id: "w-c-and2", from: "IN:3", to: "SLOT:2:PIN:4", color: "#0284c7" },
  { id: "w-dbar-and2", from: "SLOT:1:PIN:4", to: "SLOT:2:PIN:5", color: "#0d9488" },
  { id: "w-and1-or", from: "SLOT:2:PIN:3", to: "SLOT:3:PIN:1", color: "#d97706" },
  { id: "w-and2-or", from: "SLOT:2:PIN:6", to: "SLOT:3:PIN:2", color: "#d97706" },
  { id: "w-or-led", from: "SLOT:3:PIN:3", to: "OUT:1", color: "#16a34a" },
];

interface InternalBoard {
  power: boolean;
  inputs: [number, number, number, number];
  ics: { id: string; type: string; slot: number }[];
  wires: { id: string; from: string; to: string; color: string }[];
  faultInjected: boolean;
}

function evaluateOutput(board: InternalBoard, inputs: [number, number, number, number]): LogicValue {
  if (!board.power) return "Z";
  const has7404 = board.ics.some((ic) => ic.type === "7404");
  const has7408 = board.ics.some((ic) => ic.type === "7408");
  const has7432 = board.ics.some((ic) => ic.type === "7432");
  if (!has7404 || !has7408 || !has7432 || board.wires.length < 15) {
    return "X";
  }
  const [a, b, c, d] = inputs;
  if (board.faultInjected) {
    // Simulated common student mistake: forgot NOT on B (implements AB + CD')
    return ((a & b) | (c & (d ^ 1))) as 0 | 1;
  }
  return ((a & (b ^ 1)) | (c & (d ^ 1))) as 0 | 1;
}

function buildDiagnostics(board: InternalBoard): Diagnostic[] {
  const diags: Diagnostic[] = [];
  if (board.ics.length === 0) {
    diags.push({
      code: "NO_ICS",
      severity: "warning",
      message: "No ICs inserted on the trainer kit breadboard.",
      hint: "Insert IC 7404 (Hex Inverter), IC 7408 (Quad AND), and IC 7432 (Quad OR) into slots 1–3.",
      terminalIds: ["SLOT:1:PIN:1", "SLOT:2:PIN:1", "SLOT:3:PIN:1"],
    });
  } else {
    const types = new Set(board.ics.map((i) => i.type));
    if (!types.has("7404")) {
      diags.push({
        code: "MISSING_7404",
        severity: "error",
        message: "IC 7404 (Hex Inverter) is missing.",
        hint: "Place IC 7404 to invert inputs B and D.",
      });
    }
    if (!types.has("7408")) {
      diags.push({
        code: "MISSING_7408",
        severity: "error",
        message: "IC 7408 (Quad 2-input AND) is missing.",
        hint: "Place IC 7408 to realize AB' and CD'.",
      });
    }
    if (!types.has("7432")) {
      diags.push({
        code: "MISSING_7432",
        severity: "error",
        message: "IC 7432 (Quad 2-input OR) is missing.",
        hint: "Place IC 7432 to combine AB' + CD'.",
      });
    }
  }

  if (board.ics.length > 0 && board.wires.length < 6) {
    diags.push({
      code: "MISSING_POWER_WIRES",
      severity: "error",
      message: "VCC (+5V) and GND connections are incomplete.",
      hint: "Connect Pin 14 of each IC to +5V (VCC:1) and Pin 7 to GND (GND:1).",
      terminalIds: ["VCC:1", "GND:1", "SLOT:1:PIN:14", "SLOT:1:PIN:7"],
    });
  }

  if (!board.power) {
    diags.push({
      code: "POWER_OFF",
      severity: "warning",
      message: "Trainer kit power supply is switched OFF.",
      hint: "Turn ON the +5V DC power switch to energize the ICs and observe LED outputs.",
      terminalIds: ["VCC:1"],
    });
  }

  if (board.faultInjected && board.power && board.wires.length >= 15) {
    diags.push({
      code: "INVERTER_BYPASS_FAULT",
      severity: "error",
      message: "Output mismatch detected: Input B appears uninverted (implementing AB + CD' instead of AB' + CD').",
      hint: "Route Switch B (IN:2) through IC 7404 (Pin 1 -> Pin 2) before connecting to IC 7408 Pin 2.",
      terminalIds: ["IN:2", "SLOT:1:PIN:1", "SLOT:1:PIN:2", "SLOT:2:PIN:2"],
    });
  }

  if (
    board.power &&
    !board.faultInjected &&
    board.ics.length >= 3 &&
    board.wires.length >= 15
  ) {
    diags.push({
      code: "CIRCUIT_VALID",
      severity: "info",
      message: "All 3 ICs powered and wired for Y = AB' + CD'.",
    });
  }

  return diags;
}

function buildTruthTable(board: InternalBoard): TruthRow[] {
  const rows: TruthRow[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i >> 3) & 1;
    const b = (i >> 2) & 1;
    const c = (i >> 1) & 1;
    const d = i & 1;
    const inputs: [number, number, number, number] = [a, b, c, d];
    const expected = EXPECTED_OUTPUTS[i];
    const observed = evaluateOutput(board, inputs);
    rows.push({
      inputs,
      expected,
      observed,
      correct: observed === expected,
    });
  }
  return rows;
}

function toSimulatorState(board: InternalBoard, verifiedTruthTable?: TruthRow[]): SimulatorState {
  const currentOut = evaluateOutput(board, board.inputs);
  const diagnostics = buildDiagnostics(board);
  const truthTable = verifiedTruthTable ?? [];
  const isCorrect =
    truthTable.length === 16 && truthTable.every((row) => row.correct);

  return {
    power: board.power,
    inputs: [...board.inputs],
    outputs: [currentOut, "Z", "Z", "Z", "Z", "Z", "Z", "Z"],
    ics: board.ics.map((ic) => ({ ...ic })),
    wires: board.wires.map((w) => ({ ...w })),
    diagnostics,
    truthTable,
    isCorrect,
  };
}

export const MockSimulator = forwardRef<SimulatorHandle, SimulatorProps>(
  function MockSimulator({ onStateChange, mode = "guided" }, ref) {
    const [board, setBoard] = useState<InternalBoard>({
      power: false,
      inputs: [0, 0, 0, 0],
      ics: [],
      wires: [],
      faultInjected: false,
    });
    const [highlightedTerminals, setHighlightedTerminals] = useState<string[]>([]);
    const [lastVerifiedTable, setLastVerifiedTable] = useState<TruthRow[] | undefined>(
      undefined
    );
    const historyRef = useRef<InternalBoard[]>([]);
    const redoRef = useRef<InternalBoard[]>([]);

    const commitBoard = useCallback(
      (updater: (prev: InternalBoard) => InternalBoard, clearVerify = true) => {
        setBoard((prev) => {
          historyRef.current.push(prev);
          redoRef.current = [];
          const next = updater(prev);
          if (clearVerify) setLastVerifiedTable(undefined);
          return next;
        });
      },
      []
    );

    useEffect(() => {
      onStateChange?.(toSimulatorState(board, lastVerifiedTable));
    }, [board, lastVerifiedTable, onStateChange]);

    useImperativeHandle(
      ref,
      () => ({
        reset() {
          historyRef.current = [];
          redoRef.current = [];
          setHighlightedTerminals([]);
          setLastVerifiedTable(undefined);
          setBoard({
            power: false,
            inputs: [0, 0, 0, 0],
            ics: [],
            wires: [],
            faultInjected: false,
          });
        },
        verify() {
          const table = buildTruthTable(board);
          setLastVerifiedTable(table);
          const nextState = toSimulatorState(board, table);
          onStateChange?.(nextState);
          return nextState;
        },
        loadDemo() {
          commitBoard((prev) => ({
            ...prev,
            power: true,
            ics: DEMO_ICS.map((ic) => ({ ...ic })),
            wires: DEMO_WIRES.map((w) => ({ ...w })),
            faultInjected: false,
          }));
        },
        undo() {
          const prev = historyRef.current.pop();
          if (prev) {
            redoRef.current.push(board);
            setBoard(prev);
          }
        },
        redo() {
          const next = redoRef.current.pop();
          if (next) {
            historyRef.current.push(board);
            setBoard(next);
          }
        },
        setInput(index: number, value: 0 | 1) {
          if (index < 0 || index > 3) return;
          setBoard((prev) => {
            const nextInputs = [...prev.inputs] as [number, number, number, number];
            nextInputs[index] = value;
            return { ...prev, inputs: nextInputs };
          });
        },
        setPower(on: boolean) {
          commitBoard((prev) => ({ ...prev, power: on }), false);
        },
        highlightTerminals(ids: string[]) {
          setHighlightedTerminals(ids);
        },
        clearHighlights() {
          setHighlightedTerminals([]);
        },
      }),
      [board, commitBoard, onStateChange]
    );

    const outputY = evaluateOutput(board, board.inputs);
    const inputLabels = ["A", "B", "C", "D"];

    const isHighlighted = (id: string) => highlightedTerminals.includes(id);

    return (
      <div className="mock-sim-shell">
        <div className="mock-sim-banner">
          <div className="mock-sim-banner-left">
            <Cpu size={16} />
            <span className="mock-sim-badge">Demonstration Mock Simulator</span>
            <span className="mock-sim-note">
              Temporary trainer kit placeholder — replaced by{" "}
              <code>src/simulator/</code> during integration
            </span>
          </div>
          <span className="mock-sim-mode-pill">
            Mode: {mode === "guided" ? "Guided" : "Practice"}
          </span>
        </div>

        <div className="mock-board-chassis">
          {/* Top Trainer Kit Header & Power Supply */}
          <div className="mock-board-header">
            <div className="mock-board-brand">
              <span className="mock-board-title">DIGITAL IC TRAINER KIT (MOCK)</span>
              <span className="mock-board-sub">+5V Regulated DC • 16-Pin ZIF/Breadboard</span>
            </div>

            <div className="mock-power-group">
              <div
                className={`mock-terminal-pill ${isHighlighted("VCC:1") ? "is-highlighted" : ""}`}
                title="Terminal ID: VCC:1"
              >
                +5V (VCC:1)
              </div>
              <div
                className={`mock-terminal-pill ${isHighlighted("GND:1") ? "is-highlighted" : ""}`}
                title="Terminal ID: GND:1"
              >
                GND (GND:1)
              </div>
              <button
                type="button"
                className={`mock-power-btn ${board.power ? "is-on" : ""}`}
                onClick={() => commitBoard((p) => ({ ...p, power: !p.power }), false)}
              >
                <Power size={15} />
                <span>{board.power ? "POWER ON" : "POWER OFF"}</span>
              </button>
            </div>
          </div>

          {/* IC Breadboard Area */}
          <div className="mock-breadboard">
            <div className="mock-slots-grid">
              {[1, 2, 3].map((slot) => {
                const ic = board.ics.find((i) => i.slot === slot);
                const slotHighlighted = highlightedTerminals.some((id) =>
                  id.startsWith(`SLOT:${slot}:`)
                );
                return (
                  <div
                    key={slot}
                    className={`mock-ic-slot ${ic ? "has-ic" : ""} ${
                      slotHighlighted ? "is-highlighted" : ""
                    }`}
                  >
                    <div className="mock-ic-slot-header">
                      <span>SLOT {slot}</span>
                      {ic ? (
                        <span className="mock-ic-chip-tag">IC {ic.type}</span>
                      ) : (
                        <span className="mock-ic-empty-tag">Empty 14-Pin Socket</span>
                      )}
                    </div>
                    <div className="mock-ic-pins-preview">
                      <span className="mock-pin-row">14:VCC ••• 8</span>
                      <div className="mock-ic-body">
                        {ic ? `74LS${ic.type.slice(2)}` : "NO IC"}
                      </div>
                      <span className="mock-pin-row">1 ••••••• 7:GND</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mock Quick Controls (only for testing without the real simulator) */}
            <div className="mock-quick-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() =>
                  commitBoard((p) => ({
                    ...p,
                    ics: DEMO_ICS.map((ic) => ({ ...ic })),
                  }))
                }
              >
                <Cpu size={14} />
                Insert 7404, 7408, 7432
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() =>
                  commitBoard((p) => ({
                    ...p,
                    ics: p.ics.length ? p.ics : DEMO_ICS.map((ic) => ({ ...ic })),
                    wires: DEMO_WIRES.map((w) => ({ ...w })),
                    faultInjected: false,
                  }))
                }
              >
                <Cable size={14} />
                Wire Demo Circuit
              </button>
              <button
                type="button"
                className={`btn-secondary ${board.faultInjected ? "is-warning" : ""}`}
                onClick={() =>
                  commitBoard((p) => ({ ...p, faultInjected: !p.faultInjected }))
                }
              >
                <AlertTriangle size={14} />
                {board.faultInjected ? "Clear Wiring Fault" : "Simulate B-Inverter Fault"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setHighlightedTerminals([]);
                  setLastVerifiedTable(undefined);
                  setBoard({
                    power: false,
                    inputs: [0, 0, 0, 0],
                    ics: [],
                    wires: [],
                    faultInjected: false,
                  });
                }}
              >
                <RotateCcw size={14} />
                Clear Board
              </button>
            </div>
          </div>

          {/* Bottom I/O Panel: 4 Input Switches + Output LED 1 */}
          <div className="mock-io-panel">
            <div className="mock-switches-block">
              <div className="mock-io-label">LOGIC INPUT SWITCHES (A, B, C, D)</div>
              <div className="mock-switches-row">
                {inputLabels.map((lbl, idx) => {
                  const val = board.inputs[idx];
                  const termId = `IN:${idx + 1}`;
                  return (
                    <button
                      key={lbl}
                      type="button"
                      className={`mock-switch-card ${val === 1 ? "is-high" : ""} ${
                        isHighlighted(termId) ? "is-highlighted" : ""
                      }`}
                      onClick={() =>
                        setBoard((prev) => {
                          const next = [...prev.inputs] as [number, number, number, number];
                          next[idx] = next[idx] === 1 ? 0 : 1;
                          return { ...prev, inputs: next };
                        })
                      }
                    >
                      <span className="mock-switch-name">
                        {lbl} ({termId})
                      </span>
                      <span className="mock-switch-val">{val}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mock-leds-block">
              <div className="mock-io-label">OUTPUT INDICATOR</div>
              <div
                className={`mock-led-card ${outputY === 1 ? "is-lit" : ""} ${
                  outputY === "X" ? "is-unknown" : ""
                } ${isHighlighted("OUT:1") ? "is-highlighted" : ""}`}
              >
                <div className="mock-led-bulb">
                  <Zap size={16} />
                </div>
                <div className="mock-led-meta">
                  <span className="mock-led-name">LED 1 (OUT:1) — Y</span>
                  <span className="mock-led-state">
                    {outputY === 1
                      ? "HIGH (1)"
                      : outputY === 0
                      ? "LOW (0)"
                      : outputY === "Z"
                      ? "POWER OFF (Z)"
                      : "UNWIRED (X)"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {highlightedTerminals.length > 0 && (
            <div className="mock-highlight-bar">
              <span>Highlighted terminals: {highlightedTerminals.join(", ")}</span>
              <button
                type="button"
                className="btn-link"
                onClick={() => setHighlightedTerminals([])}
              >
                Clear
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }
);
