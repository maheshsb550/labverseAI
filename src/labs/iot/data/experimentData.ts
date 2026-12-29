import type {
  GuidanceStep,
  IoTCircuitEvaluation,
  JumperWire,
  ParsedCodeConfig,
  PlacedIoTComponent,
  TimePreset,
} from "../types";

export const IOT_EXPERIMENT = {
  subjectId: "iot" as const,
  experimentId: "smart-street-light" as const,
  experimentNumber: "Experiment 01",
  title: "IoT-Based Smart Automatic Street Light System",
  subtitle: "ESP32 + LDR Voltage Divider + Automated LED Control & Telemetry",
  aim: "Design, wire, and simulate an ESP32-based automatic street light system using an LDR (Light Dependent Resistor) voltage divider to sense ambient light intensity, automatically switch a street-light LED across day-to-night transitions, and monitor live readings on a simulated IoT telemetry dashboard.",
  components: [
    { name: "ESP32 DevKit V1", spec: "3.3V logic, 12-bit ADC (GPIO34), digital output (GPIO23)" },
    { name: "Solderless Breadboard", spec: "30-column prototyping board with +3.3V and GND rails" },
    { name: "LDR (Photoresistor)", spec: "CdS light sensor (~100 kΩ dark to ~500 Ω bright sunlight)" },
    { name: "10 kΩ Resistor", spec: "Pull-down resistor (Brown-Black-Orange-Gold) for voltage divider" },
    { name: "Street Light LED", spec: "5mm warm-white/amber LED (polarized: Anode +, Cathode -)" },
    { name: "220 Ω Resistor", spec: "Current-limiting resistor (Red-Red-Brown-Gold) in series with LED" },
    { name: "Jumper Wires & USB Power", spec: "Male-to-male patch wires and 5V USB supply regulated to 3.3V" },
  ],
  theory: [
    "An LDR (Light Dependent Resistor) is a passive cadmium-sulfide photoresistor whose resistance decreases non-linearly as incident light intensity increases. In darkness its resistance can exceed 100 kΩ, whereas under bright sunlight it drops below 1 kΩ.",
    "Because a microcontroller ADC measures voltage rather than resistance directly, the LDR is paired with a fixed 10 kΩ pull-down resistor in a voltage divider powered from the ESP32's regulated 3.3V rail. The midpoint feeds ESP32 GPIO34 (ADC1_CH6, an input-only 12-bit analog channel safe to use alongside Wi-Fi).",
    "As ambient light brightens, R_LDR drops, causing Vout to rise toward 3.3V and the 12-bit ADC count (0–4095) to increase. As dusk falls, R_LDR rises sharply, pulling Vout and the ADC reading downward. When the ADC drops below the configured threshold (with optional hysteresis), the ESP32 drives GPIO23 HIGH through a 220 Ω current-limiting resistor to illuminate the street lamp.",
  ],
  voltageDividerExamples: [
    { label: "Pitch Dark (0%)", rLdr: "100 kΩ", vout: "0.30 V", adc: "372", lamp: "ON" },
    { label: "Evening Dusk (30%)", rLdr: "20.4 kΩ", vout: "1.09 V", adc: "1348", lamp: "ON" },
    { label: "Morning Light (72%)", rLdr: "2.2 kΩ", vout: "2.71 V", adc: "3360", lamp: "OFF" },
    { label: "Bright Noon (100%)", rLdr: "0.5 kΩ", vout: "3.14 V", adc: "3900", lamp: "OFF" },
  ],
};

export const TIME_PRESET_VALUES: Record<Exclude<TimePreset, "custom">, { label: string; intensity: number }> = {
  morning: { label: "Morning", intensity: 72 },
  afternoon: { label: "Afternoon", intensity: 95 },
  evening: { label: "Evening", intensity: 28 },
  night: { label: "Night", intensity: 8 },
};

