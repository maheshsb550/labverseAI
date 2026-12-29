import { create } from "zustand";
import type {
  CircuitEvaluation,
  Diagnostic,
  ICType,
  PlacedIC,
  SimulatorState,
  TruthRow,
  Wire,
} from "../types";
import { WIRE_COLORS } from "../engine/boardLayout";
import { evaluateCircuit } from "../engine/circuitEngine";
import {
  buildExperiment1ADiagnostics,
  createDemoCircuit,
  verifyExperiment1A,
} from "../engine/experiment1A";

interface CircuitSnapshot {
  ics: PlacedIC[];
  wires: Wire[];
  power: boolean;
}

const MAX_HISTORY = 60;
const INITIAL_INPUTS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

let idCounter = 1;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

function cloneSnapshot(state: {
  ics: PlacedIC[];
  wires: Wire[];
  power: boolean;
}): CircuitSnapshot {
  return {
    ics: state.ics.map((ic) => ({ ...ic })),
    wires: state.wires.map((w) => ({ ...w })),
    power: state.power,
  };
}

function wireKey(a: string, b: string): string {
  return a < b ? `${a}<->${b}` : `${b}<->${a}`;
}

function recomputeLive(
  power: boolean,
  inputs: number[],
  ics: PlacedIC[],
  wires: Wire[]
): {
  evaluation: CircuitEvaluation;
  diagnostics: Diagnostic[];
} {
  const evaluation = evaluateCircuit({ power, inputs, ics, wires });
  const diagnostics = buildExperiment1ADiagnostics(evaluation, ics, wires, power);
  return { evaluation, diagnostics };
}

export interface SimulatorStore {
  // Core circuit state
  power: boolean;
  inputs: number[];
  ics: PlacedIC[];
  wires: Wire[];
  evaluation: CircuitEvaluation;
  diagnostics: Diagnostic[];
  truthTable: TruthRow[];
  isCorrect: boolean;

  // Interactive UI state
  selectedWireColor: string;
  selectedWireId: string | null;
  selectedIcId: string | null;
  activeWireStart: string | null;
  pendingIcType: ICType | null;
  highlightedTerminalIds: string[];
  zoom: number;
  pan: { x: number; y: number };
  showPinLabels: boolean;
  statusBanner: { kind: "info" | "warning" | "error" | "success"; text: string } | null;

  // Undo / Redo history
  past: CircuitSnapshot[];
  future: CircuitSnapshot[];

  // Actions
  setPower: (on: boolean) => void;
  togglePower: () => void;
  setInput: (index: number, value: 0 | 1) => void;
  toggleInput: (index: number) => void;

  placeIC: (type: ICType, slot: number) => { ok: boolean; reason?: string };
  removeIC: (icId: string) => void;
  replaceIC: (slot: number, newType: ICType) => void;
  moveIC: (icId: string, targetSlot: number) => { ok: boolean; reason?: string };

  addWire: (from: string, to: string, color?: string) => { ok: boolean; reason?: string };
  removeWire: (wireId: string) => void;
  recolorWire: (wireId: string, color: string) => void;
  clearWires: () => void;

  setSelectedWireColor: (hex: string) => void;
  setSelectedWireId: (id: string | null) => void;
  setSelectedIcId: (id: string | null) => void;
  setActiveWireStart: (terminalId: string | null) => void;
  setPendingIcType: (type: ICType | null) => void;
  setShowPinLabels: (show: boolean) => void;
  setStatusBanner: (
    banner: { kind: "info" | "warning" | "error" | "success"; text: string } | null
  ) => void;

  highlightTerminals: (ids: string[]) => void;
  clearHighlights: () => void;

  setZoom: (zoom: number) => void;
  zoomBy: (delta: number) => void;
  setPan: (pan: { x: number; y: number }) => void;
  resetView: () => void;

  undo: () => void;
  redo: () => void;
  reset: () => void;
  loadDemo: () => void;
  verify: () => SimulatorState;
  getExternalState: () => SimulatorState;
}

