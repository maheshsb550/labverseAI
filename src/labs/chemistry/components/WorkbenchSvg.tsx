import React, { useMemo, useRef, useState } from "react";
import {
  BEAKER_CAPACITY_ML,
  BURETTE_CAPACITY_ML,
  CYLINDER_CAPACITY_ML,
  PIPETTE_CAPACITY_ML,
  clamp,
  getFlaskLiquidColors,
} from "../engine/chemistryEngine";
import {
  getBuretteReadingMl,
  getCalculationState,
  useChemistryStore,
} from "../store/useChemistryStore";
import type { ApparatusId } from "../types";

interface DragSession {
  id: ApparatusId;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
  moved: boolean;
}

interface DropZone {
  id: string;
  label: string;
  x: number;
  y: number;
  r: number;
  accepts: ApparatusId[];
  isMistakeFor?: ApparatusId[];
}

const VIEW_W = 980;
const VIEW_H = 540;

const DROP_ZONES: DropZone[] = [
  {
    id: "stand-clamp",
    label: "Clamp Burette",
    x: 486,
    y: 190,
    r: 62,
    accepts: ["burette"],
  },
  {
    id: "burette-top",
    label: "Fill Burette",
    x: 486,
    y: 86,
    r: 62,
    accepts: ["naoh", "beaker-naoh", "hcl", "water"],
    isMistakeFor: ["hcl", "water"],
  },
  {
    id: "pipette-top",
    label: "Attach Filler",
    x: 816,
    y: 258,
    r: 56,
    accepts: ["pipette-filler"],
  },
  {
    id: "hcl-source",
    label: "Draw HCl",
    x: 100,
    y: 210,
    r: 86,
    accepts: ["pipette", "cylinder"],
    isMistakeFor: ["cylinder"],
  },
  {
    id: "hcl-beaker-zone",
    label: "Draw HCl (Beaker)",
    x: 92,
    y: 412,
    r: 62,
    accepts: ["pipette", "hcl"],
  },
  {
    id: "naoh-source",
    label: "NaOH Reagent",
    x: 206,
    y: 120,
    r: 58,
    accepts: ["pipette", "cylinder"],
    isMistakeFor: ["pipette", "cylinder"],
  },
  {
    id: "naoh-beaker-zone",
    label: "Pour NaOH Beaker",
    x: 192,
    y: 412,
    r: 58,
    accepts: ["naoh"],
  },
  {
    id: "white-tile",
    label: "Place Flask on Tile",
    x: 486,
    y: 432,
    r: 64,
    accepts: ["flask"],
  },
  {
    id: "flask-target",
    label: "Add to Conical Flask",
    x: 668,
    y: 410,
    r: 66,
    accepts: ["pipette", "indicator", "dropper", "water", "cylinder"],
    isMistakeFor: ["cylinder"],
  },
];

const POUR_ANCHORS: Record<ApparatusId, { x: number; y: number }> = {
  stand: { x: 486, y: 190 },
  burette: { x: 486, y: 58 },
  "burette-clamp": { x: 486, y: 190 },
  stopcock: { x: 486, y: 300 },
  flask: { x: 668, y: 348 },
  pipette: { x: 816, y: 295 },
  "pipette-filler": { x: 904, y: 400 },
  "beaker-hcl": { x: 92, y: 382 },
  "beaker-naoh": { x: 192, y: 382 },
  cylinder: { x: 274, y: 342 },
  dropper: { x: 728, y: 400 },
  tile: { x: 486, y: 446 },
  water: { x: 874, y: 92 },
  hcl: { x: 96, y: 92 },
  naoh: { x: 204, y: 92 },
  indicator: { x: 760, y: 100 },
};

