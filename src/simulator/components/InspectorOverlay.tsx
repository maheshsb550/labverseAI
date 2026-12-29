import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import type {
  Diagnostic,
  ICPowerStatus,
  ICType,
  LogicValue,
  PlacedIC,
  TruthRow,
  Wire,
} from "../types";
import { WIRE_COLORS } from "../engine/boardLayout";
import { IC_LIBRARY, SUPPORTED_IC_TYPES } from "../engine/icLibrary";
import type { HoverTooltipInfo } from "./TrainerBoardSvg";

interface InspectorOverlayProps {
  hoverTooltip: HoverTooltipInfo | null;
  containerRect: DOMRect | null;
  selectedIc: PlacedIC | null;
  selectedIcPower: ICPowerStatus | undefined;
  selectedWire: Wire | null;
  selectedWireValue: LogicValue | undefined;
  datasheetIcType: ICType | null;
  diagnostics: Diagnostic[];
  truthTable: TruthRow[];
  isCorrect: boolean;
  statusBanner: { kind: "info" | "warning" | "error" | "success"; text: string } | null;
  diagnosticsOpen: boolean;
  onToggleDiagnostics: () => void;
  onCloseSelectedIc: () => void;
  onRemoveIc: (icId: string) => void;
  onReplaceIc: (slot: number, type: ICType) => void;
  onInspectIcType: (type: ICType) => void;
  onCloseDatasheet: () => void;
  onCloseSelectedWire: () => void;
  onDeleteWire: (wireId: string) => void;
  onRecolorWire: (wireId: string, color: string) => void;
  onHighlightDiagnosticTerminals: (ids: string[]) => void;
  onClearHighlights: () => void;
}

function logicBadgeClass(v?: LogicValue): string {
  if (v === 1) return "is-high";
  if (v === 0) return "is-low";
  if (v === "X") return "is-unknown";
  return "is-z";
}

function logicBadgeText(v?: LogicValue): string {
  if (v === 1) return "1 (HIGH)";
  if (v === 0) return "0 (LOW)";
  if (v === "X") return "X (UNKNOWN)";
  return "Z (FLOATING)";
}

