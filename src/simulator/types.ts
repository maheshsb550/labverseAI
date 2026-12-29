// Mandatory Integration Contract for LabVerse AI Simulator (DDCO Experiment 1A)
// Do not alter exported contract interfaces without coordinating with Member 2.

export type LogicValue = 0 | 1 | "X" | "Z";

export interface Diagnostic {
  code: string;
  severity: "info" | "warning" | "error";
  message: string;
  hint?: string;
  terminalIds?: string[];
}

export interface TruthRow {
  inputs: [number, number, number, number];
  expected: number;
  observed: LogicValue;
  correct: boolean;
}

export interface SimulatorState {
  power: boolean;
  inputs: number[];
  outputs: LogicValue[];
  ics: {
    id: string;
    type: string;
    slot: number;
  }[];
  wires: {
    id: string;
    from: string;
    to: string;
    color: string;
  }[];
  diagnostics: Diagnostic[];
  truthTable: TruthRow[];
  isCorrect: boolean;
}

export interface SimulatorHandle {
  reset(): void;
  verify(): SimulatorState;
  loadDemo(): void;
  undo(): void;
  redo(): void;
  setInput(index: number, value: 0 | 1): void;
  setPower(on: boolean): void;
  highlightTerminals(ids: string[]): void;
  clearHighlights(): void;
}

export interface SimulatorProps {
  onStateChange?: (state: SimulatorState) => void;
  mode?: "guided" | "practice";
  embedded?: boolean;
}

// --- Internal / Extended Simulator Types ---

export type ICType = "7404" | "7408" | "7432";

export interface PlacedIC {
  id: string;
  type: ICType;
  slot: number; // 1-based physical slot (1..4)
}

export interface Wire {
  id: string;
  from: string;
  to: string;
  color: string;
}

export type PinRole = "input" | "output" | "vcc" | "gnd";

export interface ICPinDef {
  pin: number; // 1..14
  name: string;
  role: PinRole;
  gateIndex?: number;
  description: string;
}

export interface ICGateDef {
  index: number;
  op: "NOT" | "AND" | "OR";
  inputs: number[];
  output: number;
}

export interface ICDefinition {
  type: ICType;
  name: string;
  shortName: string;
  family: string;
  pinCount: 14;
  description: string;
  vccPin: 14;
  gndPin: 7;
  pins: Record<number, ICPinDef>;
  gates: ICGateDef[];
}

export type TerminalKind = "input" | "output" | "ic-pin" | "vcc" | "gnd";

export interface TerminalDef {
  id: string;
  kind: TerminalKind;
  x: number;
  y: number;
  label: string;
  slot?: number;
  pin?: number;
  index?: number; // 0-based index for inputs/outputs
  collarColor: "green" | "red" | "black";
  isUnused16Pin?: boolean;
}

export interface SlotBounds {
  slot: number;
  x: number;
  y: number;
  width: number;
  height: number;
  socketX: number;
  socketY: number;
  socketWidth: number;
  socketHeight: number;
}

export interface ICPowerStatus {
  icId: string;
  slot: number;
  type: ICType;
  powered: boolean;
  hasVcc: boolean;
  hasGnd: boolean;
  reversedPower: boolean;
}

export interface CircuitEvaluation {
  outputs: LogicValue[];
  terminalValues: Record<string, LogicValue>;
  icPowerStatus: Record<string, ICPowerStatus>;
  diagnostics: Diagnostic[];
  hasElectricalFault: boolean;
  hasPowerShort: boolean;
  hasSignalConflict: boolean;
  hasOscillation: boolean;
}

export interface WireColorOption {
  name: string;
  hex: string;
}
