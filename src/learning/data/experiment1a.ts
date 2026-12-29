import type { SimulatorState } from "../adapter/types";

export const EXPECTED_TRUTH_VALUES: readonly number[] = [
  0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 0,
];

export const EXPERIMENT_1A = {
  courseCode: "23ISEN33",
  institution: "Dayananda Sagar Academy of Technology and Management",
  manualYear: "2024–25",
  experimentNumber: "Experiment 01",
  experimentCode: "DDCO Experiment 1A",
  title: "Four-Variable Boolean Expression",
  aim: "Given a four-variable logic expression, simplify it using an appropriate technique and realize the simplified expression using basic gates.",
  originalExpression:
    "Y = A'B'CD' + A'BCD' + ABCD' + AB'CD' + AB'C'D' + AB'C'D + AB'CD",
  mintermsLabel: "Σm(2, 6, 8, 9, 10, 11, 14)",
  minterms: [2, 6, 8, 9, 10, 11, 14],
  simplifiedExpression: "Y = AB' + CD'",
  requiredComponents: [
    { name: "Digital IC Trainer Kit", spec: "Breadboard, +5V DC, switches & LEDs" },
    { name: "IC 7404", spec: "Hex Inverter (6 NOT gates, 14-pin DIP)" },
    { name: "IC 7408", spec: "Quad 2-input AND gate (14-pin DIP)" },
    { name: "IC 7432", spec: "Quad 2-input OR gate (14-pin DIP)" },
    { name: "Connecting Wires", spec: "Single-strand patch cords" },
    { name: "+5V Power Supply & Ground", spec: "Regulated TTL supply (VCC & GND)" },
  ],
  theory: [
    "A four-variable Boolean function can be represented in Sum-of-Products (SOP) canonical form using minterms. Direct implementation of 7 four-literal minterms would require multiple 4-input AND gates and a 7-input OR gate, increasing IC count and propagation delay.",
    "Using a 4-variable Karnaugh Map (K-map) with Gray-coded row and column headers (00, 01, 11, 10), adjacent 1s are grouped into powers of two (pairs, quads, octets). Each quad eliminates two variables.",
    "In this experiment, the 7 minterms form two overlapping quads: the bottom row (AB = 10) yields AB', and the rightmost column (CD = 10) yields CD'. The simplified expression Y = AB' + CD' requires only two NOT gates (7404), two 2-input AND gates (7408), and one 2-input OR gate (7432).",
  ],
  kmap: {
    rowHeaders: ["00", "01", "11", "10"] as const,
    colHeaders: ["00", "01", "11", "10"] as const,
    // Rows: AB = 00, 01, 11, 10; Cols: CD = 00, 01, 11, 10
    values: [
      [0, 0, 0, 1],
      [0, 0, 0, 1],
      [0, 0, 0, 1],
      [1, 1, 1, 1],
    ] as const,
    mintermIndices: [
      [0, 1, 3, 2],
      [4, 5, 7, 6],
      [12, 13, 15, 14],
      [8, 9, 11, 10],
    ] as const,
    groups: [
      {
        id: "group-ab-bar",
        label: "Quad 1: Row AB = 10",
        term: "AB'",
        cells: ["3-0", "3-1", "3-2", "3-3"],
        explanation:
          "The last row (AB = 10) has 1s in all four columns (minterms 8, 9, 11, 10). C and D vary across 0 and 1 and cancel out, while A = 1 and B = 0 remain constant, producing AB'.",
      },
      {
        id: "group-cd-bar",
        label: "Quad 2: Column CD = 10",
        term: "CD'",
        cells: ["0-3", "1-3", "2-3", "3-3"],
        explanation:
          "The last column (CD = 10) has 1s in all four rows (minterms 2, 6, 14, 10). A and B vary across 0 and 1 and cancel out, while C = 1 and D = 0 remain constant, producing CD'.",
      },
    ],
  },
  simplificationSteps: [
    {
      title: "1. Write Canonical SOP & Minterms",
      detail:
        "Y = A'B'CD' + A'BCD' + ABCD' + AB'CD' + AB'C'D' + AB'C'D + AB'CD = Σm(2, 6, 8, 9, 10, 11, 14).",
    },
    {
      title: "2. Plot 1s on the 4-Variable K-Map",
      detail:
        "Place 1 in cells corresponding to binary indices 0010 (2), 0110 (6), 1000 (8), 1001 (9), 1010 (10), 1011 (11), and 1110 (14).",
    },
    {
      title: "3. Group Quads",
      detail:
        "Row AB = 10 forms a quad of 4 ones → AB'. Column CD = 10 forms a quad of 4 ones → CD' (minterm 10 is shared).",
    },
    {
      title: "4. Minimal SOP Expression",
      detail: "Combine the prime implicants: Y = AB' + CD'.",
    },
  ],
  icPinouts: [
    {
      type: "7404",
      name: "IC 7404 — Hex Inverter (NOT)",
      gates: 6,
      vccPin: 14,
      gndPin: 7,
      pins: [
        { pin: 1, label: "1A (In)" },
        { pin: 2, label: "1Y (Out)" },
        { pin: 3, label: "2A (In)" },
        { pin: 4, label: "2Y (Out)" },
        { pin: 5, label: "3A (In)" },
        { pin: 6, label: "3Y (Out)" },
        { pin: 7, label: "GND" },
        { pin: 8, label: "4Y (Out)" },
        { pin: 9, label: "4A (In)" },
        { pin: 10, label: "5Y (Out)" },
        { pin: 11, label: "5A (In)" },
        { pin: 12, label: "6Y (Out)" },
        { pin: 13, label: "6A (In)" },
        { pin: 14, label: "VCC (+5V)" },
      ],
    },
    {
      type: "7408",
      name: "IC 7408 — Quad 2-Input AND",
      gates: 4,
      vccPin: 14,
      gndPin: 7,
      pins: [
        { pin: 1, label: "1A (In)" },
        { pin: 2, label: "1B (In)" },
        { pin: 3, label: "1Y (Out)" },
        { pin: 4, label: "2A (In)" },
        { pin: 5, label: "2B (In)" },
        { pin: 6, label: "2Y (Out)" },
        { pin: 7, label: "GND" },
        { pin: 8, label: "3Y (Out)" },
        { pin: 9, label: "3A (In)" },
        { pin: 10, label: "3B (In)" },
        { pin: 11, label: "4Y (Out)" },
        { pin: 12, label: "4A (In)" },
        { pin: 13, label: "4B (In)" },
        { pin: 14, label: "VCC (+5V)" },
      ],
    },
    {
      type: "7432",
      name: "IC 7432 — Quad 2-Input OR",
      gates: 4,
      vccPin: 14,
      gndPin: 7,
      pins: [
        { pin: 1, label: "1A (In)" },
        { pin: 2, label: "1B (In)" },
        { pin: 3, label: "1Y (Out)" },
        { pin: 4, label: "2A (In)" },
        { pin: 5, label: "2B (In)" },
        { pin: 6, label: "2Y (Out)" },
        { pin: 7, label: "GND" },
        { pin: 8, label: "3Y (Out)" },
        { pin: 9, label: "3A (In)" },
        { pin: 10, label: "3B (In)" },
        { pin: 11, label: "4Y (Out)" },
        { pin: 12, label: "4A (In)" },
        { pin: 13, label: "4B (In)" },
        { pin: 14, label: "VCC (+5V)" },
      ],
    },
  ],
};

