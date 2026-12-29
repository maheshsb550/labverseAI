import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ICType, PlacedIC, SimulatorHandle, SimulatorProps } from "./types";
import {
  BOARD_VIEWBOX_HEIGHT,
  BOARD_VIEWBOX_WIDTH,
  SLOT_BOUNDS,
} from "./engine/boardLayout";
import { createSimulatorStore } from "./store/useSimulatorStore";
import { ComponentTray } from "./components/ComponentTray";
import {
  TrainerBoardSvg,
  type DraggingICState,
  type HoverTooltipInfo,
} from "./components/TrainerBoardSvg";
import { InspectorOverlay } from "./components/InspectorOverlay";
import "./styles/simulator.css";

/**
 * Converts client pointer coordinates into unzoomed board SVG coordinates (0..1200, 0..760),
 * accurately inverting the SVG viewBox scaling as well as current zoom & pan transforms.
 */
function clientToBoardCoords(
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
  const viewPt = pt.matrixTransform(ctm.inverse());

  const cx = BOARD_VIEWBOX_WIDTH / 2;
  const cy = BOARD_VIEWBOX_HEIGHT / 2;
  const boardX = (viewPt.x - (cx + pan.x)) / zoom + cx;
  const boardY = (viewPt.y - (cy + pan.y)) / zoom + cy;
  return { x: boardX, y: boardY };
}

function findSlotAtBoardCoords(x: number, y: number): number | null {
  for (const sb of SLOT_BOUNDS) {
    if (
      x >= sb.x - 10 &&
      x <= sb.x + sb.width + 10 &&
      y >= sb.y - 10 &&
      y <= sb.y + sb.height + 10
    ) {
      return sb.slot;
    }
  }
  return null;
}

