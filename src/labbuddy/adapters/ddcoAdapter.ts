import type {
  DdcoSimulatorStateLike,
  GuidanceStep,
  LabConnection,
  LabDiagnostic,
  PlacedLabComponent,
} from "../types";

/**
 * Complete DDCO Experiment 1A Guidance Configuration:
 *   Simplified Boolean Expression: Y = AB' + CD'
 *   Required ICs: 7404 (NOT), 7408 (AND), 7432 (OR)
 *
 * Logical target IDs (e.g. `ic:7404:pin:14`, `ic:7404:vcc`, `ic-socket-7404`)
 * dynamically map to whichever physical trainer socket (1..4) the student
 * actually installed each IC into!
 */
export const ddcoGuidanceSteps: GuidanceStep[] = [
  // 1. IC Placement (7404, 7408, 7432)
  {
    id: "ddco-place-7404",
    targetId: "ic-tray-7404",
    destinationId: "ic-socket-7404",
    message: "Let's pick up the 7404 NOT gate IC and insert it into an IC socket!",
  },
  {
    id: "ddco-place-7408",
    targetId: "ic-tray-7408",
    destinationId: "ic-socket-7408",
    message: "Great! Next, pick up the 7408 AND gate IC and place it in the next socket.",
  },
  {
    id: "ddco-place-7432",
    targetId: "ic-tray-7432",
    destinationId: "ic-socket-7432",
    message: "Now pick up the 7432 OR gate IC and insert it into an open socket.",
  },

  // 2. Power Connections (+5V -> Pin 14, GND -> Pin 7 for each IC)
  {
    id: "ddco-vcc-7404",
    targetId: "ic:7404:vcc",
    destinationId: "ic:7404:pin:14",
    message: "Power the 7404 IC: connect +5V to 7404 Pin 14 (VCC).",
  },
  {
    id: "ddco-gnd-7404",
    targetId: "ic:7404:gnd",
    destinationId: "ic:7404:pin:7",
    message: "Ground the 7404 IC: connect GND to 7404 Pin 7.",
  },
  {
    id: "ddco-vcc-7408",
    targetId: "ic:7408:vcc",
    destinationId: "ic:7408:pin:14",
    message: "Power the 7408 IC: connect +5V to 7408 Pin 14 (VCC).",
  },
  {
    id: "ddco-gnd-7408",
    targetId: "ic:7408:gnd",
    destinationId: "ic:7408:pin:7",
    message: "Ground the 7408 IC: connect GND to 7408 Pin 7.",
  },
  {
    id: "ddco-vcc-7432",
    targetId: "ic:7432:vcc",
    destinationId: "ic:7432:pin:14",
    message: "Power the 7432 IC: connect +5V to 7432 Pin 14 (VCC).",
  },
  {
    id: "ddco-gnd-7432",
    targetId: "ic:7432:gnd",
    destinationId: "ic:7432:pin:7",
    message: "Ground the 7432 IC: connect GND to 7432 Pin 7.",
  },

  // 3. Signal Connections for Y = AB' + CD'
  {
    id: "ddco-wire-b-not1",
    targetId: "IN:2",
    destinationId: "ic:7404:pin:1",
    message: "Invert B: connect Switch B (IN:2) to 7404 Pin 1 (B' comes out at Pin 2).",
  },
  {
    id: "ddco-wire-d-not2",
    targetId: "IN:4",
    destinationId: "ic:7404:pin:3",
    message: "Invert D: connect Switch D (IN:4) to 7404 Pin 3 (D' comes out at Pin 4).",
  },
  {
    id: "ddco-wire-a-and1",
    targetId: "IN:1",
    destinationId: "ic:7408:pin:1",
    message: "Build AB': connect Switch A (IN:1) to 7408 Pin 1.",
  },
  {
    id: "ddco-wire-bbar-and1",
    targetId: "ic:7404:pin:2",
    destinationId: "ic:7408:pin:2",
    message: "Connect B' from 7404 Pin 2 to 7408 Pin 2 (AB' is produced at Pin 3).",
  },
  {
    id: "ddco-wire-c-and2",
    targetId: "IN:3",
    destinationId: "ic:7408:pin:4",
    message: "Build CD': connect Switch C (IN:3) to 7408 Pin 4.",
  },
  {
    id: "ddco-wire-dbar-and2",
    targetId: "ic:7404:pin:4",
    destinationId: "ic:7408:pin:5",
    message: "Connect D' from 7404 Pin 4 to 7408 Pin 5 (CD' is produced at Pin 6).",
  },
  {
    id: "ddco-wire-ab-or1",
    targetId: "ic:7408:pin:3",
    destinationId: "ic:7432:pin:1",
    message: "Sum the terms: connect AB' (7408 Pin 3) to 7432 Pin 1.",
  },
  {
    id: "ddco-wire-cd-or1",
    targetId: "ic:7408:pin:6",
    destinationId: "ic:7432:pin:2",
    message: "Connect CD' (7408 Pin 6) to 7432 Pin 2.",
  },
  {
    id: "ddco-wire-y-led1",
    targetId: "ic:7432:pin:3",
    destinationId: "OUT:1",
    message: "Connect final output Y (7432 Pin 3) to Output LED 1 (OUT:1)!",
  },

  // 4. Power ON, Testing, Observations, Verification & Viva
  {
    id: "ddco-power-on",
    targetId: "ddco-power-switch",
    message: "Switch ON the +5V main power supply so your circuit energizes!",
  },
  {
    id: "ddco-test-inputs",
    targetId: "ddco-switch-1",
    destinationId: "OUT:1",
    message: "Toggle input switches A, B, C, D (e.g. set A=1, B=0) and watch LED 1 respond!",
  },
  {
    id: "ddco-record-observations",
    targetId: "ddco-observations-tab",
    message: "Record your observed LED 1 truth-table outputs in the Observations panel.",
  },
  {
    id: "ddco-verify-circuit",
    targetId: "ddco-verify-btn",
    message: "Click Verify / Check Circuit to test all 16 truth-table combinations!",
  },
  {
    id: "ddco-complete-viva",
    targetId: "ddco-viva-tab",
    message: "Awesome circuit! Open the Viva tab to complete your short viva check.",
  },
];

