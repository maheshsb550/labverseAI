export { Simulator } from "./Simulator";

export type {
  LogicValue,
  Diagnostic,
  TruthRow,
  SimulatorState,
  SimulatorHandle,
  SimulatorProps,
  ICType,
  PlacedIC,
  Wire,
  ICDefinition,
  ICPinDef,
  ICGateDef,
  TerminalDef,
  CircuitEvaluation,
} from "./types";

export { IC_LIBRARY, SUPPORTED_IC_TYPES, getICDefinition, getPinDefinition } from "./engine/icLibrary";
export { evaluateCircuit } from "./engine/circuitEngine";
export {
  EXPERIMENT_1A_EXPECTED,
  EXPERIMENT_1A_REQUIRED_ICS,
  createDemoCircuit,
  verifyExperiment1A,
} from "./engine/experiment1A";
