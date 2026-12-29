import { beforeEach, describe, expect, it } from "vitest";
import {
  BURETTE_CAPACITY_ML,
  DEFAULT_HCL_MOLARITY,
  DEFAULT_HCL_VOLUME_ML,
  STANDARD_NAOH_MOLARITY,
  analyzeConcordantReadings,
  calculateAcidConcentration,
  calculatePercentageError,
  calculateTitrationState,
  computeConservedTransfer,
  generateTheoreticalTitrationCurve,
} from "../engine/chemistryEngine";
import {
  PRACTICE_PRESETS,
  VIVA_QUESTIONS,
  guidanceSteps,
} from "../data/experimentData";
import {
  buildExternalLabState,
  computeCompletedStepIds,
  getBuretteReadingMl,
  useChemistryStore,
} from "../store/useChemistryStore";
import { runLocalChemistryInstructor } from "../ai/chemistryInstructor";

describe("Chemistry Simulation Engine — Strong Acid–Strong Base Titration (25 °C)", () => {
  it("computes exact initial pH, equivalence at 20.00 mL (pH 7.00), and phenolphthalein endpoint", () => {
    // Initial state: 20.00 mL of 0.10 M HCl, 0 mL NaOH -> pH = 1.00
    const initial = calculateTitrationState({
      acidVolumeMl: DEFAULT_HCL_VOLUME_ML,
      acidMolarity: DEFAULT_HCL_MOLARITY,
      baseAddedMl: 0,
      baseMolarity: STANDARD_NAOH_MOLARITY,
      indicatorDrops: 2,
    });
    expect(initial.pH).toBeCloseTo(1.0, 1);
    expect(initial.equivalenceVolumeMl).toBe(20.0);
    expect(initial.colourPhase).toBe("colourless");
    expect(initial.isEndpointReached).toBe(false);

    // 10.00 mL NaOH added -> 0.001 mol HCl left in ~30.1 mL -> [H+] = 0.0332 M -> pH ≈ 1.48
    const half = calculateTitrationState({
      acidVolumeMl: 20,
      acidMolarity: 0.1,
      baseAddedMl: 10,
      baseMolarity: 0.1,
      indicatorDrops: 2,
    });
    expect(half.pH).toBeCloseTo(1.48, 1);
    expect(half.colourPhase).toBe("colourless");

    // 1 drop before equivalence (19.95 mL) -> acidic, colourless
    const justBefore = calculateTitrationState({
      acidVolumeMl: 20,
      acidMolarity: 0.1,
      baseAddedMl: 19.95,
      baseMolarity: 0.1,
      indicatorDrops: 2,
    });
    expect(justBefore.pH).toBeGreaterThan(3.5);
    expect(justBefore.pH).toBeLessThan(4.5);
    expect(justBefore.colourPhase).toBe("colourless");
    expect(justBefore.isEndpointReached).toBe(false);

    // Exact chemical equivalence (20.00 mL) -> pH = 7.00, STILL colourless!
    // Distinguishes chemical equivalence point from indicator endpoint (pH 8.2–10.0)
    const equivalence = calculateTitrationState({
      acidVolumeMl: 20,
      acidMolarity: 0.1,
      baseAddedMl: 20.0,
      baseMolarity: 0.1,
      indicatorDrops: 2,
    });
    expect(equivalence.pH).toBe(7.0);
    expect(equivalence.atOrPastEquivalence).toBe(true);
    expect(equivalence.remainingMolesHCl).toBe(0);
    expect(equivalence.excessMolesNaOH).toBe(0);
    expect(equivalence.colourPhase).toBe("colourless");
    expect(equivalence.isEndpointReached).toBe(false);

    // 1 drop past equivalence (20.05 mL) -> faint persistent pink endpoint
    const endpoint = calculateTitrationState({
      acidVolumeMl: 20,
      acidMolarity: 0.1,
      baseAddedMl: 20.05,
      baseMolarity: 0.1,
      indicatorDrops: 2,
    });
    expect(endpoint.pH).toBeGreaterThan(9.5);
    expect(endpoint.colourPhase).toBe("faint-pink");
    expect(endpoint.isEndpointReached).toBe(true);
    expect(endpoint.isOvershot).toBe(false);

    // Excess base (21.00 mL) -> deep dark pink & overshot
    const overshot = calculateTitrationState({
      acidVolumeMl: 20,
      acidMolarity: 0.1,
      baseAddedMl: 21.0,
      baseMolarity: 0.1,
      indicatorDrops: 2,
    });
    expect(overshot.pH).toBeGreaterThan(11.0);
    expect(overshot.colourPhase).toBe("dark-pink");
    expect(overshot.isOvershot).toBe(true);
  });

  it("never shows pink colour when phenolphthalein indicator is absent", () => {
    const noIndicator = calculateTitrationState({
      acidVolumeMl: 20,
      acidMolarity: 0.1,
      baseAddedMl: 25.0,
      baseMolarity: 0.1,
      indicatorDrops: 0,
    });
    expect(noIndicator.pH).toBeGreaterThan(12.0);
    expect(noIndicator.colourPhase).toBe("colourless");
    expect(noIndicator.pinkOpacity).toBe(0);
    expect(noIndicator.isEndpointReached).toBe(false);
  });

  it("preserves equivalence volume when distilled water is added to rinse flask", () => {
    const withWater = calculateTitrationState({
      acidVolumeMl: 20,
      acidMolarity: 0.1,
      baseAddedMl: 20.0,
      baseMolarity: 0.1,
      extraWaterMl: 25.0,
      indicatorDrops: 2,
    });
    expect(withWater.equivalenceVolumeMl).toBe(20.0);
    expect(withWater.pH).toBe(7.0);
    expect(withWater.totalVolumeMl).toBeCloseTo(65.1, 1);
  });

  it("ensures all practice mode presets fit inside the 50 mL burette capacity", () => {
    for (const preset of PRACTICE_PRESETS) {
      expect(preset.expectedEquivalenceMl).toBeGreaterThan(5);
      expect(preset.expectedEquivalenceMl).toBeLessThan(BURETTE_CAPACITY_ML - 10);
      const calc = calculateTitrationState({
        acidVolumeMl: DEFAULT_HCL_VOLUME_ML,
        acidMolarity: preset.hiddenHClMolarity,
        baseAddedMl: preset.expectedEquivalenceMl,
        baseMolarity: STANDARD_NAOH_MOLARITY,
        indicatorDrops: 2,
      });
      expect(calc.pH).toBe(7.0);
    }
  });

  it("strictly conserves liquid volume and prevents negative volumes or overflow", () => {
    const t1 = computeConservedTransfer(15, 45, 50, 20);
    expect(t1.transferredMl).toBe(5);
    expect(t1.nextSourceMl).toBe(10);
    expect(t1.nextDestMl).toBe(50);

    const t2 = computeConservedTransfer(3, 10, 50, 20);
    expect(t2.transferredMl).toBe(3);
    expect(t2.nextSourceMl).toBe(0);
    expect(t2.nextDestMl).toBe(13);
  });

  it("generates monotonic titration curve and accurate M1V1=M2V2 calculations", () => {
    const curve = generateTheoreticalTitrationCurve({
      acidVolumeMl: 20,
      acidMolarity: 0.1,
      baseMolarity: 0.1,
      maxVolumeMl: 40,
    });
    expect(curve.length).toBeGreaterThan(60);
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i].volumeMl).toBeGreaterThan(curve[i - 1].volumeMl);
      expect(curve[i].pH).toBeGreaterThanOrEqual(curve[i - 1].pH - 0.001);
    }

    expect(calculateAcidConcentration(0.1, 20.05, 20.0)).toBeCloseTo(0.1003, 4);
    expect(calculatePercentageError(0.1003, 0.1)).toBeCloseTo(0.3, 1);
  });

  it("identifies concordant trials within configurable tolerance", () => {
    const summary = analyzeConcordantReadings(
      [
        {
          trialNumber: 1,
          initialReadingMl: 0,
          finalReadingMl: 20.4,
          volumeConsumedMl: 20.4,
          acidVolumeMl: 20,
          naohMolarity: 0.1,
          calculatedConcentrationM: 0.102,
          endpointPH: 11.0,
          colourPhase: "dark-pink",
          wasOvershot: true,
          indicatorDrops: 2,
          timestamp: "10:00",
        },
        {
          trialNumber: 2,
          initialReadingMl: 0,
          finalReadingMl: 20.05,
          volumeConsumedMl: 20.05,
          acidVolumeMl: 20,
          naohMolarity: 0.1,
          calculatedConcentrationM: 0.1003,
          endpointPH: 10.1,
          colourPhase: "faint-pink",
          wasOvershot: false,
          indicatorDrops: 2,
          timestamp: "10:05",
        },
        {
          trialNumber: 3,
          initialReadingMl: 0,
          finalReadingMl: 20.1,
          volumeConsumedMl: 20.1,
          acidVolumeMl: 20,
          naohMolarity: 0.1,
          calculatedConcentrationM: 0.1005,
          endpointPH: 10.3,
          colourPhase: "faint-pink",
          wasOvershot: false,
          indicatorDrops: 2,
          timestamp: "10:10",
        },
      ],
      0.1
    );
    expect(summary.hasConcordantPair).toBe(true);
    expect(summary.concordantTrialNumbers).toEqual([2, 3]);
    expect(summary.meanVolumeMl).toBeCloseTo(20.08, 2);
  });
});

