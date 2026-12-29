import React, { useEffect, useState } from "react";
import {
  CHARACTER_HEIGHT,
  CHARACTER_WIDTH,
  LEFT_SHOULDER_SVG,
  RIGHT_SHOULDER_SVG,
  SVG_VIEWBOX_H,
  SVG_VIEWBOX_W,
} from "../movement/positioning";
import type { CharacterAction, FacingDirection } from "../types";

export interface LabBuddySvgProps {
  action: CharacterAction;
  facing: FacingDirection;
  /** World-space pointing angle in degrees (-180..180, 0 = right, 90 = down, -90 = up) */
  pointingAngleDeg: number;
  /** Continuous walk stride phase in radians */
  walkPhase: number;
  /** Whether LabBuddy is actively speaking (animates mouth) */
  isSpeaking?: boolean;
  /** Respect user prefers-reduced-motion */
  reducedMotion?: boolean;
}

/**
 * Original cute miniature human laboratory instructor SVG ("LabBuddy").
 *
 * Appearance:
 *  - Slightly oversized expressive doodle head with warm pastel tone
 *  - Blinking eyes with directional pupil tracking
 *  - Dynamic mouth (friendly smile, talking, thinking, concerned, big grin)
 *  - Small tufted doodle hairstyle
 *  - White laboratory coat with folded lapels & pocket pens
 *  - Pastel teal/blue T-shirt
 *  - Dark slate trousers & small lab shoes
 *  - Independently articulated arms, hands, legs, torso, head & contact shadow
 */
