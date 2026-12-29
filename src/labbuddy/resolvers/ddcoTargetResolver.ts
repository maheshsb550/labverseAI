import { resolveDdcoLogicalId } from "../adapters/ddcoAdapter";
import type {
  ResolvedTarget,
  TargetResolver,
  TargetResolverContext,
} from "../types";
import { resolveGenericTarget, toTargetRect } from "./targetResolver";

/**
 * Documented `data-guide-id` attributes recommended for explicit DDCO integration.
 * NOTE: `resolveDdcoTarget` checks `[data-guide-id]` FIRST, and ALSO includes
 * non-invasive semantic fallbacks to the existing DDCO simulator DOM so LabBuddy
 * works out-of-the-box even before any attributes are added to `src/simulator/` or `App.tsx`.
 */
export const DDCO_REQUIRED_GUIDE_IDS: ReadonlyArray<{
  guideId: string;
  componentFile: string;
  elementDescription: string;
  existingFallback: string;
}> = [
  {
    guideId: "ic-tray-7404",
    componentFile: "src/simulator/components/ComponentTray.tsx",
    elementDescription: "7404 NOT gate button in IC component tray",
    existingFallback: '.lv-sim-ic-chip containing .lv-sim-chip-code "7404"',
  },
  {
    guideId: "ic-tray-7408",
    componentFile: "src/simulator/components/ComponentTray.tsx",
    elementDescription: "7408 AND gate button in IC component tray",
    existingFallback: '.lv-sim-ic-chip containing .lv-sim-chip-code "7408"',
  },
  {
    guideId: "ic-tray-7432",
    componentFile: "src/simulator/components/ComponentTray.tsx",
    elementDescription: "7432 OR gate button in IC component tray",
    existingFallback: '.lv-sim-ic-chip containing .lv-sim-chip-code "7432"',
  },
  {
    guideId: "ic-socket-1",
    componentFile: "src/simulator/components/TrainerBoardSvg.tsx",
    elementDescription: "16-pin DIP IC Socket 1 group (<g className='lv-sim-socket'>)",
    existingFallback: "svg.lv-sim-svg .lv-sim-socket:nth-of-type(1)",
  },
  {
    guideId: "ic-socket-2",
    componentFile: "src/simulator/components/TrainerBoardSvg.tsx",
    elementDescription: "16-pin DIP IC Socket 2 group (<g className='lv-sim-socket'>)",
    existingFallback: "svg.lv-sim-svg .lv-sim-socket:nth-of-type(2)",
  },
  {
    guideId: "ic-socket-3",
    componentFile: "src/simulator/components/TrainerBoardSvg.tsx",
    elementDescription: "16-pin DIP IC Socket 3 group (<g className='lv-sim-socket'>)",
    existingFallback: "svg.lv-sim-svg .lv-sim-socket:nth-of-type(3)",
  },
  {
    guideId: "ic-socket-4",
    componentFile: "src/simulator/components/TrainerBoardSvg.tsx",
    elementDescription: "16-pin DIP IC Socket 4 group (<g className='lv-sim-socket'>)",
    existingFallback: "svg.lv-sim-svg .lv-sim-socket:nth-of-type(4)",
  },
  {
    guideId: "ddco-power-switch",
    componentFile: "src/simulator/components/TrainerBoardSvg.tsx",
    elementDescription: "Main +5V DC rocker power switch (<g className='lv-sim-power-switch'>)",
    existingFallback: "svg.lv-sim-svg .lv-sim-power-switch",
  },
  {
    guideId: "ddco-switch-1",
    componentFile: "src/simulator/components/TrainerBoardSvg.tsx",
    elementDescription: "Logic Input Toggle Switch 1 (A)",
    existingFallback: '.lv-sim-toggle[aria-label^="Logic Input Switch 1"]',
  },
  {
    guideId: "ddco-switch-2",
    componentFile: "src/simulator/components/TrainerBoardSvg.tsx",
    elementDescription: "Logic Input Toggle Switch 2 (B)",
    existingFallback: '.lv-sim-toggle[aria-label^="Logic Input Switch 2"]',
  },
  {
    guideId: "ddco-switch-3",
    componentFile: "src/simulator/components/TrainerBoardSvg.tsx",
    elementDescription: "Logic Input Toggle Switch 3 (C)",
    existingFallback: '.lv-sim-toggle[aria-label^="Logic Input Switch 3"]',
  },
  {
    guideId: "ddco-switch-4",
    componentFile: "src/simulator/components/TrainerBoardSvg.tsx",
    elementDescription: "Logic Input Toggle Switch 4 (D)",
    existingFallback: '.lv-sim-toggle[aria-label^="Logic Input Switch 4"]',
  },
  {
    guideId: "ddco-observations-tab",
    componentFile: "src/App.tsx",
    elementDescription: "Observations tab button in Educational Assistant panel",
    existingFallback: 'button[role="tab"] containing text "Observations"',
  },
  {
    guideId: "ddco-verify-btn",
    componentFile: "src/App.tsx / src/simulator/components/ComponentTray.tsx",
    elementDescription: "Check Circuit / Verify action button",
    existingFallback: ".status-actions .btn-primary or .lv-sim-tray-actions .lv-sim-btn-primary",
  },
  {
    guideId: "ddco-viva-tab",
    componentFile: "src/App.tsx",
    elementDescription: "Viva tab button in Educational Assistant panel",
    existingFallback: 'button[role="tab"] containing text "Viva"',
  },
];