export const DEFAULT_ARDUINO_SKETCH = `// LabVerse AI — ESP32 Smart Automatic Street Light
// Controlled Educational Simulation (parameters below are live-parsed)

const int LDR_PIN = 34;          // ESP32 ADC1 input (GPIO34)
const int LED_PIN = 23;          // Street-light LED output (GPIO23)
const int LIGHT_THRESHOLD = 2000; // Turn ON below this 12-bit ADC value
const int HYSTERESIS = 120;      // Dead-band to prevent dusk flicker
const int SAMPLE_INTERVAL_MS = 500;

bool streetLightOn = false;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
}

void loop() {
  int adcValue = analogRead(LDR_PIN);
  float vout = (adcValue / 4095.0) * 3.3;

  if (adcValue < LIGHT_THRESHOLD - (HYSTERESIS / 2)) {
    streetLightOn = true;
  } else if (adcValue > LIGHT_THRESHOLD + (HYSTERESIS / 2)) {
    streetLightOn = false;
  }

  digitalWrite(LED_PIN, streetLightOn ? HIGH : LOW);
  Serial.printf("ADC=%d | Vout=%.2fV | Lamp=%s\\n",
                adcValue, vout, streetLightOn ? "ON" : "OFF");
  delay(SAMPLE_INTERVAL_MS);
}
`;

export const guidanceSteps: GuidanceStep[] = [
  {
    id: "place-ldr",
    targetId: "iot-ldr",
    destinationId: "iot-breadboard",
    message: "Place the LDR photoresistor onto the breadboard across two separate columns.",
  },
  {
    id: "place-10k",
    targetId: "iot-resistor-10k",
    destinationId: "iot-breadboard",
    message: "Place the 10 kΩ pull-down resistor sharing one column with the LDR to form the voltage divider.",
  },
  {
    id: "wire-sensor-divider",
    targetId: "iot-3v3",
    destinationId: "iot-gpio34",
    message: "Wire ESP32 3V3 → LDR, the LDR/10kΩ junction → GPIO34 (D34), and the other end of 10kΩ → GND.",
  },
  {
    id: "place-220-and-led",
    targetId: "iot-resistor-220",
    destinationId: "iot-led",
    message: "Place the 220 Ω current-limiting resistor and the Street Light LED (anode + to cathode -) on the breadboard.",
  },
  {
    id: "wire-led-output",
    targetId: "iot-gpio23",
    destinationId: "iot-gnd",
    message: "Wire ESP32 GPIO23 (D23) → 220 Ω resistor → LED anode (+), and LED cathode (-) → GND.",
  },
  {
    id: "power-and-run",
    targetId: "iot-run",
    message: "Ensure ESP32 USB power is ON and click Run to start simulated firmware execution.",
  },
  {
    id: "test-day-night",
    targetId: "iot-light-slider",
    message: "Slide the ambient light control from Afternoon to Night and observe the ADC drop and street lamp turn ON.",
  },
  {
    id: "verify-experiment",
    targetId: "iot-verify",
    message: "Click Verify Circuit to confirm automatic day-to-night switching across all lighting levels.",
  },
];

export function computeCompletedStepIds(params: {
  components: PlacedIoTComponent[];
  evaluation: IoTCircuitEvaluation;
  usbPower: boolean;
  simulationRunning: boolean;
  lightTestedCount: number;
  verifiedPassed: boolean;
}): string[] {
  const done: string[] = [];
  const hasLdr = params.components.some((c) => c.type === "ldr");
  const has10k = params.components.some((c) => c.type === "resistor-10k");
  const has220 = params.components.some((c) => c.type === "resistor-220");
  const hasLed = params.components.some((c) => c.type === "led");

  if (hasLdr) done.push("place-ldr");
  if (has10k) done.push("place-10k");
  if (params.evaluation.sensorPathValid && !params.evaluation.hasPowerShort) {
    done.push("wire-sensor-divider");
  }
  if (has220 && hasLed) done.push("place-220-and-led");
  if (params.evaluation.ledPathValid && !params.evaluation.ledReversed && !params.evaluation.missing220Resistor) {
    done.push("wire-led-output");
  }
  if (params.usbPower && params.simulationRunning) {
    done.push("power-and-run");
  }
  if (params.lightTestedCount > 0 && params.evaluation.sensorPathValid) {
    done.push("test-day-night");
  }
  if (params.verifiedPassed) {
    done.push("verify-experiment");
  }

  return done;
}

/**
 * Creates the authoritative reference wiring for Experiment 01 on the ESP32 + breadboard.
 */
