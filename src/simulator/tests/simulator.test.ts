import { describe, expect, it } from "vitest";
import { evaluateCircuit } from "../engine/circuitEngine";
import {
  EXPERIMENT_1A_EXPECTED,
  createDemoCircuit,
  verifyExperiment1A,
} from "../engine/experiment1A";
import { createSimulatorStore } from "../store/useSimulatorStore";
import type { PlacedIC, Wire } from "../types";

const ZEROS_10 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

function inputsWith(vals: number[]): number[] {
  const arr = [...ZEROS_10];
  vals.forEach((v, i) => {
    arr[i] = v;
  });
  return arr;
}

describe("Digital Circuit Engine — Logic Gates & Electrical Rules", () => {
  it("evaluates 7404 NOT gate accurately", () => {
    const ics: PlacedIC[] = [{ id: "ic1", type: "7404", slot: 1 }];
    const wires: Wire[] = [
      { id: "v1", from: "VCC:1", to: "SLOT:1:PIN:14", color: "#dc2626" },
      { id: "g1", from: "GND:1", to: "SLOT:1:PIN:7", color: "#1e293b" },
      { id: "w1", from: "IN:1", to: "SLOT:1:PIN:1", color: "#2563eb" },
      { id: "w2", from: "SLOT:1:PIN:2", to: "OUT:1", color: "#2563eb" },
    ];

    const low = evaluateCircuit({ power: true, inputs: inputsWith([0]), ics, wires });
    expect(low.outputs[0]).toBe(1);
    expect(low.icPowerStatus["ic1"].powered).toBe(true);

    const high = evaluateCircuit({ power: true, inputs: inputsWith([1]), ics, wires });
    expect(high.outputs[0]).toBe(0);
  });

  it("evaluates 7408 AND gate across all 4 input combinations", () => {
    const ics: PlacedIC[] = [{ id: "ic1", type: "7408", slot: 2 }];
    const wires: Wire[] = [
      { id: "v1", from: "VCC:2", to: "SLOT:2:PIN:14", color: "#dc2626" },
      { id: "g1", from: "GND:2", to: "SLOT:2:PIN:7", color: "#1e293b" },
      { id: "w1", from: "IN:1", to: "SLOT:2:PIN:1", color: "#2563eb" },
      { id: "w2", from: "IN:2", to: "SLOT:2:PIN:2", color: "#16a34a" },
      { id: "w3", from: "SLOT:2:PIN:3", to: "OUT:1", color: "#ea580c" },
    ];

    const cases: Array<[number, number, number]> = [
      [0, 0, 0],
      [0, 1, 0],
      [1, 0, 0],
      [1, 1, 1],
    ];
    for (const [a, b, exp] of cases) {
      const res = evaluateCircuit({ power: true, inputs: inputsWith([a, b]), ics, wires });
      expect(res.outputs[0]).toBe(exp);
    }
  });

  it("evaluates 7432 OR gate across all 4 input combinations", () => {
    const ics: PlacedIC[] = [{ id: "ic1", type: "7432", slot: 3 }];
    const wires: Wire[] = [
      { id: "v1", from: "VCC:3", to: "SLOT:3:PIN:14", color: "#dc2626" },
      { id: "g1", from: "GND:3", to: "SLOT:3:PIN:7", color: "#1e293b" },
      { id: "w1", from: "IN:1", to: "SLOT:3:PIN:1", color: "#2563eb" },
      { id: "w2", from: "IN:2", to: "SLOT:3:PIN:2", color: "#16a34a" },
      { id: "w3", from: "SLOT:3:PIN:3", to: "OUT:1", color: "#ea580c" },
    ];

    const cases: Array<[number, number, number]> = [
      [0, 0, 0],
      [0, 1, 1],
      [1, 0, 1],
      [1, 1, 1],
    ];
    for (const [a, b, exp] of cases) {
      const res = evaluateCircuit({ power: true, inputs: inputsWith([a, b]), ics, wires });
      expect(res.outputs[0]).toBe(exp);
    }
  });

  it("enforces IC power validation: missing VCC", () => {
    const ics: PlacedIC[] = [{ id: "ic1", type: "7404", slot: 1 }];
    const wires: Wire[] = [
      { id: "g1", from: "GND:1", to: "SLOT:1:PIN:7", color: "#1e293b" },
      { id: "w1", from: "IN:1", to: "SLOT:1:PIN:1", color: "#2563eb" },
      { id: "w2", from: "SLOT:1:PIN:2", to: "OUT:1", color: "#2563eb" },
    ];

    const res = evaluateCircuit({ power: true, inputs: inputsWith([0]), ics, wires });
    expect(res.icPowerStatus["ic1"].powered).toBe(false);
    expect(res.outputs[0]).toBe("Z");
    expect(res.diagnostics.some((d) => d.code === "MISSING_VCC")).toBe(true);
  });

  it("enforces IC power validation: missing GND", () => {
    const ics: PlacedIC[] = [{ id: "ic1", type: "7404", slot: 1 }];
    const wires: Wire[] = [
      { id: "v1", from: "VCC:1", to: "SLOT:1:PIN:14", color: "#dc2626" },
      { id: "w1", from: "IN:1", to: "SLOT:1:PIN:1", color: "#2563eb" },
      { id: "w2", from: "SLOT:1:PIN:2", to: "OUT:1", color: "#2563eb" },
    ];

    const res = evaluateCircuit({ power: true, inputs: inputsWith([0]), ics, wires });
    expect(res.icPowerStatus["ic1"].powered).toBe(false);
    expect(res.outputs[0]).toBe("Z");
    expect(res.diagnostics.some((d) => d.code === "MISSING_GND")).toBe(true);
  });

  it("detects reversed power polarity and power supply shorts", () => {
    const ics: PlacedIC[] = [{ id: "ic1", type: "7404", slot: 1 }];
    const revWires: Wire[] = [
      { id: "v1", from: "GND:1", to: "SLOT:1:PIN:14", color: "#1e293b" },
      { id: "g1", from: "VCC:1", to: "SLOT:1:PIN:7", color: "#dc2626" },
    ];
    const revRes = evaluateCircuit({ power: true, inputs: ZEROS_10, ics, wires: revWires });
    expect(revRes.icPowerStatus["ic1"].powered).toBe(false);
    expect(revRes.diagnostics.some((d) => d.code === "REVERSED_POWER")).toBe(true);

    const shortWires: Wire[] = [{ id: "s1", from: "VCC:1", to: "GND:1", color: "#dc2626" }];
    const shortRes = evaluateCircuit({ power: true, inputs: ZEROS_10, ics, wires: shortWires });
    expect(shortRes.hasPowerShort).toBe(true);
    expect(shortRes.diagnostics.some((d) => d.code === "POWER_SHORT")).toBe(true);
  });

  it("supports wire connectivity, daisy-chained power, and signal fan-out", () => {
    const ics: PlacedIC[] = [
      { id: "ic1", type: "7404", slot: 1 },
      { id: "ic2", type: "7408", slot: 2 },
    ];
    const wires: Wire[] = [
      // Daisy-chain VCC and GND from Slot 1 to Slot 2
      { id: "v1", from: "VCC:1", to: "SLOT:1:PIN:14", color: "#dc2626" },
      { id: "v2", from: "SLOT:1:PIN:14", to: "SLOT:2:PIN:14", color: "#dc2626" },
      { id: "g1", from: "GND:1", to: "SLOT:1:PIN:7", color: "#1e293b" },
      { id: "g2", from: "SLOT:1:PIN:7", to: "SLOT:2:PIN:7", color: "#1e293b" },
      // Fan-out IN:1 to both 7404 pin 1 AND 7408 pin 1
      { id: "f1", from: "IN:1", to: "SLOT:1:PIN:1", color: "#2563eb" },
      { id: "f2", from: "IN:1", to: "SLOT:2:PIN:1", color: "#2563eb" },
      { id: "f3", from: "SLOT:1:PIN:2", to: "SLOT:2:PIN:2", color: "#16a34a" },
      { id: "o1", from: "SLOT:2:PIN:3", to: "OUT:1", color: "#ea580c" },
      { id: "o2", from: "SLOT:1:PIN:2", to: "OUT:2", color: "#ea580c" },
    ];

    const res = evaluateCircuit({ power: true, inputs: inputsWith([1]), ics, wires });
    expect(res.icPowerStatus["ic1"].powered).toBe(true);
    expect(res.icPowerStatus["ic2"].powered).toBe(true);
    // A AND A' is always 0, while OUT:2 sees A' = 0
    expect(res.outputs[0]).toBe(0);
    expect(res.outputs[1]).toBe(0);

    const res0 = evaluateCircuit({ power: true, inputs: inputsWith([0]), ics, wires });
    expect(res0.outputs[0]).toBe(0);
    expect(res0.outputs[1]).toBe(1);
  });

  it("detects missing wire on active gate without flagging unused spare gates", () => {
    const ics: PlacedIC[] = [{ id: "ic1", type: "7408", slot: 1 }];
    const wires: Wire[] = [
      { id: "v1", from: "VCC:1", to: "SLOT:1:PIN:14", color: "#dc2626" },
      { id: "g1", from: "GND:1", to: "SLOT:1:PIN:7", color: "#1e293b" },
      { id: "w1", from: "IN:1", to: "SLOT:1:PIN:1", color: "#2563eb" },
      // Missing Pin 2 on active Gate 1
      { id: "w2", from: "SLOT:1:PIN:3", to: "OUT:1", color: "#ea580c" },
    ];

    const res = evaluateCircuit({ power: true, inputs: inputsWith([1]), ics, wires });
    expect(res.outputs[0]).toBe("X");
    const floatingDiags = res.diagnostics.filter((d) => d.code === "FLOATING_GATE_INPUT");
    expect(floatingDiags).toHaveLength(1);
    expect(floatingDiags[0].terminalIds).toContain("SLOT:1:PIN:2");
  });

  it("detects output contention (conflicting signal sources)", () => {
    const ics: PlacedIC[] = [{ id: "ic1", type: "7404", slot: 1 }];
    const wires: Wire[] = [
      { id: "v1", from: "VCC:1", to: "SLOT:1:PIN:14", color: "#dc2626" },
      { id: "g1", from: "GND:1", to: "SLOT:1:PIN:7", color: "#1e293b" },
      // Gate 1: IN:1 (0) -> Pin 2 = 1; Gate 2: IN:2 (1) -> Pin 4 = 0
      { id: "w1", from: "IN:1", to: "SLOT:1:PIN:1", color: "#2563eb" },
      { id: "w2", from: "IN:2", to: "SLOT:1:PIN:3", color: "#16a34a" },
      // Tie conflicting outputs together to OUT:1
      { id: "w3", from: "SLOT:1:PIN:2", to: "OUT:1", color: "#ea580c" },
      { id: "w4", from: "SLOT:1:PIN:4", to: "OUT:1", color: "#9333ea" },
    ];

    const res = evaluateCircuit({ power: true, inputs: inputsWith([0, 1]), ics, wires });
    expect(res.hasSignalConflict).toBe(true);
    expect(res.outputs[0]).toBe("X");
    expect(res.diagnostics.some((d) => d.code === "SIGNAL_CONFLICT")).toBe(true);
  });

  it("detects non-converging combinational feedback loop", () => {
    const ics: PlacedIC[] = [{ id: "ic1", type: "7404", slot: 1 }];
    const wires: Wire[] = [
      { id: "v1", from: "VCC:1", to: "SLOT:1:PIN:14", color: "#dc2626" },
      { id: "g1", from: "GND:1", to: "SLOT:1:PIN:7", color: "#1e293b" },
      // Self-oscillating inverter loop: Pin 2 -> Pin 1
      { id: "loop", from: "SLOT:1:PIN:2", to: "SLOT:1:PIN:1", color: "#dc2626" },
      { id: "o1", from: "SLOT:1:PIN:2", to: "OUT:1", color: "#2563eb" },
    ];

    const res = evaluateCircuit({ power: true, inputs: ZEROS_10, ics, wires });
    expect(res.hasOscillation).toBe(true);
    expect(res.outputs[0]).toBe("X");
    expect(res.diagnostics.some((d) => d.code === "OSCILLATION_FEEDBACK")).toBe(true);
  });
});

