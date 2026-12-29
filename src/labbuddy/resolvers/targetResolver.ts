import type {
  ResolvedTarget,
  TargetRect,
  TargetResolver,
  TargetResolverContext,
} from "../types";

/**
 * Converts a browser `DOMRect` (or rect-like object) into a normalized `TargetRect`,
 * filtering out zero-sized or hidden elements.
 */
export function toTargetRect(domRect: DOMRect | null | undefined): TargetRect | null {
  if (!domRect) return null;
  if (domRect.width <= 0 && domRect.height <= 0) return null;
  if (!Number.isFinite(domRect.left) || !Number.isFinite(domRect.top)) return null;

  return {
    left: domRect.left,
    top: domRect.top,
    width: domRect.width,
    height: domRect.height,
    right: domRect.right,
    bottom: domRect.bottom,
    centerX: domRect.left + domRect.width / 2,
    centerY: domRect.top + domRect.height / 2,
  };
}

function escapeAttrValue(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/**
 * Generic configurable target resolver usable across any LabVerse AI subject
 * (DDCO, IoT, Chemistry, and future laboratories).
 *
 * Resolution priority:
 *  1. React ref registered in `context.guideRefs[targetId]`
 *  2. `[data-guide-id="${targetId}"]`
 *  3. `[data-terminal-id="${targetId}"]`
 *  4. Element `id="${targetId}"`
 */
export const resolveGenericTarget: TargetResolver = (
  targetId: string,
  context: TargetResolverContext
): ResolvedTarget | null => {
  if (!targetId || typeof document === "undefined") return null;

  // 1. Registered React reference
  const refEntry = context.guideRefs?.[targetId];
  if (refEntry?.current) {
    const rect = toTargetRect(refEntry.current.getBoundingClientRect());
    if (rect) {
      return {
        id: targetId,
        resolvedSelectorId: targetId,
        rect,
        element: refEntry.current,
        kind: "generic",
      };
    }
  }

  const root: ParentNode = context.rootElement ?? document;
  const escaped = escapeAttrValue(targetId);

  // 2. Standard multi-subject data-guide-id attribute
  const byGuideId = root.querySelector(`[data-guide-id="${escaped}"]`);
  if (byGuideId) {
    const rect = toTargetRect(byGuideId.getBoundingClientRect());
    if (rect) {
      return {
        id: targetId,
        resolvedSelectorId: targetId,
        rect,
        element: byGuideId,
        kind: "apparatus",
      };
    }
  }

  // 3. SVG / board data-terminal-id attribute
  const byTerminalId = root.querySelector(`[data-terminal-id="${escaped}"]`);
  if (byTerminalId) {
    const rect = toTargetRect(byTerminalId.getBoundingClientRect());
    if (rect) {
      return {
        id: targetId,
        resolvedSelectorId: targetId,
        rect,
        element: byTerminalId,
        kind: "terminal",
      };
    }
  }

  // 4. Fallback DOM id
  const doc = root instanceof Document ? root : document;
  const byDomId = doc.getElementById(targetId);
  if (byDomId) {
    const rect = toTargetRect(byDomId.getBoundingClientRect());
    if (rect) {
      return {
        id: targetId,
        resolvedSelectorId: targetId,
        rect,
        element: byDomId,
        kind: "generic",
      };
    }
  }

  return null;
};