describe("Chemistry Store — Interactive Workflow, Mistake Detection & Integration Contract", () => {
  beforeEach(() => {
    useChemistryStore.getState().resetApparatus();
  });

  it("detects common laboratory mistakes without silently auto-fixing them", () => {
    const store = useChemistryStore;

    // 1. Mount burette and try filling with HCl -> WRONG_SOLUTION
    store.getState().attachBuretteToStand();
    store.getState().fillBuretteFrom("hcl");
    expect(store.getState().buretteVolumeMl).toBe(0);
    expect(store.getState().diagnostics[0]?.code).toBe("WRONG_SOLUTION");

    // 2. Try drawing HCl without pipette filler -> WRONG_APPARATUS
    store.getState().drawIntoPipette("hcl", 20);
    expect(store.getState().pipetteVolumeMl).toBe(0);
    expect(store.getState().diagnostics[0]?.code).toBe("WRONG_APPARATUS");

    // 3. Try using measuring cylinder -> WRONG_APPARATUS
    store.getState().useCylinderAttempt("hcl", false);
    expect(store.getState().diagnostics[0]?.code).toBe("WRONG_APPARATUS");

    // 4. Fill burette properly, open stopcock without flask on tile -> FLASK_MISPLACED
    store.getState().fillBuretteFrom("naoh");
    expect(store.getState().buretteVolumeMl).toBe(50);
    store.getState().setStopcock("dropwise");
    expect(store.getState().diagnostics[0]?.code).toBe("FLASK_MISPLACED");

    // 5. Try recording reading with stopcock still open -> STOPCOCK_LEFT_OPEN
    expect(store.getState().recordTrialReading()).toBe(false);
    expect(store.getState().diagnostics[0]?.code).toBe("STOPCOCK_LEFT_OPEN");
    store.getState().setStopcock("closed");

    // 6. Prepare flask without indicator, open stopcock -> MISSING_INDICATOR
    store.getState().attachPipetteFiller();
    store.getState().drawIntoPipette("hcl", 20);
    store.getState().transferPipetteToFlask();
    store.getState().placeFlaskOnTile();
    store.getState().setStopcock("dropwise");
    expect(store.getState().diagnostics[0]?.code).toBe("MISSING_INDICATOR");
    store.getState().setStopcock("closed");

    // 7. Add 6 drops of indicator -> EXCESS_INDICATOR
    store.getState().addIndicatorDrop(6);
    expect(store.getState().diagnostics[0]?.code).toBe("EXCESS_INDICATOR");

    // 8. Record reading prematurely while colourless -> PREMATURE_RECORDING
    expect(store.getState().recordTrialReading()).toBe(false);
    expect(store.getState().diagnostics[0]?.code).toBe("PREMATURE_RECORDING");
  });

  it("completes a full 3-trial concordant titration and satisfies the LabVerse integration contract", () => {
    const store = useChemistryStore;

    // Setup
    store.getState().attachBuretteToStand();
    store.getState().fillBuretteFrom("naoh");
    store.getState().attachPipetteFiller();

    for (let trial = 1; trial <= 3; trial++) {
      if (trial > 1) {
        store.getState().startNextTrial(true);
      }
      store.getState().drawIntoPipette("hcl", 20);
      store.getState().transferPipetteToFlask();
      store.getState().addIndicatorDrop(2);
      store.getState().placeFlaskOnTile();

      // Open fast flow briefly via simulation steps up to ~19.80 mL, then dropwise to 20.05 mL
      store.getState().setStopcock("fast");
      // 9.0 seconds * 2.2 mL/s = 19.80 mL in 0.05s increments
      for (let i = 0; i < 180; i++) {
        store.getState().stepSimulation(0.05);
      }
      store.getState().setStopcock("closed");
      store.getState().swirlFlask();

      // Add individual drops until endpoint reached
      let safety = 0;
      while (safety < 20) {
        const s = store.getState();
        const calc = calculateTitrationState({
          acidVolumeMl: s.flaskAcidVolumeMl,
          acidMolarity: s.hiddenAcidMolarity,
          baseAddedMl: s.flaskNaohAddedMl,
          baseMolarity: s.naohMolarity,
          extraWaterMl: s.flaskWaterVolumeMl,
          indicatorDrops: s.flaskIndicatorDrops,
        });
        if (calc.isEndpointReached) break;
        s.addOneDrop();
        safety++;
      }

      store.getState().swirlFlask();
      const recorded = store.getState().recordTrialReading();
      expect(recorded).toBe(true);
    }

    const sAfterTrials = store.getState();
    expect(sAfterTrials.trials).toHaveLength(3);
    expect(getBuretteReadingMl(sAfterTrials)).toBeGreaterThanOrEqual(20.0);
    expect(getBuretteReadingMl(sAfterTrials)).toBeLessThanOrEqual(20.2);

    // Wrong calculation attempt first -> INCORRECT_CALCULATION
    sAfterTrials.setCalculationInputs("20.05", "0.2500");
    store.getState().submitCalculation();
    expect(store.getState().calculationAttempt.isCorrect).toBe(false);
    expect(store.getState().diagnostics[0]?.code).toBe("INCORRECT_CALCULATION");

    // Correct calculation attempt -> completes experiment!
    store.getState().setCalculationInputs("20.05", "0.1003");
    store.getState().submitCalculation();
    expect(store.getState().calculationAttempt.isCorrect).toBe(true);

    // Verify integration contract & guidance step IDs
    const ext = buildExternalLabState(store.getState());
    expect(ext.subjectId).toBe("chemistry");
    expect(ext.experimentId).toBe("acid-base-titration");
    expect(ext.isComplete).toBe(true);
    expect(ext.readings.trials).toHaveLength(3);
    expect(ext.readings.concordantVolumeMl).not.toBeNull();
    expect(ext.readings.percentageError).toBeLessThan(1.5);

    const completed = computeCompletedStepIds(store.getState());
    expect(completed).toEqual(guidanceSteps.map((g) => g.id));

    // Verify 5 viva questions & offline instructor
    expect(VIVA_QUESTIONS).toHaveLength(5);
    const tutorReply = runLocalChemistryInstructor(
      "Equivalence point vs endpoint?",
      store.getState()
    );
    expect(tutorReply).toContain("7.00");
    expect(tutorReply).toContain("8.2");
  });
});
