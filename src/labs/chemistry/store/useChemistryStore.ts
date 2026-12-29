import { create } from "zustand";
import {
  BEAKER_CAPACITY_ML,
  BURETTE_CAPACITY_ML,
  CYLINDER_CAPACITY_ML,
  DEFAULT_HCL_VOLUME_ML,
  DROP_VOLUME_ML,
  FLASK_CAPACITY_ML,
  PIPETTE_CAPACITY_ML,
  STANDARD_NAOH_MOLARITY,
  STOPCOCK_FLOW_RATES_ML_PER_SEC,
  analyzeConcordantReadings,
  calculateAcidConcentration,
  calculatePercentageError,
  calculateTitrationState,
  clamp,
  computeConservedTransfer,
  roundTo,
} from "../engine/chemistryEngine";
import { PRACTICE_PRESETS, guidanceSteps } from "../data/experimentData";
import type {
  ApparatusId,
  ChemicalCalculationState,
  ChemicalSolution,
  ChemistryDiagnostic,
  ChemistryLabExternalState,
  DiagnosticSeverity,
  FallingDrop,
  LabMode,
  MistakeCode,
  PourAnimation,
  StopcockState,
  TitrationCurvePoint,
  TitrationTrial,
} from "../types";

export interface CalculationAttemptState {
  volumeInput: string;
  molarityInput: string;
  submitted: boolean;
  isCorrect: boolean | null;
  revealed: boolean;
  studentCalculatedM: number | null;
  percentageError: number | null;
}

export interface ChemistryStoreState {
  mode: LabMode;
  activePresetId: string;
  hiddenAcidMolarity: number;
  naohMolarity: number;

  // Apparatus mounting & positions
  buretteMounted: boolean;
  flaskOnTile: boolean;
  pipetteFillerAttached: boolean;
  selectedComponent: ApparatusId | null;

  // Conserved liquid volumes (mL)
  naohBottleVolumeMl: number;
  hclBottleVolumeMl: number;
  waterBottleVolumeMl: number;
  indicatorBottleDrops: number;
  beakerNaohVolumeMl: number;
  beakerHclVolumeMl: number;
  buretteVolumeMl: number; // Remaining NaOH inside burette (0..50 mL)
  buretteFilledOnce: boolean;
  initialBuretteReadingMl: number; // Reading at start of current trial
  wastedNaohMl: number;

  pipetteVolumeMl: number;
  pipetteSolution: ChemicalSolution;

  cylinderVolumeMl: number;
  cylinderSolution: ChemicalSolution;

  // Conical flask contents
  flaskAcidVolumeMl: number;
  flaskNaohAddedMl: number;
  flaskWaterVolumeMl: number;
  flaskIndicatorDrops: number;

  // Titration dynamics & animation state
  stopcock: StopcockState;
  hasOpenedStopcock: boolean;
  swirlIntensity: number; // 0..1
  swirlPhase: number; // radians
  swirlCount: number;
  localPinkPlume: number; // 0..1 temporary localized pink streak
  fallingDrops: FallingDrop[];
  dropAccumulatorMl: number;
  nextDropId: number;
  activePour: PourAnimation | null;
  overshotWarnedThisTrial: boolean;
  missingIndicatorWarnedThisTrial: boolean;
  endpointNotifiedThisTrial: boolean;

  // Measurements & observations
  trialNumber: number;
  trials: TitrationTrial[];
  concordanceToleranceMl: number;
  measuredCurvePoints: TitrationCurvePoint[];
  showLivePH: boolean;

  // Diagnostics & feedback
  diagnostics: ChemistryDiagnostic[];
  activeAlert: ChemistryDiagnostic | null;

  // Calculation & Viva
  calculationAttempt: CalculationAttemptState;
  vivaAnswers: Record<string, number>;
  vivaSubmitted: boolean;

  // Actions
  setMode: (mode: LabMode) => void;
  selectPreset: (presetId: string) => void;
  selectComponent: (id: ApparatusId | null) => void;
  setShowLivePH: (show: boolean) => void;
  setConcordanceTolerance: (toleranceMl: number) => void;
  dismissAlert: () => void;

  // Apparatus interactions
  attachBuretteToStand: () => void;
  detachBuretteFromStand: () => void;
  fillBuretteFrom: (source: "naoh" | "beaker-naoh" | "hcl" | "water") => void;
  pourBottleToBeaker: (bottle: "hcl" | "naoh") => void;
  attachPipetteFiller: () => void;
  drawIntoPipette: (source: "hcl" | "beaker-hcl" | "naoh" | "water", volumeMl?: number) => void;
  transferPipetteToFlask: (volumeMl?: number) => void;
  useCylinderAttempt: (source: "hcl" | "naoh", toFlask?: boolean) => void;
  addIndicatorDrop: (count?: number) => void;
  rinseFlaskWithWater: (volumeMl?: number) => void;
  placeFlaskOnTile: () => void;
  removeFlaskFromTile: () => void;

  // Titration controls
  setStopcock: (state: StopcockState) => void;
  cycleStopcock: () => void;
  addOneDrop: () => void;
  swirlFlask: () => void;
  stepSimulation: (dtSeconds: number) => void;

  // Recording, repeating, resetting
  recordTrialReading: () => boolean;
  startNextTrial: (refillBurette?: boolean) => void;
  resetApparatus: () => void;

  // Calculation & Viva
  setCalculationInputs: (volumeInput: string, molarityInput: string) => void;
  submitCalculation: () => void;
  revealCalculation: () => void;
  answerViva: (questionId: string, optionIndex: number) => void;
  submitViva: () => void;
  resetViva: () => void;
}

