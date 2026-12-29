import type React from "react";

/**
 * Mandatory Integration Contract — GuidanceStep
 */
export interface GuidanceStep {
  id: string;
  targetId: string;
  message: string;
  destinationId?: string;
}

/**
 * Mandatory Integration Contract — LabBuddyProps
 */
export interface LabBuddyProps {
  subjectId: "ddco" | "iot" | "chemistry";
  mode: "guided" | "practice";
  labState: Record<string, unknown>;
  steps?: GuidanceStep[];
  enabled?: boolean;
  /** Optional custom target resolver override for host laboratories */
  targetResolver?: TargetResolver;
  /** Optional React ref registry mapping targetId -> element ref */
  guideRefs?: Record<string, React.RefObject<Element | null>>;
  /** Optional bounding container ref (defaults to viewport positioning) */
  containerRef?: React.RefObject<HTMLElement | null>;
  /** Optional callback fired whenever active guidance step changes */
  onStepChange?: (step: GuidanceStep | null, stepIndex: number) => void;
}

export interface LabConnection {
  id?: string;
  from: string;
  to: string;
  color?: string;
}

export interface PlacedLabComponent {
  id?: string;
  type: string;
  slot?: number | string;
}

export interface LabDiagnostic {
  code: string;
  severity: "info" | "warning" | "error";
  message: string;
  hint?: string;
  terminalIds?: string[];
}

export interface NormalizedLabState {
  completedStepIds: string[];
  selectedComponent: string | null;
  activeTerminal: string | null;
  connections: LabConnection[];
  placedComponents: PlacedLabComponent[];
  diagnostics: LabDiagnostic[];
  readings: Record<string, unknown> | unknown[];
  power: boolean | null;
  isVerified: boolean;
  isComplete: boolean;
  raw: Record<string, unknown>;
}

export interface TargetRect {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
  centerX: number;
  centerY: number;
}

export interface ResolvedTarget {
  id: string;
  resolvedSelectorId: string;
  rect: TargetRect;
  element?: Element | null;
  kind?: "terminal" | "socket" | "tray" | "control" | "apparatus" | "generic";
}

export type TargetResolverContext = {
  labState: NormalizedLabState;
  guideRefs?: Record<string, React.RefObject<Element | null>>;
  rootElement?: ParentNode;
};

export type TargetResolver = (
  targetId: string,
  context: TargetResolverContext
) => ResolvedTarget | null;

export type CharacterAction =
  | "idle"
  | "walking"
  | "waving"
  | "pointing"
  | "speaking"
  | "thinking"
  | "head-shake"
  | "thumbs-up"
  | "celebrating";

export type FacingDirection = "left" | "right";

/**
 * Structural DDCO SimulatorState input interface matching `src/simulator/types.ts`
 * so `adaptDdcoSimulatorState` accepts `SimulatorState` directly without tight coupling.
 */
export interface DdcoSimulatorStateLike {
  power: boolean;
  inputs: number[];
  outputs: Array<0 | 1 | "X" | "Z">;
  ics: Array<{ id: string; type: string; slot: number }>;
  wires: Array<{ id: string; from: string; to: string; color: string }>;
  diagnostics: LabDiagnostic[];
  truthTable: Array<{
    inputs: [number, number, number, number] | number[];
    expected: number;
    observed: 0 | 1 | "X" | "Z";
    correct: boolean;
  }>;
  isCorrect: boolean;
}

export interface GuidanceEvaluation {
  activeStep: GuidanceStep | null;
  activeStepIndex: number;
  totalSteps: number;
  completedCount: number;
  completedStepIds: string[];
  /** Primary target LabBuddy should walk to and point at right now */
  focusTargetId: string | null;
  /** Optional source terminal/component for dotted curve highlight */
  highlightSourceId: string | null;
  /** Optional destination terminal/component for dotted curve highlight */
  highlightDestinationId: string | null;
  /** Current speech bubble message (adapts to sub-phase, mistakes, or completion) */
  bubbleMessage: string;
  /** Bubble tone / badge kind */
  bubbleTone: "guide" | "action" | "mistake" | "success" | "complete";
  /** Active mistake diagnostic if student made an error */
  activeMistake: LabDiagnostic | null;
  /** Whether the entire guided sequence is verified & complete */
  allStepsComplete: boolean;
}
