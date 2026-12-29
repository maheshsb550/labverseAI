import type { IoTComponentType, IoTTerminalDef, WireColorChoice } from "../types";

export const WORKSPACE_VIEWBOX_WIDTH = 1160;
export const WORKSPACE_VIEWBOX_HEIGHT = 650;

export const IOT_WIRE_COLORS: WireColorChoice[] = [
  { name: "Red (+3.3V)", hex: "#dc2626" },
  { name: "Black (GND)", hex: "#1e293b" },
  { name: "Blue (ADC)", hex: "#2563eb" },
  { name: "Green (GPIO)", hex: "#16a34a" },
  { name: "Yellow", hex: "#ca8a04" },
  { name: "Orange", hex: "#ea580c" },
  { name: "Purple", hex: "#9333ea" },
  { name: "Cyan", hex: "#0891b2" },
];

// ================= ESP32 DEVKIT V1 LAYOUT (LEFT SIDE) =================
export const ESP32_BOARD = {
  x: 68,
  y: 78,
  width: 244,
  height: 492,
  leftPinX: 84,
  rightPinX: 296,
  pinStartY: 162,
  pinPitchY: 25.5,
} as const;

interface EspPinSpec {
  id: string;
  label: string;
  gpio?: number;
  guideId?: string;
  role: IoTTerminalDef["pinRole"];
}

// Standard 30-pin ESP32 DevKit V1 pinout (left column top-to-bottom, right column top-to-bottom)
export const ESP32_LEFT_PINS: readonly EspPinSpec[] = [
  { id: "ESP:EN", label: "EN", role: "control" },
  { id: "ESP:VP", label: "VP (36)", gpio: 36, role: "adc" },
  { id: "ESP:VN", label: "VN (39)", gpio: 39, role: "adc" },
  { id: "ESP:GPIO34", label: "D34", gpio: 34, guideId: "iot-gpio34", role: "adc" },
  { id: "ESP:GPIO35", label: "D35", gpio: 35, role: "adc" },
  { id: "ESP:GPIO32", label: "D32", gpio: 32, role: "adc" },
  { id: "ESP:GPIO33", label: "D33", gpio: 33, role: "adc" },
  { id: "ESP:GPIO25", label: "D25", gpio: 25, role: "gpio" },
  { id: "ESP:GPIO26", label: "D26", gpio: 26, role: "gpio" },
  { id: "ESP:GPIO27", label: "D27", gpio: 27, role: "gpio" },
  { id: "ESP:GPIO14", label: "D14", gpio: 14, role: "gpio" },
  { id: "ESP:GPIO12", label: "D12", gpio: 12, role: "gpio" },
  { id: "ESP:GPIO13", label: "D13", gpio: 13, role: "gpio" },
  { id: "ESP:GND1", label: "GND", guideId: "iot-gnd", role: "gnd" },
  { id: "ESP:VIN", label: "VIN", role: "power" },
];

export const ESP32_RIGHT_PINS: readonly EspPinSpec[] = [
  { id: "ESP:GPIO23", label: "D23", gpio: 23, guideId: "iot-gpio23", role: "gpio" },
  { id: "ESP:GPIO22", label: "D22", gpio: 22, role: "gpio" },
  { id: "ESP:TX0", label: "TX0", gpio: 1, role: "gpio" },
  { id: "ESP:RX0", label: "RX0", gpio: 3, role: "gpio" },
  { id: "ESP:GPIO21", label: "D21", gpio: 21, role: "gpio" },
  { id: "ESP:GPIO19", label: "D19", gpio: 19, role: "gpio" },
  { id: "ESP:GPIO18", label: "D18", gpio: 18, role: "gpio" },
  { id: "ESP:GPIO5", label: "D5", gpio: 5, role: "gpio" },
  { id: "ESP:GPIO17", label: "TX2", gpio: 17, role: "gpio" },
  { id: "ESP:GPIO16", label: "RX2", gpio: 16, role: "gpio" },
  { id: "ESP:GPIO4", label: "D4", gpio: 4, role: "gpio" },
  { id: "ESP:GPIO2", label: "D2", gpio: 2, role: "gpio" },
  { id: "ESP:GPIO15", label: "D15", gpio: 15, role: "gpio" },
  { id: "ESP:GND2", label: "GND", role: "gnd" },
  { id: "ESP:3V3", label: "3V3", guideId: "iot-3v3", role: "power" },
];

// ================= SOLDERLESS BREADBOARD LAYOUT (RIGHT SIDE) =================
export const BREADBOARD = {
  x: 416,
  y: 126,
  width: 696,
  height: 392,
  cols: 30,
  colStartX: 462,
  colPitchX: 21,
  topRailPosY: 162,
  topRailNegY: 184,
  topRows: ["a", "b", "c", "d", "e"] as const,
  topRowStartY: 226,
  rowPitchY: 20,
  bottomRows: ["f", "g", "h", "i", "j"] as const,
  bottomRowStartY: 344,
  bottomRailPosY: 462,
  bottomRailNegY: 484,
} as const;

