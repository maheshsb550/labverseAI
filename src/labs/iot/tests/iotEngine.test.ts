import { describe, expect, it } from "vitest";
import {
  calculateAdcFromVoltage,
  calculateDividerVoltage,
  calculateLdrResistanceOhm,
  evaluateIoTCircuit,
  parseArduinoCode,
  verifySmartStreetLight,
} from "../engine/iotCircuitEngine";
import {
  DEFAULT_ARDUINO_SKETCH,
  computeCompletedStepIds,
  createExampleCircuit,
  guidanceSteps,
  runIoTLocalInstructor,
} from "../data/experimentData";
import { createIoTLabStore } from "../store/useIoTLabStore";

describe("IoT Circuit Engine — LDR Voltage Divider & 12-Bit ADC", () => {
  it("computes voltage divider Vout and 12-bit ADC accurately (bright > dark)", () => {
    const rDark = calculateLdrResistanceOhm(0);
    const rBright = calculateLdrResistanceOhm(100);
    expect(rDark).toBe(100000);
    expect(rBright).toBe(500);

    const vDark = calculateDividerVoltage(rDark);
    const vBright = calculateDividerVoltage(rBright);
    expect(vDark).toBeCloseTo(0.3, 2);
    expect(vBright).toBeCloseTo(3.143, 2);

    const adcDark = calculateAdcFromVoltage(vDark);
    const adcBright = calculateAdcFromVoltage(vBright);
    expect(adcDark).toBe(Math.round((vDark / 3.3) * 4095));
    expect(adcBright).toBe(Math.round((vBright / 3.3) * 4095));
    expect(adcBright).toBeGreaterThan(3500);
    expect(adcDark).toBeLessThan(600);
    expect(adcBright).toBeGreaterThan(adcDark);
  });

  it("verifies the reference circuit across Night, Evening, Morning, and Afternoon", () => {
    const { components, wires } = createExampleCircuit();
    const codeConfig = parseArduinoCode(DEFAULT_ARDUINO_SKETCH);

    const res = verifySmartStreetLight({
      usbPower: true,
      components,
      wires,
      codeConfig,
    });

    expect(res.passed).toBe(true);
    expect(res.points).toHaveLength(4);
    expect(res.points[0].observedLedOn).toBe(true); // Night -> ON
    expect(res.points[1].observedLedOn).toBe(true); // Evening -> ON
    expect(res.points[2].observedLedOn).toBe(false); // Morning -> OFF
    expect(res.points[3].observedLedOn).toBe(false); // Afternoon -> OFF
  });

  it("enforces configurable threshold and hysteresis dead-band", () => {
    const { components, wires } = createExampleCircuit();
    const codeConfig = {
      sensorPin: 34,
      ledPin: 23,
      threshold: 2000,
      hysteresis: 200, // lowTrip=1900, highTrip=2100
      intervalMs: 500,
      parseWarnings: [],
    };

    // Light 43% gives ADC right inside [1900, 2100] dead-band
    const holdingOn = evaluateIoTCircuit({
      usbPower: true,
      simulationRunning: true,
      lightIntensity: 43,
      components,
      wires,
      codeConfig,
      prevLedCommandOn: true,
    });
    expect(holdingOn.readings.adcValue).toBeGreaterThanOrEqual(1900);
    expect(holdingOn.readings.adcValue).toBeLessThanOrEqual(2100);
    expect(holdingOn.readings.ledPhysicallyOn).toBe(true);

    const holdingOff = evaluateIoTCircuit({
      usbPower: true,
      simulationRunning: true,
      lightIntensity: 43,
      components,
      wires,
      codeConfig,
      prevLedCommandOn: false,
    });
    expect(holdingOff.readings.ledPhysicallyOn).toBe(false);
  });

  it("detects missing power, power short, missing ground, missing sensor, wrong GPIO, missing resistors, reversed LED, and invalid wires", () => {
    const base = createExampleCircuit();
    const codeConfig = parseArduinoCode(DEFAULT_ARDUINO_SKETCH);

    // 1. Missing USB power
    const noPwr = evaluateIoTCircuit({
      usbPower: false,
      simulationRunning: true,
      lightIntensity: 10,
      components: base.components,
      wires: base.wires,
      codeConfig,
    });
    expect(noPwr.readings.ledPhysicallyOn).toBe(false);
    expect(noPwr.diagnostics.some((d) => d.code === "MISSING_POWER")).toBe(true);

    // 2. Power short (3V3 -> GND)
    const shortRes = evaluateIoTCircuit({
      usbPower: true,
      simulationRunning: true,
      lightIntensity: 10,
      components: base.components,
      wires: [...base.wires, { id: "short", from: "ESP:3V3", to: "ESP:GND1", color: "#dc2626" }],
      codeConfig,
    });
    expect(shortRes.hasPowerShort).toBe(true);
    expect(shortRes.readings.ledPhysicallyOn).toBe(false);
    expect(shortRes.diagnostics.some((d) => d.code === "POWER_SHORT")).toBe(true);

    // 3. Missing GND on 10kΩ divider
    const noDividerGnd = evaluateIoTCircuit({
      usbPower: true,
      simulationRunning: true,
      lightIntensity: 10,
      components: base.components,
      wires: base.wires.filter((w) => w.id !== "w-ex-10k-gnd"),
      codeConfig,
    });
    expect(noDividerGnd.sensorPathValid).toBe(false);
    expect(noDividerGnd.diagnostics.some((d) => d.code === "MISSING_GND_DIVIDER")).toBe(true);

    // 4. Missing LDR sensor
    const noLdr = evaluateIoTCircuit({
      usbPower: true,
      simulationRunning: true,
      lightIntensity: 10,
      components: base.components.filter((c) => c.type !== "ldr"),
      wires: base.wires,
      codeConfig,
    });
    expect(noLdr.diagnostics.some((d) => d.code === "MISSING_SENSOR")).toBe(true);

    // 5. Incorrect sensor GPIO (wire junction to GPIO32 instead of GPIO34)
    const wrongSensorGpio = evaluateIoTCircuit({
      usbPower: true,
      simulationRunning: true,
      lightIntensity: 10,
      components: base.components,
      wires: base.wires.map((w) => (w.id === "w-ex-adc" ? { ...w, to: "ESP:GPIO32" } : w)),
      codeConfig,
    });
    expect(wrongSensorGpio.sensorPathValid).toBe(false);
    expect(wrongSensorGpio.diagnostics.some((d) => d.code === "INCORRECT_SENSOR_GPIO")).toBe(true);

    // 6. Incorrect LED GPIO (wire 220Ω to GPIO22 instead of GPIO23)
    const wrongLedGpio = evaluateIoTCircuit({
      usbPower: true,
      simulationRunning: true,
      lightIntensity: 10,
      components: base.components,
      wires: base.wires.map((w) => (w.id === "w-ex-gpio23" ? { ...w, from: "ESP:GPIO22" } : w)),
      codeConfig,
    });
    expect(wrongLedGpio.readings.ledPhysicallyOn).toBe(false);
    expect(wrongLedGpio.diagnostics.some((d) => d.code === "INCORRECT_LED_GPIO")).toBe(true);

    // 7. Missing 220Ω resistor (LED driven directly from GPIO23)
    const no220 = evaluateIoTCircuit({
      usbPower: true,
      simulationRunning: true,
      lightIntensity: 10,
      components: base.components.filter((c) => c.type !== "resistor-220"),
      wires: [
        ...base.wires.filter((w) => w.id !== "w-ex-gpio23"),
        { id: "direct-led", from: "ESP:GPIO23", to: "BB:23:a", color: "#16a34a" },
      ],
      codeConfig,
    });
    expect(no220.missing220Resistor).toBe(true);
    expect(no220.readings.ledPhysicallyOn).toBe(false);
    expect(no220.diagnostics.some((d) => d.code === "MISSING_220_RESISTOR")).toBe(true);

    // 8. Reversed LED polarity
    const reversedLed = evaluateIoTCircuit({
      usbPower: true,
      simulationRunning: true,
      lightIntensity: 10,
      components: base.components.map((c) => (c.type === "led" ? { ...c, reversed: true } : c)),
      wires: base.wires,
      codeConfig,
    });
    expect(reversedLed.ledReversed).toBe(true);
    expect(reversedLed.readings.ledPhysicallyOn).toBe(false);
    expect(reversedLed.diagnostics.some((d) => d.code === "REVERSED_LED_POLARITY")).toBe(true);

    // 9. Disconnected / invalid wire endpoint
    const badWire = evaluateIoTCircuit({
      usbPower: true,
      simulationRunning: true,
      lightIntensity: 10,
      components: base.components,
      wires: [...base.wires, { id: "bad", from: "ESP:NONE", to: "BB:1:a", color: "#000" }],
      codeConfig,
    });
    expect(badWire.diagnostics.some((d) => d.code === "DISCONNECTED_WIRE")).toBe(true);
  });

  it("parses editable ESP32 code parameters safely without eval", () => {
    const custom = `
      const int LDR_PIN = 35;
      const int LED_PIN = 22;
      const int LIGHT_THRESHOLD = 1800;
      const int HYSTERESIS = 80;
      const int SAMPLE_INTERVAL_MS = 1000;
    `;
    const parsed = parseArduinoCode(custom);
    expect(parsed.sensorPin).toBe(35);
    expect(parsed.ledPin).toBe(22);
    expect(parsed.threshold).toBe(1800);
    expect(parsed.hysteresis).toBe(80);
    expect(parsed.intervalMs).toBe(1000);
    expect(parsed.parseWarnings).toHaveLength(0);

    // Input-only pin warning for LED_PIN = 34
    const badPin = parseArduinoCode(`const int LDR_PIN = 34;\nconst int LED_PIN = 34;\nconst int LIGHT_THRESHOLD = 2000;\nconst int HYSTERESIS = 100;\nconst int SAMPLE_INTERVAL_MS = 500;`);
    expect(badPin.parseWarnings.some((w) => w.includes("input-only"))).toBe(true);
  });
});

