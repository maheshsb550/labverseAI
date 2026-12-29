import React from "react";
import {
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  HelpCircle,
  Maximize2,
  Play,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { ICType } from "../types";
import { WIRE_COLORS } from "../engine/boardLayout";
import { IC_LIBRARY, SUPPORTED_IC_TYPES } from "../engine/icLibrary";

interface ComponentTrayProps {
  mode: "guided" | "practice";
  embedded?: boolean;
  pendingIcType: ICType | null;
  selectedWireColor: string;
  canUndo: boolean;
  canRedo: boolean;
  hasWires: boolean;
  showPinLabels: boolean;
  zoom: number;
  isCorrect: boolean;
  onStartIcDrag: (e: React.PointerEvent, type: ICType) => void;
  onSelectPendingIc: (type: ICType) => void;
  onInspectIcType: (type: ICType) => void;
  onSelectWireColor: (hex: string) => void;
  onTogglePinLabels: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearWires: () => void;
  onReset: () => void;
  onLoadDemo: () => void;
  onVerify: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
}

export const ComponentTray: React.FC<ComponentTrayProps> = ({
  mode,
  embedded = false,
  pendingIcType,
  selectedWireColor,
  canUndo,
  canRedo,
  hasWires,
  showPinLabels,
  zoom,
  isCorrect,
  onStartIcDrag,
  onSelectPendingIc,
  onInspectIcType,
  onSelectWireColor,
  onTogglePinLabels,
  onUndo,
  onRedo,
  onClearWires,
  onReset,
  onLoadDemo,
  onVerify,
  onZoomIn,
  onZoomOut,
  onFitView,
}) => {
  return (
    <div className="lv-sim-toolbar" role="toolbar" aria-label="Simulator component tray and controls">
      {/* IC Component Tray */}
      <div className="lv-sim-tray-group" aria-label="Integrated Circuits">
        <span className="lv-sim-tray-label">
          <Cpu size={13} /> ICs
        </span>
        <div className="lv-sim-ic-chips">
          {SUPPORTED_IC_TYPES.map((type) => {
            const def = IC_LIBRARY[type];
            const isSelected = pendingIcType === type;
            return (
              <div
                key={type}
                className={`lv-sim-ic-chip-wrap ${isSelected ? "is-active" : ""}`}
              >
                <button
                  type="button"
                  className="lv-sim-ic-chip"
                  data-guide-id={`ic-tray-${type}`}
                  title={`Drag onto a socket or click to place ${def.name}`}
                  onPointerDown={(e) => onStartIcDrag(e, type)}
                  onClick={() => onSelectPendingIc(type)}
                >
                  <span className="lv-sim-chip-pins" aria-hidden="true" />
                  <span className="lv-sim-chip-code">{type}</span>
                  <span className="lv-sim-chip-fn">{def.shortName}</span>
                </button>
                <button
                  type="button"
                  className="lv-sim-chip-info"
                  title={`View ${type} 14-pin datasheet pinout`}
                  aria-label={`Inspect ${type} pinout`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectIcType(type);
                  }}
                >
                  <HelpCircle size={12} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lv-sim-divider" />

      {/* Wire Color Palette */}
      <div className="lv-sim-tray-group" aria-label="Patch cord wire colors">
        <span className="lv-sim-tray-label">Wire</span>
        <div className="lv-sim-color-swatches">
          {WIRE_COLORS.map((c) => (
            <button
              key={c.hex}
              type="button"
              className={`lv-sim-swatch ${selectedWireColor === c.hex ? "is-selected" : ""}`}
              style={{ backgroundColor: c.hex }}
              title={`Wire color: ${c.name}`}
              aria-label={`Select ${c.name} wire color`}
              aria-pressed={selectedWireColor === c.hex}
              onClick={() => onSelectWireColor(c.hex)}
            />
          ))}
        </div>
      </div>

      <div className="lv-sim-divider" />

      {/* Edit & View Controls */}
      <div className="lv-sim-tray-group">
        <button
          type="button"
          className="lv-sim-btn"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          <Undo2 size={14} />
        </button>
        <button
          type="button"
          className="lv-sim-btn"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Shift+Z or Ctrl+Y)"
          aria-label="Redo"
        >
          <Redo2 size={14} />
        </button>
        <button
          type="button"
          className={`lv-sim-btn ${showPinLabels ? "is-toggled" : ""}`}
          onClick={onTogglePinLabels}
          title="Toggle IC pin function labels"
          aria-label="Toggle pin labels"
        >
          {showPinLabels ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>
        <button
          type="button"
          className="lv-sim-btn"
          onClick={onClearWires}
          disabled={!hasWires}
          title="Clear all patch cords"
          aria-label="Clear all wires"
        >
          <Trash2 size={14} />
        </button>
        {!embedded && (
          <button
            type="button"
            className="lv-sim-btn"
            onClick={onReset}
            title="Reset trainer kit"
            aria-label="Reset simulator"
          >
            <RotateCcw size={14} />
          </button>
        )}
      </div>

      <div className="lv-sim-divider" />

      {/* Zoom Controls */}
      <div className="lv-sim-tray-group">
        <button
          type="button"
          className="lv-sim-btn"
          onClick={onZoomOut}
          title="Zoom out (-)"
          aria-label="Zoom out"
        >
          <ZoomOut size={14} />
        </button>
        <span className="lv-sim-zoom-readout" title="Current zoom">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          className="lv-sim-btn"
          onClick={onZoomIn}
          title="Zoom in (+)"
          aria-label="Zoom in"
        >
          <ZoomIn size={14} />
        </button>
        <button
          type="button"
          className="lv-sim-btn"
          onClick={onFitView}
          title="Fit trainer kit to view (F)"
          aria-label="Fit view"
        >
          <Maximize2 size={14} />
        </button>
      </div>

      {/* Right Action Buttons (standalone mode only; integrated shell owns Demo/Verify) */}
      {!embedded && (
        <div className="lv-sim-tray-actions">
          {mode === "guided" && (
            <button
              type="button"
              className="lv-sim-btn lv-sim-btn-secondary"
              onClick={onLoadDemo}
              title="Load guided reference wiring for Experiment 1A"
            >
              <Play size={13} />
              <span>Demo</span>
            </button>
          )}
          <button
            type="button"
            className={`lv-sim-btn lv-sim-btn-primary ${isCorrect ? "is-verified" : ""}`}
            onClick={onVerify}
            title="Evaluate all 16 truth table combinations for Y = AB' + CD'"
          >
            <CheckCircle2 size={14} />
            <span>{isCorrect ? "Verified" : "Verify"}</span>
          </button>
        </div>
      )}
    </div>
  );
};