export const InspectorOverlay: React.FC<InspectorOverlayProps> = ({
  hoverTooltip,
  containerRect,
  selectedIc,
  selectedIcPower,
  selectedWire,
  selectedWireValue,
  datasheetIcType,
  diagnostics,
  truthTable,
  isCorrect,
  statusBanner,
  diagnosticsOpen,
  onToggleDiagnostics,
  onCloseSelectedIc,
  onRemoveIc,
  onReplaceIc,
  onInspectIcType,
  onCloseDatasheet,
  onCloseSelectedWire,
  onDeleteWire,
  onRecolorWire,
  onHighlightDiagnosticTerminals,
  onClearHighlights,
}) => {
  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const warnCount = diagnostics.filter((d) => d.severity === "warning").length;

  // Position hover tooltip safely within container bounds
  const tooltipStyle: React.CSSProperties | undefined = hoverTooltip && containerRect
    ? (() => {
        const relX = hoverTooltip.clientX - containerRect.left;
        const relY = hoverTooltip.clientY - containerRect.top;
        const flipX = relX > containerRect.width - 280;
        const flipY = relY > containerRect.height - 120;
        return {
          left: Math.max(10, flipX ? relX - 255 : relX + 16),
          top: Math.max(10, flipY ? relY - 96 : relY + 14),
        };
      })()
    : undefined;

  return (
    <>
      {/* Hover Tooltip */}
      {hoverTooltip && tooltipStyle && (
        <div className="lv-sim-tooltip" style={tooltipStyle} role="tooltip">
          <div className="lv-sim-tooltip-head">
            <span className="lv-sim-tooltip-title">{hoverTooltip.title}</span>
            {hoverTooltip.logicValue !== undefined && (
              <span className={`lv-sim-logic-pill ${logicBadgeClass(hoverTooltip.logicValue)}`}>
                {logicBadgeText(hoverTooltip.logicValue)}
              </span>
            )}
          </div>
          {hoverTooltip.subtitle && (
            <div className="lv-sim-tooltip-sub">{hoverTooltip.subtitle}</div>
          )}
          {hoverTooltip.detail && (
            <div className="lv-sim-tooltip-detail">{hoverTooltip.detail}</div>
          )}
        </div>
      )}

      {/* Selected IC Floating Inspector Card */}
      {selectedIc && (
        <div className="lv-sim-float-card lv-sim-ic-inspector" role="region" aria-label="Selected IC inspector">
          <div className="lv-sim-float-head">
            <div>
              <div className="lv-sim-float-title">
                IC {selectedIc.type} · Slot {selectedIc.slot}
              </div>
              <div className="lv-sim-float-sub">{IC_LIBRARY[selectedIc.type].name}</div>
            </div>
            <button
              type="button"
              className="lv-sim-icon-close"
              onClick={onCloseSelectedIc}
              aria-label="Close IC inspector"
            >
              <X size={14} />
            </button>
          </div>

          <div className="lv-sim-power-status-row">
            <span
              className={`lv-sim-status-chip ${
                selectedIcPower?.powered
                  ? "is-ok"
                  : selectedIcPower?.reversedPower
                  ? "is-err"
                  : "is-warn"
              }`}
            >
              {selectedIcPower?.powered
                ? "Powered (+5V & GND)"
                : selectedIcPower?.reversedPower
                ? "Reversed Polarity!"
                : `Unpowered (${!selectedIcPower?.hasVcc ? "No +5V" : ""}${
                    !selectedIcPower?.hasVcc && !selectedIcPower?.hasGnd ? " · " : ""
                  }${!selectedIcPower?.hasGnd ? "No GND" : ""})`}
            </span>
            <button
              type="button"
              className="lv-sim-link-btn"
              onClick={() => onInspectIcType(selectedIc.type)}
            >
              Pinout
            </button>
          </div>

          <div className="lv-sim-replace-row">
            <span className="lv-sim-micro-label">
              <RefreshCw size={11} /> Replace:
            </span>
            <div className="lv-sim-replace-btns">
              {SUPPORTED_IC_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={t === selectedIc.type}
                  className={`lv-sim-mini-btn ${t === selectedIc.type ? "is-current" : ""}`}
                  onClick={() => onReplaceIc(selectedIc.slot, t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="lv-sim-danger-btn"
            onClick={() => onRemoveIc(selectedIc.id)}
          >
            <Trash2 size={13} /> Remove IC (Del)
          </button>
        </div>
      )}

      {/* Selected Wire Floating Bar */}
      {selectedWire && (
        <div className="lv-sim-float-card lv-sim-wire-inspector" role="region" aria-label="Selected wire inspector">
          <div className="lv-sim-float-head">
            <div className="lv-sim-float-title">
              Wire: {selectedWire.from} ↔ {selectedWire.to}
            </div>
            <button
              type="button"
              className="lv-sim-icon-close"
              onClick={onCloseSelectedWire}
              aria-label="Close wire inspector"
            >
              <X size={14} />
            </button>
          </div>
          <div className="lv-sim-wire-meta-row">
            <span className={`lv-sim-logic-pill ${logicBadgeClass(selectedWireValue)}`}>
              {logicBadgeText(selectedWireValue)}
            </span>
            <div className="lv-sim-wire-recolor">
              {WIRE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  className={`lv-sim-swatch-sm ${selectedWire.color === c.hex ? "is-selected" : ""}`}
                  style={{ backgroundColor: c.hex }}
                  title={`Change wire color to ${c.name}`}
                  onClick={() => onRecolorWire(selectedWire.id, c.hex)}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            className="lv-sim-danger-btn"
            onClick={() => onDeleteWire(selectedWire.id)}
          >
            <Trash2 size={13} /> Delete Wire (Del)
          </button>
        </div>
      )}

      {/* Compact Bottom Status & Diagnostics Drawer */}
      <div className="lv-sim-bottom-bar">
        {statusBanner && (
          <div className={`lv-sim-status-banner is-${statusBanner.kind}`} role="status">
            {statusBanner.text}
          </div>
        )}

        <div className="lv-sim-diag-anchor">
          <button
            type="button"
            className={`lv-sim-diag-pill ${
              isCorrect
                ? "is-pass"
                : errorCount > 0
                ? "is-err"
                : warnCount > 0
                ? "is-warn"
                : "is-ok"
            }`}
            onClick={onToggleDiagnostics}
            aria-expanded={diagnosticsOpen}
          >
            {isCorrect ? (
              <CheckCircle2 size={14} />
            ) : errorCount > 0 ? (
              <AlertCircle size={14} />
            ) : warnCount > 0 ? (
              <AlertTriangle size={14} />
            ) : (
              <Info size={14} />
            )}
            <span>
              {isCorrect
                ? "Exp 1A Verified (16/16)"
                : errorCount > 0
                ? `${errorCount} Error${errorCount > 1 ? "s" : ""}`
                : warnCount > 0
                ? `${warnCount} Warning${warnCount > 1 ? "s" : ""}`
                : "Diagnostics"}
            </span>
            {diagnosticsOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>

          {diagnosticsOpen && (
            <div className="lv-sim-diag-panel" role="region" aria-label="Circuit diagnostics">
              <div className="lv-sim-diag-header">
                <span>Circuit Diagnostics &amp; Verification</span>
                <button
                  type="button"
                  className="lv-sim-icon-close"
                  onClick={onToggleDiagnostics}
                  aria-label="Close diagnostics"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="lv-sim-diag-list">
                {diagnostics.length === 0 ? (
                  <div className="lv-sim-diag-empty">No issues detected.</div>
                ) : (
                  diagnostics.map((d, i) => (
                    <div
                      key={`${d.code}-${i}`}
                      className={`lv-sim-diag-item is-${d.severity}`}
                      onMouseEnter={() => {
                        if (d.terminalIds && d.terminalIds.length > 0) {
                          onHighlightDiagnosticTerminals(d.terminalIds);
                        }
                      }}
                      onMouseLeave={() => onClearHighlights()}
                    >
                      <div className="lv-sim-diag-msg">{d.message}</div>
                      {d.hint && <div className="lv-sim-diag-hint">{d.hint}</div>}
                    </div>
                  ))
                )}
              </div>

              {truthTable.length > 0 && (
                <div className="lv-sim-tt-wrap">
                  <div className="lv-sim-tt-title">
                    Truth Table — Y = AB&apos; + CD&apos; (
                    {truthTable.filter((r) => r.correct).length}/16 pass)
                  </div>
                  <div className="lv-sim-tt-grid">
                    <div className="lv-sim-tt-row is-head">
                      <span>ABCD</span>
                      <span>Exp</span>
                      <span>Obs</span>
                    </div>
                    {truthTable.map((row, idx) => (
                      <div
                        key={idx}
                        className={`lv-sim-tt-row ${row.correct ? "is-pass" : "is-fail"}`}
                      >
                        <span>{row.inputs.join("")}</span>
                        <span>{row.expected}</span>
                        <span>{row.observed}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* IC 14-Pin Datasheet Modal */}
      {datasheetIcType && (
        <div
          className="lv-sim-modal-backdrop"
          onClick={onCloseDatasheet}
          role="dialog"
          aria-modal="true"
          aria-label={`IC ${datasheetIcType} Datasheet`}
        >
          <div className="lv-sim-modal" onClick={(e) => e.stopPropagation()}>
            <div className="lv-sim-float-head">
              <div>
                <div className="lv-sim-float-title">
                  {IC_LIBRARY[datasheetIcType].name} ({IC_LIBRARY[datasheetIcType].family})
                </div>
                <div className="lv-sim-float-sub">
                  {IC_LIBRARY[datasheetIcType].description}
                </div>
              </div>
              <button
                type="button"
                className="lv-sim-icon-close"
                onClick={onCloseDatasheet}
                aria-label="Close datasheet"
              >
                <X size={16} />
              </button>
            </div>

            <div className="lv-sim-pinout-grid">
              <div className="lv-sim-pin-col">
                {[1, 2, 3, 4, 5, 6, 7].map((pin) => {
                  const p = IC_LIBRARY[datasheetIcType].pins[pin];
                  return (
                    <div key={pin} className={`lv-sim-pin-row is-${p.role}`}>
                      <span className="lv-sim-pin-desc">{p.description}</span>
                      <span className="lv-sim-pin-name">{p.name}</span>
                      <span className="lv-sim-pin-num">{pin}</span>
                    </div>
                  );
                })}
              </div>
              <div className="lv-sim-pin-chip-visual">
                <div className="lv-sim-pin-notch" />
                <span>SN{datasheetIcType}N</span>
                <small>DIP-14</small>
              </div>
              <div className="lv-sim-pin-col">
                {[14, 13, 12, 11, 10, 9, 8].map((pin) => {
                  const p = IC_LIBRARY[datasheetIcType].pins[pin];
                  return (
                    <div key={pin} className={`lv-sim-pin-row is-right is-${p.role}`}>
                      <span className="lv-sim-pin-num">{pin}</span>
                      <span className="lv-sim-pin-name">{p.name}</span>
                      <span className="lv-sim-pin-desc">{p.description}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lv-sim-datasheet-note">
              <strong>Socket Alignment:</strong> 14-pin ICs seat top-aligned in each 16-terminal
              vertical socket (Pins 1–7 on left, Pins 8–14 on right). Pin 14 connects to{" "}
              <strong>+5V</strong> and Pin 7 connects to <strong>GND</strong>. Bottom socket row
              (NC) remains unused.
            </div>
          </div>
        </div>
      )}
    </>
  );
};
