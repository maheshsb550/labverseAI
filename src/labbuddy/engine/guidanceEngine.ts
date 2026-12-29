import {
  adaptDdcoSimulatorState,
  areDdcoTerminalsConnected,
  ddcoGuidanceSteps,
  resolveDdcoLogicalId,
} from "../adapters/ddcoAdapter";
import {
  chemistryGuidanceSteps,
  iotGuidanceSteps,
} from "../presets/multiSubjectPresets";
import type {
  DdcoSimulatorStateLike,
  GuidanceEvaluation,
  GuidanceStep,
  LabConnection,
  LabDiagnostic,
  NormalizedLabState,
  PlacedLabComponent,
} from "../types";

/**
 * Checks whether a raw `labState` object looks like an unadapted DDCO `SimulatorState`
 * (containing `ics` and `wires` arrays rather than `completedStepIds` / `connections`),
 * and transparently adapts it so callers can pass either raw or pre-adapted state.
 */
export function normalizeLabState(
  subjectId: "ddco" | "iot" | "chemistry",
  rawState: Record<string, unknown> | null | undefined
): NormalizedLabState {
  const safeRaw = rawState ?? {};

  const looksLikeRawDdcoState =
    subjectId === "ddco" &&
    !Array.isArray(safeRaw.completedStepIds) &&
    (Array.isArray(safeRaw.ics) || Array.isArray(safeRaw.wires));

  const source: Record<string, unknown> = looksLikeRawDdcoState
    ? {
        ...safeRaw,
        ...adaptDdcoSimulatorState(safeRaw as unknown as DdcoSimulatorStateLike, {
          pendingIcType:
            typeof safeRaw.selectedComponent === "string"
              ? safeRaw.selectedComponent
              : typeof safeRaw.pendingIcType === "string"
              ? safeRaw.pendingIcType
              : null,
          activeWireStart:
            typeof safeRaw.activeTerminal === "string"
              ? safeRaw.activeTerminal
              : typeof safeRaw.activeWireStart === "string"
              ? safeRaw.activeWireStart
              : null,
          inputChangedCount:
            typeof safeRaw.inputChangedCount === "number"
              ? safeRaw.inputChangedCount
              : undefined,
          recordedObservationsCount:
            typeof safeRaw.recordedObservationsCount === "number"
              ? safeRaw.recordedObservationsCount
              : undefined,
          vivaCompleted:
            typeof safeRaw.vivaCompleted === "boolean"
              ? safeRaw.vivaCompleted
              : undefined,
        }),
      }
    : safeRaw;

  const completedStepIds = Array.isArray(source.completedStepIds)
    ? source.completedStepIds.filter((id): id is string => typeof id === "string")
    : [];

  const selectedComponent =
    typeof source.selectedComponent === "string" && source.selectedComponent.length > 0
      ? source.selectedComponent
      : typeof source.pendingIcType === "string" && source.pendingIcType.length > 0
      ? source.pendingIcType
      : null;

  const activeTerminal =
    typeof source.activeTerminal === "string" && source.activeTerminal.length > 0
      ? source.activeTerminal
      : typeof source.activeWireStart === "string" && source.activeWireStart.length > 0
      ? source.activeWireStart
      : null;

  const rawConnections = Array.isArray(source.connections)
    ? source.connections
    : Array.isArray(source.wires)
    ? source.wires
    : [];

  const connections: LabConnection[] = rawConnections
    .filter(
      (c): c is Record<string, unknown> =>
        Boolean(c) &&
        typeof c === "object" &&
        typeof (c as Record<string, unknown>).from === "string" &&
        typeof (c as Record<string, unknown>).to === "string"
    )
    .map((c) => ({
      id: typeof c.id === "string" ? c.id : undefined,
      from: String(c.from),
      to: String(c.to),
      color: typeof c.color === "string" ? c.color : undefined,
    }));

  const rawComponents = Array.isArray(source.placedComponents)
    ? source.placedComponents
    : Array.isArray(source.ics)
    ? source.ics
    : Array.isArray(source.apparatus)
    ? source.apparatus
    : [];

  const placedComponents: PlacedLabComponent[] = rawComponents
    .filter(
      (p): p is Record<string, unknown> =>
        Boolean(p) &&
        typeof p === "object" &&
        (typeof (p as Record<string, unknown>).type === "string" ||
          typeof (p as Record<string, unknown>).id === "string")
    )
    .map((p) => ({
      id: typeof p.id === "string" ? p.id : undefined,
      type: typeof p.type === "string" ? p.type : String(p.id),
      slot:
        typeof p.slot === "number" || typeof p.slot === "string"
          ? p.slot
          : undefined,
    }));

  const rawDiagnostics = Array.isArray(source.diagnostics) ? source.diagnostics : [];
  const diagnostics: LabDiagnostic[] = rawDiagnostics
    .filter(
      (d): d is Record<string, unknown> =>
        Boolean(d) &&
        typeof d === "object" &&
        typeof (d as Record<string, unknown>).message === "string"
    )
    .map((d) => ({
      code: typeof d.code === "string" ? d.code : "DIAGNOSTIC",
      severity:
        d.severity === "error" || d.severity === "warning" || d.severity === "info"
          ? d.severity
          : "warning",
      message: String(d.message),
      hint: typeof d.hint === "string" ? d.hint : undefined,
      terminalIds: Array.isArray(d.terminalIds)
        ? d.terminalIds.filter((t): t is string => typeof t === "string")
        : undefined,
    }));

  const readings =
    source.readings && typeof source.readings === "object"
      ? (source.readings as Record<string, unknown> | unknown[])
      : {};

  const power = typeof source.power === "boolean" ? source.power : null;
  const isVerified = Boolean(source.isVerified ?? source.isCorrect);
  const isComplete = Boolean(source.isComplete);

  return {
    completedStepIds,
    selectedComponent,
    activeTerminal,
    connections,
    placedComponents,
    diagnostics,
    readings,
    power,
    isVerified,
    isComplete,
    raw: safeRaw,
  };
}

