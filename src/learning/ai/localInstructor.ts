import type { SimulatorState } from "../adapter/types";
import { EXPERIMENT_1A, GUIDED_STEPS } from "../data/experiment1a";
import type { LearningMode } from "../store/useLabStore";

export interface InstructorContext {
  mode: LearningMode;
  currentStep: number;
  simulatorState: SimulatorState | null;
}

export function runLocalInstructor(
  rawQuestion: string,
  ctx: InstructorContext
): string {
  const q = rawQuestion.toLowerCase().trim();
  const state = ctx.simulatorState;
  const step = GUIDED_STEPS.find((s) => s.id === ctx.currentStep) ?? GUIDED_STEPS[0];

  // 1. Next step / what should I do next
  if (
    q.includes("next") ||
    q.includes("what should i do") ||
    q.includes("step") && q.includes("explain")
  ) {
    if (ctx.mode === "practice") {
      return `You are in Practice Mode. Build Y = AB' + CD' using IC 7404, 7408, and 7432 on the trainer kit, then click "Check Circuit" to verify all 16 input combinations.`;
    }
    return `Current Step (${step.id}/15 — ${step.title}): ${step.instruction} ${step.explanation}`;
  }

  // 2. Check my circuit / LED not glowing / output incorrect / mistake
  if (
    q.includes("check") ||
    q.includes("led") ||
    q.includes("not glowing") ||
    q.includes("incorrect") ||
    q.includes("wrong") ||
    q.includes("error") ||
    q.includes("mistake") ||
    q.includes("why")
  ) {
    if (!state) {
      return "Simulator state is not available yet. Please interact with the trainer kit first.";
    }

    const errors = state.diagnostics.filter((d) => d.severity !== "info");
    const setupHints = state.diagnostics.filter(
      (d) =>
        d.code === "MISSING_IC" ||
        d.code === "MISSING_LED_CONNECTION"
    );
    if (!state.power) {
      return `Your trainer kit power supply is currently OFF (LED 1 state: ${String(
        state.outputs[0]
      )}). Switch ON the +5V DC power button first. Active diagnostics: ${
        errors.map((e) => e.message).join(" ") || "Power is off."
      }`;
    }

    if (errors.length > 0) {
      const details = errors
        .map((d) => `• ${d.message}${d.hint ? ` Hint: ${d.hint}` : ""}`)
        .join("\n");
      return `Verified circuit diagnostics (${state.ics.length} ICs, ${state.wires.length} wires):\n${details}`;
    }

    if (setupHints.length > 0) {
      const details = setupHints
        .map((d) => `• ${d.message}${d.hint ? ` Hint: ${d.hint}` : ""}`)
        .join("\n");
      return `Circuit setup incomplete (${state.ics.length} ICs, ${state.wires.length} wires):\n${details}`;
    }

    if (state.truthTable.length === 16) {
      const matched = state.truthTable.filter((r) => r.correct).length;
      if (state.isCorrect) {
        return `Your circuit passed verification (16/16 truth table combinations matched) with ${state.ics.length} ICs and ${state.wires.length} wires.`;
      }
      const firstFail = state.truthTable.find((r) => !r.correct);
      return `Truth table check matched ${matched}/16 rows.${
        firstFail
          ? ` First mismatch at ABCD=${firstFail.inputs.join("")}: expected ${
              firstFail.expected
            }, observed ${String(firstFail.observed)}.`
          : ""
      }`;
    }

    const currentOut = state.outputs[0];
    return `Power is ON, ${state.ics.length} ICs and ${state.wires.length} wires are connected. Current input ABCD=${state.inputs
      .slice(0, 4)
      .join("")} produces LED 1 = ${String(
      currentOut
    )}. Click "Check Circuit" to verify all 16 combinations.`;
  }

  // 3. IC explanations
  if (q.includes("7404") || q.includes("inverter") || q.includes("not gate")) {
    return "IC 7404 is a Hex Inverter (6 independent NOT gates) in a 14-pin DIP. Pin 14 is +5V VCC and Pin 7 is GND. In Experiment 1A, use Gate 1 (Pin 1→Pin 2) for B' and Gate 2 (Pin 3→Pin 4) for D'.";
  }
  if (q.includes("7408") || q.includes("and gate")) {
    return "IC 7408 is a Quad 2-input AND gate (4 gates). Pin 14 is +5V VCC and Pin 7 is GND. Use Gate 1 (Pins 1, 2 → Pin 3) for AB' and Gate 2 (Pins 4, 5 → Pin 6) for CD'.";
  }
  if (q.includes("7432") || q.includes("or gate")) {
    return "IC 7432 is a Quad 2-input OR gate (4 gates). Pin 14 is +5V VCC and Pin 7 is GND. Use Gate 1 (Pins 1, 2 → Pin 3) to combine AB' and CD' into Y = AB' + CD'.";
  }
  if (q.includes("explain this ic") || q.includes("ic") || q.includes("pin")) {
    const installed = state?.ics.length
      ? `Currently installed ICs: ${state.ics
          .map((i) => `${i.type} (Slot ${i.slot})`)
          .join(", ")}. `
      : "No ICs are currently installed. ";
    return `${installed}This experiment uses three 14-pin TTL ICs: 7404 (Hex Inverter), 7408 (Quad AND), and 7432 (Quad OR). On all three, Pin 14 is +5V VCC and Pin 7 is GND.`;
  }

  // 4. K-map & simplification
  if (q.includes("k-map") || q.includes("kmap") || q.includes("simplif")) {
    if (ctx.mode === "practice") {
      return "In Practice Mode, group the minterms Σm(2, 6, 8, 9, 10, 11, 14) on a 4-variable K-map (Gray-coded 00, 01, 11, 10). Look for two quads of 4 ones.";
    }
    return `For ${EXPERIMENT_1A.mintermsLabel}, the 4-variable K-map forms two quads: the bottom row (AB = 10) gives AB', and the rightmost column (CD = 10) gives CD'. Thus Y = AB' + CD'.`;
  }

  // 5. Aim & theory
  if (q.includes("aim") || q.includes("objective") || q.includes("expression")) {
    return `Aim: ${EXPERIMENT_1A.aim} Original expression: ${EXPERIMENT_1A.originalExpression} (${EXPERIMENT_1A.mintermsLabel}).`;
  }

  // 6. Truth table
  if (q.includes("truth table") || q.includes("minterm")) {
    return "The 4-variable truth table has 16 rows (0000 to 1111). Output Y is 1 for minterms 2, 6, 8, 9, 10, 11, and 14, and 0 for all other rows. Open the Observations tab to record or verify all 16 rows.";
  }

  // 7. Viva
  if (q.includes("viva")) {
    return "To prepare for your viva, review: (1) why K-map uses Gray code (00, 01, 11, 10), (2) functions and gate counts of 7404, 7408, 7432, (3) Pin 14 = VCC and Pin 7 = GND, and (4) why Y = AB' + CD'. Open the Viva tab to start a 5-question session.";
  }

  return `I can help with Experiment 1A (${EXPERIMENT_1A.title}). Ask about your current circuit diagnostics, IC 7404/7408/7432 pinouts, K-map simplification, truth table verification, or viva preparation.`;
}
