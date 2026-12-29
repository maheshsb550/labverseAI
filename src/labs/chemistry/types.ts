export type LabMode = "guided" | "practice";

export interface LabProps {
  onBack?: () => void;
  mode?: LabMode;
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

export type ApparatusId =
  | "stand"
  | "burette"
  | "burette-clamp"
  | "stopcock"
  | "flask"
  | "pipette"
  | "pipette-filler"
  | "beaker-hcl"
  | "beaker-naoh"
  | "cylinder"
  | "dropper"
  | "tile"
  | "water"
  | "hcl"
  | "naoh"
  | "indicator";

export type StopcockState = "closed" | "dropwise" | "slow" | "fast";

export type ChemicalSolution = "none" | "hcl" | "naoh" | "water" | "mixed";

export type DiagnosticSeverity = "error" | "warning" | "info" | "success";

export type MistakeCode =
  | "WRONG_SOLUTION"
  | "WRONG_APPARATUS"
  | "MISSING_INDICATOR"
  | "FLASK_MISPLACED"
  | "EXCESS_INDICATOR"
  | "STOPCOCK_LEFT_OPEN"
  | "PREMATURE_RECORDING"
  | "OVERSHOT_ENDPOINT"
  | "INCORRECT_VOLUME_TRANSFER"
  | "INCORRECT_CALCULATION";

export interface ChemistryDiagnostic {
  id: string;
  code: MistakeCode | "ENDPOINT_REACHED" | "CONCORDANT_ACHIEVED" | "INFO";
  severity: DiagnosticSeverity;
  title: string;
  message: string;
  tip: string;
  timestamp: number;
}

export interface ChemicalCalculationState {
  /** Initial moles of HCl in the conical flask (mol) */
  initialMolesHCl: number;
  /** Moles of NaOH added to the conical flask (mol) */
  addedMolesNaOH: number;
  /** Remaining moles of HCl (> 0 if acidic, 0 otherwise) */
  remainingMolesHCl: number;
  /** Excess moles of NaOH (> 0 if basic, 0 otherwise) */
  excessMolesNaOH: number;
  /** Total liquid volume in the conical flask (mL) */
  totalVolumeMl: number;
  /** Idealized pH at 25°C (Kw = 1e-14) */
  pH: number;
  /** Exact chemical equivalence volume of NaOH (mL) */
  equivalenceVolumeMl: number;
  /** Volume of NaOH added minus equivalence volume (mL) */
  volumeDeltaFromEquivalenceMl: number;
  /** Whether exact chemical equivalence has been reached or passed */
  atOrPastEquivalence: boolean;
  /** Fraction of phenolphthalein in pink In2- form (0..1) */
  phenolphthaleinPinkFraction: number;
  /** Bulk colour phase based on calculated pH and indicator presence */
  colourPhase: "colourless" | "faint-pink" | "medium-pink" | "dark-pink";
  /** Calculated visual alpha (0..1) for flask liquid pink tint */
  pinkOpacity: number;
  /** Whether the indicator endpoint (persistent pink) is reached */
  isEndpointReached: boolean;
  /** Whether the endpoint is significantly overshot */
  isOvershot: boolean;
  /** Whether burette has enough solution and acid is present */
  hasValidReactants: boolean;
}

export interface TitrationCurvePoint {
  volumeMl: number;
  pH: number;
}

export interface TitrationTrial {
  trialNumber: number;
  initialReadingMl: number;
  finalReadingMl: number;
  volumeConsumedMl: number;
  acidVolumeMl: number;
  naohMolarity: number;
  calculatedConcentrationM: number;
  endpointPH: number;
  colourPhase: ChemicalCalculationState["colourPhase"];
  wasOvershot: boolean;
  indicatorDrops: number;
  timestamp: string;
}

export interface ConcordanceSummary {
  concordantTrialNumbers: number[];
  meanVolumeMl: number | null;
  meanConcentrationM: number | null;
  toleranceMl: number;
  hasConcordantPair: boolean;
}

export interface PracticePreset {
  id: string;
  label: string;
  description: string;
  hiddenHClMolarity: number;
  expectedEquivalenceMl: number;
  difficulty: "Standard" | "Moderate" | "Challenging";
}

export interface VivaQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  concept: string;
}

export interface PourAnimation {
  id: string;
  from: ApparatusId;
  to: ApparatusId;
  solution: ChemicalSolution;
  startedAt: number;
  durationMs: number;
}

export interface FallingDrop {
  id: number;
  progress: number; // 0 (burette tip) to 1 (liquid surface)
  volumeMl: number;
  isIndicator?: boolean;
}

export interface ChemistryLabReadingsPayload {
  initialReadingMl: number;
  currentReadingMl: number;
  finalReadingMl: number | null;
  naohConsumedMl: number;
  acidVolumeMl: number;
  currentPH: number;
  trialNumber: number;
  trials: TitrationTrial[];
  concordantVolumeMl: number | null;
  calculatedConcentrationM: number | null;
  percentageError: number | null;
}

export interface ChemistryLabExternalState extends Record<string, unknown> {
  subjectId: "chemistry";
  experimentId: "acid-base-titration";
  mode: LabMode;
  currentStep: string;
  completedStepIds: string[];
  selectedComponent: ApparatusId | null;
  diagnostics: ChemistryDiagnostic[];
  readings: ChemistryLabReadingsPayload;
  isComplete: boolean;
}