export const RAIL_HOLE_COLS: readonly number[] = [
  2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24, 26, 27, 28, 29,
];

export interface ComponentSpanSpec {
  type: IoTComponentType;
  name: string;
  shortName: string;
  description: string;
  colSpan: number;
  defaultRow: "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j";
  guideId: string;
}

export const IOT_COMPONENT_SPECS: Record<IoTComponentType, ComponentSpanSpec> = {
  ldr: {
    type: "ldr",
    name: "LDR Photoresistor",
    shortName: "LDR",
    description: "Light-dependent resistor (CdS): ~100 kΩ dark, ~500 Ω bright sunlight.",
    colSpan: 4,
    defaultRow: "e",
    guideId: "iot-ldr",
  },
  "resistor-10k": {
    type: "resistor-10k",
    name: "10 kΩ Resistor",
    shortName: "10kΩ",
    description: "Pull-down resistor (Brown-Black-Orange-Gold) forming the LDR voltage divider.",
    colSpan: 4,
    defaultRow: "d",
    guideId: "iot-resistor-10k",
  },
  "resistor-220": {
    type: "resistor-220",
    name: "220 Ω Resistor",
    shortName: "220Ω",
    description: "Current-limiting resistor (Red-Red-Brown-Gold) protecting the street-light LED.",
    colSpan: 4,
    defaultRow: "e",
    guideId: "iot-resistor-220",
  },
  led: {
    type: "led",
    name: "Street Light LED",
    shortName: "LED",
    description: "5mm warm-white/amber street lamp LED. Polarized: Anode (+) to cathode (-).",
    colSpan: 2,
    defaultRow: "d",
    guideId: "iot-led",
  },
};

export const COMPONENT_TYPES_ORDER: IoTComponentType[] = [
  "ldr",
  "resistor-10k",
  "resistor-220",
  "led",
];

function buildIoTTerminals(): IoTTerminalDef[] {
  const list: IoTTerminalDef[] = [];

  // ESP32 Left Pins
  ESP32_LEFT_PINS.forEach((p, idx) => {
    list.push({
      id: p.id,
      kind: "esp32",
      x: ESP32_BOARD.leftPinX,
      y: ESP32_BOARD.pinStartY + idx * ESP32_BOARD.pinPitchY,
      label: `ESP32 ${p.label}`,
      shortLabel: p.label,
      stripId: p.role === "gnd" ? "ESP:GND_BUS" : p.id,
      gpio: p.gpio,
      guideId: p.guideId,
      pinRole: p.role,
    });
  });

  // ESP32 Right Pins
  ESP32_RIGHT_PINS.forEach((p, idx) => {
    list.push({
      id: p.id,
      kind: "esp32",
      x: ESP32_BOARD.rightPinX,
      y: ESP32_BOARD.pinStartY + idx * ESP32_BOARD.pinPitchY,
      label: `ESP32 ${p.label}`,
      shortLabel: p.label,
      stripId: p.role === "gnd" ? "ESP:GND_BUS" : p.id,
      gpio: p.gpio,
      guideId: p.guideId,
      pinRole: p.role,
    });
  });

  // Breadboard Top & Bottom Power Rails
  for (const c of RAIL_HOLE_COLS) {
    const x = BREADBOARD.colStartX + (c - 1) * BREADBOARD.colPitchX;
    list.push({
      id: `BB:T+:${c}`,
      kind: "bb-rail",
      x,
      y: BREADBOARD.topRailPosY,
      label: `Top +3.3V Rail (Col ${c})`,
      shortLabel: `T+${c}`,
      stripId: "RAIL:T+",
      pinRole: "rail-pos",
    });
    list.push({
      id: `BB:T-:${c}`,
      kind: "bb-rail",
      x,
      y: BREADBOARD.topRailNegY,
      label: `Top GND Rail (Col ${c})`,
      shortLabel: `T-${c}`,
      stripId: "RAIL:T-",
      pinRole: "rail-neg",
    });
    list.push({
      id: `BB:B+:${c}`,
      kind: "bb-rail",
      x,
      y: BREADBOARD.bottomRailPosY,
      label: `Bottom +3.3V Rail (Col ${c})`,
      shortLabel: `B+${c}`,
      stripId: "RAIL:B+",
      pinRole: "rail-pos",
    });
    list.push({
      id: `BB:B-:${c}`,
      kind: "bb-rail",
      x,
      y: BREADBOARD.bottomRailNegY,
      label: `Bottom GND Rail (Col ${c})`,
      shortLabel: `B-${c}`,
      stripId: "RAIL:B-",
      pinRole: "rail-neg",
    });
  }

  // Breadboard 30 columns x 10 rows (a..e top strip, f..j bottom strip)
  for (let c = 1; c <= BREADBOARD.cols; c++) {
    const x = BREADBOARD.colStartX + (c - 1) * BREADBOARD.colPitchX;
    BREADBOARD.topRows.forEach((row, rIdx) => {
      list.push({
        id: `BB:${c}:${row}`,
        kind: "bb-strip",
        x,
        y: BREADBOARD.topRowStartY + rIdx * BREADBOARD.rowPitchY,
        label: `Breadboard Col ${c} Row ${row.toUpperCase()}`,
        shortLabel: `${c}${row}`,
        stripId: `STRIP:T:${c}`,
        pinRole: "strip",
      });
    });
    BREADBOARD.bottomRows.forEach((row, rIdx) => {
      list.push({
        id: `BB:${c}:${row}`,
        kind: "bb-strip",
        x,
        y: BREADBOARD.bottomRowStartY + rIdx * BREADBOARD.rowPitchY,
        label: `Breadboard Col ${c} Row ${row.toUpperCase()}`,
        shortLabel: `${c}${row}`,
        stripId: `STRIP:B:${c}`,
        pinRole: "strip",
      });
    });
  }

  return list;
}