export interface GuidedStep {
  id: number;
  title: string;
  instruction: string;
  explanation: string;
  hint: string;
  circuitCheck?: boolean;
}

export const GUIDED_STEPS: GuidedStep[] = [
  {
    id: 1,
    title: "Understand the Boolean expression",
    instruction:
      "Review the given 4-variable SOP expression Y = Σm(2, 6, 8, 9, 10, 11, 14) with inputs A, B, C, and D.",
    explanation:
      "Each minterm corresponds to a binary combination of (A, B, C, D) where the output Y must be HIGH (1).",
    hint: "Open the K-Map & Theory section in the Guide tab to inspect all 7 minterms.",
  },
  {
    id: 2,
    title: "Simplify using K-map",
    instruction:
      "Group the 1s in the 4-variable K-map into two quads to obtain the simplified expression Y = AB' + CD'.",
    explanation:
      "Row AB = 10 gives AB' and column CD = 10 gives CD'. Simplifying reduces the circuit to 5 basic gates.",
    hint: "Use the interactive K-map in the Guide tab and reveal the simplification steps.",
  },
  {
    id: 3,
    title: "Identify required ICs",
    instruction:
      "Select the three 74-series TTL ICs needed: 7404 (NOT), 7408 (AND), and 7432 (OR).",
    explanation:
      "We need 2 inverters for B' and D', 2 AND gates for AB' and CD', and 1 OR gate to sum them.",
    hint: "Check the IC Pinouts section to confirm each IC is a 14-pin DIP package.",
  },
  {
    id: 4,
    title: "Insert the 7404, 7408 and 7432",
    instruction:
      "Place IC 7404, IC 7408, and IC 7432 into separate IC sockets/slots on the trainer kit.",
    explanation:
      "Ensure the notch on each IC faces the same reference direction so Pin 1 and Pin 14 align properly.",
    hint: "Insert 7404, 7408, and 7432 into slots 1, 2, and 3 on the trainer kit.",
    circuitCheck: true,
  },
  {
    id: 5,
    title: "Connect VCC and GND",
    instruction:
      "Wire Pin 14 of each inserted IC to +5V (VCC:1) and Pin 7 of each IC to Ground (GND:1).",
    explanation:
      "All 74xx TTL ICs require a regulated +5V supply at Pin 14 and 0V ground reference at Pin 7 to operate.",
    hint: "Use red wires for +5V (Pin 14) and black/dark wires for GND (Pin 7).",
    circuitCheck: true,
  },
  {
    id: 6,
    title: "Connect inputs B and D to the inverter",
    instruction:
      "Wire input switch B (IN:2) to IC 7404 Pin 1 (output B' at Pin 2) and switch D (IN:4) to IC 7404 Pin 3 (output D' at Pin 4).",
    explanation:
      "Inverting B and D first provides the complemented literals B' and D' needed by the AND gates.",
    hint: "IN:2 → 7404 Pin 1 (1A), IN:4 → 7404 Pin 3 (2A).",
    circuitCheck: true,
  },
  {
    id: 7,
    title: "Connect A and B' to the first AND gate",
    instruction:
      "Wire switch A (IN:1) to IC 7408 Pin 1 and inverted B' (7404 Pin 2) to IC 7408 Pin 2. Output AB' appears at Pin 3.",
    explanation:
      "The first 2-input AND gate in IC 7408 computes the product term AB'.",
    hint: "IN:1 → 7408 Pin 1, and 7404 Pin 2 → 7408 Pin 2.",
    circuitCheck: true,
  },
  {
    id: 8,
    title: "Connect C and D' to the second AND gate",
    instruction:
      "Wire switch C (IN:3) to IC 7408 Pin 4 and inverted D' (7404 Pin 4) to IC 7408 Pin 5. Output CD' appears at Pin 6.",
    explanation:
      "The second 2-input AND gate in IC 7408 computes the product term CD'.",
    hint: "IN:3 → 7408 Pin 4, and 7404 Pin 4 → 7408 Pin 5.",
    circuitCheck: true,
  },
  {
    id: 9,
    title: "Connect both AND outputs to the OR gate",
    instruction:
      "Wire IC 7408 Pin 3 (AB') to IC 7432 Pin 1, and IC 7408 Pin 6 (CD') to IC 7432 Pin 2.",
    explanation:
      "The 2-input OR gate in IC 7432 sums the two product terms to produce Y = AB' + CD' at Pin 3.",
    hint: "7408 Pin 3 → 7432 Pin 1, and 7408 Pin 6 → 7432 Pin 2.",
    circuitCheck: true,
  },
  {
    id: 10,
    title: "Connect OR output to LED 1",
    instruction:
      "Wire IC 7432 Pin 3 (output Y) to LED 1 (OUT:1) on the trainer kit.",
    explanation:
      "LED 1 will glow (HIGH = 1) whenever Y = 1 and stay off (LOW = 0) when Y = 0.",
    hint: "Connect 7432 Pin 3 → OUT:1.",
    circuitCheck: true,
  },
  {
    id: 11,
    title: "Switch on the power",
    instruction:
      "Turn ON the +5V DC power switch on the digital IC trainer kit.",
    explanation:
      "Energizing the board supplies +5V to all connected ICs so logic levels propagate to LED 1.",
    hint: "Click the POWER button on the trainer kit.",
    circuitCheck: true,
  },
  {
    id: 12,
    title: "Change input combinations",
    instruction:
      "Toggle switches A, B, C, and D across different binary combinations and observe LED 1.",
    explanation:
      "For example, setting ABCD = 1000 (A=1, B=0, C=0, D=0) makes AB' = 1 so LED 1 should turn ON.",
    hint: "Try toggling switch A (IN:1) to 1 while B, C, D remain 0.",
    circuitCheck: true,
  },
  {
    id: 13,
    title: "Record observations",
    instruction:
      "Open the Observations tab and record the observed LED 1 output for input combinations.",
    explanation:
      "Comparing your live observations against expected Y confirms whether each minterm behaves correctly.",
    hint: "Use 'Record Current' in the Observations tab to log the live simulator output.",
  },
  {
    id: 14,
    title: "Verify the circuit",
    instruction:
      "Click 'Check Circuit' in the bottom bar to run automated 16-combination truth table verification.",
    explanation:
      "Verification tests all 16 combinations from 0000 to 1111 and checks for wiring or logic faults.",
    hint: "Click the 'Check Circuit' button in the bottom status bar.",
    circuitCheck: true,
  },
  {
    id: 15,
    title: "Complete viva",
    instruction:
      "Open the Viva tab, answer the 5 randomized questions, and review your Experiment Results.",
    explanation:
      "The viva assesses your understanding of K-map minimization, IC pinouts, and circuit troubleshooting.",
    hint: "Switch to the Viva tab and click 'Start Viva Session'.",
  },
];