export const LabBuddySvg: React.FC<LabBuddySvgProps> = ({
  action,
  facing,
  pointingAngleDeg,
  walkPhase,
  isSpeaking = false,
  reducedMotion = false,
}) => {
  const [isBlinking, setIsBlinking] = useState(false);
  const [talkTick, setTalkTick] = useState(0);

  // Natural autonomous blinking every 3.2s - 4.8s
  useEffect(() => {
    if (reducedMotion) return;
    let blinkTimeout: number | undefined;
    let nextTimer: number | undefined;

    const scheduleBlink = () => {
      const delay = 3100 + Math.random() * 1800;
      nextTimer = window.setTimeout(() => {
        setIsBlinking(true);
        blinkTimeout = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 145);
      }, delay);
    };

    scheduleBlink();
    return () => {
      if (nextTimer !== undefined) window.clearTimeout(nextTimer);
      if (blinkTimeout !== undefined) window.clearTimeout(blinkTimeout);
    };
  }, [reducedMotion]);

  // Animated mouth cadence while speaking
  const activelyTalking = (isSpeaking || action === "speaking") && !reducedMotion;
  useEffect(() => {
    if (!activelyTalking) {
      setTalkTick(0);
      return;
    }
    const id = window.setInterval(() => {
      setTalkTick((t) => (t + 1) % 4);
    }, 135);
    return () => window.clearInterval(id);
  }, [activelyTalking]);

  // Walking kinematics: alternating legs + counter-swinging arms + subtle stride bob
  const isWalking = action === "walking" && !reducedMotion;
  const strideSin = isWalking ? Math.sin(walkPhase) : 0;
  const leftLegDeg = strideSin * 23;
  const rightLegDeg = -strideSin * 23;
  const walkBobY = isWalking ? -Math.abs(strideSin) * 2.1 : 0;

  // Counter-phase arm swing when walking
  const walkLeftArmSwing = -strideSin * 20;
  const walkRightArmSwing = strideSin * 20;

  // Directional head turn & pupil gaze tracking
  const rad = (pointingAngleDeg * Math.PI) / 180;
  const hasDirectionalTarget =
    action === "pointing" || action === "speaking" || action === "head-shake";

  const gazeX = hasDirectionalTarget
    ? Math.max(-2.1, Math.min(2.1, Math.cos(rad) * 1.9))
    : facing === "right"
    ? 0.9
    : -0.9;

  const gazeY =
    action === "thinking"
      ? -1.6
      : hasDirectionalTarget
      ? Math.max(-1.6, Math.min(1.8, Math.sin(rad) * 1.5))
      : 0;

  const headTiltDeg =
    action === "thinking"
      ? -7
      : hasDirectionalTarget
      ? Math.max(-8, Math.min(8, Math.sin(rad) * 5.5)) + (facing === "right" ? 2 : -2)
      : facing === "right"
      ? 1.5
      : -1.5;

  // Determine which arm performs directional pointing / gestures
  const isPointing = action === "pointing" || action === "speaking";
  const rightArmPoints = isPointing && facing === "right";
  const leftArmPoints = isPointing && facing === "left";

  const rightArmWaves = action === "waving" && facing === "right";
  const leftArmWaves = action === "waving" && facing === "left";

  const rightArmThumbsUp = action === "thumbs-up" && facing === "right";
  const leftArmThumbsUp = action === "thumbs-up" && facing === "left";

  const rightArmThinking = action === "thinking" && facing === "right";
  const leftArmThinking = action === "thinking" && facing === "left";

  const isCelebrating = action === "celebrating";
  const isHeadShake = action === "head-shake";

  // Keep thumb anatomically on top regardless of 360-degree angle
  const flipPointingHandY = Math.abs(pointingAngleDeg) > 90 ? -1 : 1;

  const shoeToeOffsetLeft = facing === "right" ? 1.5 : -2.5;
  const shoeToeOffsetRight = facing === "right" ? 2.5 : -1.5;

  return (
    <svg
      className={`lab-buddy-svg is-action-${action} ${
        reducedMotion ? "is-reduced-motion" : ""
      }`}
      width={CHARACTER_WIDTH}
      height={CHARACTER_HEIGHT}
      viewBox={`0 0 ${SVG_VIEWBOX_W} ${SVG_VIEWBOX_H}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* Soft pastel teal T-shirt gradient */}
        <linearGradient id="lb-shirt-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="100%" stopColor="#2dd4bf" />
        </linearGradient>
        {/* Crisp pastel ivory-white lab coat gradient */}
        <linearGradient id="lb-coat-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e2e8f0" />
        </linearGradient>
        {/* Warm pastel doodle skin gradient */}
        <linearGradient id="lb-skin-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffedd5" />
          <stop offset="100%" stopColor="#fed7aa" />
        </linearGradient>
      </defs>

      {/* 1. Small Contact Shadow underneath feet */}
      <ellipse
        className={`lab-buddy-shadow ${isCelebrating ? "is-jumping" : ""}`}
        cx="38"
        cy="86.5"
        rx={isWalking ? 15.5 : 14}
        ry="3.6"
        fill="#0f172a"
        opacity="0.22"
      />

      {/* Main Whole-Body Jump / Walk-Bob Group */}
      <g
        className={`lab-buddy-body-jump ${isCelebrating ? "is-celebrating" : ""}`}
        transform={`translate(0, ${walkBobY.toFixed(2)})`}
      >
        {/* 2. Articulated Legs & Small Shoes (pivot at hip y=66) */}
        <g className="lab-buddy-legs">
          {/* Left Leg */}
          <g
            className="lab-buddy-leg-left"
            transform={`rotate(${leftLegDeg.toFixed(2)}, 33, 66)`}
          >
            {/* Dark trousers */}
            <path
              d="M 30 65 L 30 79.5 Q 33 80.5 36 79.5 L 36 65 Z"
              fill="#334155"
              stroke="#1e293b"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Small pastel-trimmed shoe */}
            <ellipse
              cx={33 + shoeToeOffsetLeft}
              cy="82"
              rx="5.2"
              ry="2.9"
              fill="#1e293b"
              stroke="#0f172a"
              strokeWidth="1.4"
            />
            <line
              x1={29 + shoeToeOffsetLeft}
              y1="83.4"
              x2={37 + shoeToeOffsetLeft}
              y2="83.4"
              stroke="#bae6fd"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          </g>

          {/* Right Leg */}
          <g
            className="lab-buddy-leg-right"
            transform={`rotate(${rightLegDeg.toFixed(2)}, 43, 66)`}
          >
            <path
              d="M 40 65 L 40 79.5 Q 43 80.5 46 79.5 L 46 65 Z"
              fill="#334155"
              stroke="#1e293b"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <ellipse
              cx={43 + shoeToeOffsetRight}
              cy="82"
              rx="5.2"
              ry="2.9"
              fill="#1e293b"
              stroke="#0f172a"
              strokeWidth="1.4"
            />
            <line
              x1={39 + shoeToeOffsetRight}
              y1="83.4"
              x2={47 + shoeToeOffsetRight}
              y2="83.4"
              stroke="#bae6fd"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* 3. Breathing Torso Group (Teal T-Shirt + White Lab Coat + Articulated Arms + Head) */}
        <g className="lab-buddy-breathe-group">
          {/* Back Arm Layer (non-active arm renders slightly behind torso edge for natural depth) */}
          {facing === "right" && !leftArmPoints && !leftArmWaves && !leftArmThumbsUp && !leftArmThinking && (
            <g
              className={`lab-buddy-arm-left ${isCelebrating ? "is-cheer-left" : ""}`}
              transform={
                isCelebrating
                  ? `rotate(-142, ${LEFT_SHOULDER_SVG.x}, ${LEFT_SHOULDER_SVG.y})`
                  : `rotate(${(18 + walkLeftArmSwing).toFixed(2)}, ${LEFT_SHOULDER_SVG.x}, ${LEFT_SHOULDER_SVG.y})`
              }
            >
              {/* White lab coat sleeve */}
              <path
                d={`M ${LEFT_SHOULDER_SVG.x - 2} ${LEFT_SHOULDER_SVG.y} L ${LEFT_SHOULDER_SVG.x - 6} ${LEFT_SHOULDER_SVG.y + 13} Q ${LEFT_SHOULDER_SVG.x - 3} ${LEFT_SHOULDER_SVG.y + 15} ${LEFT_SHOULDER_SVG.x + 1} ${LEFT_SHOULDER_SVG.y + 13} L ${LEFT_SHOULDER_SVG.x + 3} ${LEFT_SHOULDER_SVG.y + 1} Z`}
                fill="url(#lb-coat-grad)"
                stroke="#334155"
                strokeWidth="1.55"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Cute pastel doodle hand */}
              <circle
                cx={LEFT_SHOULDER_SVG.x - 3}
                cy={LEFT_SHOULDER_SVG.y + 15.8}
                r="3.3"
                fill="url(#lb-skin-grad)"
                stroke="#334155"
                strokeWidth="1.45"
              />
            </g>
          )}

          {facing === "left" && !rightArmPoints && !rightArmWaves && !rightArmThumbsUp && !rightArmThinking && (
            <g
              className={`lab-buddy-arm-right ${isCelebrating ? "is-cheer-right" : ""}`}
              transform={
                isCelebrating
                  ? `rotate(142, ${RIGHT_SHOULDER_SVG.x}, ${RIGHT_SHOULDER_SVG.y})`
                  : `rotate(${(-18 + walkRightArmSwing).toFixed(2)}, ${RIGHT_SHOULDER_SVG.x}, ${RIGHT_SHOULDER_SVG.y})`
              }
            >
              <path
                d={`M ${RIGHT_SHOULDER_SVG.x - 3} ${RIGHT_SHOULDER_SVG.y + 1} L ${RIGHT_SHOULDER_SVG.x - 1} ${RIGHT_SHOULDER_SVG.y + 13} Q ${RIGHT_SHOULDER_SVG.x + 3} ${RIGHT_SHOULDER_SVG.y + 15} ${RIGHT_SHOULDER_SVG.x + 6} ${RIGHT_SHOULDER_SVG.y + 13} L ${RIGHT_SHOULDER_SVG.x + 2} ${RIGHT_SHOULDER_SVG.y} Z`}
                fill="url(#lb-coat-grad)"
                stroke="#334155"
                strokeWidth="1.55"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={RIGHT_SHOULDER_SVG.x + 3}
                cy={RIGHT_SHOULDER_SVG.y + 15.8}
                r="3.3"
                fill="url(#lb-skin-grad)"
                stroke="#334155"
                strokeWidth="1.45"
              />
            </g>
          )}

          {/* Torso: Teal/Blue T-shirt + Open White Laboratory Coat */}
          <g className="lab-buddy-torso">
            {/* Neck */}
            <rect
              x="35"
              y="39"
              width="6"
              height="6"
              rx="2.5"
              fill="url(#lb-skin-grad)"
              stroke="#334155"
              strokeWidth="1.4"
            />

            {/* Inner Pastel Teal/Blue T-Shirt */}
            <path
              d="M 29 44.5 Q 38 43 47 44.5 L 48 66 L 28 66 Z"
              fill="url(#lb-shirt-grad)"
              stroke="#334155"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Crew-neck collar trim */}
            <path
              d="M 33.5 44.5 Q 38 48 42.5 44.5"
              fill="none"
              stroke="#0f766e"
              strokeWidth="1.3"
              strokeLinecap="round"
            />

            {/* White Laboratory Coat — Left Panel */}
            <path
              d="M 26.5 45 Q 24.5 57 24 68.5 L 34.2 68.5 L 34.5 45 Z"
              fill="url(#lb-coat-grad)"
              stroke="#334155"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* White Laboratory Coat — Right Panel */}
            <path
              d="M 41.5 45 L 41.8 68.5 L 52 68.5 Q 51.5 57 49.5 45 Z"
              fill="url(#lb-coat-grad)"
              stroke="#334155"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Folded Lab Coat Lapels */}
            <polygon
              points="34.5,45 30,50.5 34.3,55.5"
              fill="#f1f5f9"
              stroke="#334155"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points="41.5,45 46,50.5 41.7,55.5"
              fill="#f1f5f9"
              stroke="#334155"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />

            {/* Miniature Breast Pocket with Pastel Pen Clip */}
            <rect
              x="43.5"
              y="56"
              width="5.5"
              height="6.2"
              rx="1.2"
              fill="#f8fafc"
              stroke="#475569"
              strokeWidth="1.1"
            />
            <line
              x1="45.2"
              y1="54.3"
              x2="45.2"
              y2="56.2"
              stroke="#0ea5e9"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <line
              x1="47.3"
              y1="54.6"
              x2="47.3"
              y2="56.2"
              stroke="#f43f5e"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </g>

          {/* 4. Slightly Oversized Expressive Doodle Head */}
          <g
            className={`lab-buddy-head-shake ${isHeadShake ? "is-shaking" : ""}`}
          >
            <g
              className="lab-buddy-head"
              transform={`rotate(${headTiltDeg.toFixed(2)}, 38, 25)`}
            >
              {/* Small Ears */}
              <circle
                cx="21.5"
                cy="26.5"
                r="3.2"
                fill="url(#lb-skin-grad)"
                stroke="#334155"
                strokeWidth="1.5"
              />
              <circle
                cx="54.5"
                cy="26.5"
                r="3.2"
                fill="url(#lb-skin-grad)"
                stroke="#334155"
                strokeWidth="1.5"
              />

              {/* Head Outline (Slightly Oversized Soft Doodle Oval) */}
              <ellipse
                cx="38"
                cy="25.5"
                rx="16.2"
                ry="15.4"
                fill="url(#lb-skin-grad)"
                stroke="#334155"
                strokeWidth="1.75"
              />

              {/* Soft Pastel Rosy Cheeks */}
              <ellipse
                cx="27.5"
                cy="29.5"
                rx="3.1"
                ry="1.8"
                fill="#f9a8d4"
                opacity="0.52"
              />
              <ellipse
                cx="48.5"
                cy="29.5"
                rx="3.1"
                ry="1.8"
                fill="#f9a8d4"
                opacity="0.52"
              />

              {/* Expressive Eyebrows */}
              {isHeadShake ? (
                <>
                  <path
                    d="M 28.5 19.8 Q 31.5 18.2 34 20.2"
                    fill="none"
                    stroke="#475569"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 42 20.2 Q 44.5 18.2 47.5 19.8"
                    fill="none"
                    stroke="#475569"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <>
                  <path
                    d="M 28.5 19.2 Q 31.5 17.5 34.2 19"
                    fill="none"
                    stroke="#475569"
                    strokeWidth="1.35"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 41.8 19 Q 44.5 17.5 47.5 19.2"
                    fill="none"
                    stroke="#475569"
                    strokeWidth="1.35"
                    strokeLinecap="round"
                  />
                </>
              )}

              {/* Expressive Blinking Eyes */}
              {isBlinking || isCelebrating || action === "thumbs-up" ? (
                <g className="lab-buddy-eyes-closed">
                  {/* Happy curved arch eyes on thumbs-up / celebration, flat gentle lid on regular blink */}
                  <path
                    d={
                      isCelebrating || action === "thumbs-up"
                        ? "M 28.8 25.5 Q 31.8 22.2 34.8 25.5"
                        : "M 28.8 25.2 Q 31.8 26.2 34.8 25.2"
                    }
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                  <path
                    d={
                      isCelebrating || action === "thumbs-up"
                        ? "M 41.2 25.5 Q 44.2 22.2 47.2 25.5"
                        : "M 41.2 25.2 Q 44.2 26.2 47.2 25.2"
                    }
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </g>
              ) : (
                <g className="lab-buddy-eyes-open">
                  {/* Sclera subtle white backing */}
                  <ellipse cx="31.8" cy="25" rx="3.1" ry="3.4" fill="#ffffff" />
                  <ellipse cx="44.2" cy="25" rx="3.1" ry="3.4" fill="#ffffff" />
                  {/* Pupils tracking target */}
                  <circle
                    cx={31.8 + gazeX * 0.55}
                    cy={25 + gazeY * 0.55}
                    r="2.15"
                    fill="#1e293b"
                  />
                  <circle
                    cx={44.2 + gazeX * 0.55}
                    cy={25 + gazeY * 0.55}
                    r="2.15"
                    fill="#1e293b"
                  />
                  {/* Eye sparkle catchlights */}
                  <circle
                    cx={31.1 + gazeX * 0.35}
                    cy={24.1 + gazeY * 0.35}
                    r="0.8"
                    fill="#ffffff"
                  />
                  <circle
                    cx={43.5 + gazeX * 0.35}
                    cy={24.1 + gazeY * 0.35}
                    r="0.8"
                    fill="#ffffff"
                  />
                </g>
              )}

              {/* Cute Tiny Button Nose */}
              <path
                d="M 37.5 27.2 Q 38.8 28.4 37.6 29.3"
                fill="none"
                stroke="#9a3412"
                strokeOpacity="0.55"
                strokeWidth="1.25"
                strokeLinecap="round"
              />

              {/* Dynamic Mouth (Speaking / Thinking / Head-Shake / Big Grin / Friendly Smile) */}
              {activelyTalking && talkTick % 2 === 1 ? (
                <ellipse
                  cx="38"
                  cy="33.4"
                  rx={talkTick === 1 ? 3.2 : 2.3}
                  ry={talkTick === 1 ? 2.4 : 1.7}
                  fill="#fb7185"
                  stroke="#334155"
                  strokeWidth="1.4"
                />
              ) : action === "thinking" ? (
                <circle
                  cx="39.5"
                  cy="33.3"
                  r="1.7"
                  fill="#fb7185"
                  stroke="#334155"
                  strokeWidth="1.35"
                />
              ) : isHeadShake ? (
                <path
                  d="M 34.5 34.2 Q 38 32.3 41.5 34.2"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              ) : isCelebrating || action === "thumbs-up" ? (
                <path
                  d="M 33.2 31.8 Q 38 37.2 42.8 31.8 Z"
                  fill="#fda4af"
                  stroke="#334155"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              ) : (
                <path
                  d="M 33.8 32.3 Q 38 35.8 42.2 32.3"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                />
              )}

              {/* Small Neat Doodle Hairstyle + Cute Top Cowlick Tuft */}
              <path
                d="M 22 23.5 C 21.5 13 28.5 8.5 38 8.5 C 47.5 8.5 54.5 13 54 23.5 C 51.5 18.8 47.5 16.5 42.5 16.8 C 39 17 36.2 15.2 33 16.5 C 28 18.2 24.5 19.8 22 23.5 Z"
                fill="#475569"
                stroke="#1e293b"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Signature Doodle Hair Tuft on Crown */}
              <path
                d="M 36.5 8.8 Q 39.5 3.2 43.5 6.2 Q 40.5 7.5 40 9"
                fill="#475569"
                stroke="#1e293b"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* 5. Front Active Articulated Arm Layer (360° Pointing, Waving, Thumbs-Up, Thinking, or Idle/Walking) */}

          {/* Foreground Idle/Walking Left Arm when facing left without special gesture */}
          {facing === "left" && !leftArmPoints && !leftArmWaves && !leftArmThumbsUp && !leftArmThinking && (
            <g
              className={`lab-buddy-arm-left ${isCelebrating ? "is-cheer-left" : ""}`}
              transform={
                isCelebrating
                  ? `rotate(-142, ${LEFT_SHOULDER_SVG.x}, ${LEFT_SHOULDER_SVG.y})`
                  : `rotate(${(18 + walkLeftArmSwing).toFixed(2)}, ${LEFT_SHOULDER_SVG.x}, ${LEFT_SHOULDER_SVG.y})`
              }
            >
              <path
                d={`M ${LEFT_SHOULDER_SVG.x - 2} ${LEFT_SHOULDER_SVG.y} L ${LEFT_SHOULDER_SVG.x - 6} ${LEFT_SHOULDER_SVG.y + 13} Q ${LEFT_SHOULDER_SVG.x - 3} ${LEFT_SHOULDER_SVG.y + 15} ${LEFT_SHOULDER_SVG.x + 1} ${LEFT_SHOULDER_SVG.y + 13} L ${LEFT_SHOULDER_SVG.x + 3} ${LEFT_SHOULDER_SVG.y + 1} Z`}
                fill="url(#lb-coat-grad)"
                stroke="#334155"
                strokeWidth="1.55"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={LEFT_SHOULDER_SVG.x - 3}
                cy={LEFT_SHOULDER_SVG.y + 15.8}
                r="3.3"
                fill="url(#lb-skin-grad)"
                stroke="#334155"
                strokeWidth="1.45"
              />
            </g>
          )}

          {/* Foreground Idle/Walking Right Arm when facing right without special gesture */}
          {facing === "right" && !rightArmPoints && !rightArmWaves && !rightArmThumbsUp && !rightArmThinking && (
            <g
              className={`lab-buddy-arm-right ${isCelebrating ? "is-cheer-right" : ""}`}
              transform={
                isCelebrating
                  ? `rotate(142, ${RIGHT_SHOULDER_SVG.x}, ${RIGHT_SHOULDER_SVG.y})`
                  : `rotate(${(-18 + walkRightArmSwing).toFixed(2)}, ${RIGHT_SHOULDER_SVG.x}, ${RIGHT_SHOULDER_SVG.y})`
              }
            >
              <path
                d={`M ${RIGHT_SHOULDER_SVG.x - 3} ${RIGHT_SHOULDER_SVG.y + 1} L ${RIGHT_SHOULDER_SVG.x - 1} ${RIGHT_SHOULDER_SVG.y + 13} Q ${RIGHT_SHOULDER_SVG.x + 3} ${RIGHT_SHOULDER_SVG.y + 15} ${RIGHT_SHOULDER_SVG.x + 6} ${RIGHT_SHOULDER_SVG.y + 13} L ${RIGHT_SHOULDER_SVG.x + 2} ${RIGHT_SHOULDER_SVG.y} Z`}
                fill="url(#lb-coat-grad)"
                stroke="#334155"
                strokeWidth="1.55"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={RIGHT_SHOULDER_SVG.x + 3}
                cy={RIGHT_SHOULDER_SVG.y + 15.8}
                r="3.3"
                fill="url(#lb-skin-grad)"
                stroke="#334155"
                strokeWidth="1.45"
              />
            </g>
          )}

          {/* ACCURATE 360-DEGREE DIRECTIONAL POINTING ARM */}
          {(rightArmPoints || leftArmPoints) && (() => {
            const pivot = rightArmPoints ? RIGHT_SHOULDER_SVG : LEFT_SHOULDER_SVG;
            return (
              <g
                className="lab-buddy-pointing-arm"
                data-pointing-angle={pointingAngleDeg.toFixed(1)}
                transform={`translate(${pivot.x}, ${pivot.y}) rotate(${pointingAngleDeg.toFixed(2)}) scale(1, ${flipPointingHandY})`}
              >
                {/* Lab coat articulated sleeve extending along +X */}
                <path
                  d="M -1.5 -3.2 L 13.5 -2.8 Q 14.8 0 13.5 2.8 L -1.5 3.2 Q -3.5 0 -1.5 -3.2 Z"
                  fill="url(#lb-coat-grad)"
                  stroke="#334155"
                  strokeWidth="1.55"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Hand palm + curled fingers */}
                <circle
                  cx="16.2"
                  cy="0.4"
                  r="3.1"
                  fill="url(#lb-skin-grad)"
                  stroke="#334155"
                  strokeWidth="1.4"
                />
                {/* Raised little thumb on top */}
                <path
                  d="M 15.2 -2.2 Q 16.2 -5 18 -3.4"
                  fill="url(#lb-skin-grad)"
                  stroke="#334155"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
                {/* Outstretched Pointing Index Finger aimed directly along +X ray! */}
                <path
                  d="M 18 -1.3 L 23.8 -1.1 Q 25.4 0 23.8 1.1 L 18 1.3 Z"
                  fill="url(#lb-skin-grad)"
                  stroke="#334155"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
              </g>
            );
          })()}

          {/* WAVING ARM */}
          {(rightArmWaves || leftArmWaves) && (() => {
            const pivot = rightArmWaves ? RIGHT_SHOULDER_SVG : LEFT_SHOULDER_SVG;
            const baseAngle = rightArmWaves ? -58 : -122;
            return (
              <g
                transform={`translate(${pivot.x}, ${pivot.y}) rotate(${baseAngle})`}
              >
                <g className="lab-buddy-wave-osc">
                  <path
                    d="M -1.5 -3 L 13 -2.6 L 13 2.6 L -1.5 3 Z"
                    fill="url(#lb-coat-grad)"
                    stroke="#334155"
                    strokeWidth="1.55"
                    strokeLinejoin="round"
                  />
                  {/* Open waving hand */}
                  <circle
                    cx="16.8"
                    cy="0"
                    r="3.8"
                    fill="url(#lb-skin-grad)"
                    stroke="#334155"
                    strokeWidth="1.45"
                  />
                  {/* Cute motion wave arcs */}
                  <path
                    d="M 21.5 -4.5 Q 23.5 0 21.5 4.5"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                  />
                </g>
              </g>
            );
          })()}

          {/* THUMBS-UP ARM */}
          {(rightArmThumbsUp || leftArmThumbsUp) && (() => {
            const pivot = rightArmThumbsUp ? RIGHT_SHOULDER_SVG : LEFT_SHOULDER_SVG;
            const dir = rightArmThumbsUp ? 1 : -1;
            return (
              <g
                className="lab-buddy-thumbs-arm"
                transform={`translate(${pivot.x}, ${pivot.y}) scale(${dir}, 1) rotate(-18)`}
              >
                <path
                  d="M -1.5 -3 L 12.5 -2.6 L 12.5 2.6 L -1.5 3 Z"
                  fill="url(#lb-coat-grad)"
                  stroke="#334155"
                  strokeWidth="1.55"
                  strokeLinejoin="round"
                />
                {/* Fist */}
                <rect
                  x="12.5"
                  y="-3.1"
                  width="6.4"
                  height="6.4"
                  rx="2.6"
                  fill="url(#lb-skin-grad)"
                  stroke="#334155"
                  strokeWidth="1.4"
                />
                {/* Crisp Upright Thumbs-Up Thumb! */}
                <path
                  d="M 14.2 -3 L 14.2 -8.2 Q 15.8 -9.6 17.3 -8.2 L 17.3 -3 Z"
                  fill="url(#lb-skin-grad)"
                  stroke="#334155"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </g>
            );
          })()}

          {/* THINKING CHIN-REST ARM + THOUGHT DOTS */}
          {(rightArmThinking || leftArmThinking) && (() => {
            const pivot = rightArmThinking ? RIGHT_SHOULDER_SVG : LEFT_SHOULDER_SVG;
            const chinX = rightArmThinking ? 41 : 35;
            return (
              <g className="lab-buddy-thinking-arm">
                <path
                  d={`M ${pivot.x} ${pivot.y} Q ${pivot.x + (rightArmThinking ? 6 : -6)} ${
                    pivot.y - 6
                  } ${chinX} 37.5`}
                  fill="none"
                  stroke="#334155"
                  strokeWidth="5.2"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${pivot.x} ${pivot.y} Q ${pivot.x + (rightArmThinking ? 6 : -6)} ${
                    pivot.y - 6
                  } ${chinX} 37.5`}
                  fill="none"
                  stroke="#f8fafc"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <circle
                  cx={chinX}
                  cy="36.8"
                  r="3.1"
                  fill="url(#lb-skin-grad)"
                  stroke="#334155"
                  strokeWidth="1.35"
                />
                {/* Floating pastel thought bubbles */}
                <circle cx="57" cy="15" r="1.6" fill="#bae6fd" stroke="#334155" strokeWidth="1" />
                <circle cx="61.5" cy="10.5" r="2.4" fill="#e0f2fe" stroke="#334155" strokeWidth="1" />
              </g>
            );
          })()}
        </g>

        {/* Celebration Pastel Sparkles */}
        {isCelebrating && (
          <g className="lab-buddy-sparkles">
            <path
              d="M 12 16 L 14 12 L 16 16 L 20 18 L 16 20 L 14 24 L 12 20 L 8 18 Z"
              fill="#fde047"
              stroke="#ca8a04"
              strokeWidth="0.9"
            />
            <path
              d="M 61 13 L 62.5 9.8 L 64 13 L 67.2 14.5 L 64 16 L 62.5 19.2 L 61 16 L 57.8 14.5 Z"
              fill="#5eead4"
              stroke="#0d9488"
              strokeWidth="0.9"
            />
            <circle cx="17" cy="34" r="2" fill="#f9a8d4" />
            <circle cx="60" cy="31" r="2" fill="#93c5fd" />
          </g>
        )}
      </g>
    </svg>
  );
};
