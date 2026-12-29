import type { SlotBounds, TerminalDef, WireColorOption } from "../types";

export const BOARD_VIEWBOX_WIDTH = 1200;
export const BOARD_VIEWBOX_HEIGHT = 760;

export const WIRE_COLORS: WireColorOption[] = [
  { name: "Blue", hex: "#2563eb" },
  { name: "Red (+5V)", hex: "#dc2626" },
  { name: "Black (GND)", hex: "#1e293b" },
  { name: "Green", hex: "#16a34a" },
  { name: "Yellow", hex: "#ca8a04" },
  { name: "Orange", hex: "#ea580c" },
  { name: "Purple", hex: "#9333ea" },
  { name: "Cyan", hex: "#0891b2" },
];

export const SLOT_CENTERS = [177, 459, 741, 1023] as const;
export const SLOT_ROW_START_Y = 304;
export const SLOT_ROW_PITCH = 28;
export const SLOT_PIN_OFFSET_X = 76;

export const OUTPUT_START_X = 398;
export const OUTPUT_SPACING_X = 79;
export const OUTPUT_LED_Y = 122;
export const OUTPUT_TERMINAL_Y = 178;

export const INPUT_START_X = 460;
export const INPUT_SPACING_X = 73;
export const INPUT_TERMINAL_Y = 602;
export const INPUT_SWITCH_Y = 664;

export const SLOT_BOUNDS: SlotBounds[] = SLOT_CENTERS.map((cx, idx) => ({
  slot: idx + 1,
  x: cx - 129,
  y: 266,
  width: 258,
  height: 256,
  socketX: cx - 38,
  socketY: 292,
  socketWidth: 76,
  socketHeight: 222,
}));

function buildTerminals(): TerminalDef[] {
  const terminals: TerminalDef[] = [];

  // 10 Output LED terminals (OUT:1 .. OUT:10)
  for (let i = 1; i <= 10; i++) {
    terminals.push({
      id: `OUT:${i}`,
      kind: "output",
      x: OUTPUT_START_X + (i - 1) * OUTPUT_SPACING_X,
      y: OUTPUT_TERMINAL_Y,
      label: `OUT ${i}`,
      index: i - 1,
      collarColor: "red",
    });
  }

  // 10 Input switch terminals (IN:1 .. IN:10)
  for (let i = 1; i <= 10; i++) {
    terminals.push({
      id: `IN:${i}`,
      kind: "input",
      x: INPUT_START_X + (i - 1) * INPUT_SPACING_X,
      y: INPUT_TERMINAL_Y,
      label: `IN ${i}`,
      index: i - 1,
      collarColor: "green",
    });
  }

  // 4 Vertical IC Mounting Sections (16 terminals each = 64 IC terminals)
  // Top-aligned 14-pin DIP convention:
  //   Rows 0..6 Left  => Pins 1..7
  //   Rows 6..0 Right => Pins 8..14
  //   Row 7 Left/Right => Unused 16-pin extension terminals (Pins 15, 16)
  SLOT_CENTERS.forEach((cx, slotIdx) => {
    const slot = slotIdx + 1;

    // Left column rows 0..6 => Pins 1..7
    for (let row = 0; row < 7; row++) {
      const pin = row + 1;
      terminals.push({
        id: `SLOT:${slot}:PIN:${pin}`,
        kind: "ic-pin",
        x: cx - SLOT_PIN_OFFSET_X,
        y: SLOT_ROW_START_Y + row * SLOT_ROW_PITCH,
        label: `S${slot} P${pin}`,
        slot,
        pin,
        collarColor: "green",
      });
    }

    // Left column row 7 => Pin 15 (NC for 14-pin IC)
    terminals.push({
      id: `SLOT:${slot}:PIN:15`,
      kind: "ic-pin",
      x: cx - SLOT_PIN_OFFSET_X,
      y: SLOT_ROW_START_Y + 7 * SLOT_ROW_PITCH,
      label: `S${slot} NC (15)`,
      slot,
      pin: 15,
      collarColor: "green",
      isUnused16Pin: true,
    });

    // Right column rows 6..0 => Pins 8..14 (bottom-up counter-clockwise)
    for (let row = 6; row >= 0; row--) {
      const pin = 14 - row; // row 6 => 8, row 0 => 14
      terminals.push({
        id: `SLOT:${slot}:PIN:${pin}`,
        kind: "ic-pin",
        x: cx + SLOT_PIN_OFFSET_X,
        y: SLOT_ROW_START_Y + row * SLOT_ROW_PITCH,
        label: `S${slot} P${pin}`,
        slot,
        pin,
        collarColor: "green",
      });
    }

    // Right column row 7 => Pin 16 (NC for 14-pin IC)
    terminals.push({
      id: `SLOT:${slot}:PIN:16`,
      kind: "ic-pin",
      x: cx + SLOT_PIN_OFFSET_X,
      y: SLOT_ROW_START_Y + 7 * SLOT_ROW_PITCH,
      label: `S${slot} NC (16)`,
      slot,
      pin: 16,
      collarColor: "green",
      isUnused16Pin: true,
    });

    // Distributed Power Rail Terminals per IC Slot
    terminals.push({
      id: `VCC:${slot}`,
      kind: "vcc",
      x: cx + SLOT_PIN_OFFSET_X,
      y: 247,
      label: `+5V (${slot})`,
      slot,
      collarColor: "red",
    });

    terminals.push({
      id: `GND:${slot}`,
      kind: "gnd",
      x: cx - SLOT_PIN_OFFSET_X,
      y: 539,
      label: `GND (${slot})`,
      slot,
      collarColor: "black",
    });
  });

  // Main Fixed Power Supply +5V and GND terminals (bottom-left)
  terminals.push({
    id: "VCC:5",
    kind: "vcc",
    x: 186,
    y: 618,
    label: "+5V MAIN",
    collarColor: "red",
  });

  terminals.push({
    id: "GND:5",
    kind: "gnd",
    x: 186,
    y: 668,
    label: "GND MAIN",
    collarColor: "black",
  });

  return terminals;
}

