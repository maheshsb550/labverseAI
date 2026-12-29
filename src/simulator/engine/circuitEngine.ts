import type {
  CircuitEvaluation,
  Diagnostic,
  ICPowerStatus,
  LogicValue,
  PlacedIC,
  Wire,
} from "../types";
import { getICDefinition } from "./icLibrary";

/**
 * Deterministic Digital Circuit Simulation Engine (React-independent).
 *
 * Educational Simplifications (Documented):
 * 1. Floating/undriven (`Z`) gate inputs evaluate to `"X"` (unknown) rather than
 *    floating HIGH as in open-emitter TTL, so students must wire all active gate inputs.
 * 2. Every gate requires valid +5V on Pin 14 and GND on Pin 7 (with trainer power ON)
 *    before its outputs are driven; unpowered IC outputs remain `"Z"`.
 * 3. Multiple conflicting active drivers on the same net (0 vs 1, or VCC shorted to GND)
 *    resolve to `"X"` and produce an explicit conflict/short diagnostic.
 * 4. Iterative fixed-point propagation up to MAX_ITERATIONS (32) detects non-converging
 *    combinational feedback loops (e.g., odd-inverter rings) and resolves oscillating nets to `"X"`.
 */

export interface CircuitInput {
  power: boolean;
  inputs: number[];
  ics: PlacedIC[];
  wires: Wire[];
}

const MAX_ITERATIONS = 32;
const NUM_INPUTS = 10;
const NUM_OUTPUTS = 10;
const NUM_SLOTS = 4;
const PINS_PER_SOCKET = 16;
const NUM_POWER_TERMINALS = 5;

const INTERNAL_VCC_BUS = "__RAIL__:VCC";
const INTERNAL_GND_BUS = "__RAIL__:GND";

function isVccTerminal(id: string): boolean {
  return id.startsWith("VCC:");
}

function isGndTerminal(id: string): boolean {
  return id.startsWith("GND:");
}

function parseInputIndex(id: string): number | null {
  if (!id.startsWith("IN:")) return null;
  const n = Number(id.slice(3));
  if (!Number.isInteger(n) || n < 1 || n > NUM_INPUTS) return null;
  return n - 1;
}

export function slotPinId(slot: number, pin: number): string {
  return `SLOT:${slot}:PIN:${pin}`;
}

class UnionFind {
  private parent = new Map<string, string>();

  ensure(x: string): void {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
    }
  }

  find(x: string): string {
    this.ensure(x);
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let cur = x;
    while (cur !== root) {
      const next = this.parent.get(cur)!;
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent.set(rb, ra);
    }
  }

  groups(): Map<string, string[]> {
    const map = new Map<string, string[]>();
    for (const key of this.parent.keys()) {
      const r = this.find(key);
      let list = map.get(r);
      if (!list) {
        list = [];
        map.set(r, list);
      }
      list.push(key);
    }
    return map;
  }
}

interface NetDriver {
  terminalId: string;
  label: string;
  value: LogicValue;
  kind: "vcc" | "gnd" | "switch" | "gate";
}

function evaluateGateOp(op: "NOT" | "AND" | "OR", values: LogicValue[]): LogicValue {
  if (op === "NOT") {
    const a = values[0];
    if (a === 0) return 1;
    if (a === 1) return 0;
    return "X";
  }

  // Strict educational 4-valued evaluation: any unknown/floating input yields "X"
  // so missing wires are never silently masked by controlling inputs.
  for (const v of values) {
    if (v === "X" || v === "Z") return "X";
  }

  if (op === "AND") {
    return values.every((v) => v === 1) ? 1 : 0;
  }

  // OR
  return values.some((v) => v === 1) ? 1 : 0;
}

function resolveDrivers(drivers: NetDriver[]): { value: LogicValue; conflict: boolean } {
  const active = drivers.filter((d) => d.value !== "Z");
  if (active.length === 0) {
    return { value: "Z", conflict: false };
  }

  let hasZero = false;
  let hasOne = false;
  let hasX = false;

  for (const d of active) {
    if (d.value === 0) hasZero = true;
    else if (d.value === 1) hasOne = true;
    else if (d.value === "X") hasX = true;
  }

  if (hasZero && hasOne) {
    return { value: "X", conflict: true };
  }
  if (hasX) {
    return { value: "X", conflict: false };
  }
  if (hasOne) {
    return { value: 1, conflict: false };
  }
  return { value: 0, conflict: false };
}

