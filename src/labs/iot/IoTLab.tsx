import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Cpu,
  FlipHorizontal2,
  Maximize2,
  Play,
  Power,
  Redo2,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { IoTComponentType, LabProps, PlacedIoTComponent } from "./types";
import {
  COMPONENT_TYPES_ORDER,
  IOT_COMPONENT_SPECS,
  IOT_WIRE_COLORS,
  WORKSPACE_VIEWBOX_HEIGHT,
  WORKSPACE_VIEWBOX_WIDTH,
  findNearestBreadboardPlacement,
} from "./engine/boardLayout";
import {
  IOT_EXPERIMENT,
  computeCompletedStepIds,
  guidanceSteps,
} from "./data/experimentData";
import { createIoTLabStore } from "./store/useIoTLabStore";
import {
  WorkspaceBoardSvg,
  type DraggingComponentState,
  type HoverTip,
} from "./components/WorkspaceBoardSvg";
import { StreetSceneSvg } from "./components/StreetSceneSvg";
import { EducationPanel, type IoTPanelTab } from "./components/EducationPanel";
import "./styles/iotLab.css";

function clientToSvgCoords(
  svg: SVGSVGElement | null,
  clientX: number,
  clientY: number,
  zoom: number,
  pan: { x: number; y: number }
): { x: number; y: number } | null {
  if (!svg) return null;
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const vp = pt.matrixTransform(ctm.inverse());
  const cx = WORKSPACE_VIEWBOX_WIDTH / 2;
  const cy = WORKSPACE_VIEWBOX_HEIGHT / 2;
  return {
    x: (vp.x - (cx + pan.x)) / zoom + cx,
    y: (vp.y - (cy + pan.y)) / zoom + cy,
  };
}