export function createExampleCircuit(): {
  components: PlacedIoTComponent[];
  wires: JumperWire[];
} {
  const components: PlacedIoTComponent[] = [
    { id: "cmp-ex-ldr", type: "ldr", holeA: "BB:6:e", holeB: "BB:10:e" },
    { id: "cmp-ex-10k", type: "resistor-10k", holeA: "BB:10:d", holeB: "BB:14:d" },
    { id: "cmp-ex-220", type: "resistor-220", holeA: "BB:19:e", holeB: "BB:23:e" },
    { id: "cmp-ex-led", type: "led", holeA: "BB:23:d", holeB: "BB:25:d", reversed: false },
  ];

  const wires: JumperWire[] = [
    // Power rails from ESP32 3V3 and GND
    { id: "w-ex-3v3-rail", from: "ESP:3V3", to: "BB:T+:4", color: "#dc2626" },
    { id: "w-ex-gnd-rail", from: "ESP:GND2", to: "BB:T-:4", color: "#1e293b" },
    // LDR divider: +3.3V -> LDR (col 6 -> col 10), junction (col 10) -> GPIO34, 10kΩ (col 14) -> GND
    { id: "w-ex-ldr-vcc", from: "BB:T+:6", to: "BB:6:a", color: "#dc2626" },
    { id: "w-ex-adc", from: "BB:10:a", to: "ESP:GPIO34", color: "#2563eb" },
    { id: "w-ex-10k-gnd", from: "BB:14:a", to: "BB:T-:14", color: "#1e293b" },
    // LED output: GPIO23 -> 220Ω (col 19 -> col 23) -> LED anode (col 23) -> LED cathode (col 25) -> GND
    { id: "w-ex-gpio23", from: "ESP:GPIO23", to: "BB:19:a", color: "#16a34a" },
    { id: "w-ex-led-gnd", from: "BB:25:a", to: "BB:T-:26", color: "#1e293b" },
  ];

  return { components, wires };
}

export interface IoTVivaQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const IOT_VIVA_QUESTIONS: IoTVivaQuestion[] = [
  {
    id: "iot-v1",
    question:
      "In the voltage divider (3.3V → LDR → GPIO34 → 10 kΩ → GND), how does the ESP32 ADC reading change when sunlight becomes brighter?",
    options: [
      "LDR resistance decreases, so Vout and the 12-bit ADC value increase.",
      "LDR resistance increases, so Vout and the ADC value drop to zero.",
      "Vout stays fixed at 1.65V regardless of ambient light.",
      "ADC value becomes negative under sunlight.",
    ],
    correctIndex: 0,
    explanation:
      "Bright light lowers R_LDR (~500 Ω), so Vout = 3.3 × 10000 / (R_LDR + 10000) rises toward 3.3V and ADC approaches 4095.",
  },
  {
    id: "iot-v2",
    question: "What is the maximum digital output count of the ESP32's 12-bit ADC?",
    options: ["255 (8-bit)", "1023 (10-bit)", "4095 (12-bit)", "65535 (16-bit)"],
    correctIndex: 2,
    explanation: "A 12-bit ADC produces 2^12 = 4096 discrete levels ranging from 0 to 4095.",
  },
  {
    id: "iot-v3",
    question: "Why is GPIO34 an ideal pin for reading the LDR sensor on an ESP32, and why shouldn't it drive the LED?",
    options: [
      "GPIO34 is connected to ADC1 (Wi-Fi compatible) and is input-only on ESP32.",
      "GPIO34 outputs 5V natively.",
      "GPIO34 is the only pin connected to GND.",
      "GPIO34 has a built-in 220 Ω resistor.",
    ],
    correctIndex: 0,
    explanation:
      "ESP32 GPIOs 34–39 are input-only ADC1 channels. They work reliably for analog sensing even when Wi-Fi is active, but cannot act as digital outputs.",
  },
  {
    id: "iot-v4",
    question: "Why must a 220 Ω resistor be placed in series with the street-light LED on GPIO23?",
    options: [
      "To convert analog voltage into a digital signal.",
      "To limit forward current and protect both the LED and the ESP32 GPIO driver.",
      "To invert the LED polarity automatically.",
      "To increase the ESP32 supply voltage from 3.3V to 5V.",
    ],
    correctIndex: 1,
    explanation:
      "Without a series current-limiting resistor (≈220 Ω), excess current can damage the LED junction or exceed the ESP32 GPIO pin's current limit.",
  },
  {
    id: "iot-v5",
    question: "What problem does adding hysteresis around the light threshold solve in a smart street light?",
    options: [
      "It doubles the ESP32 Wi-Fi range.",
      "It prevents rapid ON/OFF flickering during twilight or passing cloud shadows.",
      "It eliminates the need for the 10 kΩ pull-down resistor.",
      "It increases the LED forward voltage.",
    ],
    correctIndex: 1,
    explanation:
      "Hysteresis creates separate turn-ON (threshold - H/2) and turn-OFF (threshold + H/2) levels so small sensor fluctuations near dusk do not rapidly toggle the street lamp.",
  },
];

