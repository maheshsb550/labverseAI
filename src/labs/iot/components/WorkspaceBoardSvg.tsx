import React, { useMemo } from "react";
import type {
  IoTCircuitEvaluation,
  IoTComponentType,
  IoTTerminalDef,
  JumperWire,
  PlacedIoTComponent,
} from "../types";
import {
  BREADBOARD,
  ESP32_BOARD,
  ESP32_LEFT_PINS,
  ESP32_RIGHT_PINS,
  IOT_COMPONENT_SPECS,
  IOT_TERMINALS,
  IOT_TERMINAL_MAP,
  RAIL_HOLE_COLS,
  WORKSPACE_VIEWBOX_HEIGHT,
  WORKSPACE_VIEWBOX_WIDTH,
  computeJumperWirePath,
} from "../engine/boardLayout";

export interface HoverTip {
  title: string;
  subtitle?: string;
  detail?: string;
  clientX: number;
  clientY: number;
}

export interface DraggingComponentState {
  type: IoTComponentType;
  sourceId?: string;
  svgX: number;
  svgY: number;
  snapped: { holeA: string; holeB: string } | null;
}

interface WorkspaceBoardSvgProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  usbPower: boolean;
  simulationRunning: boolean;
  lightIntensity: number;
  components: PlacedIoTComponent[];
  wires: JumperWire[];
  evaluation: IoTCircuitEvaluation;
  selectedWireId: string | null;
  selectedComponentId: string | null;
  activeWireStart: string | null;
  activeWireColor: string;
  wireCursorSvg: { x: number; y: number } | null;
  hoveredTerminalId: string | null;
  highlightedTerminalIds: string[];
  pendingComponentType: IoTComponentType | null;
  draggingComponent: DraggingComponentState | null;
  zoom: number;
  pan: { x: number; y: number };
  onToggleUsbPower: () => void;
  onTerminalPointerDown: (e: React.PointerEvent, terminalId: string) => void;
  onTerminalPointerUp: (e: React.PointerEvent, terminalId: string) => void;
  onTerminalHover: (terminalId: string | null, tip: HoverTip | null) => void;
  onWireClick: (e: React.MouseEvent, wireId: string) => void;
  onWireDelete: (e: React.MouseEvent, wireId: string) => void;
  onComponentPointerDown: (e: React.PointerEvent, cmp: PlacedIoTComponent) => void;
  onBreadboardClick: (e: React.MouseEvent) => void;
  onBoardPointerDown: (e: React.PointerEvent) => void;
  onHoverTip: (tip: HoverTip | null) => void;
}

function getTerminalTip(term: IoTTerminalDef, evaluation: IoTCircuitEvaluation): Omit<HoverTip, "clientX" | "clientY"> {
  const energy = evaluation.terminalEnergized[term.id] ?? "off";
  const energyLabel =
    energy === "3v3"
      ? "Energized (+3.3V)"
      : energy === "gnd"
      ? "Ground (0V)"
      : energy === "adc"
      ? `ADC Input (${evaluation.readings.voutVolts.toFixed(2)}V / ${evaluation.readings.adcValue})`
      : energy === "signal-hi"
      ? "GPIO Output HIGH (3.3V)"
      : energy === "signal-lo"
      ? "GPIO Output LOW (0V)"
      : "Unconnected / Idle";

  return {
    title: term.label,
    subtitle: `${term.id} · ${energyLabel}`,
    detail:
      term.kind === "bb-strip"
        ? "All 5 holes in this vertical strip are internally connected. Click or drag to wire."
        : term.kind === "bb-rail"
        ? "Continuous horizontal power bus rail. Click or drag to wire."
        : "ESP32 DevKit header pin. Click or drag to connect jumper wire.",
  };
}

