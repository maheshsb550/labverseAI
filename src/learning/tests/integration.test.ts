import { describe, expect, it } from "vitest";
import { createSimulatorStore } from "../../simulator/store/useSimulatorStore";
import { EXPERIMENT_1A_EXPECTED } from "../../simulator/engine/experiment1A";
import {
  EXPERIMENT_1A,
  EXPECTED_TRUTH_VALUES,
  getStepTerminalHighlights,
  hasStepEvidence,
} from "../data/experiment1a";
import { runLocalInstructor } from "../ai/localInstructor";

describe("LabVerse AI — Integrated Experiment 1A & Learning Verification", () => {
  it("keeps expected truth values and K-map mathematically aligned with Y = AB' + CD'", () => {
    expect([...EXPECTED_TRUTH_VALUES]).toEqual([...EXPERIMENT_1A_EXPECTED]);
    expect(EXPECTED_TRUTH_VALUES).toEqual([
      0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 0,
    ]);

    const { rowHeaders, colHeaders, values, mintermIndices } = EXPERIMENT_1A.kmap;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const ab = rowHeaders[r];
        const cd = colHeaders[c];
        const a = Number(ab[0]);
        const b = Number(ab[1]);
        const cv = Number(cd[0]);
        const d = Number(cd[1]);
        const idx = (a << 3) | (b << 2) | (cv << 1) | d;
        const expected = (a === 1 && b === 0) || (cv === 1 && d === 0) ? 1 : 0;

        expect(mintermIndices[r][c]).toBe(idx);
        expect(values[r][c]).toBe(expected);
        expect(EXPECTED_TRUTH_VALUES[idx]).toBe(expected);
      }
    }
  });

  it("verifies reference circuit end-to-end across all 16 combinations and guided step evidence", () => {
    const store = createSimulatorStore();
    store.getState().loadDemo();

    // Test live switch toggling across all 16 combinations
    for (let m = 0; m < 16; m++) {
      store.getState().setInput(0, ((m >> 3) & 1) as 0 | 1);
      store.getState().setInput(1, ((m >> 2) & 1) as 0 | 1);
      store.getState().setInput(2, ((m >> 1) & 1) as 0 | 1);
      store.getState().setInput(3, (m & 1) as 0 | 1);
      expect(store.getState().evaluation.outputs[0]).toBe(EXPECTED_TRUTH_VALUES[m]);
    }

    const verified = store.getState().verify();
    expect(verified.isCorrect).toBe(true);
    expect(verified.truthTable).toHaveLength(16);
    expect(verified.truthTable.every((r) => r.correct)).toBe(true);

    const extras = { inputChangedCount: 16, recordedCount: 1, vivaCompleted: true };
    for (const stepId of [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) {
      expect(hasStepEvidence(stepId, verified, extras)).toBe(true);
    }

    // Dynamic terminal highlights point to valid slot pins and power rails
    const step5Highlights = getStepTerminalHighlights(5, verified);
    expect(step5Highlights).toContain("VCC:1");
    expect(step5Highlights).toContain("SLOT:1:PIN:14");
    expect(step5Highlights).toContain("SLOT:3:PIN:7");
  });

  it("rejects missing VCC, missing GND, missing IC, incorrect wire, wrong output LED, and disconnected input", () => {
    const extras = { inputChangedCount: 1, recordedCount: 0, vivaCompleted: false };

    // 1. Missing VCC
    {
      const store = createSimulatorStore();
      store.getState().loadDemo();
      const vccWire = store.getState().wires.find((w) => w.to === "SLOT:1:PIN:14")!;
      store.getState().removeWire(vccWire.id);
      const res = store.getState().verify();
      expect(res.isCorrect).toBe(false);
      expect(res.diagnostics.some((d) => d.code === "MISSING_VCC")).toBe(true);
      expect(hasStepEvidence(5, res, extras)).toBe(false);
      expect(hasStepEvidence(14, res, extras)).toBe(false);
    }

    // 2. Missing GND
    {
      const store = createSimulatorStore();
      store.getState().loadDemo();
      const gndWire = store.getState().wires.find((w) => w.to === "SLOT:2:PIN:7")!;
      store.getState().removeWire(gndWire.id);
      const res = store.getState().verify();
      expect(res.isCorrect).toBe(false);
      expect(res.diagnostics.some((d) => d.code === "MISSING_GND")).toBe(true);
      expect(hasStepEvidence(5, res, extras)).toBe(false);
    }

    // 3. Missing IC (remove 7432)
    {
      const store = createSimulatorStore();
      store.getState().loadDemo();
      const ic7432 = store.getState().ics.find((ic) => ic.type === "7432")!;
      store.getState().removeIC(ic7432.id);
      const res = store.getState().verify();
      expect(res.isCorrect).toBe(false);
      expect(res.diagnostics.some((d) => d.code === "MISSING_IC")).toBe(true);
      expect(hasStepEvidence(4, res, extras)).toBe(false);
    }

    // 4. Incorrect wire (route raw B instead of B' to 7408 Pin 2)
    {
      const store = createSimulatorStore();
      store.getState().loadDemo();
      const bBarWire = store.getState().wires.find((w) => w.to === "SLOT:2:PIN:2")!;
      store.getState().removeWire(bBarWire.id);
      store.getState().addWire("IN:2", "SLOT:2:PIN:2");
      const res = store.getState().verify();
      expect(res.isCorrect).toBe(false);
      expect(res.diagnostics.some((d) => d.code === "TRUTH_TABLE_MISMATCH")).toBe(true);
      expect(hasStepEvidence(14, res, extras)).toBe(false);
    }

    // 5. Incorrect output connection (wire 7432 Pin 3 to OUT:2 instead of OUT:1)
    {
      const store = createSimulatorStore();
      store.getState().loadDemo();
      const outWire = store.getState().wires.find((w) => w.to === "OUT:1")!;
      store.getState().removeWire(outWire.id);
      store.getState().addWire("SLOT:3:PIN:3", "OUT:2");
      const res = store.getState().verify();
      expect(res.isCorrect).toBe(false);
      expect(res.diagnostics.some((d) => d.code === "MISSING_LED_CONNECTION")).toBe(true);
      expect(hasStepEvidence(10, res, extras)).toBe(false);
    }

    // 6. Disconnected input (remove C -> 7408 Pin 4)
    {
      const store = createSimulatorStore();
      store.getState().loadDemo();
      const cWire = store.getState().wires.find((w) => w.from === "IN:3")!;
      store.getState().removeWire(cWire.id);
      const res = store.getState().verify();
      expect(res.isCorrect).toBe(false);
      expect(res.diagnostics.some((d) => d.code === "DISCONNECTED_INPUT")).toBe(true);
      expect(res.diagnostics.some((d) => d.code === "FLOATING_GATE_INPUT")).toBe(true);
    }
  });

  it("supports wire removal, IC removal, undo/redo, reset, and reverse-direction step evidence", () => {
    const store = createSimulatorStore();
    store.getState().loadDemo();
    const initialWireCount = store.getState().wires.length;
    const initialIcCount = store.getState().ics.length;

    // Remove wire and undo/redo
    const targetWireId = store.getState().wires[0].id;
    store.getState().removeWire(targetWireId);
    expect(store.getState().wires).toHaveLength(initialWireCount - 1);
    store.getState().undo();
    expect(store.getState().wires).toHaveLength(initialWireCount);
    store.getState().redo();
    expect(store.getState().wires).toHaveLength(initialWireCount - 1);
    store.getState().undo();

    // Remove IC and undo
    const targetIcId = store.getState().ics[0].id;
    store.getState().removeIC(targetIcId);
    expect(store.getState().ics).toHaveLength(initialIcCount - 1);
    store.getState().undo();
    expect(store.getState().ics).toHaveLength(initialIcCount);

    // Verify still passes after undo restores board
    expect(store.getState().verify().isCorrect).toBe(true);

    // Reset clears everything cleanly
    store.getState().reset();
    expect(store.getState().ics).toHaveLength(0);
    expect(store.getState().wires).toHaveLength(0);
    expect(store.getState().isCorrect).toBe(false);
  });

  it("feeds live simulator diagnostics accurately to the offline AI instructor without inventing errors", () => {
    const store = createSimulatorStore();

    // Empty board
    const emptyReply = runLocalInstructor("Check my circuit.", {
      mode: "guided",
      currentStep: 4,
      simulatorState: store.getState().getExternalState(),
    });
    expect(emptyReply).toContain("7404");

    // Load demo with missing VCC -> instructor reports exact missing VCC diagnostic
    store.getState().loadDemo();
    const vccWire = store.getState().wires.find((w) => w.to === "SLOT:1:PIN:14")!;
    store.getState().removeWire(vccWire.id);
    const faultyState = store.getState().verify();
    const faultReply = runLocalInstructor("Why is my output incorrect?", {
      mode: "guided",
      currentStep: 5,
      simulatorState: faultyState,
    });
    expect(faultReply).toContain("missing +5V");

    // Restore wire & verify -> instructor confirms 16/16 pass with no invented errors
    store.getState().undo();
    const okState = store.getState().verify();
    const okReply = runLocalInstructor("Check my circuit.", {
      mode: "guided",
      currentStep: 14,
      simulatorState: okState,
    });
    expect(okReply).toContain("16/16");
  });
});