export interface DdcoAdapterExtras {
  /** Currently selected IC in the component tray before socket click (e.g. "7404") */
  pendingIcType?: string | null;
  /** Currently active wire start terminal ID while drawing a patch cord */
  activeWireStart?: string | null;
  /** Number of times student has toggled input switches A..D */
  inputChangedCount?: number;
  /** Number of recorded observation rows (or map of row -> LogicValue) */
  recordedObservationsCount?: number;
  manualObservations?: Record<number | string, unknown>;
  /** Whether the student has completed at least one viva session */
  vivaCompleted?: boolean;
}

/**
 * Resolves the installed physical socket slot (1..4) for a given IC type,
 * or null if that IC type is not currently inserted.
 */
export function getInstalledIcSlot(
  ics: ReadonlyArray<PlacedLabComponent>,
  icType: string
): number | null {
  const found = ics.find((ic) => ic.type === icType);
  if (!found || found.slot === undefined) return null;
  const num = Number(found.slot);
  return Number.isInteger(num) && num >= 1 && num <= 4 ? num : null;
}

/**
 * Chooses the first unoccupied socket slot (1..4) for placing a new IC.
 */
export function getNextAvailableIcSlot(
  ics: ReadonlyArray<PlacedLabComponent>,
  preferredSlot = 1
): number {
  const occupied = new Set(
    ics
      .map((ic) => Number(ic.slot))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 4)
  );
  if (!occupied.has(preferredSlot)) return preferredSlot;
  for (let s = 1; s <= 4; s++) {
    if (!occupied.has(s)) return s;
  }
  return preferredSlot;
}