export const WorkbenchSvg: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragSession | null>(null);

  const state = useChemistryStore();
  const calc = useMemo(() => getCalculationState(state), [state]);
  const flaskColors = useMemo(
    () => getFlaskLiquidColors(calc, state.localPinkPlume),
    [calc, state.localPinkPlume]
  );

  const buretteReadingMl = getBuretteReadingMl(state);
  const flaskPos = state.flaskOnTile ? { x: 486, y: 442 } : { x: 668, y: 446 };
  const burettePos = state.buretteMounted ? { x: 486, y: 46 } : { x: 352, y: 86 };

  // Dynamic drop zones (flask target follows flask position)
  const effectiveZones = useMemo(() => {
    return DROP_ZONES.map((z) => {
      if (z.id === "flask-target") {
        return { ...z, x: flaskPos.x, y: flaskPos.y - 42 };
      }
      return z;
    });
  }, [flaskPos.x, flaskPos.y]);

  const toSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW_W,
      y: ((clientY - rect.top) / rect.height) * VIEW_H,
    };
  };

  const handlePointerDown = (id: ApparatusId, e: React.PointerEvent) => {
    e.stopPropagation();
    const pt = toSvgCoords(e.clientX, e.clientY);
    state.selectComponent(id);
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setDrag({
      id,
      startX: pt.x,
      startY: pt.y,
      currX: pt.x,
      currY: pt.y,
      moved: false,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    const dist = Math.hypot(pt.x - drag.startX, pt.y - drag.startY);
    setDrag((prev) =>
      prev
        ? {
            ...prev,
            currX: pt.x,
            currY: pt.y,
            moved: prev.moved || dist > 8,
          }
        : null
    );
  };

  const resolveDrop = (dragged: ApparatusId, x: number, y: number) => {
    let bestZone: DropZone | null = null;
    let bestDist = Infinity;

    for (const zone of effectiveZones) {
      if (!zone.accepts.includes(dragged)) continue;
      const d = Math.hypot(x - zone.x, y - zone.y);
      if (d <= zone.r + 22 && d < bestDist) {
        bestDist = d;
        bestZone = zone;
      }
    }

    if (!bestZone) {
      // If dragging flask away from tile onto right workbench, remove from tile
      if (dragged === "flask" && state.flaskOnTile && x > 565) {
        state.removeFlaskFromTile();
      }
      return;
    }

    switch (bestZone.id) {
      case "stand-clamp":
        if (dragged === "burette") state.attachBuretteToStand();
        break;
      case "burette-top":
        if (
          dragged === "naoh" ||
          dragged === "beaker-naoh" ||
          dragged === "hcl" ||
          dragged === "water"
        ) {
          state.fillBuretteFrom(dragged);
        }
        break;
      case "pipette-top":
        if (dragged === "pipette-filler") state.attachPipetteFiller();
        break;
      case "hcl-source":
        if (dragged === "pipette") state.drawIntoPipette("hcl", 20);
        if (dragged === "cylinder") state.useCylinderAttempt("hcl", false);
        break;
      case "hcl-beaker-zone":
        if (dragged === "pipette") state.drawIntoPipette("beaker-hcl", 20);
        if (dragged === "hcl") state.pourBottleToBeaker("hcl");
        break;
      case "naoh-source":
        if (dragged === "pipette") state.drawIntoPipette("naoh", 20);
        if (dragged === "cylinder") state.useCylinderAttempt("naoh", false);
        break;
      case "naoh-beaker-zone":
        if (dragged === "naoh") state.pourBottleToBeaker("naoh");
        break;
      case "white-tile":
        if (dragged === "flask") state.placeFlaskOnTile();
        break;
      case "flask-target":
        if (dragged === "pipette") state.transferPipetteToFlask();
        if (dragged === "indicator" || dragged === "dropper")
          state.addIndicatorDrop(1);
        if (dragged === "water") state.rinseFlaskWithWater(5);
        if (dragged === "cylinder") state.useCylinderAttempt("hcl", true);
        break;
    }
  };

  const handlePointerUp = () => {
    if (!drag) return;
    if (drag.moved) {
      resolveDrop(drag.id, drag.currX, drag.currY);
    }
    setDrag(null);
  };

  const dragOffset = (id: ApparatusId) => {
    if (!drag || drag.id !== id || !drag.moved) return { dx: 0, dy: 0 };
    return {
      dx: drag.currX - drag.startX,
      dy: drag.currY - drag.startY,
    };
  };

  // Burette liquid geometry: 0 mL mark at y=28 (relative to burette top), 50 mL at y=228 -> 200px tall
  const buretteFillFrac = clamp(state.buretteVolumeMl / BURETTE_CAPACITY_ML, 0, 1);
  const buretteLiquidTopRelY = 28 + (1 - buretteFillFrac) * 200;

  // Flask liquid geometry (total max 250 mL, visually realistic filling up to ~110 mL conical section)
  const flaskTotalMl =
    state.flaskAcidVolumeMl +
    state.flaskNaohAddedMl +
    state.flaskWaterVolumeMl +
    state.flaskIndicatorDrops * 0.05;
  const flaskLiquidFrac = clamp(flaskTotalMl / 120, 0, 0.92);
  // Flask base at local y=0, shoulder at y=-78, neck top at y=-118
  const flaskLiquidHeight = flaskTotalMl > 0.05 ? 10 + flaskLiquidFrac * 58 : 0;
  const flaskLiquidY = -4 - flaskLiquidHeight;
  // Width of conical flask at liquid level (linear interpolation from base half-width 42 to shoulder 15)
  const flaskHalfWidthAtSurface =
    42 - clamp((flaskLiquidHeight / 68) * 26, 0, 26);

  // Swirl wave offset
  const swirlTiltDeg =
    state.swirlIntensity > 0.01
      ? Math.sin(state.swirlPhase) * 5.5 * state.swirlIntensity
      : 0;
  const swirlWaveAmp =
    state.swirlIntensity > 0.01 ? 4.2 * state.swirlIntensity : 0;
  const swirlShiftX =
    state.swirlIntensity > 0.01
      ? Math.cos(state.swirlPhase) * 4.5 * state.swirlIntensity
      : 0;

  // Stopcock handle rotation angle
  const stopcockAngle =
    state.stopcock === "closed"
      ? 90
      : state.stopcock === "dropwise"
      ? 36
      : state.stopcock === "slow"
      ? 16
      : 0;

  // Pour stream coordinates
  const pourPath = useMemo(() => {
    if (!state.activePour) return null;
    const fromAnchor = POUR_ANCHORS[state.activePour.from];
    const toAnchor =
      state.activePour.to === "flask"
        ? { x: flaskPos.x, y: flaskPos.y - 115 }
        : POUR_ANCHORS[state.activePour.to];
    if (!fromAnchor || !toAnchor) return null;
    const midX = (fromAnchor.x + toAnchor.x) / 2;
    const midY = Math.min(fromAnchor.y, toAnchor.y) - 34;
    return `M ${fromAnchor.x} ${fromAnchor.y} Q ${midX} ${midY} ${toAnchor.x} ${toAnchor.y}`;
  }, [state.activePour, flaskPos.x, flaskPos.y]);

  const isSelected = (id: ApparatusId) => state.selectedComponent === id;

  return (
    <div className="chem-workbench-canvas">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="chem-workbench-svg"
        role="img"
        aria-label="Interactive Virtual Chemistry Titration Workbench"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={() => state.selectComponent(null)}
      >
        <defs>
          {/* Lab wall & bench gradients */}
          <linearGradient id="chem-wall-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f1f5f9" />
            <stop offset="68%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>

          <pattern
            id="chem-wall-tiles"
            width="64"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <rect width="64" height="32" fill="none" />
            <path
              d="M 64 0 L 0 0 0 32"
              fill="none"
              stroke="#cbd5e1"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
          </pattern>

          <linearGradient id="chem-bench-top" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="12%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>

          <linearGradient id="chem-shelf-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="60%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>

          {/* Realistic Borosilicate Glass Cylindrical Shading */}
          <linearGradient id="chem-glass-cyl" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.42" />
            <stop offset="16%" stopColor="#ffffff" stopOpacity="0.65" />
            <stop offset="32%" stopColor="#e0f2fe" stopOpacity="0.12" />
            <stop offset="76%" stopColor="#bae6fd" stopOpacity="0.14" />
            <stop offset="90%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#64748b" stopOpacity="0.44" />
          </linearGradient>

          <linearGradient id="chem-amber-glass" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#78350f" stopOpacity="0.88" />
            <stop offset="18%" stopColor="#d97706" stopOpacity="0.78" />
            <stop offset="36%" stopColor="#92400e" stopOpacity="0.82" />
            <stop offset="82%" stopColor="#78350f" stopOpacity="0.88" />
            <stop offset="94%" stopColor="#f59e0b" stopOpacity="0.68" />
            <stop offset="100%" stopColor="#451a03" stopOpacity="0.92" />
          </linearGradient>

          <linearGradient id="chem-steel-rod" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="30%" stopColor="#f1f5f9" />
            <stop offset="62%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>

          <linearGradient id="chem-cast-iron" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="40%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>

          <linearGradient id="chem-rubber-bulb" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="55%" stopColor="#b91c1c" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>

          <linearGradient id="chem-aqueous-clear" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.45" />
            <stop offset="30%" stopColor="#e0f2fe" stopOpacity="0.34" />
            <stop offset="75%" stopColor="#bae6fd" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.46" />
          </linearGradient>

          <linearGradient id="chem-hcl-liquid" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#bfdbfe" stopOpacity="0.46" />
            <stop offset="40%" stopColor="#eff6ff" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.48" />
          </linearGradient>

          <linearGradient id="chem-naoh-liquid" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#a5f3fc" stopOpacity="0.48" />
            <stop offset="45%" stopColor="#ecfeff" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#67e8f9" stopOpacity="0.48" />
          </linearGradient>

          <radialGradient id="chem-pink-plume-grad" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={flaskColors.plumeFill} />
            <stop offset="65%" stopColor={flaskColors.plumeFill} stopOpacity="0.35" />
            <stop offset="100%" stopColor="rgba(236,72,153,0)" />
          </radialGradient>

          <filter id="chem-soft-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#0f172a" floodOpacity="0.28" />
          </filter>

          <filter id="chem-drag-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#2563eb" floodOpacity="0.35" />
          </filter>

          {/* Clip paths for glassware interiors */}
          <clipPath id="clip-conical-flask">
            <path d="M -11 -112 L -11 -84 L -44 -12 Q -46 -2 -34 -2 L 34 -2 Q 46 -2 44 -12 L 11 -84 L 11 -112 Z" />
          </clipPath>

          <clipPath id="clip-burette-tube">
            <rect x="-7.5" y="18" width="15" height="222" rx="1" />
          </clipPath>

          <clipPath id="clip-beaker">
            <path d="M -26 -58 L -24 -4 Q -24 0 -18 0 L 18 0 Q 24 0 24 -4 L 26 -58 Z" />
          </clipPath>

          <clipPath id="clip-cylinder">
            <rect x="-11" y="-96" width="22" height="92" rx="1" />
          </clipPath>

          <clipPath id="clip-pipette">
            <path d="M -2.6 -72 L -2.6 -32 Q -10 -14 -10 0 Q -10 14 -2.6 32 L -2.2 80 L 0 92 L 2.2 80 L 2.6 32 Q 10 14 10 0 Q 10 -14 2.6 -32 L 2.6 -72 Z" />
          </clipPath>
        </defs>

        {/* Laboratory Backsplash Wall */}
        <rect x="0" y="0" width={VIEW_W} height="432" fill="url(#chem-wall-bg)" />
        <rect x="0" y="0" width={VIEW_W} height="432" fill="url(#chem-wall-tiles)" />

        {/* Subtle Overhead Lab Lighting Wash */}
        <ellipse
          cx="490"
          cy="10"
          rx="420"
          ry="95"
          fill="#ffffff"
          fillOpacity="0.45"
        />

        {/* Upper Left & Right Reagent Shelves */}
        <g className="chem-shelf">
          {/* Left Reagent Shelf */}
          <rect
            x="32"
            y="148"
            width="242"
            height="12"
            rx="3"
            fill="url(#chem-shelf-grad)"
            stroke="#94a3b8"
            strokeWidth="1"
          />
          <path d="M 52 160 L 52 180 L 62 160 Z" fill="#64748b" />
          <path d="M 244 160 L 244 180 L 254 160 Z" fill="#64748b" />
          <text x="42" y="176" className="chem-shelf-label">
            STANDARD &amp; ANALYTE REAGENTS
          </text>

          {/* Right Reagent Shelf */}
          <rect
            x="704"
            y="148"
            width="244"
            height="12"
            rx="3"
            fill="url(#chem-shelf-grad)"
            stroke="#94a3b8"
            strokeWidth="1"
          />
          <path d="M 724 160 L 724 180 L 734 160 Z" fill="#64748b" />
          <path d="M 918 160 L 918 180 L 928 160 Z" fill="#64748b" />
          <text x="720" y="176" className="chem-shelf-label">
            INDICATOR &amp; DISTILLED WATER
          </text>
        </g>

        {/* Epoxy-Resin Laboratory Workbench Surface */}
        <path
          d="M 0 430 L 980 430 L 980 540 L 0 540 Z"
          fill="url(#chem-bench-top)"
        />
        <line
          x1="0"
          y1="431"
          x2={VIEW_W}
          y2="431"
          stroke="#475569"
          strokeWidth="2"
        />
        <line
          x1="0"
          y1="490"
          x2={VIEW_W}
          y2="490"
          stroke="#020617"
          strokeOpacity="0.6"
          strokeWidth="2"
        />

        {/* ============================================================
            RETORT STAND & BURETTE CLAMP (chem-stand, chem-burette-clamp)
           ============================================================ */}
        <g
          data-guide-id="chem-stand"
          className={`chem-apparatus ${isSelected("stand") ? "is-selected" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            state.selectComponent("stand");
          }}
        >
          {/* Contact shadow */}
          <ellipse cx="470" cy="472" rx="115" ry="12" fill="#020617" fillOpacity="0.5" />
          {/* Heavy cast-iron base */}
          <path
            d="M 366 452 L 568 452 L 578 468 L 356 468 Z"
            fill="url(#chem-cast-iron)"
            stroke="#475569"
            strokeWidth="1.2"
          />
          <rect
            x="356"
            y="468"
            width="222"
            height="7"
            rx="2"
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="1"
          />
          {/* Rod socket */}
          <rect
            x="390"
            y="442"
            width="24"
            height="14"
            rx="3"
            fill="#334155"
            stroke="#64748b"
            strokeWidth="1"
          />
          {/* Vertical stainless-steel rod */}
          <rect
            x="397"
            y="34"
            width="10"
            height="412"
            rx="4"
            fill="url(#chem-steel-rod)"
            stroke="#475569"
            strokeWidth="0.8"
          />
          <ellipse cx="402" cy="34" rx="5" ry="2.2" fill="#e2e8f0" />
        </g>

        {/* Burette Clamp */}
        <g
          data-guide-id="chem-burette-clamp"
          className={`chem-apparatus ${isSelected("burette-clamp") ? "is-selected" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            state.selectComponent("burette-clamp");
          }}
        >
          {/* Bosshead block */}
          <rect
            x="391"
            y="178"
            width="22"
            height="24"
            rx="3"
            fill="#334155"
            stroke="#94a3b8"
            strokeWidth="1"
          />
          {/* Thumbscrew */}
          <line x1="376" y1="190" x2="391" y2="190" stroke="#cbd5e1" strokeWidth="3.5" />
          <rect x="369" y="182" width="7" height="16" rx="2" fill="#64748b" stroke="#e2e8f0" strokeWidth="0.8" />
          {/* Horizontal clamp arm */}
          <rect
            x="413"
            y="186.5"
            width="62"
            height="7"
            rx="2"
            fill="url(#chem-steel-rod)"
            stroke="#475569"
            strokeWidth="0.8"
          />
          {/* Dual rubber-padded jaws */}
          <path
            d="M 473 185 C 478 176, 495 176, 498 184"
            fill="none"
            stroke="#1e293b"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M 473 195 C 478 204, 495 204, 498 196"
            fill="none"
            stroke="#1e293b"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="475" cy="190" r="4.5" fill="#94a3b8" stroke="#334155" strokeWidth="1" />
        </g>

        {/* ============================================================
            WHITE PORCELAIN TILE (chem-tile)
           ============================================================ */}
        <g
          data-guide-id="chem-tile"
          className={`chem-apparatus ${isSelected("tile") ? "is-selected" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            state.selectComponent("tile");
          }}
        >
          <path
            d="M 432 444 L 540 444 L 548 456 L 424 456 Z"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="1.2"
          />
          <rect
            x="424"
            y="456"
            width="124"
            height="4"
            rx="1"
            fill="#cbd5e1"
          />
          <text x="486" y="453" textAnchor="middle" className="chem-micro-tag" fill="#64748b">
            WHITE TILE
          </text>
          {/* Show wasted NaOH puddle if student dripped without flask on tile */}
          {state.wastedNaohMl > 0.01 && (
            <ellipse
              cx="486"
              cy="449"
              rx={clamp(6 + state.wastedNaohMl * 3, 6, 30)}
              ry={clamp(2 + state.wastedNaohMl * 0.8, 2, 5)}
              fill="#38bdf8"
              fillOpacity="0.4"
            />
          )}
        </g>

        {/* ============================================================
            STORAGE RACK FOR UNMOUNTED BURETTE
           ============================================================ */}
        {!state.buretteMounted && (
          <g opacity="0.88">
            <rect x="336" y="446" width="32" height="10" rx="2" fill="#475569" />
            <text x="352" y="472" textAnchor="middle" className="chem-bench-tag">
              50 mL Burette
            </text>
          </g>
        )}

        {/* ============================================================
            REAGENT BOTTLE: UNKNOWN HCl (chem-hcl)
           ============================================================ */}
        {(() => {
          const { dx, dy } = dragOffset("hcl");
          const fillFrac = clamp(state.hclBottleVolumeMl / 250, 0, 1);
          const liqH = fillFrac * 62;
          return (
            <g
              data-guide-id="chem-hcl"
              transform={`translate(${96 + dx}, ${148 + dy})`}
              className={`chem-draggable ${isSelected("hcl") ? "is-selected" : ""}`}
              filter={drag?.id === "hcl" ? "url(#chem-drag-glow)" : "url(#chem-soft-shadow)"}
              onPointerDown={(e) => handlePointerDown("hcl", e)}
            >
              {/* Stopper */}
              <rect x="-11" y="-102" width="22" height="11" rx="2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
              <rect x="-7" y="-91" width="14" height="10" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
              {/* Bottle silhouette */}
              <path
                d="M -9 -82 L -9 -72 Q -28 -64 -28 -48 L -28 -4 Q -28 0 -22 0 L 22 0 Q 28 0 28 -4 L 28 -48 Q 28 -64 9 -72 L 9 -82 Z"
                fill="url(#chem-glass-cyl)"
                stroke="#64748b"
                strokeWidth="1.2"
              />
              {/* Liquid inside */}
              {liqH > 1 && (
                <rect
                  x="-25.5"
                  y={-2 - liqH}
                  width="51"
                  height={liqH}
                  rx="2"
                  fill="url(#chem-hcl-liquid)"
                />
              )}
              {/* Label */}
              <rect x="-24" y="-51" width="48" height="41" rx="2" fill="#ffffff" fillOpacity="0.96" stroke="#cbd5e1" strokeWidth="0.8" />
              <rect x="-24" y="-51" width="48" height="7" rx="1" fill="#dc2626" />
              <text x="0" y="-33" textAnchor="middle" className="chem-bottle-formula">
                HCl (aq)
              </text>
              <text x="0" y="-22" textAnchor="middle" className="chem-bottle-sub">
                Unknown M
              </text>
              <text x="0" y="-12.5" textAnchor="middle" className="chem-bottle-vol">
                {state.hclBottleVolumeMl.toFixed(0)} mL
              </text>
              {/* Glass highlight */}
              <line x1="-19" y1="-56" x2="-19" y2="-6" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="2.4" strokeLinecap="round" />
            </g>
          );
        })()}

        {/* ============================================================
            REAGENT BOTTLE: STANDARD 0.10 M NaOH (chem-naoh)
           ============================================================ */}
        {(() => {
          const { dx, dy } = dragOffset("naoh");
          const fillFrac = clamp(state.naohBottleVolumeMl / 250, 0, 1);
          const liqH = fillFrac * 62;
          return (
            <g
              data-guide-id="chem-naoh"
              transform={`translate(${204 + dx}, ${148 + dy})`}
              className={`chem-draggable ${isSelected("naoh") ? "is-selected" : ""}`}
              filter={drag?.id === "naoh" ? "url(#chem-drag-glow)" : "url(#chem-soft-shadow)"}
              onPointerDown={(e) => handlePointerDown("naoh", e)}
            >
              {/* Screw cap */}
              <rect x="-12" y="-100" width="24" height="14" rx="2" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1" />
              <line x1="-12" y1="-93" x2="12" y2="-93" stroke="#93c5fd" strokeOpacity="0.5" strokeWidth="1" />
              {/* Bottle silhouette */}
              <path
                d="M -10 -86 L -10 -72 Q -28 -64 -28 -48 L -28 -4 Q -28 0 -22 0 L 22 0 Q 28 0 28 -4 L 28 -48 Q 28 -64 10 -72 L 10 -86 Z"
                fill="url(#chem-glass-cyl)"
                stroke="#64748b"
                strokeWidth="1.2"
              />
              {/* Liquid inside */}
              {liqH > 1 && (
                <rect
                  x="-25.5"
                  y={-2 - liqH}
                  width="51"
                  height={liqH}
                  rx="2"
                  fill="url(#chem-naoh-liquid)"
                />
              )}
              {/* Label */}
              <rect x="-24" y="-51" width="48" height="41" rx="2" fill="#ffffff" fillOpacity="0.96" stroke="#cbd5e1" strokeWidth="0.8" />
              <rect x="-24" y="-51" width="48" height="7" rx="1" fill="#2563eb" />
              <text x="0" y="-33" textAnchor="middle" className="chem-bottle-formula">
                NaOH
              </text>
              <text x="0" y="-22" textAnchor="middle" className="chem-bottle-sub">
                Std. 0.10 M
              </text>
              <text x="0" y="-12.5" textAnchor="middle" className="chem-bottle-vol">
                {state.naohBottleVolumeMl.toFixed(0)} mL
              </text>
              <line x1="-19" y1="-56" x2="-19" y2="-6" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="2.4" strokeLinecap="round" />
            </g>
          );
        })()}

        {/* ============================================================
            PHENOLPHTHALEIN INDICATOR BOTTLE (chem-indicator)
           ============================================================ */}
        {(() => {
          const { dx, dy } = dragOffset("indicator");
          return (
            <g
              data-guide-id="chem-indicator"
              transform={`translate(${762 + dx}, ${148 + dy})`}
              className={`chem-draggable ${isSelected("indicator") ? "is-selected" : ""}`}
              filter={drag?.id === "indicator" ? "url(#chem-drag-glow)" : "url(#chem-soft-shadow)"}
              onPointerDown={(e) => handlePointerDown("indicator", e)}
            >
              {/* Rubber bulb dropper cap */}
              <path
                d="M -6 -92 Q -7 -105 0 -105 Q 7 -105 6 -92 Z"
                fill="#1e293b"
                stroke="#0f172a"
                strokeWidth="0.8"
              />
              <rect x="-10" y="-92" width="20" height="10" rx="1.5" fill="#334155" />
              {/* Amber glass body */}
              <path
                d="M -8 -82 L -8 -72 Q -22 -64 -22 -52 L -22 -4 Q -22 0 -17 0 L 17 0 Q 22 0 22 -4 L 22 -52 Q 22 -64 8 -72 L 8 -82 Z"
                fill="url(#chem-amber-glass)"
                stroke="#451a03"
                strokeWidth="1.1"
              />
              {/* Label */}
              <rect x="-21" y="-51" width="42" height="41" rx="2" fill="#fffbeb" fillOpacity="0.96" stroke="#fde68a" strokeWidth="0.8" />
              <rect x="-21" y="-51" width="42" height="6" rx="1" fill="#db2777" />
              <text x="0" y="-34.5" textAnchor="middle" className="chem-bottle-ind">
                Phenol-
              </text>
              <text x="0" y="-24" textAnchor="middle" className="chem-bottle-ind">
                phthalein
              </text>
              <text x="0" y="-13.5" textAnchor="middle" className="chem-bottle-vol">
                pH 8.2–10
              </text>
              <line x1="-14" y1="-58" x2="-14" y2="-8" stroke="#fef3c7" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
            </g>
          );
        })()}

        {/* ============================================================
            DISTILLED WATER WASH BOTTLE (chem-water)
           ============================================================ */}
        {(() => {
          const { dx, dy } = dragOffset("water");
          const fillFrac = clamp(state.waterBottleVolumeMl / 200, 0, 1);
          const liqH = fillFrac * 56;
          return (
            <g
              data-guide-id="chem-water"
              transform={`translate(${876 + dx}, ${148 + dy})`}
              className={`chem-draggable ${isSelected("water") ? "is-selected" : ""}`}
              filter={drag?.id === "water" ? "url(#chem-drag-glow)" : "url(#chem-soft-shadow)"}
              onPointerDown={(e) => handlePointerDown("water", e)}
            >
              {/* Curved squeeze nozzle */}
              <path
                d="M 0 -88 L 0 -106 Q 0 -116 -14 -112 L -28 -105"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d="M 0 -88 L 0 -106 Q 0 -116 -14 -112 L -28 -105"
                fill="none"
                stroke="#94a3b8"
                strokeWidth="1"
                strokeLinecap="round"
              />
              {/* Blue collar cap */}
              <rect x="-12" y="-88" width="24" height="11" rx="2" fill="#0284c7" stroke="#0369a1" strokeWidth="1" />
              {/* LDPE translucent body */}
              <path
                d="M -10 -77 Q -24 -70 -24 -56 L -24 -4 Q -24 0 -18 0 L 18 0 Q 24 0 24 -4 L 24 -56 Q 24 -70 10 -77 Z"
                fill="#f8fafc"
                fillOpacity="0.82"
                stroke="#94a3b8"
                strokeWidth="1.2"
              />
              {liqH > 1 && (
                <rect x="-21.5" y={-2 - liqH} width="43" height={liqH} rx="2" fill="#bae6fd" fillOpacity="0.55" />
              )}
              <rect x="-20" y="-44" width="40" height="30" rx="2" fill="#ffffff" fillOpacity="0.92" stroke="#bae6fd" strokeWidth="0.9" />
              <text x="0" y="-31" textAnchor="middle" className="chem-bottle-formula" fill="#0369a1">
                H₂O
              </text>
              <text x="0" y="-20" textAnchor="middle" className="chem-bottle-sub">
                Distilled
              </text>
            </g>
          );
        })()}

        {/* ============================================================
            LEFT BENCH: HCl BEAKER, NaOH BEAKER, MEASURING CYLINDER
           ============================================================ */}
        {/* HCl Beaker (chem-beaker-hcl) */}
        {(() => {
          const { dx, dy } = dragOffset("beaker-hcl");
          const fillH = clamp((state.beakerHclVolumeMl / BEAKER_CAPACITY_ML) * 52, 0, 52);
          return (
            <g
              data-guide-id="chem-beaker-hcl"
              transform={`translate(${92 + dx}, ${456 + dy})`}
              className={`chem-draggable ${isSelected("beaker-hcl") ? "is-selected" : ""}`}
              filter={drag?.id === "beaker-hcl" ? "url(#chem-drag-glow)" : "url(#chem-soft-shadow)"}
              onPointerDown={(e) => handlePointerDown("beaker-hcl", e)}
            >
              <ellipse cx="0" cy="2" rx="28" ry="5" fill="#020617" fillOpacity="0.45" />
              {/* Liquid clipped */}
              <g clipPath="url(#clip-beaker)">
                {fillH > 0.5 && (
                  <>
                    <rect x="-28" y={-fillH} width="56" height={fillH + 2} fill="url(#chem-hcl-liquid)" />
                    <ellipse cx="0" cy={-fillH} rx="24" ry="3" fill="#dbeafe" fillOpacity="0.7" />
                  </>
                )}
              </g>
              {/* Beaker glass */}
              <path
                d="M -29 -62 L -26 -58 L -24 -4 Q -24 0 -18 0 L 18 0 Q 24 0 24 -4 L 26 -58 L 28 -60"
                fill="url(#chem-glass-cyl)"
                stroke="#94a3b8"
                strokeWidth="1.3"
              />
              <ellipse cx="0" cy="-60" rx="26" ry="3.5" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
              {/* Graduation marks */}
              {[20, 40, 60, 80].map((v) => {
                const gy = -(v / 100) * 52;
                return (
                  <g key={v}>
                    <line x1="-18" y1={gy} x2="-10" y2={gy} stroke="#64748b" strokeWidth="0.9" />
                    <text x="-8" y={gy + 2.5} className="chem-grad-tiny">
                      {v}
                    </text>
                  </g>
                );
              })}
              <line x1="16" y1="-54" x2="16" y2="-6" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="2.2" strokeLinecap="round" />
              <text x="0" y="16" textAnchor="middle" className="chem-bench-tag">
                HCl Beaker ({state.beakerHclVolumeMl.toFixed(0)} mL)
              </text>
            </g>
          );
        })()}

        {/* NaOH Beaker (chem-beaker-naoh) */}
        {(() => {
          const { dx, dy } = dragOffset("beaker-naoh");
          const fillH = clamp((state.beakerNaohVolumeMl / BEAKER_CAPACITY_ML) * 52, 0, 52);
          return (
            <g
              data-guide-id="chem-beaker-naoh"
              transform={`translate(${192 + dx}, ${456 + dy})`}
              className={`chem-draggable ${isSelected("beaker-naoh") ? "is-selected" : ""}`}
              filter={drag?.id === "beaker-naoh" ? "url(#chem-drag-glow)" : "url(#chem-soft-shadow)"}
              onPointerDown={(e) => handlePointerDown("beaker-naoh", e)}
            >
              <ellipse cx="0" cy="2" rx="28" ry="5" fill="#020617" fillOpacity="0.45" />
              <g clipPath="url(#clip-beaker)">
                {fillH > 0.5 && (
                  <>
                    <rect x="-28" y={-fillH} width="56" height={fillH + 2} fill="url(#chem-naoh-liquid)" />
                    <ellipse cx="0" cy={-fillH} rx="24" ry="3" fill="#cffafe" fillOpacity="0.72" />
                  </>
                )}
              </g>
              <path
                d="M -29 -62 L -26 -58 L -24 -4 Q -24 0 -18 0 L 18 0 Q 24 0 24 -4 L 26 -58 L 28 -60"
                fill="url(#chem-glass-cyl)"
                stroke="#94a3b8"
                strokeWidth="1.3"
              />
              <ellipse cx="0" cy="-60" rx="26" ry="3.5" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
              {[20, 40, 60, 80].map((v) => {
                const gy = -(v / 100) * 52;
                return (
                  <g key={v}>
                    <line x1="-18" y1={gy} x2="-10" y2={gy} stroke="#64748b" strokeWidth="0.9" />
                    <text x="-8" y={gy + 2.5} className="chem-grad-tiny">
                      {v}
                    </text>
                  </g>
                );
              })}
              <line x1="16" y1="-54" x2="16" y2="-6" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="2.2" strokeLinecap="round" />
              <text x="0" y="16" textAnchor="middle" className="chem-bench-tag">
                NaOH Beaker ({state.beakerNaohVolumeMl.toFixed(0)} mL)
              </text>
            </g>
          );
        })()}

        {/* 50 mL Measuring Cylinder (chem-cylinder) */}
        {(() => {
          const { dx, dy } = dragOffset("cylinder");
          const fillH = clamp((state.cylinderVolumeMl / CYLINDER_CAPACITY_ML) * 86, 0, 86);
          return (
            <g
              data-guide-id="chem-cylinder"
              transform={`translate(${274 + dx}, ${456 + dy})`}
              className={`chem-draggable ${isSelected("cylinder") ? "is-selected" : ""}`}
              filter={drag?.id === "cylinder" ? "url(#chem-drag-glow)" : "url(#chem-soft-shadow)"}
              onPointerDown={(e) => handlePointerDown("cylinder", e)}
            >
              <ellipse cx="0" cy="2" rx="20" ry="4" fill="#020617" fillOpacity="0.45" />
              {/* Hexagonal foot */}
              <path d="M -20 0 L -15 -6 L 15 -6 L 20 0 Z" fill="#cbd5e1" fillOpacity="0.85" stroke="#94a3b8" strokeWidth="1" />
              {/* Liquid inside */}
              <g clipPath="url(#clip-cylinder)">
                {fillH > 0.5 && (
                  <>
                    <rect x="-12" y={-5 - fillH} width="24" height={fillH + 2} fill="url(#chem-hcl-liquid)" />
                    <path
                      d={`M -11 ${-5 - fillH} Q 0 ${-2 - fillH} 11 ${-5 - fillH}`}
                      fill="none"
                      stroke="#60a5fa"
                      strokeWidth="1.2"
                    />
                  </>
                )}
              </g>
              {/* Cylinder body */}
              <path
                d="M -14 -100 L -11 -96 L -11 -5 L 11 -5 L 11 -96 L 12 -98"
                fill="url(#chem-glass-cyl)"
                stroke="#94a3b8"
                strokeWidth="1.2"
              />
              {[10, 20, 30, 40, 50].map((v) => {
                const gy = -5 - (v / 50) * 84;
                return (
                  <g key={v}>
                    <line x1="-10" y1={gy} x2="-3" y2={gy} stroke="#475569" strokeWidth="0.9" />
                    <text x="-1" y={gy + 2.5} className="chem-grad-tiny">
                      {v}
                    </text>
                  </g>
                );
              })}
              <line x1="6" y1="-92" x2="6" y2="-10" stroke="#ffffff" strokeOpacity="0.58" strokeWidth="1.8" strokeLinecap="round" />
              <text x="0" y="16" textAnchor="middle" className="chem-bench-tag">
                50 mL Cylinder
              </text>
            </g>
          );
        })()}

        {/* ============================================================
            50 mL BOROSILICATE BURETTE & STOPCOCK (chem-burette, chem-stopcock)
           ============================================================ */}
        {(() => {
          const { dx, dy } = dragOffset("burette");
          const bx = burettePos.x + dx;
          const by = burettePos.y + dy;
          return (
            <g
              data-guide-id="chem-burette"
              transform={`translate(${bx}, ${by})`}
              className={`chem-draggable ${isSelected("burette") ? "is-selected" : ""}`}
              filter={drag?.id === "burette" ? "url(#chem-drag-glow)" : undefined}
              onPointerDown={(e) => handlePointerDown("burette", e)}
            >
              {/* Liquid column inside burette (clipped) */}
              <g clipPath="url(#clip-burette-tube)">
                {state.buretteVolumeMl > 0.01 && (
                  <>
                    <rect
                      x="-8"
                      y={buretteLiquidTopRelY}
                      width="16"
                      height={240 - buretteLiquidTopRelY}
                      fill="url(#chem-naoh-liquid)"
                    />
                    {/* Realistic concave meniscus */}
                    <path
                      d={`M -7.5 ${buretteLiquidTopRelY - 1.5} Q 0 ${buretteLiquidTopRelY + 3.2} 7.5 ${buretteLiquidTopRelY - 1.5}`}
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="1.5"
                    />
                  </>
                )}
              </g>

              {/* Upper flared rim */}
              <path
                d="M -11 0 L -8 10 L -8 242 L -3 252 L -3 272 L -1.5 284 L 1.5 284 L 3 272 L 3 252 L 8 242 L 8 10 L 11 0"
                fill="url(#chem-glass-cyl)"
                stroke="#64748b"
                strokeWidth="1.2"
              />
              <ellipse cx="0" cy="0" rx="11" ry="2.2" fill="#e2e8f0" fillOpacity="0.6" stroke="#94a3b8" strokeWidth="1" />

              {/* Accurate 0..50 mL graduation marks (every 1 mL minor, 5 mL medium, 10 mL numbered) */}
              {Array.from({ length: 51 }, (_, ml) => {
                const gy = 28 + ml * 4;
                const isMajor = ml % 10 === 0;
                const isMid = ml % 5 === 0 && !isMajor;
                const tickLen = isMajor ? 8 : isMid ? 6 : 3.5;
                return (
                  <g key={ml}>
                    <line
                      x1="-7.5"
                      y1={gy}
                      x2={-7.5 + tickLen}
                      y2={gy}
                      stroke={isMajor ? "#0f172a" : "#475569"}
                      strokeWidth={isMajor ? "1.1" : "0.65"}
                    />
                    {isMajor && (
                      <text x="10.5" y={gy + 3} className="chem-burette-num">
                        {ml}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Specular vertical glass highlight */}
              <line x1="-4.8" y1="12" x2="-4.8" y2="240" stroke="#ffffff" strokeOpacity="0.72" strokeWidth="1.6" strokeLinecap="round" />

              {/* Live reading badge near meniscus when mounted & filled */}
              {state.buretteMounted && state.buretteFilledOnce && (
                <g transform={`translate(-56, ${buretteLiquidTopRelY})`}>
                  <rect x="-20" y="-9" width="54" height="18" rx="4" fill="#0f172a" fillOpacity="0.88" />
                  <text x="7" y="3.5" textAnchor="middle" className="chem-reading-pill">
                    {buretteReadingMl.toFixed(2)} mL
                  </text>
                  <line x1="34" y1="0" x2="48" y2="0" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="2 2" />
                </g>
              )}

              {/* Stopcock Valve Assembly (chem-stopcock) */}
              <g
                data-guide-id="chem-stopcock"
                transform="translate(0, 254)"
                className={`chem-stopcock-group ${isSelected("stopcock") ? "is-selected" : ""}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  state.cycleStopcock();
                }}
              >
                <title>Click to cycle stopcock: Closed → Dropwise → Slow → Fast</title>
                {/* Glass stopcock barrel */}
                <rect x="-9" y="-5" width="18" height="10" rx="2" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" />
                {/* Rotating PTFE plug handle */}
                <g transform={`rotate(${stopcockAngle})`}>
                  <rect x="-3.2" y="-14" width="6.4" height="28" rx="3" fill="#2563eb" stroke="#1e40af" strokeWidth="1" />
                  <circle cx="0" cy="0" r="4.5" fill="#f8fafc" stroke="#1e40af" strokeWidth="1.2" />
                  <line x1="0" y1="-10" x2="0" y2="10" stroke="#93c5fd" strokeWidth="1.2" />
                </g>
              </g>

              {/* Unmounted burette label sits on the dark bench under the rack */}
            </g>
          );
        })()}

        {/* ============================================================
            CONTINUOUS STREAM & FALLING DROPS FROM BURETTE JET TIP
           ============================================================ */}
        {state.buretteMounted && state.buretteVolumeMl > 0 && (
          <g className="chem-liquid-flow" pointerEvents="none">
            {/* Laminar continuous stream for Slow / Fast flow */}
            {(state.stopcock === "slow" || state.stopcock === "fast") && (
              <>
                <line
                  x1="486"
                  y1="330"
                  x2="486"
                  y2={state.flaskOnTile ? flaskPos.y + flaskLiquidY : 448}
                  stroke="#38bdf8"
                  strokeOpacity="0.72"
                  strokeWidth={state.stopcock === "fast" ? 3.2 : 1.9}
                  strokeLinecap="round"
                  className="chem-stream-anim"
                />
                {state.flaskOnTile && (
                  <ellipse
                    cx="486"
                    cy={flaskPos.y + flaskLiquidY}
                    rx="7"
                    ry="2.2"
                    fill="none"
                    stroke="#ec4899"
                    strokeOpacity={state.flaskIndicatorDrops > 0 ? 0.6 : 0.25}
                    strokeWidth="1.2"
                    className="chem-ripple"
                  />
                )}
              </>
            )}

            {/* Individual falling teardrops */}
            {state.fallingDrops.map((drop) => {
              const startY = drop.isIndicator ? flaskPos.y - 146 : 330;
              const endY =
                drop.isIndicator || state.flaskOnTile
                  ? flaskPos.y + flaskLiquidY
                  : 448;
              const targetX = drop.isIndicator ? flaskPos.x : 486;
              // Parabolic gravity ease
              const eased = drop.progress * drop.progress;
              const cy = startY + (endY - startY) * eased;
              return (
                <path
                  key={drop.id}
                  d={`M ${targetX} ${cy - 6} C ${targetX + 3.5} ${cy}, ${targetX + 3.2} ${cy + 5}, ${targetX} ${cy + 5} C ${targetX - 3.2} ${cy + 5}, ${targetX - 3.5} ${cy}, ${targetX} ${cy - 6} Z`}
                  fill={drop.isIndicator ? "#f472b6" : "#38bdf8"}
                  fillOpacity="0.88"
                />
              );
            })}
          </g>
        )}

        {/* ============================================================
            CONICAL (ERLENMEYER) FLASK (chem-flask)
           ============================================================ */}
        {(() => {
          const { dx, dy } = dragOffset("flask");
          const fx = flaskPos.x + dx + swirlShiftX;
          const fy = flaskPos.y + dy;
          return (
            <g
              data-guide-id="chem-flask"
              transform={`translate(${fx}, ${fy}) rotate(${swirlTiltDeg}, 0, -45)`}
              className={`chem-draggable ${isSelected("flask") ? "is-selected" : ""}`}
              filter={drag?.id === "flask" ? "url(#chem-drag-glow)" : "url(#chem-soft-shadow)"}
              onPointerDown={(e) => handlePointerDown("flask", e)}
            >
              {/* Soft base shadow */}
              <ellipse cx="0" cy="3" rx="44" ry="7" fill="#020617" fillOpacity="0.38" />

              {/* Liquid Body Clipped Inside Exact Conical Profile */}
              <g clipPath="url(#clip-conical-flask)">
                {flaskLiquidHeight > 1 && (
                  <>
                    {/* Dynamic wavy liquid polygon */}
                    <path
                      d={`M -50 ${flaskLiquidY} Q -20 ${flaskLiquidY - swirlWaveAmp}, 0 ${flaskLiquidY} Q 20 ${flaskLiquidY + swirlWaveAmp}, 50 ${flaskLiquidY} L 50 10 L -50 10 Z`}
                      fill={flaskColors.bodyFill}
                    />
                    {/* Liquid meniscus surface ellipse */}
                    <ellipse
                      cx="0"
                      cy={flaskLiquidY}
                      rx={flaskHalfWidthAtSurface}
                      ry="4.2"
                      fill={flaskColors.surfaceFill}
                      stroke="#ffffff"
                      strokeOpacity="0.55"
                      strokeWidth="0.9"
                    />
                    {/* Temporary localized pink mixing streak/plume (before swirling!) */}
                    {state.localPinkPlume > 0.02 && state.flaskIndicatorDrops > 0 && (
                      <ellipse
                        cx={Math.sin(state.swirlPhase * 1.5) * 8}
                        cy={flaskLiquidY + Math.min(18, flaskLiquidHeight * 0.45)}
                        rx={14 + state.localPinkPlume * 14}
                        ry={8 + state.localPinkPlume * 10}
                        fill="url(#chem-pink-plume-grad)"
                      />
                    )}
                  </>
                )}
              </g>

              {/* Borosilicate Erlenmeyer Flask Glass Wall */}
              <path
                d="M -14 -116 L -12 -112 L -12 -83 L -45 -12 Q -48 -1 -34 -1 L 34 -1 Q 48 -1 45 -12 L 12 -83 L 12 -112 L 14 -116"
                fill="url(#chem-glass-cyl)"
                stroke="#64748b"
                strokeWidth="1.4"
              />
              {/* Rolled glass rim */}
              <ellipse cx="0" cy="-115" rx="14" ry="2.8" fill="#f8fafc" fillOpacity="0.55" stroke="#94a3b8" strokeWidth="1.2" />

              {/* Volume graduation marks */}
              {[
                { label: "50", y: -22, x: -28 },
                { label: "100", y: -40, x: -22 },
                { label: "150", y: -58, x: -16 },
              ].map((m) => (
                <g key={m.label}>
                  <line x1={m.x} y1={m.y} x2={m.x + 8} y2={m.y} stroke="#475569" strokeOpacity="0.7" strokeWidth="0.9" />
                  <text x={m.x + 10} y={m.y + 2.5} className="chem-grad-tiny">
                    {m.label}
                  </text>
                </g>
              ))}

              {/* Curved glass specular reflection */}
              <path
                d="M -9 -108 L -9 -82 L -36 -14"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.72"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M 10 -80 L 35 -16"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.35"
                strokeWidth="1.8"
                strokeLinecap="round"
              />

              {/* Label under flask */}
              {!state.flaskOnTile && (
                <text x="0" y="18" textAnchor="middle" className="chem-bench-tag">
                  Conical Flask ({flaskTotalMl.toFixed(1)} mL)
                </text>
              )}
            </g>
          );
        })()}

        {/* ============================================================
            RIGHT BENCH: INDICATOR DROPPER, 20 mL PIPETTE & PIPETTE FILLER
           ============================================================ */}
        {/* Glass Indicator Dropper (chem-dropper) */}
        {(() => {
          const { dx, dy } = dragOffset("dropper");
          return (
            <g
              data-guide-id="chem-dropper"
              transform={`translate(${728 + dx}, ${430 + dy})`}
              className={`chem-draggable ${isSelected("dropper") ? "is-selected" : ""}`}
              filter={drag?.id === "dropper" ? "url(#chem-drag-glow)" : "url(#chem-soft-shadow)"}
              onPointerDown={(e) => handlePointerDown("dropper", e)}
            >
              <path d="M -5 -48 Q -6 -62 0 -62 Q 6 -62 5 -48 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="0.9" />
              <rect x="-6.5" y="-48" width="13" height="5" rx="1" fill="#475569" />
              <path d="M -3.5 -43 L -3.5 -10 L -1 12 L 1 12 L 3.5 -10 L 3.5 -43 Z" fill="url(#chem-glass-cyl)" stroke="#64748b" strokeWidth="1" />
              <path d="M -2.5 -20 L -1 10 L 1 10 L 2.5 -20 Z" fill="#f9a8d4" fillOpacity="0.65" />
              <text x="0" y="34" textAnchor="middle" className="chem-bench-tag">
                Dropper
              </text>
            </g>
          );
        })()}

        {/* 20.00 mL Volumetric Pipette (chem-pipette) */}
        {(() => {
          const { dx, dy } = dragOffset("pipette");
          const pipFillFrac = clamp(state.pipetteVolumeMl / PIPETTE_CAPACITY_ML, 0, 1);
          const pipLiquidY = 90 - pipFillFrac * 144;
          return (
            <g
              data-guide-id="chem-pipette"
              transform={`translate(${816 + dx}, ${346 + dy})`}
              className={`chem-draggable ${isSelected("pipette") ? "is-selected" : ""}`}
              filter={drag?.id === "pipette" ? "url(#chem-drag-glow)" : "url(#chem-soft-shadow)"}
              onPointerDown={(e) => handlePointerDown("pipette", e)}
            >
              {/* Stand holder clip when resting */}
              {!drag && (
                <rect x="-12" y="96" width="24" height="8" rx="2" fill="#334155" />
              )}

              {/* Attached Pipette Filler Bulb */}
              {state.pipetteFillerAttached && (
                <g transform="translate(0, -86)">
                  <ellipse cx="0" cy="-16" rx="15" ry="18" fill="url(#chem-rubber-bulb)" stroke="#7f1d1d" strokeWidth="1" />
                  <rect x="-4" y="-38" width="8" height="8" rx="2" fill="#b91c1c" />
                  <rect x="-5" y="1" width="10" height="14" rx="2" fill="#991b1b" />
                  <circle cx="14" cy="4" r="4" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="0.8" />
                  <text x="0" y="-13" textAnchor="middle" className="chem-micro-tag" fill="#fee2e2">
                    S
                  </text>
                </g>
              )}

              {/* Clipped liquid inside pipette bulb & stem */}
              <g clipPath="url(#clip-pipette)">
                {state.pipetteVolumeMl > 0.05 && (
                  <>
                    <rect
                      x="-12"
                      y={pipLiquidY}
                      width="24"
                      height={100 - pipLiquidY}
                      fill="url(#chem-hcl-liquid)"
                    />
                    <path
                      d={`M -6 ${pipLiquidY} Q 0 ${pipLiquidY + 2.5} 6 ${pipLiquidY}`}
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="1.2"
                    />
                  </>
                )}
              </g>

              {/* Volumetric pipette glass body */}
              <path
                d="M -3 -74 L -3 -32 Q -11 -14 -11 0 Q -11 14 -3 32 L -2.5 80 L 0 94 L 2.5 80 L 3 32 Q 11 14 11 0 Q 11 -14 3 -32 L 3 -74 Z"
                fill="url(#chem-glass-cyl)"
                stroke="#64748b"
                strokeWidth="1.15"
              />
              {/* Etched 20.00 mL calibration ring */}
              <line x1="-4.5" y1="-54" x2="4.5" y2="-54" stroke="#1d4ed8" strokeWidth="1.4" />
              <text x="8" y="-51" className="chem-grad-tiny" fill="#1d4ed8">
                20 mL
              </text>
              <text x="0" y="122" textAnchor="middle" className="chem-bench-tag">
                20 mL Pipette ({state.pipetteVolumeMl.toFixed(0)} mL)
              </text>
            </g>
          );
        })()}

        {/* 3-Valve Rubber Pipette Filler (chem-pipette-filler) when unattached */}
        {!state.pipetteFillerAttached &&
          (() => {
            const { dx, dy } = dragOffset("pipette-filler");
            return (
              <g
                data-guide-id="chem-pipette-filler"
                transform={`translate(${904 + dx}, ${434 + dy})`}
                className={`chem-draggable ${isSelected("pipette-filler") ? "is-selected" : ""}`}
                filter={drag?.id === "pipette-filler" ? "url(#chem-drag-glow)" : "url(#chem-soft-shadow)"}
                onPointerDown={(e) => handlePointerDown("pipette-filler", e)}
              >
                <ellipse cx="0" cy="18" rx="18" ry="4" fill="#020617" fillOpacity="0.4" />
                <ellipse cx="0" cy="-6" rx="16" ry="20" fill="url(#chem-rubber-bulb)" stroke="#7f1d1d" strokeWidth="1" />
                <rect x="-4" y="-30" width="8" height="9" rx="2" fill="#b91c1c" />
                <rect x="-5" y="11" width="10" height="12" rx="2" fill="#991b1b" />
                <circle cx="15" cy="13" r="4.5" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="0.8" />
                <text x="0" y="-3" textAnchor="middle" className="chem-micro-tag" fill="#fee2e2">
                  BULB
                </text>
                <text x="0" y="34" textAnchor="middle" className="chem-bench-tag">
                  Pipette Filler
                </text>
              </g>
            );
          })()}

        {/* ============================================================
            ANIMATED LIQUID POURING STREAM
           ============================================================ */}
        {pourPath && state.activePour && (
          <g pointerEvents="none">
            <path
              d={pourPath}
              fill="none"
              stroke={
                state.activePour.solution === "naoh"
                  ? "#06b6d4"
                  : state.activePour.solution === "water"
                  ? "#38bdf8"
                  : "#3b82f6"
              }
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeOpacity="0.72"
              className="chem-pour-stream"
            />
          </g>
        )}

        {/* ============================================================
            MAGNETIC DROP ZONE OVERLAYS WHILE DRAGGING
           ============================================================ */}
        {drag && drag.moved && (
          <g pointerEvents="none">
            {effectiveZones
              .filter((z) => z.accepts.includes(drag.id))
              .map((zone) => {
                const dist = Math.hypot(drag.currX - zone.x, drag.currY - zone.y);
                const isHover = dist <= zone.r + 22;
                const isMistake = zone.isMistakeFor?.includes(drag.id);
                return (
                  <g key={zone.id} transform={`translate(${zone.x}, ${zone.y})`}>
                    <circle
                      r={zone.r * 0.62}
                      fill={
                        isHover
                          ? isMistake
                            ? "rgba(239, 68, 68, 0.16)"
                            : "rgba(37, 99, 235, 0.16)"
                          : "rgba(37, 99, 235, 0.06)"
                      }
                      stroke={
                        isMistake ? "#f59e0b" : isHover ? "#2563eb" : "#60a5fa"
                      }
                      strokeWidth={isHover ? 2.4 : 1.5}
                      strokeDasharray="5 4"
                    />
                    <rect
                      x="-54"
                      y={zone.r * 0.62 + 5}
                      width="108"
                      height="18"
                      rx="9"
                      fill="#0f172a"
                      fillOpacity="0.88"
                    />
                    <text
                      x="0"
                      y={zone.r * 0.62 + 17}
                      textAnchor="middle"
                      className="chem-drop-label"
                    >
                      {zone.label}
                    </text>
                  </g>
                );
              })}
          </g>
        )}

        {/* ============================================================
            LIVE STATUS WATERMARK (COLOUR & MIXING STATE)
           ============================================================ */}
        <g transform="translate(14, 14)" pointerEvents="none">
          <rect
            x="0"
            y="0"
            width="292"
            height="30"
            rx="7"
            fill="#0f172a"
            fillOpacity="0.82"
          />
          <circle
            cx="16"
            cy="15"
            r="6"
            fill={
              calc.colourPhase === "colourless"
                ? "#e2e8f0"
                : calc.colourPhase === "faint-pink"
                ? "#f9a8d4"
                : calc.colourPhase === "medium-pink"
                ? "#ec4899"
                : "#be185d"
            }
            stroke="#ffffff"
            strokeWidth="1.2"
          />
          <text x="30" y="19" className="chem-hud-text">
            Flask: {flaskColors.label}
          </text>
        </g>
      </svg>

      {/* Contextual Apparatus Action Bar for Click / Keyboard Accessibility */}
      <div className="chem-action-dock" aria-label="Interactive apparatus quick actions">
        <div className="chem-action-group">
          <span className="chem-dock-label">Setup Actions:</span>
          <button
            type="button"
            className={`chem-pill-btn ${state.buretteMounted ? "is-done" : ""}`}
            onClick={() => state.attachBuretteToStand()}
            disabled={state.buretteMounted}
          >
            {state.buretteMounted ? "✓ Burette Clamped" : "1. Mount Burette"}
          </button>
          <button
            type="button"
            className={`chem-pill-btn ${state.buretteFilledOnce ? "is-done" : ""}`}
            onClick={() => state.fillBuretteFrom("naoh")}
          >
            {state.buretteFilledOnce ? "Refill NaOH (0.00 mL)" : "2. Fill Burette (NaOH)"}
          </button>
          <button
            type="button"
            className={`chem-pill-btn ${state.pipetteFillerAttached ? "is-done" : ""}`}
            onClick={() => state.attachPipetteFiller()}
            disabled={state.pipetteFillerAttached}
          >
            {state.pipetteFillerAttached ? "✓ Filler Fitted" : "3. Fit Pipette Bulb"}
          </button>
          <button
            type="button"
            className={`chem-pill-btn ${state.pipetteVolumeMl >= 19.9 || state.flaskAcidVolumeMl >= 19.9 ? "is-done" : ""}`}
            onClick={() => state.drawIntoPipette("hcl", 20)}
          >
            4. Draw 20 mL HCl
          </button>
          <button
            type="button"
            className={`chem-pill-btn ${state.flaskAcidVolumeMl >= 19.9 ? "is-done" : ""}`}
            onClick={() => state.transferPipetteToFlask()}
          >
            5. Transfer HCl to Flask
          </button>
          <button
            type="button"
            className={`chem-pill-btn ${state.flaskIndicatorDrops >= 2 ? "is-done" : ""}`}
            onClick={() => state.addIndicatorDrop(1)}
          >
            6. +1 Drop Indicator ({state.flaskIndicatorDrops})
          </button>
          <button
            type="button"
            className={`chem-pill-btn ${state.flaskOnTile ? "is-done" : ""}`}
            onClick={() =>
              state.flaskOnTile ? state.removeFlaskFromTile() : state.placeFlaskOnTile()
            }
          >
            {state.flaskOnTile ? "✓ Flask on Tile" : "7. Place Flask on Tile"}
          </button>
          <button
            type="button"
            className="chem-pill-btn"
            onClick={() => state.rinseFlaskWithWater(5)}
            title="Rinse inner flask walls with 5 mL distilled water"
          >
            Rinse Flask (H₂O)
          </button>
        </div>
      </div>
    </div>
  );
};
