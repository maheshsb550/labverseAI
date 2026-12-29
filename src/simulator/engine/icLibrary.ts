import type { ICDefinition, ICPinDef, ICType } from "../types";

/**
 * Authoritative TTL 74xx Series DIP-14 IC Library.
 * Pinouts verified against standard TI SN7404 / SN7408 / SN7432 datasheets.
 *
 * Alignment convention in 16-terminal vertical trainer sockets:
 *   14-pin ICs are top-aligned (orientation notch at top).
 *   Left column rows 1–7  => Pins 1..7  (SLOT:s:PIN:1 .. SLOT:s:PIN:7)
 *   Right column rows 7–1 => Pins 8..14 (SLOT:s:PIN:8 .. SLOT:s:PIN:14)
 *   Bottom row 8 L/R      => Unused 16-pin extension terminals (SLOT:s:PIN:15, SLOT:s:PIN:16)
 */

export const IC_LIBRARY: Record<ICType, ICDefinition> = {
  "7404": {
    type: "7404",
    name: "7404 Hex Inverter",
    shortName: "NOT",
    family: "74LS04 / SN7404",
    pinCount: 14,
    description: "Six independent single-input NOT (inverter) gates. Output Y = A'.",
    vccPin: 14,
    gndPin: 7,
    pins: {
      1: { pin: 1, name: "1A", role: "input", gateIndex: 1, description: "Gate 1 Input" },
      2: { pin: 2, name: "1Y", role: "output", gateIndex: 1, description: "Gate 1 Output (1A')" },
      3: { pin: 3, name: "2A", role: "input", gateIndex: 2, description: "Gate 2 Input" },
      4: { pin: 4, name: "2Y", role: "output", gateIndex: 2, description: "Gate 2 Output (2A')" },
      5: { pin: 5, name: "3A", role: "input", gateIndex: 3, description: "Gate 3 Input" },
      6: { pin: 6, name: "3Y", role: "output", gateIndex: 3, description: "Gate 3 Output (3A')" },
      7: { pin: 7, name: "GND", role: "gnd", description: "Ground (0V)" },
      8: { pin: 8, name: "4Y", role: "output", gateIndex: 4, description: "Gate 4 Output (4A')" },
      9: { pin: 9, name: "4A", role: "input", gateIndex: 4, description: "Gate 4 Input" },
      10: { pin: 10, name: "5Y", role: "output", gateIndex: 5, description: "Gate 5 Output (5A')" },
      11: { pin: 11, name: "5A", role: "input", gateIndex: 5, description: "Gate 5 Input" },
      12: { pin: 12, name: "6Y", role: "output", gateIndex: 6, description: "Gate 6 Output (6A')" },
      13: { pin: 13, name: "6A", role: "input", gateIndex: 6, description: "Gate 6 Input" },
      14: { pin: 14, name: "VCC", role: "vcc", description: "Positive Supply (+5V)" },
    },
    gates: [
      { index: 1, op: "NOT", inputs: [1], output: 2 },
      { index: 2, op: "NOT", inputs: [3], output: 4 },
      { index: 3, op: "NOT", inputs: [5], output: 6 },
      { index: 4, op: "NOT", inputs: [9], output: 8 },
      { index: 5, op: "NOT", inputs: [11], output: 10 },
      { index: 6, op: "NOT", inputs: [13], output: 12 },
    ],
  },

  "7408": {
    type: "7408",
    name: "7408 Quad 2-Input AND",
    shortName: "AND",
    family: "74LS08 / SN7408",
    pinCount: 14,
    description: "Four independent 2-input AND gates. Output Y = A · B.",
    vccPin: 14,
    gndPin: 7,
    pins: {
      1: { pin: 1, name: "1A", role: "input", gateIndex: 1, description: "Gate 1 Input A" },
      2: { pin: 2, name: "1B", role: "input", gateIndex: 1, description: "Gate 1 Input B" },
      3: { pin: 3, name: "1Y", role: "output", gateIndex: 1, description: "Gate 1 Output (1A · 1B)" },
      4: { pin: 4, name: "2A", role: "input", gateIndex: 2, description: "Gate 2 Input A" },
      5: { pin: 5, name: "2B", role: "input", gateIndex: 2, description: "Gate 2 Input B" },
      6: { pin: 6, name: "2Y", role: "output", gateIndex: 2, description: "Gate 2 Output (2A · 2B)" },
      7: { pin: 7, name: "GND", role: "gnd", description: "Ground (0V)" },
      8: { pin: 8, name: "3Y", role: "output", gateIndex: 3, description: "Gate 3 Output (3A · 3B)" },
      9: { pin: 9, name: "3A", role: "input", gateIndex: 3, description: "Gate 3 Input A" },
      10: { pin: 10, name: "3B", role: "input", gateIndex: 3, description: "Gate 3 Input B" },
      11: { pin: 11, name: "4Y", role: "output", gateIndex: 4, description: "Gate 4 Output (4A · 4B)" },
      12: { pin: 12, name: "4A", role: "input", gateIndex: 4, description: "Gate 4 Input A" },
      13: { pin: 13, name: "4B", role: "input", gateIndex: 4, description: "Gate 4 Input B" },
      14: { pin: 14, name: "VCC", role: "vcc", description: "Positive Supply (+5V)" },
    },
    gates: [
      { index: 1, op: "AND", inputs: [1, 2], output: 3 },
      { index: 2, op: "AND", inputs: [4, 5], output: 6 },
      { index: 3, op: "AND", inputs: [9, 10], output: 8 },
      { index: 4, op: "AND", inputs: [12, 13], output: 11 },
    ],
  },

  "7432": {
    type: "7432",
    name: "7432 Quad 2-Input OR",
    shortName: "OR",
    family: "74LS32 / SN7432",
    pinCount: 14,
    description: "Four independent 2-input OR gates. Output Y = A + B.",
    vccPin: 14,
    gndPin: 7,
    pins: {
      1: { pin: 1, name: "1A", role: "input", gateIndex: 1, description: "Gate 1 Input A" },
      2: { pin: 2, name: "1B", role: "input", gateIndex: 1, description: "Gate 1 Input B" },
      3: { pin: 3, name: "1Y", role: "output", gateIndex: 1, description: "Gate 1 Output (1A + 1B)" },
      4: { pin: 4, name: "2A", role: "input", gateIndex: 2, description: "Gate 2 Input A" },
      5: { pin: 5, name: "2B", role: "input", gateIndex: 2, description: "Gate 2 Input B" },
      6: { pin: 6, name: "2Y", role: "output", gateIndex: 2, description: "Gate 2 Output (2A + 2B)" },
      7: { pin: 7, name: "GND", role: "gnd", description: "Ground (0V)" },
      8: { pin: 8, name: "3Y", role: "output", gateIndex: 3, description: "Gate 3 Output (3A + 3B)" },
      9: { pin: 9, name: "3A", role: "input", gateIndex: 3, description: "Gate 3 Input A" },
      10: { pin: 10, name: "3B", role: "input", gateIndex: 3, description: "Gate 3 Input B" },
      11: { pin: 11, name: "4Y", role: "output", gateIndex: 4, description: "Gate 4 Output (4A + 4B)" },
      12: { pin: 12, name: "4A", role: "input", gateIndex: 4, description: "Gate 4 Input A" },
      13: { pin: 13, name: "4B", role: "input", gateIndex: 4, description: "Gate 4 Input B" },
      14: { pin: 14, name: "VCC", role: "vcc", description: "Positive Supply (+5V)" },
    },
    gates: [
      { index: 1, op: "OR", inputs: [1, 2], output: 3 },
      { index: 2, op: "OR", inputs: [4, 5], output: 6 },
      { index: 3, op: "OR", inputs: [9, 10], output: 8 },
      { index: 4, op: "OR", inputs: [12, 13], output: 11 },
    ],
  },
};

export const SUPPORTED_IC_TYPES: ICType[] = ["7404", "7408", "7432"];

export function isSupportedICType(type: string): type is ICType {
  return type === "7404" || type === "7408" || type === "7432";
}

export function getICDefinition(type: ICType): ICDefinition {
  return IC_LIBRARY[type];
}

export function getPinDefinition(type: ICType, pin: number): ICPinDef | undefined {
  return IC_LIBRARY[type]?.pins[pin];
}
