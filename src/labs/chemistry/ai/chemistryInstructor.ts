import {
  analyzeConcordantReadings,
  calculateTitrationState,
} from "../engine/chemistryEngine";
import { CHEMISTRY_EXPERIMENT, guidanceSteps } from "../data/experimentData";
import type { ChemistryStoreState } from "../store/useChemistryStore";
import {
  computeCompletedStepIds,
  computeCurrentStepId,
  getBuretteReadingMl,
} from "../store/useChemistryStore";

export interface ChemistryTutorResponse {
  reply: string;
  source: "gemini" | "offline";
  reason?: string;
}

/**
 * Rule-based local Chemistry Lab Instructor.
 * Always works 100% offline with zero external API dependencies.
 */
export function runLocalChemistryInstructor(
  question: string,
  state: ChemistryStoreState
): string {
  const q = question.toLowerCase().trim();
  const calc = calculateTitrationState({
    acidVolumeMl: state.flaskAcidVolumeMl,
    acidMolarity: state.hiddenAcidMolarity,
    baseAddedMl: state.flaskNaohAddedMl,
    baseMolarity: state.naohMolarity,
    extraWaterMl: state.flaskWaterVolumeMl,
    indicatorDrops: state.flaskIndicatorDrops,
  });
  const completedIds = computeCompletedStepIds(state);
  const currentStepId = computeCurrentStepId(completedIds);
  const activeStep = guidanceSteps.find((s) => s.id === currentStepId);
  const readingMl = getBuretteReadingMl(state);
  const concordance = analyzeConcordantReadings(
    state.trials,
    state.concordanceToleranceMl
  );

  // 1. Next step / what to do
  if (
    q.includes("next") ||
    q.includes("what should i do") ||
    q.includes("stuck") ||
    q.includes("guide") ||
    q.includes("step")
  ) {
    const latestError = state.diagnostics.find((d) => d.severity === "error");
    const warningNote = latestError
      ? `\n\nActive issue to resolve: ${latestError.title} — ${latestError.tip}`
      : "";
    if (completedIds.length >= guidanceSteps.length) {
      return `All ${guidanceSteps.length}/${guidanceSteps.length} experimental steps are complete! You can repeat additional trials for concordance, test Practice Mode with alternate hidden concentrations, or complete the 5-question Viva.${warningNote}`;
    }
    return `Current Progress: ${completedIds.length}/${guidanceSteps.length} steps completed.\n\nNext step (${activeStep?.id}): ${activeStep?.message ?? "All experimental steps completed!"}${warningNote}`;
  }

  // 2. Colour / indicator / pink / endpoint
  if (
    q.includes("pink") ||
    q.includes("color") ||
    q.includes("colour") ||
    q.includes("endpoint") ||
    q.includes("indicator") ||
    q.includes("phenolphthalein")
  ) {
    if (state.flaskIndicatorDrops === 0) {
      return "Your conical flask currently has 0 drops of phenolphthalein indicator! Without indicator, the solution remains colourless even past equivalence. Add 2–3 drops of phenolphthalein so the faint pink endpoint becomes visible at pH 8.2–10.0.";
    }
    if (calc.isOvershot) {
      return `The solution is deep magenta pink (pH ${calc.pH.toFixed(2)}) because excess NaOH was added past the endpoint. Close the stopcock and run a fresh trial using Dropwise mode and Add One Drop near equivalence so only a faint persistent pink remains.`;
    }
    if (calc.isEndpointReached) {
      return `You have reached the faint persistent pink endpoint (pH ${calc.pH.toFixed(2)}) at burette reading ${readingMl.toFixed(2)} mL! Phenolphthalein transitions across pH 8.2–10.0—just ~1 drop past exact chemical equivalence (pH 7.00). Close the stopcock, swirl once to confirm the pale pink stays, and record your reading.`;
    }
    return `Right now your flask has ${state.flaskIndicatorDrops} drop(s) of phenolphthalein and is colourless (pH ${calc.pH.toFixed(2)}). Temporary pink streaks appear where NaOH drops land locally, then vanish when you swirl. As you near equivalence, those pink streaks linger longer—that is your signal to switch to Dropwise / Add One Drop!`;
  }

  // 3. Equivalence vs endpoint / pH
  if (q.includes("equivalence") || q.includes("ph") || q.includes("curve")) {
    return `For a strong acid (HCl) + strong base (NaOH) titration at 25 °C:\n• Exact chemical equivalence occurs when moles of NaOH = moles of HCl, giving pH = 7.00 (still colourless with phenolphthalein).\n• One 0.05 mL drop past equivalence jumps pH sharply across 8.2–10.0, triggering the faint pink phenolphthalein endpoint.\n• Your current flask state: ${state.flaskAcidVolumeMl.toFixed(2)} mL HCl + ${state.flaskNaohAddedMl.toFixed(2)} mL NaOH → pH ${calc.pH.toFixed(2)}.`;
  }

  // 4. Calculation / M1V1 = M2V2 / molarity
  if (
    q.includes("calc") ||
    q.includes("formula") ||
    q.includes("molarity") ||
    q.includes("m1v1") ||
    q.includes("concentration") ||
    q.includes("error")
  ) {
    const volText = concordance.meanVolumeMl
      ? `Your concordant mean NaOH volume is ${concordance.meanVolumeMl.toFixed(2)} mL.`
      : state.trials.length > 0
      ? `Your latest trial consumed ${state.trials[state.trials.length - 1].volumeConsumedMl.toFixed(2)} mL of NaOH.`
      : `You have added ${state.flaskNaohAddedMl.toFixed(2)} mL of NaOH so far.`;
    return `Because HCl + NaOH → NaCl + H₂O has 1:1 stoichiometry:\n${CHEMISTRY_EXPERIMENT.formula}\n\nGiven M_NaOH = ${state.naohMolarity.toFixed(2)} M and V_HCl = ${(state.flaskAcidVolumeMl || 20).toFixed(2)} mL:\n${volText}\nMultiply 0.10 M by your concordant V_NaOH (mL), then divide by 20.00 mL in the Calculation panel to verify your answer!`;
  }

  // 5. Mistake / why / diagnose
  if (
    q.includes("mistake") ||
    q.includes("wrong") ||
    q.includes("why") ||
    q.includes("diagnos") ||
    q.includes("problem") ||
    q.includes("check")
  ) {
    const issues = state.diagnostics.filter(
      (d) => d.severity === "error" || d.severity === "warning"
    );
    if (issues.length === 0) {
      return `No active laboratory mistakes detected! Burette reading is ${readingMl.toFixed(2)} mL, flask has ${state.flaskAcidVolumeMl.toFixed(2)} mL HCl and ${state.flaskIndicatorDrops} indicator drops. ${activeStep ? `Next: ${activeStep.message}` : ""}`;
    }
    const recent = issues.slice(0, 3);
    return `Recent lab feedback:\n${recent
      .map((d, i) => `${i + 1}. ${d.title}: ${d.message} (Tip: ${d.tip})`)
      .join("\n")}`;
  }

  // 6. Apparatus / meniscus / water / pipette / burette
  if (
    q.includes("meniscus") ||
    q.includes("read") ||
    q.includes("burette") ||
    q.includes("pipette") ||
    q.includes("water") ||
    q.includes("rinse")
  ) {
    return `Key volumetric technique tips:\n• Burette Meniscus: Always read the bottom of the concave meniscus at eye level using the magnified viewer (currently ${readingMl.toFixed(2)} mL).\n• Pipette: Use the 20.00 mL volumetric pipette with the red rubber pipette filler—never a measuring cylinder—for accurate HCl delivery.\n• Distilled Water: Rinsing the conical flask walls with distilled water does NOT change the moles of HCl, so your equivalence volume stays identical.`;
  }

  // 7. Concordant readings
  if (q.includes("concordant") || q.includes("trial") || q.includes("repeat")) {
    return `Concordant readings are two or more titre volumes that agree within a tight tolerance (currently ±${state.concordanceToleranceMl.toFixed(2)} mL). You have recorded ${state.trials.length} trial(s)${
      concordance.hasConcordantPair
        ? ` — Trials ${concordance.concordantTrialNumbers.join(" & ")} are concordant with mean ${concordance.meanVolumeMl?.toFixed(2)} mL!`
        : ". Aim for at least 3 trials so you can verify reproducibility."
    }`;
  }

  // Default contextual overview
  return `Lab Status (Experiment 01 — Acid–Base Titration):\n• Burette: ${
    state.buretteMounted
      ? state.buretteFilledOnce
        ? `Mounted, reading ${readingMl.toFixed(2)} mL`
        : "Mounted (needs 0.10 M NaOH)"
      : "Not mounted on stand"
  }\n• Flask: ${state.flaskAcidVolumeMl.toFixed(2)} mL HCl, ${state.flaskNaohAddedMl.toFixed(2)} mL NaOH added, ${state.flaskIndicatorDrops} indicator drops, pH ${calc.pH.toFixed(2)}\n• Trials recorded: ${state.trials.length}\n• Next step: ${activeStep?.message ?? "Experiment complete!"}`;
}

