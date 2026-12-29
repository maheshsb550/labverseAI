import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { LabBuddySvg } from "./character/LabBuddySvg";
import { GuidanceOverlay } from "./components/GuidanceOverlay";
import { LabBuddyControls } from "./components/LabBuddyControls";
import { SpeechBubble } from "./components/SpeechBubble";
import {
  evaluateGuidance,
  getDefaultStepsForSubject,
  normalizeLabState,
} from "./engine/guidanceEngine";
import {
  CHARACTER_HEIGHT,
  CHARACTER_WIDTH,
  computeOptimalStandingPosition,
  computePointingAngleDeg,
  stepSmoothMovement,
} from "./movement/positioning";
import {
  readDdcoSelectedTrayIcFromDom,
  resolveDdcoTarget,
} from "./resolvers/ddcoTargetResolver";
import { resolveGenericTarget } from "./resolvers/targetResolver";
import type {
  CharacterAction,
  FacingDirection,
  LabBuddyProps,
  TargetRect,
  TargetResolver,
} from "./types";
import { LabBuddySpeechController } from "./voice/speechEngine";
import "./styles/labbuddy.css";

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return reduced;
}

/**
 * LabBuddy — Reusable Animated Human Laboratory Instructor for LabVerse AI.
 *
 * Compatible across DDCO, IoT, Chemistry, and future subjects without modifying
 * host simulator files. All decorative & character layers use `pointer-events: none`
 * so laboratory interactions are never obstructed.
 */