export function runIoTLocalInstructor(
  question: string,
  ctx: {
    evaluation: IoTCircuitEvaluation;
    codeConfig: ParsedCodeConfig;
    usbPower: boolean;
    simulationRunning: boolean;
    componentsCount: number;
    wiresCount: number;
  }
): string {
  const q = question.toLowerCase().trim();
  const { evaluation, codeConfig, usbPower, simulationRunning } = ctx;
  const r = evaluation.readings;
  const errors = evaluation.diagnostics.filter((d) => d.severity === "error");

  if (
    q.includes("check") ||
    q.includes("wrong") ||
    q.includes("error") ||
    q.includes("not glowing") ||
    q.includes("not working") ||
    q.includes("why") ||
    q.includes("debug")
  ) {
    if (!usbPower) {
      return "Your ESP32 USB power is currently OFF. Switch USB Power ON first so the 3.3V rail and GPIO23 can operate.";
    }
    if (errors.length > 0) {
      const list = errors
        .map((d) => `• ${d.message}${d.hint ? ` (${d.hint})` : ""}`)
        .join("\n");
      return `Live circuit diagnostics (${ctx.componentsCount} components, ${ctx.wiresCount} wires):\n${list}`;
    }
    if (!simulationRunning) {
      return "Your wiring looks electrically valid, but ESP32 simulation is paused. Click 'Run' in the Code & Serial panel or toolbar to activate automatic street-light control.";
    }
    return `Circuit is electrically valid! At ${r.lightIntensity}% light, R_LDR ≈ ${(
      r.ldrResistanceOhm / 1000
    ).toFixed(2)} kΩ, Vout = ${r.voutVolts.toFixed(2)} V, ADC = ${r.adcValue} (threshold ${
      codeConfig.threshold
    }), so the street-light LED is ${r.ledPhysicallyOn ? "ON" : "OFF"}. Slide the light control toward Night (< 35%) to watch it switch ON.`;
  }

  if (q.includes("divider") || q.includes("formula") || q.includes("voltage") || q.includes("adc")) {
    return `Voltage divider equation: Vout = 3.3 × 10000 / (R_LDR + 10000), and 12-bit ADC = round((Vout / 3.3) × 4095). Currently at ${r.lightIntensity}% light: R_LDR = ${(
      r.ldrResistanceOhm / 1000
    ).toFixed(2)} kΩ → Vout = ${r.voutVolts.toFixed(2)} V → ADC = ${r.adcValue}.`;
  }

  if (q.includes("pin") || q.includes("esp32") || q.includes("gpio") || q.includes("wire")) {
    return `Reference ESP32 wiring: 3V3 → LDR → GPIO${codeConfig.sensorPin} (D${codeConfig.sensorPin}), same junction → 10 kΩ → GND; GPIO${codeConfig.ledPin} (D${codeConfig.ledPin}) → 220 Ω → LED Anode (+), LED Cathode (-) → GND.`;
  }

  if (q.includes("hysteresis") || q.includes("threshold") || q.includes("flicker")) {
    return `With Threshold = ${codeConfig.threshold} and Hysteresis = ${codeConfig.hysteresis}, the street lamp turns ON when ADC < ${
      codeConfig.threshold - Math.floor(codeConfig.hysteresis / 2)
    } and turns OFF when ADC > ${
      codeConfig.threshold + Math.floor(codeConfig.hysteresis / 2)
    }. This dead-band stops dusk flicker.`;
  }

  if (q.includes("polarity") || q.includes("led") || q.includes("220")) {
    return "An LED is polarized: connect the longer Anode (+) leg toward GPIO23 (through the 220 Ω current-limiting resistor) and the flat-edge Cathode (-) leg to GND. If reversed, select the LED and click 'Flip Polarity'.";
  }

  return `I'm your IoT Lab Instructor for Experiment 01 (Smart Automatic Street Light). Ask me to check your circuit, explain the LDR voltage divider formula, clarify ESP32 GPIO34/GPIO23 wiring, or explain threshold hysteresis.`;
}
