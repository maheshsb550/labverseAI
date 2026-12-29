import type { FacingDirection, TargetRect } from "../types";

export const CHARACTER_WIDTH = 68;
export const CHARACTER_HEIGHT = 82;

/** SVG coordinate constants (viewBox 0 0 76 92 -> rendered 68x82) */
export const SVG_VIEWBOX_W = 76;
export const SVG_VIEWBOX_H = 92;
export const LEFT_SHOULDER_SVG = { x: 26, y: 47 };
export const RIGHT_SHOULDER_SVG = { x: 50, y: 47 };

export interface CharacterPlacement {
  /** Top-left X of the character bounding box in viewport coordinates */
  x: number;
  /** Top-left Y of the character bounding box in viewport coordinates */
  y: number;
  /** Facing direction towards the target */
  facing: FacingDirection;
  /** Exact world pointing angle in degrees (-180..180, where 0 = +X right, 90 = +Y down) */
  pointingAngleDeg: number;
}

export interface ViewportBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  b: TargetRect,
  padding = 10
): boolean {
  return !(
    ax + aw + padding <= b.left ||
    ax - padding >= b.right ||
    ay + ah + padding <= b.top ||
    ay - padding >= b.bottom
  );
}

/**
 * Computes the screen-space coordinates of LabBuddy's active pointing shoulder
 * given top-left character coordinates `(charX, charY)` and `facing`.
 */
export function getShoulderScreenPosition(
  charX: number,
  charY: number,
  facing: FacingDirection
): { x: number; y: number } {
  const shoulder = facing === "right" ? RIGHT_SHOULDER_SVG : LEFT_SHOULDER_SVG;
  return {
    x: charX + (shoulder.x / SVG_VIEWBOX_W) * CHARACTER_WIDTH,
    y: charY + (shoulder.y / SVG_VIEWBOX_H) * CHARACTER_HEIGHT,
  };
}

/**
 * Computes the exact 360° pointing angle (in degrees) from LabBuddy's active shoulder
 * directly to `(targetX, targetY)`.
 */