describe("DDCO Experiment 1A Verification (Y = AB' + CD')", () => {
  it("verifies the reference circuit across all 16 truth table combinations without mutating live inputs", () => {
    const demo = createDemoCircuit();
    const originalInputs = [1, 1, 0, 1, 0, 0, 0, 0, 0, 0];
    const result = verifyExperiment1A({
      power: true,
      inputs: originalInputs,
      ics: demo.ics,
      wires: demo.wires,
    });

    expect(result.isCorrect).toBe(true);
    expect(result.truthTable).toHaveLength(16);
    expect(result.truthTable.map((r) => r.observed)).toEqual([...EXPERIMENT_1A_EXPECTED]);
    expect(result.truthTable.every((r) => r.correct)).toBe(true);
    // Live switch state must remain untouched
    expect(originalInputs).toEqual([1, 1, 0, 1, 0, 0, 0, 0, 0, 0]);
  });

  it("accepts alternative valid gate & slot wiring arrangements", () => {
    // Place ICs in different slots (4, 3, 2) and use right-side gates!
    const ics: PlacedIC[] = [
      { id: "a1", type: "7404", slot: 4 },
      { id: "a2", type: "7408", slot: 3 },
      { id: "a3", type: "7432", slot: 2 },
    ];
    const wires: Wire[] = [
      // Power
      { id: "p1", from: "VCC:4", to: "SLOT:4:PIN:14", color: "#dc2626" },
      { id: "p2", from: "GND:4", to: "SLOT:4:PIN:7", color: "#1e293b" },
      { id: "p3", from: "VCC:3", to: "SLOT:3:PIN:14", color: "#dc2626" },
      { id: "p4", from: "GND:3", to: "SLOT:3:PIN:7", color: "#1e293b" },
      { id: "p5", from: "VCC:2", to: "SLOT:2:PIN:14", color: "#dc2626" },
      { id: "p6", from: "GND:2", to: "SLOT:2:PIN:7", color: "#1e293b" },
      // 7404 gate 4 (9->8) for B', gate 6 (13->12) for D'
      { id: "w1", from: "IN:2", to: "SLOT:4:PIN:9", color: "#2563eb" },
      { id: "w2", from: "IN:4", to: "SLOT:4:PIN:13", color: "#0891b2" },
      // 7408 gate 3 (9,10->8) for AB', gate 4 (12,13->11) for CD'
      { id: "w3", from: "IN:1", to: "SLOT:3:PIN:9", color: "#16a34a" },
      { id: "w4", from: "SLOT:4:PIN:8", to: "SLOT:3:PIN:10", color: "#ea580c" },
      { id: "w5", from: "IN:3", to: "SLOT:3:PIN:12", color: "#ca8a04" },
      { id: "w6", from: "SLOT:4:PIN:12", to: "SLOT:3:PIN:13", color: "#9333ea" },
      // 7432 gate 4 (12,13->11) -> OUT:1
      { id: "w7", from: "SLOT:3:PIN:8", to: "SLOT:2:PIN:12", color: "#e11d48" },
      { id: "w8", from: "SLOT:3:PIN:11", to: "SLOT:2:PIN:13", color: "#0d9488" },
      { id: "w9", from: "SLOT:2:PIN:11", to: "OUT:1", color: "#2563eb" },
    ];

    const res = verifyExperiment1A({ power: true, inputs: ZEROS_10, ics, wires });
    expect(res.isCorrect).toBe(true);
    expect(res.truthTable.map((r) => r.observed)).toEqual([...EXPERIMENT_1A_EXPECTED]);
  });

  it("rejects an incorrect circuit (e.g., AB + CD' instead of AB' + CD')", () => {
    const demo = createDemoCircuit();
    // Replace B' wire to 7408 pin 2 with raw B (IN:2)
    const badWires = demo.wires.map((w) =>
      w.id === "w-demo-bbar-and1" ? { ...w, from: "IN:2" } : w
    );

    const res = verifyExperiment1A({
      power: true,
      inputs: ZEROS_10,
      ics: demo.ics,
      wires: badWires,
    });
    expect(res.isCorrect).toBe(false);
    expect(res.diagnostics.some((d) => d.code === "TRUTH_TABLE_MISMATCH")).toBe(true);
    expect(res.truthTable.some((r) => !r.correct)).toBe(true);
  });
});