/**
 * Dynamically maps IC types to their actual installed slots when generating
 * terminal highlights for the simulator.
 */
export function getStepTerminalHighlights(
  stepId: number,
  state: SimulatorState | null
): string[] {
  const findSlot = (type: string, fallback: number) =>
    state?.ics.find((ic) => ic.type === type)?.slot ?? fallback;

  const s7404 = findSlot("7404", 1);
  const s7408 = findSlot("7408", 2);
  const s7432 = findSlot("7432", 3);

  switch (stepId) {
    case 4:
      return [`SLOT:${s7404}:PIN:1`, `SLOT:${s7408}:PIN:1`, `SLOT:${s7432}:PIN:1`];
    case 5:
      return [
        `VCC:${s7404}`,
        `GND:${s7404}`,
        `VCC:${s7408}`,
        `GND:${s7408}`,
        `VCC:${s7432}`,
        `GND:${s7432}`,
        `SLOT:${s7404}:PIN:14`,
        `SLOT:${s7404}:PIN:7`,
        `SLOT:${s7408}:PIN:14`,
        `SLOT:${s7408}:PIN:7`,
        `SLOT:${s7432}:PIN:14`,
        `SLOT:${s7432}:PIN:7`,
      ];
    case 6:
      return [
        "IN:2",
        "IN:4",
        `SLOT:${s7404}:PIN:1`,
        `SLOT:${s7404}:PIN:2`,
        `SLOT:${s7404}:PIN:3`,
        `SLOT:${s7404}:PIN:4`,
      ];
    case 7:
      return [
        "IN:1",
        `SLOT:${s7404}:PIN:2`,
        `SLOT:${s7408}:PIN:1`,
        `SLOT:${s7408}:PIN:2`,
        `SLOT:${s7408}:PIN:3`,
      ];
    case 8:
      return [
        "IN:3",
        `SLOT:${s7404}:PIN:4`,
        `SLOT:${s7408}:PIN:4`,
        `SLOT:${s7408}:PIN:5`,
        `SLOT:${s7408}:PIN:6`,
      ];
    case 9:
      return [
        `SLOT:${s7408}:PIN:3`,
        `SLOT:${s7408}:PIN:6`,
        `SLOT:${s7432}:PIN:1`,
        `SLOT:${s7432}:PIN:2`,
        `SLOT:${s7432}:PIN:3`,
      ];
    case 10:
      return [`SLOT:${s7432}:PIN:3`, "OUT:1"];
    case 11:
      return ["VCC:5", "VCC:1"];
    case 12:
      return ["IN:1", "IN:2", "IN:3", "IN:4", "OUT:1"];
    default:
      return [];
  }
}