/**
 * Returns default guidance steps for a subject when `props.steps` is not supplied.
 */
export function getDefaultStepsForSubject(
  subjectId: "ddco" | "iot" | "chemistry"
): GuidanceStep[] {
  switch (subjectId) {
    case "ddco":
      return ddcoGuidanceSteps;
    case "iot":
      return iotGuidanceSteps;
    case "chemistry":
      return chemistryGuidanceSteps;
    default:
      return ddcoGuidanceSteps;
  }
}

/**
 * Resolves logical IDs for the active subject (for DDCO, dynamically maps IC types
 * to actual installed socket slots; for other subjects, returns the ID directly).
 */
export function resolveStepEndpointId(
  subjectId: "ddco" | "iot" | "chemistry",
  endpointId: string,
  state: NormalizedLabState
): string {
  if (subjectId === "ddco") {
    return resolveDdcoLogicalId(endpointId, state.placedComponents);
  }
  return endpointId;
}

/**
 * Determines whether two terminals/endpoints are connected in `state.connections`,
 * always supporting bidirectional / reverse-order wiring (`A -> B` or `B -> A`)
 * as well as transitive net/bus equivalence.
 */
export function hasEquivalentConnection(
  subjectId: "ddco" | "iot" | "chemistry",
  sourceId: string,
  destinationId: string,
  state: NormalizedLabState
): boolean {
  const a = resolveStepEndpointId(subjectId, sourceId, state);
  const b = resolveStepEndpointId(subjectId, destinationId, state);

  // Direct bidirectional match
  const direct = state.connections.some(
    (c) => (c.from === a && c.to === b) || (c.from === b && c.to === a)
  );
  if (direct) return true;

  if (subjectId === "ddco") {
    return areDdcoTerminalsConnected(a, b, state.connections);
  }

  // Generic undirected graph reachability for multi-subject breadboards/labs
  const adj = new Map<string, Set<string>>();
  for (const c of state.connections) {
    if (!adj.has(c.from)) adj.set(c.from, new Set());
    if (!adj.has(c.to)) adj.set(c.to, new Set());
    adj.get(c.from)!.add(c.to);
    adj.get(c.to)!.add(c.from);
  }
  const visited = new Set<string>([a]);
  const queue = [a];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === b) return true;
    for (const nxt of adj.get(cur) ?? []) {
      if (!visited.has(nxt)) {
        visited.add(nxt);
        queue.push(nxt);
      }
    }
  }
  return false;
}