/**
 * Translates a logical DDCO target identifier (such as `ic:7404:pin:14`,
 * `ic:7408:vcc`, `ic-socket-7404`) into the concrete board terminal or socket ID
 * based on which physical slots the student actually used.
 */
export function resolveDdcoLogicalId(
  logicalId: string,
  ics: ReadonlyArray<PlacedLabComponent>
): string {
  // Logical IC socket target: ic-socket-7404 / 7408 / 7432
  const socketMatch = /^ic-socket-(7404|7408|7432)$/.exec(logicalId);
  if (socketMatch) {
    const icType = socketMatch[1];
    const installedSlot = getInstalledIcSlot(ics, icType);
    if (installedSlot !== null) {
      return `ic-socket-${installedSlot}`;
    }
    const preferred = icType === "7404" ? 1 : icType === "7408" ? 2 : 3;
    const nextOpen = getNextAvailableIcSlot(ics, preferred);
    return `ic-socket-${nextOpen}`;
  }

  // Logical IC pin or power rail target: ic:7404:pin:14 | ic:7404:vcc | ic:7404:gnd
  const icPinMatch = /^ic:(7404|7408|7432):(pin:(\d+)|vcc|gnd)$/.exec(logicalId);
  if (icPinMatch) {
    const icType = icPinMatch[1];
    const sub = icPinMatch[2];
    const fallbackSlot = icType === "7404" ? 1 : icType === "7408" ? 2 : 3;
    const slot = getInstalledIcSlot(ics, icType) ?? getNextAvailableIcSlot(ics, fallbackSlot);

    if (sub === "vcc") return `VCC:${slot}`;
    if (sub === "gnd") return `GND:${slot}`;
    const pin = Number(icPinMatch[3]);
    return `SLOT:${slot}:PIN:${pin}`;
  }

  return logicalId;
}

/**
 * Checks whether two terminals are electrically connected through one or more wires,
 * treating all `VCC:*` terminals as a common +5V rail and all `GND:*` terminals as a common 0V rail.
 */
export function areDdcoTerminalsConnected(
  termA: string,
  termB: string,
  connections: ReadonlyArray<LabConnection>
): boolean {
  if (termA === termB) return true;

  const normalizeBus = (t: string): string => {
    if (t.startsWith("VCC:")) return "__BUS_VCC__";
    if (t.startsWith("GND:")) return "__BUS_GND__";
    return t;
  };

  const start = normalizeBus(termA);
  const goal = normalizeBus(termB);
  if (start === goal) return true;

  const adj = new Map<string, Set<string>>();
  const link = (u: string, v: string) => {
    if (!adj.has(u)) adj.set(u, new Set());
    if (!adj.has(v)) adj.set(v, new Set());
    adj.get(u)!.add(v);
    adj.get(v)!.add(u);
  };

  for (const w of connections) {
    link(normalizeBus(w.from), normalizeBus(w.to));
  }

  const visited = new Set<string>([start]);
  const queue: string[] = [start];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === goal) return true;
    const neighbors = adj.get(cur);
    if (!neighbors) continue;
    for (const nxt of neighbors) {
      if (!visited.has(nxt)) {
        visited.add(nxt);
        queue.push(nxt);
      }
    }
  }
  return false;
}

/**
 * Detects specific student wiring mistakes during guided building (even before
 * pressing Verify or turning Power ON) so LabBuddy can give immediate friendly coaching.
 */
