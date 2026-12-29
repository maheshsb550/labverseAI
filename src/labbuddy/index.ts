export { LabBuddy } from "./LabBuddy";

export type {
  GuidanceStep,
  LabBuddyProps,
  DdcoSimulatorStateLike,
  LabConnection,
  PlacedLabComponent,
  LabDiagnostic,
  NormalizedLabState,
  TargetRect,
  ResolvedTarget,
  TargetResolver,
  TargetResolverContext,
  CharacterAction,
  FacingDirection,
  GuidanceEvaluation,
} from "./types";

export {
  ddcoGuidanceSteps,
  adaptDdcoSimulatorState,
  resolveDdcoLogicalId,
  areDdcoTerminalsConnected,
  getInstalledIcSlot,
  getNextAvailableIcSlot,
  type DdcoAdapterExtras,
} from "./adapters/ddcoAdapter";

export {
  iotGuidanceSteps,
  chemistryGuidanceSteps,
} from "./presets/multiSubjectPresets";

export {
  resolveDdcoTarget,
  createDdcoTargetResolver,
  DDCO_REQUIRED_GUIDE_IDS,
  readDdcoSelectedTrayIcFromDom,
} from "./resolvers/ddcoTargetResolver";

export {
  resolveGenericTarget,
  toTargetRect,
} from "./resolvers/targetResolver";

export {
  evaluateGuidance,
  normalizeLabState,
  isStepComplete,
  hasEquivalentConnection,
  getDefaultStepsForSubject,
} from "./engine/guidanceEngine";

export {
  CHARACTER_WIDTH,
  CHARACTER_HEIGHT,
  computeOptimalStandingPosition,
  computePointingAngleDeg,
  getShoulderScreenPosition,
  stepSmoothMovement,
} from "./movement/positioning";
