import type {
  IoTCircuitEvaluation,
  IoTDiagnostic,
  IoTReadings,
  IoTVerificationResult,
  JumperWire,
  ParsedCodeConfig,
  PlacedIoTComponent,
  VerificationPoint,
} from "../types";
import { IOT_TERMINALS, IOT_TERMINAL_MAP } from "./boardLayout";

/**
 * Pure, React-independent IoT Smart Street Light Circuit Engine.
 *
 * Reference Circuit (ESP32 DevKit V1):
 *   ESP32 3.3V -> LDR -> GPIO34 (ADC1_CH6)
 *   GPIO34 junction -> 10kΩ resistor -> GND
 *   GPIO23 -> 220Ω resistor -> LED Anode (+); LED Cathode (-) -> GND
 *
 * Voltage Divider & 12-bit Idealized ADC:
 *   R_LDR(light%) = 100000 * (0.005 ^ (light% / 100))   [100 kΩ dark .. 500 Ω bright]
 *   Vout = 3.3 * 10000 / (R_LDR + 10000)
 *   ADC  = round((Vout / 3.3) * 4095)
 */

export const VCC_VOLTS = 3.3;
export const DIVIDER_R_FIXED_OHM = 10000;
export const ADC_MAX = 4095;

// ESP32 ADC1 pins (safe for ADC alongside Wi-Fi)
const ESP32_ADC1_GPIOS = new Set([32, 33, 34, 35, 36, 39]);
// ESP32 output-capable GPIOs on DevKit V1 (34, 35, 36, 39 are input-only!)
const ESP32_OUTPUT_GPIOS = new Set([
  2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33,
]);

export function calculateLdrResistanceOhm(lightIntensity: number): number {
  const clamped = Math.max(0, Math.min(100, lightIntensity));
  // Smooth CdS photoresistor model: 100 kΩ at 0% (dark) -> 500 Ω at 100% (bright sun)
  return Math.round(100000 * Math.pow(0.005, clamped / 100));
}

export function calculateLuxEstimate(lightIntensity: number): number {
  const clamped = Math.max(0, Math.min(100, lightIntensity));
  if (clamped === 0) return 1;
  return Math.round(Math.pow(10, (clamped / 100) * 4)); // 1 lux .. 10,000 lux
}

export function calculateDividerVoltage(ldrResistanceOhm: number): number {
  const v = (VCC_VOLTS * DIVIDER_R_FIXED_OHM) / (ldrResistanceOhm + DIVIDER_R_FIXED_OHM);
  return Number(v.toFixed(3));
}

export function calculateAdcFromVoltage(voutVolts: number): number {
  const clampedV = Math.max(0, Math.min(VCC_VOLTS, voutVolts));
  return Math.round((clampedV / VCC_VOLTS) * ADC_MAX);
}

/**
 * Controlled safe parameter parser for the educational ESP32 Arduino sketch.
 * Does NOT compile C++ or execute arbitrary code (never uses eval/Function).
 */
