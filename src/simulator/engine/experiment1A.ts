import type {
  CircuitEvaluation,
  Diagnostic,
  ICType,
  PlacedIC,
  TruthRow,
  Wire,
} from "../types";
import { evaluateCircuit, isTerminalWired } from "./circuitEngine";

/**
 * DDCO Experiment 1A (Course 23ISEN33 — DSATM Laboratory Manual 2024–25)
 *
 * Original Boolean expression:
 *   Y = A'B'CD' + A'BCD' + ABCD' + AB'CD' + AB'C'D' + AB'C'D + AB'CD
 *   Y = Σm(2, 6, 8, 9, 10, 11, 14)
 *
 * Simplified expression:
 *   Y = AB' + CD'
 *
 * Input mapping:
 *   Switch 1 (IN:1) = A
 *   Switch 2 (IN:2) = B
 *   Switch 3 (IN:3) = C
 *   Switch 4 (IN:4) = D
 * Output mapping:
 *   LED 1 (OUT:1)   = Y
 */

export const EXPERIMENT_1A_REQUIRED_ICS: ICType[] = ["7404", "7408", "7432"];

export const EXPERIMENT_1A_EXPECTED: readonly number[] = [
  0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 0,
];

export const EXPERIMENT_1A_INPUT_LABELS: readonly string[] = ["A", "B", "C", "D"];

export function createDemoCircuit(): {
  ics: PlacedIC[];
  wires: Wire[];
  inputs: number[];
  power: boolean;
} {
  const ics: PlacedIC[] = [
    { id: "ic-demo-7404", type: "7404", slot: 1 },
    { id: "ic-demo-7408", type: "7408", slot: 2 },
    { id: "ic-demo-7432", type: "7432", slot: 3 },
  ];

  const wires: Wire[] = [
    // Power (+5V -> Pin 14, GND -> Pin 7)
    { id: "w-demo-vcc1", from: "VCC:1", to: "SLOT:1:PIN:14", color: "#dc2626" },
    { id: "w-demo-gnd1", from: "GND:1", to: "SLOT:1:PIN:7", color: "#1e293b" },
    { id: "w-demo-vcc2", from: "VCC:2", to: "SLOT:2:PIN:14", color: "#dc2626" },
    { id: "w-demo-gnd2", from: "GND:2", to: "SLOT:2:PIN:7", color: "#1e293b" },
    { id: "w-demo-vcc3", from: "VCC:3", to: "SLOT:3:PIN:14", color: "#dc2626" },
    { id: "w-demo-gnd3", from: "GND:3", to: "SLOT:3:PIN:7", color: "#1e293b" },

    // 7404 Inverters: B -> pin 1 (B' at pin 2), D -> pin 3 (D' at pin 4)
    { id: "w-demo-b-not", from: "IN:2", to: "SLOT:1:PIN:1", color: "#2563eb" },
    { id: "w-demo-d-not", from: "IN:4", to: "SLOT:1:PIN:3", color: "#0891b2" },

    // 7408 AND Gate 1: A -> pin 1, B' (7404 pin 2) -> pin 2 => AB' at pin 3
    { id: "w-demo-a-and1", from: "IN:1", to: "SLOT:2:PIN:1", color: "#16a34a" },
    { id: "w-demo-bbar-and1", from: "SLOT:1:PIN:2", to: "SLOT:2:PIN:2", color: "#ea580c" },

    // 7408 AND Gate 2: C -> pin 4, D' (7404 pin 4) -> pin 5 => CD' at pin 6
    { id: "w-demo-c-and2", from: "IN:3", to: "SLOT:2:PIN:4", color: "#ca8a04" },
    { id: "w-demo-dbar-and2", from: "SLOT:1:PIN:4", to: "SLOT:2:PIN:5", color: "#9333ea" },

    // 7432 OR Gate 1: AB' (7408 pin 3) -> pin 1, CD' (7408 pin 6) -> pin 2 => Y at pin 3
    { id: "w-demo-ab-or", from: "SLOT:2:PIN:3", to: "SLOT:3:PIN:1", color: "#e11d48" },
    { id: "w-demo-cd-or", from: "SLOT:2:PIN:6", to: "SLOT:3:PIN:2", color: "#0d9488" },

    // Final Output: 7432 pin 3 -> Output LED 1 (Y)
    { id: "w-demo-y-led1", from: "SLOT:3:PIN:3", to: "OUT:1", color: "#2563eb" },
  ];

  return {
    ics,
    wires,
    inputs: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    power: true,
  };
}