/**
 * Extracts component token if a step's `targetId` represents picking up a tray item
 * (e.g. `ic-tray-7404` -> `"7404"`, `iot-tray-esp32` -> `"esp32"`).
 */
function inferTrayComponentToken(targetId: string): string | null {
  const icMatch = /^ic-tray-(7404|7408|7432)$/.exec(targetId);
  if (icMatch) return icMatch[1];
  const trayMatch = /^(?:[a-z]+-)?tray-([a-z0-9_-]+)$/i.exec(targetId);
  if (trayMatch) return trayMatch[1];
  return null;
}

/**
 * Evaluates whether an individual `GuidanceStep` is confirmed complete by actual `labState`.
 * Never marks a step complete on a timer — requires underlying laboratory evidence!
 */
export function isStepComplete(
  subjectId: "ddco" | "iot" | "chemistry",
  step: GuidanceStep,
  state: NormalizedLabState
): boolean {
  if (state.completedStepIds.includes(step.id)) {
    return true;
  }

  // Tray component placement step (e.g. ic-tray-7404 -> ic-socket-7404, iot-tray-ldr -> iot-board-ldr-slot)
  const trayToken = inferTrayComponentToken(step.targetId);
  if (trayToken) {
    const tokenLower = trayToken.toLowerCase();
    return state.placedComponents.some(
      (p) =>
        p.type.toLowerCase() === tokenLower ||
        (p.id && p.id.toLowerCase().includes(tokenLower))
    );
  }

  // Connection step (source -> destination): only treat as wire connection if target is not a UI switch/tab
  if (
    step.destinationId &&
    !step.targetId.includes("switch") &&
    !step.targetId.includes("bottle") &&
    !step.targetId.includes("pipette") &&
    !step.targetId.includes("dropper") &&
    !step.targetId.includes("flask") &&
    !step.targetId.includes("stand")
  ) {
    return hasEquivalentConnection(
      subjectId,
      step.targetId,
      step.destinationId,
      state
    );
  }

  return false;
}

/**
 * Pure, state-aware multi-subject guidance evaluator.
 * - Skips already-completed steps automatically.
 * - Regresses immediately if a previously completed step is undone or broken.
 * - Dynamically switches between source & destination sub-targets when a component
 *   or wire start terminal is selected (including reverse-order terminal selection!).
 * - Surfaces friendly mistake coaching whenever actionable laboratory diagnostics appear.
 */