export const WorkspaceBoardSvg: React.FC<WorkspaceBoardSvgProps> = ({
  svgRef,
  usbPower,
  simulationRunning,
  lightIntensity,
  components,
  wires,
  evaluation,
  selectedWireId,
  selectedComponentId,
  activeWireStart,
  activeWireColor,
  wireCursorSvg,
  hoveredTerminalId,
  highlightedTerminalIds,
  pendingComponentType,
  draggingComponent,
  zoom,
  pan,
  onToggleUsbPower,
  onTerminalPointerDown,
  onTerminalPointerUp,
  onTerminalHover,
  onWireClick,
  onWireDelete,
  onComponentPointerDown,
  onBreadboardClick,
  onBoardPointerDown,
  onHoverTip,
}) => {
  const highlightSet = useMemo(() => new Set(highlightedTerminalIds), [highlightedTerminalIds]);

  const hoveredStripId = useMemo(() => {
    if (!hoveredTerminalId) return null;
    const t = IOT_TERMINAL_MAP[hoveredTerminalId];
    return t && t.kind !== "esp32" ? t.stripId : null;
  }, [hoveredTerminalId]);

  const connectedCounts = useMemo(() => {
    const map = new Map<string, { count: number; color: string }>();
    for (const w of wires) {
      map.set(w.from, { count: (map.get(w.from)?.count ?? 0) + 1, color: w.color });
      map.set(w.to, { count: (map.get(w.to)?.count ?? 0) + 1, color: w.color });
    }
    return map;
  }, [wires]);

  const activeStartTerm = activeWireStart ? IOT_TERMINAL_MAP[activeWireStart] : undefined;
  const previewEnd = useMemo(() => {
    if (!activeStartTerm) return null;
    if (hoveredTerminalId && hoveredTerminalId !== activeStartTerm.id) {
      const ht = IOT_TERMINAL_MAP[hoveredTerminalId];
      if (ht) return { x: ht.x, y: ht.y, snapped: true };
    }
    if (wireCursorSvg) return { x: wireCursorSvg.x, y: wireCursorSvg.y, snapped: false };
    return null;
  }, [activeStartTerm, hoveredTerminalId, wireCursorSvg]);

  const ledOn = evaluation.readings.ledPhysicallyOn;

  const renderPlacedComponent = (
    type: IoTComponentType,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    opts: {
      id?: string;
      reversed?: boolean;
      isSelected?: boolean;
      isGhost?: boolean;
      guideId?: string;
      onPointerDown?: (e: React.PointerEvent) => void;
      onMouseEnter?: (e: React.MouseEvent) => void;
      onMouseLeave?: () => void;
    }
  ) => {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const isSel = Boolean(opts.isSelected);

    if (type === "ldr") {
      // Photorealistic CdS Photoresistor (LDR)
      const lightGlow = 0.12 + (lightIntensity / 100) * 0.28;
      return (
        <g
          key={opts.id ?? "ghost-ldr"}
          data-guide-id={opts.guideId}
          className={opts.isGhost ? undefined : "iot-svg-component"}
          opacity={opts.isGhost ? 0.8 : 1}
          pointerEvents={opts.isGhost ? "none" : "auto"}
          onPointerDown={opts.onPointerDown}
          onMouseEnter={opts.onMouseEnter}
          onMouseLeave={opts.onMouseLeave}
          filter="url(#iot-drop-shadow)"
        >
          {/* Metallic radial leads */}
          <path
            d={`M ${x1} ${y1} L ${x1} ${y1 - 14} L ${mx - 12} ${my - 14}`}
            fill="none"
            stroke="url(#iot-lead-metal)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={`M ${x2} ${y2} L ${x2} ${y2 - 14} L ${mx + 12} ${my - 14}`}
            fill="none"
            stroke="url(#iot-lead-metal)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Ceramic LDR Head */}
          <ellipse
            cx={mx}
            cy={my - 18}
            rx="19"
            ry="15"
            fill="url(#iot-ldr-ceramic)"
            stroke={isSel ? "#38bdf8" : "#92400e"}
            strokeWidth={isSel ? 2.4 : 1.4}
          />
          {/* Active light-reactive face */}
          <ellipse
            cx={mx}
            cy={my - 18}
            rx="15"
            ry="11.5"
            fill="#fef3c7"
            fillOpacity={lightGlow}
          />
          {/* Classic CdS Serpentine Photoresistive Track */}
          <path
            d={`M ${mx - 12} ${my - 23} L ${mx + 10} ${my - 23} Q ${mx + 13} ${my - 21} ${mx + 10} ${my - 19} L ${mx - 10} ${my - 19} Q ${mx - 13} ${my - 17} ${mx - 10} ${my - 15} L ${mx + 10} ${my - 15} Q ${mx + 13} ${my - 13} ${mx + 10} ${my - 12} L ${mx - 11} ${my - 12}`}
            fill="none"
            stroke="#b91c1c"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Glossy epoxy coating reflection */}
          <ellipse cx={mx - 5} cy={my - 24} rx="6" ry="2.2" fill="#ffffff" opacity="0.45" />
          <text x={mx} y={my + 4} className="iot-comp-tag" textAnchor="middle" pointerEvents="none">
            LDR
          </text>
        </g>
      );
    }

    if (type === "resistor-10k" || type === "resistor-220") {
      // Authentic 4-band axial ceramic resistor
      const bands =
        type === "resistor-10k"
          ? ["#78350f", "#111827", "#ea580c", "#d97706"] // Brown, Black, Orange, Gold
          : ["#dc2626", "#dc2626", "#78350f", "#d97706"]; // Red, Red, Brown, Gold
      const label = type === "resistor-10k" ? "10kΩ" : "220Ω";

      return (
        <g
          key={opts.id ?? `ghost-${type}`}
          data-guide-id={opts.guideId}
          className={opts.isGhost ? undefined : "iot-svg-component"}
          opacity={opts.isGhost ? 0.8 : 1}
          pointerEvents={opts.isGhost ? "none" : "auto"}
          onPointerDown={opts.onPointerDown}
          onMouseEnter={opts.onMouseEnter}
          onMouseLeave={opts.onMouseLeave}
          filter="url(#iot-drop-shadow)"
        >
          {/* Bent tinned copper leads */}
          <path
            d={`M ${x1} ${y1} L ${x1} ${my - 11} L ${mx - 22} ${my - 11}`}
            fill="none"
            stroke="url(#iot-lead-metal)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={`M ${x2} ${y2} L ${x2} ${my - 11} L ${mx + 22} ${my - 11}`}
            fill="none"
            stroke="url(#iot-lead-metal)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Axial Ceramic Body */}
          <rect
            x={mx - 22}
            y={my - 19}
            width="44"
            height="16"
            rx="6"
            fill="url(#iot-res-body)"
            stroke={isSel ? "#38bdf8" : "#a16207"}
            strokeWidth={isSel ? 2.2 : 1.1}
          />
          {/* 4 Color Code Bands */}
          <rect x={mx - 14} y={my - 18.5} width="4.2" height="15" fill={bands[0]} />
          <rect x={mx - 6} y={my - 18.5} width="4.2" height="15" fill={bands[1]} />
          <rect x={mx + 2} y={my - 18.5} width="4.2" height="15" fill={bands[2]} />
          <rect x={mx + 12} y={my - 18.5} width="3.5" height="15" fill={bands[3]} />
          {/* Specular highlight */}
          <line
            x1={mx - 18}
            y1={my - 15.5}
            x2={mx + 18}
            y2={my - 15.5}
            stroke="#ffffff"
            strokeOpacity="0.48"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <text x={mx} y={my + 6} className="iot-comp-tag" textAnchor="middle" pointerEvents="none">
            {label}
          </text>
        </g>
      );
    }

    // Street-Light LED (Polarized!)
    const reversed = Boolean(opts.reversed);
    const anodeX = reversed ? x2 : x1;
    const cathodeX = reversed ? x1 : x2;
    const lit = !opts.isGhost && ledOn;
    const isRevErr = !opts.isGhost && evaluation.ledReversed;

    return (
      <g
        key={opts.id ?? "ghost-led"}
        data-guide-id={opts.guideId}
        className={opts.isGhost ? undefined : "iot-svg-component"}
        opacity={opts.isGhost ? 0.8 : 1}
        pointerEvents={opts.isGhost ? "none" : "auto"}
        onPointerDown={opts.onPointerDown}
        onMouseEnter={opts.onMouseEnter}
        onMouseLeave={opts.onMouseLeave}
        filter="url(#iot-drop-shadow)"
      >
        {/* Anode (+) slightly bent metallic lead & Cathode (-) straight lead */}
        <path
          d={`M ${anodeX} ${y1} L ${anodeX} ${my - 14} L ${mx + (reversed ? 6 : -6)} ${my - 18}`}
          fill="none"
          stroke="url(#iot-lead-metal)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d={`M ${cathodeX} ${y2} L ${cathodeX} ${my - 16} L ${mx + (reversed ? -6 : 6)} ${my - 18}`}
          fill="none"
          stroke="url(#iot-lead-metal)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Warm Street-Light Glow Halo when ON */}
        {lit && (
          <>
            <circle
              cx={mx}
              cy={my - 28}
              r="34"
              fill="#fde047"
              opacity="0.28"
              filter="url(#iot-led-bloom)"
            />
            <circle
              cx={mx}
              cy={my - 28}
              r="21"
              fill="#fbbf24"
              opacity="0.48"
              filter="url(#iot-led-bloom)"
            />
          </>
        )}

        {/* Reversed polarity warning ring */}
        {isRevErr && (
          <circle
            cx={mx}
            cy={my - 28}
            r="21"
            fill="none"
            stroke="#ef4444"
            strokeWidth="2"
            strokeDasharray="4 2"
          />
        )}

        {/* LED Base Flange */}
        <rect
          x={mx - 15}
          y={my - 22}
          width="30"
          height="6"
          rx="2.5"
          fill={lit ? "#f59e0b" : "#94a3b8"}
          stroke={isSel ? "#38bdf8" : "#475569"}
          strokeWidth={isSel ? 2 : 1}
        />

        {/* 5mm Domed LED Lens */}
        <path
          d={`M ${mx - 12.5} ${my - 22} L ${mx - 12.5} ${my - 32} A 12.5 12.5 0 0 1 ${mx + 12.5} ${my - 32} L ${mx + 12.5} ${my - 22} Z`}
          fill={lit ? "url(#iot-led-lit)" : "url(#iot-led-off)"}
          stroke={isSel ? "#38bdf8" : lit ? "#f59e0b" : "#64748b"}
          strokeWidth={isSel ? 2.2 : 1.2}
        />

        {/* Specular highlight on dome */}
        <ellipse
          cx={mx - 4.5}
          cy={my - 35}
          rx="3.5"
          ry="5.2"
          fill="#ffffff"
          opacity={lit ? 0.85 : 0.45}
          transform={`rotate(-18, ${mx - 4.5}, ${my - 35})`}
        />

        {/* Clear Polarity Labels (+ / -) */}
        <text
          x={anodeX}
          y={y1 + 13}
          className="iot-polarity-pos"
          textAnchor="middle"
          pointerEvents="none"
        >
          +
        </text>
        <text
          x={cathodeX}
          y={y2 + 13}
          className="iot-polarity-neg"
          textAnchor="middle"
          pointerEvents="none"
        >
          −
        </text>
        <text x={mx} y={my - 48} className="iot-comp-tag" textAnchor="middle" pointerEvents="none">
          {lit ? "LED ON" : isRevErr ? "REV!" : "LED"}
        </text>
      </g>
    );
  };

  return (
    <svg
      ref={svgRef}
      className="iot-workspace-svg"
      viewBox={`0 0 ${WORKSPACE_VIEWBOX_WIDTH} ${WORKSPACE_VIEWBOX_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={onBoardPointerDown}
      role="application"
      aria-label="ESP32 and Breadboard Interactive IoT Workbench"
    >
      <defs>
        {/* ESP32 Matte Dark PCB */}
        <linearGradient id="iot-esp-pcb" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1e2430" />
          <stop offset="50%" stopColor="#151a24" />
          <stop offset="100%" stopColor="#0e121a" />
        </linearGradient>

        {/* Brushed Aluminum ESP-WROOM-32 RF Shield */}
        <linearGradient id="iot-rf-shield" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="30%" stopColor="#cbd5e1" />
          <stop offset="65%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>

        {/* Metallic USB Shell */}
        <linearGradient id="iot-usb-metal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f1f5f9" />
          <stop offset="50%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>

        {/* Gold Header Pin */}
        <radialGradient id="iot-gold-pin" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#854d0e" />
        </radialGradient>

        {/* Solderless Breadboard Ivory Body */}
        <linearGradient id="iot-bb-body" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f8f5ec" />
          <stop offset="50%" stopColor="#efe9db" />
          <stop offset="100%" stopColor="#e3dccb" />
        </linearGradient>

        {/* Metallic Component Leads */}
        <linearGradient id="iot-lead-metal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="50%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>

        {/* LDR Ceramic Disc */}
        <radialGradient id="iot-ldr-ceramic" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="65%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#92400e" />
        </radialGradient>

        {/* Resistor Beige Ceramic */}
        <linearGradient id="iot-res-body" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="55%" stopColor="#e7cb8f" />
          <stop offset="100%" stopColor="#b89352" />
        </linearGradient>

        {/* Street-Light LED Gradients */}
        <radialGradient id="iot-led-lit" cx="42%" cy="35%" r="68%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="32%" stopColor="#fef08a" />
          <stop offset="72%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </radialGradient>
        <radialGradient id="iot-led-off" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#cbd5e1" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.85" />
        </radialGradient>

        {/* Filters */}
        <filter id="iot-board-shadow" x="-6%" y="-6%" width="114%" height="116%">
          <feDropShadow dx="0" dy="9" stdDeviation="9" floodColor="#020617" floodOpacity="0.48" />
        </filter>
        <filter id="iot-drop-shadow" x="-20%" y="-20%" width="145%" height="145%">
          <feDropShadow dx="1.5" dy="3.5" stdDeviation="2.4" floodColor="#0f172a" floodOpacity="0.38" />
        </filter>
        <filter id="iot-wire-shadow" x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow dx="2" dy="4.5" stdDeviation="2.4" floodColor="#0f172a" floodOpacity="0.34" />
        </filter>
        <filter id="iot-led-bloom" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="iot-pwr-glow" x="-90%" y="-90%" width="280%" height="280%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Zoom & Pan Container */}
      <g
        transform={`translate(${(WORKSPACE_VIEWBOX_WIDTH / 2 + pan.x).toFixed(2)} ${(
          WORKSPACE_VIEWBOX_HEIGHT / 2 +
          pan.y
        ).toFixed(2)}) scale(${zoom}) translate(${-WORKSPACE_VIEWBOX_WIDTH / 2} ${
          -WORKSPACE_VIEWBOX_HEIGHT / 2
        })`}
      >
        {/* ================= ESP32 DEVKIT V1 BOARD ================= */}
        <g data-guide-id="iot-esp32" filter="url(#iot-board-shadow)">
          {/* Main Matte Dark PCB */}
          <rect
            x={ESP32_BOARD.x}
            y={ESP32_BOARD.y}
            width={ESP32_BOARD.width}
            height={ESP32_BOARD.height}
            rx="12"
            fill="url(#iot-esp-pcb)"
            stroke="#334155"
            strokeWidth="1.5"
          />

          {/* 4 Corner Mounting Holes with Gold Rings */}
          {[
            [ESP32_BOARD.x + 14, ESP32_BOARD.y + 14],
            [ESP32_BOARD.x + ESP32_BOARD.width - 14, ESP32_BOARD.y + 14],
            [ESP32_BOARD.x + 14, ESP32_BOARD.y + ESP32_BOARD.height - 14],
            [ESP32_BOARD.x + ESP32_BOARD.width - 14, ESP32_BOARD.y + ESP32_BOARD.height - 14],
          ].map(([cx, cy], i) => (
            <g key={i}>
              <circle cx={cx} cy={cy} r="7" fill="#ca8a04" opacity="0.85" />
              <circle cx={cx} cy={cy} r="4.2" fill="#0b101b" />
            </g>
          ))}

          {/* Top Wi-Fi Meander PCB Trace Antenna (keep-out section) */}
          <rect
            x={ESP32_BOARD.x + 48}
            y={ESP32_BOARD.y + 6}
            width="148"
            height="42"
            rx="4"
            fill="#10151f"
            stroke="#273244"
            strokeWidth="1"
          />
          <path
            d={`M ${ESP32_BOARD.x + 68} ${ESP32_BOARD.y + 42} V ${ESP32_BOARD.y + 16} H ${ESP32_BOARD.x + 86} V ${ESP32_BOARD.y + 36} H ${ESP32_BOARD.x + 104} V ${ESP32_BOARD.y + 16} H ${ESP32_BOARD.x + 122} V ${ESP32_BOARD.y + 36} H ${ESP32_BOARD.x + 140} V ${ESP32_BOARD.y + 16} H ${ESP32_BOARD.x + 174} V ${ESP32_BOARD.y + 38}`}
            fill="none"
            stroke="#d97706"
            strokeWidth="3.2"
            strokeLinecap="square"
          />

          {/* Metallic ESP-WROOM-32 RF Shield Can */}
          <rect
            x={ESP32_BOARD.x + 48}
            y={ESP32_BOARD.y + 52}
            width="148"
            height="148"
            rx="5"
            fill="url(#iot-rf-shield)"
            stroke="#475569"
            strokeWidth="1.5"
          />
          <rect
            x={ESP32_BOARD.x + 54}
            y={ESP32_BOARD.y + 58}
            width="136"
            height="136"
            rx="3"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          {/* Wi-Fi Arc Emblem + Laser Etched Typography */}
          <g transform={`translate(${ESP32_BOARD.x + 122}, ${ESP32_BOARD.y + 92})`} opacity="0.65">
            <path d="M -14 -4 A 18 18 0 0 1 14 -4" fill="none" stroke="#1e293b" strokeWidth="2.2" />
            <path d="M -9 2 A 11 11 0 0 1 9 2" fill="none" stroke="#1e293b" strokeWidth="2.2" />
            <circle cx="0" cy="8" r="2.2" fill="#1e293b" />
          </g>
          <text
            x={ESP32_BOARD.x + 122}
            y={ESP32_BOARD.y + 126}
            className="iot-esp-rf-title"
            textAnchor="middle"
          >
            ESP-WROOM-32
          </text>
          <text
            x={ESP32_BOARD.x + 122}
            y={ESP32_BOARD.y + 143}
            className="iot-esp-rf-sub"
            textAnchor="middle"
          >
            Wi-Fi + BLE · 240MHz
          </text>
          <text
            x={ESP32_BOARD.x + 122}
            y={ESP32_BOARD.y + 162}
            className="iot-esp-rf-tiny"
            textAnchor="middle"
          >
            12-BIT ADC · 3.3V LOGIC
          </text>

          {/* AMS1117 3.3V Voltage Regulator */}
          <g transform={`translate(${ESP32_BOARD.x + 56}, ${ESP32_BOARD.y + 230})`}>
            <rect x="0" y="0" width="32" height="22" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="0.9" />
            <rect x="8" y="-5" width="16" height="5" fill="#cbd5e1" />
            <rect x="3" y="22" width="5" height="5" fill="#cbd5e1" />
            <rect x="13.5" y="22" width="5" height="5" fill="#cbd5e1" />
            <rect x="24" y="22" width="5" height="5" fill="#cbd5e1" />
            <text x="16" y="14" fontSize="6.5" fill="#94a3b8" textAnchor="middle" fontFamily="monospace">
              AMS1117
            </text>
          </g>

          {/* CP2102 USB-to-UART Bridge IC */}
          <g transform={`translate(${ESP32_BOARD.x + 100}, ${ESP32_BOARD.y + 318})`}>
            <rect x="0" y="0" width="44" height="44" rx="3" fill="#0c1018" stroke="#475569" strokeWidth="1" />
            <circle cx="8" cy="8" r="2" fill="#64748b" />
            <text x="22" y="24" fontSize="7.5" fill="#cbd5e1" textAnchor="middle" fontFamily="monospace">
              CP2102
            </text>
            <text x="22" y="34" fontSize="6" fill="#64748b" textAnchor="middle" fontFamily="monospace">
              UART
            </text>
          </g>

          {/* Small SMD Capacitors & Resistors for Authentic PCB Density */}
          {(
            [
              [116, 224, "#b45309"],
              [128, 224, "#b45309"],
              [144, 232, "#1e293b"],
              [156, 232, "#1e293b"],
              [116, 286, "#b45309"],
              [154, 286, "#1e293b"],
            ] as const
          ).map(([rx, ry, col], i) => (
            <g key={i} transform={`translate(${ESP32_BOARD.x + rx}, ${ESP32_BOARD.y + ry})`}>
              <rect x="0" y="0" width="9" height="4.5" rx="0.8" fill={col} stroke="#94a3b8" strokeWidth="0.6" />
            </g>
          ))}

          {/* EN & BOOT Tactile Pushbuttons */}
          {[
            { x: ESP32_BOARD.x + 58, y: ESP32_BOARD.y + 422, label: "EN" },
            { x: ESP32_BOARD.x + 158, y: ESP32_BOARD.y + 422, label: "BOOT" },
          ].map((btn) => (
            <g key={btn.label}>
              <rect
                x={btn.x}
                y={btn.y}
                width="28"
                height="22"
                rx="3"
                fill="#cbd5e1"
                stroke="#475569"
                strokeWidth="1"
              />
              <circle cx={btn.x + 14} cy={btn.y + 11} r="6.5" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
              <text
                x={btn.x + 14}
                y={btn.y + 34}
                fontSize="8.5"
                fontWeight="700"
                fill="#cbd5e1"
                textAnchor="middle"
                fontFamily="monospace"
              >
                {btn.label}
              </text>
            </g>
          ))}

          {/* Red PWR Indicator LED & Blue Status LED */}
          <g>
            <rect
              x={ESP32_BOARD.x + 70}
              y={ESP32_BOARD.y + 382}
              width="10"
              height="6"
              rx="1.5"
              fill={usbPower ? "#ef4444" : "#451a1a"}
              filter={usbPower ? "url(#iot-pwr-glow)" : undefined}
            />
            <text x={ESP32_BOARD.x + 75} y={ESP32_BOARD.y + 399} fontSize="7.5" fill="#94a3b8" textAnchor="middle" fontFamily="monospace">
              PWR
            </text>
            <rect
              x={ESP32_BOARD.x + 164}
              y={ESP32_BOARD.y + 382}
              width="10"
              height="6"
              rx="1.5"
              fill={usbPower && simulationRunning ? "#38bdf8" : "#172554"}
              filter={usbPower && simulationRunning ? "url(#iot-pwr-glow)" : undefined}
            />
            <text x={ESP32_BOARD.x + 169} y={ESP32_BOARD.y + 399} fontSize="7.5" fill="#94a3b8" textAnchor="middle" fontFamily="monospace">
              IO2
            </text>
          </g>

          {/* Silkscreen Board Title */}
          <text
            x={ESP32_BOARD.x + 122}
            y={ESP32_BOARD.y + 280}
            className="iot-esp-silk"
            textAnchor="middle"
          >
            ESP32 DEVKIT V1
          </text>

          {/* Micro-USB Metallic Connector + Interactive USB Power Cable */}
          <g
            className="iot-usb-plug"
            onClick={(e) => {
              e.stopPropagation();
              onToggleUsbPower();
            }}
            onMouseEnter={(e) =>
              onHoverTip({
                title: `ESP32 USB Power (${usbPower ? "CONNECTED · ON" : "DISCONNECTED · OFF"})`,
                subtitle: "5V USB → 3.3V Regulated Rail",
                detail: "Click to toggle USB power supply.",
                clientX: e.clientX,
                clientY: e.clientY,
              })
            }
            onMouseLeave={() => onHoverTip(null)}
          >
            <rect
              x={ESP32_BOARD.x + 96}
              y={ESP32_BOARD.y + ESP32_BOARD.height - 20}
              width="52"
              height="26"
              rx="3"
              fill="url(#iot-usb-metal)"
              stroke="#334155"
              strokeWidth="1.3"
            />
            <rect
              x={ESP32_BOARD.x + 105}
              y={ESP32_BOARD.y + ESP32_BOARD.height - 8}
              width="34"
              height="8"
              rx="1.5"
              fill="#0f172a"
            />
            {/* Plugged / Unplugged Cable Boot */}
            <g transform={`translate(0, ${usbPower ? 0 : 18})`}>
              <rect
                x={ESP32_BOARD.x + 101}
                y={ESP32_BOARD.y + ESP32_BOARD.height + 5}
                width="42"
                height="26"
                rx="4"
                fill={usbPower ? "#1e293b" : "#334155"}
                stroke={usbPower ? "#22c55e" : "#ef4444"}
                strokeWidth="1.5"
              />
              <rect
                x={ESP32_BOARD.x + 114}
                y={ESP32_BOARD.y + ESP32_BOARD.height + 31}
                width="16"
                height="34"
                rx="3"
                fill="#0f172a"
              />
              <text
                x={ESP32_BOARD.x + 122}
                y={ESP32_BOARD.y + ESP32_BOARD.height + 22}
                fontSize="8.5"
                fontWeight="800"
                fill={usbPower ? "#86efac" : "#fca5a5"}
                textAnchor="middle"
                fontFamily="monospace"
              >
                {usbPower ? "USB ON" : "USB OFF"}
              </text>
            </g>
          </g>

          {/* Left & Right Header Pin Silkscreen Labels */}
          {ESP32_LEFT_PINS.map((p, idx) => {
            const py = ESP32_BOARD.pinStartY + idx * ESP32_BOARD.pinPitchY;
            const highlightCol =
              p.id === "ESP:GPIO34"
                ? "#38bdf8"
                : p.role === "gnd"
                ? "#94a3b8"
                : p.role === "power"
                ? "#f87171"
                : "#e2e8f0";
            return (
              <text
                key={p.id}
                x={ESP32_BOARD.leftPinX + 14}
                y={py + 3.5}
                className="iot-pin-label"
                fill={highlightCol}
                textAnchor="start"
                pointerEvents="none"
              >
                {p.label}
              </text>
            );
          })}
          {ESP32_RIGHT_PINS.map((p, idx) => {
            const py = ESP32_BOARD.pinStartY + idx * ESP32_BOARD.pinPitchY;
            const highlightCol =
              p.id === "ESP:3V3"
                ? "#f87171"
                : p.id === "ESP:GPIO23"
                ? "#4ade80"
                : p.role === "gnd"
                ? "#94a3b8"
                : "#e2e8f0";
            return (
              <text
                key={p.id}
                x={ESP32_BOARD.rightPinX - 14}
                y={py + 3.5}
                className="iot-pin-label"
                fill={highlightCol}
                textAnchor="end"
                pointerEvents="none"
              >
                {p.label}
              </text>
            );
          })}
        </g>

        {/* ================= 30-COLUMN SOLDERLESS BREADBOARD ================= */}
        <g
          data-guide-id="iot-breadboard"
          filter="url(#iot-board-shadow)"
          onClick={onBreadboardClick}
        >
          {/* Main Molded Ivory Body */}
          <rect
            x={BREADBOARD.x}
            y={BREADBOARD.y}
            width={BREADBOARD.width}
            height={BREADBOARD.height}
            rx="10"
            fill="url(#iot-bb-body)"
            stroke="#94a3b8"
            strokeWidth="1.5"
          />

          {/* Top Power Rail Stripes (+ Red, - Blue) */}
          <line
            x1={BREADBOARD.x + 34}
            y1={BREADBOARD.topRailPosY - 12}
            x2={BREADBOARD.x + BREADBOARD.width - 34}
            y2={BREADBOARD.topRailPosY - 12}
            stroke="#dc2626"
            strokeWidth="2.2"
          />
          <line
            x1={BREADBOARD.x + 34}
            y1={BREADBOARD.topRailNegY + 12}
            x2={BREADBOARD.x + BREADBOARD.width - 34}
            y2={BREADBOARD.topRailNegY + 12}
            stroke="#2563eb"
            strokeWidth="2.2"
          />
          <text x={BREADBOARD.x + 22} y={BREADBOARD.topRailPosY + 4} className="iot-bb-plus">+</text>
          <text x={BREADBOARD.x + 22} y={BREADBOARD.topRailNegY + 4} className="iot-bb-minus">−</text>

          {/* Bottom Power Rail Stripes (+ Red, - Blue) */}
          <line
            x1={BREADBOARD.x + 34}
            y1={BREADBOARD.bottomRailPosY - 12}
            x2={BREADBOARD.x + BREADBOARD.width - 34}
            y2={BREADBOARD.bottomRailPosY - 12}
            stroke="#dc2626"
            strokeWidth="2.2"
          />
          <line
            x1={BREADBOARD.x + 34}
            y1={BREADBOARD.bottomRailNegY + 12}
            x2={BREADBOARD.x + BREADBOARD.width - 34}
            y2={BREADBOARD.bottomRailNegY + 12}
            stroke="#2563eb"
            strokeWidth="2.2"
          />
          <text x={BREADBOARD.x + 22} y={BREADBOARD.bottomRailPosY + 4} className="iot-bb-plus">+</text>
          <text x={BREADBOARD.x + 22} y={BREADBOARD.bottomRailNegY + 4} className="iot-bb-minus">−</text>

          {/* Central DIP IC Ravine */}
          <rect
            x={BREADBOARD.x + 20}
            y={316}
            width={BREADBOARD.width - 40}
            height="16"
            rx="3"
            fill="#d6cebe"
            stroke="#b8ae9b"
            strokeWidth="1"
          />

          {/* Row Letters (a..e, f..j) */}
          {BREADBOARD.topRows.map((row, idx) => (
            <text
              key={row}
              x={BREADBOARD.x + 24}
              y={BREADBOARD.topRowStartY + idx * BREADBOARD.rowPitchY + 3.5}
              className="iot-bb-axis"
              textAnchor="middle"
              pointerEvents="none"
            >
              {row}
            </text>
          ))}
          {BREADBOARD.bottomRows.map((row, idx) => (
            <text
              key={row}
              x={BREADBOARD.x + 24}
              y={BREADBOARD.bottomRowStartY + idx * BREADBOARD.rowPitchY + 3.5}
              className="iot-bb-axis"
              textAnchor="middle"
              pointerEvents="none"
            >
              {row}
            </text>
          ))}

          {/* Column Numbers (1, 5, 10, 15, 20, 25, 30) */}
          {[1, 5, 10, 15, 20, 25, 30].map((col) => {
            const cx = BREADBOARD.colStartX + (col - 1) * BREADBOARD.colPitchX;
            return (
              <g key={col} pointerEvents="none">
                <text x={cx} y={211} className="iot-bb-axis" textAnchor="middle">
                  {col}
                </text>
                <text x={cx} y={443} className="iot-bb-axis" textAnchor="middle">
                  {col}
                </text>
              </g>
            );
          })}

          {/* Breadboard Continuity Highlight for Hovered Strip / Rail */}
          {hoveredStripId && hoveredStripId.startsWith("STRIP:") && (() => {
            const parts = hoveredStripId.split(":");
            const side = parts[1];
            const col = Number(parts[2]);
            const cx = BREADBOARD.colStartX + (col - 1) * BREADBOARD.colPitchX;
            const sy = side === "T" ? BREADBOARD.topRowStartY - 8 : BREADBOARD.bottomRowStartY - 8;
            return (
              <rect
                x={cx - 8}
                y={sy}
                width="16"
                height={4 * BREADBOARD.rowPitchY + 16}
                rx="5"
                fill="#0ea5e9"
                fillOpacity="0.22"
                stroke="#0284c7"
                strokeWidth="1.3"
                pointerEvents="none"
              />
            );
          })()}

          {hoveredStripId && hoveredStripId.startsWith("RAIL:") && (() => {
            const ry =
              hoveredStripId === "RAIL:T+"
                ? BREADBOARD.topRailPosY
                : hoveredStripId === "RAIL:T-"
                ? BREADBOARD.topRailNegY
                : hoveredStripId === "RAIL:B+"
                ? BREADBOARD.bottomRailPosY
                : BREADBOARD.bottomRailNegY;
            const xStart = BREADBOARD.colStartX + (RAIL_HOLE_COLS[0] - 1) * BREADBOARD.colPitchX - 8;
            const xEnd =
              BREADBOARD.colStartX +
              (RAIL_HOLE_COLS[RAIL_HOLE_COLS.length - 1] - 1) * BREADBOARD.colPitchX +
              8;
            return (
              <rect
                x={xStart}
                y={ry - 7}
                width={xEnd - xStart}
                height="14"
                rx="5"
                fill={hoveredStripId.endsWith("+") ? "#ef4444" : "#3b82f6"}
                fillOpacity="0.18"
                stroke={hoveredStripId.endsWith("+") ? "#dc2626" : "#2563eb"}
                strokeWidth="1.2"
                pointerEvents="none"
              />
            );
          })()}

          {/* Pending component drop hint */}
          {pendingComponentType && (
            <rect
              x={BREADBOARD.x + 36}
              y={BREADBOARD.topRowStartY - 12}
              width={BREADBOARD.width - 52}
              height={224}
              rx="6"
              fill="#38bdf8"
              fillOpacity="0.08"
              stroke="#0284c7"
              strokeWidth="1.6"
              strokeDasharray="6 4"
              pointerEvents="none"
            />
          )}
        </g>

        {/* ================= VISUAL TERMINALS LAYER (ESP32 PINS + BREADBOARD HOLES) ================= */}
        <g pointerEvents="none">
          {IOT_TERMINALS.map((term) => {
            const isHovered = hoveredTerminalId === term.id;
            const isStart = activeWireStart === term.id;
            const isHL = highlightSet.has(term.id);
            const conn = connectedCounts.get(term.id);
            const energy = evaluation.terminalEnergized[term.id];

            if (term.kind === "esp32") {
              return (
                <g key={term.id}>
                  {isHL && (
                    <circle
                      cx={term.x}
                      cy={term.y}
                      r="11.5"
                      fill="#f59e0b"
                      fillOpacity="0.26"
                      stroke="#f59e0b"
                      strokeWidth="2"
                      className="iot-pulse-ring"
                    />
                  )}
                  {(isHovered || isStart) && (
                    <circle
                      cx={term.x}
                      cy={term.y}
                      r="10"
                      fill={isStart ? activeWireColor : "#38bdf8"}
                      fillOpacity="0.28"
                      stroke={isStart ? activeWireColor : "#38bdf8"}
                      strokeWidth="1.8"
                    />
                  )}
                  <circle cx={term.x} cy={term.y} r="6.2" fill="url(#iot-gold-pin)" stroke="#713f12" strokeWidth="0.8" />
                  <circle cx={term.x} cy={term.y} r="2.7" fill="#0f172a" />
                  {conn && (
                    <circle cx={term.x} cy={term.y} r="3.4" fill={conn.color} stroke="#ffffff" strokeWidth="1" />
                  )}
                </g>
              );
            }

            // Breadboard square metallic socket hole
            const energyStroke =
              energy === "3v3"
                ? "#dc2626"
                : energy === "gnd"
                ? "#334155"
                : energy === "signal-hi"
                ? "#16a34a"
                : energy === "adc"
                ? "#2563eb"
                : "#78716c";

            return (
              <g key={term.id}>
                {isHL && (
                  <circle
                    cx={term.x}
                    cy={term.y}
                    r="9.5"
                    fill="#f59e0b"
                    fillOpacity="0.28"
                    stroke="#f59e0b"
                    strokeWidth="1.8"
                    className="iot-pulse-ring"
                  />
                )}
                {(isHovered || isStart) && (
                  <circle
                    cx={term.x}
                    cy={term.y}
                    r="8.2"
                    fill={isStart ? activeWireColor : "#38bdf8"}
                    fillOpacity="0.25"
                    stroke={isStart ? activeWireColor : "#0284c7"}
                    strokeWidth="1.6"
                  />
                )}
                <rect
                  x={term.x - 4}
                  y={term.y - 4}
                  width="8"
                  height="8"
                  rx="1.4"
                  fill="#292524"
                  stroke={energyStroke}
                  strokeWidth={energy !== "off" ? 1.2 : 0.7}
                />
                {conn && (
                  <circle cx={term.x} cy={term.y} r="3.3" fill={conn.color} stroke="#ffffff" strokeWidth="1" />
                )}
              </g>
            );
          })}
        </g>

        {/* ================= PLACED DISCRETE COMPONENTS ON BREADBOARD ================= */}
        <g>
          {components.map((cmp) => {
            const tA = IOT_TERMINAL_MAP[cmp.holeA];
            const tB = IOT_TERMINAL_MAP[cmp.holeB];
            if (!tA || !tB) return null;
            const spec = IOT_COMPONENT_SPECS[cmp.type];

            return renderPlacedComponent(cmp.type, tA.x, tA.y, tB.x, tB.y, {
              id: cmp.id,
              reversed: cmp.reversed,
              isSelected: selectedComponentId === cmp.id,
              guideId: spec.guideId,
              onPointerDown: (e) => onComponentPointerDown(e, cmp),
              onMouseEnter: (e) =>
                onHoverTip({
                  title: spec.name,
                  subtitle: `${cmp.holeA} ↔ ${cmp.holeB}${
                    cmp.type === "led"
                      ? cmp.reversed
                        ? " (Reversed Polarity)"
                        : " (Anode + left, Cathode - right)"
                      : ""
                  }`,
                  detail: `${spec.description} Drag to reposition or click to inspect/delete.`,
                  clientX: e.clientX,
                  clientY: e.clientY,
                }),
              onMouseLeave: () => onHoverTip(null),
            });
          })}
        </g>

        {/* ================= JUMPER WIRES LAYER ================= */}
        <g>
          {wires.map((w) => {
            const fromT = IOT_TERMINAL_MAP[w.from];
            const toT = IOT_TERMINAL_MAP[w.to];
            if (!fromT || !toT) return null;
            const d = computeJumperWirePath(fromT.x, fromT.y, toT.x, toT.y, w.id);
            const isSel = selectedWireId === w.id;

            return (
              <g
                key={w.id}
                className="iot-wire-group"
                onPointerDown={(e) => {
                  if (e.button === 0) e.stopPropagation();
                }}
                onClick={(e) => onWireClick(e, w.id)}
                onDoubleClick={(e) => onWireDelete(e, w.id)}
                onMouseEnter={(e) =>
                  onHoverTip({
                    title: `Jumper Wire: ${fromT.shortLabel} ↔ ${toT.shortLabel}`,
                    subtitle: `${w.from} → ${w.to}`,
                    detail: "Click to select/recolor · Double-click or press Delete to remove.",
                    clientX: e.clientX,
                    clientY: e.clientY,
                  })
                }
                onMouseLeave={() => onHoverTip(null)}
              >
                {/* Wide invisible hit stroke */}
                <path d={d} fill="none" stroke="transparent" strokeWidth="14" strokeLinecap="round" />
                {isSel && (
                  <path
                    d={d}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="9"
                    strokeOpacity="0.65"
                    strokeLinecap="round"
                  />
                )}
                <path
                  d={d}
                  fill="none"
                  stroke={w.color}
                  strokeWidth={isSel ? 4.8 : 4}
                  strokeLinecap="round"
                  filter="url(#iot-wire-shadow)"
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.32"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  pointerEvents="none"
                />
                {/* Molded Jumper Connector Boots */}
                {[fromT, toT].map((pt, idx) => (
                  <g key={idx} pointerEvents="none">
                    <circle cx={pt.x} cy={pt.y} r="5.2" fill={w.color} stroke="#0f172a" strokeWidth="1.1" />
                    <circle cx={pt.x - 1.2} cy={pt.y - 1.2} r="1.5" fill="#ffffff" opacity="0.55" />
                  </g>
                ))}
              </g>
            );
          })}

          {/* Live Snapping Wire Preview */}
          {activeStartTerm && previewEnd && (
            <g pointerEvents="none">
              <path
                d={computeJumperWirePath(
                  activeStartTerm.x,
                  activeStartTerm.y,
                  previewEnd.x,
                  previewEnd.y,
                  "preview"
                )}
                fill="none"
                stroke={activeWireColor}
                strokeWidth="4"
                strokeDasharray={previewEnd.snapped ? undefined : "7 5"}
                strokeLinecap="round"
                opacity="0.92"
              />
              <circle
                cx={previewEnd.x}
                cy={previewEnd.y}
                r={previewEnd.snapped ? 7 : 4.5}
                fill={activeWireColor}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            </g>
          )}
        </g>

        {/* ================= TERMINAL INTERACTIVE HIT LAYER (ABOVE WIRE ENDPOINTS) ================= */}
        <g>
          {IOT_TERMINALS.map((term) => (
            <circle
              key={`hit-${term.id}`}
              cx={term.x}
              cy={term.y}
              r={term.kind === "esp32" ? 10.5 : 8.5}
              fill="transparent"
              className="iot-terminal-hit"
              data-terminal-id={term.id}
              data-guide-id={term.guideId}
              onPointerDown={(e) => onTerminalPointerDown(e, term.id)}
              onPointerUp={(e) => onTerminalPointerUp(e, term.id)}
              onMouseEnter={(e) =>
                onTerminalHover(term.id, {
                  ...getTerminalTip(term, evaluation),
                  clientX: e.clientX,
                  clientY: e.clientY,
                })
              }
              onMouseMove={(e) =>
                onTerminalHover(term.id, {
                  ...getTerminalTip(term, evaluation),
                  clientX: e.clientX,
                  clientY: e.clientY,
                })
              }
              onMouseLeave={() => onTerminalHover(null, null)}
            />
          ))}
        </g>

        {/* ================= FLOATING GHOST COMPONENT WHILE DRAGGING ================= */}
        {draggingComponent && (() => {
          if (draggingComponent.snapped) {
            const tA = IOT_TERMINAL_MAP[draggingComponent.snapped.holeA];
            const tB = IOT_TERMINAL_MAP[draggingComponent.snapped.holeB];
            if (tA && tB) {
              return renderPlacedComponent(draggingComponent.type, tA.x, tA.y, tB.x, tB.y, {
                isGhost: true,
              });
            }
          }
          const spanPx = IOT_COMPONENT_SPECS[draggingComponent.type].colSpan * BREADBOARD.colPitchX;
          return renderPlacedComponent(
            draggingComponent.type,
            draggingComponent.svgX - spanPx / 2,
            draggingComponent.svgY,
            draggingComponent.svgX + spanPx / 2,
            draggingComponent.svgY,
            { isGhost: true }
          );
        })()}
      </g>
    </svg>
  );
};