/**
 * Computes Experiment 1A contextual diagnostics to combine with electrical engine diagnostics.
 */
export function buildExperiment1ADiagnostics(
  evaluation: CircuitEvaluation,
  ics: PlacedIC[],
  wires: Wire[],
  power: boolean
): Diagnostic[] {
  const result: Diagnostic[] = [...evaluation.diagnostics];

  if (!power) {
    return result;
  }

  // 1. Check required ICs
  const placedTypes = new Set(ics.map((ic) => ic.type));
  const missingTypes = EXPERIMENT_1A_REQUIRED_ICS.filter((t) => !placedTypes.has(t));
  if (missingTypes.length > 0) {
    result.push({
      code: "MISSING_IC",
      severity: "info",
      message: `Required IC${missingTypes.length > 1 ? "s" : ""} not yet placed: ${missingTypes.join(", ")}.`,
      hint: "Experiment 1A (Y = AB' + CD') requires 7404 (NOT), 7408 (AND), and 7432 (OR) ICs.",
    });
  }

  // 2. Check relevant inputs IN:1..IN:4 (A, B, C, D)
  const disconnectedInputs: { id: string; label: string }[] = [];
  for (let i = 0; i < 4; i++) {
    const id = `IN:${i + 1}`;
    if (!isTerminalWired(id, wires)) {
      disconnectedInputs.push({ id, label: `${EXPERIMENT_1A_INPUT_LABELS[i]} (IN:${i + 1})` });
    }
  }
  if (disconnectedInputs.length > 0 && (ics.length > 0 || wires.length > 0)) {
    result.push({
      code: "DISCONNECTED_INPUT",
      severity: "warning",
      message: `Experiment input${disconnectedInputs.length > 1 ? "s" : ""} not wired: ${disconnectedInputs.map((d) => d.label).join(", ")}.`,
      hint: "Connect Switches 1–4 (A, B, C, D) to your logic circuit inputs.",
      terminalIds: disconnectedInputs.map((d) => d.id),
    });
  }

  // 3. Check Output LED 1 (OUT:1)
  const out1Wired = isTerminalWired("OUT:1", wires);
  if (!out1Wired) {
    result.push({
      code: "MISSING_LED_CONNECTION",
      severity: ics.length > 0 || wires.length > 0 ? "warning" : "info",
      message: "Output LED 1 (OUT:1) is not connected.",
      hint: "Connect the final OR gate output (Y = AB' + CD') to red terminal OUT:1.",
      terminalIds: ["OUT:1"],
    });
  } else {
    const out1Val = evaluation.outputs[0];
    if (out1Val === "Z") {
      result.push({
        code: "FLOATING_OUTPUT",
        severity: "error",
        message: "Output LED 1 (OUT:1) is floating (undriven).",
        hint: "Ensure OUT:1 is wired to a powered gate output pin (for example, 7432 Pin 3).",
        terminalIds: ["OUT:1"],
      });
    } else if (out1Val === "X" && !evaluation.hasElectricalFault) {
      result.push({
        code: "FLOATING_OUTPUT",
        severity: "error",
        message: "Output LED 1 (OUT:1) is in an unknown (X) state.",
        hint: "Check that every active gate input along the signal path is connected and driven.",
        terminalIds: ["OUT:1"],
      });
    }
  }

  return result;
}

export interface VerificationResult {
  truthTable: TruthRow[];
  isCorrect: boolean;
  diagnostics: Diagnostic[];
}

/**
 * Exhaustively verifies all 16 input combinations (0000..1111) using cloned state
 * so the user's live switch settings are never mutated.
 * Accepts any valid gate/slot arrangement using the required basic gate ICs (7404, 7408, 7432).
 */