function detectGuidedWiringMistakes(
  ics: ReadonlyArray<PlacedLabComponent>,
  wires: ReadonlyArray<LabConnection>,
  existingDiagnostics: ReadonlyArray<LabDiagnostic>,
  hasRunVerify: boolean
): LabDiagnostic[] {
  const mistakes: LabDiagnostic[] = [];

  // Immediate electrical/wiring faults from the simulator engine
  const liveFaultCodes = new Set([
    "POWER_SHORT",
    "REVERSED_POWER",
    "SIGNAL_CONFLICT",
    "OSCILLATION_FEEDBACK",
    "UNUSED_SOCKET_PIN",
    "TRUTH_TABLE_MISMATCH",
  ]);

  // Incomplete-build diagnostics are normal while building step-by-step,
  // and only become mistake prompts if the student explicitly clicked Verify early.
  const postVerifyIncompleteCodes = new Set([
    "MISSING_VCC",
    "MISSING_GND",
    "FLOATING_OUTPUT",
    "FLOATING_GATE_INPUT",
    "INCOMPLETE_CIRCUIT",
  ]);

  for (const d of existingDiagnostics) {
    const isLiveFault = liveFaultCodes.has(d.code);
    const isPostVerifyFault = hasRunVerify && postVerifyIncompleteCodes.has(d.code);
    if (isLiveFault || isPostVerifyFault) {
      mistakes.push({
        code: d.code,
        severity: d.severity,
        message: d.message,
        hint: d.hint,
        terminalIds: d.terminalIds ? [...d.terminalIds] : undefined,
      });
    }
  }

  if (mistakes.length > 0) {
    return mistakes;
  }

  const slotToIc = new Map<number, string>();
  for (const ic of ics) {
    if (ic.slot !== undefined) {
      slotToIc.set(Number(ic.slot), ic.type);
    }
  }

  // Build set of expected canonical net pairs for Y = AB' + CD'
  const s7404 = getInstalledIcSlot(ics, "7404");
  const s7408 = getInstalledIcSlot(ics, "7408");
  const s7432 = getInstalledIcSlot(ics, "7432");

  // Inspect each wire (most recent first) for common student mistakes
  for (let i = wires.length - 1; i >= 0; i--) {
    const w = wires[i];
    const endpoints = [w.from, w.to];

    // 1. Unused 16-pin bottom extension row (Pin 15 or 16)
    for (const ep of endpoints) {
      const m = /^SLOT:(\d+):PIN:(15|16)$/.exec(ep);
      if (m) {
        mistakes.push({
          code: "UNUSED_SOCKET_PIN",
          severity: "warning",
          message: `Oops! ${ep} is an unused 16-pin bottom hole (NC). 14-pin ICs are top-aligned on Pins 1–14.`,
          hint: "Double-click that wire to remove it, then connect to the top-aligned IC pin.",
          terminalIds: [w.from, w.to],
        });
        return mistakes;
      }
    }

    // 2. Wire connected to an empty IC socket
    for (const ep of endpoints) {
      const m = /^SLOT:(\d+):PIN:(\d+)$/.exec(ep);
      if (m) {
        const slot = Number(m[1]);
        if (!slotToIc.has(slot)) {
          mistakes.push({
            code: "WIRE_TO_EMPTY_SOCKET",
            severity: "warning",
            message: `Heads up! Socket ${slot} doesn't have an IC inserted yet.`,
            hint: `Insert an IC into Socket ${slot} or move that wire to an occupied IC socket.`,
            terminalIds: [ep],
          });
          return mistakes;
        }
      }
    }

    // 3. Reversed power even when trainer power switch is currently OFF
    for (const [a, b] of [
      [w.from, w.to],
      [w.to, w.from],
    ]) {
      if (a.startsWith("GND:") && /^SLOT:\d+:PIN:14$/.test(b)) {
        mistakes.push({
          code: "REVERSED_POWER",
          severity: "error",
          message: "Careful! Pin 14 is VCC (+5V), not GND.",
          hint: "Remove this wire and connect Pin 14 to a red +5V terminal (Pin 7 goes to black GND).",
          terminalIds: [w.from, w.to],
        });
        return mistakes;
      }
      if (a.startsWith("VCC:") && /^SLOT:\d+:PIN:7$/.test(b)) {
        mistakes.push({
          code: "REVERSED_POWER",
          severity: "error",
          message: "Careful! Pin 7 is GND (0V), not +5V.",
          hint: "Remove this wire and connect Pin 7 to a black GND terminal (Pin 14 goes to red +5V).",
          terminalIds: [w.from, w.to],
        });
        return mistakes;
      }
      if (a.startsWith("VCC:") && b.startsWith("GND:")) {
        mistakes.push({
          code: "POWER_SHORT",
          severity: "error",
          message: "Whoa! +5V is connected directly to GND — that's a power short!",
          hint: "Double-click the wire between +5V and GND to remove it immediately.",
          terminalIds: [w.from, w.to],
        });
        return mistakes;
      }
    }

    // 4. Two input switches wired together
    if (w.from.startsWith("IN:") && w.to.startsWith("IN:")) {
      mistakes.push({
        code: "INPUT_SHORT",
        severity: "error",
        message: `Careful! Two input switches (${w.from} and ${w.to}) are wired together.`,
        hint: "Remove that wire — each input switch should drive gate input pins instead.",
        terminalIds: [w.from, w.to],
      });
      return mistakes;
    }

    // 5. Switch wired directly into a gate OUTPUT pin (signal conflict!)
    for (const [a, b] of [
      [w.from, w.to],
      [w.to, w.from],
    ]) {
      if (a.startsWith("IN:")) {
        const pm = /^SLOT:(\d+):PIN:(\d+)$/.exec(b);
        if (pm) {
          const slot = Number(pm[1]);
          const pin = Number(pm[2]);
          const icType = slotToIc.get(slot);
          const isOutputPin =
            icType === "7404"
              ? [2, 4, 6, 8, 10, 12].includes(pin)
              : icType === "7408" || icType === "7432"
              ? [3, 6, 8, 11].includes(pin)
              : false;
          if (isOutputPin) {
            mistakes.push({
              code: "INPUT_TO_OUTPUT_PIN",
              severity: "error",
              message: `Oops! ${a} is connected to ${icType} Pin ${pin}, which is a gate OUTPUT pin.`,
              hint: `Remove that wire and connect ${a} to a ${icType} gate INPUT pin instead.`,
              terminalIds: [w.from, w.to],
            });
            return mistakes;
          }
        }
      }
    }

    // 6. Unused switches IN:5..IN:10 or wrong output LED OUT:2..OUT:10 for Exp 1A
    for (const ep of endpoints) {
      const inM = /^IN:(\d+)$/.exec(ep);
      if (inM && Number(inM[1]) > 4) {
        mistakes.push({
          code: "WRONG_INPUT_SWITCH",
          severity: "warning",
          message: `Experiment 1A uses Switches 1–4 (A=IN:1, B=IN:2, C=IN:3, D=IN:4), not ${ep}.`,
          hint: "Double-click to remove that wire and use IN:1 through IN:4.",
          terminalIds: [w.from, w.to],
        });
        return mistakes;
      }
      const outM = /^OUT:(\d+)$/.exec(ep);
      if (outM && Number(outM[1]) !== 1) {
        mistakes.push({
          code: "WRONG_OUTPUT_LED",
          severity: "warning",
          message: `Connect final output Y to Output LED 1 (OUT:1) rather than ${ep}.`,
          hint: "Move the output wire to red terminal OUT:1 so verification can read Y.",
          terminalIds: [w.from, w.to],
        });
        return mistakes;
      }
    }

    // 7. Check direct input mistakes when ICs are installed (e.g. wiring raw B directly to AND gate instead of 7404 inverter)
    if (s7408 !== null) {
      for (const [a, b] of [
        [w.from, w.to],
        [w.to, w.from],
      ]) {
        if ((a === "IN:2" || a === "IN:4") && b.startsWith(`SLOT:${s7408}:PIN:`)) {
          const varName = a === "IN:2" ? "B (IN:2)" : "D (IN:4)";
          const invPin = a === "IN:2" ? "Pin 1 (output B' at Pin 2)" : "Pin 3 (output D' at Pin 4)";
          mistakes.push({
            code: "UNINVERTED_INPUT_TO_AND",
            severity: "warning",
            message: `Almost! ${varName} needs to be inverted by the 7404 NOT gate first before going to the 7408 AND gate.`,
            hint: `Remove this wire, route ${varName} to 7404 ${invPin}, and feed the inverted output to 7408.`,
            terminalIds: [w.from, w.to],
          });
          return mistakes;
        }
      }
    }

    if (s7404 !== null) {
      for (const [a, b] of [
        [w.from, w.to],
        [w.to, w.from],
      ]) {
        if ((a === "IN:1" || a === "IN:3") && b.startsWith(`SLOT:${s7404}:PIN:`)) {
          const varName = a === "IN:1" ? "A (IN:1)" : "C (IN:3)";
          const andPin = a === "IN:1" ? "Pin 1" : "Pin 4";
          mistakes.push({
            code: "UNNEEDED_INVERSION",
            severity: "warning",
            message: `Hold on! In Y = AB' + CD', ${varName} is NOT inverted — only B and D go to 7404.`,
            hint: `Remove this wire and connect ${varName} directly to 7408 ${andPin}.`,
            terminalIds: [w.from, w.to],
          });
          return mistakes;
        }
      }
    }

    if (s7432 !== null) {
      for (const [a, b] of [
        [w.from, w.to],
        [w.to, w.from],
      ]) {
        if (a.startsWith("IN:") && b.startsWith(`SLOT:${s7432}:PIN:`)) {
          mistakes.push({
            code: "RAW_INPUT_TO_OR",
            severity: "warning",
            message: `Oops! ${a} shouldn't go straight to the 7432 OR gate — 7432 combines the two AND outputs (AB' and CD').`,
            hint: "Connect 7408 Pin 3 and Pin 6 to 7432 Pin 1 and Pin 2.",
            terminalIds: [w.from, w.to],
          });
          return mistakes;
        }
      }
    }
  }

  return mistakes;
}

