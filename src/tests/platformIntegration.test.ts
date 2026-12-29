import { describe, expect, it } from "vitest";
import {
  buildLabHash,
  computeLabProgressPercent,
  parseLabHash,
} from "../utils/labRouter";
import { createSimulatorStore } from "../simulator/store/useSimulatorStore";
import { EXPERIMENT_1A_EXPECTED } from "../simulator/engine/experiment1A";
import {
  adaptDdcoSimulatorState,
  ddcoGuidanceSteps,
  evaluateGuidance,
} from "../labbuddy";
import {
  computeCompletedStepIds as computeIotSteps,
  guidanceSteps as iotGuidanceSteps,
} from "../labs/iot";
import { createIoTLabStore } from "../labs/iot/store/useIoTLabStore";
import {
  buildExternalLabState as buildChemExternalState,
  calculateTitrationState,
  guidanceSteps as chemGuidanceSteps,
  useChemistryStore,
} from "../labs/chemistry";

describe("LabVerse AI v2 — Multi-Subject Routing & Progress", () => {
  it("parses and builds hash routes for Home, DDCO, IoT, and Chemistry with mode preservation", () => {
    expect(parseLabHash("")).toEqual({ view: "home" });
    expect(parseLabHash("#/")).toEqual({ view: "home" });
    expect(parseLabHash("#/unknown")).toEqual({ view: "home" });

    const ddcoRoute = parseLabHash("#/lab/ddco?mode=guided");
    expect(ddcoRoute).toEqual({ view: "lab", subject: "ddco", mode: "guided" });
    expect(buildLabHash(ddcoRoute)).toBe("#/lab/ddco?mode=guided");

    const iotRoute = parseLabHash("#/lab/iot?mode=practice");
    expect(iotRoute).toEqual({ view: "lab", subject: "iot", mode: "practice" });
    expect(buildLabHash(iotRoute)).toBe("#/lab/iot?mode=practice");

    const chemRoute = parseLabHash("#/lab/chemistry?mode=guided");
    expect(chemRoute).toEqual({ view: "lab", subject: "chemistry", mode: "guided" });
    expect(buildLabHash(chemRoute)).toBe("#/lab/chemistry?mode=guided");
  });

  it("computes real progress percentages without inflating incomplete work to 100%", () => {
    expect(computeLabProgressPercent({ completedStepIds: [], isComplete: false }, 8)).toBe(0);
    expect(
      computeLabProgressPercent({ completedStepIds: ["a", "b", "c", "d"], isComplete: false }, 8)
    ).toBe(50);
    expect(
      computeLabProgressPercent({ completedStepIds: ["a", "b"], isComplete: true }, 8)
    ).toBe(100);
  });
});

