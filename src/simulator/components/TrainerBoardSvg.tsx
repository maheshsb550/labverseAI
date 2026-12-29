import React, { useMemo, useState } from "react";
import type {
  CircuitEvaluation,
  ICType,
  LogicValue,
  PlacedIC,
  TerminalDef,
  Wire,
} from "../types";
import {
  BOARD_TERMINALS,
  BOARD_VIEWBOX_HEIGHT,
  BOARD_VIEWBOX_WIDTH,
  INPUT_SPACING_X,
  INPUT_START_X,
  INPUT_SWITCH_Y,
  OUTPUT_LED_Y,
  OUTPUT_SPACING_X,
  OUTPUT_START_X,
  SLOT_BOUNDS,
  SLOT_CENTERS,
  SLOT_PIN_OFFSET_X,
  SLOT_ROW_PITCH,
  SLOT_ROW_START_Y,
  TERMINAL_MAP,
  computeWireBezierPath,
} from "../engine/boardLayout";
import { EXPERIMENT_1A_INPUT_LABELS } from "../engine/experiment1A";
import { getICDefinition, getPinDefinition } from "../engine/icLibrary";

export interface HoverTooltipInfo {
  title: string;
  subtitle?: string;
  detail?: string;
  logicValue?: LogicValue;
  clientX: number;
  clientY: number;
}

export interface DraggingICState {
  type: ICType;
  sourceIcId?: string;
  svgX: number;
  svgY: number;
  hoveredSlot: number | null;
}

interface TrainerBoardSvgProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  mode: "guided" | "practice";
  power: boolean;
  inputs: number[];
  ics: PlacedIC[];
  wires: Wire[];
  evaluation: CircuitEvaluation;
  selectedWireId: string | null;
  selectedIcId: string | null;
  activeWireStart: string | null;
  activeWireColor: string;
  wireCursorSvg: { x: number; y: number } | null;
  hoveredTerminalId: string | null;
  highlightedTerminalIds: string[];
  pendingIcType: ICType | null;
  draggingIc: DraggingICState | null;
  showPinLabels: boolean;
  zoom: number;
  pan: { x: number; y: number };
  onTerminalPointerDown: (e: React.PointerEvent, terminalId: string) => void;
  onTerminalPointerUp: (e: React.PointerEvent, terminalId: string) => void;
  onTerminalHover: (terminalId: string | null, info: HoverTooltipInfo | null) => void;
  onWireClick: (e: React.MouseEvent, wireId: string) => void;
  onWireDelete: (e: React.MouseEvent, wireId: string) => void;
  onToggleSwitch: (index: number) => void;
  onTogglePower: () => void;
  onSlotClick: (slot: number) => void;
  onIcPointerDown: (e: React.PointerEvent, ic: PlacedIC) => void;
  onBoardPointerDown: (e: React.PointerEvent) => void;
  onHoverInfo: (info: HoverTooltipInfo | null) => void;
}

function formatLogicLabel(v: LogicValue): string {
  if (v === 1) return "HIGH (1)";
  if (v === 0) return "LOW (0)";
  if (v === "X") return "UNKNOWN / CONFLICT (X)";
  return "FLOATING / UNDRIVEN (Z)";
}

function getTerminalTooltip(
  term: TerminalDef,
  icsBySlot: Map<number, PlacedIC>,
  evaluation: CircuitEvaluation,
  mode: "guided" | "practice"
): Omit<HoverTooltipInfo, "clientX" | "clientY"> {
  const val = evaluation.terminalValues[term.id] ?? "Z";
  if (term.kind === "input" && term.index !== undefined) {
    const expLabel =
      term.index < 4 ? ` — Input ${EXPERIMENT_1A_INPUT_LABELS[term.index]}` : "";
    return {
      title: `Switch ${term.index + 1} (${term.id})${expLabel}`,
      subtitle: "Logic Input Terminal",
      detail: "Click or drag to connect patch cord",
      logicValue: val,
    };
  }
  if (term.kind === "output" && term.index !== undefined) {
    const expLabel = term.index === 0 ? " — Output Y" : "";
    return {
      title: `LED ${term.index + 1} (${term.id})${expLabel}`,
      subtitle: "Logic Output Indicator",
      detail:
        mode === "guided" && term.index === 0
          ? "Target LED for Y = AB' + CD'"
          : "Connect gate output here to monitor logic level",
      logicValue: val,
    };
  }
  if (term.kind === "vcc") {
    return {
      title: `+5V Supply (${term.id})`,
      subtitle: "Fixed Regulated +5V Rail",
      detail: "Connect to IC Pin 14 (VCC)",
      logicValue: val,
    };
  }
  if (term.kind === "gnd") {
    return {
      title: `Ground 0V (${term.id})`,
      subtitle: "Common Ground Bus",
      detail: "Connect to IC Pin 7 (GND)",
      logicValue: val,
    };
  }
  // IC pin terminal
  const slot = term.slot!;
  const pin = term.pin!;
  const placed = icsBySlot.get(slot);
  if (term.isUnused16Pin) {
    return {
      title: `Slot ${slot} Bottom Terminal (${term.id})`,
      subtitle: placed
        ? `Unused (NC) for 14-pin ${placed.type}`
        : "16-pin Socket Extension (Unused for 14-pin DIP)",
      detail: "14-pin ICs are top-aligned and occupy Pins 1–14",
      logicValue: val,
    };
  }
  if (placed) {
    const pinDef = getPinDefinition(placed.type, pin);
    return {
      title: `${placed.type} Pin ${pin} — ${pinDef?.name ?? ""} (${term.id})`,
      subtitle: pinDef?.description ?? `Slot ${slot} Pin ${pin}`,
      detail: `IC ${placed.type} in Slot ${slot}`,
      logicValue: val,
    };
  }
  return {
    title: `Socket ${slot} Pin ${pin} (${term.id})`,
    subtitle: "Empty IC Socket Terminal",
    detail: "Insert a 7404, 7408, or 7432 IC into this socket",
    logicValue: val,
  };
}