/**
 * Transforms the existing DDCO `SimulatorState` (plus optional UI/workspace extras)
 * into the generic `labState` structure consumed by `<LabBuddy />`.
 */
export function adaptDdcoSimulatorState(
  simulatorState: DdcoSimulatorStateLike | null | undefined,
  extras: DdcoAdapterExtras = {}
): Record<string, unknown> {
  if (!simulatorState) {
    return {
      completedStepIds: [],
      selectedComponent: extras.pendingIcType ?? null,
      activeTerminal: extras.activeWireStart ?? null,
      connections: [],
      placedComponents: [],
      diagnostics: [],
      readings: {},
      power: false,
      isVerified: false,
      isComplete: false,
    };
  }

  const ics: PlacedLabComponent[] = simulatorState.ics.map((ic) => ({
    id: ic.id,
    type: ic.type,
    slot: ic.slot,
  }));

  const connections: LabConnection[] = simulatorState.wires.map((w) => ({
    id: w.id,
    from: w.from,
    to: w.to,
    color: w.color,
  }));

  const s7404 = getInstalledIcSlot(ics, "7404");
  const s7408 = getInstalledIcSlot(ics, "7408");
  const s7432 = getInstalledIcSlot(ics, "7432");

  const completedStepIds: string[] = [];

  // 1. IC Placement
  if (s7404 !== null) completedStepIds.push("ddco-place-7404");
  if (s7408 !== null) completedStepIds.push("ddco-place-7408");
  if (s7432 !== null) completedStepIds.push("ddco-place-7432");

  const hasPowerFault = simulatorState.diagnostics.some(
    (d) => d.code === "POWER_SHORT" || d.code === "REVERSED_POWER"
  );

  // 2. Power Connections (recognizes any connected VCC:* / GND:* rail in either direction)
  if (!hasPowerFault) {
    if (s7404 !== null && areDdcoTerminalsConnected(`SLOT:${s7404}:PIN:14`, "VCC:1", connections)) {
      completedStepIds.push("ddco-vcc-7404");
    }
    if (s7404 !== null && areDdcoTerminalsConnected(`SLOT:${s7404}:PIN:7`, "GND:1", connections)) {
      completedStepIds.push("ddco-gnd-7404");
    }
    if (s7408 !== null && areDdcoTerminalsConnected(`SLOT:${s7408}:PIN:14`, "VCC:1", connections)) {
      completedStepIds.push("ddco-vcc-7408");
    }
    if (s7408 !== null && areDdcoTerminalsConnected(`SLOT:${s7408}:PIN:7`, "GND:1", connections)) {
      completedStepIds.push("ddco-gnd-7408");
    }
    if (s7432 !== null && areDdcoTerminalsConnected(`SLOT:${s7432}:PIN:14`, "VCC:1", connections)) {
      completedStepIds.push("ddco-vcc-7432");
    }
    if (s7432 !== null && areDdcoTerminalsConnected(`SLOT:${s7432}:PIN:7`, "GND:1", connections)) {
      completedStepIds.push("ddco-gnd-7432");
    }
  }

  // 3. Signal Connections (supports exact canonical pins + reverse-order / daisy-chained net reachability)
  if (s7404 !== null) {
    if (areDdcoTerminalsConnected("IN:2", `SLOT:${s7404}:PIN:1`, connections)) {
      completedStepIds.push("ddco-wire-b-not1");
    }
    if (areDdcoTerminalsConnected("IN:4", `SLOT:${s7404}:PIN:3`, connections)) {
      completedStepIds.push("ddco-wire-d-not2");
    }
  }

  if (s7408 !== null) {
    // Support canonical Pin 1/Pin 2 as well as symmetric AND Gate 1 input swap when both are wired
    const aToPin1 = areDdcoTerminalsConnected("IN:1", `SLOT:${s7408}:PIN:1`, connections);
    const bBarToPin2 =
      s7404 !== null &&
      areDdcoTerminalsConnected(`SLOT:${s7404}:PIN:2`, `SLOT:${s7408}:PIN:2`, connections);
    const aToPin2 = areDdcoTerminalsConnected("IN:1", `SLOT:${s7408}:PIN:2`, connections);
    const bBarToPin1 =
      s7404 !== null &&
      areDdcoTerminalsConnected(`SLOT:${s7404}:PIN:2`, `SLOT:${s7408}:PIN:1`, connections);

    if (aToPin1 || (aToPin2 && bBarToPin1)) {
      completedStepIds.push("ddco-wire-a-and1");
    }
    if (bBarToPin2 || (aToPin2 && bBarToPin1)) {
      completedStepIds.push("ddco-wire-bbar-and1");
    }

    // AND Gate 2: C and D'
    const cToPin4 = areDdcoTerminalsConnected("IN:3", `SLOT:${s7408}:PIN:4`, connections);
    const dBarToPin5 =
      s7404 !== null &&
      areDdcoTerminalsConnected(`SLOT:${s7404}:PIN:4`, `SLOT:${s7408}:PIN:5`, connections);
    const cToPin5 = areDdcoTerminalsConnected("IN:3", `SLOT:${s7408}:PIN:5`, connections);
    const dBarToPin4 =
      s7404 !== null &&
      areDdcoTerminalsConnected(`SLOT:${s7404}:PIN:4`, `SLOT:${s7408}:PIN:4`, connections);

    if (cToPin4 || (cToPin5 && dBarToPin4)) {
      completedStepIds.push("ddco-wire-c-and2");
    }
    if (dBarToPin5 || (cToPin5 && dBarToPin4)) {
      completedStepIds.push("ddco-wire-dbar-and2");
    }
  }

  if (s7408 !== null && s7432 !== null) {
    // OR Gate 1: AB' (7408 Pin 3) and CD' (7408 Pin 6) -> 7432 Pin 1 & Pin 2 (symmetric OR inputs supported)
    const abToOr1 = areDdcoTerminalsConnected(
      `SLOT:${s7408}:PIN:3`,
      `SLOT:${s7432}:PIN:1`,
      connections
    );
    const cdToOr2 = areDdcoTerminalsConnected(
      `SLOT:${s7408}:PIN:6`,
      `SLOT:${s7432}:PIN:2`,
      connections
    );
    const abToOr2 = areDdcoTerminalsConnected(
      `SLOT:${s7408}:PIN:3`,
      `SLOT:${s7432}:PIN:2`,
      connections
    );
    const cdToOr1 = areDdcoTerminalsConnected(
      `SLOT:${s7408}:PIN:6`,
      `SLOT:${s7432}:PIN:1`,
      connections
    );

    if (abToOr1 || (abToOr2 && cdToOr1)) {
      completedStepIds.push("ddco-wire-ab-or1");
    }
    if (cdToOr2 || (abToOr2 && cdToOr1)) {
      completedStepIds.push("ddco-wire-cd-or1");
    }
  }

  if (s7432 !== null && areDdcoTerminalsConnected(`SLOT:${s7432}:PIN:3`, "OUT:1", connections)) {
    completedStepIds.push("ddco-wire-y-led1");
  }

  // If the student verified a valid alternative gate assignment on 7404/7408/7432, recognize all circuit wiring steps
  const isVerifiedCorrect =
    simulatorState.truthTable.length === 16 && simulatorState.isCorrect;

  if (isVerifiedCorrect) {
    for (const s of ddcoGuidanceSteps.slice(0, 18)) {
      if (!completedStepIds.includes(s.id)) {
        completedStepIds.push(s.id);
      }
    }
  }

  const allCircuitWiresComplete = ddcoGuidanceSteps
    .slice(0, 18)
    .every((s) => completedStepIds.includes(s.id));

  // 4. Power ON, Switch Testing, Observation Recording, Circuit Verification, Viva
  if (simulatorState.power) {
    completedStepIds.push("ddco-power-on");
  }

  const nonZeroSwitch = simulatorState.inputs.slice(0, 4).some((v) => v === 1);
  const testedInputs =
    allCircuitWiresComplete &&
    simulatorState.power &&
    ((extras.inputChangedCount ?? 0) > 0 || nonZeroSwitch || isVerifiedCorrect);
  if (testedInputs) {
    completedStepIds.push("ddco-test-inputs");
  }

  const obsCount =
    extras.recordedObservationsCount ??
    (extras.manualObservations ? Object.keys(extras.manualObservations).length : undefined);
  if (obsCount !== undefined && obsCount > 0) {
    completedStepIds.push("ddco-record-observations");
  }

  if (isVerifiedCorrect) {
    completedStepIds.push("ddco-verify-circuit");
  }

  if (extras.vivaCompleted) {
    completedStepIds.push("ddco-complete-viva");
  }

  const diagnostics = detectGuidedWiringMistakes(
    ics,
    connections,
    simulatorState.diagnostics,
    simulatorState.truthTable.length > 0
  );

  // Experiment is considered complete when circuit verification passed (and viva/observations if tracked, or verified in standalone simulator)
  const hasLearningExtras =
    extras.recordedObservationsCount !== undefined ||
    extras.manualObservations !== undefined ||
    extras.vivaCompleted !== undefined;

  const isComplete = hasLearningExtras
    ? isVerifiedCorrect && Boolean(extras.vivaCompleted) && (obsCount ?? 0) > 0
    : isVerifiedCorrect;

  return {
    completedStepIds,
    selectedComponent: extras.pendingIcType ?? null,
    activeTerminal: extras.activeWireStart ?? null,
    connections,
    placedComponents: ics,
    diagnostics,
    readings: {
      inputs: simulatorState.inputs.slice(0, 4),
      outputY: simulatorState.outputs[0],
      truthTableRows: simulatorState.truthTable.length,
      recordedObservations: obsCount ?? 0,
    },
    power: simulatorState.power,
    isVerified: isVerifiedCorrect,
    isComplete,
  };
}