export const BOARD_TERMINALS: TerminalDef[] = buildTerminals();

export const TERMINAL_MAP: Record<string, TerminalDef> = Object.fromEntries(
  BOARD_TERMINALS.map((t) => [t.id, t])
);

export function getTerminalDef(id: string): TerminalDef | undefined {
  return TERMINAL_MAP[id];
}

/**
 * Deterministic hash in [-1, 1] from wire ID so overlapping patch cords naturally fan apart slightly.
 */
function hashOffset(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 500 - 1;
}

/**
 * Computes a realistic sagging cubic Bézier SVG path for a patch cord between two points.
 */
export function computeWireBezierPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed = ""
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);

  // Realistic gravity sag proportional to wire length + subtle deterministic fan offset
  const baseSag = Math.min(115, Math.max(24, dist * 0.22));
  const jitter = seed ? hashOffset(seed) * Math.min(26, dist * 0.08) : 0;

  // For nearly vertical runs, curve gracefully sideways so pins underneath remain visible
  const isMostlyVertical = Math.abs(dx) < 32 && Math.abs(dy) > 40;
  if (isMostlyVertical) {
    const bow = (dx >= 0 ? 1 : -1) * Math.min(64, Math.max(28, dist * 0.24)) + jitter;
    const cx1 = x1 + bow;
    const cy1 = y1 + dy * 0.28;
    const cx2 = x2 + bow;
    const cy2 = y2 - dy * 0.28;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  const cx1 = x1 + dx * 0.28 + jitter * 0.5;
  const cy1 = y1 + dy * 0.15 + baseSag + jitter * 0.4;
  const cx2 = x2 - dx * 0.28 - jitter * 0.5;
  const cy2 = y2 - dy * 0.15 + baseSag + jitter * 0.4;

  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}