export function computePointingAngleDeg(
  charX: number,
  charY: number,
  facing: FacingDirection,
  targetX: number,
  targetY: number
): number {
  const shoulder = getShoulderScreenPosition(charX, charY, facing);
  const dx = targetX - shoulder.x;
  const dy = targetY - shoulder.y;
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

/**
 * Chooses a natural, non-overlapping standing position near `targetRect`
 * inside `viewport`, guaranteeing LabBuddy never covers `targetRect` or `avoidRect`.
 */
export function computeOptimalStandingPosition(
  targetRect: TargetRect,
  viewport: ViewportBounds,
  currentPos?: { x: number; y: number } | null,
  avoidRect?: TargetRect | null
): CharacterPlacement {
  const margin = 12;
  const gapX = 22;
  const gapY = 16;

  const isTopToolbarTarget = targetRect.top < viewport.top + 105;

  // Candidate top-left positions around the target component
  const candidates: Array<{ x: number; y: number; prefPenalty: number }> = [
    // Directly below target (ideal for top toolbar tray chips so neighboring chips stay clear!)
    {
      x: targetRect.centerX - CHARACTER_WIDTH * 0.5,
      y: targetRect.bottom + gapY + 4,
      prefPenalty: isTopToolbarTarget ? 0 : 12,
    },
    // Left of target, vertically aligned so shoulder is near target centerY
    {
      x: targetRect.left - CHARACTER_WIDTH - gapX,
      y: targetRect.centerY - CHARACTER_HEIGHT * 0.54,
      prefPenalty: isTopToolbarTarget ? 15 : 1,
    },
    // Right of target
    {
      x: targetRect.right + gapX,
      y: targetRect.centerY - CHARACTER_HEIGHT * 0.54,
      prefPenalty: isTopToolbarTarget ? 16 : 3,
    },
    // Bottom-left of target
    {
      x: targetRect.left - CHARACTER_WIDTH - gapX * 0.7,
      y: targetRect.bottom + gapY,
      prefPenalty: 8,
    },
    // Bottom-right of target
    {
      x: targetRect.right + gapX * 0.7,
      y: targetRect.bottom + gapY,
      prefPenalty: 10,
    },
    // Top-left of target
    {
      x: targetRect.left - CHARACTER_WIDTH - gapX * 0.7,
      y: targetRect.top - CHARACTER_HEIGHT - gapY,
      prefPenalty: 14,
    },
    // Top-right of target
    {
      x: targetRect.right + gapX * 0.7,
      y: targetRect.top - CHARACTER_HEIGHT - gapY,
      prefPenalty: 16,
    },
    // Directly above target (useful for bottom status bar buttons!)
    {
      x: targetRect.centerX - CHARACTER_WIDTH * 0.5,
      y: targetRect.top - CHARACTER_HEIGHT - gapY - 6,
      prefPenalty: 15,
    },
  ];

  const minX = viewport.left + margin;
  const maxX = Math.max(minX, viewport.right - CHARACTER_WIDTH - margin);
  const minY = viewport.top + margin + 36; // Leave room for speech bubble above when possible
  const maxY = Math.max(minY, viewport.bottom - CHARACTER_HEIGHT - margin);

  let best = { x: minX, y: minY, score: Number.POSITIVE_INFINITY };

  for (const cand of candidates) {
    const clampedX = Math.min(maxX, Math.max(minX, cand.x));
    const clampedY = Math.min(maxY, Math.max(minY, cand.y));

    const clampShift =
      Math.abs(clampedX - cand.x) + Math.abs(clampedY - cand.y);

    const overlapsPrimary = rectsOverlap(
      clampedX,
      clampedY,
      CHARACTER_WIDTH,
      CHARACTER_HEIGHT,
      targetRect,
      10
    );

    const overlapsSecondary = avoidRect
      ? rectsOverlap(
          clampedX,
          clampedY,
          CHARACTER_WIDTH,
          CHARACTER_HEIGHT,
          avoidRect,
          8
        )
      : false;

    const travelCost = currentPos
      ? Math.hypot(clampedX - currentPos.x, clampedY - currentPos.y) * 0.045
      : 0;

    const score =
      cand.prefPenalty +
      clampShift * 1.4 +
      (overlapsPrimary ? 10000 : 0) +
      (overlapsSecondary ? 1800 : 0) +
      travelCost;

    if (score < best.score) {
      best = { x: clampedX, y: clampedY, score };
    }
  }

  const charCenterX = best.x + CHARACTER_WIDTH / 2;
  const facing: FacingDirection =
    targetRect.centerX >= charCenterX ? "right" : "left";

  const pointingAngleDeg = computePointingAngleDeg(
    best.x,
    best.y,
    facing,
    targetRect.centerX,
    targetRect.centerY
  );

  return {
    x: best.x,
    y: best.y,
    facing,
    pointingAngleDeg,
  };
}

/**
 * Advances a 2D character position smoothly towards `(goalX, goalY)` over `dtSeconds`
 * using natural ease-in acceleration and critically damped deceleration on arrival.
 */
export function stepSmoothMovement(params: {
  x: number;
  y: number;
  vx: number;
  vy: number;
  goalX: number;
  goalY: number;
  dtSeconds: number;
  maxSpeed?: number;
}): {
  x: number;
  y: number;
  vx: number;
  vy: number;
  arrived: boolean;
  speed: number;
} {
  const {
    x,
    y,
    vx,
    vy,
    goalX,
    goalY,
    dtSeconds,
    maxSpeed = 420,
  } = params;

  const dt = Math.min(0.05, Math.max(0.001, dtSeconds));
  const dx = goalX - x;
  const dy = goalY - y;
  const dist = Math.hypot(dx, dy);

  if (dist < 1.2 && Math.hypot(vx, vy) < 12) {
    return {
      x: goalX,
      y: goalY,
      vx: 0,
      vy: 0,
      arrived: true,
      speed: 0,
    };
  }

  // Smooth spring-damper velocity pursuit with capped cruising speed
  const desiredSpeed = Math.min(maxSpeed, dist * 5.4);
  const ux = dist > 0.0001 ? dx / dist : 0;
  const uy = dist > 0.0001 ? dy / dist : 0;

  const targetVx = ux * desiredSpeed;
  const targetVy = uy * desiredSpeed;

  const accelBlend = 1 - Math.exp(-12 * dt);
  const nextVx = vx + (targetVx - vx) * accelBlend;
  const nextVy = vy + (targetVy - vy) * accelBlend;

  const nextX = x + nextVx * dt;
  const nextY = y + nextVy * dt;
  const speed = Math.hypot(nextVx, nextVy);

  // Snap cleanly if we crossed within sub-pixel arrival radius
  if (Math.hypot(goalX - nextX, goalY - nextY) < 1.2 && speed < 24) {
    return {
      x: goalX,
      y: goalY,
      vx: 0,
      vy: 0,
      arrived: true,
      speed: 0,
    };
  }

  return {
    x: nextX,
    y: nextY,
    vx: nextVx,
    vy: nextVy,
    arrived: false,
    speed,
  };
}