describe("LabVerse AI v2 — Cross-Subject LabBuddy & Functional Integration", () => {
  it("DDCO: verifies all 16 truth table rows and LabBuddy progression from start to celebration", () => {
    const store = createSimulatorStore();

    // Initial state -> LabBuddy targets first step (7404 placement)
    const startAdapted = adaptDdcoSimulatorState(store.getState().getExternalState(), {
      inputChangedCount: 0,
      manualObservations: {},
      vivaCompleted: false,
    });
    const startEval = evaluateGuidance("ddco", ddcoGuidanceSteps, startAdapted);
    expect(startEval.allStepsComplete).toBe(false);
    expect(startEval.activeStep?.id).toBe(ddcoGuidanceSteps[0].id);

    // Load reference circuit, verify all 16 combinations match [0,0,1,0,0,0,1,0,1,1,1,1,0,0,1,0]
    store.getState().loadDemo();
    const verified = store.getState().verify();
    expect(verified.isCorrect).toBe(true);
    expect(verified.truthTable.map((r) => r.observed)).toEqual([...EXPERIMENT_1A_EXPECTED]);

    const doneAdapted = adaptDdcoSimulatorState(verified, {
      inputChangedCount: 4,
      manualObservations: { 0: 0, 2: 1 },
      vivaCompleted: true,
    });
    const doneEval = evaluateGuidance("ddco", ddcoGuidanceSteps, doneAdapted);
    expect(doneEval.allStepsComplete).toBe(true);
    expect(doneEval.bubbleTone).toBe("complete");
  });

  it("IoT: verifies ESP32 LDR street light, mistake detection, and LabBuddy step progression", () => {
    const store = createIoTLabStore();

    const makeLabState = () => {
      const s = store.getState();
      const completedStepIds = computeIotSteps({
        components: s.components,
        evaluation: s.evaluation,
        usbPower: s.usbPower,
        simulationRunning: s.simulationRunning,
        lightTestedCount: s.lightTestedCount,
        verifiedPassed: Boolean(s.verification?.passed),
      });
      return {
        subjectId: "iot",
        experimentId: "smart-street-light",
        completedStepIds,
        connections: s.wires,
        diagnostics: s.evaluation.diagnostics,
        readings: s.evaluation.readings,
        isComplete: Boolean(s.verification?.passed),
      };
    };

    // Empty board -> LabBuddy guides placing LDR first
    const initEval = evaluateGuidance("iot", iotGuidanceSteps, makeLabState());
    expect(initEval.activeStep?.id).toBe("place-ldr");
    expect(initEval.activeStep?.targetId).toBe("iot-ldr");

    // Load example circuit, test Night vs Afternoon, verify
    store.getState().loadExampleCircuit();
    store.getState().applyTimePreset("afternoon");
    expect(store.getState().evaluation.readings.ledPhysicallyOn).toBe(false);
    store.getState().applyTimePreset("night");
    expect(store.getState().evaluation.readings.ledPhysicallyOn).toBe(true);

    // Flip LED polarity -> LabBuddy detects mistake
    const ledId = store.getState().components.find((c) => c.type === "led")!.id;
    store.getState().flipLedPolarity(ledId);
    const mistakeEval = evaluateGuidance("iot", iotGuidanceSteps, makeLabState());
    expect(mistakeEval.bubbleTone).toBe("mistake");
    expect(mistakeEval.activeMistake?.code).toBe("REVERSED_LED_POLARITY");

    // Undo polarity flip & verify -> LabBuddy celebrates completion
    store.getState().undo();
    const res = store.getState().verifyCircuit();
    expect(res.passed).toBe(true);
    const finalEval = evaluateGuidance("iot", iotGuidanceSteps, makeLabState());
    expect(finalEval.allStepsComplete).toBe(true);
    expect(finalEval.bubbleTone).toBe("complete");
  });

  it("Chemistry: verifies 20 mL equivalence titration, indicator colour shift, and LabBuddy progression", () => {
    useChemistryStore.getState().resetApparatus();

    // Start -> LabBuddy targets attach-burette
    const initExt = buildChemExternalState(useChemistryStore.getState());
    const initEval = evaluateGuidance("chemistry", chemGuidanceSteps, initExt);
    expect(initEval.activeStep?.id).toBe("attach-burette");
    expect(initEval.activeStep?.targetId).toBe("chem-burette");

    // Verify exact titration stoichiometry & indicator transition around 20.00 mL
    const beforeEq = calculateTitrationState({
      acidVolumeMl: 20,
      acidMolarity: 0.1,
      baseAddedMl: 19.5,
      baseMolarity: 0.1,
      extraWaterMl: 0,
      indicatorDrops: 2,
    });
    expect(beforeEq.colourPhase).toBe("colourless");
    expect(beforeEq.pH).toBeLessThan(7);

    const atEndpoint = calculateTitrationState({
      acidVolumeMl: 20,
      acidMolarity: 0.1,
      baseAddedMl: 20.05,
      baseMolarity: 0.1,
      extraWaterMl: 0,
      indicatorDrops: 2,
    });
    expect(atEndpoint.isEndpointReached).toBe(true);
    expect(atEndpoint.pH).toBeGreaterThan(8.2);
    expect(atEndpoint.colourPhase).toBe("faint-pink");

    // Perform full apparatus workflow in store and verify LabBuddy step progression
    const s = useChemistryStore.getState();
    s.attachBuretteToStand();
    s.fillBuretteFrom("naoh");
    s.attachPipetteFiller();
    s.drawIntoPipette("hcl", 20);
    s.transferPipetteToFlask();
    s.addIndicatorDrop();
    s.addIndicatorDrop();
    s.placeFlaskOnTile();

    const midExt = buildChemExternalState(useChemistryStore.getState());
    expect(midExt.completedStepIds).toContain("attach-burette");
    expect(midExt.completedStepIds).toContain("fill-burette");
    expect(midExt.completedStepIds).toContain("draw-hcl");
    expect(midExt.completedStepIds).toContain("transfer-hcl");
    expect(midExt.completedStepIds).toContain("add-indicator");
    expect(midExt.completedStepIds).toContain("place-flask");

    const midEval = evaluateGuidance("chemistry", chemGuidanceSteps, midExt);
    expect(midEval.activeStep?.id).toBe("open-stopcock");
  });
});