export const IoTLab: React.FC<LabProps> = ({
  onBack,
  mode: initialMode = "guided",
  onLabStateChange,
  labBuddyEnabled = true,
  onToggleLabBuddy,
}) => {
  const useStore = useMemo(() => createIoTLabStore(), []);

  const [mode, setMode] = useState<"guided" | "practice">(initialMode);
  const [activeTab, setActiveTab] = useState<IoTPanelTab>("guide");

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const usbPower = useStore((s) => s.usbPower);
  const simulationRunning = useStore((s) => s.simulationRunning);
  const lightIntensity = useStore((s) => s.lightIntensity);
  const timePreset = useStore((s) => s.timePreset);
  const lightTestedCount = useStore((s) => s.lightTestedCount);

  const components = useStore((s) => s.components);
  const wires = useStore((s) => s.wires);
  const codeText = useStore((s) => s.codeText);
  const codeConfig = useStore((s) => s.codeConfig);
  const evaluation = useStore((s) => s.evaluation);
  const verification = useStore((s) => s.verification);
  const serialLogs = useStore((s) => s.serialLogs);
  const telemetryHistory = useStore((s) => s.telemetryHistory);
  const observations = useStore((s) => s.observations);
  const vivaScore = useStore((s) => s.vivaScore);

  const selectedWireColor = useStore((s) => s.selectedWireColor);
  const selectedWireId = useStore((s) => s.selectedWireId);
  const selectedComponentId = useStore((s) => s.selectedComponentId);
  const activeWireStart = useStore((s) => s.activeWireStart);
  const pendingComponentType = useStore((s) => s.pendingComponentType);
  const highlightedTerminalIds = useStore((s) => s.highlightedTerminalIds);
  const zoom = useStore((s) => s.zoom);
  const pan = useStore((s) => s.pan);
  const statusBanner = useStore((s) => s.statusBanner);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);

  const rootRef = useRef<HTMLDivElement>(null);
  const benchRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const [hoveredTerminalId, setHoveredTerminalId] = useState<string | null>(null);
  const [hoverTip, setHoverTip] = useState<HoverTip | null>(null);
  const [wireCursorSvg, setWireCursorSvg] = useState<{ x: number; y: number } | null>(null);
  const [draggingComp, setDraggingComp] = useState<DraggingComponentState | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  const wireDragStart = useRef<{ x: number; y: number; termId: string } | null>(null);
  const compDragStart = useRef<{
    type: IoTComponentType;
    sourceId?: string;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const completedStepIds = useMemo(
    () =>
      computeCompletedStepIds({
        components,
        evaluation,
        usbPower,
        simulationRunning,
        lightTestedCount,
        verifiedPassed: Boolean(verification?.passed),
      }),
    [components, evaluation, usbPower, simulationRunning, lightTestedCount, verification]
  );

  const currentStep = useMemo(() => {
    const done = new Set(completedStepIds);
    const firstIncomplete = guidanceSteps.find((s) => !done.has(s.id));
    return firstIncomplete?.id ?? guidanceSteps[guidanceSteps.length - 1].id;
  }, [completedStepIds]);

  const isComplete = Boolean(verification?.passed);

  // Periodic controlled simulation telemetry & serial monitor sampling
  useEffect(() => {
    if (!usbPower || !simulationRunning) return;
    const ms = Math.max(250, Math.min(5000, codeConfig.intervalMs));
    const timer = window.setInterval(() => {
      useStore.getState().tickTelemetry();
    }, ms);
    return () => window.clearInterval(timer);
  }, [usbPower, simulationRunning, codeConfig.intervalMs, useStore]);

  // Emit lab state changes through the mandatory LabProps integration contract
  useEffect(() => {
    if (!onLabStateChange) return;
    const selComp = components.find((c) => c.id === selectedComponentId) ?? null;
    onLabStateChange({
      subjectId: IOT_EXPERIMENT.subjectId,
      experimentId: IOT_EXPERIMENT.experimentId,
      mode,
      currentStep,
      completedStepIds,
      selectedComponent: selComp ? selComp.type : pendingComponentType,
      activeTerminal: activeWireStart ?? hoveredTerminalId,
      connections: wires.map((w) => ({ id: w.id, from: w.from, to: w.to, color: w.color })),
      diagnostics: evaluation.diagnostics,
      readings: evaluation.readings,
      isComplete,
    });
  }, [
    onLabStateChange,
    mode,
    currentStep,
    completedStepIds,
    components,
    selectedComponentId,
    pendingComponentType,
    activeWireStart,
    hoveredTerminalId,
    wires,
    evaluation,
    isComplete,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const st = useStore.getState();
      if (e.key === "Escape") {
        setDraggingComp(null);
        compDragStart.current = null;
        wireDragStart.current = null;
        setWireCursorSvg(null);
        st.setActiveWireStart(null);
        st.setPendingComponentType(null);
        st.setSelectedWireId(null);
        st.setSelectedComponentId(null);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        st.redo();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (st.selectedWireId) {
          e.preventDefault();
          st.removeWire(st.selectedWireId);
        } else if (st.selectedComponentId) {
          e.preventDefault();
          st.removeComponent(st.selectedComponentId);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [useStore]);

  // Smooth wheel zoom on workbench
  useEffect(() => {
    const el = benchRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      useStore.getState().zoomBy(e.deltaY < 0 ? 0.12 : -0.12);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [useStore]);

  // Pointer move / up handlers for dragging components, wires, and board panning
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const st = useStore.getState();

      if (panDragRef.current) {
        const rect = svgRef.current?.getBoundingClientRect();
        const scaleX = rect ? WORKSPACE_VIEWBOX_WIDTH / rect.width : 1;
        const scaleY = rect ? WORKSPACE_VIEWBOX_HEIGHT / rect.height : 1;
        st.setPan({
          x: panDragRef.current.origX + (e.clientX - panDragRef.current.startX) * scaleX,
          y: panDragRef.current.origY + (e.clientY - panDragRef.current.startY) * scaleY,
        });
        return;
      }

      if (compDragStart.current) {
        const dist = Math.hypot(
          e.clientX - compDragStart.current.startX,
          e.clientY - compDragStart.current.startY
        );
        if (!compDragStart.current.active && dist > 6) {
          compDragStart.current.active = true;
        }
        if (compDragStart.current.active) {
          const coords = clientToSvgCoords(svgRef.current, e.clientX, e.clientY, st.zoom, st.pan);
          if (coords) {
            const snapped = findNearestBreadboardPlacement(
              coords.x,
              coords.y,
              compDragStart.current.type
            );
            setDraggingComp({
              type: compDragStart.current.type,
              sourceId: compDragStart.current.sourceId,
              svgX: coords.x,
              svgY: coords.y,
              snapped: snapped ? { holeA: snapped.holeA, holeB: snapped.holeB } : null,
            });
          }
        }
        return;
      }

      if (st.activeWireStart) {
        const coords = clientToSvgCoords(svgRef.current, e.clientX, e.clientY, st.zoom, st.pan);
        if (coords) setWireCursorSvg(coords);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const st = useStore.getState();

      if (panDragRef.current) {
        panDragRef.current = null;
        setIsPanning(false);
        return;
      }

      if (compDragStart.current) {
        const drag = compDragStart.current;
        compDragStart.current = null;
        if (drag.active) {
          const coords = clientToSvgCoords(svgRef.current, e.clientX, e.clientY, st.zoom, st.pan);
          const placement = coords ? findNearestBreadboardPlacement(coords.x, coords.y, drag.type) : null;
          if (placement) {
            if (drag.sourceId) {
              st.moveComponent(drag.sourceId, placement.holeA, placement.holeB);
            } else {
              st.placeComponent(drag.type, placement.holeA, placement.holeB);
            }
          }
          setDraggingComp(null);
          return;
        }
        if (drag.sourceId) {
          st.setSelectedComponentId(st.selectedComponentId === drag.sourceId ? null : drag.sourceId);
        }
        setDraggingComp(null);
        return;
      }

      if (wireDragStart.current) {
        const startInfo = wireDragStart.current;
        wireDragStart.current = null;
        const dist = Math.hypot(e.clientX - startInfo.x, e.clientY - startInfo.y);
        if (dist > 12) {
          const el = (e.target as Element | null)?.closest("[data-terminal-id]");
          if (!el) {
            st.setActiveWireStart(null);
            setWireCursorSvg(null);
          }
        }
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [useStore]);

  const handleTerminalPointerDown = useCallback(
    (e: React.PointerEvent, terminalId: string) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      const st = useStore.getState();

      if (st.activeWireStart) {
        if (st.activeWireStart === terminalId) {
          st.setActiveWireStart(null);
          setWireCursorSvg(null);
        } else {
          st.addWire(st.activeWireStart, terminalId);
          setWireCursorSvg(null);
        }
        wireDragStart.current = null;
        return;
      }

      st.setActiveWireStart(terminalId);
      st.setSelectedWireId(null);
      st.setSelectedComponentId(null);
      wireDragStart.current = { x: e.clientX, y: e.clientY, termId: terminalId };
      const coords = clientToSvgCoords(svgRef.current, e.clientX, e.clientY, st.zoom, st.pan);
      if (coords) setWireCursorSvg(coords);
    },
    [useStore]
  );

  const handleTerminalPointerUp = useCallback(
    (e: React.PointerEvent, terminalId: string) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      const st = useStore.getState();
      if (!st.activeWireStart || st.activeWireStart === terminalId) return;
      st.addWire(st.activeWireStart, terminalId);
      wireDragStart.current = null;
      setWireCursorSvg(null);
    },
    [useStore]
  );

  const handleStartInventoryDrag = useCallback(
    (e: React.PointerEvent, type: IoTComponentType) => {
      if (e.button !== 0) return;
      compDragStart.current = {
        type,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
      };
    },
    []
  );

  const handleComponentPointerDown = useCallback(
    (e: React.PointerEvent, cmp: PlacedIoTComponent) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      compDragStart.current = {
        type: cmp.type,
        sourceId: cmp.id,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
      };
    },
    []
  );

  const handleBreadboardClick = useCallback(
    (e: React.MouseEvent) => {
      const st = useStore.getState();
      if (!st.pendingComponentType) return;
      e.stopPropagation();
      const coords = clientToSvgCoords(svgRef.current, e.clientX, e.clientY, st.zoom, st.pan);
      if (!coords) return;
      const placement = findNearestBreadboardPlacement(coords.x, coords.y, st.pendingComponentType);
      if (placement) {
        st.placeComponent(st.pendingComponentType, placement.holeA, placement.holeB);
      }
    },
    [useStore]
  );

  const handleBoardPointerDown = useCallback(
    (e: React.PointerEvent) => {
      const st = useStore.getState();
      if (e.button === 1 || (e.button === 0 && !st.activeWireStart)) {
        if (e.button === 0) {
          st.setSelectedWireId(null);
          st.setSelectedComponentId(null);
        }
        panDragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          origX: st.pan.x,
          origY: st.pan.y,
        };
        setIsPanning(true);
      } else if (e.button === 0 && st.activeWireStart) {
        st.setActiveWireStart(null);
        setWireCursorSvg(null);
      }
    },
    [useStore]
  );

  const selectedComponent = useMemo(
    () => components.find((c) => c.id === selectedComponentId) ?? null,
    [components, selectedComponentId]
  );
  const selectedWire = useMemo(
    () => wires.find((w) => w.id === selectedWireId) ?? null,
    [wires, selectedWireId]
  );

  const containerRect = rootRef.current?.getBoundingClientRect() ?? null;
  const tipStyle: React.CSSProperties | undefined =
    hoverTip && containerRect
      ? (() => {
          const rx = hoverTip.clientX - containerRect.left;
          const ry = hoverTip.clientY - containerRect.top;
          return {
            left: Math.max(10, rx > containerRect.width - 270 ? rx - 250 : rx + 14),
            top: Math.max(10, ry > containerRect.height - 110 ? ry - 90 : ry + 14),
          };
        })()
      : undefined;

  return (
    <div ref={rootRef} className="iot-lab">
      {/* Compact Top Header */}
      <header className="iot-topbar">
        <div className="iot-topbar-left">
          {onBack && (
            <button type="button" className="iot-btn iot-btn-ghost" onClick={onBack}>
              <ArrowLeft size={15} />
              <span>Labs</span>
            </button>
          )}
          <div className="iot-brand">
            <span className="iot-brand-badge">
              <Cpu size={15} />
            </span>
            <div>
              <div className="iot-brand-title">IoT Virtual Lab · {IOT_EXPERIMENT.experimentNumber}</div>
              <div className="iot-brand-sub">{IOT_EXPERIMENT.title}</div>
            </div>
          </div>
        </div>

        <div className="iot-topbar-right">
          <div className="iot-segmented" role="group" aria-label="Learning mode">
            <button
              type="button"
              className={mode === "guided" ? "is-active" : ""}
              onClick={() => setMode("guided")}
            >
              Guided
            </button>
            <button
              type="button"
              className={mode === "practice" ? "is-active" : ""}
              onClick={() => setMode("practice")}
            >
              Practice
            </button>
          </div>

          {onToggleLabBuddy && (
            <button
              type="button"
              className={`iot-btn iot-labbuddy-toggle ${labBuddyEnabled ? "is-on" : "is-off"}`}
              onClick={onToggleLabBuddy}
              aria-pressed={labBuddyEnabled}
              title={
                labBuddyEnabled
                  ? "Turn LabBuddy guidance OFF"
                  : "Turn LabBuddy guidance ON"
              }
            >
              <Bot size={13} />
              <span>LabBuddy: {labBuddyEnabled ? "ON" : "OFF"}</span>
            </button>
          )}

          <button
            type="button"
            className={`iot-btn ${usbPower ? "iot-btn-power-on" : "iot-btn-power-off"}`}
            onClick={() => useStore.getState().toggleUsbPower()}
            title="Toggle ESP32 USB Power"
          >
            <Power size={13} />
            <span>{usbPower ? "USB Power ON" : "USB Power OFF"}</span>
          </button>

          <button
            type="button"
            className={`iot-btn ${simulationRunning ? "iot-btn-secondary" : "iot-btn-primary"}`}
            data-guide-id="iot-run"
            onClick={() =>
              simulationRunning
                ? useStore.getState().stopSimulation()
                : useStore.getState().startSimulation()
            }
            title={simulationRunning ? "Pause simulated ESP32 execution" : "Run simulated ESP32 execution"}
          >
            {simulationRunning ? <Square size={12} /> : <Play size={12} />}
            <span>{simulationRunning ? "Running" : "Run"}</span>
          </button>

          <button
            type="button"
            className={`iot-btn iot-btn-primary ${isComplete ? "is-verified" : ""}`}
            data-guide-id="iot-verify"
            onClick={() => {
              useStore.getState().verifyCircuit();
              setActiveTab("observations");
            }}
          >
            {isComplete ? <CheckCircle2 size={14} /> : <ShieldCheck size={14} />}
            <span>{isComplete ? "Verified" : "Verify Circuit"}</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="iot-main-split">
        {/* Left: Electronics Workbench + Live Day/Night Street Environment */}
        <section className="iot-workbench-col" aria-label="ESP32 Electronics Workbench">
          {/* Component Inventory & Wiring Toolbar */}
          <div className="iot-toolbar" role="toolbar" aria-label="IoT components and wiring controls">
            <div className="iot-toolbar-group">
              <span className="iot-toolbar-label">Parts</span>
              {COMPONENT_TYPES_ORDER.map((type) => {
                const spec = IOT_COMPONENT_SPECS[type];
                const placed = components.some((c) => c.type === type);
                const isPending = pendingComponentType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    data-guide-id={spec.guideId}
                    className={`iot-part-chip ${isPending ? "is-active" : ""} ${placed ? "is-placed" : ""}`}
                    title={`Drag onto breadboard or click to place ${spec.name}`}
                    onPointerDown={(e) => handleStartInventoryDrag(e, type)}
                    onClick={() =>
                      useStore.getState().setPendingComponentType(isPending ? null : type)
                    }
                  >
                    <span>{spec.shortName}</span>
                    {placed && <CheckCircle2 size={11} />}
                  </button>
                );
              })}
            </div>

            <div className="iot-toolbar-div" />

            <div className="iot-toolbar-group">
              <span className="iot-toolbar-label">Wire</span>
              <div className="iot-swatches">
                {IOT_WIRE_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    className={`iot-swatch ${selectedWireColor === c.hex ? "is-selected" : ""}`}
                    style={{ backgroundColor: c.hex }}
                    title={c.name}
                    aria-label={`Wire color ${c.name}`}
                    onClick={() => useStore.getState().setSelectedWireColor(c.hex)}
                  />
                ))}
              </div>
            </div>

            <div className="iot-toolbar-div" />

            <div className="iot-toolbar-group">
              <button
                type="button"
                className="iot-tool-icon"
                onClick={() => useStore.getState().undo()}
                disabled={!canUndo}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
              >
                <Undo2 size={14} />
              </button>
              <button
                type="button"
                className="iot-tool-icon"
                onClick={() => useStore.getState().redo()}
                disabled={!canRedo}
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
              >
                <Redo2 size={14} />
              </button>
              <button
                type="button"
                className="iot-tool-icon"
                onClick={() => useStore.getState().clearWires()}
                disabled={wires.length === 0}
                title="Clear all jumper wires"
                aria-label="Clear wires"
              >
                <Trash2 size={14} />
              </button>
              <button
                type="button"
                className="iot-tool-icon"
                onClick={() => useStore.getState().resetLab()}
                title="Reset experiment"
                aria-label="Reset lab"
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                className="iot-tool-icon"
                onClick={() => useStore.getState().zoomBy(-0.15)}
                title="Zoom out"
                aria-label="Zoom out"
              >
                <ZoomOut size={14} />
              </button>
              <span className="iot-zoom-tag">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                className="iot-tool-icon"
                onClick={() => useStore.getState().zoomBy(0.15)}
                title="Zoom in"
                aria-label="Zoom in"
              >
                <ZoomIn size={14} />
              </button>
              <button
                type="button"
                className="iot-tool-icon"
                onClick={() => useStore.getState().resetView()}
                title="Fit view"
                aria-label="Fit view"
              >
                <Maximize2 size={14} />
              </button>
            </div>

            {mode === "guided" && (
              <button
                type="button"
                className="iot-btn iot-btn-example"
                onClick={() => useStore.getState().loadExampleCircuit()}
              >
                <Play size={12} />
                <span>Load Example</span>
              </button>
            )}
          </div>

          {/* Interactive SVG Electronics Bench */}
          <div ref={benchRef} className={`iot-bench-stage ${isPanning ? "is-panning" : ""}`}>
            <WorkspaceBoardSvg
              svgRef={svgRef}
              usbPower={usbPower}
              simulationRunning={simulationRunning}
              lightIntensity={lightIntensity}
              components={components}
              wires={wires}
              evaluation={evaluation}
              selectedWireId={selectedWireId}
              selectedComponentId={selectedComponentId}
              activeWireStart={activeWireStart}
              activeWireColor={selectedWireColor}
              wireCursorSvg={wireCursorSvg}
              hoveredTerminalId={hoveredTerminalId}
              highlightedTerminalIds={highlightedTerminalIds}
              pendingComponentType={pendingComponentType}
              draggingComponent={draggingComp}
              zoom={zoom}
              pan={pan}
              onToggleUsbPower={() => useStore.getState().toggleUsbPower()}
              onTerminalPointerDown={handleTerminalPointerDown}
              onTerminalPointerUp={handleTerminalPointerUp}
              onTerminalHover={(id, tip) => {
                setHoveredTerminalId(id);
                setHoverTip(tip);
              }}
              onWireClick={(e, id) => {
                e.stopPropagation();
                useStore.getState().setSelectedWireId(selectedWireId === id ? null : id);
              }}
              onWireDelete={(e, id) => {
                e.stopPropagation();
                useStore.getState().removeWire(id);
              }}
              onComponentPointerDown={handleComponentPointerDown}
              onBreadboardClick={handleBreadboardClick}
              onBoardPointerDown={handleBoardPointerDown}
              onHoverTip={setHoverTip}
            />

            {/* Floating Inspector for Selected Component (including LED Polarity Flip!) */}
            {selectedComponent && (
              <div className="iot-float-inspector" role="region" aria-label="Selected component inspector">
                <div className="iot-float-head">
                  <strong>{IOT_COMPONENT_SPECS[selectedComponent.type].name}</strong>
                  <button
                    type="button"
                    className="iot-icon-mini"
                    onClick={() => useStore.getState().setSelectedComponentId(null)}
                    aria-label="Close inspector"
                  >
                    <X size={13} />
                  </button>
                </div>
                <div className="iot-float-sub">
                  Pins: {selectedComponent.holeA} ↔ {selectedComponent.holeB}
                </div>
                <div className="iot-float-actions">
                  {selectedComponent.type === "led" && (
                    <button
                      type="button"
                      className="iot-btn iot-btn-secondary"
                      onClick={() => useStore.getState().flipLedPolarity(selectedComponent.id)}
                    >
                      <FlipHorizontal2 size={13} /> Flip Polarity
                    </button>
                  )}
                  <button
                    type="button"
                    className="iot-btn iot-btn-danger"
                    onClick={() => useStore.getState().removeComponent(selectedComponent.id)}
                  >
                    <Trash2 size={13} /> Remove
                  </button>
                </div>
              </div>
            )}

            {/* Floating Inspector for Selected Wire */}
            {selectedWire && (
              <div className="iot-float-inspector" role="region" aria-label="Selected wire inspector">
                <div className="iot-float-head">
                  <strong>
                    Wire: {selectedWire.from} ↔ {selectedWire.to}
                  </strong>
                  <button
                    type="button"
                    className="iot-icon-mini"
                    onClick={() => useStore.getState().setSelectedWireId(null)}
                    aria-label="Close wire inspector"
                  >
                    <X size={13} />
                  </button>
                </div>
                <div className="iot-swatches">
                  {IOT_WIRE_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      className={`iot-swatch ${selectedWire.color === c.hex ? "is-selected" : ""}`}
                      style={{ backgroundColor: c.hex }}
                      onClick={() => useStore.getState().recolorWire(selectedWire.id, c.hex)}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="iot-btn iot-btn-danger"
                  onClick={() => useStore.getState().removeWire(selectedWire.id)}
                >
                  <Trash2 size={13} /> Delete Wire (Del)
                </button>
              </div>
            )}

            {/* Live Status Toast */}
            {statusBanner && (
              <div className={`iot-bench-banner is-${statusBanner.kind}`} role="status">
                {statusBanner.text}
              </div>
            )}
          </div>

          {/* Interactive Day-to-Night Miniature Street Scene Dock */}
          <div className="iot-scene-dock">
            <StreetSceneSvg
              lightIntensity={lightIntensity}
              timePreset={timePreset}
              readings={evaluation.readings}
              onChangeLight={(val) => useStore.getState().setLightIntensity(val, "custom")}
              onSelectPreset={(preset) => useStore.getState().applyTimePreset(preset)}
            />
          </div>
        </section>

        {/* Right: Tabbed Guide, Code/Serial, IoT Dashboard, Observations/Viva, AI Tutor */}
        <EducationPanel
          mode={mode}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          completedStepIds={completedStepIds}
          usbPower={usbPower}
          simulationRunning={simulationRunning}
          componentsCount={components.length}
          wiresCount={wires.length}
          codeText={codeText}
          codeConfig={codeConfig}
          evaluation={evaluation}
          verification={verification}
          serialLogs={serialLogs}
          telemetryHistory={telemetryHistory}
          observations={observations}
          vivaScore={vivaScore}
          onCodeChange={(text) => useStore.getState().setCodeText(text)}
          onUpdateCodeParam={(p, v) => useStore.getState().updateCodeParam(p, v)}
          onRunSim={() => useStore.getState().startSimulation()}
          onStopSim={() => useStore.getState().stopSimulation()}
          onResetCode={() => useStore.getState().resetCode()}
          onClearSerial={() => useStore.getState().clearSerialLogs()}
          onLoadExample={() => useStore.getState().loadExampleCircuit()}
          onVerify={() => useStore.getState().verifyCircuit()}
          onHighlightTerminals={(ids) => useStore.getState().highlightTerminals(ids)}
          onRecordObservation={() => useStore.getState().recordCurrentObservation()}
          onClearObservations={() => useStore.getState().clearObservations()}
          onSubmitViva={(score, total) => useStore.getState().setVivaResult(score, total)}
        />
      </div>

      {/* Hover Tooltip */}
      {hoverTip && tipStyle && (
        <div className="iot-tooltip" style={tipStyle} role="tooltip">
          <div className="iot-tooltip-title">{hoverTip.title}</div>
          {hoverTip.subtitle && <div className="iot-tooltip-sub">{hoverTip.subtitle}</div>}
          {hoverTip.detail && <div className="iot-tooltip-detail">{hoverTip.detail}</div>}
        </div>
      )}
    </div>
  );
};