/**
 * Ask the existing LabVerse `/api/tutor` endpoint with chemistry context,
 * automatically falling back to the local offline chemistry instructor if
 * the API server or GEMINI_API_KEY is unavailable.
 */
export async function askChemistryAssistant(
  question: string,
  state: ChemistryStoreState
): Promise<ChemistryTutorResponse> {
  const calc = calculateTitrationState({
    acidVolumeMl: state.flaskAcidVolumeMl,
    acidMolarity: state.hiddenAcidMolarity,
    baseAddedMl: state.flaskNaohAddedMl,
    baseMolarity: state.naohMolarity,
    extraWaterMl: state.flaskWaterVolumeMl,
    indicatorDrops: state.flaskIndicatorDrops,
  });

  // Note: Do not send hiddenAcidMolarity if in practice mode and not yet revealed!
  const contextPayload = {
    subject: "chemistry",
    experiment: CHEMISTRY_EXPERIMENT.title,
    equation: CHEMISTRY_EXPERIMENT.equation,
    mode: state.mode,
    currentStep: computeCurrentStepId(computeCompletedStepIds(state)),
    buretteMounted: state.buretteMounted,
    buretteReadingMl: getBuretteReadingMl(state),
    flaskAcidVolumeMl: state.flaskAcidVolumeMl,
    flaskNaohAddedMl: state.flaskNaohAddedMl,
    flaskIndicatorDrops: state.flaskIndicatorDrops,
    flaskOnTile: state.flaskOnTile,
    stopcock: state.stopcock,
    currentPH: calc.pH,
    colourPhase: calc.colourPhase,
    isEndpointReached: calc.isEndpointReached,
    isOvershot: calc.isOvershot,
    trialsCount: state.trials.length,
    recentDiagnostics: state.diagnostics.slice(0, 4).map((d) => ({
      code: d.code,
      title: d.title,
      message: d.message,
    })),
  };

  try {
    const res = await fetch("/api/tutor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: `[Chemistry Lab — Acid-Base Titration HCl vs 0.1M NaOH with Phenolphthalein] ${question}`,
        context: contextPayload,
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        offlineFallback?: boolean;
        reply?: string;
        reason?: string;
      };
      // Guard against DDCO-only system prompt leaking unrelated IC/K-map replies
      if (
        !data.offlineFallback &&
        data.reply &&
        !/7404|7408|7432|k-map|trainer kit/i.test(data.reply)
      ) {
        return { reply: data.reply, source: "gemini" };
      }
      return {
        reply: runLocalChemistryInstructor(question, state),
        source: "offline",
        reason: data.reason || "Using local Chemistry Lab Instructor.",
      };
    }
  } catch {
    // Offline fallback cleanly handled below
  }

  return {
    reply: runLocalChemistryInstructor(question, state),
    source: "offline",
    reason: "Offline Chemistry Lab Instructor active (no external API required).",
  };
}
