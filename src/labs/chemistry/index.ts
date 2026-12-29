export { ChemistryLab } from "./ChemistryLab";
export { guidanceSteps, CHEMISTRY_EXPERIMENT, PRACTICE_PRESETS, VIVA_QUESTIONS } from "./data/experimentData";
export {
  calculateTitrationState,
  calculateAcidConcentration,
  calculatePercentageError,
  generateTheoreticalTitrationCurve,
  analyzeConcordantReadings,
  computeConservedTransfer,
  STANDARD_NAOH_MOLARITY,
  DEFAULT_HCL_MOLARITY,
  DEFAULT_HCL_VOLUME_ML,
  BURETTE_CAPACITY_ML,
  DROP_VOLUME_ML,
} from "./engine/chemistryEngine";
export {
  useChemistryStore,
  buildExternalLabState,
  computeCompletedStepIds,
  computeCurrentStepId,
  getBuretteReadingMl,
  getCalculationState,
} from "./store/useChemistryStore";
export type {
  LabProps,
  LabMode,
  GuidanceStep,
  ApparatusId,
  StopcockState,
  ChemistryDiagnostic,
  ChemicalCalculationState,
  TitrationTrial,
  ConcordanceSummary,
  ChemistryLabExternalState,
} from "./types";
