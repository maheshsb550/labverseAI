import { create } from "zustand";
import type {
  IoTCircuitEvaluation,
  IoTComponentType,
  IoTVerificationResult,
  JumperWire,
  ObservationRow,
  ParsedCodeConfig,
  PlacedIoTComponent,
  SerialLogEntry,
  TelemetrySample,
  TimePreset,
} from "../types";
import { IOT_WIRE_COLORS } from "../engine/boardLayout";
import {
  evaluateIoTCircuit,
  parseArduinoCode,
  verifySmartStreetLight,
} from "../engine/iotCircuitEngine";
import {
  DEFAULT_ARDUINO_SKETCH,
  TIME_PRESET_VALUES,
  createExampleCircuit,
} from "../data/experimentData";

interface IoTSnapshot {
  components: PlacedIoTComponent[];
  wires: JumperWire[];
  usbPower: boolean;
}

const MAX_HISTORY = 60;
const MAX_TELEMETRY = 32;
const MAX_SERIAL_LOGS = 50;

let nextSeq = 1;
function genId(prefix: string): string {
  nextSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${nextSeq}`;
}

function nowTimeStr(): string {
  return new Date().toLocaleTimeString([], {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function wireKey(a: string, b: string): string {
  return a < b ? `${a}<->${b}` : `${b}<->${a}`;
}

function cloneSnap(s: {
  components: PlacedIoTComponent[];
  wires: JumperWire[];
  usbPower: boolean;
}): IoTSnapshot {
  return {
    components: s.components.map((c) => ({ ...c })),
    wires: s.wires.map((w) => ({ ...w })),
    usbPower: s.usbPower,
  };
}

export interface IoTLabStore {
  usbPower: boolean;
  simulationRunning: boolean;
  lightIntensity: number;
  timePreset: TimePreset;
  lightTestedCount: number;

  components: PlacedIoTComponent[];
  wires: JumperWire[];
  codeText: string;
  codeConfig: ParsedCodeConfig;

  evaluation: IoTCircuitEvaluation;
  verification: IoTVerificationResult | null;
  serialLogs: SerialLogEntry[];
  telemetryHistory: TelemetrySample[];
  observations: ObservationRow[];

  // UI & selection state
  selectedWireColor: string;
  selectedWireId: string | null;
  selectedComponentId: string | null;
  activeWireStart: string | null;
  pendingComponentType: IoTComponentType | null;
  highlightedTerminalIds: string[];
  zoom: number;
  pan: { x: number; y: number };
  statusBanner: { kind: "info" | "warning" | "error" | "success"; text: string } | null;

  // Viva
  vivaScore: number | null;
  vivaTotal: number;

  // Undo/Redo
  past: IoTSnapshot[];
  future: IoTSnapshot[];

  // Actions
  setUsbPower: (on: boolean) => void;
  toggleUsbPower: () => void;
  startSimulation: () => void;
  stopSimulation: () => void;
  setLightIntensity: (val: number, preset?: TimePreset) => void;
  applyTimePreset: (preset: Exclude<TimePreset, "custom">) => void;

  placeComponent: (
    type: IoTComponentType,
    holeA: string,
    holeB: string
  ) => { ok: boolean; reason?: string };
  moveComponent: (
    id: string,
    holeA: string,
    holeB: string
  ) => { ok: boolean; reason?: string };
  removeComponent: (id: string) => void;
  flipLedPolarity: (id: string) => void;

  addWire: (from: string, to: string, color?: string) => { ok: boolean; reason?: string };
  removeWire: (id: string) => void;
  recolorWire: (id: string, color: string) => void;
  clearWires: () => void;

  setCodeText: (text: string) => void;
  updateCodeParam: (
    param: "sensorPin" | "ledPin" | "threshold" | "hysteresis" | "intervalMs",
    value: number
  ) => void;
  resetCode: () => void;

  tickTelemetry: () => void;
  clearSerialLogs: () => void;
  recordCurrentObservation: () => void;
  clearObservations: () => void;
  setVivaResult: (score: number, total: number) => void;

  setSelectedWireColor: (hex: string) => void;
  setSelectedWireId: (id: string | null) => void;
  setSelectedComponentId: (id: string | null) => void;
  setActiveWireStart: (termId: string | null) => void;
  setPendingComponentType: (type: IoTComponentType | null) => void;
  highlightTerminals: (ids: string[]) => void;
  clearHighlights: () => void;

  setZoom: (z: number) => void;
  zoomBy: (delta: number) => void;
  setPan: (pan: { x: number; y: number }) => void;
  resetView: () => void;

  undo: () => void;
  redo: () => void;
  resetLab: () => void;
  loadExampleCircuit: () => void;
  verifyCircuit: () => IoTVerificationResult;
}

export function createIoTLabStore() {
  const initialConfig = parseArduinoCode(DEFAULT_ARDUINO_SKETCH);
  const initialLight = TIME_PRESET_VALUES.morning.intensity;
  const initialEval = evaluateIoTCircuit({
    usbPower: true,
    simulationRunning: true,
    lightIntensity: initialLight,
    components: [],
    wires: [],
    codeConfig: initialConfig,
    prevLedCommandOn: false,
  });

  return create<IoTLabStore>((set, get) => {
    const pushHistory = () => {
      const s = get();
      const nextPast = [...s.past, cloneSnap(s)];
      if (nextPast.length > MAX_HISTORY) nextPast.shift();
      return nextPast;
    };

    const recompute = (overrides?: Partial<{
      usbPower: boolean;
      simulationRunning: boolean;
      lightIntensity: number;
      components: PlacedIoTComponent[];
      wires: JumperWire[];
      codeConfig: ParsedCodeConfig;
    }>): IoTCircuitEvaluation => {
      const s = get();
      return evaluateIoTCircuit({
        usbPower: overrides?.usbPower ?? s.usbPower,
        simulationRunning: overrides?.simulationRunning ?? s.simulationRunning,
        lightIntensity: overrides?.lightIntensity ?? s.lightIntensity,
        components: overrides?.components ?? s.components,
        wires: overrides?.wires ?? s.wires,
        codeConfig: overrides?.codeConfig ?? s.codeConfig,
        prevLedCommandOn: s.evaluation.readings.ledCommandOn,
      });
    };

    return {
      usbPower: true,
      simulationRunning: true,
      lightIntensity: initialLight,
      timePreset: "morning",
      lightTestedCount: 0,

      components: [],
      wires: [],
      codeText: DEFAULT_ARDUINO_SKETCH,
      codeConfig: initialConfig,

      evaluation: initialEval,
      verification: null,
      serialLogs: [
        {
          id: "boot-1",
          time: nowTimeStr(),
          text: "[SIM] ESP32 DevKit V1 initialized (115200 baud — controlled educational simulation).",
          level: "info",
        },
      ],
      telemetryHistory: [],
      observations: [],

      selectedWireColor: IOT_WIRE_COLORS[0].hex,
      selectedWireId: null,
      selectedComponentId: null,
      activeWireStart: null,
      pendingComponentType: null,
      highlightedTerminalIds: [],
      zoom: 1,
      pan: { x: 0, y: 0 },
      statusBanner: {
        kind: "info",
        text: "Place LDR, 10kΩ, 220Ω, and LED on the breadboard, wire to ESP32, or click Load Example.",
      },

      vivaScore: null,
      vivaTotal: 5,

      past: [],
      future: [],

      setUsbPower: (on) => {
        const s = get();
        if (s.usbPower === on) return;
        const past = pushHistory();
        const evaluation = recompute({ usbPower: on });
        const nextLog: SerialLogEntry = {
          id: genId("log"),
          time: nowTimeStr(),
          text: on ? "[PWR] USB 5V connected → 3.3V LDO active." : "[PWR] USB power disconnected.",
          level: on ? "ok" : "warn",
        };
        set({
          usbPower: on,
          evaluation,
          verification: null,
          past,
          future: [],
          statusBanner: {
            kind: on ? "info" : "warning",
            text: on ? "ESP32 USB Power ON (3.3V regulated rail active)." : "ESP32 USB Power OFF.",
          },
          serialLogs: [...s.serialLogs, nextLog].slice(-MAX_SERIAL_LOGS),
        });
      },

      toggleUsbPower: () => get().setUsbPower(!get().usbPower),

      startSimulation: () => {
        const s = get();
        const evaluation = recompute({ simulationRunning: true });
        const nextLog: SerialLogEntry = {
          id: genId("log"),
          time: nowTimeStr(),
          text: `[SIM] Running loop() — LDR=GPIO${s.codeConfig.sensorPin}, LED=GPIO${s.codeConfig.ledPin}, Threshold=${s.codeConfig.threshold}.`,
          level: "ok",
        };
        set({
          simulationRunning: true,
          evaluation,
          statusBanner: { kind: "success", text: "Simulated ESP32 firmware running." },
          serialLogs: [...s.serialLogs, nextLog].slice(-MAX_SERIAL_LOGS),
        });
      },

      stopSimulation: () => {
        const s = get();
        const evaluation = recompute({ simulationRunning: false });
        const nextLog: SerialLogEntry = {
          id: genId("log"),
          time: nowTimeStr(),
          text: "[SIM] Execution paused by user.",
          level: "warn",
        };
        set({
          simulationRunning: false,
          evaluation,
          statusBanner: { kind: "warning", text: "Simulated ESP32 execution stopped." },
          serialLogs: [...s.serialLogs, nextLog].slice(-MAX_SERIAL_LOGS),
        });
      },

      setLightIntensity: (val, preset = "custom") => {
        const clamped = Math.max(0, Math.min(100, Math.round(val)));
        const s = get();
        const evaluation = recompute({ lightIntensity: clamped });
        set({
          lightIntensity: clamped,
          timePreset: preset,
          lightTestedCount: s.lightTestedCount + 1,
          evaluation,
        });
      },

      applyTimePreset: (preset) => {
        const target = TIME_PRESET_VALUES[preset];
        get().setLightIntensity(target.intensity, preset);
      },

      placeComponent: (type, holeA, holeB) => {
        const s = get();
        if (holeA === holeB) {
          return { ok: false, reason: "Component legs must span two different breadboard columns." };
        }
        const alreadyExists = s.components.find((c) => c.type === type);
        const past = pushHistory();
        let nextComponents: PlacedIoTComponent[];
        let createdId: string;

        if (alreadyExists) {
          // Reposition existing component of this type cleanly (1 of each kit part)
          createdId = alreadyExists.id;
          nextComponents = s.components.map((c) =>
            c.id === alreadyExists.id ? { ...c, holeA, holeB } : c
          );
        } else {
          createdId = genId(`cmp-${type}`);
          nextComponents = [
            ...s.components,
            {
              id: createdId,
              type,
              holeA,
              holeB,
              reversed: type === "led" ? false : undefined,
            },
          ];
        }

        const evaluation = recompute({ components: nextComponents });
        set({
          components: nextComponents,
          selectedComponentId: createdId,
          selectedWireId: null,
          pendingComponentType: null,
          evaluation,
          verification: null,
          past,
          future: [],
          statusBanner: {
            kind: "success",
            text: `Placed ${type.toUpperCase()} across ${holeA} and ${holeB}.`,
          },
        });
        return { ok: true };
      },

      moveComponent: (id, holeA, holeB) => {
        const s = get();
        const target = s.components.find((c) => c.id === id);
        if (!target) return { ok: false, reason: "Component not found." };
        if (target.holeA === holeA && target.holeB === holeB) return { ok: true };
        const past = pushHistory();
        const nextComponents = s.components.map((c) =>
          c.id === id ? { ...c, holeA, holeB } : c
        );
        const evaluation = recompute({ components: nextComponents });
        set({
          components: nextComponents,
          evaluation,
          verification: null,
          past,
          future: [],
          statusBanner: {
            kind: "info",
            text: `Moved ${target.type.toUpperCase()} to ${holeA} ↔ ${holeB}.`,
          },
        });
        return { ok: true };
      },

      removeComponent: (id) => {
        const s = get();
        const target = s.components.find((c) => c.id === id);
        if (!target) return;
        const past = pushHistory();
        const nextComponents = s.components.filter((c) => c.id !== id);
        const evaluation = recompute({ components: nextComponents });
        set({
          components: nextComponents,
          selectedComponentId: s.selectedComponentId === id ? null : s.selectedComponentId,
          evaluation,
          verification: null,
          past,
          future: [],
          statusBanner: { kind: "info", text: `Removed ${target.type.toUpperCase()} from breadboard.` },
        });
      },

      flipLedPolarity: (id) => {
        const s = get();
        const target = s.components.find((c) => c.id === id && c.type === "led");
        if (!target) return;
        const past = pushHistory();
        const nextReversed = !target.reversed;
        const nextComponents = s.components.map((c) =>
          c.id === id ? { ...c, reversed: nextReversed } : c
        );
        const evaluation = recompute({ components: nextComponents });
        set({
          components: nextComponents,
          evaluation,
          verification: null,
          past,
          future: [],
          statusBanner: {
            kind: nextReversed ? "warning" : "info",
            text: nextReversed
              ? "LED polarity flipped (Anode on right, Cathode on left)."
              : "LED polarity set to normal (Anode + on left, Cathode - on right).",
          },
        });
      },

      addWire: (from, to, color) => {
        if (from === to) return { ok: false, reason: "Cannot connect a terminal to itself." };
        const s = get();
        const key = wireKey(from, to);
        const dup = s.wires.find((w) => wireKey(w.from, w.to) === key);
        if (dup) {
          set({
            activeWireStart: null,
            selectedWireId: dup.id,
            statusBanner: { kind: "warning", text: `Jumper wire ${from} ↔ ${to} already exists.` },
          });
          return { ok: false, reason: "Wire already exists." };
        }

        const past = pushHistory();
        const newWire: JumperWire = {
          id: genId("w"),
          from,
          to,
          color: color ?? s.selectedWireColor,
        };
        const nextWires = [...s.wires, newWire];
        const evaluation = recompute({ wires: nextWires });

        set({
          wires: nextWires,
          activeWireStart: null,
          selectedWireId: newWire.id,
          selectedComponentId: null,
          evaluation,
          verification: null,
          past,
          future: [],
          statusBanner: { kind: "info", text: `Connected jumper wire ${from} → ${to}.` },
        });
        return { ok: true };
      },

      removeWire: (id) => {
        const s = get();
        const target = s.wires.find((w) => w.id === id);
        if (!target) return;
        const past = pushHistory();
        const nextWires = s.wires.filter((w) => w.id !== id);
        const evaluation = recompute({ wires: nextWires });
        set({
          wires: nextWires,
          selectedWireId: s.selectedWireId === id ? null : s.selectedWireId,
          evaluation,
          verification: null,
          past,
          future: [],
          statusBanner: { kind: "info", text: `Removed wire ${target.from} ↔ ${target.to}.` },
        });
      },

      recolorWire: (id, color) => {
        const s = get();
        if (!s.wires.some((w) => w.id === id)) return;
        const past = pushHistory();
        set({
          wires: s.wires.map((w) => (w.id === id ? { ...w, color } : w)),
          past,
          future: [],
        });
      },

      clearWires: () => {
        const s = get();
        if (s.wires.length === 0) return;
        const past = pushHistory();
        const evaluation = recompute({ wires: [] });
        set({
          wires: [],
          selectedWireId: null,
          activeWireStart: null,
          evaluation,
          verification: null,
          past,
          future: [],
          statusBanner: { kind: "info", text: "Cleared all jumper wires." },
        });
      },

      setCodeText: (text) => {
        const parsed = parseArduinoCode(text);
        const evaluation = recompute({ codeConfig: parsed });
        set({
          codeText: text,
          codeConfig: parsed,
          evaluation,
          verification: null,
        });
      },

      updateCodeParam: (param, value) => {
        const s = get();
        let nextCode = s.codeText;
        const replacements: Record<typeof param, [RegExp, string]> = {
          sensorPin: [/((?:const\s+int|int)\s+LDR_PIN\s*=\s*)\d+/, `$1${value}`],
          ledPin: [/((?:const\s+int|int)\s+LED_PIN\s*=\s*)\d+/, `$1${value}`],
          threshold: [/((?:const\s+int|int)\s+LIGHT_THRESHOLD\s*=\s*)\d+/, `$1${value}`],
          hysteresis: [/((?:const\s+int|int)\s+HYSTERESIS\s*=\s*)\d+/, `$1${value}`],
          intervalMs: [/((?:const\s+int|int)\s+SAMPLE_INTERVAL_MS\s*=\s*)\d+/, `$1${value}`],
        };
        const [regex, rep] = replacements[param];
        if (regex.test(nextCode)) {
          nextCode = nextCode.replace(regex, rep);
        }
        get().setCodeText(nextCode);
      },

      resetCode: () => {
        get().setCodeText(DEFAULT_ARDUINO_SKETCH);
        set({ statusBanner: { kind: "info", text: "Restored default ESP32 smart street light sketch." } });
      },

      tickTelemetry: () => {
        const s = get();
        if (!s.usbPower || !s.simulationRunning) return;
        const r = s.evaluation.readings;
        const ts = nowTimeStr();

        const sample: TelemetrySample = {
          timestamp: ts,
          lightIntensity: r.lightIntensity,
          adc: r.adcValue,
          voltage: r.voutVolts,
          threshold: r.threshold,
          ledOn: r.ledPhysicallyOn,
        };

        const faultTag = s.evaluation.hasErrors ? " [WIRING FAULT]" : "";
        const line = `Light=${r.lightIntensity}% | R_LDR=${(r.ldrResistanceOhm / 1000).toFixed(
          2
        )}kΩ | Vout=${r.voutVolts.toFixed(2)}V | ADC=${r.adcValue}/${r.threshold} | Lamp=${
          r.ledPhysicallyOn ? "ON" : "OFF"
        }${faultTag}`;

        const nextLog: SerialLogEntry = {
          id: genId("ser"),
          time: ts,
          text: line,
          level: s.evaluation.hasErrors ? "error" : r.ledPhysicallyOn ? "ok" : "info",
        };
        set({
          telemetryHistory: [...s.telemetryHistory, sample].slice(-MAX_TELEMETRY),
          serialLogs: [...s.serialLogs, nextLog].slice(-MAX_SERIAL_LOGS),
        });
      },

      clearSerialLogs: () => set({ serialLogs: [] }),

      recordCurrentObservation: () => {
        const s = get();
        const r = s.evaluation.readings;
        const cond =
          r.lightIntensity <= 18
            ? "Night (Dark)"
            : r.lightIntensity <= 40
            ? "Evening (Dusk)"
            : r.lightIntensity <= 78
            ? "Morning"
            : "Bright Afternoon";

        const row: ObservationRow = {
          id: genId("obs"),
          condition: cond,
          lightIntensity: r.lightIntensity,
          ldrResistanceKOhm: Number((r.ldrResistanceOhm / 1000).toFixed(2)),
          voltageV: Number(r.voutVolts.toFixed(2)),
          adcValue: r.adcValue,
          ledStatus: r.ledPhysicallyOn ? "ON" : "OFF",
        };
        set({
          observations: [...s.observations, row].slice(-16),
          statusBanner: {
            kind: "info",
            text: `Recorded live observation: ${cond} (${r.lightIntensity}%) → ADC ${r.adcValue}, LED ${row.ledStatus}.`,
          },
        });
      },

      clearObservations: () => set({ observations: [] }),

      setVivaResult: (score, total) => set({ vivaScore: score, vivaTotal: total }),

      setSelectedWireColor: (hex) => set({ selectedWireColor: hex }),
      setSelectedWireId: (id) =>
        set({ selectedWireId: id, selectedComponentId: id ? null : get().selectedComponentId }),
      setSelectedComponentId: (id) =>
        set({ selectedComponentId: id, selectedWireId: id ? null : get().selectedWireId }),
      setActiveWireStart: (termId) =>
        set({ activeWireStart: termId, pendingComponentType: null }),
      setPendingComponentType: (type) =>
        set({ pendingComponentType: type, activeWireStart: null }),
      highlightTerminals: (ids) => set({ highlightedTerminalIds: [...new Set(ids)] }),
      clearHighlights: () => set({ highlightedTerminalIds: [] }),

      setZoom: (z) => set({ zoom: Math.min(2.4, Math.max(0.6, Number(z.toFixed(2)))) }),
      zoomBy: (delta) =>
        set({ zoom: Math.min(2.4, Math.max(0.6, Number((get().zoom + delta).toFixed(2)))) }),
      setPan: (pan) => set({ pan }),
      resetView: () => set({ zoom: 1, pan: { x: 0, y: 0 } }),

      undo: () => {
        const s = get();
        if (s.past.length === 0) return;
        const prev = s.past[s.past.length - 1];
        const nextPast = s.past.slice(0, -1);
        const nextFuture = [cloneSnap(s), ...s.future].slice(0, MAX_HISTORY);
        const evaluation = recompute({
          components: prev.components,
          wires: prev.wires,
          usbPower: prev.usbPower,
        });
        set({
          components: prev.components,
          wires: prev.wires,
          usbPower: prev.usbPower,
          selectedComponentId: null,
          selectedWireId: null,
          activeWireStart: null,
          evaluation,
          verification: null,
          past: nextPast,
          future: nextFuture,
          statusBanner: { kind: "info", text: "Undid last workspace edit." },
        });
      },

      redo: () => {
        const s = get();
        if (s.future.length === 0) return;
        const next = s.future[0];
        const nextFuture = s.future.slice(1);
        const nextPast = [...s.past, cloneSnap(s)].slice(-MAX_HISTORY);
        const evaluation = recompute({
          components: next.components,
          wires: next.wires,
          usbPower: next.usbPower,
        });
        set({
          components: next.components,
          wires: next.wires,
          usbPower: next.usbPower,
          selectedComponentId: null,
          selectedWireId: null,
          activeWireStart: null,
          evaluation,
          verification: null,
          past: nextPast,
          future: nextFuture,
          statusBanner: { kind: "info", text: "Redid workspace edit." },
        });
      },

      resetLab: () => {
        const s = get();
        const hadWork = s.components.length > 0 || s.wires.length > 0;
        const past = hadWork ? pushHistory() : s.past;
        const freshConfig = parseArduinoCode(DEFAULT_ARDUINO_SKETCH);
        const evaluation = evaluateIoTCircuit({
          usbPower: true,
          simulationRunning: true,
          lightIntensity: TIME_PRESET_VALUES.morning.intensity,
          components: [],
          wires: [],
          codeConfig: freshConfig,
          prevLedCommandOn: false,
        });
        set({
          usbPower: true,
          simulationRunning: true,
          lightIntensity: TIME_PRESET_VALUES.morning.intensity,
          timePreset: "morning",
          lightTestedCount: 0,
          components: [],
          wires: [],
          codeText: DEFAULT_ARDUINO_SKETCH,
          codeConfig: freshConfig,
          evaluation,
          verification: null,
          telemetryHistory: [],
          observations: [],
          selectedComponentId: null,
          selectedWireId: null,
          activeWireStart: null,
          pendingComponentType: null,
          highlightedTerminalIds: [],
          past,
          future: [],
          statusBanner: { kind: "info", text: "IoT workbench reset to a clean state." },
        });
      },

      loadExampleCircuit: () => {
        const past = pushHistory();
        const ex = createExampleCircuit();
        const freshConfig = parseArduinoCode(DEFAULT_ARDUINO_SKETCH);
        const evaluation = evaluateIoTCircuit({
          usbPower: true,
          simulationRunning: true,
          lightIntensity: get().lightIntensity,
          components: ex.components,
          wires: ex.wires,
          codeConfig: freshConfig,
          prevLedCommandOn: false,
        });
        set({
          usbPower: true,
          simulationRunning: true,
          components: ex.components,
          wires: ex.wires,
          codeText: DEFAULT_ARDUINO_SKETCH,
          codeConfig: freshConfig,
          evaluation,
          verification: null,
          selectedComponentId: null,
          selectedWireId: null,
          activeWireStart: null,
          pendingComponentType: null,
          past,
          future: [],
          statusBanner: {
            kind: "success",
            text: "Loaded Smart Street Light reference circuit! Slide the Day/Night control or click Verify.",
          },
        });
      },

      verifyCircuit: () => {
        const s = get();
        const res = verifySmartStreetLight({
          usbPower: s.usbPower,
          components: s.components,
          wires: s.wires,
          codeConfig: s.codeConfig,
        });
        set({
          verification: res,
          statusBanner: res.passed
            ? {
                kind: "success",
                text: "Verification PASSED: Smart Street Light responds accurately across Night, Evening, Morning & Afternoon!",
              }
            : {
                kind: "error",
                text: `Verification FAILED: ${res.points.filter((p) => p.passed).length}/4 lighting tests passed. Inspect diagnostics.`,
              },
        });
        return res;
      },
    };
  });
}

export type IoTLabStoreHook = ReturnType<typeof createIoTLabStore>;