export const IOT_TERMINALS: IoTTerminalDef[] = buildIoTTerminals();

export const IOT_TERMINAL_MAP: Record<string, IoTTerminalDef> = Object.fromEntries(
  IOT_TERMINALS.map((t) => [t.id, t])
);

export function getIoTTerminal(id: string): IoTTerminalDef | undefined {
  return IOT_TERMINAL_MAP[id];
}

/**
 * Finds the nearest valid breadboard (col, row) for snapping a dragged component.
 */
export function findNearestBreadboardPlacement(
  svgX: number,
  svgY: number,
  type: IoTComponentType
): { holeA: string; holeB: string; colA: number; colB: number; row: string } | null {
  const span = IOT_COMPONENT_SPECS[type].colSpan;
  const minX = BREADBOARD.x - 16;
  const maxX = BREADBOARD.x + BREADBOARD.width + 16;
  const minY = BREADBOARD.topRowStartY - 22;
  const maxY = BREADBOARD.bottomRowStartY + 4 * BREADBOARD.rowPitchY + 22;

  if (svgX < minX || svgX > maxX || svgY < minY || svgY > maxY) {
    return null;
  }

  // Center component horizontally around cursor
  const rawLeftCol = Math.round((svgX - BREADBOARD.colStartX) / BREADBOARD.colPitchX + 1 - span / 2);
  const colA = Math.max(1, Math.min(BREADBOARD.cols - span, rawLeftCol));
  const colB = colA + span;

  // Choose nearest row among a..e or f..j
  let bestRow: string = "e";
  let bestDist = Infinity;

  BREADBOARD.topRows.forEach((row, idx) => {
    const ry = BREADBOARD.topRowStartY + idx * BREADBOARD.rowPitchY;
    const d = Math.abs(svgY - ry);
    if (d < bestDist) {
      bestDist = d;
      bestRow = row;
    }
  });
  BREADBOARD.bottomRows.forEach((row, idx) => {
    const ry = BREADBOARD.bottomRowStartY + idx * BREADBOARD.rowPitchY;
    const d = Math.abs(svgY - ry);
    if (d < bestDist) {
      bestDist = d;
      bestRow = row;
    }
  });

  return {
    holeA: `BB:${colA}:${bestRow}`,
    holeB: `BB:${colB}:${bestRow}`,
    colA,
    colB,
    row: bestRow,
  };
}

function hashWire(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 500 - 1;
}

/**
 * Computes a smooth curved jumper-wire SVG path with realistic gravity/arc loft.
 */
export function computeJumperWirePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed = ""
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const jitter = seed ? hashWire(seed) * Math.min(22, dist * 0.07) : 0;

  // Short vertical jumps on the breadboard bow gently sideways
  if (Math.abs(dx) < 28 && Math.abs(dy) > 25) {
    const bow = (dx >= 0 ? 1 : -1) * Math.min(46, Math.max(22, dist * 0.25)) + jitter;
    const cx1 = x1 + bow;
    const cy1 = y1 + dy * 0.3;
    const cx2 = x2 + bow;
    const cy2 = y2 - dy * 0.3;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  // Long wires between ESP32 and breadboard arch cleanly upward/downward for readability
  const arc = Math.min(86, Math.max(22, dist * 0.18));
  const sign = y1 + y2 > WORKSPACE_VIEWBOX_HEIGHT ? 1 : -1;
  const cx1 = x1 + dx * 0.28 + jitter * 0.4;
  const cy1 = y1 + dy * 0.14 + sign * arc + jitter * 0.35;
  const cx2 = x2 - dx * 0.28 - jitter * 0.4;
  const cy2 = y2 - dy * 0.14 + sign * arc + jitter * 0.35;

  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}