function makeDiagnostic(
  code: ChemistryDiagnostic["code"],
  severity: DiagnosticSeverity,
  title: string,
  message: string,
  tip: string
): ChemistryDiagnostic {
  return {
    id: `diag-${code}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    code,
    severity,
    title,
    message,
    tip,
    timestamp: Date.now(),
  };
}

function pushDiagnostic(
  existing: ChemistryDiagnostic[],
  diag: ChemistryDiagnostic
): ChemistryDiagnostic[] {
  // Keep latest 30 diagnostics, avoiding consecutive duplicate spam within 2s
  const latest = existing[0];
  if (
    latest &&
    latest.code === diag.code &&
    latest.message === diag.message &&
    diag.timestamp - latest.timestamp < 2000
  ) {
    return existing;
  }
  return [diag, ...existing].slice(0, 30);
}

export function getBuretteReadingMl(state: {
  buretteFilledOnce: boolean;
  buretteVolumeMl: number;
}): number {
  if (!state.buretteFilledOnce) return 0;
  return roundTo(clamp(BURETTE_CAPACITY_ML - state.buretteVolumeMl, 0, BURETTE_CAPACITY_ML), 2);
}

export function getCalculationState(state: ChemistryStoreState): ChemicalCalculationState {
  return calculateTitrationState({
    acidVolumeMl: state.flaskAcidVolumeMl,
    acidMolarity: state.hiddenAcidMolarity,
    baseAddedMl: state.flaskNaohAddedMl,
    baseMolarity: state.naohMolarity,
    extraWaterMl: state.flaskWaterVolumeMl,
    indicatorDrops: state.flaskIndicatorDrops,
  });
}

export function computeCompletedStepIds(state: ChemistryStoreState): string[] {
  const calc = getCalculationState(state);
  const hasTrials = state.trials.length > 0;
  const completed: string[] = [];

  if (state.buretteMounted || hasTrials) {
    completed.push("attach-burette");
  }
  if ((state.buretteMounted && state.buretteFilledOnce) || hasTrials) {
    completed.push("fill-burette");
  }
  if (
    (state.pipetteSolution === "hcl" && state.pipetteVolumeMl >= 19.9) ||
    state.flaskAcidVolumeMl >= 19.9 ||
    hasTrials
  ) {
    completed.push("draw-hcl");
  }
  if (state.flaskAcidVolumeMl >= 19.9 || hasTrials) {
    completed.push("transfer-hcl");
  }
  if (state.flaskIndicatorDrops >= 1 || hasTrials) {
    completed.push("add-indicator");
  }
  if (state.flaskOnTile || hasTrials) {
    completed.push("place-flask");
  }
  if (state.hasOpenedStopcock || state.flaskNaohAddedMl > 0 || hasTrials) {
    completed.push("open-stopcock");
  }
  if (state.swirlCount > 0 || hasTrials) {
    completed.push("swirl-flask");
  }
  if ((calc.isEndpointReached && state.stopcock === "closed") || hasTrials) {
    completed.push("reach-endpoint");
  }
  if (hasTrials) {
    completed.push("record-reading");
  }
  if (state.calculationAttempt.isCorrect === true || state.calculationAttempt.revealed) {
    completed.push("calculate-result");
  }

  return completed;
}

export function computeCurrentStepId(completedStepIds: string[]): string {
  const completedSet = new Set(completedStepIds);
  const nextStep = guidanceSteps.find((s) => !completedSet.has(s.id));
  return nextStep ? nextStep.id : guidanceSteps[guidanceSteps.length - 1].id;
}

export function buildExternalLabState(state: ChemistryStoreState): ChemistryLabExternalState {
  const calc = getCalculationState(state);
  const completedStepIds = computeCompletedStepIds(state);
  const currentStep = computeCurrentStepId(completedStepIds);
  const concordance = analyzeConcordantReadings(
    state.trials,
    state.concordanceToleranceMl
  );
  const currentReadingMl = getBuretteReadingMl(state);
  const lastTrial = state.trials[state.trials.length - 1] ?? null;

  const calculatedConc =
    state.calculationAttempt.studentCalculatedM ??
    concordance.meanConcentrationM ??
    lastTrial?.calculatedConcentrationM ??
    null;

  const percentageError =
    calculatedConc !== null
      ? calculatePercentageError(calculatedConc, state.hiddenAcidMolarity)
      : null;

  const isComplete =
    state.trials.length >= 1 &&
    (state.calculationAttempt.isCorrect === true || state.calculationAttempt.revealed);

  return {
    subjectId: "chemistry",
    experimentId: "acid-base-titration",
    mode: state.mode,
    currentStep,
    completedStepIds,
    selectedComponent: state.selectedComponent,
    diagnostics: state.diagnostics,
    readings: {
      initialReadingMl: state.initialBuretteReadingMl,
      currentReadingMl,
      finalReadingMl: lastTrial ? lastTrial.finalReadingMl : null,
      naohConsumedMl: roundTo(state.flaskNaohAddedMl, 2),
      acidVolumeMl: roundTo(state.flaskAcidVolumeMl, 2),
      currentPH: calc.pH,
      trialNumber: state.trialNumber,
      trials: state.trials,
      concordantVolumeMl: concordance.meanVolumeMl,
      calculatedConcentrationM: calculatedConc,
      percentageError,
    },
    isComplete,
  };
}

function createInitialState(mode: LabMode = "guided", presetId = "default-010") {
  const preset =
    PRACTICE_PRESETS.find((p) => p.id === presetId) ?? PRACTICE_PRESETS[0];
  return {
    mode,
    activePresetId: preset.id,
    hiddenAcidMolarity: preset.hiddenHClMolarity,
    naohMolarity: STANDARD_NAOH_MOLARITY,

    buretteMounted: false,
    flaskOnTile: false,
    pipetteFillerAttached: false,
    selectedComponent: null as ApparatusId | null,

    naohBottleVolumeMl: 250.0,
    hclBottleVolumeMl: 250.0,
    waterBottleVolumeMl: 200.0,
    indicatorBottleDrops: 200,
    beakerNaohVolumeMl: 60.0,
    beakerHclVolumeMl: 40.0,
    buretteVolumeMl: 0,
    buretteFilledOnce: false,
    initialBuretteReadingMl: 0,
    wastedNaohMl: 0,

    pipetteVolumeMl: 0,
    pipetteSolution: "none" as ChemicalSolution,

    cylinderVolumeMl: 0,
    cylinderSolution: "none" as ChemicalSolution,

    flaskAcidVolumeMl: 0,
    flaskNaohAddedMl: 0,
    flaskWaterVolumeMl: 0,
    flaskIndicatorDrops: 0,

    stopcock: "closed" as StopcockState,
    hasOpenedStopcock: false,
    swirlIntensity: 0,
    swirlPhase: 0,
    swirlCount: 0,
    localPinkPlume: 0,
    fallingDrops: [] as FallingDrop[],
    dropAccumulatorMl: 0,
    nextDropId: 1,
    activePour: null as PourAnimation | null,
    overshotWarnedThisTrial: false,
    missingIndicatorWarnedThisTrial: false,
    endpointNotifiedThisTrial: false,

    trialNumber: 1,
    trials: [] as TitrationTrial[],
    concordanceToleranceMl: 0.1,
    measuredCurvePoints: [] as TitrationCurvePoint[],
    showLivePH: mode === "guided",

    diagnostics: [] as ChemistryDiagnostic[],
    activeAlert: null as ChemistryDiagnostic | null,

    calculationAttempt: {
      volumeInput: "",
      molarityInput: "",
      submitted: false,
      isCorrect: null,
      revealed: false,
      studentCalculatedM: null,
      percentageError: null,
    },
    vivaAnswers: {} as Record<string, number>,
    vivaSubmitted: false,
  };
}

export const useChemistryStore = create<ChemistryStoreState>((set, get) => ({
  ...createInitialState("guided", "default-010"),

  setMode: (mode) =>
    set((state) => ({
      mode,
      showLivePH: mode === "guided" ? true : state.showLivePH,
    })),

  selectPreset: (presetId) => {
    const preset = PRACTICE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const currentMode = get().mode;
    set({
      ...createInitialState(currentMode, preset.id),
      diagnostics: [
        makeDiagnostic(
          "INFO",
          "info",
          `Loaded ${preset.label}`,
          currentMode === "practice"
            ? "New unknown HCl sample prepared. Perform at least 2–3 concordant trials and calculate its molarity."
            : `Sample prepared (${preset.label}). Follow the guided titration workflow.`,
          "Start by attaching the burette to the retort stand clamp."
        ),
      ],
    });
  },

  selectComponent: (id) => set({ selectedComponent: id }),

  setShowLivePH: (show) => set({ showLivePH: show }),

  setConcordanceTolerance: (toleranceMl) =>
    set({ concordanceToleranceMl: clamp(toleranceMl, 0.02, 0.5) }),

  dismissAlert: () => set({ activeAlert: null }),

  attachBuretteToStand: () =>
    set((state) => {
      if (state.buretteMounted) return state;
      const diag = makeDiagnostic(
        "INFO",
        "success",
        "Burette Clamped Vertically",
        "The 50 mL burette is securely fastened in the retort stand clamp.",
        "Ensure the stopcock is closed, then fill the burette with standard 0.10 M NaOH."
      );
      return {
        buretteMounted: true,
        selectedComponent: "burette",
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      };
    }),

  detachBuretteFromStand: () =>
    set((state) => {
      if (state.stopcock !== "closed") {
        const diag = makeDiagnostic(
          "STOPCOCK_LEFT_OPEN",
          "error",
          "Stopcock Left Open",
          "Close the stopcock before detaching or handling the burette!",
          "Turn the stopcock horizontal (Closed) first."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }
      return { buretteMounted: false, selectedComponent: "burette" };
    }),

  pourBottleToBeaker: (bottle) =>
    set((state) => {
      if (bottle === "hcl") {
        const { transferredMl, nextSourceMl, nextDestMl } = computeConservedTransfer(
          state.hclBottleVolumeMl,
          state.beakerHclVolumeMl,
          BEAKER_CAPACITY_ML,
          40
        );
        if (transferredMl <= 0) return state;
        return {
          hclBottleVolumeMl: nextSourceMl,
          beakerHclVolumeMl: nextDestMl,
          activePour: {
            id: `pour-${Date.now()}`,
            from: "hcl",
            to: "beaker-hcl",
            solution: "hcl",
            startedAt: Date.now(),
            durationMs: 950,
          },
        };
      } else {
        const { transferredMl, nextSourceMl, nextDestMl } = computeConservedTransfer(
          state.naohBottleVolumeMl,
          state.beakerNaohVolumeMl,
          BEAKER_CAPACITY_ML,
          50
        );
        if (transferredMl <= 0) return state;
        return {
          naohBottleVolumeMl: nextSourceMl,
          beakerNaohVolumeMl: nextDestMl,
          activePour: {
            id: `pour-${Date.now()}`,
            from: "naoh",
            to: "beaker-naoh",
            solution: "naoh",
            startedAt: Date.now(),
            durationMs: 950,
          },
        };
      }
    }),

  fillBuretteFrom: (source) =>
    set((state) => {
      if (!state.buretteMounted) {
        const diag = makeDiagnostic(
          "WRONG_APPARATUS",
          "warning",
          "Mount Burette First",
          "Attach the burette vertically to the retort stand clamp before filling it.",
          "Drag the burette onto the retort stand clamp first."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      if (state.stopcock !== "closed") {
        const diag = makeDiagnostic(
          "STOPCOCK_LEFT_OPEN",
          "error",
          "Stopcock Left Open While Filling",
          "Always close the stopcock before filling the burette so NaOH does not drain out!",
          "Set the stopcock to Closed (horizontal), then refill."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      if (source === "hcl" || source === "water") {
        const diag = makeDiagnostic(
          "WRONG_SOLUTION",
          "error",
          "Incorrect Solution Selected for Burette",
          source === "hcl"
            ? "Hydrochloric acid (HCl) is the analyte — it belongs in the conical flask, not the burette."
            : "Do not fill the burette with distilled water for titration — it would dilute the titrant.",
          "Fill the burette with the standard 0.10 M NaOH solution."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      const neededMl = roundTo(BURETTE_CAPACITY_ML - state.buretteVolumeMl, 3);
      if (neededMl <= 0.01) {
        const diag = makeDiagnostic(
          "INFO",
          "info",
          "Burette Already at 0.00 mL",
          "The burette is already filled to the 0.00 mL calibration mark (50.00 mL capacity).",
          "Proceed to prepare your conical flask or begin titrating."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      // Conserve volume from chosen NaOH source (fallback to bottle if beaker is low)
      let nextBottleMl = state.naohBottleVolumeMl;
      let nextBeakerMl = state.beakerNaohVolumeMl;
      let transferredTotal = 0;

      if (source === "beaker-naoh" && state.beakerNaohVolumeMl > 0) {
        const t1 = computeConservedTransfer(
          state.beakerNaohVolumeMl,
          state.buretteVolumeMl,
          BURETTE_CAPACITY_ML,
          neededMl
        );
        nextBeakerMl = t1.nextSourceMl;
        transferredTotal += t1.transferredMl;
        const remainingNeed = roundTo(neededMl - transferredTotal, 3);
        if (remainingNeed > 0.01 && nextBottleMl > 0) {
          const t2 = computeConservedTransfer(
            nextBottleMl,
            state.buretteVolumeMl + transferredTotal,
            BURETTE_CAPACITY_ML,
            remainingNeed
          );
          nextBottleMl = t2.nextSourceMl;
          transferredTotal += t2.transferredMl;
        }
      } else {
        const t = computeConservedTransfer(
          nextBottleMl,
          state.buretteVolumeMl,
          BURETTE_CAPACITY_ML,
          neededMl
        );
        nextBottleMl = t.nextSourceMl;
        transferredTotal = t.transferredMl;
      }

      const nextBuretteVol = roundTo(
        clamp(state.buretteVolumeMl + transferredTotal, 0, BURETTE_CAPACITY_ML),
        3
      );
      const nextReading = roundTo(BURETTE_CAPACITY_ML - nextBuretteVol, 2);

      const diag = makeDiagnostic(
        "INFO",
        "success",
        "Burette Filled with 0.10 M NaOH",
        `Transferred ${transferredTotal.toFixed(2)} mL of standard NaOH. Meniscus aligned at ${nextReading.toFixed(2)} mL.`,
        "Next, use the 20.00 mL pipette with pipette filler to measure HCl."
      );

      return {
        naohBottleVolumeMl: nextBottleMl,
        beakerNaohVolumeMl: nextBeakerMl,
        buretteVolumeMl: nextBuretteVol,
        buretteFilledOnce: true,
        initialBuretteReadingMl:
          state.flaskNaohAddedMl === 0 ? nextReading : state.initialBuretteReadingMl,
        selectedComponent: "burette",
        activePour: {
          id: `pour-${Date.now()}`,
          from: source,
          to: "burette",
          solution: "naoh",
          startedAt: Date.now(),
          durationMs: 1100,
        },
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      };
    }),

  attachPipetteFiller: () =>
    set((state) => {
      if (state.pipetteFillerAttached) return state;
      const diag = makeDiagnostic(
        "INFO",
        "success",
        "Pipette Filler Attached",
        "Safety rubber pipette bulb fitted onto the 20.00 mL volumetric pipette.",
        "Now draw 20.00 mL of unknown HCl from the HCl bottle or acid beaker."
      );
      return {
        pipetteFillerAttached: true,
        selectedComponent: "pipette",
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      };
    }),

  drawIntoPipette: (source, requestedVol = PIPETTE_CAPACITY_ML) =>
    set((state) => {
      if (!state.pipetteFillerAttached) {
        const diag = makeDiagnostic(
          "WRONG_APPARATUS",
          "error",
          "Pipette Filler Required (Safety Rule)",
          "Never pipette chemicals without attaching the rubber pipette filler bulb!",
          "Attach the red rubber pipette filler to the pipette first."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      if (source === "naoh" || source === "water") {
        const diag = makeDiagnostic(
          "WRONG_SOLUTION",
          "error",
          "Incorrect Solution Drawn in Pipette",
          source === "naoh"
            ? "NaOH is the standard titrant for the burette — the pipette should draw the unknown HCl analyte."
            : "You drew distilled water instead of HCl. Rinse and draw unknown HCl solution.",
          "Draw 20.00 mL from the HCl solution bottle or HCl beaker."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      if (state.pipetteVolumeMl >= PIPETTE_CAPACITY_ML - 0.01) {
        const diag = makeDiagnostic(
          "INFO",
          "info",
          "Pipette Already Filled to 20.00 mL",
          "Your volumetric pipette already holds 20.00 mL of HCl at the calibration mark.",
          "Drag the pipette to the conical flask to transfer the acid."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      const need = roundTo(
        clamp(requestedVol, 1, PIPETTE_CAPACITY_ML) - state.pipetteVolumeMl,
        3
      );
      let nextHclBottle = state.hclBottleVolumeMl;
      let nextHclBeaker = state.beakerHclVolumeMl;
      let drawn = 0;

      if (source === "beaker-hcl" && state.beakerHclVolumeMl >= need) {
        const t = computeConservedTransfer(
          state.beakerHclVolumeMl,
          state.pipetteVolumeMl,
          PIPETTE_CAPACITY_ML,
          need
        );
        nextHclBeaker = t.nextSourceMl;
        drawn = t.transferredMl;
      } else {
        const t = computeConservedTransfer(
          state.hclBottleVolumeMl,
          state.pipetteVolumeMl,
          PIPETTE_CAPACITY_ML,
          need
        );
        nextHclBottle = t.nextSourceMl;
        drawn = t.transferredMl;
      }

      const nextPipetteVol = roundTo(state.pipetteVolumeMl + drawn, 2);
      const isIncorrectVol = Math.abs(nextPipetteVol - DEFAULT_HCL_VOLUME_ML) > 0.05;

      const diag = isIncorrectVol
        ? makeDiagnostic(
            "INCORRECT_VOLUME_TRANSFER",
            "warning",
            "Non-Standard Pipette Volume",
            `You drew ${nextPipetteVol.toFixed(2)} mL of HCl instead of the required 20.00 mL.`,
            "Fill up to the 20.00 mL calibration ring before transferring to the conical flask."
          )
        : makeDiagnostic(
            "INFO",
            "success",
            "20.00 mL HCl Drawn into Pipette",
            "Bottom of the meniscus aligned accurately with the 20.00 mL volumetric mark.",
            "Transfer the HCl into the conical flask."
          );

      return {
        hclBottleVolumeMl: nextHclBottle,
        beakerHclVolumeMl: nextHclBeaker,
        pipetteVolumeMl: nextPipetteVol,
        pipetteSolution: "hcl",
        selectedComponent: "pipette",
        activePour: {
          id: `pour-${Date.now()}`,
          from: source,
          to: "pipette",
          solution: "hcl",
          startedAt: Date.now(),
          durationMs: 900,
        },
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      };
    }),

  transferPipetteToFlask: (requestedVol) =>
    set((state) => {
      if (state.pipetteVolumeMl <= 0.01) {
        const diag = makeDiagnostic(
          "INCORRECT_VOLUME_TRANSFER",
          "warning",
          "Pipette is Empty",
          "Draw 20.00 mL of HCl into the pipette before dispensing into the conical flask.",
          "Attach the pipette filler and draw HCl from the HCl bottle."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      const amount = requestedVol ?? state.pipetteVolumeMl;
      const currentFlaskTotal =
        state.flaskAcidVolumeMl +
        state.flaskNaohAddedMl +
        state.flaskWaterVolumeMl;
      const { transferredMl, nextSourceMl } = computeConservedTransfer(
        state.pipetteVolumeMl,
        currentFlaskTotal,
        FLASK_CAPACITY_ML,
        amount
      );

      if (transferredMl <= 0) return state;

      const nextFlaskAcid = roundTo(state.flaskAcidVolumeMl + transferredMl, 2);
      const isWrongAcidVol = Math.abs(nextFlaskAcid - DEFAULT_HCL_VOLUME_ML) > 0.1;

      const diag = isWrongAcidVol
        ? makeDiagnostic(
            "INCORRECT_VOLUME_TRANSFER",
            "warning",
            "Incorrect HCl Volume in Flask",
            `The conical flask now contains ${nextFlaskAcid.toFixed(2)} mL of HCl instead of the procedure's 20.00 mL.`,
            "Remember to use the actual acid volume in M₁V₁ = M₂V₂, or start a fresh trial with exactly 20.00 mL."
          )
        : makeDiagnostic(
            "INFO",
            "success",
            "20.00 mL HCl Transferred to Flask",
            "Cleanly delivered 20.00 mL of HCl into the conical flask.",
            "Next, add 2–3 drops of phenolphthalein indicator to the flask."
          );

      // Initialize measured curve at V=0 once acid is in flask
      const initialCalc = calculateTitrationState({
        acidVolumeMl: nextFlaskAcid,
        acidMolarity: state.hiddenAcidMolarity,
        baseAddedMl: state.flaskNaohAddedMl,
        baseMolarity: state.naohMolarity,
        extraWaterMl: state.flaskWaterVolumeMl,
        indicatorDrops: state.flaskIndicatorDrops,
      });

      const nextCurve =
        state.measuredCurvePoints.length === 0
          ? [{ volumeMl: roundTo(state.flaskNaohAddedMl, 2), pH: initialCalc.pH }]
          : state.measuredCurvePoints;

      return {
        pipetteVolumeMl: nextSourceMl,
        pipetteSolution: nextSourceMl <= 0.01 ? "none" : state.pipetteSolution,
        flaskAcidVolumeMl: nextFlaskAcid,
        measuredCurvePoints: nextCurve,
        selectedComponent: "flask",
        activePour: {
          id: `pour-${Date.now()}`,
          from: "pipette",
          to: "flask",
          solution: "hcl",
          startedAt: Date.now(),
          durationMs: 950,
        },
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      };
    }),

  useCylinderAttempt: (source, toFlask = false) =>
    set((state) => {
      if (toFlask && state.cylinderVolumeMl > 0 && state.cylinderSolution === "hcl") {
        // Student deliberately transfers from measuring cylinder -> allow realistic imperfect transfer + flag mistake
        const currentFlaskTotal =
          state.flaskAcidVolumeMl + state.flaskNaohAddedMl + state.flaskWaterVolumeMl;
        const { transferredMl, nextSourceMl } = computeConservedTransfer(
          state.cylinderVolumeMl,
          currentFlaskTotal,
          FLASK_CAPACITY_ML,
          state.cylinderVolumeMl
        );
        const diag = makeDiagnostic(
          "WRONG_APPARATUS",
          "warning",
          "Low-Precision Apparatus Used (Measuring Cylinder)",
          `Transferred ${transferredMl.toFixed(2)} mL using the measuring cylinder (±0.5 mL uncertainty).`,
          "For accurate volumetric titration, always use the 20.00 mL volumetric pipette instead of a measuring cylinder."
        );
        return {
          cylinderVolumeMl: nextSourceMl,
          cylinderSolution: nextSourceMl <= 0.01 ? "none" : state.cylinderSolution,
          flaskAcidVolumeMl: roundTo(state.flaskAcidVolumeMl + transferredMl, 2),
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      if (source === "naoh") {
        const diag = makeDiagnostic(
          "WRONG_SOLUTION",
          "error",
          "Wrong Apparatus & Solution",
          "NaOH should be measured with the burette, not a measuring cylinder.",
          "Fill the burette with 0.10 M NaOH and use the 20.00 mL pipette for HCl."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      // Pour an approximate ~19.5 mL into cylinder and warn student why volumetric pipette is better
      const { transferredMl, nextSourceMl, nextDestMl } = computeConservedTransfer(
        state.hclBottleVolumeMl,
        state.cylinderVolumeMl,
        CYLINDER_CAPACITY_ML,
        19.5
      );
      const diag = makeDiagnostic(
        "WRONG_APPARATUS",
        "warning",
        "Incorrect Apparatus for Accurate Aliquot",
        "A 50 mL measuring cylinder has coarse graduations (±0.5 mL) and introduces volume error.",
        "Use the 20.00 mL volumetric pipette with the pipette filler for analytical precision."
      );
      return {
        hclBottleVolumeMl: nextSourceMl,
        cylinderVolumeMl: nextDestMl,
        cylinderSolution: transferredMl > 0 ? "hcl" : state.cylinderSolution,
        selectedComponent: "cylinder",
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      };
    }),

  addIndicatorDrop: (count = 1) =>
    set((state) => {
      const dropsToAdd = Math.min(Math.max(1, count), state.indicatorBottleDrops);
      if (dropsToAdd <= 0) return state;

      const nextDrops = state.flaskIndicatorDrops + dropsToAdd;
      let diag: ChemistryDiagnostic;

      if (state.flaskAcidVolumeMl <= 0.01) {
        diag = makeDiagnostic(
          "INFO",
          "warning",
          "Added Indicator Before HCl",
          `Added ${dropsToAdd} drop(s) of phenolphthalein to an empty flask (total: ${nextDrops} drops).`,
          "Remember to transfer 20.00 mL of HCl into the conical flask before titrating."
        );
      } else if (nextDrops > 5) {
        diag = makeDiagnostic(
          "EXCESS_INDICATOR",
          "warning",
          "Excessive Phenolphthalein Indicator",
          `You have added ${nextDrops} drops of indicator. Phenolphthalein is a weak acid — excess indicator can consume extra NaOH and produce an overly intense colour.`,
          "Use only 2–3 drops of phenolphthalein for a sharp, accurate endpoint."
        );
      } else if (nextDrops >= 2) {
        diag = makeDiagnostic(
          "INFO",
          "success",
          "Phenolphthalein Indicator Added",
          `Flask now contains ${nextDrops} drops of phenolphthalein (remains colourless in acidic HCl).`,
          state.flaskOnTile
            ? "Open the stopcock to begin titration."
            : "Place the conical flask on the white porcelain tile under the burette."
        );
      } else {
        diag = makeDiagnostic(
          "INFO",
          "info",
          "1 Drop of Indicator Added",
          "Added 1 drop of phenolphthalein. Adding 1–2 more drops (2–3 total) gives an ideal endpoint visibility.",
          "Click Add Indicator Drop once more, then place the flask under the burette."
        );
      }

      return {
        indicatorBottleDrops: state.indicatorBottleDrops - dropsToAdd,
        flaskIndicatorDrops: nextDrops,
        selectedComponent: "indicator",
        fallingDrops: [
          ...state.fallingDrops,
          {
            id: state.nextDropId,
            progress: 0,
            volumeMl: 0.05,
            isIndicator: true,
          },
        ],
        nextDropId: state.nextDropId + 1,
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      };
    }),

  rinseFlaskWithWater: (volumeMl = 5) =>
    set((state) => {
      const currentFlaskTotal =
        state.flaskAcidVolumeMl + state.flaskNaohAddedMl + state.flaskWaterVolumeMl;
      const { transferredMl, nextSourceMl } = computeConservedTransfer(
        state.waterBottleVolumeMl,
        currentFlaskTotal,
        FLASK_CAPACITY_ML,
        volumeMl
      );
      if (transferredMl <= 0) return state;

      const diag = makeDiagnostic(
        "INFO",
        "info",
        "Flask Walls Rinsed with Distilled Water",
        `Added ${transferredMl.toFixed(1)} mL distilled water. Total moles of HCl remain unchanged, so equivalence volume is unaffected!`,
        "Swirl gently and continue titration."
      );
      return {
        waterBottleVolumeMl: nextSourceMl,
        flaskWaterVolumeMl: roundTo(state.flaskWaterVolumeMl + transferredMl, 2),
        activePour: {
          id: `pour-${Date.now()}`,
          from: "water",
          to: "flask",
          solution: "water",
          startedAt: Date.now(),
          durationMs: 750,
        },
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      };
    }),

  placeFlaskOnTile: () =>
    set((state) => {
      if (state.flaskOnTile) return state;
      const diag = makeDiagnostic(
        "INFO",
        "success",
        "Conical Flask Positioned on White Tile",
        "The white porcelain tile provides clean contrast to detect the very first faint pink tint.",
        state.flaskIndicatorDrops === 0
          ? "Don't forget to add 2–3 drops of phenolphthalein indicator before titrating!"
          : "Open the stopcock to begin adding standard NaOH dropwise or slowly."
      );
      return {
        flaskOnTile: true,
        selectedComponent: "flask",
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      };
    }),

  removeFlaskFromTile: () =>
    set((state) => {
      if (state.stopcock !== "closed") {
        const diag = makeDiagnostic(
          "STOPCOCK_LEFT_OPEN",
          "error",
          "Stopcock Left Open!",
          "Close the stopcock before moving the conical flask away from the burette tip.",
          "Set the stopcock to Closed first."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }
      return { flaskOnTile: false, selectedComponent: "flask" };
    }),

  setStopcock: (nextState) =>
    set((state) => {
      if (nextState === "closed") {
        return { stopcock: "closed", selectedComponent: "stopcock" };
      }

      if (!state.buretteMounted || !state.buretteFilledOnce || state.buretteVolumeMl <= 0.001) {
        const diag = makeDiagnostic(
          "WRONG_APPARATUS",
          "warning",
          "Burette Not Ready",
          !state.buretteMounted
            ? "Attach the burette to the retort stand and fill it with 0.10 M NaOH first."
            : "The burette is empty. Refill it with standard 0.10 M NaOH before opening the stopcock.",
          "Mount and fill the burette with 0.10 M NaOH."
        );
        return {
          stopcock: "closed",
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      let diagnostics = state.diagnostics;
      let activeAlert = state.activeAlert;
      let missingWarned = state.missingIndicatorWarnedThisTrial;

      // Do NOT silently auto-correct mistakes — allow opening and warn clearly!
      if (!state.flaskOnTile) {
        const diag = makeDiagnostic(
          "FLASK_MISPLACED",
          "error",
          "Conical Flask Not Below Burette!",
          "NaOH is dripping onto the white tile instead of into the conical flask!",
          "Close the stopcock and place the conical flask on the white tile beneath the burette tip."
        );
        diagnostics = pushDiagnostic(diagnostics, diag);
        activeAlert = diag;
      } else if (state.flaskAcidVolumeMl <= 0.01) {
        const diag = makeDiagnostic(
          "INCORRECT_VOLUME_TRANSFER",
          "warning",
          "No HCl in Conical Flask",
          "You opened the stopcock into a flask without HCl acid.",
          "Close the stopcock, reset or start a fresh trial, and transfer 20.00 mL of HCl first."
        );
        diagnostics = pushDiagnostic(diagnostics, diag);
        activeAlert = diag;
      } else if (state.flaskIndicatorDrops === 0 && !missingWarned) {
        const diag = makeDiagnostic(
          "MISSING_INDICATOR",
          "error",
          "Missing Phenolphthalein Indicator!",
          "You are titrating without phenolphthalein indicator — the solution will remain colourless even past the equivalence point!",
          "Close the stopcock and add 2–3 drops of phenolphthalein indicator to the flask."
        );
        diagnostics = pushDiagnostic(diagnostics, diag);
        activeAlert = diag;
        missingWarned = true;
      }

      return {
        stopcock: nextState,
        hasOpenedStopcock: true,
        selectedComponent: "stopcock",
        missingIndicatorWarnedThisTrial: missingWarned,
        diagnostics,
        activeAlert,
      };
    }),

  cycleStopcock: () => {
    const order: StopcockState[] = ["closed", "dropwise", "slow", "fast"];
    const current = get().stopcock;
    const next = order[(order.indexOf(current) + 1) % order.length];
    get().setStopcock(next);
  },

  addOneDrop: () =>
    set((state) => {
      if (!state.buretteMounted || !state.buretteFilledOnce || state.buretteVolumeMl < 0.005) {
        const diag = makeDiagnostic(
          "WRONG_APPARATUS",
          "warning",
          "Burette Empty or Unmounted",
          "Mount the burette and fill it with standard 0.10 M NaOH before dispensing a drop.",
          "Fill the burette with 0.10 M NaOH."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      const dropVol = Math.min(DROP_VOLUME_ML, state.buretteVolumeMl);
      const nextBuretteVol = roundTo(Math.max(0, state.buretteVolumeMl - dropVol), 3);

      let diagnostics = state.diagnostics;
      let activeAlert = state.activeAlert;

      if (!state.flaskOnTile) {
        const diag = makeDiagnostic(
          "FLASK_MISPLACED",
          "error",
          "Flask Not Positioned Beneath Burette",
          "That 0.05 mL drop of NaOH missed the conical flask and landed on the tile!",
          "Drag or place the conical flask onto the white tile below the burette tip."
        );
        return {
          buretteVolumeMl: nextBuretteVol,
          wastedNaohMl: roundTo(state.wastedNaohMl + dropVol, 3),
          hasOpenedStopcock: true,
          fallingDrops: [
            ...state.fallingDrops,
            { id: state.nextDropId, progress: 0, volumeMl: dropVol },
          ],
          nextDropId: state.nextDropId + 1,
          diagnostics: pushDiagnostic(diagnostics, diag),
          activeAlert: diag,
        };
      }

      const currentFlaskTotal =
        state.flaskAcidVolumeMl + state.flaskNaohAddedMl + state.flaskWaterVolumeMl;
      if (currentFlaskTotal + dropVol > FLASK_CAPACITY_ML) {
        return state;
      }

      const nextNaohAdded = roundTo(state.flaskNaohAddedMl + dropVol, 3);
      const nextCalc = calculateTitrationState({
        acidVolumeMl: state.flaskAcidVolumeMl,
        acidMolarity: state.hiddenAcidMolarity,
        baseAddedMl: nextNaohAdded,
        baseMolarity: state.naohMolarity,
        extraWaterMl: state.flaskWaterVolumeMl,
        indicatorDrops: state.flaskIndicatorDrops,
      });

      let missingWarned = state.missingIndicatorWarnedThisTrial;
      if (state.flaskIndicatorDrops === 0 && !missingWarned) {
        const diag = makeDiagnostic(
          "MISSING_INDICATOR",
          "error",
          "Missing Phenolphthalein Indicator!",
          "No indicator is present in the flask — you won't see a pink colour change at the endpoint.",
          "Add 2–3 drops of phenolphthalein indicator to the flask."
        );
        diagnostics = pushDiagnostic(diagnostics, diag);
        activeAlert = diag;
        missingWarned = true;
      }

      let endpointNotified = state.endpointNotifiedThisTrial;
      if (nextCalc.isEndpointReached && !nextCalc.isOvershot && !endpointNotified) {
        const diag = makeDiagnostic(
          "ENDPOINT_REACHED",
          "success",
          "Faint Persistent Pink Endpoint Reached!",
          `A delicate pale pink colour persists at ${getBuretteReadingMl({
            buretteFilledOnce: true,
            buretteVolumeMl: nextBuretteVol,
          }).toFixed(2)} mL!`,
          "Swirl gently to confirm persistence, ensure the stopcock is closed, and record your reading."
        );
        diagnostics = pushDiagnostic(diagnostics, diag);
        activeAlert = diag;
        endpointNotified = true;
      }

      let overshotWarned = state.overshotWarnedThisTrial;
      if (nextCalc.isOvershot && !overshotWarned) {
        const diag = makeDiagnostic(
          "OVERSHOT_ENDPOINT",
          "error",
          "Endpoint Overshot — Excess NaOH Added!",
          "The solution turned deep magenta pink because too much NaOH was added past equivalence.",
          "Record this as a rough/overshot trial or start a new trial and slow down to dropwise near the endpoint."
        );
        diagnostics = pushDiagnostic(diagnostics, diag);
        activeAlert = diag;
        overshotWarned = true;
      }

      // Temporary localized pink plume whenever indicator is present
      const proximity =
        nextCalc.equivalenceVolumeMl > 0
          ? clamp(1 - Math.abs(nextCalc.volumeDeltaFromEquivalenceMl) / 4, 0.25, 1)
          : 0.4;
      const nextPlume =
        state.flaskIndicatorDrops > 0
          ? clamp(state.localPinkPlume + 0.55 * proximity, 0, 1)
          : 0;

      const nextCurve = appendCurvePoint(state.measuredCurvePoints, {
        volumeMl: roundTo(nextNaohAdded, 2),
        pH: nextCalc.pH,
      });

      return {
        buretteVolumeMl: nextBuretteVol,
        flaskNaohAddedMl: nextNaohAdded,
        hasOpenedStopcock: true,
        localPinkPlume: nextPlume,
        fallingDrops: [
          ...state.fallingDrops,
          { id: state.nextDropId, progress: 0, volumeMl: dropVol },
        ],
        nextDropId: state.nextDropId + 1,
        measuredCurvePoints: nextCurve,
        missingIndicatorWarnedThisTrial: missingWarned,
        endpointNotifiedThisTrial: endpointNotified,
        overshotWarnedThisTrial: overshotWarned,
        diagnostics,
        activeAlert,
      };
    }),

  swirlFlask: () =>
    set((state) => {
      const nextSwirlCount =
        state.flaskNaohAddedMl > 0 || state.flaskAcidVolumeMl > 0
          ? state.swirlCount + 1
          : state.swirlCount;
      return {
        swirlIntensity: 1,
        swirlCount: nextSwirlCount,
        // Swirling mixes the solution rapidly, dissipating temporary pink streaks
        localPinkPlume: roundTo(state.localPinkPlume * 0.12, 3),
        selectedComponent: "flask",
      };
    }),

  stepSimulation: (dtSeconds) =>
    set((state) => {
      const dt = clamp(dtSeconds, 0, 0.1);
      if (dt <= 0) return state;

      let changed = false;
      let nextBuretteVol = state.buretteVolumeMl;
      let nextFlaskNaoh = state.flaskNaohAddedMl;
      let nextWasted = state.wastedNaohMl;
      let nextStopcock = state.stopcock;
      let nextDropAcc = state.dropAccumulatorMl;
      let nextDropId = state.nextDropId;
      let nextDrops = state.fallingDrops;
      let nextPlume = state.localPinkPlume;
      let nextSwirl = state.swirlIntensity;
      let nextSwirlPhase = state.swirlPhase;
      let nextCurve = state.measuredCurvePoints;
      let diagnostics = state.diagnostics;
      let activeAlert = state.activeAlert;
      let overshotWarned = state.overshotWarnedThisTrial;
      let endpointNotified = state.endpointNotifiedThisTrial;
      let nextPour = state.activePour;

      // Clear expired pour animation
      if (nextPour && Date.now() - nextPour.startedAt >= nextPour.durationMs) {
        nextPour = null;
        changed = true;
      }

      // Advance falling drops
      if (nextDrops.length > 0) {
        changed = true;
        nextDrops = nextDrops
          .map((d) => ({ ...d, progress: d.progress + dt * 3.8 }))
          .filter((d) => d.progress < 1);
      }

      // Advance swirling wave & decay
      if (nextSwirl > 0.005) {
        changed = true;
        nextSwirlPhase = (nextSwirlPhase + dt * 13) % (Math.PI * 2);
        nextSwirl = Math.max(0, nextSwirl - dt * 0.72);
      } else if (nextSwirl !== 0) {
        nextSwirl = 0;
        changed = true;
      }

      // Flow from stopcock if open
      const rate = STOPCOCK_FLOW_RATES_ML_PER_SEC[state.stopcock];
      if (rate > 0 && state.buretteMounted && state.buretteFilledOnce) {
        const dV = Math.min(rate * dt, nextBuretteVol);
        if (dV > 0) {
          changed = true;
          nextBuretteVol = roundTo(Math.max(0, nextBuretteVol - dV), 4);
          nextDropAcc += dV;

          if (state.stopcock === "dropwise" && nextDropAcc >= DROP_VOLUME_ML) {
            nextDropAcc -= DROP_VOLUME_ML;
            nextDrops = [
              ...nextDrops.slice(-6),
              { id: nextDropId++, progress: 0, volumeMl: DROP_VOLUME_ML },
            ];
          }

          if (state.flaskOnTile) {
            const totalFlask =
              state.flaskAcidVolumeMl + nextFlaskNaoh + state.flaskWaterVolumeMl;
            if (totalFlask + dV <= FLASK_CAPACITY_ML) {
              nextFlaskNaoh = roundTo(nextFlaskNaoh + dV, 4);
            } else {
              nextStopcock = "closed";
            }
          } else {
            nextWasted = roundTo(nextWasted + dV, 4);
          }

          // Recompute chemistry state for live plume & alerts
          const calc = calculateTitrationState({
            acidVolumeMl: state.flaskAcidVolumeMl,
            acidMolarity: state.hiddenAcidMolarity,
            baseAddedMl: nextFlaskNaoh,
            baseMolarity: state.naohMolarity,
            extraWaterMl: state.flaskWaterVolumeMl,
            indicatorDrops: state.flaskIndicatorDrops,
          });

          if (state.flaskOnTile && state.flaskIndicatorDrops > 0) {
            const proximity =
              calc.equivalenceVolumeMl > 0
                ? clamp(1 - Math.abs(calc.volumeDeltaFromEquivalenceMl) / 5, 0.2, 1)
                : 0.35;
            nextPlume = clamp(nextPlume + dt * (1.2 + proximity * 1.4), 0, 1);
          }

          if (state.flaskOnTile && state.flaskAcidVolumeMl > 0) {
            nextCurve = appendCurvePoint(nextCurve, {
              volumeMl: roundTo(nextFlaskNaoh, 2),
              pH: calc.pH,
            });
          }

          if (calc.isEndpointReached && !calc.isOvershot && !endpointNotified) {
            const diag = makeDiagnostic(
              "ENDPOINT_REACHED",
              "success",
              "Faint Pink Endpoint Appeared!",
              "Close the stopcock immediately and swirl the flask to confirm the faint pink colour persists!",
              "Click Stopcock Closed, then Swirl Flask."
            );
            diagnostics = pushDiagnostic(diagnostics, diag);
            activeAlert = diag;
            endpointNotified = true;
          }

          if (calc.isOvershot && !overshotWarned) {
            const diag = makeDiagnostic(
              "OVERSHOT_ENDPOINT",
              "error",
              "Endpoint Overshot!",
              "Excess NaOH turned the solution deep pink. Close the stopcock!",
              "Near the equivalence point, switch to Dropwise or use Add One Drop."
            );
            diagnostics = pushDiagnostic(diagnostics, diag);
            activeAlert = diag;
            overshotWarned = true;
          }
        }

        if (nextBuretteVol <= 0.0005) {
          nextBuretteVol = 0;
          nextStopcock = "closed";
          changed = true;
        }
      }

      // Decay temporary pink plume (slower near equivalence, much faster when swirling!)
      if (nextPlume > 0.005) {
        changed = true;
        const calc = calculateTitrationState({
          acidVolumeMl: state.flaskAcidVolumeMl,
          acidMolarity: state.hiddenAcidMolarity,
          baseAddedMl: nextFlaskNaoh,
          baseMolarity: state.naohMolarity,
          extraWaterMl: state.flaskWaterVolumeMl,
          indicatorDrops: state.flaskIndicatorDrops,
        });
        const nearEqSlowdown =
          calc.equivalenceVolumeMl > 0 &&
          Math.abs(calc.volumeDeltaFromEquivalenceMl) < 2.5
            ? 0.42
            : 0.95;
        const swirlBoost = nextSwirl > 0.1 ? 3.5 : 1.0;
        nextPlume = Math.max(0, nextPlume - dt * nearEqSlowdown * swirlBoost);
      } else if (nextPlume !== 0) {
        nextPlume = 0;
        changed = true;
      }

      if (!changed) return state;

      return {
        buretteVolumeMl: nextBuretteVol,
        flaskNaohAddedMl: nextFlaskNaoh,
        wastedNaohMl: nextWasted,
        stopcock: nextStopcock,
        dropAccumulatorMl: nextDropAcc,
        nextDropId,
        fallingDrops: nextDrops,
        localPinkPlume: nextPlume,
        swirlIntensity: nextSwirl,
        swirlPhase: nextSwirlPhase,
        measuredCurvePoints: nextCurve,
        diagnostics,
        activeAlert,
        overshotWarnedThisTrial: overshotWarned,
        endpointNotifiedThisTrial: endpointNotified,
        activePour: nextPour,
      };
    }),

  recordTrialReading: () => {
    const state = get();
    const calc = getCalculationState(state);

    if (state.stopcock !== "closed") {
      const diag = makeDiagnostic(
        "STOPCOCK_LEFT_OPEN",
        "error",
        "Stopcock Left Open!",
        "Close the stopcock completely before reading the burette meniscus and recording your trial.",
        "Set stopcock to Closed, wait for liquid to settle, then click Record Reading."
      );
      set({
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      });
      return false;
    }

    if (state.flaskAcidVolumeMl <= 0.01) {
      const diag = makeDiagnostic(
        "INCORRECT_VOLUME_TRANSFER",
        "error",
        "No Acid in Flask",
        "Transfer 20.00 mL of HCl into the conical flask and titrate before recording a trial.",
        "Use the 20.00 mL pipette to transfer HCl."
      );
      set({
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      });
      return false;
    }

    if (state.flaskIndicatorDrops === 0) {
      const diag = makeDiagnostic(
        "MISSING_INDICATOR",
        "error",
        "Cannot Confirm Endpoint Without Indicator",
        "No phenolphthalein indicator was added to the flask, so the endpoint colour change could not be observed.",
        "Add 2–3 drops of phenolphthalein indicator."
      );
      set({
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      });
      return false;
    }

    if (!calc.isEndpointReached) {
      const diag = makeDiagnostic(
        "PREMATURE_RECORDING",
        "warning",
        "Reading Recorded Prematurely",
        `The solution is still colourless (pH ${calc.pH.toFixed(2)} < 8.2). The phenolphthalein endpoint has not been reached yet.`,
        "Continue adding NaOH dropwise and swirling until a faint persistent pink tint appears."
      );
      set({
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      });
      return false;
    }

    const finalReadingMl = getBuretteReadingMl(state);
    const volumeConsumedMl = roundTo(
      Math.max(0, finalReadingMl - state.initialBuretteReadingMl),
      2
    );
    const calculatedConcentrationM = calculateAcidConcentration(
      state.naohMolarity,
      volumeConsumedMl,
      state.flaskAcidVolumeMl
    );

    const trial: TitrationTrial = {
      trialNumber: state.trialNumber,
      initialReadingMl: roundTo(state.initialBuretteReadingMl, 2),
      finalReadingMl,
      volumeConsumedMl,
      acidVolumeMl: roundTo(state.flaskAcidVolumeMl, 2),
      naohMolarity: state.naohMolarity,
      calculatedConcentrationM,
      endpointPH: calc.pH,
      colourPhase: calc.colourPhase,
      wasOvershot: calc.isOvershot,
      indicatorDrops: state.flaskIndicatorDrops,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const nextTrials = [...state.trials, trial];
    const concordance = analyzeConcordantReadings(
      nextTrials,
      state.concordanceToleranceMl
    );

    let diag: ChemistryDiagnostic;
    if (calc.isOvershot) {
      diag = makeDiagnostic(
        "OVERSHOT_ENDPOINT",
        "warning",
        `Trial ${trial.trialNumber} Recorded (Overshot)`,
        `Recorded ${volumeConsumedMl.toFixed(2)} mL NaOH consumed, but this trial overshot the faint pink endpoint.`,
        "Click New Trial to repeat carefully with dropwise additions near the endpoint."
      );
    } else if (concordance.hasConcordantPair && nextTrials.length >= 2) {
      diag = makeDiagnostic(
        "CONCORDANT_ACHIEVED",
        "success",
        `Concordant Readings Achieved! (Mean: ${concordance.meanVolumeMl?.toFixed(2)} mL)`,
        `Trials ${concordance.concordantTrialNumbers.join(" & ")} agree within ±${state.concordanceToleranceMl.toFixed(2)} mL.`,
        "Proceed to the Calculation panel (M₁V₁ = M₂V₂) to compute the HCl molarity, or run Trial 3 for extra confidence."
      );
    } else {
      diag = makeDiagnostic(
        "INFO",
        "success",
        `Trial ${trial.trialNumber} Recorded (${volumeConsumedMl.toFixed(2)} mL)`,
        `Initial: ${trial.initialReadingMl.toFixed(2)} mL → Final: ${trial.finalReadingMl.toFixed(2)} mL (Consumed: ${volumeConsumedMl.toFixed(2)} mL).`,
        "Click New Trial to repeat the titration and obtain concordant readings (at least 2–3 trials)."
      );
    }

    set({
      trials: nextTrials,
      diagnostics: pushDiagnostic(state.diagnostics, diag),
      activeAlert: diag,
    });
    return true;
  },

  startNextTrial: (refillBurette = true) =>
    set((state) => {
      if (state.stopcock !== "closed") {
        const diag = makeDiagnostic(
          "STOPCOCK_LEFT_OPEN",
          "error",
          "Close Stopcock First",
          "Close the stopcock before emptying the flask for the next trial.",
          "Set stopcock to Closed first."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      let nextBuretteVol = state.buretteVolumeMl;
      let nextNaohBottle = state.naohBottleVolumeMl;

      if (refillBurette && state.buretteMounted) {
        const needed = roundTo(BURETTE_CAPACITY_ML - state.buretteVolumeMl, 3);
        // Ensure reagent stock bottle is topped up if depleted after many trials
        const availableBottle = nextNaohBottle < needed ? 250 : nextNaohBottle;
        const t = computeConservedTransfer(
          availableBottle,
          state.buretteVolumeMl,
          BURETTE_CAPACITY_ML,
          needed
        );
        nextNaohBottle = t.nextSourceMl;
        nextBuretteVol = t.nextDestMl;
      }

      const nextInitialReading = roundTo(BURETTE_CAPACITY_ML - nextBuretteVol, 2);
      const nextTrialNum = state.trials.length + 1;

      const diag = makeDiagnostic(
        "INFO",
        "info",
        `Ready for Trial ${nextTrialNum}`,
        `Conical flask rinsed clean. Burette initial reading: ${nextInitialReading.toFixed(2)} mL.`,
        "Pipette a fresh 20.00 mL aliquot of HCl, add 2–3 drops of phenolphthalein, and place the flask on the white tile."
      );

      return {
        trialNumber: nextTrialNum,
        naohBottleVolumeMl: nextNaohBottle,
        hclBottleVolumeMl: state.hclBottleVolumeMl < 30 ? 250 : state.hclBottleVolumeMl,
        buretteVolumeMl: nextBuretteVol,
        buretteFilledOnce: state.buretteMounted && nextBuretteVol > 0,
        initialBuretteReadingMl: nextInitialReading,
        flaskAcidVolumeMl: 0,
        flaskNaohAddedMl: 0,
        flaskWaterVolumeMl: 0,
        flaskIndicatorDrops: 0,
        flaskOnTile: false,
        pipetteVolumeMl: 0,
        pipetteSolution: "none",
        localPinkPlume: 0,
        swirlIntensity: 0,
        fallingDrops: [],
        measuredCurvePoints: [],
        overshotWarnedThisTrial: false,
        missingIndicatorWarnedThisTrial: false,
        endpointNotifiedThisTrial: false,
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      };
    }),

  resetApparatus: () => {
    const { mode, activePresetId } = get();
    set(createInitialState(mode, activePresetId));
  },

  setCalculationInputs: (volumeInput, molarityInput) =>
    set((state) => ({
      calculationAttempt: {
        ...state.calculationAttempt,
        volumeInput,
        molarityInput,
      },
    })),

  submitCalculation: () =>
    set((state) => {
      const parsedVol = parseFloat(state.calculationAttempt.volumeInput);
      const parsedM = parseFloat(state.calculationAttempt.molarityInput);

      if (!Number.isFinite(parsedVol) || parsedVol <= 0 || !Number.isFinite(parsedM) || parsedM <= 0) {
        const diag = makeDiagnostic(
          "INCORRECT_CALCULATION",
          "warning",
          "Enter Both Volume & Molarity",
          "Please enter valid positive numbers for V_NaOH (mL) and your calculated M_HCl (mol/L).",
          "Use M₁ = (M₂ × V₂) / V₁ where M₂ = 0.10 M and V₁ = 20.00 mL."
        );
        return {
          diagnostics: pushDiagnostic(state.diagnostics, diag),
          activeAlert: diag,
        };
      }

      const acidVol =
        state.trials[state.trials.length - 1]?.acidVolumeMl ?? DEFAULT_HCL_VOLUME_ML;
      const expectedFromInput = calculateAcidConcentration(
        state.naohMolarity,
        parsedVol,
        acidVol
      );
      const arithmeticError = Math.abs(parsedM - expectedFromInput);
      const isCorrect = arithmeticError <= 0.0025;
      const pctError = calculatePercentageError(parsedM, state.hiddenAcidMolarity);

      const diag = isCorrect
        ? makeDiagnostic(
            "INFO",
            "success",
            "Calculation Verified!",
            `Correct! M_HCl = (${state.naohMolarity.toFixed(2)} × ${parsedVol.toFixed(2)}) / ${acidVol.toFixed(2)} = ${expectedFromInput.toFixed(4)} M (Error vs true ${state.hiddenAcidMolarity.toFixed(3)} M: ${pctError.toFixed(2)}%).`,
            "Great laboratory precision! Try the 5-question Viva tab to test your conceptual mastery."
          )
        : makeDiagnostic(
            "INCORRECT_CALCULATION",
            "error",
            "Check Your Stoichiometry Arithmetic",
            `For V_NaOH = ${parsedVol.toFixed(2)} mL, M_HCl should be (0.10 × ${parsedVol.toFixed(2)}) / ${acidVol.toFixed(2)} ≠ ${parsedM.toFixed(4)} M.`,
            "Remember 1:1 stoichiometry: M₁V₁ = M₂V₂ ⇒ M_HCl = (M_NaOH × V_NaOH) / V_HCl. Try again or click Reveal Solution."
          );

      return {
        calculationAttempt: {
          ...state.calculationAttempt,
          submitted: true,
          isCorrect,
          studentCalculatedM: roundTo(parsedM, 4),
          percentageError: pctError,
        },
        diagnostics: pushDiagnostic(state.diagnostics, diag),
        activeAlert: diag,
      };
    }),

  revealCalculation: () =>
    set((state) => {
      const concordance = analyzeConcordantReadings(
        state.trials,
        state.concordanceToleranceMl
      );
      const lastTrial = state.trials[state.trials.length - 1];
      const refVol =
        concordance.meanVolumeMl ??
        lastTrial?.volumeConsumedMl ??
        roundTo(
          (state.hiddenAcidMolarity * DEFAULT_HCL_VOLUME_ML) / state.naohMolarity,
          2
        );
      const acidVol = lastTrial?.acidVolumeMl ?? DEFAULT_HCL_VOLUME_ML;
      const officialM = calculateAcidConcentration(
        state.naohMolarity,
        refVol,
        acidVol
      );
      const pctError = calculatePercentageError(officialM, state.hiddenAcidMolarity);

      return {
        calculationAttempt: {
          ...state.calculationAttempt,
          volumeInput: state.calculationAttempt.volumeInput || refVol.toFixed(2),
          revealed: true,
          studentCalculatedM: state.calculationAttempt.studentCalculatedM ?? officialM,
          percentageError: pctError,
        },
      };
    }),

  answerViva: (questionId, optionIndex) =>
    set((state) => ({
      vivaAnswers: {
        ...state.vivaAnswers,
        [questionId]: optionIndex,
      },
    })),

  submitViva: () => set({ vivaSubmitted: true }),

  resetViva: () => set({ vivaAnswers: {}, vivaSubmitted: false }),
}));

function appendCurvePoint(
  points: TitrationCurvePoint[],
  nextPoint: TitrationCurvePoint
): TitrationCurvePoint[] {
  const last = points[points.length - 1];
  if (
    last &&
    Math.abs(last.volumeMl - nextPoint.volumeMl) < 0.04 &&
    Math.abs(last.pH - nextPoint.pH) < 0.08
  ) {
    return points;
  }
  return [...points, nextPoint];
}

export type MistakeCodeRef = MistakeCode;