describe("IoT Lab Store, Guidance Steps & Local AI Instructor", () => {
  it("tracks guidance completion, day-to-night switching, flip polarity, undo/redo, and reset", () => {
    const store = createIoTLabStore();

    // Load example circuit & switch from Afternoon -> Night
    store.getState().loadExampleCircuit();
    store.getState().applyTimePreset("afternoon");
    expect(store.getState().evaluation.readings.ledPhysicallyOn).toBe(false);

    store.getState().applyTimePreset("night");
    expect(store.getState().evaluation.readings.ledPhysicallyOn).toBe(true);

    // Flip LED polarity -> LED turns OFF with REVERSED_LED_POLARITY
    const ledId = store.getState().components.find((c) => c.type === "led")!.id;
    store.getState().flipLedPolarity(ledId);
    expect(store.getState().evaluation.readings.ledPhysicallyOn).toBe(false);
    expect(store.getState().evaluation.ledReversed).toBe(true);

    // Local instructor reports the exact reversed-polarity diagnostic
    const reply = runIoTLocalInstructor("Why is my LED not glowing?", {
      evaluation: store.getState().evaluation,
      codeConfig: store.getState().codeConfig,
      usbPower: store.getState().usbPower,
      simulationRunning: store.getState().simulationRunning,
      componentsCount: store.getState().components.length,
      wiresCount: store.getState().wires.length,
    });
    expect(reply.toLowerCase()).toContain("reversed");

    // Undo restores polarity -> verification passes and all guidanceSteps complete!
    store.getState().undo();
    const ver = store.getState().verifyCircuit();
    expect(ver.passed).toBe(true);

    const completed = computeCompletedStepIds({
      components: store.getState().components,
      evaluation: store.getState().evaluation,
      usbPower: store.getState().usbPower,
      simulationRunning: store.getState().simulationRunning,
      lightTestedCount: store.getState().lightTestedCount,
      verifiedPassed: ver.passed,
    });
    expect(completed).toEqual(guidanceSteps.map((s) => s.id));

    // Record live observation from simulation
    store.getState().recordCurrentObservation();
    expect(store.getState().observations).toHaveLength(1);
    expect(store.getState().observations[0].ledStatus).toBe("ON");

    // Reset clears board cleanly
    store.getState().resetLab();
    expect(store.getState().components).toHaveLength(0);
    expect(store.getState().wires).toHaveLength(0);
    expect(store.getState().verification).toBeNull();
  });
});