export const TrainerBoardSvg: React.FC<TrainerBoardSvgProps> = ({
  svgRef,
  mode,
  power,
  inputs,
  ics,
  wires,
  evaluation,
  selectedWireId,
  selectedIcId,
  activeWireStart,
  activeWireColor,
  wireCursorSvg,
  hoveredTerminalId,
  highlightedTerminalIds,
  pendingIcType,
  draggingIc,
  showPinLabels,
  zoom,
  pan,
  onTerminalPointerDown,
  onTerminalPointerUp,
  onTerminalHover,
  onWireClick,
  onWireDelete,
  onToggleSwitch,
  onTogglePower,
  onSlotClick,
  onIcPointerDown,
  onBoardPointerDown,
  onHoverInfo,
}) => {
  const [pulserPressed, setPulserPressed] = useState(false);
  const [clockStep, setClockStep] = useState(1);

  const icsBySlot = useMemo(() => {
    const map = new Map<number, PlacedIC>();
    for (const ic of ics) {
      map.set(ic.slot, ic);
    }
    return map;
  }, [ics]);

  const connectedTerminalCounts = useMemo(() => {
    const map = new Map<string, { count: number; lastColor: string }>();
    for (const w of wires) {
      const a = map.get(w.from);
      map.set(w.from, { count: (a?.count ?? 0) + 1, lastColor: w.color });
      const b = map.get(w.to);
      map.set(w.to, { count: (b?.count ?? 0) + 1, lastColor: w.color });
    }
    return map;
  }, [wires]);

  const highlightSet = useMemo(
    () => new Set(highlightedTerminalIds),
    [highlightedTerminalIds]
  );

  // Snap preview wire end to hovered terminal if valid
  const activeStartTerm = activeWireStart ? TERMINAL_MAP[activeWireStart] : undefined;
  const previewEnd = useMemo(() => {
    if (!activeStartTerm) return null;
    if (hoveredTerminalId && hoveredTerminalId !== activeStartTerm.id) {
      const ht = TERMINAL_MAP[hoveredTerminalId];
      if (ht) return { x: ht.x, y: ht.y, snapped: true };
    }
    if (wireCursorSvg) return { x: wireCursorSvg.x, y: wireCursorSvg.y, snapped: false };
    return null;
  }, [activeStartTerm, hoveredTerminalId, wireCursorSvg]);

  const clockAngles = [-115, -58, 0, 58, 115];
  const clockLabels = ["1Hz", "10Hz", "100Hz", "1kHz", "10kHz"];

  return (
    <svg
      ref={svgRef}
      className="lv-sim-svg"
      viewBox={`0 0 ${BOARD_VIEWBOX_WIDTH} ${BOARD_VIEWBOX_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={onBoardPointerDown}
      role="application"
      aria-label="Digital IC Trainer Kit Interactive Workspace"
    >
      <defs>
        {/* Outer ABS / Gunmetal Casing */}
        <linearGradient id="lv-casing-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#323b47" />
          <stop offset="50%" stopColor="#232a33" />
          <stop offset="100%" stopColor="#161b22" />
        </linearGradient>

        {/* Classic Light Blue / Pale Metallic Trainer Board Panel */}
        <linearGradient id="lv-panel-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#d2e6f5" />
          <stop offset="35%" stopColor="#c2dcef" />
          <stop offset="75%" stopColor="#b4d2e9" />
          <stop offset="100%" stopColor="#a7c8e2" />
        </linearGradient>

        {/* Subtle Brushed Metallic Sheen */}
        <linearGradient id="lv-panel-sheen" x1="0%" y1="0%" x2="100%" y2="30%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#0f2942" stopOpacity="0.08" />
        </linearGradient>

        {/* Metallic Screw Gradient */}
        <radialGradient id="lv-screw-grad" cx="35%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#f1f5f9" />
          <stop offset="55%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </radialGradient>

        {/* Cylindrical Female Terminal Collar Gradients */}
        <radialGradient id="lv-term-green" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#4ade80" />
          <stop offset="55%" stopColor="#16a34a" />
          <stop offset="100%" stopColor="#14532d" />
        </radialGradient>
        <radialGradient id="lv-term-red" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#f87171" />
          <stop offset="55%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>
        <radialGradient id="lv-term-black" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="50%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#090d14" />
        </radialGradient>

        {/* Brass inner socket sleeve */}
        <radialGradient id="lv-brass" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="60%" stopColor="#ca8a04" />
          <stop offset="100%" stopColor="#713f12" />
        </radialGradient>

        {/* Chrome Bezel for LEDs and Switches */}
        <linearGradient id="lv-chrome" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="35%" stopColor="#94a3b8" />
          <stop offset="70%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>

        {/* LED Dome Gradients */}
        <radialGradient id="lv-led-on" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#fff1f2" />
          <stop offset="28%" stopColor="#ff4d4f" />
          <stop offset="72%" stopColor="#e11d48" />
          <stop offset="100%" stopColor="#9f1239" />
        </radialGradient>
        <radialGradient id="lv-led-off" cx="35%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#7f3b44" />
          <stop offset="55%" stopColor="#4c151d" />
          <stop offset="100%" stopColor="#26080d" />
        </radialGradient>
        <radialGradient id="lv-led-unknown" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="40%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </radialGradient>
        <radialGradient id="lv-led-z" cx="35%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="60%" stopColor="#334155" />
          <stop offset="100%" stopColor="#1e293b" />
        </radialGradient>
        <radialGradient id="lv-power-led-on" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#ecfdf5" />
          <stop offset="30%" stopColor="#4ade80" />
          <stop offset="75%" stopColor="#16a34a" />
          <stop offset="100%" stopColor="#14532d" />
        </radialGradient>

        {/* Toggle Switch Bat Lever */}
        <linearGradient id="lv-bat-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#94a3b8" />
          <stop offset="35%" stopColor="#f8fafc" />
          <stop offset="65%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>

        {/* DIP IC Package Body */}
        <linearGradient id="lv-ic-body" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#2a2f36" />
          <stop offset="14%" stopColor="#1b1f25" />
          <stop offset="86%" stopColor="#161a20" />
          <stop offset="100%" stopColor="#0d1015" />
        </linearGradient>

        {/* DIP IC Metallic Leg */}
        <linearGradient id="lv-ic-leg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f1f5f9" />
          <stop offset="50%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>

        {/* Filters for realistic 2.5D depth & LED glow */}
        <filter id="lv-board-shadow" x="-5%" y="-5%" width="110%" height="112%">
          <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#020617" floodOpacity="0.55" />
        </filter>
        <filter id="lv-led-glow-red" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="5.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="lv-led-glow-amber" x="-70%" y="-70%" width="240%" height="240%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="lv-led-glow-green" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="4.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="lv-ic-shadow" x="-15%" y="-10%" width="135%" height="125%">
          <feDropShadow dx="2" dy="4" stdDeviation="3.5" floodColor="#020617" floodOpacity="0.55" />
        </filter>
        <filter id="lv-wire-shadow" x="-12%" y="-12%" width="124%" height="130%">
          <feDropShadow dx="2" dy="5" stdDeviation="2.5" floodColor="#0f172a" floodOpacity="0.34" />
        </filter>
      </defs>

      {/* Zoom & Pan Transform Group — all board hardware & wires share this exact coordinate space */}
      <g
        transform={`translate(${(BOARD_VIEWBOX_WIDTH / 2 + pan.x).toFixed(2)} ${(
          BOARD_VIEWBOX_HEIGHT / 2 +
          pan.y
        ).toFixed(2)}) scale(${zoom}) translate(${-BOARD_VIEWBOX_WIDTH / 2} ${
          -BOARD_VIEWBOX_HEIGHT / 2
        })`}
      >
        {/* ================= OUTER ENCLOSURE & FRONT PANEL ================= */}
        <g filter="url(#lv-board-shadow)">
          <rect
            x="10"
            y="10"
            width="1180"
            height="740"
            rx="20"
            fill="url(#lv-casing-grad)"
            stroke="#475569"
            strokeWidth="1.5"
          />
          {/* Inner bevel */}
          <rect
            x="22"
            y="22"
            width="1156"
            height="716"
            rx="12"
            fill="#111827"
            opacity="0.55"
          />
          {/* Light Blue Pale Metallic Front Panel */}
          <rect
            x="26"
            y="26"
            width="1148"
            height="708"
            rx="10"
            fill="url(#lv-panel-grad)"
            stroke="#64748b"
            strokeWidth="1.4"
          />
          <rect
            x="26"
            y="26"
            width="1148"
            height="708"
            rx="10"
            fill="url(#lv-panel-sheen)"
            pointerEvents="none"
          />
          {/* Subtle top specular rim */}
          <line
            x1="38"
            y1="27.5"
            x2="1162"
            y2="27.5"
            stroke="#ffffff"
            strokeOpacity="0.65"
            strokeWidth="1.5"
          />
        </g>

        {/* 4 Corner Mounting Screws */}
        {[
          [44, 44],
          [1156, 44],
          [44, 716],
          [1156, 716],
        ].map(([sx, sy], idx) => (
          <g key={idx} transform={`translate(${sx}, ${sy})`}>
            <circle r="10.5" fill="#1e293b" opacity="0.28" />
            <circle r="9" fill="url(#lv-screw-grad)" stroke="#334155" strokeWidth="1" />
            <line
              x1="-5.2"
              y1="-2.8"
              x2="5.2"
              y2="2.8"
              stroke="#334155"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <line
              x1="-2.8"
              y1="5.2"
              x2="2.8"
              y2="-5.2"
              stroke="#334155"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>
        ))}

        {/* ================= HEADER SILKSCREEN ================= */}
        <g pointerEvents="none">
          <line x1="72" y1="65" x2="1128" y2="65" stroke="#1e293b" strokeWidth="1.2" opacity="0.35" />
          <text
            x="76"
            y="53"
            className="lv-sim-silk-meta"
            textAnchor="start"
          >
            DSATM · 23ISEN33 · DDCO LAB
          </text>
          <text
            x="600"
            y="55"
            className="lv-sim-silk-title"
            textAnchor="middle"
          >
            DIGITAL IC TRAINER KIT
          </text>
          <text
            x="1124"
            y="53"
            className="lv-sim-silk-meta"
            textAnchor="end"
          >
            {mode === "guided" ? "EXP 1A: Y = AB' + CD'" : "TTL 5V BENCH"}
          </text>
        </g>

        {/* ================= UPPER-LEFT: BCD TO DECIMAL DISPLAY (INACTIVE REF) ================= */}
        <g
          className="lv-sim-inactive-module"
          onMouseEnter={(e) =>
            onHoverInfo({
              title: "BCD to 7-Segment Display",
              subtitle: "Inactive in DDCO Experiment 1A",
              detail:
                "Hardware reference module from the lab trainer kit. Experiment 1A uses Output LED 1 (OUT:1).",
              clientX: e.clientX,
              clientY: e.clientY,
            })
          }
          onMouseMove={(e) =>
            onHoverInfo({
              title: "BCD to 7-Segment Display",
              subtitle: "Inactive in DDCO Experiment 1A",
              detail:
                "Hardware reference module from the lab trainer kit. Experiment 1A uses Output LED 1 (OUT:1).",
              clientX: e.clientX,
              clientY: e.clientY,
            })
          }
          onMouseLeave={() => onHoverInfo(null)}
        >
          <rect
            x="48"
            y="78"
            width="288"
            height="136"
            rx="6"
            fill="#c6dfef"
            fillOpacity="0.45"
            stroke="#1e293b"
            strokeWidth="1.2"
          />
          <text x="192" y="95" className="lv-sim-silk-section" textAnchor="middle">
            BCD TO DECIMAL DISPLAY
          </text>

          {/* Dark Acrylic 7-Segment Window */}
          <rect
            x="92"
            y="104"
            width="200"
            height="58"
            rx="4"
            fill="#14090c"
            stroke="#334155"
            strokeWidth="1.5"
          />
          {/* Two Unlit 7-Segment Digits */}
          {[142, 214].map((dx, i) => (
            <g key={i} transform={`translate(${dx}, 112)`} opacity="0.24">
              {/* a */}
              <polygon points="4,0 24,0 21,4 7,4" fill="#ef4444" />
              {/* b */}
              <polygon points="25,1 28,4 26,19 22,17" fill="#ef4444" />
              {/* c */}
              <polygon points="22,22 25,24 23,39 19,37" fill="#ef4444" />
              {/* d */}
              <polygon points="1,40 20,40 17,36 4,36" fill="#ef4444" />
              {/* e */}
              <polygon points="1,22 4,24 2,38 0,36" fill="#ef4444" />
              {/* f */}
              <polygon points="4,2 7,4 5,18 2,16" fill="#ef4444" />
              {/* g */}
              <polygon points="5,19 21,19 19,22 6,22" fill="#ef4444" />
              {/* dp */}
              <circle cx="31" cy="39" r="2.2" fill="#ef4444" />
            </g>
          ))}

          {/* 4 Inactive BCD Input Sockets */}
          {["A (1)", "B (2)", "C (4)", "D (8)"].map((lbl, i) => {
            const tx = 96 + i * 64;
            return (
              <g key={lbl} opacity="0.7">
                <circle cx={tx} cy="182" r="8" fill="url(#lv-term-green)" stroke="#14532d" strokeWidth="1" />
                <circle cx={tx} cy="182" r="4.2" fill="#0f172a" />
                <text x={tx} y="203" className="lv-sim-silk-tiny" textAnchor="middle">
                  {lbl}
                </text>
              </g>
            );
          })}
          <text x="328" y="95" className="lv-sim-silk-badge-muted" textAnchor="end">
            REF
          </text>
        </g>

        {/* ================= UPPER-RIGHT: LOGIC OUTPUT INDICATORS (10 LEDs + 10 OUT TERMINALS) ================= */}
        <g>
          <rect
            x="354"
            y="78"
            width="798"
            height="136"
            rx="6"
            fill="#d4e8f6"
            fillOpacity="0.4"
            stroke="#1e293b"
            strokeWidth="1.2"
          />
          <text x="753" y="95" className="lv-sim-silk-section" textAnchor="middle">
            LOGIC OUTPUT INDICATORS
          </text>

          {Array.from({ length: 10 }, (_, idx) => {
            const num = idx + 1;
            const cx = OUTPUT_START_X + idx * OUTPUT_SPACING_X;
            const val: LogicValue = evaluation.outputs[idx] ?? "Z";
            const isOn = val === 1;
            const isUnknown = val === "X";
            const isZ = val === "Z";
            const isTargetY = mode === "guided" && idx === 0;

            return (
              <g key={num}>
                {isTargetY && (
                  <rect
                    x={cx - 26}
                    y={101}
                    width="52"
                    height="104"
                    rx="6"
                    fill="#2563eb"
                    fillOpacity="0.09"
                    stroke="#2563eb"
                    strokeOpacity="0.45"
                    strokeDasharray="3 2"
                    strokeWidth="1.1"
                  />
                )}

                {/* Trace line from terminal to LED */}
                <line
                  x1={cx}
                  y1={OUTPUT_LED_Y + 14}
                  x2={cx}
                  y2={166}
                  stroke="#334155"
                  strokeWidth="1.4"
                  opacity="0.55"
                />

                {/* Chrome LED Bezel */}
                <circle
                  cx={cx}
                  cy={OUTPUT_LED_Y}
                  r="13.5"
                  fill="url(#lv-chrome)"
                  stroke="#334155"
                  strokeWidth="1"
                />
                <circle cx={cx} cy={OUTPUT_LED_Y} r="10.5" fill="#0f172a" />

                {/* Active LED Halo when HIGH or UNKNOWN */}
                {isOn && (
                  <circle
                    cx={cx}
                    cy={OUTPUT_LED_Y}
                    r="16"
                    fill="#ef4444"
                    opacity="0.34"
                    filter="url(#lv-led-glow-red)"
                  />
                )}
                {isUnknown && (
                  <circle
                    cx={cx}
                    cy={OUTPUT_LED_Y}
                    r="14.5"
                    fill="#f59e0b"
                    opacity="0.35"
                    filter="url(#lv-led-glow-amber)"
                  />
                )}

                {/* LED Dome */}
                <circle
                  cx={cx}
                  cy={OUTPUT_LED_Y}
                  r="9.2"
                  fill={
                    isOn
                      ? "url(#lv-led-on)"
                      : isUnknown
                      ? "url(#lv-led-unknown)"
                      : isZ
                      ? "url(#lv-led-z)"
                      : "url(#lv-led-off)"
                  }
                  filter={
                    isOn
                      ? "url(#lv-led-glow-red)"
                      : isUnknown
                      ? "url(#lv-led-glow-amber)"
                      : undefined
                  }
                  onMouseEnter={(e) =>
                    onHoverInfo({
                      title: `Output LED ${num}${idx === 0 ? " (Y)" : ""}`,
                      subtitle: formatLogicLabel(val),
                      detail:
                        val === 1
                          ? "LED is ON (Logic HIGH)"
                          : val === 0
                          ? "LED is OFF (Logic LOW)"
                          : val === "X"
                          ? "Unknown / conflicting logic level"
                          : "Unconnected or unpowered (High-Z)",
                      logicValue: val,
                      clientX: e.clientX,
                      clientY: e.clientY,
                    })
                  }
                  onMouseLeave={() => onHoverInfo(null)}
                />

                {/* Specular highlight on LED dome */}
                <ellipse
                  cx={cx - 2.8}
                  cy={OUTPUT_LED_Y - 3.2}
                  rx="3.1"
                  ry="1.8"
                  fill="#ffffff"
                  opacity={isOn ? 0.85 : 0.35}
                  pointerEvents="none"
                />

                {isUnknown && (
                  <text
                    x={cx}
                    y={OUTPUT_LED_Y + 3.5}
                    fontSize="10"
                    fontWeight="800"
                    fill="#1c1917"
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    ?
                  </text>
                )}

                {/* Number & Y Silkscreen Label */}
                <text
                  x={cx}
                  y={152}
                  className="lv-sim-silk-pin-bold"
                  textAnchor="middle"
                  pointerEvents="none"
                >
                  {idx === 0 && mode === "guided" ? "1 (Y)" : `${num}`}
                </text>
                <text
                  x={cx}
                  y={202}
                  className="lv-sim-silk-tiny"
                  textAnchor="middle"
                  pointerEvents="none"
                >
                  {isOn ? "HI" : isUnknown ? "X" : isZ ? "Z" : "LO"}
                </text>
              </g>
            );
          })}
        </g>

        {/* ================= POWER RAILS (+5V TOP, GND BOTTOM) ================= */}
        <g pointerEvents="none">
          {/* +5V Top Rail Line */}
          <line
            x1={SLOT_CENTERS[0] + SLOT_PIN_OFFSET_X}
            y1="247"
            x2={SLOT_CENTERS[3] + SLOT_PIN_OFFSET_X}
            y2="247"
            stroke="#b91c1c"
            strokeWidth="2.4"
            strokeOpacity="0.6"
          />
          <text x="64" y="251" className="lv-sim-silk-vcc">
            +5V DC SUPPLY RAIL
          </text>
          {SLOT_CENTERS.map((cx, i) => (
            <text
              key={i}
              x={cx + SLOT_PIN_OFFSET_X - 18}
              y="251"
              className="lv-sim-silk-vcc-sm"
              textAnchor="end"
            >
              +5V
            </text>
          ))}

          {/* GND Bottom Rail Line */}
          <line
            x1={SLOT_CENTERS[0] - SLOT_PIN_OFFSET_X}
            y1="539"
            x2={SLOT_CENTERS[3] - SLOT_PIN_OFFSET_X}
            y2="539"
            stroke="#0f172a"
            strokeWidth="2.4"
            strokeOpacity="0.55"
          />
          <text x="1142" y="543" className="lv-sim-silk-gnd" textAnchor="end">
            COMMON GND RAIL (0V)
          </text>
          {SLOT_CENTERS.map((cx, i) => (
            <text
              key={i}
              x={cx - SLOT_PIN_OFFSET_X + 18}
              y="543"
              className="lv-sim-silk-gnd-sm"
              textAnchor="start"
            >
              GND
            </text>
          ))}
        </g>

        {/* ================= 4 VERTICAL IC MOUNTING SECTIONS ================= */}
        {SLOT_BOUNDS.map((sb) => {
          const cx = SLOT_CENTERS[sb.slot - 1];
          const placed = icsBySlot.get(sb.slot);
          const icPower = placed ? evaluation.icPowerStatus[placed.id] : undefined;
          const isDropHovered = draggingIc?.hoveredSlot === sb.slot;
          const isPendingValid = Boolean(pendingIcType && !placed);
          const isDropValid = Boolean(
            isDropHovered &&
              (!placed || (draggingIc?.sourceIcId && draggingIc.sourceIcId === placed.id))
          );
          const isDropInvalid = Boolean(isDropHovered && !isDropValid);

          return (
            <g key={sb.slot}>
              {/* Section Silkscreen Box */}
              <rect
                x={sb.x}
                y={sb.y}
                width={sb.width}
                height={sb.height}
                rx="6"
                fill={
                  isDropValid
                    ? "#22c55e"
                    : isDropInvalid
                    ? "#ef4444"
                    : isPendingValid
                    ? "#3b82f6"
                    : "#d8eaf7"
                }
                fillOpacity={
                  isDropValid || isDropInvalid ? 0.22 : isPendingValid ? 0.16 : 0.36
                }
                stroke={
                  isDropValid
                    ? "#16a34a"
                    : isDropInvalid
                    ? "#dc2626"
                    : isPendingValid
                    ? "#2563eb"
                    : "#1e293b"
                }
                strokeWidth={isDropHovered || isPendingValid ? 2 : 1.2}
                strokeDasharray={isPendingValid && !isDropHovered ? "5 3" : undefined}
              />

              {/* Slot Header */}
              <text
                x={cx}
                y={sb.y + 16}
                className="lv-sim-silk-slot"
                textAnchor="middle"
                pointerEvents="none"
              >
                IC SOCKET {sb.slot}
              </text>

              {/* Power status mini LED next to slot label */}
              {placed && (
                <g pointerEvents="none">
                  <circle
                    cx={sb.x + sb.width - 18}
                    cy={sb.y + 12}
                    r="4.2"
                    fill={
                      icPower?.powered
                        ? "#16a34a"
                        : icPower?.reversedPower
                        ? "#dc2626"
                        : "#f59e0b"
                    }
                    stroke="#0f172a"
                    strokeWidth="0.8"
                  />
                  <text
                    x={sb.x + sb.width - 26}
                    y={sb.y + 15}
                    className="lv-sim-silk-tiny"
                    textAnchor="end"
                  >
                    {icPower?.powered ? "PWR" : icPower?.reversedPower ? "REV!" : "NO PWR"}
                  </text>
                </g>
              )}

              {/* PCB Trace lines & Pin Numbers for all 8 rows (16 terminals) */}
              {Array.from({ length: 8 }, (_, row) => {
                const ry = SLOT_ROW_START_Y + row * SLOT_ROW_PITCH;
                const leftPin = row < 7 ? row + 1 : 15;
                const rightPin = row < 7 ? 14 - row : 16;
                const isUnusedRow = row === 7;
                const leftDef = placed && !isUnusedRow ? getPinDefinition(placed.type, leftPin) : undefined;
                const rightDef = placed && !isUnusedRow ? getPinDefinition(placed.type, rightPin) : undefined;

                return (
                  <g key={row} pointerEvents="none">
                    {/* Left trace from green terminal to socket hole */}
                    <line
                      x1={cx - SLOT_PIN_OFFSET_X + 10}
                      y1={ry}
                      x2={sb.socketX + 8}
                      y2={ry}
                      stroke="#334155"
                      strokeWidth="1.5"
                      opacity={isUnusedRow ? 0.3 : 0.65}
                    />
                    {/* Right trace from socket hole to green terminal */}
                    <line
                      x1={sb.socketX + sb.socketWidth - 8}
                      y1={ry}
                      x2={cx + SLOT_PIN_OFFSET_X - 10}
                      y2={ry}
                      stroke="#334155"
                      strokeWidth="1.5"
                      opacity={isUnusedRow ? 0.3 : 0.65}
                    />

                    {/* Left pin number */}
                    <text
                      x={cx - SLOT_PIN_OFFSET_X - 15}
                      y={ry + 3.5}
                      className={
                        isUnusedRow
                          ? "lv-sim-silk-pin-muted"
                          : leftPin === 7
                          ? "lv-sim-silk-gnd-pin"
                          : "lv-sim-silk-pin"
                      }
                      textAnchor="end"
                    >
                      {isUnusedRow ? "NC" : leftPin}
                    </text>

                    {/* Right pin number */}
                    <text
                      x={cx + SLOT_PIN_OFFSET_X + 15}
                      y={ry + 3.5}
                      className={
                        isUnusedRow
                          ? "lv-sim-silk-pin-muted"
                          : rightPin === 14
                          ? "lv-sim-silk-vcc-pin"
                          : "lv-sim-silk-pin"
                      }
                      textAnchor="start"
                    >
                      {isUnusedRow ? "NC" : rightPin}
                    </text>

                    {/* Optional IC pin function labels when IC is inserted */}
                    {showPinLabels && placed && leftDef && (
                      <text
                        x={cx - SLOT_PIN_OFFSET_X + 22}
                        y={ry - 5}
                        className="lv-sim-silk-fn"
                        textAnchor="middle"
                      >
                        {leftDef.name}
                      </text>
                    )}
                    {showPinLabels && placed && rightDef && (
                      <text
                        x={cx + SLOT_PIN_OFFSET_X - 22}
                        y={ry - 5}
                        className="lv-sim-silk-fn"
                        textAnchor="middle"
                      >
                        {rightDef.name}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Central 16-Pin Machined DIP / ZIF Socket */}
              <g
                className="lv-sim-socket"
                data-guide-id={`ic-socket-${sb.slot}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSlotClick(sb.slot);
                }}
              >
                <rect
                  x={sb.socketX}
                  y={sb.socketY}
                  width={sb.socketWidth}
                  height={sb.socketHeight}
                  rx="4"
                  fill="#232830"
                  stroke="#0f172a"
                  strokeWidth="1.5"
                />
                {/* Inner recessed channel */}
                <rect
                  x={sb.socketX + 17}
                  y={sb.socketY + 8}
                  width={sb.socketWidth - 34}
                  height={sb.socketHeight - 16}
                  rx="2"
                  fill="#151920"
                  stroke="#334155"
                  strokeWidth="0.8"
                />
                {/* Top alignment notch */}
                <path
                  d={`M ${cx - 10} ${sb.socketY} A 10 10 0 0 0 ${cx + 10} ${sb.socketY} Z`}
                  fill="#0f172a"
                />
                {/* 16 Socket Pin Receptacles */}
                {Array.from({ length: 8 }, (_, row) => {
                  const ry = SLOT_ROW_START_Y + row * SLOT_ROW_PITCH;
                  return (
                    <g key={row}>
                      <rect
                        x={sb.socketX + 5}
                        y={ry - 4}
                        width="8"
                        height="8"
                        rx="1.5"
                        fill="#111827"
                        stroke="#64748b"
                        strokeWidth="0.8"
                      />
                      <circle cx={sb.socketX + 9} cy={ry} r="2" fill="url(#lv-brass)" />
                      <rect
                        x={sb.socketX + sb.socketWidth - 13}
                        y={ry - 4}
                        width="8"
                        height="8"
                        rx="1.5"
                        fill="#111827"
                        stroke="#64748b"
                        strokeWidth="0.8"
                      />
                      <circle
                        cx={sb.socketX + sb.socketWidth - 9}
                        cy={ry}
                        r="2"
                        fill="url(#lv-brass)"
                      />
                    </g>
                  );
                })}

                {/* Empty Socket Prompt */}
                {!placed && (
                  <text
                    x={cx}
                    y={sb.socketY + sb.socketHeight / 2 + 4}
                    className="lv-sim-socket-empty-label"
                    textAnchor="middle"
                    transform={`rotate(-90, ${cx}, ${sb.socketY + sb.socketHeight / 2})`}
                    pointerEvents="none"
                  >
                    {pendingIcType ? `CLICK TO INSERT ${pendingIcType}` : "16-PIN DIP SOCKET"}
                  </text>
                )}
              </g>

              {/* ================= MOUNTED DIP-14 IC PACKAGE (TOP-ALIGNED ROWS 1–7) ================= */}
              {placed && (
                <g
                  className={`lv-sim-ic-package ${
                    selectedIcId === placed.id ? "lv-sim-ic-selected" : ""
                  }`}
                  filter="url(#lv-ic-shadow)"
                  onPointerDown={(e) => onIcPointerDown(e, placed)}
                  onMouseEnter={(e) => {
                    const def = getICDefinition(placed.type);
                    onHoverInfo({
                      title: `${def.name} (Slot ${sb.slot})`,
                      subtitle: icPower?.powered
                        ? "Powered (+5V & GND OK)"
                        : icPower?.reversedPower
                        ? "ERROR: Reversed Power Polarity!"
                        : "Unpowered — connect Pin 14 to +5V & Pin 7 to GND",
                      detail: `${def.description} Click to inspect, replace, or remove. Drag to move slot.`,
                      clientX: e.clientX,
                      clientY: e.clientY,
                    });
                  }}
                  onMouseLeave={() => onHoverInfo(null)}
                >
                  {/* 14 Metallic DIP Legs (Rows 0..6, top-aligned) */}
                  {Array.from({ length: 7 }, (_, row) => {
                    const ry = SLOT_ROW_START_Y + row * SLOT_ROW_PITCH;
                    return (
                      <g key={row}>
                        <rect
                          x={sb.socketX + 3}
                          y={ry - 3.6}
                          width="12"
                          height="7.2"
                          rx="1"
                          fill="url(#lv-ic-leg)"
                          stroke="#475569"
                          strokeWidth="0.6"
                        />
                        <rect
                          x={sb.socketX + sb.socketWidth - 15}
                          y={ry - 3.6}
                          width="12"
                          height="7.2"
                          rx="1"
                          fill="url(#lv-ic-leg)"
                          stroke="#475569"
                          strokeWidth="0.6"
                        />
                      </g>
                    );
                  })}

                  {/* Raised Black Molded Epoxy Body (Covers Rows 1–7, leaving Row 8 visibly open) */}
                  <rect
                    x={sb.socketX + 11}
                    y={sb.socketY + 3}
                    width={sb.socketWidth - 22}
                    height={190}
                    rx="3.5"
                    fill="url(#lv-ic-body)"
                    stroke={selectedIcId === placed.id ? "#38bdf8" : "#3f4652"}
                    strokeWidth={selectedIcId === placed.id ? 2.2 : 1.1}
                  />

                  {/* Top Bevel Highlight */}
                  <rect
                    x={sb.socketX + 14}
                    y={sb.socketY + 6}
                    width={sb.socketWidth - 28}
                    height={184}
                    rx="2"
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity="0.08"
                    strokeWidth="1"
                  />

                  {/* Orientation Semicircular Notch (Top Center) */}
                  <path
                    d={`M ${cx - 8} ${sb.socketY + 3} A 8 8 0 0 0 ${cx + 8} ${sb.socketY + 3} Z`}
                    fill="#090c10"
                    stroke="#334155"
                    strokeWidth="0.7"
                  />

                  {/* Pin 1 Indentation Dot (Top Left) */}
                  <circle cx={sb.socketX + 20} cy={sb.socketY + 16} r="3.1" fill="#475569" />

                  {/* Laser-Etched IC Part Number & Gate Function */}
                  <text
                    x={cx}
                    y={sb.socketY + 86}
                    className="lv-sim-ic-etch-code"
                    textAnchor="middle"
                    transform={`rotate(-90, ${cx}, ${sb.socketY + 98})`}
                    pointerEvents="none"
                  >
                    SN{placed.type}N
                  </text>
                  <text
                    x={cx}
                    y={sb.socketY + 104}
                    className="lv-sim-ic-etch-sub"
                    textAnchor="middle"
                    transform={`rotate(-90, ${cx}, ${sb.socketY + 98})`}
                    pointerEvents="none"
                  >
                    {getICDefinition(placed.type).shortName} GATE
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* ================= BOTTOM-LEFT: FIXED POWER SUPPLY +5V ================= */}
        <g>
          <rect
            x="48"
            y="564"
            width="176"
            height="150"
            rx="6"
            fill="#d4e8f6"
            fillOpacity="0.4"
            stroke="#1e293b"
            strokeWidth="1.2"
          />
          <text x="136" y="582" className="lv-sim-silk-section" textAnchor="middle">
            FIXED POWER +5V
          </text>

          {/* Main Power Rocker Switch */}
          <g
            className="lv-sim-power-switch"
            data-guide-id="ddco-power-switch"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePower();
            }}
            onMouseEnter={(e) =>
              onHoverInfo({
                title: `Main Power Switch (${power ? "ON" : "OFF"})`,
                subtitle: "Click to toggle +5V DC Supply",
                detail: power
                  ? "Regulated +5V is active on all VCC rails"
                  : "Power supply is OFF — ICs and inputs are unpowered",
                clientX: e.clientX,
                clientY: e.clientY,
              })
            }
            onMouseLeave={() => onHoverInfo(null)}
          >
            <rect
              x="68"
              y="600"
              width="52"
              height="80"
              rx="6"
              fill="#1e293b"
              stroke="#0f172a"
              strokeWidth="1.5"
            />
            <rect
              x="74"
              y={power ? 606 : 636}
              width="40"
              height="38"
              rx="4"
              fill={power ? "#dc2626" : "#7f1d1d"}
              stroke="#450a0a"
              strokeWidth="1.2"
            />
            <text
              x="94"
              y="625"
              fontSize="10"
              fontWeight="800"
              fill={power ? "#ffffff" : "#94a3b8"}
              textAnchor="middle"
              pointerEvents="none"
            >
              ON
            </text>
            <text
              x="94"
              y="663"
              fontSize="10"
              fontWeight="800"
              fill={!power ? "#f8fafc" : "#64748b"}
              textAnchor="middle"
              pointerEvents="none"
            >
              OFF
            </text>
            <text x="94" y="696" className="lv-sim-silk-tiny" textAnchor="middle">
              POWER
            </text>
          </g>

          {/* Power Status Indicator LED */}
          <g pointerEvents="none">
            <circle cx="146" cy="642" r="9.5" fill="url(#lv-chrome)" stroke="#334155" strokeWidth="1" />
            <circle
              cx="146"
              cy="642"
              r="6.5"
              fill={power ? "url(#lv-power-led-on)" : "#14291e"}
              filter={power ? "url(#lv-led-glow-green)" : undefined}
            />
            <text x="146" y="664" className="lv-sim-silk-tiny" textAnchor="middle">
              {power ? "5V OK" : "OFF"}
            </text>
          </g>

          {/* Main +5V / GND labels beside VCC:5 and GND:5 */}
          <text x="186" y="601" className="lv-sim-silk-vcc-sm" textAnchor="middle" pointerEvents="none">
            +5V
          </text>
          <text x="186" y="693" className="lv-sim-silk-gnd-sm" textAnchor="middle" pointerEvents="none">
            GND
          </text>
        </g>

        {/* ================= BOTTOM-MID-LEFT: CLOCK & MONO PULSER (INACTIVE REF) ================= */}
        <g
          onMouseEnter={(e) =>
            onHoverInfo({
              title: "Clock Pulse Generator & Mono-Pulser",
              subtitle: "Not required in Experiment 1A (Combinational Logic)",
              detail:
                "Interactive visual hardware section matching the lab trainer kit. Used for sequential counter/flip-flop experiments.",
              clientX: e.clientX,
              clientY: e.clientY,
            })
          }
          onMouseLeave={() => onHoverInfo(null)}
        >
          <rect
            x="236"
            y="564"
            width="174"
            height="150"
            rx="6"
            fill="#c6dfef"
            fillOpacity="0.42"
            stroke="#1e293b"
            strokeWidth="1.2"
          />
          <text x="323" y="582" className="lv-sim-silk-section" textAnchor="middle">
            CLOCK &amp; PULSER
          </text>

          {/* Rotary Frequency Selector Knob */}
          <g
            style={{ cursor: "pointer" }}
            onClick={(e) => {
              e.stopPropagation();
              setClockStep((s) => (s + 1) % clockAngles.length);
            }}
          >
            {clockAngles.map((ang, i) => {
              const rad = ((ang - 90) * Math.PI) / 180;
              const tx = 286 + Math.cos(rad) * 29;
              const ty = 634 + Math.sin(rad) * 29;
              return (
                <circle
                  key={i}
                  cx={tx}
                  cy={ty}
                  r={i === clockStep ? 2.5 : 1.7}
                  fill={i === clockStep ? "#dc2626" : "#334155"}
                />
              );
            })}
            <circle cx="286" cy="634" r="22" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
            <circle cx="286" cy="634" r="16" fill="#334155" stroke="#64748b" strokeWidth="1" />
            <g transform={`rotate(${clockAngles[clockStep]}, 286, 634)`}>
              <line
                x1="286"
                y1="634"
                x2="286"
                y2="616"
                stroke="#f8fafc"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </g>
            <text x="286" y="674" className="lv-sim-silk-tiny" textAnchor="middle">
              {clockLabels[clockStep]}
            </text>
            {/* Inactive CLK socket */}
            <circle cx="286" cy="694" r="7" fill="url(#lv-term-green)" stroke="#14532d" strokeWidth="0.9" opacity="0.7" />
            <circle cx="286" cy="694" r="3.4" fill="#0f172a" opacity="0.7" />
            <text x="262" y="698" className="lv-sim-silk-tiny" textAnchor="end">
              CLK
            </text>
          </g>

          {/* Manual Mono-Pulser Push Button */}
          <g
            style={{ cursor: "pointer" }}
            onPointerDown={(e) => {
              e.stopPropagation();
              setPulserPressed(true);
            }}
            onPointerUp={() => setPulserPressed(false)}
            onPointerLeave={() => setPulserPressed(false)}
          >
            <circle cx="366" cy="634" r="20" fill="url(#lv-chrome)" stroke="#334155" strokeWidth="1.2" />
            <circle
              cx="366"
              cy={pulserPressed ? 635.5 : 634}
              r={pulserPressed ? 13.5 : 14.5}
              fill={pulserPressed ? "#b91c1c" : "#dc2626"}
              stroke="#7f1d1d"
              strokeWidth="1.2"
            />
            <ellipse
              cx="362"
              cy={pulserPressed ? 631 : 629}
              rx="5"
              ry="2.6"
              fill="#ffffff"
              opacity="0.35"
            />
            <text x="366" y="674" className="lv-sim-silk-tiny" textAnchor="middle">
              PULSER
            </text>
            {/* Inactive Q / Q' sockets */}
            <circle cx="352" cy="694" r="6.8" fill="url(#lv-term-green)" stroke="#14532d" strokeWidth="0.9" opacity="0.7" />
            <circle cx="352" cy="694" r="3.2" fill="#0f172a" opacity="0.7" />
            <circle cx="382" cy="694" r="6.8" fill="url(#lv-term-green)" stroke="#14532d" strokeWidth="0.9" opacity="0.7" />
            <circle cx="382" cy="694" r="3.2" fill="#0f172a" opacity="0.7" />
          </g>
        </g>

        {/* ================= BOTTOM-RIGHT: LOGIC INPUT SWITCHES (10 TERMINALS + 10 TOGGLES) ================= */}
        <g>
          <rect
            x="422"
            y="564"
            width="730"
            height="150"
            rx="6"
            fill="#d4e8f6"
            fillOpacity="0.4"
            stroke="#1e293b"
            strokeWidth="1.2"
          />
          <text x="787" y="582" className="lv-sim-silk-section" textAnchor="middle">
            LOGIC INPUT SWITCHES
          </text>

          {Array.from({ length: 10 }, (_, idx) => {
            const num = idx + 1;
            const cx = INPUT_START_X + idx * INPUT_SPACING_X;
            const isHigh = Boolean(inputs[idx]);
            const expVar = idx < 4 ? EXPERIMENT_1A_INPUT_LABELS[idx] : null;
            const isGuidedTarget = mode === "guided" && expVar !== null;

            return (
              <g key={num}>
                {isGuidedTarget && (
                  <rect
                    x={cx - 25}
                    y={588}
                    width="50"
                    height="120"
                    rx="6"
                    fill="#16a34a"
                    fillOpacity="0.08"
                    stroke="#15803d"
                    strokeOpacity="0.38"
                    strokeDasharray="3 2"
                    strokeWidth="1.1"
                  />
                )}

                {/* Trace line from terminal to switch */}
                <line
                  x1={cx}
                  y1={614}
                  x2={cx}
                  y2={644}
                  stroke="#334155"
                  strokeWidth="1.4"
                  opacity="0.55"
                />

                {/* 1 / 0 indicators */}
                <text
                  x={cx + 18}
                  y={649}
                  className={isHigh && power ? "lv-sim-silk-hi-active" : "lv-sim-silk-tiny"}
                  pointerEvents="none"
                >
                  1
                </text>
                <text
                  x={cx + 18}
                  y={683}
                  className={!isHigh && power ? "lv-sim-silk-lo-active" : "lv-sim-silk-tiny"}
                  pointerEvents="none"
                >
                  0
                </text>

                {/* Interactive Realistic Metallic Toggle Switch */}
                <g
                  className="lv-sim-toggle"
                  data-guide-id={`ddco-switch-${num}`}
                  role="switch"
                  aria-checked={isHigh}
                  aria-label={`Logic Input Switch ${num}${expVar ? ` (${expVar})` : ""}`}
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSwitch(idx);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onToggleSwitch(idx);
                    }
                  }}
                  onMouseEnter={(e) =>
                    onHoverInfo({
                      title: `Input Switch ${num}${expVar ? ` (${expVar})` : ""}`,
                      subtitle: power
                        ? `Current State: ${isHigh ? "HIGH (1)" : "LOW (0)"}`
                        : "Power OFF (Switch inactive)",
                      detail: "Click to toggle between Logic 0 and Logic 1",
                      logicValue: power ? (isHigh ? 1 : 0) : "Z",
                      clientX: e.clientX,
                      clientY: e.clientY,
                    })
                  }
                  onMouseLeave={() => onHoverInfo(null)}
                >
                  {/* Enlarged hit area */}
                  <rect
                    x={cx - 22}
                    y={INPUT_SWITCH_Y - 26}
                    width="44"
                    height="56"
                    fill="transparent"
                  />

                  {/* Hex mounting nut & washer */}
                  <polygon
                    points={`${cx - 11},${INPUT_SWITCH_Y - 6} ${cx},${INPUT_SWITCH_Y - 12.5} ${
                      cx + 11
                    },${INPUT_SWITCH_Y - 6} ${cx + 11},${INPUT_SWITCH_Y + 6} ${cx},${
                      INPUT_SWITCH_Y + 12.5
                    } ${cx - 11},${INPUT_SWITCH_Y + 6}`}
                    fill="url(#lv-chrome)"
                    stroke="#334155"
                    strokeWidth="1.1"
                  />
                  {/* Threaded bushing */}
                  <circle
                    cx={cx}
                    cy={INPUT_SWITCH_Y}
                    r="7.5"
                    fill="#1e293b"
                    stroke="#64748b"
                    strokeWidth="1"
                  />

                  {/* Metallic Bat Lever (Tilted UP for HIGH, DOWN for LOW) */}
                  {isHigh ? (
                    <g>
                      {/* Shadow */}
                      <ellipse
                        cx={cx + 3}
                        cy={INPUT_SWITCH_Y - 10}
                        rx="5"
                        ry="11"
                        fill="#0f172a"
                        opacity="0.28"
                      />
                      {/* Tapered chrome shaft */}
                      <path
                        d={`M ${cx - 3.2} ${INPUT_SWITCH_Y + 2} L ${cx - 4.8} ${
                          INPUT_SWITCH_Y - 21
                        } A 4.8 4.8 0 0 1 ${cx + 4.8} ${INPUT_SWITCH_Y - 21} L ${cx + 3.2} ${
                          INPUT_SWITCH_Y + 2
                        } Z`}
                        fill="url(#lv-bat-grad)"
                        stroke="#334155"
                        strokeWidth="0.9"
                      />
                      <circle cx={cx} cy={INPUT_SWITCH_Y - 21} r="3.6" fill="#f8fafc" opacity="0.7" />
                    </g>
                  ) : (
                    <g>
                      {/* Shadow */}
                      <ellipse
                        cx={cx + 3}
                        cy={INPUT_SWITCH_Y + 13}
                        rx="5"
                        ry="11"
                        fill="#0f172a"
                        opacity="0.32"
                      />
                      {/* Tapered chrome shaft pointing down */}
                      <path
                        d={`M ${cx - 3.2} ${INPUT_SWITCH_Y - 2} L ${cx - 4.8} ${
                          INPUT_SWITCH_Y + 21
                        } A 4.8 4.8 0 0 0 ${cx + 4.8} ${INPUT_SWITCH_Y + 21} L ${cx + 3.2} ${
                          INPUT_SWITCH_Y - 2
                        } Z`}
                        fill="url(#lv-bat-grad)"
                        stroke="#334155"
                        strokeWidth="0.9"
                      />
                      <circle cx={cx} cy={INPUT_SWITCH_Y + 21} r="3.2" fill="#e2e8f0" opacity="0.6" />
                    </g>
                  )}
                </g>

                {/* Switch Label */}
                <text
                  x={cx}
                  y={704}
                  className="lv-sim-silk-pin-bold"
                  textAnchor="middle"
                  pointerEvents="none"
                >
                  {isGuidedTarget ? `${num} (${expVar})` : `${num}`}
                </text>
              </g>
            );
          })}
        </g>

        {/* ================= ALL CYLINDRICAL FEMALE TERMINALS (VISUAL LAYER) ================= */}
        <g pointerEvents="none">
          {BOARD_TERMINALS.map((term) => {
            const conn = connectedTerminalCounts.get(term.id);
            const isHovered = hoveredTerminalId === term.id;
            const isStart = activeWireStart === term.id;
            const isHighlighted = highlightSet.has(term.id);
            const gradId =
              term.collarColor === "red"
                ? "url(#lv-term-red)"
                : term.collarColor === "black"
                ? "url(#lv-term-black)"
                : "url(#lv-term-green)";

            return (
              <g key={term.id}>
                {/* Diagnostic / External Highlight Ring */}
                {isHighlighted && (
                  <circle
                    cx={term.x}
                    cy={term.y}
                    r="15"
                    fill="#f59e0b"
                    fillOpacity="0.24"
                    stroke="#f59e0b"
                    strokeWidth="2.4"
                    className="lv-sim-pulse-ring"
                  />
                )}

                {/* Active Wire Start or Hover Ring */}
                {(isHovered || isStart) && (
                  <circle
                    cx={term.x}
                    cy={term.y}
                    r="13.5"
                    fill={isStart ? activeWireColor : "#38bdf8"}
                    fillOpacity="0.22"
                    stroke={isStart ? activeWireColor : "#0284c7"}
                    strokeWidth="2"
                  />
                )}

                {/* Subtle Drop Shadow */}
                <circle
                  cx={term.x + 1}
                  cy={term.y + 1.8}
                  r="9.4"
                  fill="#0f172a"
                  opacity={term.isUnused16Pin ? 0.14 : 0.3}
                />

                {/* Outer Cylindrical Insulated Collar */}
                <circle
                  cx={term.x}
                  cy={term.y}
                  r="9.2"
                  fill={gradId}
                  stroke="#0f172a"
                  strokeOpacity="0.55"
                  strokeWidth="1"
                  opacity={term.isUnused16Pin ? 0.52 : 1}
                />

                {/* Inner Metallic Contact Rim */}
                <circle
                  cx={term.x}
                  cy={term.y}
                  r="5.6"
                  fill="url(#lv-brass)"
                  opacity={term.isUnused16Pin ? 0.55 : 0.95}
                />

                {/* Deep Socket Bore Hole */}
                <circle cx={term.x} cy={term.y} r="3.6" fill="#090d14" />

                {/* Connected Terminal Indicator Dot (Seated Plug Collar) */}
                {conn && conn.count > 0 && (
                  <circle
                    cx={term.x}
                    cy={term.y}
                    r="4.2"
                    fill={conn.lastColor}
                    stroke="#f8fafc"
                    strokeWidth="1.2"
                  />
                )}
              </g>
            );
          })}
        </g>

        {/* ================= PATCH CORD WIRING LAYER (SVG BEZIER CURVES) ================= */}
        <g className="lv-sim-wires-layer">
          {wires.map((wire) => {
            const fromTerm = TERMINAL_MAP[wire.from];
            const toTerm = TERMINAL_MAP[wire.to];
            if (!fromTerm || !toTerm) return null;

            const pathD = computeWireBezierPath(
              fromTerm.x,
              fromTerm.y,
              toTerm.x,
              toTerm.y,
              wire.id
            );
            const isSelected = selectedWireId === wire.id;
            const val = evaluation.terminalValues[wire.from] ?? "Z";

            return (
              <g
                key={wire.id}
                className={`lv-sim-wire-group ${isSelected ? "lv-sim-wire-selected" : ""}`}
                onPointerDown={(e) => {
                  if (e.button === 0) e.stopPropagation();
                }}
                onClick={(e) => onWireClick(e, wire.id)}
                onDoubleClick={(e) => onWireDelete(e, wire.id)}
                onMouseEnter={(e) =>
                  onHoverInfo({
                    title: `Patch Cord: ${wire.from} ↔ ${wire.to}`,
                    subtitle: `Signal: ${formatLogicLabel(val)}`,
                    detail: "Click to select · Double-click or press Delete to remove",
                    logicValue: val,
                    clientX: e.clientX,
                    clientY: e.clientY,
                  })
                }
                onMouseLeave={() => onHoverInfo(null)}
              >
                {/* Wide Invisible Hit Stroke */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="14"
                  strokeLinecap="round"
                  style={{ cursor: "pointer" }}
                />

                {/* Selection Outer Glow */}
                {isSelected && (
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="9.5"
                    strokeOpacity="0.65"
                    strokeLinecap="round"
                  />
                )}

                {/* Wire Shadow + Insulated Cable Body */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={wire.color}
                  strokeWidth={isSelected ? 5.2 : 4.4}
                  strokeLinecap="round"
                  filter="url(#lv-wire-shadow)"
                />

                {/* Glossy Cable Highlight Sheen */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.34"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  pointerEvents="none"
                />

                {/* Molded Connector Plug Caps at Endpoints */}
                {[fromTerm, toTerm].map((pt, i) => (
                  <g key={i} pointerEvents="none">
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="6"
                      fill={wire.color}
                      stroke="#0f172a"
                      strokeWidth="1.2"
                    />
                    <circle
                      cx={pt.x - 1.4}
                      cy={pt.y - 1.4}
                      r="1.9"
                      fill="#ffffff"
                      opacity="0.55"
                    />
                  </g>
                ))}
              </g>
            );
          })}

          {/* Live Wire Preview while Drawing */}
          {activeStartTerm && previewEnd && (
            <g pointerEvents="none">
              <path
                d={computeWireBezierPath(
                  activeStartTerm.x,
                  activeStartTerm.y,
                  previewEnd.x,
                  previewEnd.y,
                  "preview"
                )}
                fill="none"
                stroke={activeWireColor}
                strokeWidth="4.4"
                strokeDasharray={previewEnd.snapped ? undefined : "8 5"}
                strokeLinecap="round"
                opacity="0.9"
                filter="url(#lv-wire-shadow)"
              />
              <circle
                cx={activeStartTerm.x}
                cy={activeStartTerm.y}
                r="6.2"
                fill={activeWireColor}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <circle
                cx={previewEnd.x}
                cy={previewEnd.y}
                r={previewEnd.snapped ? 7.5 : 5}
                fill={activeWireColor}
                fillOpacity={previewEnd.snapped ? 0.9 : 0.6}
                stroke="#ffffff"
                strokeWidth="1.6"
              />
            </g>
          )}
        </g>

        {/* ================= INTERACTIVE TERMINAL HIT LAYER (ABOVE WIRE ENDPOINTS) ================= */}
        {/* Placed above wires so multi-wire fan-out and daisy-chain connections always snap cleanly */}
        <g>
          {BOARD_TERMINALS.map((term) => (
            <circle
              key={`hit-${term.id}`}
              cx={term.x}
              cy={term.y}
              r="12"
              fill="transparent"
              className="lv-sim-terminal"
              data-terminal-id={term.id}
              onPointerDown={(e) => onTerminalPointerDown(e, term.id)}
              onPointerUp={(e) => onTerminalPointerUp(e, term.id)}
              onMouseEnter={(e) =>
                onTerminalHover(term.id, {
                  ...getTerminalTooltip(term, icsBySlot, evaluation, mode),
                  clientX: e.clientX,
                  clientY: e.clientY,
                })
              }
              onMouseMove={(e) =>
                onTerminalHover(term.id, {
                  ...getTerminalTooltip(term, icsBySlot, evaluation, mode),
                  clientX: e.clientX,
                  clientY: e.clientY,
                })
              }
              onMouseLeave={() => onTerminalHover(null, null)}
            />
          ))}
        </g>

        {/* ================= FLOATING GHOST IC WHILE DRAGGING ================= */}
        {draggingIc && (
          <g
            transform={`translate(${draggingIc.svgX - 27}, ${draggingIc.svgY - 95})`}
            opacity="0.88"
            pointerEvents="none"
            filter="url(#lv-ic-shadow)"
          >
            {Array.from({ length: 7 }, (_, row) => {
              const ry = 12 + row * SLOT_ROW_PITCH;
              return (
                <g key={row}>
                  <rect x="-8" y={ry - 3} width="10" height="6" rx="1" fill="#cbd5e1" />
                  <rect x="52" y={ry - 3} width="10" height="6" rx="1" fill="#cbd5e1" />
                </g>
              );
            })}
            <rect
              x="0"
              y="0"
              width="54"
              height="190"
              rx="4"
              fill="url(#lv-ic-body)"
              stroke="#38bdf8"
              strokeWidth="2"
            />
            <path d="M 19 0 A 8 8 0 0 0 35 0 Z" fill="#090c10" />
            <circle cx="9" cy="13" r="3" fill="#64748b" />
            <text
              x="27"
              y="98"
              className="lv-sim-ic-etch-code"
              textAnchor="middle"
              transform="rotate(-90, 27, 98)"
            >
              SN{draggingIc.type}N
            </text>
          </g>
        )}
      </g>
    </svg>
  );
};