describe("Simulator Store — Undo, Redo, Reset & Stale Verification Invalidation", () => {
  it("supports IC placement, duplicate/slot checks, undo, redo, reset, and invalidation", () => {
    const store = createSimulatorStore();

    expect(store.getState().placeIC("7404", 1).ok).toBe(true);
    // Prevent two ICs in same slot
    expect(store.getState().placeIC("7408", 1).ok).toBe(false);
    expect(store.getState().ics).toHaveLength(1);

    // Wire creation and duplicate prevention
    expect(store.getState().addWire("VCC:1", "SLOT:1:PIN:14").ok).toBe(true);
    expect(store.getState().addWire("SLOT:1:PIN:14", "VCC:1").ok).toBe(false);
    expect(store.getState().wires).toHaveLength(1);

    // Undo wire, then undo IC
    store.getState().undo();
    expect(store.getState().wires).toHaveLength(0);
    store.getState().undo();
    expect(store.getState().ics).toHaveLength(0);

    // Redo IC and wire
    store.getState().redo();
    expect(store.getState().ics).toHaveLength(1);
    store.getState().redo();
    expect(store.getState().wires).toHaveLength(1);

    // Load demo, verify, then edit -> stale verification must clear
    store.getState().loadDemo();
    const verified = store.getState().verify();
    expect(verified.isCorrect).toBe(true);
    expect(verified.truthTable).toHaveLength(16);

    // Editing a wire invalidates verification
    store.getState().removeWire(store.getState().wires[0].id);
    expect(store.getState().isCorrect).toBe(false);
    expect(store.getState().truthTable).toHaveLength(0);

    // Reset clears everything back to clean board
    store.getState().reset();
    expect(store.getState().ics).toHaveLength(0);
    expect(store.getState().wires).toHaveLength(0);
    expect(store.getState().inputs.every((v) => v === 0)).toBe(true);
  });

  it("handles trainer power OFF, unused socket pins, and IC move/replace/switch toggles", () => {
    const store = createSimulatorStore();
    store.getState().loadDemo();

    // Toggle switches A=1, B=0, C=0, D=0 -> Y = AB' + CD' = 1
    store.getState().setInput(0, 1);
    expect(store.getState().evaluation.outputs[0]).toBe(1);

    // Turning power OFF forces all LED outputs to Z and fails verification
    store.getState().setPower(false);
    expect(store.getState().evaluation.outputs.every((o) => o === "Z")).toBe(true);
    expect(store.getState().diagnostics.some((d) => d.code === "POWER_OFF")).toBe(true);
    expect(store.getState().verify().isCorrect).toBe(false);

    // Turning power back ON restores live evaluation
    store.getState().setPower(true);
    expect(store.getState().evaluation.outputs[0]).toBe(1);

    // Wiring to unused bottom socket row (pins 15/16) emits UNUSED_SOCKET_PIN warning
    expect(store.getState().addWire("IN:5", "SLOT:1:PIN:15").ok).toBe(true);
    expect(store.getState().diagnostics.some((d) => d.code === "UNUSED_SOCKET_PIN")).toBe(true);

    // Moving IC to free slot 4 succeeds, replacing IC updates type
    const ic1Id = store.getState().ics[0].id;
    expect(store.getState().moveIC(ic1Id, 4).ok).toBe(true);
    expect(store.getState().ics.find((ic) => ic.id === ic1Id)?.slot).toBe(4);
    store.getState().replaceIC(4, "7432");
    expect(store.getState().ics.find((ic) => ic.slot === 4)?.type).toBe("7432");
  });
});