export function createSimulatorStore() {
  const initialLive = recomputeLive(true, INITIAL_INPUTS, [], []);

  return create<SimulatorStore>((set, get) => {
    const pushHistory = () => {
      const s = get();
      const nextPast = [...s.past, cloneSnapshot(s)];
      if (nextPast.length > MAX_HISTORY) nextPast.shift();
      return nextPast;
    };

    const buildExternalState = (s: SimulatorStore): SimulatorState => ({
      power: s.power,
      inputs: [...s.inputs],
      outputs: [...s.evaluation.outputs],
      ics: s.ics.map((ic) => ({ id: ic.id, type: ic.type, slot: ic.slot })),
      wires: s.wires.map((w) => ({
        id: w.id,
        from: w.from,
        to: w.to,
        color: w.color,
      })),
      diagnostics: s.diagnostics.map((d) => ({
        ...d,
        terminalIds: d.terminalIds ? [...d.terminalIds] : undefined,
      })),
      truthTable: s.truthTable.map((r) => ({
        inputs: [...r.inputs] as [number, number, number, number],
        expected: r.expected,
        observed: r.observed,
        correct: r.correct,
      })),
      isCorrect: s.isCorrect,
    });

    return {
      power: true,
      inputs: [...INITIAL_INPUTS],
      ics: [],
      wires: [],
      evaluation: initialLive.evaluation,
      diagnostics: initialLive.diagnostics,
      truthTable: [],
      isCorrect: false,

      selectedWireColor: WIRE_COLORS[0].hex,
      selectedWireId: null,
      selectedIcId: null,
      activeWireStart: null,
      pendingIcType: null,
      highlightedTerminalIds: [],
      zoom: 1,
      pan: { x: 0, y: 0 },
      showPinLabels: true,
      statusBanner: null,

      past: [],
      future: [],

      setPower: (on) => {
        const s = get();
        if (s.power === on) return;
        const past = pushHistory();
        const { evaluation, diagnostics } = recomputeLive(on, s.inputs, s.ics, s.wires);
        set({
          power: on,
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past,
          future: [],
          statusBanner: {
            kind: on ? "info" : "warning",
            text: on ? "Trainer power switched ON (+5V active)." : "Trainer power switched OFF.",
          },
        });
      },

      togglePower: () => {
        get().setPower(!get().power);
      },

      setInput: (index, value) => {
        const s = get();
        if (index < 0 || index >= s.inputs.length) return;
        const clamped = value ? 1 : 0;
        if (s.inputs[index] === clamped) return;
        const nextInputs = [...s.inputs];
        nextInputs[index] = clamped;
        const { evaluation, diagnostics } = recomputeLive(s.power, nextInputs, s.ics, s.wires);
        // Preserve existing verification if circuit itself was not edited
        set({
          inputs: nextInputs,
          evaluation,
          diagnostics: s.truthTable.length > 0 ? s.diagnostics : diagnostics,
        });
      },

      toggleInput: (index) => {
        const s = get();
        if (index < 0 || index >= s.inputs.length) return;
        get().setInput(index, s.inputs[index] ? 0 : 1);
      },

      placeIC: (type, slot) => {
        if (slot < 1 || slot > 4) {
          return { ok: false, reason: "Invalid socket slot." };
        }
        const s = get();
        const existing = s.ics.find((ic) => ic.slot === slot);
        if (existing) {
          set({
            statusBanner: {
              kind: "error",
              text: `Slot ${slot} is already occupied by IC ${existing.type}. Remove or replace it first.`,
            },
          });
          return { ok: false, reason: `Slot ${slot} is occupied by ${existing.type}.` };
        }

        const past = pushHistory();
        const newIc: PlacedIC = { id: nextId(`ic-${type}`), type, slot };
        const nextIcs = [...s.ics, newIc].sort((a, b) => a.slot - b.slot);
        const { evaluation, diagnostics } = recomputeLive(s.power, s.inputs, nextIcs, s.wires);

        set({
          ics: nextIcs,
          selectedIcId: newIc.id,
          selectedWireId: null,
          pendingIcType: null,
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past,
          future: [],
          statusBanner: {
            kind: "success",
            text: `Inserted IC ${type} into Slot ${slot} (Pins 1–14 top-aligned).`,
          },
        });
        return { ok: true };
      },

      removeIC: (icId) => {
        const s = get();
        const target = s.ics.find((ic) => ic.id === icId);
        if (!target) return;
        const past = pushHistory();
        const nextIcs = s.ics.filter((ic) => ic.id !== icId);
        // Keep patch cords safely attached to socket terminals (realistic ZIF removal)
        const { evaluation, diagnostics } = recomputeLive(s.power, s.inputs, nextIcs, s.wires);

        set({
          ics: nextIcs,
          selectedIcId: s.selectedIcId === icId ? null : s.selectedIcId,
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past,
          future: [],
          statusBanner: {
            kind: "info",
            text: `Removed IC ${target.type} from Slot ${target.slot}. Existing socket wires remain in place.`,
          },
        });
      },

      replaceIC: (slot, newType) => {
        const s = get();
        const existing = s.ics.find((ic) => ic.slot === slot);
        if (!existing) {
          get().placeIC(newType, slot);
          return;
        }
        if (existing.type === newType) return;

        const past = pushHistory();
        const newIc: PlacedIC = { id: nextId(`ic-${newType}`), type: newType, slot };
        const nextIcs = s.ics
          .map((ic) => (ic.slot === slot ? newIc : ic))
          .sort((a, b) => a.slot - b.slot);
        const { evaluation, diagnostics } = recomputeLive(s.power, s.inputs, nextIcs, s.wires);

        set({
          ics: nextIcs,
          selectedIcId: newIc.id,
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past,
          future: [],
          statusBanner: {
            kind: "info",
            text: `Replaced Slot ${slot} IC (${existing.type} → ${newType}).`,
          },
        });
      },

      moveIC: (icId, targetSlot) => {
        if (targetSlot < 1 || targetSlot > 4) {
          return { ok: false, reason: "Invalid slot." };
        }
        const s = get();
        const source = s.ics.find((ic) => ic.id === icId);
        if (!source) return { ok: false, reason: "IC not found." };
        if (source.slot === targetSlot) return { ok: true };

        const occupant = s.ics.find((ic) => ic.slot === targetSlot);
        if (occupant) {
          set({
            statusBanner: {
              kind: "error",
              text: `Cannot move to Slot ${targetSlot}: occupied by IC ${occupant.type}.`,
            },
          });
          return { ok: false, reason: `Slot ${targetSlot} is occupied.` };
        }

        const past = pushHistory();
        const nextIcs = s.ics
          .map((ic) => (ic.id === icId ? { ...ic, slot: targetSlot } : ic))
          .sort((a, b) => a.slot - b.slot);
        const { evaluation, diagnostics } = recomputeLive(s.power, s.inputs, nextIcs, s.wires);

        set({
          ics: nextIcs,
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past,
          future: [],
          statusBanner: {
            kind: "info",
            text: `Moved IC ${source.type} from Slot ${source.slot} to Slot ${targetSlot}.`,
          },
        });
        return { ok: true };
      },

      addWire: (from, to, color) => {
        if (from === to) {
          return { ok: false, reason: "Cannot connect a terminal to itself." };
        }
        const s = get();
        const key = wireKey(from, to);
        const dup = s.wires.find((w) => wireKey(w.from, w.to) === key);
        if (dup) {
          set({
            activeWireStart: null,
            selectedWireId: dup.id,
            statusBanner: {
              kind: "warning",
              text: `Connection between ${from} and ${to} already exists.`,
            },
          });
          return { ok: false, reason: "Identical connection already exists." };
        }

        const past = pushHistory();
        const wireColor = color ?? s.selectedWireColor;
        const newWire: Wire = { id: nextId("wire"), from, to, color: wireColor };
        const nextWires = [...s.wires, newWire];
        const { evaluation, diagnostics } = recomputeLive(s.power, s.inputs, s.ics, nextWires);

        set({
          wires: nextWires,
          activeWireStart: null,
          selectedWireId: newWire.id,
          selectedIcId: null,
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past,
          future: [],
          statusBanner: {
            kind: "info",
            text: `Connected ${from} → ${to}.`,
          },
        });
        return { ok: true };
      },

      removeWire: (wireId) => {
        const s = get();
        const target = s.wires.find((w) => w.id === wireId);
        if (!target) return;
        const past = pushHistory();
        const nextWires = s.wires.filter((w) => w.id !== wireId);
        const { evaluation, diagnostics } = recomputeLive(s.power, s.inputs, s.ics, nextWires);

        set({
          wires: nextWires,
          selectedWireId: s.selectedWireId === wireId ? null : s.selectedWireId,
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past,
          future: [],
          statusBanner: {
            kind: "info",
            text: `Removed wire ${target.from} ↔ ${target.to}.`,
          },
        });
      },

      recolorWire: (wireId, color) => {
        const s = get();
        if (!s.wires.some((w) => w.id === wireId)) return;
        const past = pushHistory();
        const nextWires = s.wires.map((w) => (w.id === wireId ? { ...w, color } : w));
        set({
          wires: nextWires,
          past,
          future: [],
        });
      },

      clearWires: () => {
        const s = get();
        if (s.wires.length === 0) return;
        const past = pushHistory();
        const { evaluation, diagnostics } = recomputeLive(s.power, s.inputs, s.ics, []);
        set({
          wires: [],
          selectedWireId: null,
          activeWireStart: null,
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past,
          future: [],
          statusBanner: {
            kind: "info",
            text: "Cleared all patch cords.",
          },
        });
      },

      setSelectedWireColor: (hex) => set({ selectedWireColor: hex }),
      setSelectedWireId: (id) =>
        set({ selectedWireId: id, selectedIcId: id ? null : get().selectedIcId }),
      setSelectedIcId: (id) =>
        set({ selectedIcId: id, selectedWireId: id ? null : get().selectedWireId }),
      setActiveWireStart: (terminalId) =>
        set({ activeWireStart: terminalId, pendingIcType: null }),
      setPendingIcType: (type) =>
        set({ pendingIcType: type, activeWireStart: null }),
      setShowPinLabels: (show) => set({ showPinLabels: show }),
      setStatusBanner: (banner) => set({ statusBanner: banner }),

      highlightTerminals: (ids) => set({ highlightedTerminalIds: [...new Set(ids)] }),
      clearHighlights: () => set({ highlightedTerminalIds: [] }),

      setZoom: (zoom) => set({ zoom: Math.min(2.5, Math.max(0.55, Number(zoom.toFixed(2)))) }),
      zoomBy: (delta) => {
        const next = Math.min(2.5, Math.max(0.55, Number((get().zoom + delta).toFixed(2))));
        set({ zoom: next });
      },
      setPan: (pan) => set({ pan }),
      resetView: () => set({ zoom: 1, pan: { x: 0, y: 0 } }),

      undo: () => {
        const s = get();
        if (s.past.length === 0) return;
        const prev = s.past[s.past.length - 1];
        const nextPast = s.past.slice(0, -1);
        const nextFuture = [cloneSnapshot(s), ...s.future].slice(0, MAX_HISTORY);
        const { evaluation, diagnostics } = recomputeLive(
          prev.power,
          s.inputs,
          prev.ics,
          prev.wires
        );
        set({
          power: prev.power,
          ics: prev.ics,
          wires: prev.wires,
          selectedWireId: null,
          selectedIcId: null,
          activeWireStart: null,
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past: nextPast,
          future: nextFuture,
          statusBanner: { kind: "info", text: "Undid last circuit edit." },
        });
      },

      redo: () => {
        const s = get();
        if (s.future.length === 0) return;
        const next = s.future[0];
        const nextFuture = s.future.slice(1);
        const nextPast = [...s.past, cloneSnapshot(s)].slice(-MAX_HISTORY);
        const { evaluation, diagnostics } = recomputeLive(
          next.power,
          s.inputs,
          next.ics,
          next.wires
        );
        set({
          power: next.power,
          ics: next.ics,
          wires: next.wires,
          selectedWireId: null,
          selectedIcId: null,
          activeWireStart: null,
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past: nextPast,
          future: nextFuture,
          statusBanner: { kind: "info", text: "Redid circuit edit." },
        });
      },

      reset: () => {
        const s = get();
        const hadWork = s.ics.length > 0 || s.wires.length > 0;
        const past = hadWork ? pushHistory() : s.past;
        const freshInputs = [...INITIAL_INPUTS];
        const { evaluation, diagnostics } = recomputeLive(true, freshInputs, [], []);
        set({
          power: true,
          inputs: freshInputs,
          ics: [],
          wires: [],
          selectedWireId: null,
          selectedIcId: null,
          activeWireStart: null,
          pendingIcType: null,
          highlightedTerminalIds: [],
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past,
          future: [],
          statusBanner: { kind: "info", text: "Trainer kit reset to clean state." },
        });
      },

      loadDemo: () => {
        const past = pushHistory();
        const demo = createDemoCircuit();
        const { evaluation, diagnostics } = recomputeLive(
          demo.power,
          demo.inputs,
          demo.ics,
          demo.wires
        );
        set({
          power: demo.power,
          inputs: demo.inputs,
          ics: demo.ics,
          wires: demo.wires,
          selectedWireId: null,
          selectedIcId: null,
          activeWireStart: null,
          pendingIcType: null,
          evaluation,
          diagnostics,
          truthTable: [],
          isCorrect: false,
          past,
          future: [],
          statusBanner: {
            kind: "success",
            text: "Loaded guided reference circuit for Experiment 1A (Y = AB' + CD'). Toggle Switches 1–4 or click Verify!",
          },
        });
      },

      verify: () => {
        const s = get();
        const res = verifyExperiment1A({
          power: s.power,
          inputs: s.inputs,
          ics: s.ics,
          wires: s.wires,
        });
        set({
          truthTable: res.truthTable,
          isCorrect: res.isCorrect,
          diagnostics: res.diagnostics,
          statusBanner: res.isCorrect
            ? {
                kind: "success",
                text: "Verification PASSED: All 16/16 combinations match Y = AB' + CD'!",
              }
            : {
                kind: "error",
                text: `Verification FAILED: ${res.truthTable.filter((r) => r.correct).length}/16 combinations match. Check diagnostics.`,
              },
        });
        return buildExternalState(get());
      },

      getExternalState: () => buildExternalState(get()),
    };
  });
}

export type SimulatorStoreHook = ReturnType<typeof createSimulatorStore>;