export function evaluateCircuit(circuit: CircuitInput): CircuitEvaluation {
  const { power, inputs, ics, wires } = circuit;
  const diagnostics: Diagnostic[] = [];
  const uf = new UnionFind();

  // Register all physical trainer terminals
  uf.ensure(INTERNAL_VCC_BUS);
  uf.ensure(INTERNAL_GND_BUS);

  for (let i = 1; i <= NUM_POWER_TERMINALS; i++) {
    const vcc = `VCC:${i}`;
    const gnd = `GND:${i}`;
    uf.ensure(vcc);
    uf.ensure(gnd);
    uf.union(INTERNAL_VCC_BUS, vcc);
    uf.union(INTERNAL_GND_BUS, gnd);
  }

  for (let i = 1; i <= NUM_INPUTS; i++) {
    uf.ensure(`IN:${i}`);
  }
  for (let i = 1; i <= NUM_OUTPUTS; i++) {
    uf.ensure(`OUT:${i}`);
  }
  for (let s = 1; s <= NUM_SLOTS; s++) {
    for (let p = 1; p <= PINS_PER_SOCKET; p++) {
      uf.ensure(slotPinId(s, p));
    }
  }

  // Track which terminals have at least one user wire attached
  const wiredTerminals = new Set<string>();
  const adjacency = new Map<string, Set<string>>();

  for (const w of wires) {
    uf.ensure(w.from);
    uf.ensure(w.to);
    if (isVccTerminal(w.from)) uf.union(INTERNAL_VCC_BUS, w.from);
    if (isVccTerminal(w.to)) uf.union(INTERNAL_VCC_BUS, w.to);
    if (isGndTerminal(w.from)) uf.union(INTERNAL_GND_BUS, w.from);
    if (isGndTerminal(w.to)) uf.union(INTERNAL_GND_BUS, w.to);

    uf.union(w.from, w.to);
    wiredTerminals.add(w.from);
    wiredTerminals.add(w.to);

    if (!adjacency.has(w.from)) adjacency.set(w.from, new Set());
    if (!adjacency.has(w.to)) adjacency.set(w.to, new Set());
    adjacency.get(w.from)!.add(w.to);
    adjacency.get(w.to)!.add(w.from);
  }

  const vccRoot = uf.find(INTERNAL_VCC_BUS);
  const gndRoot = uf.find(INTERNAL_GND_BUS);
  const hasPowerShort = vccRoot === gndRoot;

  // Check for unused row 8 (pins 15 & 16) wiring on slots holding 14-pin ICs
  for (const ic of ics) {
    const p15 = slotPinId(ic.slot, 15);
    const p16 = slotPinId(ic.slot, 16);
    const badTerminals: string[] = [];
    if (wiredTerminals.has(p15)) badTerminals.push(p15);
    if (wiredTerminals.has(p16)) badTerminals.push(p16);
    if (badTerminals.length > 0) {
      diagnostics.push({
        code: "UNUSED_SOCKET_PIN",
        severity: "warning",
        message: `Wire connected to unused bottom row of Slot ${ic.slot} (${ic.type} is a 14-pin IC).`,
        hint: "14-pin ICs are top-aligned and occupy Pins 1–7 (left) and Pins 8–14 (right). Bottom terminals 15–16 are not connected.",
        terminalIds: badTerminals,
      });
    }
  }

  // Power OFF state
  if (!power) {
    const terminalValues: Record<string, LogicValue> = {};
    for (const key of uf.groups().keys()) {
      for (const t of uf.groups().get(key)!) {
        if (!t.startsWith("__RAIL__:")) {
          terminalValues[t] = "Z";
        }
      }
    }

    const icPowerStatus: Record<string, ICPowerStatus> = {};
    for (const ic of ics) {
      icPowerStatus[ic.id] = {
        icId: ic.id,
        slot: ic.slot,
        type: ic.type,
        powered: false,
        hasVcc: false,
        hasGnd: false,
        reversedPower: false,
      };
    }

    diagnostics.push({
      code: "POWER_OFF",
      severity: "warning",
      message: "Trainer kit power supply is switched OFF.",
      hint: "Turn ON the red main POWER switch in the bottom-left Fixed Power Supply section.",
    });

    return {
      outputs: Array<LogicValue>(NUM_OUTPUTS).fill("Z"),
      terminalValues,
      icPowerStatus,
      diagnostics,
      hasElectricalFault: false,
      hasPowerShort: false,
      hasSignalConflict: false,
      hasOscillation: false,
    };
  }

  // Power short detection (+5V directly/indirectly tied to GND)
  if (hasPowerShort) {
    const involved: string[] = [];
    for (const w of wires) {
      if (uf.find(w.from) === vccRoot) {
        if (!involved.includes(w.from)) involved.push(w.from);
        if (!involved.includes(w.to)) involved.push(w.to);
      }
    }
    diagnostics.push({
      code: "POWER_SHORT",
      severity: "error",
      message: "Power supply short circuit detected (+5V connected to GND).",
      hint: "Remove the wire path connecting +5V and GND. Shorting the power rails prevents all ICs from operating.",
      terminalIds: involved.slice(0, 8),
    });
  }

  // Validate power for each placed IC
  const icPowerStatus: Record<string, ICPowerStatus> = {};
  for (const ic of ics) {
    const def = getICDefinition(ic.type);
    const vccTerm = slotPinId(ic.slot, def.vccPin);
    const gndTerm = slotPinId(ic.slot, def.gndPin);
    const vccPinRoot = uf.find(vccTerm);
    const gndPinRoot = uf.find(gndTerm);

    const vccConnectedToVcc = !hasPowerShort && vccPinRoot === vccRoot;
    const vccConnectedToGnd = !hasPowerShort && vccPinRoot === gndRoot;
    const gndConnectedToGnd = !hasPowerShort && gndPinRoot === gndRoot;
    const gndConnectedToVcc = !hasPowerShort && gndPinRoot === vccRoot;

    const reversedPower = vccConnectedToGnd || gndConnectedToVcc;
    const powered = !hasPowerShort && vccConnectedToVcc && gndConnectedToGnd;

    icPowerStatus[ic.id] = {
      icId: ic.id,
      slot: ic.slot,
      type: ic.type,
      powered,
      hasVcc: vccConnectedToVcc,
      hasGnd: gndConnectedToGnd,
      reversedPower,
    };

    if (reversedPower) {
      const revTerms: string[] = [];
      if (vccConnectedToGnd) revTerms.push(vccTerm);
      if (gndConnectedToVcc) revTerms.push(gndTerm);
      diagnostics.push({
        code: "REVERSED_POWER",
        severity: "error",
        message: `IC ${ic.type} (Slot ${ic.slot}) has reversed power polarity.`,
        hint: `Connect Pin 14 (${vccTerm}) to +5V and Pin 7 (${gndTerm}) to GND.`,
        terminalIds: revTerms,
      });
    } else if (!hasPowerShort) {
      if (!vccConnectedToVcc) {
        diagnostics.push({
          code: "MISSING_VCC",
          severity: "error",
          message: `IC ${ic.type} (Slot ${ic.slot}) is missing +5V supply on Pin 14.`,
          hint: `Connect a wire from any +5V terminal to Slot ${ic.slot} Pin 14.`,
          terminalIds: [vccTerm, `VCC:${ic.slot}`],
        });
      }
      if (!gndConnectedToGnd) {
        diagnostics.push({
          code: "MISSING_GND",
          severity: "error",
          message: `IC ${ic.type} (Slot ${ic.slot}) is missing GND connection on Pin 7.`,
          hint: `Connect a wire from any GND terminal to Slot ${ic.slot} Pin 7.`,
          terminalIds: [gndTerm, `GND:${ic.slot}`],
        });
      }
    }
  }

  // Iterative fixed-point propagation
  const groups = uf.groups();
  const netValues = new Map<string, LogicValue>();
  const gateOutputs = new Map<string, LogicValue>(); // key: `${ic.id}:${gateIndex}`

  for (const root of groups.keys()) {
    netValues.set(root, "Z");
  }

  let converged = false;
  let lastConflictNets = new Map<string, NetDriver[]>();
  const changedInLastStep = new Set<string>();

  for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
    const netDrivers = new Map<string, NetDriver[]>();
    const addDriver = (terminalId: string, driver: NetDriver) => {
      const root = uf.find(terminalId);
      let list = netDrivers.get(root);
      if (!list) {
        list = [];
        netDrivers.set(root, list);
      }
      list.push(driver);
    };

    // Power rail drivers
    addDriver(INTERNAL_VCC_BUS, {
      terminalId: "VCC:1",
      label: "+5V Rail",
      value: 1,
      kind: "vcc",
    });
    addDriver(INTERNAL_GND_BUS, {
      terminalId: "GND:1",
      label: "GND Rail",
      value: 0,
      kind: "gnd",
    });

    // Switch input drivers
    for (let i = 0; i < NUM_INPUTS; i++) {
      const termId = `IN:${i + 1}`;
      const val: LogicValue = inputs[i] ? 1 : 0;
      addDriver(termId, {
        terminalId: termId,
        label: `Switch ${i + 1}`,
        value: val,
        kind: "switch",
      });
    }

    // Powered gate output drivers from previous iteration
    for (const ic of ics) {
      if (!icPowerStatus[ic.id]?.powered) continue;
      const def = getICDefinition(ic.type);
      for (const gate of def.gates) {
        const key = `${ic.id}:${gate.index}`;
        const prevVal = gateOutputs.get(key) ?? "Z";
        const outTerm = slotPinId(ic.slot, gate.output);
        if (prevVal !== "Z") {
          addDriver(outTerm, {
            terminalId: outTerm,
            label: `${ic.type} Slot ${ic.slot} Pin ${gate.output}`,
            value: prevVal,
            kind: "gate",
          });
        }
      }
    }

    // Resolve nets
    let anyChange = false;
    changedInLastStep.clear();
    lastConflictNets = new Map<string, NetDriver[]>();

    for (const root of groups.keys()) {
      const drivers = netDrivers.get(root) ?? [];
      const { value, conflict } = resolveDrivers(drivers);
      if (conflict) {
        lastConflictNets.set(root, drivers);
      }
      if (netValues.get(root) !== value) {
        netValues.set(root, value);
        anyChange = true;
        changedInLastStep.add(root);
      }
    }

    // Evaluate all powered gates
    for (const ic of ics) {
      if (!icPowerStatus[ic.id]?.powered) continue;
      const def = getICDefinition(ic.type);
      for (const gate of def.gates) {
        const key = `${ic.id}:${gate.index}`;
        const inVals = gate.inputs.map((pin) => {
          const inTerm = slotPinId(ic.slot, pin);
          return netValues.get(uf.find(inTerm)) ?? "Z";
        });
        const nextOut = evaluateGateOp(gate.op, inVals);
        if (gateOutputs.get(key) !== nextOut) {
          gateOutputs.set(key, nextOut);
          anyChange = true;
          changedInLastStep.add(uf.find(slotPinId(ic.slot, gate.output)));
        }
      }
    }

    if (!anyChange) {
      converged = true;
      break;
    }
  }

  let hasOscillation = false;
  const oscillatingRoots = new Set<string>();
  if (!converged) {
    hasOscillation = true;
    for (const root of changedInLastStep) {
      oscillatingRoots.add(root);
    }
  }

  // Also detect structural combinational feedback loops among powered gates
  // (catches self-loops like inverter out->in that otherwise settle to X immediately)
  {
    const gateAdj = new Map<string, Array<{ to: string; isNot: boolean }>>();
    for (const ic of ics) {
      if (!icPowerStatus[ic.id]?.powered) continue;
      const def = getICDefinition(ic.type);
      for (const gate of def.gates) {
        const outRoot = uf.find(slotPinId(ic.slot, gate.output));
        for (const inPin of gate.inputs) {
          const inRoot = uf.find(slotPinId(ic.slot, inPin));
          let edges = gateAdj.get(inRoot);
          if (!edges) {
            edges = [];
            gateAdj.set(inRoot, edges);
          }
          edges.push({ to: outRoot, isNot: gate.op === "NOT" });
        }
      }
    }

    const color = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
    const stack: Array<{ node: string; notCount: number }> = [];

    const dfs = (node: string, notSoFar: number) => {
      color.set(node, 1);
      stack.push({ node, notCount: notSoFar });
      const edges = gateAdj.get(node) ?? [];
      for (const edge of edges) {
        const nextNot = notSoFar + (edge.isNot ? 1 : 0);
        const state = color.get(edge.to) ?? 0;
        if (state === 1) {
          const idx = stack.findIndex((s) => s.node === edge.to);
          if (idx !== -1) {
            const cycleNots = nextNot - stack[idx].notCount;
            const cycleNodes = stack.slice(idx).map((s) => s.node);
            const hasIndeterminate = cycleNodes.some((n) => netValues.get(n) === "X");
            if (cycleNots % 2 === 1 || hasIndeterminate) {
              hasOscillation = true;
              for (const cn of cycleNodes) {
                oscillatingRoots.add(cn);
              }
            }
          }
        } else if (state === 0) {
          dfs(edge.to, nextNot);
        }
      }
      stack.pop();
      color.set(node, 2);
    };

    for (const node of gateAdj.keys()) {
      if ((color.get(node) ?? 0) === 0) {
        dfs(node, 0);
      }
    }
  }

  if (hasOscillation) {
    const oscTerms: string[] = [];
    for (const root of oscillatingRoots) {
      netValues.set(root, "X");
      const members = groups.get(root) ?? [];
      for (const m of members) {
        if (!m.startsWith("__RAIL__:") && wiredTerminals.has(m)) {
          oscTerms.push(m);
        }
      }
    }
    diagnostics.push({
      code: "OSCILLATION_FEEDBACK",
      severity: "error",
      message: "Non-converging combinational feedback loop detected.",
      hint: "Check for an output pin wired back into its own input or an upstream gate input.",
      terminalIds: oscTerms.slice(0, 8),
    });
  }

  // Signal conflict diagnostics (excluding already-reported VCC-to-GND power short)
  let hasSignalConflict = false;
  for (const [root, drivers] of lastConflictNets.entries()) {
    if (hasPowerShort && root === vccRoot) continue;
    hasSignalConflict = true;
    const activeDrivers = drivers.filter((d) => d.value === 0 || d.value === 1);
    const labels = activeDrivers.map((d) => `${d.label}=${d.value}`).join(" vs ");
    const involvedTerms = activeDrivers
      .map((d) => d.terminalId)
      .filter((t) => !t.startsWith("__RAIL__:"));

    // Also include user-wired terminals in this net for highlighting
    const netMembers = groups.get(root) ?? [];
    for (const m of netMembers) {
      if (wiredTerminals.has(m) && !involvedTerms.includes(m)) {
        involvedTerms.push(m);
      }
    }

    diagnostics.push({
      code: "SIGNAL_CONFLICT",
      severity: "error",
      message: `Signal contention on shared wire net (${labels}).`,
      hint: "Never connect two driving outputs (or a gate output and a switch/power rail) to the same node.",
      terminalIds: involvedTerms.slice(0, 8),
    });
  }

  // Detect floating inputs on ACTIVE gates only (gates whose output pin is wired)
  for (const ic of ics) {
    if (!icPowerStatus[ic.id]?.powered) continue;
    const def = getICDefinition(ic.type);
    for (const gate of def.gates) {
      const outTerm = slotPinId(ic.slot, gate.output);
      if (!wiredTerminals.has(outTerm)) continue; // Ignore unused spare gates!

      const floatingInputs: string[] = [];
      for (const inPin of gate.inputs) {
        const inTerm = slotPinId(ic.slot, inPin);
        const val = netValues.get(uf.find(inTerm)) ?? "Z";
        if (val === "Z") {
          floatingInputs.push(inTerm);
        }
      }

      if (floatingInputs.length > 0) {
        const pinList = floatingInputs
          .map((t) => `Pin ${t.split(":")[3]}`)
          .join(", ");
        diagnostics.push({
          code: "FLOATING_GATE_INPUT",
          severity: "warning",
          message: `Active ${ic.type} gate ${gate.index} (Slot ${ic.slot}) has unconnected input: ${pinList}.`,
          hint: "Connect every input pin of each gate you are using. Unconnected inputs evaluate as unknown (X).",
          terminalIds: [...floatingInputs, outTerm],
        });
      }
    }
  }

  // Build terminalValues map & outputs array
  const terminalValues: Record<string, LogicValue> = {};
  for (const [root, members] of groups.entries()) {
    const val = netValues.get(root) ?? "Z";
    for (const m of members) {
      if (!m.startsWith("__RAIL__:")) {
        terminalValues[m] = val;
      }
    }
  }

  const outputs: LogicValue[] = [];
  for (let i = 1; i <= NUM_OUTPUTS; i++) {
    outputs.push(terminalValues[`OUT:${i}`] ?? "Z");
  }

  const hasReversedPower = Object.values(icPowerStatus).some((s) => s.reversedPower);
  const hasElectricalFault =
    hasPowerShort || hasSignalConflict || hasOscillation || hasReversedPower;

  return {
    outputs,
    terminalValues,
    icPowerStatus,
    diagnostics,
    hasElectricalFault,
    hasPowerShort,
    hasSignalConflict,
    hasOscillation,
  };
}

export function isTerminalWired(terminalId: string, wires: Wire[]): boolean {
  return wires.some((w) => w.from === terminalId || w.to === terminalId);
}

export function parseSwitchTerminalIndex(id: string): number | null {
  return parseInputIndex(id);
}
