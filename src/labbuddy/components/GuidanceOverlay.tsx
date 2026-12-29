import React from "react";
import type { TargetRect } from "../types";

export interface GuidanceOverlayProps {
  viewportWidth: number;
  viewportHeight: number;
  sourceRect: TargetRect | null;
  destinationRect: TargetRect | null;
  tone: "guide" | "action" | "mistake" | "success" | "complete";
  celebrateBurstRect: TargetRect | null;
  reducedMotion?: boolean;
}

/**
 * Builds a smooth quadratic/cubic Bézier SVG curve between source and destination centers
 * with an upward or sideways arc so terminals and labels underneath remain clearly legible.
 */
export function buildGuidanceCurvePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  const lift = Math.min(90, Math.max(26, dist * 0.22));
  const isVertical = Math.abs(dx) < 36 && Math.abs(dy) > 40;

  if (isVertical) {
    const sideOffset = (dx >= 0 ? 1 : -1) * Math.min(68, Math.max(30, dist * 0.25));
    const cx1 = x1 + sideOffset;
    const cy1 = y1 + dy * 0.3;
    const cx2 = x2 + sideOffset;
    const cy2 = y2 - dy * 0.3;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  const cx1 = x1 + dx * 0.28;
  const cy1 = y1 + dy * 0.2 - lift;
  const cx2 = x2 - dx * 0.28;
  const cy2 = y2 - dy * 0.2 - lift;

  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

/**
 * Non-interactive (`pointer-events: none`) SVG guidance visual layer:
 *  - Pulsing source & destination terminal/component highlights
 *  - Dotted guidance curve between source and destination
 *  - Animated directional dots travelling from source -> destination
 *  - Friendly mistake highlight ring or step-completion celebration sparkles
 */
export const GuidanceOverlay: React.FC<GuidanceOverlayProps> = ({
  viewportWidth,
  viewportHeight,
  sourceRect,
  destinationRect,
  tone,
  celebrateBurstRect,
  reducedMotion = false,
}) => {
  if (viewportWidth <= 0 || viewportHeight <= 0) return null;

  const isMistake = tone === "mistake";
  const sourceColor = isMistake ? "#f97316" : "#06b6d4";
  const destColor = isMistake ? "#ef4444" : "#10b981";
  const curveId = "lb-guidance-curve-path";

  const hasCurve =
    Boolean(sourceRect && destinationRect) &&
    Math.hypot(
      (destinationRect?.centerX ?? 0) - (sourceRect?.centerX ?? 0),
      (destinationRect?.centerY ?? 0) - (sourceRect?.centerY ?? 0)
    ) > 8;

  const curveD =
    hasCurve && sourceRect && destinationRect
      ? buildGuidanceCurvePath(
          sourceRect.centerX,
          sourceRect.centerY,
          destinationRect.centerX,
          destinationRect.centerY
        )
      : null;

  const renderTargetHighlight = (
    rect: TargetRect,
    color: string,
    label: string,
    isPrimary: boolean
  ) => {
    const isCompact = rect.width <= 38 && rect.height <= 38;
    const r = Math.max(15, Math.min(26, Math.max(rect.width, rect.height) * 0.68));

    if (isCompact) {
      return (
        <g className="lab-buddy-target-ring" data-highlight-role={label}>
          <circle
            cx={rect.centerX}
            cy={rect.centerY}
            r={r + 5}
            fill={color}
            fillOpacity="0.14"
            stroke={color}
            strokeWidth="2"
            strokeDasharray={isPrimary ? undefined : "5 3"}
            className={reducedMotion ? undefined : "lab-buddy-ring-pulse"}
          />
          <circle
            cx={rect.centerX}
            cy={rect.centerY}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="2.3"
          />
        </g>
      );
    }

    const pad = 6;
    return (
      <g className="lab-buddy-target-box" data-highlight-role={label}>
        <rect
          x={rect.left - pad}
          y={rect.top - pad}
          width={rect.width + pad * 2}
          height={rect.height + pad * 2}
          rx="10"
          fill={color}
          fillOpacity="0.1"
          stroke={color}
          strokeWidth="2.3"
          strokeDasharray={isPrimary ? "7 4" : "5 4"}
          className={reducedMotion ? undefined : "lab-buddy-box-pulse"}
        />
      </g>
    );
  };

  return (
    <svg
      className="lab-buddy-guidance-svg"
      width={viewportWidth}
      height={viewportHeight}
      viewBox={`0 0 ${viewportWidth} ${viewportHeight}`}
      aria-hidden="true"
    >
      {/* Dotted Guidance Curve + Moving Directional Dots */}
      {curveD && sourceRect && destinationRect && (
        <g className="lab-buddy-guidance-curve-group">
          {/* Soft outer glow under dotted line */}
          <path
            d={curveD}
            fill="none"
            stroke={isMistake ? "#fb923c" : "#38bdf8"}
            strokeOpacity="0.24"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {/* Dotted path */}
          <path
            id={curveId}
            d={curveD}
            fill="none"
            stroke={isMistake ? "#f97316" : "#0ea5e9"}
            strokeWidth="2.6"
            strokeDasharray="6 6"
            strokeLinecap="round"
            className={reducedMotion ? undefined : "lab-buddy-dotted-flow"}
          />

          {/* Moving directional beads showing connection direction (Source -> Destination) */}
          {!reducedMotion && !isMistake && (
            <>
              <circle r="4.2" fill="#10b981" stroke="#ffffff" strokeWidth="1.3">
                <animateMotion dur="1.65s" repeatCount="indefinite" rotate="auto">
                  <mpath href={`#${curveId}`} />
                </animateMotion>
              </circle>
              <circle r="3.4" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.1">
                <animateMotion
                  dur="1.65s"
                  begin="0.82s"
                  repeatCount="indefinite"
                  rotate="auto"
                >
                  <mpath href={`#${curveId}`} />
                </animateMotion>
              </circle>
            </>
          )}
        </g>
      )}

      {/* Source Terminal / Component Highlight */}
      {sourceRect && renderTargetHighlight(sourceRect, sourceColor, "source", true)}

      {/* Destination Terminal / Component Highlight */}
      {destinationRect &&
        renderTargetHighlight(destinationRect, destColor, "destination", false)}

      {/* Brief Step Completion Celebration Ring Burst */}
      {celebrateBurstRect && (
        <g
          className="lab-buddy-celebrate-burst"
          transform={`translate(${celebrateBurstRect.centerX}, ${celebrateBurstRect.centerY})`}
        >
          <circle
            r="22"
            fill="none"
            stroke="#34d399"
            strokeWidth="2.6"
            className="lab-buddy-burst-ring"
          />
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = Math.cos(rad) * 14;
            const y1 = Math.sin(rad) * 14;
            const x2 = Math.cos(rad) * 26;
            const y2 = Math.sin(rad) * 26;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#fde047"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            );
          })}
        </g>
      )}
    </svg>
  );
};