/**
 * Dedicated Target Resolver for the DDCO Digital IC Trainer Kit Laboratory.
 *
 * 1. Maps logical IC pin/socket references (`ic:7404:pin:14`, `ic-socket-7404`, etc.)
 *    to the physical socket slot where that IC is actually installed.
 * 2. Resolves `[data-guide-id]`, React `guideRefs`, and `[data-terminal-id]` first.
 * 3. Falls back seamlessly to unmodified existing DDCO Simulator & LabVerse AI DOM selectors.
 */
export const resolveDdcoTarget: TargetResolver = (
  targetId: string,
  context: TargetResolverContext
): ResolvedTarget | null => {
  if (!targetId || typeof document === "undefined") return null;

  const concreteId = resolveDdcoLogicalId(
    targetId,
    context.labState.placedComponents
  );

  // First try generic resolution (guideRefs -> [data-guide-id] -> [data-terminal-id] -> #id)
  const genericHit =
    resolveGenericTarget(concreteId, context) ??
    (concreteId !== targetId ? resolveGenericTarget(targetId, context) : null);
  if (genericHit) {
    return {
      ...genericHit,
      id: targetId,
      resolvedSelectorId: concreteId,
    };
  }

  const root: ParentNode = context.rootElement ?? document;

  // Fallback 1: IC Component Tray Chips (ic-tray-7404 / 7408 / 7432)
  const trayMatch = /^ic-tray-(7404|7408|7432)$/.exec(concreteId);
  if (trayMatch) {
    const icCode = trayMatch[1];
    const chips = Array.from(root.querySelectorAll(".lv-sim-ic-chip"));
    for (const chip of chips) {
      const codeEl = chip.querySelector(".lv-sim-chip-code");
      if (codeEl?.textContent?.trim() === icCode) {
        const rect = toTargetRect(chip.getBoundingClientRect());
        if (rect) {
          return {
            id: targetId,
            resolvedSelectorId: concreteId,
            rect,
            element: chip,
            kind: "tray",
          };
        }
      }
    }
  }

  // Fallback 2: Physical 16-pin DIP IC Sockets 1..4 (ic-socket-1..4)
  const socketMatch = /^ic-socket-([1-4])$/.exec(concreteId);
  if (socketMatch) {
    const slotNum = Number(socketMatch[1]);
    const sockets = Array.from(root.querySelectorAll("svg.lv-sim-svg .lv-sim-socket"));
    const socketEl = sockets[slotNum - 1];
    if (socketEl) {
      const rect = toTargetRect(socketEl.getBoundingClientRect());
      if (rect) {
        return {
          id: targetId,
          resolvedSelectorId: concreteId,
          rect,
          element: socketEl,
          kind: "socket",
        };
      }
    }
  }

  // Fallback 3: Main Trainer Power Switch
  if (concreteId === "ddco-power-switch") {
    const pwr = root.querySelector("svg.lv-sim-svg .lv-sim-power-switch");
    if (pwr) {
      const rect = toTargetRect(pwr.getBoundingClientRect());
      if (rect) {
        return {
          id: targetId,
          resolvedSelectorId: concreteId,
          rect,
          element: pwr,
          kind: "control",
        };
      }
    }
  }

  // Fallback 4: Logic Input Toggle Switches 1..10
  const switchMatch = /^ddco-switch-(\d+)$/.exec(concreteId);
  if (switchMatch) {
    const num = switchMatch[1];
    const toggle = root.querySelector(
      `svg.lv-sim-svg .lv-sim-toggle[aria-label^="Logic Input Switch ${num}"]`
    );
    if (toggle) {
      const rect = toTargetRect(toggle.getBoundingClientRect());
      if (rect) {
        return {
          id: targetId,
          resolvedSelectorId: concreteId,
          rect,
          element: toggle,
          kind: "control",
        };
      }
    }
  }

  // Fallback 5: Verify / Check Circuit button (supports both integrated App.tsx and standalone Simulator)
  if (concreteId === "ddco-verify-btn") {
    const candidates = [
      root.querySelector(".status-actions .btn-primary"),
      root.querySelector(".lv-sim-tray-actions .lv-sim-btn-primary"),
    ];
    for (const btn of candidates) {
      if (btn) {
        const rect = toTargetRect(btn.getBoundingClientRect());
        if (rect) {
          return {
            id: targetId,
            resolvedSelectorId: concreteId,
            rect,
            element: btn,
            kind: "control",
          };
        }
      }
    }
  }

  // Fallback 6: Observations & Viva Assistant Tabs
  if (concreteId === "ddco-observations-tab" || concreteId === "ddco-viva-tab") {
    const keyword = concreteId === "ddco-observations-tab" ? "observations" : "viva";
    const tabs = Array.from(root.querySelectorAll('button[role="tab"], .assistant-tab'));
    for (const tab of tabs) {
      if (tab.textContent?.toLowerCase().includes(keyword)) {
        const rect = toTargetRect(tab.getBoundingClientRect());
        if (rect) {
          return {
            id: targetId,
            resolvedSelectorId: concreteId,
            rect,
            element: tab,
            kind: "control",
          };
        }
      }
    }
  }

  return null;
};

/**
 * Factory helper returning a configured DDCO target resolver.
 */
export function createDdcoTargetResolver(): TargetResolver {
  return resolveDdcoTarget;
}

/**
 * Reads transient UI selection state (`pendingIcType` in ComponentTray) from the
 * unmodified DDCO simulator DOM when the host only passes `SimulatorState`.
 */
export function readDdcoSelectedTrayIcFromDom(
  root: ParentNode = typeof document !== "undefined" ? document : ({} as ParentNode)
): string | null {
  if (!root || typeof root.querySelector !== "function") return null;
  const activeChipCode = root.querySelector(
    ".lv-sim-ic-chip-wrap.is-active .lv-sim-chip-code"
  );
  const code = activeChipCode?.textContent?.trim() ?? null;
  return code && code.length > 0 ? code : null;
}
