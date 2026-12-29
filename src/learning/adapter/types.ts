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
}