export const Simulator = forwardRef<SimulatorHandle, SimulatorProps>(function Simulator(
  { onStateChange, mode = "guided", embedded = false },
  ref
) {
  // Each mounted Simulator instance gets its own isolated Zustand store
  const useStore = useMemo(() => createSimulatorStore(), []);

  const power = useStore((s) => s.power);
  const inputs = useStore((s) => s.inputs);
  const ics = useStore((s) => s.ics);
  const wires = useStore((s) => s.wires);
  const evaluation = useStore((s) => s.evaluation);
  const diagnostics = useStore((s) => s.diagnostics);
  const truthTable = useStore((s) => s.truthTable);
  const isCorrect = useStore((s) => s.isCorrect);

  const selectedWireColor = useStore((s) => s.selectedWireColor);
  const selectedWireId = useStore((s) => s.selectedWireId);
  const selectedIcId = useStore((s) => s.selectedIcId);
  const activeWireStart = useStore((s) => s.activeWireStart);
  const pendingIcType = useStore((s) => s.pendingIcType);
  const highlightedTerminalIds = useStore((s) => s.highlightedTerminalIds);
  const zoom = useStore((s) => s.zoom);
  const pan = useStore((s) => s.pan);
  const showPinLabels = useStore((s) => s.showPinLabels);
  const statusBanner = useStore((s) => s.statusBanner);
  const pastLen = useStore((s) => s.past.length);
  const futureLen = useStore((s) => s.future.length);

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const [hoveredTerminalId, setHoveredTerminalId] = useState<string | null>(null);
  const [hoverTooltip, setHoverTooltip] = useState<HoverTooltipInfo | null>(null);
  const [wireCursorSvg, setWireCursorSvg] = useState<{ x: number; y: number } | null>(null);
  const [draggingIc, setDraggingIc] = useState<DraggingICState | null>(null);
  const [datasheetIcType, setDatasheetIcType] = useState<ICType | null>(null);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  // Refs for smooth drag/wire/pan gesture disambiguation
  const wireDragStartClient = useRef<{ x: number; y: number; termId: string } | null>(null);
  const icDragStart = useRef<{
    type: ICType;
    sourceIcId?: string;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  // Emit external SimulatorState whenever core electrical/circuit state changes
  useEffect(() => {
    if (!onStateChange) return;
    onStateChange(useStore.getState().getExternalState());
  }, [onStateChange, useStore, power, inputs, ics, wires, evaluation, diagnostics, truthTable, isCorrect]);

  // Expose mandatory SimulatorHandle via ref
  useImperativeHandle(
    ref,
    () => ({
      reset: () => useStore.getState().reset(),
      verify: () => useStore.getState().verify(),
      loadDemo: () => useStore.getState().loadDemo(),
      undo: () => useStore.getState().undo(),
      redo: () => useStore.getState().redo(),
      setInput: (index: number, value: 0 | 1) => useStore.getState().setInput(index, value),
      setPower: (on: boolean) => useStore.getState().setPower(on),
      highlightTerminals: (ids: string[]) => useStore.getState().highlightTerminals(ids),
      clearHighlights: () => useStore.getState().clearHighlights(),
    }),
    [useStore]
  );

  // Keyboard shortcuts scoped to simulator root (and when focused/active)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const store = useStore.getState();

      if (e.key === "Escape") {
        setDraggingIc(null);
        icDragStart.current = null;
        wireDragStartClient.current = null;
        setWireCursorSvg(null);
        setDatasheetIcType(null);
        store.setActiveWireStart(null);
        store.setPendingIcType(null);
        store.setSelectedWireId(null);
        store.setSelectedIcId(null);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          store.redo();
        } else {
          store.undo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        store.redo();
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (store.selectedWireId) {
          e.preventDefault();
          store.removeWire(store.selectedWireId);
        } else if (store.selectedIcId) {
          e.preventDefault();
          store.removeIC(store.selectedIcId);
        }
        return;
      }

      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        store.zoomBy(0.15);
        return;
      }

      if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        store.zoomBy(-0.15);
        return;
      }

      if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        store.resetView();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [useStore]);

  // Prevent browser page scroll during wheel zoom on the simulator stage
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      useStore.getState().zoomBy(delta);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [useStore]);

  // Global pointer move / up listeners for smooth wiring preview, IC drag, and board pan
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const store = useStore.getState();

      // 1. Panning the board
      if (panDragRef.current) {
        const svg = svgRef.current;
        const rect = svg?.getBoundingClientRect();
        const scaleX = rect ? BOARD_VIEWBOX_WIDTH / rect.width : 1;
        const scaleY = rect ? BOARD_VIEWBOX_HEIGHT / rect.height : 1;
        const dx = (e.clientX - panDragRef.current.startX) * scaleX;
        const dy = (e.clientY - panDragRef.current.startY) * scaleY;
        store.setPan({
          x: panDragRef.current.origPanX + dx,
          y: panDragRef.current.origPanY + dy,
        });
        return;
      }

      // 2. Dragging an IC from tray or from another socket
      if (icDragStart.current) {
        const dist = Math.hypot(
          e.clientX - icDragStart.current.startX,
          e.clientY - icDragStart.current.startY
        );
        if (!icDragStart.current.active && dist > 6) {
          icDragStart.current.active = true;
        }
        if (icDragStart.current.active) {
          const coords = clientToBoardCoords(
            svgRef.current,
            e.clientX,
            e.clientY,
            store.zoom,
            store.pan
          );
          if (coords) {
            setDraggingIc({
              type: icDragStart.current.type,
              sourceIcId: icDragStart.current.sourceIcId,
              svgX: coords.x,
              svgY: coords.y,
              hoveredSlot: findSlotAtBoardCoords(coords.x, coords.y),
            });
          }
        }
        return;
      }

      // 3. Active wire preview cursor tracking
      if (store.activeWireStart) {
        const coords = clientToBoardCoords(
          svgRef.current,
          e.clientX,
          e.clientY,
          store.zoom,
          store.pan
        );
        if (coords) {
          setWireCursorSvg(coords);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const store = useStore.getState();

      // Finish board pan
      if (panDragRef.current) {
        panDragRef.current = null;
        setIsPanning(false);
        return;
      }

      // Finish IC drag
      if (icDragStart.current) {
        const drag = icDragStart.current;
        icDragStart.current = null;
        if (drag.active) {
          const coords = clientToBoardCoords(
            svgRef.current,
            e.clientX,
            e.clientY,
            store.zoom,
            store.pan
          );
          const targetSlot = coords ? findSlotAtBoardCoords(coords.x, coords.y) : null;
          if (targetSlot !== null) {
            if (drag.sourceIcId) {
              store.moveIC(drag.sourceIcId, targetSlot);
            } else {
              store.placeIC(drag.type, targetSlot);
            }
          }
          setDraggingIc(null);
          return;
        }
        // Short click on a placed IC selects it for inspection
        if (drag.sourceIcId) {
          store.setSelectedIcId(
            store.selectedIcId === drag.sourceIcId ? null : drag.sourceIcId
          );
        }
        setDraggingIc(null);
        return;
      }

      // Finish drag-and-release wire if released off any terminal
      if (wireDragStartClient.current) {
        const startInfo = wireDragStartClient.current;
        wireDragStartClient.current = null;
        const dist = Math.hypot(e.clientX - startInfo.x, e.clientY - startInfo.y);
        // If user dragged > 12px and released on empty space, cancel preview
        if (dist > 12) {
          const targetEl = (e.target as Element | null)?.closest("[data-terminal-id]");
          if (!targetEl) {
            store.setActiveWireStart(null);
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
      const store = useStore.getState();

      // Click-to-click completion
      if (store.activeWireStart) {
        if (store.activeWireStart === terminalId) {
          store.setActiveWireStart(null);
          setWireCursorSvg(null);
        } else {
          store.addWire(store.activeWireStart, terminalId);
          setWireCursorSvg(null);
        }
        wireDragStartClient.current = null;
        return;
      }

      // Start new wire (supports both click-then-click and drag-and-release)
      store.setActiveWireStart(terminalId);
      store.setSelectedWireId(null);
      store.setSelectedIcId(null);
      wireDragStartClient.current = { x: e.clientX, y: e.clientY, termId: terminalId };
      const coords = clientToBoardCoords(
        svgRef.current,
        e.clientX,
        e.clientY,
        store.zoom,
        store.pan
      );
      if (coords) setWireCursorSvg(coords);
    },
    [useStore]
  );

  const handleTerminalPointerUp = useCallback(
    (e: React.PointerEvent, terminalId: string) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      const store = useStore.getState();
      if (!store.activeWireStart || store.activeWireStart === terminalId) return;

      // Complete drag-and-release wire when pointer moved onto a different terminal
      store.addWire(store.activeWireStart, terminalId);
      wireDragStartClient.current = null;
      setWireCursorSvg(null);
    },
    [useStore]
  );

  const handleTerminalHover = useCallback(
    (terminalId: string | null, info: HoverTooltipInfo | null) => {
      setHoveredTerminalId(terminalId);
      setHoverTooltip(info);
    },
    []
  );

  const handleStartTrayIcDrag = useCallback(
    (e: React.PointerEvent, type: ICType) => {
      if (e.button !== 0) return;
      icDragStart.current = {
        type,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
      };
    },
    []
  );

  const handleIcPointerDown = useCallback((e: React.PointerEvent, ic: PlacedIC) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    icDragStart.current = {
      type: ic.type,
      sourceIcId: ic.id,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
    };
  }, []);

  const handleSlotClick = useCallback(
    (slot: number) => {
      const store = useStore.getState();
      if (store.pendingIcType) {
        store.placeIC(store.pendingIcType, slot);
      }
    },
    [useStore]
  );

  const handleBoardPointerDown = useCallback(
    (e: React.PointerEvent) => {
      const store = useStore.getState();
      if (e.button === 1 || (e.button === 0 && !store.activeWireStart)) {
        // Clicking empty board background cancels selection and enables smooth pan drag
        if (e.button === 0) {
          store.setSelectedWireId(null);
          store.setSelectedIcId(null);
        }
        panDragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          origPanX: store.pan.x,
          origPanY: store.pan.y,
        };
        setIsPanning(true);
      } else if (e.button === 0 && store.activeWireStart) {
        // Clicking empty board cancels unfinished wire
        store.setActiveWireStart(null);
        setWireCursorSvg(null);
      }
    },
    [useStore]
  );

  const selectedIc = useMemo(
    () => ics.find((ic) => ic.id === selectedIcId) ?? null,
    [ics, selectedIcId]
  );
  const selectedWire = useMemo(
    () => wires.find((w) => w.id === selectedWireId) ?? null,
    [wires, selectedWireId]
  );

  return (
    <div ref={rootRef} className="lv-sim-root" tabIndex={-1}>
      <ComponentTray
        mode={mode}
        embedded={embedded}
        pendingIcType={pendingIcType}
        selectedWireColor={selectedWireColor}
        canUndo={pastLen > 0}
        canRedo={futureLen > 0}
        hasWires={wires.length > 0}
        showPinLabels={showPinLabels}
        zoom={zoom}
        isCorrect={isCorrect}
        onStartIcDrag={handleStartTrayIcDrag}
        onSelectPendingIc={(type) => {
          const cur = useStore.getState().pendingIcType;
          useStore.getState().setPendingIcType(cur === type ? null : type);
        }}
        onInspectIcType={(type) => setDatasheetIcType(type)}
        onSelectWireColor={(hex) => useStore.getState().setSelectedWireColor(hex)}
        onTogglePinLabels={() => useStore.getState().setShowPinLabels(!showPinLabels)}
        onUndo={() => useStore.getState().undo()}
        onRedo={() => useStore.getState().redo()}
        onClearWires={() => useStore.getState().clearWires()}
        onReset={() => useStore.getState().reset()}
        onLoadDemo={() => useStore.getState().loadDemo()}
        onVerify={() => {
          useStore.getState().verify();
          setDiagnosticsOpen(true);
        }}
        onZoomIn={() => useStore.getState().zoomBy(0.15)}
        onZoomOut={() => useStore.getState().zoomBy(-0.15)}
        onFitView={() => useStore.getState().resetView()}
      />

      <div
        ref={stageRef}
        className={`lv-sim-stage ${isPanning ? "is-panning" : ""}`}
      >
        <TrainerBoardSvg
          svgRef={svgRef}
          mode={mode}
          power={power}
          inputs={inputs}
          ics={ics}
          wires={wires}
          evaluation={evaluation}
          selectedWireId={selectedWireId}
          selectedIcId={selectedIcId}
          activeWireStart={activeWireStart}
          activeWireColor={selectedWireColor}
          wireCursorSvg={wireCursorSvg}
          hoveredTerminalId={hoveredTerminalId}
          highlightedTerminalIds={highlightedTerminalIds}
          pendingIcType={pendingIcType}
          draggingIc={draggingIc}
          showPinLabels={showPinLabels}
          zoom={zoom}
          pan={pan}
          onTerminalPointerDown={handleTerminalPointerDown}
          onTerminalPointerUp={handleTerminalPointerUp}
          onTerminalHover={handleTerminalHover}
          onWireClick={(e, wireId) => {
            e.stopPropagation();
            const cur = useStore.getState().selectedWireId;
            useStore.getState().setSelectedWireId(cur === wireId ? null : wireId);
          }}
          onWireDelete={(e, wireId) => {
            e.stopPropagation();
            useStore.getState().removeWire(wireId);
          }}
          onToggleSwitch={(idx) => useStore.getState().toggleInput(idx)}
          onTogglePower={() => useStore.getState().togglePower()}
          onSlotClick={handleSlotClick}
          onIcPointerDown={handleIcPointerDown}
          onBoardPointerDown={handleBoardPointerDown}
          onHoverInfo={setHoverTooltip}
        />
      </div>

      <InspectorOverlay
        hoverTooltip={hoverTooltip}
        containerRect={rootRef.current?.getBoundingClientRect() ?? null}
        selectedIc={selectedIc}
        selectedIcPower={selectedIc ? evaluation.icPowerStatus[selectedIc.id] : undefined}
        selectedWire={selectedWire}
        selectedWireValue={
          selectedWire ? evaluation.terminalValues[selectedWire.from] : undefined
        }
        datasheetIcType={datasheetIcType}
        diagnostics={diagnostics}
        truthTable={truthTable}
        isCorrect={isCorrect}
        statusBanner={statusBanner}
        diagnosticsOpen={diagnosticsOpen}
        onToggleDiagnostics={() => setDiagnosticsOpen((v) => !v)}
        onCloseSelectedIc={() => useStore.getState().setSelectedIcId(null)}
        onRemoveIc={(id) => useStore.getState().removeIC(id)}
        onReplaceIc={(slot, type) => useStore.getState().replaceIC(slot, type)}
        onInspectIcType={(type) => setDatasheetIcType(type)}
        onCloseDatasheet={() => setDatasheetIcType(null)}
        onCloseSelectedWire={() => useStore.getState().setSelectedWireId(null)}
        onDeleteWire={(id) => useStore.getState().removeWire(id)}
        onRecolorWire={(id, color) => useStore.getState().recolorWire(id, color)}
        onHighlightDiagnosticTerminals={(ids) =>
          useStore.getState().highlightTerminals(ids)
        }
        onClearHighlights={() => useStore.getState().clearHighlights()}
      />
    </div>
  );
});