export function evaluateGuidance(
  subjectId: "ddco" | "iot" | "chemistry",
  steps: ReadonlyArray<GuidanceStep>,
  rawLabState: Record<string, unknown> | null | undefined
): GuidanceEvaluation {
  const state = normalizeLabState(subjectId, rawLabState);
  const totalSteps = steps.length;

  const completedStepIds: string[] = [];
  let firstIncompleteIndex = -1;

  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (isStepComplete(subjectId, s, state)) {
      completedStepIds.push(s.id);
    } else if (firstIncompleteIndex === -1) {
      firstIncompleteIndex = i;
    }
  }

  // Check for actionable mistake diagnostics (errors or targeted warnings)
  const actionableMistake =
    state.diagnostics.find((d) => d.severity === "error") ??
    state.diagnostics.find(
      (d) =>
        d.severity === "warning" &&
        d.code !== "DISCONNECTED_INPUT" &&
        d.code !== "MISSING_LED_CONNECTION" &&
        d.code !== "MISSING_IC"
    ) ??
    null;

  if (actionableMistake) {
    const activeIdx = firstIncompleteIndex === -1 ? Math.max(0, totalSteps - 1) : firstIncompleteIndex;
    const activeStep = steps[activeIdx] ?? null;
    const mistakeTarget =
      actionableMistake.terminalIds && actionableMistake.terminalIds.length > 0
        ? resolveStepEndpointId(subjectId, actionableMistake.terminalIds[0], state)
        : activeStep
        ? resolveStepEndpointId(subjectId, activeStep.targetId, state)
        : null;

    const mistakeDest =
      actionableMistake.terminalIds && actionableMistake.terminalIds.length > 1
        ? resolveStepEndpointId(subjectId, actionableMistake.terminalIds[1], state)
        : null;

    const friendlyText = actionableMistake.hint
      ? `${actionableMistake.message} ${actionableMistake.hint}`
      : actionableMistake.message;

    return {
      activeStep,
      activeStepIndex: activeIdx,
      totalSteps,
      completedCount: completedStepIds.length,
      completedStepIds,
      focusTargetId: mistakeTarget,
      highlightSourceId: mistakeTarget,
      highlightDestinationId: mistakeDest,
      bubbleMessage: friendlyText,
      bubbleTone: "mistake",
      activeMistake: actionableMistake,
      allStepsComplete: false,
    };
  }

  // All steps complete AND underlying laboratory has no errors
  const allStepsComplete =
    totalSteps > 0 &&
    firstIncompleteIndex === -1 &&
    (state.isComplete || completedStepIds.length === totalSteps);

  if (allStepsComplete) {
    const lastStep = steps[totalSteps - 1] ?? null;
    const finalTarget = lastStep
      ? resolveStepEndpointId(
          subjectId,
          lastStep.destinationId ?? lastStep.targetId,
          state
        )
      : null;

    return {
      activeStep: null,
      activeStepIndex: totalSteps,
      totalSteps,
      completedCount: completedStepIds.length,
      completedStepIds,
      focusTargetId: finalTarget,
      highlightSourceId: null,
      highlightDestinationId: null,
      bubbleMessage:
        "Woohoo! Experiment complete and verified — fantastic lab work!",
      bubbleTone: "complete",
      activeMistake: null,
      allStepsComplete: true,
    };
  }

  const activeStep = steps[firstIncompleteIndex] ?? null;
  if (!activeStep) {
    return {
      activeStep: null,
      activeStepIndex: 0,
      totalSteps,
      completedCount: 0,
      completedStepIds: [],
      focusTargetId: null,
      highlightSourceId: null,
      highlightDestinationId: null,
      bubbleMessage: "Ready whenever you are!",
      bubbleTone: "guide",
      activeMistake: null,
      allStepsComplete: false,
    };
  }

  const resolvedSource = resolveStepEndpointId(subjectId, activeStep.targetId, state);
  const resolvedDest = activeStep.destinationId
    ? resolveStepEndpointId(subjectId, activeStep.destinationId, state)
    : null;

  // Sub-phase 1: Component tray selection -> Socket / board placement
  const trayToken = inferTrayComponentToken(activeStep.targetId);
  if (trayToken && resolvedDest) {
    const isPicked =
      state.selectedComponent !== null &&
      (state.selectedComponent.toLowerCase() === trayToken.toLowerCase() ||
        activeStep.targetId.toLowerCase().includes(state.selectedComponent.toLowerCase()));

    if (isPicked) {
      return {
        activeStep,
        activeStepIndex: firstIncompleteIndex,
        totalSteps,
        completedCount: completedStepIds.length,
        completedStepIds,
        focusTargetId: resolvedDest,
        highlightSourceId: resolvedSource,
        highlightDestinationId: resolvedDest,
        bubbleMessage: `Place ${trayToken.toUpperCase()} here into this socket!`,
        bubbleTone: "action",
        activeMistake: null,
        allStepsComplete: false,
      };
    }

    return {
      activeStep,
      activeStepIndex: firstIncompleteIndex,
      totalSteps,
      completedCount: completedStepIds.length,
      completedStepIds,
      focusTargetId: resolvedSource,
      highlightSourceId: resolvedSource,
      highlightDestinationId: resolvedDest,
      bubbleMessage: activeStep.message,
      bubbleTone: "guide",
      activeMistake: null,
      allStepsComplete: false,
    };
  }

  // Sub-phase 2: Two-terminal wiring / transfer step
  if (resolvedDest) {
    const activeTerm = state.activeTerminal;
    const isSamePowerRail = (t1: string | null, t2: string) =>
      Boolean(
        t1 &&
          ((t1.startsWith("VCC:") && t2.startsWith("VCC:")) ||
            (t1.startsWith("GND:") && t2.startsWith("GND:")))
      );

    // Student started wire at source terminal -> move LabBuddy to destination!
    if (activeTerm === resolvedSource || isSamePowerRail(activeTerm, resolvedSource)) {
      return {
        activeStep,
        activeStepIndex: firstIncompleteIndex,
        totalSteps,
        completedCount: completedStepIds.length,
        completedStepIds,
        focusTargetId: resolvedDest,
        highlightSourceId: activeTerm ?? resolvedSource,
        highlightDestinationId: resolvedDest,
        bubbleMessage: `Connect it right here (${formatFriendlyTargetLabel(resolvedDest)})!`,
        bubbleTone: "action",
        activeMistake: null,
        allStepsComplete: false,
      };
    }

    // Student started wire at destination terminal (reverse order!) -> move LabBuddy to source!
    if (activeTerm === resolvedDest || isSamePowerRail(activeTerm, resolvedDest)) {
      return {
        activeStep,
        activeStepIndex: firstIncompleteIndex,
        totalSteps,
        completedCount: completedStepIds.length,
        completedStepIds,
        focusTargetId: resolvedSource,
        highlightSourceId: activeTerm ?? resolvedDest,
        highlightDestinationId: resolvedSource,
        bubbleMessage: `Nice! Now connect the other end here (${formatFriendlyTargetLabel(resolvedSource)})!`,
        bubbleTone: "action",
        activeMistake: null,
        allStepsComplete: false,
      };
    }

    // Waiting for student to click source terminal (or drag apparatus)
    return {
      activeStep,
      activeStepIndex: firstIncompleteIndex,
      totalSteps,
      completedCount: completedStepIds.length,
      completedStepIds,
      focusTargetId: resolvedSource,
      highlightSourceId: resolvedSource,
      highlightDestinationId: resolvedDest,
      bubbleMessage: activeStep.message,
      bubbleTone: "guide",
      activeMistake: null,
      allStepsComplete: false,
    };
  }

  // Single-target action step
  return {
    activeStep,
    activeStepIndex: firstIncompleteIndex,
    totalSteps,
    completedCount: completedStepIds.length,
    completedStepIds,
    focusTargetId: resolvedSource,
    highlightSourceId: resolvedSource,
    highlightDestinationId: null,
    bubbleMessage: activeStep.message,
    bubbleTone: "guide",
    activeMistake: null,
    allStepsComplete: false,
  };
}

function formatFriendlyTargetLabel(id: string): string {
  const slotPin = /^SLOT:(\d+):PIN:(\d+)$/.exec(id);
  if (slotPin) return `Socket ${slotPin[1]} Pin ${slotPin[2]}`;
  if (id.startsWith("VCC:")) return "+5V";
  if (id.startsWith("GND:")) return "GND";
  if (id === "IN:1") return "Switch A / IN:1";
  if (id === "IN:2") return "Switch B / IN:2";
  if (id === "IN:3") return "Switch C / IN:3";
  if (id === "IN:4") return "Switch D / IN:4";
  if (id === "OUT:1") return "LED 1 / OUT:1";
  return id.replace(/^(iot|chem|ddco)-/i, "").replace(/-/g, " ");
}