/**
 * Evaluates whether a circuit-related step has actual evidence in SimulatorState.
 * Never marks a circuit-related step complete without evidence.
 */
export function hasStepEvidence(
  stepId: number,
  state: SimulatorState | null,
  extras: {
    inputChangedCount: number;
    recordedCount: number;
    vivaCompleted: boolean;
  }
): boolean {
  if (!state) return false;
  const has7404 = state.ics.some((i) => i.type === "7404");
  const has7408 = state.ics.some((i) => i.type === "7408");
  const has7432 = state.ics.some((i) => i.type === "7432");
  const s7404 = state.ics.find((i) => i.type === "7404")?.slot;
  const s7408 = state.ics.find((i) => i.type === "7408")?.slot;
  const s7432 = state.ics.find((i) => i.type === "7432")?.slot;

  const isPowerPin = (term: string) =>
    term.endsWith(":PIN:7") || term.endsWith(":PIN:14");

  const hasWireTouching = (term: string) =>
    state.wires.some((w) => w.from === term || w.to === term);

  const hasWireBetweenPrefixes = (aPrefix: string, bPrefix: string) =>
    state.wires.some(
      (w) =>
        (w.from.startsWith(aPrefix) && w.to.startsWith(bPrefix)) ||
        (w.to.startsWith(aPrefix) && w.from.startsWith(bPrefix))
    );

  const countSignalWiresBetweenSlots = (slotA: number, slotB: number) =>
    state.wires.filter((w) => {
      if (isPowerPin(w.from) || isPowerPin(w.to)) return false;
      const pA = `SLOT:${slotA}:`;
      const pB = `SLOT:${slotB}:`;
      return (
        (w.from.startsWith(pA) && w.to.startsWith(pB)) ||
        (w.to.startsWith(pA) && w.from.startsWith(pB))
      );
    }).length;

  // Check electrical net reachability across wires (including internal VCC and GND buses)
  const isConnectedToBus = (startTerminal: string, busPrefix: "VCC:" | "GND:"): boolean => {
    const visited = new Set<string>([startTerminal]);
    const queue: string[] = [startTerminal];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.startsWith(busPrefix)) return true;
      for (const w of state.wires) {
        if (w.from === cur && !visited.has(w.to)) {
          visited.add(w.to);
          queue.push(w.to);
        } else if (w.to === cur && !visited.has(w.from)) {
          visited.add(w.from);
          queue.push(w.from);
        }
      }
    }
    return false;
  };

  switch (stepId) {
    case 4:
      return has7404 && has7408 && has7432;
    case 5: {
      if (s7404 === undefined || s7408 === undefined || s7432 === undefined) {
        return false;
      }
      const hasPowerFault = state.diagnostics.some(
        (d) => d.code === "POWER_SHORT" || d.code === "REVERSED_POWER"
      );
      if (hasPowerFault) return false;
      return [s7404, s7408, s7432].every(
        (slot) =>
          isConnectedToBus(`SLOT:${slot}:PIN:14`, "VCC:") &&
          isConnectedToBus(`SLOT:${slot}:PIN:7`, "GND:")
      );
    }
    case 6:
      return (
        s7404 !== undefined &&
        hasWireBetweenPrefixes("IN:2", `SLOT:${s7404}:`) &&
        hasWireBetweenPrefixes("IN:4", `SLOT:${s7404}:`)
      );
    case 7:
      return (
        s7404 !== undefined &&
        s7408 !== undefined &&
        hasWireBetweenPrefixes("IN:1", `SLOT:${s7408}:`) &&
        countSignalWiresBetweenSlots(s7404, s7408) >= 1
      );
    case 8:
      return (
        s7404 !== undefined &&
        s7408 !== undefined &&
        hasWireBetweenPrefixes("IN:3", `SLOT:${s7408}:`) &&
        countSignalWiresBetweenSlots(s7404, s7408) >= 2
      );
    case 9:
      return (
        s7408 !== undefined &&
        s7432 !== undefined &&
        countSignalWiresBetweenSlots(s7408, s7432) >= 2
      );
    case 10:
      return (
        s7432 !== undefined &&
        hasWireTouching("OUT:1") &&
        hasWireBetweenPrefixes(`SLOT:${s7432}:`, "OUT:1")
      );
    case 11:
      return state.power;
    case 12:
      return state.power && extras.inputChangedCount > 0;
    case 13:
      return extras.recordedCount > 0;
    case 14:
      return state.truthTable.length === 16 && state.isCorrect;
    case 15:
      return extras.vivaCompleted;
    default:
      return false;
  }
}
