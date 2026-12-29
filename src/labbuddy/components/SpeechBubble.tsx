import React from "react";
import { CHARACTER_HEIGHT, CHARACTER_WIDTH } from "../movement/positioning";
import type { TargetRect } from "../types";

export interface SpeechBubbleProps {
  message: string;
  tone: "guide" | "action" | "mistake" | "success" | "complete";
  charX: number;
  charY: number;
  viewportWidth: number;
  viewportHeight: number;
  stepNumber?: number;
  totalSteps?: number;
  targetRect?: TargetRect | null;
}

/**
 * Small comic-style doodle speech bubble anchored dynamically beside/above LabBuddy.
 * Uses `pointer-events: none` so it never intercepts clicks on laboratory controls underneath,
 * and auto-flips near screen edges or targets so neither the bubble nor target is obscured.
 */
export const SpeechBubble: React.FC<SpeechBubbleProps> = ({
  message,
  tone,
  charX,
  charY,
  viewportWidth,
  viewportHeight,
  stepNumber,
  totalSteps,
  targetRect,
}) => {
  if (!message) return null;

  const bubbleMaxWidth = 228;
  const approxHeight = message.length > 85 ? 88 : 68;
  const margin = 10;

  // Prefer placing bubble above LabBuddy; flip below if too close to top toolbar
  let placeBelow = charY < approxHeight + 22;

  // Also check if placing above would cover targetRect while placing below would not
  if (!placeBelow && targetRect) {
    const aboveTop = charY - approxHeight - 10;
    const aboveBottom = charY - 6;
    const overlapsAbove =
      targetRect.bottom >= aboveTop &&
      targetRect.top <= aboveBottom &&
      Math.abs(targetRect.centerX - (charX + CHARACTER_WIDTH / 2)) < bubbleMaxWidth * 0.6;
    if (overlapsAbove && charY + CHARACTER_HEIGHT + approxHeight + 16 < viewportHeight) {
      placeBelow = true;
    }
  }

  const charCenterX = charX + CHARACTER_WIDTH / 2;
  const rawLeft = charCenterX - bubbleMaxWidth / 2;
  const clampedLeft = Math.max(
    margin,
    Math.min(Math.max(margin, viewportWidth - bubbleMaxWidth - margin), rawLeft)
  );

  const top = placeBelow
    ? Math.min(viewportHeight - approxHeight - margin, charY + CHARACTER_HEIGHT + 10)
    : Math.max(margin, charY - approxHeight - 10);

  // Tail horizontal offset inside bubble pointing straight to LabBuddy's head
  const tailOffsetX = Math.max(
    18,
    Math.min(bubbleMaxWidth - 22, charCenterX - clampedLeft)
  );

  const badgeLabel =
    tone === "mistake"
      ? "Quick Fix"
      : tone === "complete"
      ? "Lab Complete!"
      : tone === "success"
      ? "Nice Job!"
      : stepNumber !== undefined && totalSteps !== undefined && totalSteps > 0
      ? `Step ${Math.min(stepNumber, totalSteps)}/${totalSteps}`
      : "LabBuddy";

  return (
    <div
      className={`lab-buddy-bubble is-tone-${tone} ${
        placeBelow ? "is-below" : "is-above"
      }`}
      style={{
        left: `${clampedLeft.toFixed(1)}px`,
        top: `${top.toFixed(1)}px`,
        width: `${bubbleMaxWidth}px`,
      }}
      role="status"
      aria-live="polite"
    >
      <div className="lab-buddy-bubble-header">
        <span className="lab-buddy-bubble-badge">{badgeLabel}</span>
      </div>
      <div className="lab-buddy-bubble-text">{message}</div>
      <span
        className="lab-buddy-bubble-tail"
        style={{ left: `${tailOffsetX.toFixed(1)}px` }}
        aria-hidden="true"
      />
    </div>
  );
};