export function parseArduinoCode(code: string): ParsedCodeConfig {
  const warnings: string[] = [];

  const extractInt = (patterns: RegExp[], fallback: number, name: string, min: number, max: number): number => {
    for (const regex of patterns) {
      const match = code.match(regex);
      if (match && match[1] !== undefined) {
        const parsed = Number.parseInt(match[1], 10);
        if (Number.isFinite(parsed)) {
          if (parsed < min || parsed > max) {
            warnings.push(`${name} (${parsed}) clamped to valid range [${min}, ${max}].`);
            return Math.max(min, Math.min(max, parsed));
          }
          return parsed;
        }
      }
    }
    warnings.push(`Could not parse ${name}; using default ${fallback}.`);
    return fallback;
  };

  const sensorPin = extractInt(
    [
      /(?:const\s+int|int|#define)\s+(?:LDR_PIN|SENSOR_PIN)\s*=?\s*(\d+)/i,
      /analogRead\s*\(\s*(\d+)\s*\)/i,
    ],
    34,
    "LDR_PIN",
    0,
    39
  );

  const ledPin = extractInt(
    [
      /(?:const\s+int|int|#define)\s+(?:LED_PIN|STREET_LIGHT_PIN)\s*=?\s*(\d+)/i,
      /digitalWrite\s*\(\s*(\d+)\s*,/i,
    ],
    23,
    "LED_PIN",
    0,
    39
  );

  const threshold = extractInt(
    [/(?:const\s+int|int|#define)\s+(?:LIGHT_THRESHOLD|THRESHOLD)\s*=?\s*(\d+)/i],
    2000,
    "LIGHT_THRESHOLD",
    100,
    4000
  );

  const hysteresis = extractInt(
    [/(?:const\s+int|int|#define)\s+HYSTERESIS\s*=?\s*(\d+)/i],
    120,
    "HYSTERESIS",
    0,
    600
  );

  const intervalMs = extractInt(
    [
      /(?:const\s+int|int|#define)\s+(?:SAMPLE_INTERVAL_MS|INTERVAL_MS)\s*=?\s*(\d+)/i,
      /delay\s*\(\s*(\d+)\s*\)/i,
    ],
    500,
    "SAMPLE_INTERVAL_MS",
    100,
    5000
  );

  if (!ESP32_ADC1_GPIOS.has(sensorPin)) {
    warnings.push(
      `GPIO${sensorPin} is not an ESP32 ADC1 input pin (recommended: GPIO34, 35, 32, 33, 36, or 39).`
    );
  }
  if (!ESP32_OUTPUT_GPIOS.has(ledPin)) {
    warnings.push(
      `GPIO${ledPin} cannot drive an LED output on ESP32 (GPIOs 34–39 are input-only; recommended: GPIO23).`
    );
  }

  return {
    sensorPin,
    ledPin,
    threshold,
    hysteresis,
    intervalMs,
    parseWarnings: warnings,
  };
}

class UnionFind {
  private parent = new Map<string, string>();

  ensure(x: string): void {
    if (!this.parent.has(x)) this.parent.set(x, x);
  }

  find(x: string): string {
    this.ensure(x);
    let r = x;
    while (this.parent.get(r) !== r) {
      r = this.parent.get(r)!;
    }
    let cur = x;
    while (cur !== r) {
      const next = this.parent.get(cur)!;
      this.parent.set(cur, r);
      cur = next;
    }
    return r;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(rb, ra);
  }
}

export function getEsp32TerminalForGpio(gpio: number): string | null {
  if (gpio === 36) return "ESP:VP";
  if (gpio === 39) return "ESP:VN";
  if (gpio === 1) return "ESP:TX0";
  if (gpio === 3) return "ESP:RX0";
  const candidate = `ESP:GPIO${gpio}`;
  return IOT_TERMINAL_MAP[candidate] ? candidate : null;
}

export interface EvaluateIoTInput {
  usbPower: boolean;
  simulationRunning: boolean;
  lightIntensity: number;
  components: PlacedIoTComponent[];
  wires: JumperWire[];
  codeConfig: ParsedCodeConfig;
  prevLedCommandOn?: boolean;
}

export function evaluateIoTCircuit(input: EvaluateIoTInput): IoTCircuitEvaluation {
  const {
    usbPower,
    simulationRunning,
    lightIntensity,
    components,
    wires,
    codeConfig,
    prevLedCommandOn = false,
  } = input;

  const diagnostics: IoTDiagnostic[] = [];
  const uf = new UnionFind();

  // 1. Register every terminal and union internal breadboard strips / rails / ESP32 GND bus
  for (const term of IOT_TERMINALS) {
    uf.ensure(term.id);
    uf.ensure(term.stripId);
    uf.union(term.id, term.stripId);
  }

  // 2. Union user jumper wires
  const wiredTerminalIds = new Set<string>();
  for (const w of wires) {
    if (!IOT_TERMINAL_MAP[w.from] || !IOT_TERMINAL_MAP[w.to]) {
      diagnostics.push({
        code: "DISCONNECTED_WIRE",
        severity: "warning",
        message: `Wire ${w.id} references an invalid terminal (${w.from} ↔ ${w.to}).`,
      });
      continue;
    }
    uf.union(w.from, w.to);
    wiredTerminalIds.add(w.from);
    wiredTerminalIds.add(w.to);
  }

  const root3V3 = uf.find("ESP:3V3");
  const rootGnd = uf.find("ESP:GND_BUS");
  const rootVin = uf.find("ESP:VIN");
  const hasPowerShort = root3V3 === rootGnd || rootVin === rootGnd;

  const ldrResistanceOhm = calculateLdrResistanceOhm(lightIntensity);
  const luxEstimate = calculateLuxEstimate(lightIntensity);

  // Locate placed components
  const ldr = components.find((c) => c.type === "ldr");
  const r10k = components.find((c) => c.type === "resistor-10k");
  const r220 = components.find((c) => c.type === "resistor-220");
  const led = components.find((c) => c.type === "led");

  const expectedSensorTerm = getEsp32TerminalForGpio(codeConfig.sensorPin);
  const expectedLedTerm = getEsp32TerminalForGpio(codeConfig.ledPin);
  const rootSensorPin = expectedSensorTerm ? uf.find(expectedSensorTerm) : null;
  const rootLedPin = expectedLedTerm ? uf.find(expectedLedTerm) : null;

  // Detect all ESP32 GPIO roots for incorrect-GPIO diagnosis
  const gpioRootToPin = new Map<string, { id: string; gpio: number }>();
  for (const t of IOT_TERMINALS) {
    if (t.kind === "esp32" && t.gpio !== undefined) {
      gpioRootToPin.set(uf.find(t.id), { id: t.id, gpio: t.gpio });
    }
  }

  // 3. Power checks
  if (!usbPower) {
    diagnostics.push({
      code: "MISSING_POWER",
      severity: "error",
      message: "ESP32 USB power is OFF.",
      hint: "Turn ON the USB Power switch on the workbench or toolbar to energize the ESP32.",
      terminalIds: ["ESP:3V3"],
    });
  }

  if (hasPowerShort) {
    diagnostics.push({
      code: "POWER_SHORT",
      severity: "error",
      message: "Short circuit detected between 3.3V/VIN and GND!",
      hint: "Remove the jumper wire shorting the 3.3V power rail to GND.",
      terminalIds: ["ESP:3V3", "ESP:GND1"],
    });
  }

  // 4. Analyze LDR + 10kΩ Voltage Divider Topology
  let sensorPathValid = false;
  let voutVolts = 0;
  let adcValue = 0;

  if (!ldr) {
    diagnostics.push({
      code: "MISSING_SENSOR",
      severity: "error",
      message: "LDR photoresistor is not placed on the breadboard.",
      hint: "Drag or click the LDR sensor from the component tray onto the breadboard.",
    });
  }
  if (!r10k) {
    diagnostics.push({
      code: "MISSING_10K_RESISTOR",
      severity: "error",
      message: "10 kΩ pull-down resistor is missing from the breadboard.",
      hint: "Insert the 10 kΩ resistor between the LDR/GPIO34 junction and GND.",
    });
  }

  if (ldr && r10k && !hasPowerShort) {
    const ldrA = uf.find(ldr.holeA);
    const ldrB = uf.find(ldr.holeB);
    const r10A = uf.find(r10k.holeA);
    const r10B = uf.find(r10k.holeB);

    if (ldrA === ldrB) {
      diagnostics.push({
        code: "MISSING_SENSOR_CONNECTION",
        severity: "error",
        message: "Both legs of the LDR are on the same connected breadboard strip (shorted).",
        hint: "Place the LDR across two different breadboard columns.",
        terminalIds: [ldr.holeA, ldr.holeB],
      });
    } else if (r10A === r10B) {
      diagnostics.push({
        code: "MISSING_10K_RESISTOR",
        severity: "error",
        message: "Both legs of the 10 kΩ resistor are on the same breadboard strip (shorted).",
        hint: "Place the 10 kΩ resistor across two different columns.",
        terminalIds: [r10k.holeA, r10k.holeB],
      });
    } else {
      // Check if one side of LDR is at 3.3V
      const ldrHas3V3 = ldrA === root3V3 || ldrB === root3V3;
      const ldrOtherRoot = ldrA === root3V3 ? ldrB : ldrB === root3V3 ? ldrA : null;

      // Check if one side of 10k is at GND
      const r10HasGnd = r10A === rootGnd || r10B === rootGnd;
      const r10OtherRoot = r10A === rootGnd ? r10B : r10B === rootGnd ? r10A : null;

      if (!ldrHas3V3) {
        diagnostics.push({
          code: "MISSING_POWER_3V3",
          severity: "error",
          message: "LDR is not connected to ESP32 3.3V.",
          hint: "Connect a red jumper wire from ESP32 3V3 to one leg of the LDR.",
          terminalIds: ["ESP:3V3", ldr.holeA],
        });
      }

      if (!r10HasGnd) {
        diagnostics.push({
          code: "MISSING_GND_DIVIDER",
          severity: "error",
          message: "10 kΩ pull-down resistor is not connected to GND.",
          hint: "Connect a black jumper wire from the second leg of the 10 kΩ resistor to ESP32 GND.",
          terminalIds: ["ESP:GND1", r10k.holeB],
        });
      }

      // Check junction between LDR and 10kΩ
      const junctionRoot =
        ldrOtherRoot && r10OtherRoot && ldrOtherRoot === r10OtherRoot
          ? ldrOtherRoot
          : null;

      if (ldrHas3V3 && r10HasGnd && !junctionRoot) {
        diagnostics.push({
          code: "MISSING_SENSOR_CONNECTION",
          severity: "error",
          message: "LDR and 10 kΩ resistor do not share a common voltage-divider junction.",
          hint: "Place one leg of the LDR and one leg of the 10 kΩ resistor in the same breadboard column (or bridge them with a jumper wire).",
          terminalIds: [ldr.holeB, r10k.holeA],
        });
      }

      if (junctionRoot) {
        if (!ESP32_ADC1_GPIOS.has(codeConfig.sensorPin)) {
          diagnostics.push({
            code: "INCORRECT_SENSOR_GPIO",
            severity: "error",
            message: `Configured sensor pin GPIO${codeConfig.sensorPin} is not an ADC1 pin.`,
            hint: "Set LDR_PIN = 34 in the code editor and connect the voltage divider junction to ESP32 D34 (GPIO34).",
            terminalIds: ["ESP:GPIO34"],
          });
        } else if (rootSensorPin && junctionRoot === rootSensorPin) {
          sensorPathValid = true;
          if (usbPower) {
            voutVolts = calculateDividerVoltage(ldrResistanceOhm);
            adcValue = calculateAdcFromVoltage(voutVolts);
          }
        } else {
          // Check if junction was accidentally wired to a DIFFERENT ESP32 GPIO
          const wrongGpio = gpioRootToPin.get(junctionRoot);
          if (wrongGpio) {
            diagnostics.push({
              code: "INCORRECT_SENSOR_GPIO",
              severity: "error",
              message: `Sensor divider junction is wired to GPIO${wrongGpio.gpio}, but code reads GPIO${codeConfig.sensorPin}.`,
              hint: `Move the blue sensor wire to ESP32 D${codeConfig.sensorPin} (GPIO${codeConfig.sensorPin}) or update LDR_PIN in code.`,
              terminalIds: [wrongGpio.id, expectedSensorTerm ?? "ESP:GPIO34"],
            });
          } else {
            diagnostics.push({
              code: "MISSING_SENSOR_CONNECTION",
              severity: "error",
              message: `Voltage divider junction is not connected to ESP32 GPIO${codeConfig.sensorPin}.`,
              hint: `Connect a jumper wire from the LDR/10kΩ junction column to ESP32 D${codeConfig.sensorPin}.`,
              terminalIds: [ldr.holeB, expectedSensorTerm ?? "ESP:GPIO34"],
            });
          }
        }
      } else if (usbPower && rootSensorPin) {
        // Partial physical behavior when divider is incomplete
        if (ldrHas3V3 && ldrOtherRoot === rootSensorPin) {
          // Pulled straight to 3.3V through LDR with no 10kΩ pull-down to GND
          voutVolts = VCC_VOLTS;
          adcValue = ADC_MAX;
        } else if (r10HasGnd && r10OtherRoot === rootSensorPin) {
          // Pulled straight to GND through 10kΩ with no LDR to 3.3V
          voutVolts = 0;
          adcValue = 0;
        }
      }
    }
  } else if (usbPower && !hasPowerShort && rootSensorPin) {
    // Only LDR or only 10kΩ placed
    if (ldr) {
      const a = uf.find(ldr.holeA);
      const b = uf.find(ldr.holeB);
      if ((a === root3V3 && b === rootSensorPin) || (b === root3V3 && a === rootSensorPin)) {
        voutVolts = VCC_VOLTS;
        adcValue = ADC_MAX;
      }
    }
  }

  // 5. Analyze LED + 220Ω Output Actuator Path
  let ledPathValid = false;
  let ledReversed = false;
  let missing220Resistor = false;

  if (!led) {
    diagnostics.push({
      code: "MISSING_LED",
      severity: "error",
      message: "Street-light LED is not placed on the breadboard.",
      hint: "Insert the LED onto the breadboard and connect it via the 220 Ω resistor to GPIO23 and GND.",
    });
  }
  if (!r220) {
    missing220Resistor = true;
    diagnostics.push({
      code: "MISSING_220_RESISTOR",
      severity: "error",
      message: "220 Ω current-limiting resistor is missing.",
      hint: "Insert the 220 Ω resistor in series between ESP32 GPIO23 and the LED anode to protect the LED.",
    });
  }

  if (led && !hasPowerShort) {
    const anodeHole = led.reversed ? led.holeB : led.holeA;
    const cathodeHole = led.reversed ? led.holeA : led.holeB;
    const anodeRoot = uf.find(anodeHole);
    const cathodeRoot = uf.find(cathodeHole);

    if (anodeRoot === cathodeRoot) {
      diagnostics.push({
        code: "DISCONNECTED_LED",
        severity: "error",
        message: "Both legs of the LED are on the same breadboard strip (shorted).",
        hint: "Place the LED across two different breadboard columns.",
        terminalIds: [led.holeA, led.holeB],
      });
    } else if (!ESP32_OUTPUT_GPIOS.has(codeConfig.ledPin)) {
      diagnostics.push({
        code: "INCORRECT_LED_GPIO",
        severity: "error",
        message: `Configured LED pin GPIO${codeConfig.ledPin} is input-only on ESP32.`,
        hint: "Set LED_PIN = 23 in the code editor and connect the 220 Ω resistor to ESP32 D23.",
        terminalIds: ["ESP:GPIO23"],
      });
    } else {
      // Helper to test if node X connects to node Y through the 220Ω resistor
      const connectedVia220 = (nodeX: string, nodeY: string): boolean => {
        if (!r220) return false;
        const rA = uf.find(r220.holeA);
        const rB = uf.find(r220.holeB);
        if (rA === rB) return false;
        return (rA === nodeX && rB === nodeY) || (rB === nodeX && rA === nodeY);
      };

      const checkSeriesBetween = (
        srcRoot: string,
        dstRoot: string
      ): { validForward: boolean; validReversed: boolean; directNoResistor: boolean } => {
        // Topology A: src -> 220Ω -> Anode, Cathode -> dst
        const fwdA = connectedVia220(srcRoot, anodeRoot) && cathodeRoot === dstRoot;
        // Topology B: src -> Anode, Cathode -> 220Ω -> dst (also electrically valid series)
        const fwdB = srcRoot === anodeRoot && connectedVia220(cathodeRoot, dstRoot);

        // Reversed polarity: src -> 220Ω -> Cathode, Anode -> dst (or src -> Cathode, Anode -> 220Ω -> dst)
        const revA = connectedVia220(srcRoot, cathodeRoot) && anodeRoot === dstRoot;
        const revB = srcRoot === cathodeRoot && connectedVia220(anodeRoot, dstRoot);

        // Direct without 220Ω resistor
        const directFwd = srcRoot === anodeRoot && cathodeRoot === dstRoot;
        const directRev = srcRoot === cathodeRoot && anodeRoot === dstRoot;

        return {
          validForward: fwdA || fwdB,
          validReversed: revA || revB || directRev,
          directNoResistor: directFwd,
        };
      };

      if (rootLedPin) {
        const check = checkSeriesBetween(rootLedPin, rootGnd);
        if (check.validForward) {
          ledPathValid = true;
        } else if (check.validReversed) {
          ledReversed = true;
          diagnostics.push({
            code: "REVERSED_LED_POLARITY",
            severity: "error",
            message: "LED polarity is reversed! Current cannot flow from cathode (-) to anode (+).",
            hint: "Select the LED on the breadboard and click 'Flip Polarity' so the anode (+) connects toward GPIO23 and cathode (-) connects to GND.",
            terminalIds: [led.holeA, led.holeB],
          });
        } else if (check.directNoResistor) {
          missing220Resistor = true;
          if (!diagnostics.some((d) => d.code === "MISSING_220_RESISTOR")) {
            diagnostics.push({
              code: "MISSING_220_RESISTOR",
              severity: "error",
              message: "LED is wired directly to GPIO without the 220 Ω current-limiting resistor.",
              hint: "Route GPIO23 through the 220 Ω resistor before connecting to the LED anode.",
              terminalIds: [expectedLedTerm ?? "ESP:GPIO23", anodeHole],
            });
          }
        } else {
          // Diagnose why the LED path failed: wrong GPIO, missing GND, or disconnected
          let foundWrongGpio: { id: string; gpio: number } | null = null;
          for (const [gRoot, info] of gpioRootToPin.entries()) {
            if (gRoot === rootLedPin) continue;
            const alt = checkSeriesBetween(gRoot, rootGnd);
            if (alt.validForward || alt.validReversed || alt.directNoResistor) {
              foundWrongGpio = info;
              break;
            }
          }

          if (foundWrongGpio) {
            diagnostics.push({
              code: "INCORRECT_LED_GPIO",
              severity: "error",
              message: `LED output circuit is wired to GPIO${foundWrongGpio.gpio}, but code drives GPIO${codeConfig.ledPin}.`,
              hint: `Connect the 220 Ω resistor input to ESP32 D${codeConfig.ledPin} (GPIO${codeConfig.ledPin}) or update LED_PIN in code.`,
              terminalIds: [foundWrongGpio.id, expectedLedTerm ?? "ESP:GPIO23"],
            });
          } else {
            const hasGndReturn =
              cathodeRoot === rootGnd ||
              anodeRoot === rootGnd ||
              connectedVia220(cathodeRoot, rootGnd) ||
              connectedVia220(anodeRoot, rootGnd);
            if (!hasGndReturn) {
              diagnostics.push({
                code: "MISSING_LED_GND",
                severity: "error",
                message: "LED cathode is not connected to GND.",
                hint: "Connect a black jumper wire from the LED cathode (-) column to ESP32 GND.",
                terminalIds: [cathodeHole, "ESP:GND2"],
              });
            } else {
              diagnostics.push({
                code: "DISCONNECTED_LED",
                severity: "error",
                message: `LED circuit is not connected to ESP32 GPIO${codeConfig.ledPin} via the 220 Ω resistor.`,
                hint: `Connect ESP32 D${codeConfig.ledPin} → 220 Ω resistor → LED anode (+), and LED cathode (-) → GND.`,
                terminalIds: [expectedLedTerm ?? "ESP:GPIO23", r220?.holeA ?? anodeHole],
              });
            }
          }
        }
      }
    }
  }

  // 6. Compute ESP32 Firmware Decision (Threshold + Hysteresis)
  const lowTrip = Math.max(0, codeConfig.threshold - Math.floor(codeConfig.hysteresis / 2));
  const highTrip = Math.min(ADC_MAX, codeConfig.threshold + Math.floor(codeConfig.hysteresis / 2));

  let ledCommandOn = false;
  if (usbPower && simulationRunning && !hasPowerShort) {
    if (adcValue < lowTrip) {
      ledCommandOn = true;
    } else if (adcValue > highTrip) {
      ledCommandOn = false;
    } else {
      ledCommandOn = prevLedCommandOn;
    }
  } else if (!simulationRunning && usbPower) {
    diagnostics.push({
      code: "SIMULATION_STOPPED",
      severity: "info",
      message: "ESP32 program execution is paused.",
      hint: "Click 'Run' in the Code Editor or toolbar to start continuous sensor polling.",
    });
  }

  // Physical LED ONLY lights up if power ON, simulation running, command HIGH, and physical LED path valid!
  const ledPhysicallyOn =
    usbPower &&
    simulationRunning &&
    !hasPowerShort &&
    ledCommandOn &&
    ledPathValid &&
    !ledReversed &&
    !missing220Resistor;

  // 7. Build terminal energization map for visual highlighting on board
  const terminalEnergized: IoTCircuitEvaluation["terminalEnergized"] = {};
  for (const t of IOT_TERMINALS) {
    if (!usbPower || hasPowerShort) {
      terminalEnergized[t.id] = "off";
      continue;
    }
    const r = uf.find(t.id);
    if (r === root3V3) terminalEnergized[t.id] = "3v3";
    else if (r === rootGnd) terminalEnergized[t.id] = "gnd";
    else if (rootSensorPin && r === rootSensorPin && sensorPathValid) terminalEnergized[t.id] = "adc";
    else if (rootLedPin && r === rootLedPin) {
      terminalEnergized[t.id] = ledCommandOn ? "signal-hi" : "signal-lo";
    } else {
      terminalEnergized[t.id] = "off";
    }
  }

  const readings: IoTReadings = {
    lightIntensity,
    luxEstimate,
    ldrResistanceOhm,
    voutVolts,
    adcValue,
    threshold: codeConfig.threshold,
    hysteresis: codeConfig.hysteresis,
    ledCommandOn,
    ledPhysicallyOn,
    sensorValid: sensorPathValid && usbPower && !hasPowerShort,
    ledCircuitValid: ledPathValid && !ledReversed && !missing220Resistor && usbPower && !hasPowerShort,
  };

  const hasErrors = diagnostics.some((d) => d.severity === "error");

  return {
    readings,
    diagnostics,
    hasErrors,
    hasPowerShort,
    sensorPathValid,
    ledPathValid,
    ledReversed,
    missing220Resistor,
    terminalEnergized,
  };
}

/**
 * Automated end-to-end verification across 4 ambient lighting levels (Night -> Afternoon)
 * without mutating the student's live slider position.
 */
export function verifySmartStreetLight(params: {
  usbPower: boolean;
  components: PlacedIoTComponent[];
  wires: JumperWire[];
  codeConfig: ParsedCodeConfig;
}): IoTVerificationResult {
  const testCases: Array<{ label: string; lightIntensity: number; expectedLedOn: boolean }> = [
    { label: "Night (10%)", lightIntensity: 10, expectedLedOn: true },
    { label: "Evening (28%)", lightIntensity: 28, expectedLedOn: true },
    { label: "Morning (72%)", lightIntensity: 72, expectedLedOn: false },
    { label: "Afternoon (95%)", lightIntensity: 95, expectedLedOn: false },
  ];

  const points: VerificationPoint[] = [];
  let baselineDiagnostics: IoTDiagnostic[] = [];

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const evalRes = evaluateIoTCircuit({
      usbPower: params.usbPower,
      simulationRunning: true,
      lightIntensity: tc.lightIntensity,
      components: params.components,
      wires: params.wires,
      codeConfig: params.codeConfig,
      prevLedCommandOn: false,
    });
    if (i === 0) baselineDiagnostics = [...evalRes.diagnostics];

    const passed =
      !evalRes.hasErrors &&
      evalRes.sensorPathValid &&
      evalRes.ledPathValid &&
      evalRes.readings.ledPhysicallyOn === tc.expectedLedOn;

    points.push({
      label: tc.label,
      lightIntensity: tc.lightIntensity,
      expectedLedOn: tc.expectedLedOn,
      observedAdc: evalRes.readings.adcValue,
      observedVoltage: evalRes.readings.voutVolts,
      observedLedOn: evalRes.readings.ledPhysicallyOn,
      passed,
    });
  }

  // Confirm bright ADC > dark ADC
  const brightHigherThanDark =
    points[points.length - 1].observedAdc > points[0].observedAdc;

  const passed =
    params.usbPower &&
    brightHigherThanDark &&
    points.every((p) => p.passed);

  const diagnostics = [...baselineDiagnostics];
  if (passed) {
    diagnostics.push({
      code: "CIRCUIT_VERIFIED",
      severity: "info",
      message:
        "Smart Street Light verified! Bright sunlight turns LED OFF; dusk/night turns LED ON via real LDR voltage divider & ESP32 GPIO.",
    });
  }

  return {
    passed,
    points,
    diagnostics,
  };
}