export const LabBuddy: React.FC<LabBuddyProps> = ({
  subjectId,
  mode,
  labState,
  steps,
  enabled = true,
  targetResolver,
  guideRefs,
  containerRef,
  onStepChange,
}) => {
  const reducedMotion = usePrefersReducedMotion();

  // Control states
  const [isStarted, setIsStarted] = useState<boolean>(mode === "guided");
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isHidden, setIsHidden] = useState<boolean>(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
  const [practiceHintActive, setPracticeHintActive] = useState<boolean>(false);
  const [ttsSpeaking, setTtsSpeaking] = useState<boolean>(false);

  // Passive DOM observation for unmodified DDCO simulator transient states
  // (e.g. pending IC chip click in tray or active wire start terminal before wire completion)
  const [domSelectedComponent, setDomSelectedComponent] = useState<string | null>(null);
  const [domActiveTerminal, setDomActiveTerminal] = useState<string | null>(null);

  // Layout / target measurement tick (incremented on resize, scroll, zoom, pan, DOM mutation)
  const [layoutTick, setLayoutTick] = useState(0);
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== "undefined" ? window.innerWidth : 1280,
    height: typeof window !== "undefined" ? window.innerHeight : 800,
  }));

  //Transient expressive reaction overrides (waving on start/restart, thumbs-up on step complete, speaking cadence)
  const [transientReaction, setTransientReaction] = useState<
    "waving" | "thumbs-up" | "speaking" | null
  >("waving");
  const [celebrateBurstRect, setCelebrateBurstRect] = useState<TargetRect | null>(null);

  // Reset practice hint visibility when switching between Guided and Practice modes
  useEffect(() => {
    if (mode === "practice") {
      setPracticeHintActive(false);
    } else {
      setIsStarted(true);
    }
  }, [mode]);

  // Initial greeting wave clears smoothly into active pointing
  useEffect(() => {
    if (transientReaction !== "waving") return;
    const timer = window.setTimeout(() => {
      setTransientReaction(null);
    }, 1250);
    return () => window.clearTimeout(timer);
  }, [transientReaction]);

  // Speech synthesis controller (cancels overlapping speech automatically)
  const speechRef = useRef<LabBuddySpeechController | null>(null);
  if (!speechRef.current) {
    speechRef.current = new LabBuddySpeechController(setTtsSpeaking);
  }
  useEffect(() => {
    if (!enabled) {
      speechRef.current?.stop();
    }
  }, [enabled]);

  useEffect(() => {
    return () => {
      speechRef.current?.stop();
    };
  }, []);

  // Passive read-only listeners for unmodified DDCO simulator tray & wire-start clicks
  useEffect(() => {
    if (!enabled || subjectId !== "ddco" || typeof document === "undefined") {
      setDomSelectedComponent(null);
      setDomActiveTerminal(null);
      return;
    }

    const syncTraySelection = () => {
      window.requestAnimationFrame(() => {
        setDomSelectedComponent(readDdcoSelectedTrayIcFromDom(document));
        setLayoutTick((t) => t + 1);
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target) return;

      const termEl = target.closest("[data-terminal-id]");
      if (termEl) {
        const termId = termEl.getAttribute("data-terminal-id");
        setDomActiveTerminal((prev) => {
          if (!termId) return null;
          // In Simulator.tsx, clicking a second terminal completes/cancels the wire
          return prev ? null : termId;
        });
        return;
      }

      // Clicking board background cancels unfinished wire
      if (target.closest("svg.lv-sim-svg") && !target.closest(".lv-sim-socket")) {
        setDomActiveTerminal(null);
      }
      syncTraySelection();
    };

    const onPointerUp = (e: PointerEvent) => {
      const target = e.target as Element | null;
      const termEl = target?.closest("[data-terminal-id]");
      if (termEl) {
        const termId = termEl.getAttribute("data-terminal-id");
        setDomActiveTerminal((prev) => {
          // If drag-and-released onto a different terminal, wire finishes
          if (prev && termId && prev !== termId) return null;
          return prev;
        });
      }
      syncTraySelection();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDomActiveTerminal(null);
        setDomSelectedComponent(null);
      }
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("click", syncTraySelection, true);
    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointerup", onPointerUp, true);
      document.removeEventListener("click", syncTraySelection, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [enabled, subjectId]);

  // Whenever actual connections or placed ICs change in labState, clear stale transient DOM selections
  const rawWiresCount = Array.isArray(labState?.wires)
    ? labState.wires.length
    : Array.isArray(labState?.connections)
    ? labState.connections.length
    : 0;
  const rawIcsCount = Array.isArray(labState?.ics)
    ? labState.ics.length
    : Array.isArray(labState?.placedComponents)
    ? labState.placedComponents.length
    : 0;

  useEffect(() => {
    setDomActiveTerminal(null);
  }, [rawWiresCount]);

  useEffect(() => {
    setDomSelectedComponent(null);
  }, [rawIcsCount]);

  // Merge passive DOM hints only when caller hasn't explicitly supplied selectedComponent / activeTerminal
  const enrichedLabState = useMemo<Record<string, unknown>>(() => {
    const base = labState ?? {};
    const hasExplicitSelected =
      typeof base.selectedComponent === "string" ||
      typeof base.pendingIcType === "string";
    const hasExplicitTerminal =
      typeof base.activeTerminal === "string" ||
      typeof base.activeWireStart === "string";

    if (hasExplicitSelected && hasExplicitTerminal) return base;

    return {
      ...base,
      ...(hasExplicitSelected || !domSelectedComponent
        ? {}
        : { selectedComponent: domSelectedComponent }),
      ...(hasExplicitTerminal || !domActiveTerminal
        ? {}
        : { activeTerminal: domActiveTerminal }),
    };
  }, [labState, domSelectedComponent, domActiveTerminal]);

  const activeSteps = useMemo(
    () => (steps && steps.length > 0 ? steps : getDefaultStepsForSubject(subjectId)),
    [steps, subjectId]
  );

  const normalizedState = useMemo(
    () => normalizeLabState(subjectId, enrichedLabState),
    [subjectId, enrichedLabState]
  );

  const evaluation = useMemo(
    () => evaluateGuidance(subjectId, activeSteps, enrichedLabState),
    [subjectId, activeSteps, enrichedLabState]
  );

  // Notify optional host step-change listener
  const prevNotifiedStepId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const currentId = evaluation.activeStep?.id ?? null;
    if (prevNotifiedStepId.current !== currentId) {
      prevNotifiedStepId.current = currentId;
      onStepChange?.(evaluation.activeStep, evaluation.activeStepIndex);
    }
  }, [evaluation.activeStep, evaluation.activeStepIndex, onStepChange]);

  // Determine whether LabBuddy character & visuals should currently be visible
  const isCharacterActive =
    enabled &&
    !isHidden &&
    (mode === "guided" ? isStarted : practiceHintActive);

  // Active target resolver (custom prop -> DDCO dedicated resolver -> generic multi-subject resolver)
  const effectiveResolver: TargetResolver = useMemo(() => {
    if (targetResolver) return targetResolver;
    return subjectId === "ddco" ? resolveDdcoTarget : resolveGenericTarget;
  }, [targetResolver, subjectId]);

  // Live recalculation during resize, scroll, wheel zoom, pointer pan, and SVG transform mutations
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    let rafPending = false;
    const bumpLayout = () => {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(() => {
        rafPending = false;
        setViewport({
          width: window.innerWidth,
          height: window.innerHeight,
        });
        setLayoutTick((t) => t + 1);
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.buttons !== 0) {
        bumpLayout();
      }
    };

    window.addEventListener("resize", bumpLayout);
    window.addEventListener("scroll", bumpLayout, true);
    window.addEventListener("wheel", bumpLayout, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    // Observe SVG zoom/pan transform attribute & layout resizes
    let mutationObs: MutationObserver | null = null;
    let resizeObs: ResizeObserver | null = null;

    if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") {
      mutationObs = new MutationObserver(bumpLayout);
      const targetRoot = containerRef?.current ?? document.body;
      if (targetRoot) {
        mutationObs.observe(targetRoot, {
          attributes: true,
          childList: true,
          subtree: true,
          attributeFilter: ["transform", "class", "style", "viewBox"],
        });
      }
    }

    if (typeof ResizeObserver !== "undefined" && typeof document !== "undefined") {
      resizeObs = new ResizeObserver(bumpLayout);
      const observeEl = containerRef?.current ?? document.documentElement;
      if (observeEl) resizeObs.observe(observeEl);
    }

    return () => {
      window.removeEventListener("resize", bumpLayout);
      window.removeEventListener("scroll", bumpLayout, true);
      window.removeEventListener("wheel", bumpLayout);
      window.removeEventListener("pointermove", onPointerMove);
      mutationObs?.disconnect();
      resizeObs?.disconnect();
    };
  }, [enabled, containerRef]);

  // Resolve live DOM bounding rectangles for focusTarget, highlightSource, and highlightDestination
  const resolvedTargets = useMemo(() => {
    void layoutTick; // Re-evaluate whenever layoutTick increments
    if (!isCharacterActive || typeof document === "undefined") {
      return { focus: null, source: null, destination: null };
    }

    const ctx = {
      labState: normalizedState,
      guideRefs,
      rootElement: containerRef?.current ?? document,
    };

    const focus = evaluation.focusTargetId
      ? effectiveResolver(evaluation.focusTargetId, ctx)
      : null;
    const source = evaluation.highlightSourceId
      ? effectiveResolver(evaluation.highlightSourceId, ctx)
      : null;
    const destination = evaluation.highlightDestinationId
      ? effectiveResolver(evaluation.highlightDestinationId, ctx)
      : null;

    return { focus, source, destination };
  }, [
    layoutTick,
    isCharacterActive,
    normalizedState,
    guideRefs,
    containerRef,
    evaluation.focusTargetId,
    evaluation.highlightSourceId,
    evaluation.highlightDestinationId,
    effectiveResolver,
  ]);

  // Celebrate when completedCount increases!
  const prevCompletedCountRef = useRef<number>(evaluation.completedCount);
  const lastFocusRectRef = useRef<TargetRect | null>(null);
  if (resolvedTargets.focus?.rect) {
    lastFocusRectRef.current = resolvedTargets.focus.rect;
  }

  useEffect(() => {
    const prev = prevCompletedCountRef.current;
    const cur = evaluation.completedCount;
    prevCompletedCountRef.current = cur;

    if (cur > prev && isCharacterActive) {
      // Auto-dismiss practice hint when the hinted step is completed!
      if (mode === "practice" && practiceHintActive) {
        setPracticeHintActive(false);
        return;
      }

      setTransientReaction("thumbs-up");
      if (lastFocusRectRef.current) {
        setCelebrateBurstRect(lastFocusRectRef.current);
      }
      const t1 = window.setTimeout(() => {
        setTransientReaction("speaking");
        setCelebrateBurstRect(null);
      }, 680);
      const t2 = window.setTimeout(() => {
        setTransientReaction(null);
      }, 1650);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
  }, [evaluation.completedCount, isCharacterActive, mode, practiceHintActive]);

  // Brief speaking mouth animation & optional TTS whenever bubbleMessage changes
  const lastSpokenMsgRef = useRef<string>("");
  useEffect(() => {
    if (!isCharacterActive || isPaused) return;
    const msg = evaluation.bubbleMessage;
    if (!msg || msg === lastSpokenMsgRef.current) return;
    lastSpokenMsgRef.current = msg;

    if (voiceEnabled) {
      speechRef.current?.speak(msg);
    }

    if (transientReaction === null) {
      setTransientReaction("speaking");
      const timer = window.setTimeout(() => {
        setTransientReaction((cur) => (cur === "speaking" ? null : cur));
      }, 1100);
      return () => window.clearTimeout(timer);
    }
  }, [evaluation.bubbleMessage, isCharacterActive, isPaused, voiceEnabled, transientReaction]);

  // Character 2D position, velocity, walkPhase, facing & pointing state
  const motionRef = useRef<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    walkPhase: number;
    initialized: boolean;
  }>({
    x: 84,
    y: Math.max(120, (typeof window !== "undefined" ? window.innerHeight : 760) - 210),
    vx: 0,
    vy: 0,
    walkPhase: 0,
    initialized: false,
  });

  const [renderMotion, setRenderMotion] = useState<{
    x: number;
    y: number;
    facing: FacingDirection;
    pointingAngleDeg: number;
    isWalking: boolean;
    walkPhase: number;
  }>({
    x: motionRef.current.x,
    y: motionRef.current.y,
    facing: "right",
    pointingAngleDeg: 0,
    isWalking: false,
    walkPhase: 0,
  });

  // Compute optimal standing placement around active focus target
  const desiredPlacement = useMemo(() => {
    const containerEl = containerRef?.current;
    const containerDomRect = containerEl?.getBoundingClientRect();
    const bounds = containerDomRect
      ? {
          left: Math.max(0, containerDomRect.left),
          top: Math.max(0, containerDomRect.top),
          right: Math.min(viewport.width, containerDomRect.right),
          bottom: Math.min(viewport.height, containerDomRect.bottom),
          width: containerDomRect.width,
          height: containerDomRect.height,
        }
      : {
          left: 0,
          top: 0,
          right: viewport.width,
          bottom: viewport.height,
          width: viewport.width,
          height: viewport.height,
        };

    const targetRect = resolvedTargets.focus?.rect;
    if (!targetRect) {
      return {
        x: Math.min(bounds.right - CHARACTER_WIDTH - 24, Math.max(bounds.left + 24, motionRef.current.x)),
        y: Math.min(bounds.bottom - CHARACTER_HEIGHT - 96, Math.max(bounds.top + 80, motionRef.current.y)),
        facing: "right" as FacingDirection,
        pointingAngleDeg: 0,
      };
    }

    const secondaryAvoid =
      resolvedTargets.destination?.rect &&
      resolvedTargets.destination.rect !== targetRect
        ? resolvedTargets.destination.rect
        : resolvedTargets.source?.rect && resolvedTargets.source.rect !== targetRect
        ? resolvedTargets.source.rect
        : null;

    return computeOptimalStandingPosition(
      targetRect,
      bounds,
      motionRef.current.initialized
        ? { x: motionRef.current.x, y: motionRef.current.y }
        : null,
      secondaryAvoid
    );
  }, [
    containerRef,
    viewport.width,
    viewport.height,
    resolvedTargets.focus,
    resolvedTargets.source,
    resolvedTargets.destination,
  ]);

  // Smooth requestAnimationFrame travel loop towards desiredPlacement
  useEffect(() => {
    if (!isCharacterActive) return;

    // When paused, hold current position peacefully
    if (isPaused) {
      motionRef.current.vx = 0;
      motionRef.current.vy = 0;
      setRenderMotion((prev) => ({ ...prev, isWalking: false }));
      return;
    }

    // Respect reduced motion: snap immediately without continuous walking loop
    if (reducedMotion || !motionRef.current.initialized) {
      motionRef.current.x = desiredPlacement.x;
      motionRef.current.y = desiredPlacement.y;
      motionRef.current.vx = 0;
      motionRef.current.vy = 0;
      motionRef.current.initialized = true;
      setRenderMotion({
        x: desiredPlacement.x,
        y: desiredPlacement.y,
        facing: desiredPlacement.facing,
        pointingAngleDeg: desiredPlacement.pointingAngleDeg,
        isWalking: false,
        walkPhase: 0,
      });
      if (reducedMotion) return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const m = motionRef.current;
      const stepped = stepSmoothMovement({
        x: m.x,
        y: m.y,
        vx: m.vx,
        vy: m.vy,
        goalX: desiredPlacement.x,
        goalY: desiredPlacement.y,
        dtSeconds: dt,
      });

      m.x = stepped.x;
      m.y = stepped.y;
      m.vx = stepped.vx;
      m.vy = stepped.vy;

      if (!stepped.arrived) {
        // Advance alternating leg stride proportional to travel speed
        m.walkPhase += Math.max(4.5, stepped.speed * 0.048) * dt;
      }

      const travelFacing: FacingDirection = !stepped.arrived
        ? Math.abs(stepped.vx) > 6
          ? stepped.vx >= 0
            ? "right"
            : "left"
          : desiredPlacement.facing
        : desiredPlacement.facing;

      const targetRect = resolvedTargets.focus?.rect;
      const liveAngle = targetRect
        ? computePointingAngleDeg(
            m.x,
            m.y,
            travelFacing,
            targetRect.centerX,
            targetRect.centerY
          )
        : desiredPlacement.pointingAngleDeg;

      setRenderMotion({
        x: m.x,
        y: m.y,
        facing: travelFacing,
        pointingAngleDeg: liveAngle,
        isWalking: !stepped.arrived,
        walkPhase: m.walkPhase,
      });

      if (!stepped.arrived) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    isCharacterActive,
    isPaused,
    reducedMotion,
    desiredPlacement.x,
    desiredPlacement.y,
    desiredPlacement.facing,
    desiredPlacement.pointingAngleDeg,
    resolvedTargets.focus,
  ]);

  // Determine current character animation pose
  const characterAction: CharacterAction = useMemo(() => {
    if (isPaused) return "thinking";
    if (evaluation.allStepsComplete) return "celebrating";
    if (renderMotion.isWalking) return "walking";
    if (transientReaction === "thumbs-up") return "thumbs-up";
    if (transientReaction === "waving") return "waving";
    if (evaluation.activeMistake) return "head-shake";
    if (ttsSpeaking || transientReaction === "speaking") return "speaking";
    if (resolvedTargets.focus) return "pointing";
    return "idle";
  }, [
    isPaused,
    evaluation.allStepsComplete,
    evaluation.activeMistake,
    renderMotion.isWalking,
    transientReaction,
    ttsSpeaking,
    resolvedTargets.focus,
  ]);

  // Control callbacks
  const handleStartGuide = useCallback(() => {
    setIsStarted(true);
    setIsPaused(false);
    setIsHidden(false);
    setTransientReaction("waving");
    if (voiceEnabled && evaluation.bubbleMessage) {
      speechRef.current?.speak(evaluation.bubbleMessage);
    }
  }, [voiceEnabled, evaluation.bubbleMessage]);

  const handlePause = useCallback(() => {
    setIsPaused(true);
    speechRef.current?.stop();
  }, []);

  const handleResume = useCallback(() => {
    setIsPaused(false);
    setTransientReaction("speaking");
    window.setTimeout(() => {
      setTransientReaction((c) => (c === "speaking" ? null : c));
    }, 950);
    if (voiceEnabled && evaluation.bubbleMessage) {
      speechRef.current?.speak(evaluation.bubbleMessage);
    }
  }, [voiceEnabled, evaluation.bubbleMessage]);

  const handleRestart = useCallback(() => {
    setIsStarted(true);
    setIsPaused(false);
    setIsHidden(false);
    lastSpokenMsgRef.current = "";
    setTransientReaction("waving");
    if (voiceEnabled && evaluation.bubbleMessage) {
      speechRef.current?.speak(evaluation.bubbleMessage);
    }
  }, [voiceEnabled, evaluation.bubbleMessage]);

  const handleRepeat = useCallback(() => {
    setIsPaused(false);
    setTransientReaction("speaking");
    window.setTimeout(() => {
      setTransientReaction((c) => (c === "speaking" ? null : c));
    }, 1100);
    if (voiceEnabled && evaluation.bubbleMessage) {
      speechRef.current?.speak(evaluation.bubbleMessage);
    }
  }, [voiceEnabled, evaluation.bubbleMessage]);

  const handleToggleVoice = useCallback(() => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next) {
        speechRef.current?.stop();
      } else if (isCharacterActive && !isPaused && evaluation.bubbleMessage) {
        speechRef.current?.speak(evaluation.bubbleMessage);
      }
      return next;
    });
  }, [isCharacterActive, isPaused, evaluation.bubbleMessage]);

  const handleRequestPracticeHint = useCallback(() => {
    setPracticeHintActive(true);
    setIsHidden(false);
    setIsPaused(false);
    setTransientReaction("waving");
    if (voiceEnabled && evaluation.bubbleMessage) {
      speechRef.current?.speak(evaluation.bubbleMessage);
    }
  }, [voiceEnabled, evaluation.bubbleMessage]);

  const handleDismissPracticeHint = useCallback(() => {
    setPracticeHintActive(false);
    speechRef.current?.stop();
  }, []);

  if (!enabled) {
    return null;
  }

  return (
    <div
      className={`lab-buddy ${reducedMotion ? "is-reduced-motion" : ""}`}
      data-subject={subjectId}
      data-mode={mode}
    >
      {/* 1. Decorative Guidance Curves & Terminal Highlights (pointer-events: none) */}
      {isCharacterActive && !isPaused && (
        <GuidanceOverlay
          viewportWidth={viewport.width}
          viewportHeight={viewport.height}
          sourceRect={resolvedTargets.source?.rect ?? null}
          destinationRect={resolvedTargets.destination?.rect ?? null}
          tone={evaluation.bubbleTone}
          celebrateBurstRect={celebrateBurstRect}
          reducedMotion={reducedMotion}
        />
      )}

      {/* 2. Animated Miniature Lab Instructor SVG (pointer-events: none) */}
      {isCharacterActive && (
        <div
          className="lab-buddy-actor"
          data-action={characterAction}
          data-facing={renderMotion.facing}
          style={{
            transform: `translate3d(${renderMotion.x.toFixed(1)}px, ${renderMotion.y.toFixed(
              1
            )}px, 0)`,
          }}
        >
          <LabBuddySvg
            action={characterAction}
            facing={renderMotion.facing}
            pointingAngleDeg={renderMotion.pointingAngleDeg}
            walkPhase={renderMotion.walkPhase}
            isSpeaking={ttsSpeaking || characterAction === "speaking"}
            reducedMotion={reducedMotion}
          />
        </div>
      )}

      {/* 3. Comic-Style Speech Bubble (pointer-events: none) */}
      {isCharacterActive && (
        <SpeechBubble
          message={
            isPaused
              ? "Guidance paused — take your time experimenting! Click Resume anytime."
              : evaluation.bubbleMessage
          }
          tone={isPaused ? "guide" : evaluation.bubbleTone}
          charX={renderMotion.x}
          charY={renderMotion.y}
          viewportWidth={viewport.width}
          viewportHeight={viewport.height}
          stepNumber={evaluation.activeStepIndex + 1}
          totalSteps={evaluation.totalSteps}
          targetRect={resolvedTargets.focus?.rect ?? null}
        />
      )}

      {/* 4. Compact Non-Blocking Control Dock (auto-dodges bottom-left targets on narrow viewports) */}
      <LabBuddyControls
        mode={mode}
        subjectId={subjectId}
        isStarted={isStarted}
        isPaused={isPaused}
        isHidden={isHidden}
        isMinimized={isMinimized}
        voiceEnabled={voiceEnabled}
        practiceHintActive={practiceHintActive}
        completedCount={evaluation.completedCount}
        totalSteps={evaluation.totalSteps}
        allStepsComplete={evaluation.allStepsComplete}
        dodgeBottomLeft={Boolean(
          resolvedTargets.focus?.rect &&
            resolvedTargets.focus.rect.left < 320 &&
            resolvedTargets.focus.rect.bottom > viewport.height - 140
        )}
        onStartGuide={handleStartGuide}
        onPause={handlePause}
        onResume={handleResume}
        onRestart={handleRestart}
        onRepeat={handleRepeat}
        onToggleVoice={handleToggleVoice}
        onToggleMinimize={() => setIsMinimized((m) => !m)}
        onToggleHide={() => {
          setIsHidden((h) => {
            if (!h) speechRef.current?.stop();
            return !h;
          });
        }}
        onRequestPracticeHint={handleRequestPracticeHint}
        onDismissPracticeHint={handleDismissPracticeHint}
      />
    </div>
  );
};

export default LabBuddy;