export function verifyExperiment1A(params: {
  power: boolean;
  inputs: number[];
  ics: PlacedIC[];
  wires: Wire[];
}): VerificationResult {
  const { power, inputs, ics, wires } = params;

  // Evaluate baseline live state first (cloned)
  const baseEval = evaluateCircuit({
    power,
    inputs: [...inputs],
    ics,
    wires,
  });

  const diagnostics = buildExperiment1ADiagnostics(baseEval, ics, wires, power);
  const truthTable: TruthRow[] = [];

  let anySweepElectricalFault = baseEval.hasElectricalFault;
  let sweepConflictDiagnostic: Diagnostic | null = null;

  for (let m = 0; m < 16; m++) {
    const a = (m >> 3) & 1;
    const b = (m >> 2) & 1;
    const c = (m >> 1) & 1;
    const d = m & 1;

    const clonedInputs = [...inputs];
    clonedInputs[0] = a;
    clonedInputs[1] = b;
    clonedInputs[2] = c;
    clonedInputs[3] = d;

    const evalM = evaluateCircuit({
      power,
      inputs: clonedInputs,
      ics,
      wires,
    });

    if (evalM.hasElectricalFault) {
      anySweepElectricalFault = true;
      if (!sweepConflictDiagnostic) {
        const found = evalM.diagnostics.find(
          (diag) =>
            diag.code === "SIGNAL_CONFLICT" ||
            diag.code === "POWER_SHORT" ||
            diag.code === "OSCILLATION_FEEDBACK" ||
            diag.code === "REVERSED_POWER"
        );
        if (found) sweepConflictDiagnostic = found;
      }
    }

    const expected = EXPERIMENT_1A_EXPECTED[m];
    const observed = evalM.outputs[0];
    const correct = !evalM.hasElectricalFault && observed === expected;

    truthTable.push({
      inputs: [a, b, c, d],
      expected,
      observed,
      correct,
    });
  }

  // If an electrical fault only manifests on certain input vectors, surface it
  if (
    sweepConflictDiagnostic &&
    !diagnostics.some((d) => d.code === sweepConflictDiagnostic!.code)
  ) {
    diagnostics.push(sweepConflictDiagnostic);
  }

  const placedTypes = new Set(ics.map((ic) => ic.type));
  const hasAllRequiredICs = EXPERIMENT_1A_REQUIRED_ICS.every((t) => placedTypes.has(t));
  const allRowsCorrect = truthTable.every((row) => row.correct);
  const out1Wired = isTerminalWired("OUT:1", wires);

  const isCorrect =
    power &&
    hasAllRequiredICs &&
    out1Wired &&
    !anySweepElectricalFault &&
    allRowsCorrect;

  if (!power) {
    diagnostics.push({
      code: "INCOMPLETE_CIRCUIT",
      severity: "error",
      message: "Verification failed: Trainer kit power is OFF.",
      hint: "Switch ON the main power supply and click Verify again.",
    });
  } else if (!isCorrect) {
    const failedRows = truthTable.filter((r) => !r.correct);
    if (!hasAllRequiredICs || !out1Wired || ics.length === 0 || wires.length === 0) {
      diagnostics.push({
        code: "INCOMPLETE_CIRCUIT",
        severity: "error",
        message: "Circuit is incomplete for Experiment 1A (Y = AB' + CD').",
        hint: "Place 7404, 7408, and 7432 ICs, power each with +5V (Pin 14) and GND (Pin 7), wire A–D through the gates, and connect the output to OUT:1.",
      });
    } else if (failedRows.length > 0) {
      const first = failedRows[0];
      const vec = first.inputs.join("");
      diagnostics.push({
        code: "TRUTH_TABLE_MISMATCH",
        severity: "error",
        message: `Truth table mismatch: ${16 - failedRows.length}/16 combinations match Y = AB' + CD'. First mismatch at ABCD=${vec} (expected ${first.expected}, observed ${first.observed}).`,
        hint: "Trace B' and D' from 7404, AB' and CD' from 7408, and AB' + CD' from 7432 to OUT:1.",
        terminalIds: ["OUT:1"],
      });
    }
  } else {
    diagnostics.push({
      code: "VERIFICATION_PASSED",
      severity: "info",
      message: "All 16/16 truth table combinations verified for Y = AB' + CD'!",
      hint: "Circuit correctly realizes Σm(2, 6, 8, 9, 10, 11, 14).",
      terminalIds: ["OUT:1"],
    });
  }

  return {
    truthTable,
    isCorrect,
    diagnostics,
  };
}
