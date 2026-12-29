import { describe, expect, it, vi } from "vitest";
import { createSimulatorStore } from "../../simulator/store/useSimulatorStore";
import {
  CHARACTER_HEIGHT,
  CHARACTER_WIDTH,
  adaptDdcoSimulatorState,
  areDdcoTerminalsConnected,
  chemistryGuidanceSteps,
  computeOptimalStandingPosition,
  computePointingAngleDeg,
  ddcoGuidanceSteps,
  evaluateGuidance,
  getShoulderScreenPosition,
  hasEquivalentConnection,
  iotGuidanceSteps,
  normalizeLabState,
  resolveDdcoLogicalId,
  stepSmoothMovement,
  type TargetRect,
} from "../index";
import { LabBuddySpeechController } from "../voice/speechEngine";

describe("LabBuddy — Multi-Subject State-Aware Guidance Engine & DDCO Adapter", () => {
  it("guides DDCO Experiment 1A (Y = AB' + CD') step-by-step from empty trainer board", () => {
    const store = createSimulatorStore();
    const initialAdapted = adaptDdcoSimulatorState(store.getState().getExternalState());
    const eval0 = evaluateGuidance("ddco", ddcoGuidanceSteps, initialAdapted);

    expect(eval0.activeStep?.id).toBe("ddco-place-7404");
    expect(eval0.focusTargetId).toBe("ic-tray-7404");
    expect(eval0.completedCount).toBe(1); // trainer power defaults to ON (`ddco-power-on` already satisfied)
    expect(eval0.allStepsComplete).toBe(false);

    // When student clicks 7404 in tray, LabBuddy moves from tray to the first empty socket!
    const picked7404 = adaptDdcoSimulatorState(store.getState().getExternalState(), {
      pendingIcType: "7404",
    });
    const evalPicked = evaluateGuidance("ddco", ddcoGuidanceSteps, picked7404);
    expect(evalPicked.activeStep?.id).toBe("ddco-place-7404");
    expect(evalPicked.focusTargetId).toBe("ic-socket-1");
    expect(evalPicked.bubbleTone).toBe("action");
  });

  it("dynamically maps IC types to whichever physical socket slots the student installs them into", () => {
    const store = createSimulatorStore();
    // Install ICs in non-default slots: 7404 -> Slot 3, 7408 -> Slot 1, 7432 -> Slot 4
    store.getState().placeIC("7404", 3);
    store.getState().placeIC("7408", 1);
    store.getState().placeIC("7432", 4);

    const adapted = adaptDdcoSimulatorState(store.getState().getExternalState());
    const norm = normalizeLabState("ddco", adapted);

    expect(resolveDdcoLogicalId("ic:7404:pin:14", norm.placedComponents)).toBe("SLOT:3:PIN:14");
    expect(resolveDdcoLogicalId("ic:7408:pin:1", norm.placedComponents)).toBe("SLOT:1:PIN:1");
    expect(resolveDdcoLogicalId("ic:7432:pin:3", norm.placedComponents)).toBe("SLOT:4:PIN:3");

    // Next step should be powering 7404 in Slot 3 (+5V -> SLOT:3:PIN:14)
    const evalVcc = evaluateGuidance("ddco", ddcoGuidanceSteps, adapted);
    expect(evalVcc.activeStep?.id).toBe("ddco-vcc-7404");
    expect(evalVcc.focusTargetId).toBe("VCC:3");
    expect(evalVcc.highlightDestinationId).toBe("SLOT:3:PIN:14");

    // Starting wire at VCC:3 moves LabBuddy to SLOT:3:PIN:14!
    const startedWire = adaptDdcoSimulatorState(store.getState().getExternalState(), {
      activeWireStart: "VCC:3",
    });
    const evalDest = evaluateGuidance("ddco", ddcoGuidanceSteps, startedWire);
    expect(evalDest.focusTargetId).toBe("SLOT:3:PIN:14");
    expect(evalDest.bubbleTone).toBe("action");
  });

  it("recognizes reverse-order terminal wiring and common VCC/GND rail equivalence", () => {
    const store = createSimulatorStore();
    store.getState().placeIC("7404", 2);
    store.getState().placeIC("7408", 1);
    store.getState().placeIC("7432", 3);

    // Connect Pin 14 -> VCC:5 (reverse direction AND main +5V terminal instead of VCC:2!)
    store.getState().addWire("SLOT:2:PIN:14", "VCC:5");
    // Connect Pin 7 -> GND:5 in reverse order
    store.getState().addWire("SLOT:2:PIN:7", "GND:5");

    const adapted = adaptDdcoSimulatorState(store.getState().getExternalState());
    expect(adapted.completedStepIds).toContain("ddco-vcc-7404");
    expect(adapted.completedStepIds).toContain("ddco-gnd-7404");

    // Also verify reverse-order active wire start prompts student towards the opposite endpoint
    const revStart = adaptDdcoSimulatorState(store.getState().getExternalState(), {
      activeWireStart: "SLOT:1:PIN:14",
    });
    const evalRev = evaluateGuidance("ddco", ddcoGuidanceSteps, revStart);
    expect(evalRev.activeStep?.id).toBe("ddco-vcc-7408");
    expect(evalRev.focusTargetId).toBe("VCC:1");
  });

  it("skips already-completed circuit steps and handles undo, wire removal, power off, and reset", () => {
    const store = createSimulatorStore();
    store.getState().loadDemo();

    // All 18 IC & wiring steps + Power ON are already complete -> moves to switch testing
    const adaptedDemo = adaptDdcoSimulatorState(store.getState().getExternalState(), {
      inputChangedCount: 0,
      recordedObservationsCount: 0,
      vivaCompleted: false,
    });
    const evalDemo = evaluateGuidance("ddco", ddcoGuidanceSteps, adaptedDemo);
    expect(evalDemo.activeStep?.id).toBe("ddco-test-inputs");

    // If student turns power OFF, guidance immediately regresses to ddco-power-on!
    store.getState().setPower(false);
    const adaptedOff = adaptDdcoSimulatorState(store.getState().getExternalState());
    const evalOff = evaluateGuidance("ddco", ddcoGuidanceSteps, adaptedOff);
    expect(evalOff.activeStep?.id).toBe("ddco-power-on");

    // Undo power off, toggle input, log observation, verify, and complete viva -> all 23 steps complete!
    store.getState().undo();
    store.getState().setInput(0, 1);
    const verifiedState = store.getState().verify();
    expect(verifiedState.isCorrect).toBe(true);

    const adaptedComplete = adaptDdcoSimulatorState(verifiedState, {
      inputChangedCount: 1,
      recordedObservationsCount: 4,
      vivaCompleted: true,
    });
    const evalComplete = evaluateGuidance("ddco", ddcoGuidanceSteps, adaptedComplete);
    expect(evalComplete.allStepsComplete).toBe(true);
    expect(evalComplete.bubbleTone).toBe("complete");

    // Resetting simulator regresses cleanly back to Step 1
    store.getState().reset();
    const evalReset = evaluateGuidance(
      "ddco",
      ddcoGuidanceSteps,
      adaptDdcoSimulatorState(store.getState().getExternalState())
    );
    expect(evalReset.activeStep?.id).toBe("ddco-place-7404");
    expect(evalReset.allStepsComplete).toBe(false);
  });

  it("detects incorrect connections and simulator diagnostics with friendly correction guidance", () => {
    const store = createSimulatorStore();
    store.getState().placeIC("7404", 1);
    store.getState().placeIC("7408", 2);
    store.getState().placeIC("7432", 3);

    // Mistake 1: Connect raw B (IN:2) straight to 7408 AND gate instead of 7404 inverter
    store.getState().addWire("IN:2", "SLOT:2:PIN:2");
    const adaptedWrongSignal = adaptDdcoSimulatorState(store.getState().getExternalState());
    const evalWrongSignal = evaluateGuidance("ddco", ddcoGuidanceSteps, adaptedWrongSignal);
    expect(evalWrongSignal.bubbleTone).toBe("mistake");
    expect(evalWrongSignal.activeMistake?.code).toBe("UNINVERTED_INPUT_TO_AND");

    // Undo mistake -> mistake clears immediately!
    store.getState().undo();
    const evalCleared = evaluateGuidance(
      "ddco",
      ddcoGuidanceSteps,
      adaptDdcoSimulatorState(store.getState().getExternalState())
    );
    expect(evalCleared.activeMistake).toBeNull();
    expect(evalCleared.bubbleTone).toBe("guide");

    // Mistake 2: Reversed power polarity (GND to Pin 14)
    store.getState().addWire("GND:1", "SLOT:1:PIN:14");
    const evalRevPower = evaluateGuidance(
      "ddco",
      ddcoGuidanceSteps,
      adaptDdcoSimulatorState(store.getState().getExternalState())
    );
    expect(evalRevPower.bubbleTone).toBe("mistake");
    expect(evalRevPower.activeMistake?.code).toBe("REVERSED_POWER");
  });

  it("supports IoT and Chemistry multi-subject guidance configurations generically", () => {
    // IoT progression
    const iotInitial = evaluateGuidance("iot", iotGuidanceSteps, {
      placedComponents: [{ type: "esp32" }, { type: "ldr" }, { type: "resistor" }, { type: "led" }],
      connections: [{ from: "iot-esp32-gpio34", to: "iot-ldr-out" }], // reverse order!
    });
    expect(iotInitial.completedStepIds).toContain("iot-select-esp32");
    expect(iotInitial.completedStepIds).toContain("iot-wire-ldr-gpio");
    expect(iotInitial.activeStep?.id).toBe("iot-wire-led-gpio");

    // Chemistry progression
    const chemMid = evaluateGuidance("chemistry", chemistryGuidanceSteps, {
      completedStepIds: [
        "chem-burette-setup",
        "chem-fill-burette",
        "chem-pipette-transfer",
      ],
    });
    expect(chemMid.completedCount).toBe(3);
    expect(chemMid.activeStep?.id).toBe("chem-add-indicator");
    expect(chemMid.focusTargetId).toBe("chem-indicator-dropper");
  });

  it("computes non-overlapping standing positions and exact 360-degree pointing angles", () => {
    const viewport = {
      left: 0,
      top: 0,
      right: 1280,
      bottom: 800,
      width: 1280,
      height: 800,
    };

    const targets: TargetRect[] = [
      { left: 500, top: 320, width: 24, height: 24, right: 524, bottom: 344, centerX: 512, centerY: 332 },
      { left: 18, top: 20, width: 70, height: 32, right: 88, bottom: 52, centerX: 53, centerY: 36 },
      { left: 1210, top: 740, width: 54, height: 32, right: 1264, bottom: 772, centerX: 1237, centerY: 756 },
    ];

    for (const target of targets) {
      const placement = computeOptimalStandingPosition(target, viewport);

      // Character stays inside viewport
      expect(placement.x).toBeGreaterThanOrEqual(viewport.left);
      expect(placement.x + CHARACTER_WIDTH).toBeLessThanOrEqual(viewport.right);
      expect(placement.y).toBeGreaterThanOrEqual(viewport.top);
      expect(placement.y + CHARACTER_HEIGHT).toBeLessThanOrEqual(viewport.bottom);

      // Character bounding box NEVER overlaps target bounding box
      const overlaps = !(
        placement.x + CHARACTER_WIDTH <= target.left ||
        placement.x >= target.right ||
        placement.y + CHARACTER_HEIGHT <= target.top ||
        placement.y >= target.bottom
      );
      expect(overlaps).toBe(false);

      // Shoulder-to-target vector matches pointingAngleDeg to < 0.001 degrees
      const shoulder = getShoulderScreenPosition(placement.x, placement.y, placement.facing);
      const expectedAngle =
        (Math.atan2(target.centerY - shoulder.y, target.centerX - shoulder.x) * 180) /
        Math.PI;
      expect(placement.pointingAngleDeg).toBeCloseTo(expectedAngle, 5);
    }

    // Verify all 8 compass directions around shoulder
    expect(computePointingAngleDeg(100, 100, "right", 200, 100 + (47 / 92) * 82)).toBeCloseTo(0, 3);
    expect(computePointingAngleDeg(100, 100, "left", 10, 100 + (47 / 92) * 82)).toBeCloseTo(180, 3);
  });

  it("accelerates and decelerates smoothly to exact arrival without overshoot jitter", () => {
    let state = { x: 80, y: 100, vx: 0, vy: 0, arrived: false, speed: 0 };
    for (let step = 0; step < 180 && !state.arrived; step++) {
      state = stepSmoothMovement({
        x: state.x,
        y: state.y,
        vx: state.vx,
        vy: state.vy,
        goalX: 420,
        goalY: 280,
        dtSeconds: 1 / 60,
      });
    }
    expect(state.arrived).toBe(true);
    expect(state.x).toBe(420);
    expect(state.y).toBe(280);
  });

  it("prevents overlapping speech synthesis by cancelling prior utterances before speaking", () => {
    const cancelSpy = vi.fn();
    const speakSpy = vi.fn();
    const origWindow = globalThis.window;

    class MockUtterance {
      text: string;
      rate = 1;
      pitch = 1;
      volume = 1;
      constructor(t: string) {
        this.text = t;
      }
    }

    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
    vi.stubGlobal("window", {
      ...(origWindow ?? {}),
      speechSynthesis: {
        cancel: cancelSpy,
        speak: speakSpy,
      },
    });

    try {
      const ctrl = new LabBuddySpeechController();
      ctrl.speak("First instruction");
      ctrl.speak("Second instruction");
      expect(cancelSpy).toHaveBeenCalledTimes(2);
      expect(speakSpy).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("checks electrical net connectivity helper accurately", () => {
    const wires = [
      { from: "VCC:1", to: "SLOT:1:PIN:14" },
      { from: "IN:2", to: "SLOT:1:PIN:1" },
    ];
    expect(areDdcoTerminalsConnected("SLOT:1:PIN:14", "VCC:5", wires)).toBe(true);
    expect(areDdcoTerminalsConnected("SLOT:1:PIN:1", "IN:2", wires)).toBe(true);
    expect(areDdcoTerminalsConnected("SLOT:1:PIN:1", "IN:1", wires)).toBe(false);

    const norm = normalizeLabState("iot", {
      connections: [{ from: "a", to: "b" }, { from: "b", to: "c" }],
    });
    expect(hasEquivalentConnection("iot", "c", "a", norm)).toBe(true);
  });
});
