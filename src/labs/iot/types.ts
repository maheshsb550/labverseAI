export interface LabProps {
  onBack?: () => void;
  mode?: "guided" | "practice";
  onLabStateChange?: (state: Record<string, unknown>) => void;
  labBuddyEnabled?: boolean;
  onToggleLabBuddy?: () => void;
}

export interface GuidanceStep {
  id: string;
  targetId: string;
  message: string;
  destinationId?: string;
}

export type IoTComponentType = "ldr" | "resistor-10k" | "resistor-220" | "led";

export type BreadboardSide = "top" | "bottom";

export interface PlacedIoTComponent {
  id: string;
  type: IoTComponentType;
  /** Primary terminal hole on breadboard (e.g. "BB:8:e"). For LED: anode when !reversed. */
  holeA: string;
  /** Secondary terminal hole on breadboard (e.g. "BB:12:e"). For LED: cathode when !reversed. */
  holeB: string;
  /** For LED only: when true, anode is holeB and cathode is holeA (reversed polarity). */
  reversed?: boolean;
}

export interface JumperWire {
  id: string;
  from: string;
  to: string;
  color: string;
}

export type TerminalKind = "esp32" | "bb-strip" | "bb-rail";

export interface IoTTerminalDef {
  id: string;
  kind: TerminalKind;
  x: number;
  y: number;
  label: string;
  shortLabel: string;
  /** Internal electrical bus/strip group ID (breadboard columns & rails share continuity) */
  stripId: string;
  /** Optional ESP32 GPIO number */
  gpio?: number;
  /** Optional data-guide-id attribute for LabBuddy compatibility */
  guideId?: string;
  pinRole?: "power" | "gnd" | "adc" | "gpio" | "control" | "strip" | "rail-pos" | "rail-neg";
}

export interface IoTDiagnostic {
  code:
    | "MISSING_POWER"
    | "POWER_SHORT"
    | "MISSING_SENSOR"
    | "MISSING_10K_RESISTOR"
    | "MISSING_POWER_3V3"
    | "MISSING_GND_DIVIDER"
    | "MISSING_SENSOR_CONNECTION"
    | "INCORRECT_SENSOR_GPIO"
    | "MISSING_LED"
    | "MISSING_220_RESISTOR"
    | "REVERSED_LED_POLARITY"
    | "MISSING_LED_GND"
    | "INCORRECT_LED_GPIO"
    | "DISCONNECTED_LED"
    | "DISCONNECTED_WIRE"
    | "SIMULATION_STOPPED"
    | "CIRCUIT_VERIFIED";
  severity: "info" | "warning" | "error";
  message: string;
  hint?: string;
  terminalIds?: string[];
}

export interface ParsedCodeConfig {
  sensorPin: number;
  ledPin: number;
  threshold: number;
  hysteresis: number;
  intervalMs: number;
  parseWarnings: string[];
}

export interface IoTReadings {
  lightIntensity: number; // 0..100 %
  luxEstimate: number; // educational lux estimate
  ldrResistanceOhm: number;
  voutVolts: number; // 0..3.3 V
  adcValue: number; // 0..4095 (12-bit)
  threshold: number;
  hysteresis: number;
  ledCommandOn: boolean;
  ledPhysicallyOn: boolean;
  sensorValid: boolean;
  ledCircuitValid: boolean;
}

export interface IoTCircuitEvaluation {
  readings: IoTReadings;
  diagnostics: IoTDiagnostic[];
  hasErrors: boolean;
  hasPowerShort: boolean;
  sensorPathValid: boolean;
  ledPathValid: boolean;
  ledReversed: boolean;
  missing220Resistor: boolean;
  terminalEnergized: Record<string, "3v3" | "gnd" | "signal-hi" | "signal-lo" | "adc" | "off">;
}

export interface VerificationPoint {
  label: string;
  lightIntensity: number;
  expectedLedOn: boolean;
  observedAdc: number;
  observedVoltage: number;
  observedLedOn: boolean;
  passed: boolean;
}

export interface IoTVerificationResult {
  passed: boolean;
  points: VerificationPoint[];
  diagnostics: IoTDiagnostic[];
}

export interface TelemetrySample {
  timestamp: string;
  lightIntensity: number;
  adc: number;
  voltage: number;
  threshold: number;
  ledOn: boolean;
}

export interface SerialLogEntry {
  id: string;
  time: string;
  text: string;
  level: "info" | "warn" | "error" | "ok";
}

export interface ObservationRow {
  id: string;
  condition: string;
  lightIntensity: number;
  ldrResistanceKOhm: number;
  voltageV: number;
  adcValue: number;
  ledStatus: "ON" | "OFF";
}

export interface WireColorChoice {
  name: string;
  hex: string;
}

export type TimePreset = "morning" | "afternoon" | "evening" | "night" | "custom";
