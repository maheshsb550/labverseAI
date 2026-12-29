# LabBuddy — Reusable Animated Laboratory Instructor (`src/labbuddy/`)

`LabBuddy` is a state-aware, multi-subject animated miniature human laboratory instructor for **LabVerse AI** (supporting **DDCO**, **IoT**, **Chemistry**, and future laboratories).

All visual layers (`character`, `speech bubble`, `terminal highlights`, `dotted guidance curves`) use `pointer-events: none` so laboratory apparatus and terminals are never obstructed. All CSS rules are strictly scoped under `.lab-buddy`.

---

## 1. Quick Integration Contract

```tsx
import {
  LabBuddy,
  adaptDdcoSimulatorState,
  ddcoGuidanceSteps,
  type GuidanceStep,
  type LabBuddyProps,
} from "./labbuddy";
```

### Exported Types

```ts
export interface GuidanceStep {
  id: string;
  targetId: string;
  message: string;
  destinationId?: string;
}

export interface LabBuddyProps {
  subjectId: "ddco" | "iot" | "chemistry";
  mode: "guided" | "practice";
  labState: Record<string, unknown>;
  steps?: GuidanceStep[];
  enabled?: boolean;
}
```

### Integrating into DDCO (`App.tsx`)

```tsx
import {
  LabBuddy,
  adaptDdcoSimulatorState,
  ddcoGuidanceSteps,
} from "./labbuddy";

const labBuddyState = adaptDdcoSimulatorState(simulatorState, {
  inputChangedCount,
  manualObservations,
  vivaCompleted: vivaSessions.length > 0,
});

<LabBuddy
  subjectId="ddco"
  mode={mode}
  labState={labBuddyState}
  steps={ddcoGuidanceSteps}
  enabled={true}
/>
```

> **Note:** Even if raw `SimulatorState` is passed directly as `labState`, `LabBuddy` automatically normalizes it via `adaptDdcoSimulatorState` and reads transient tray selections & wire-start terminals non-invasively from the DOM.

---

## 2. DDCO `data-guide-id` Attributes for Integration

All 86 board terminals in `TrainerBoardSvg.tsx` (`IN:1`..`IN:10`, `OUT:1`..`OUT:10`, `VCC:1`..`VCC:5`, `GND:1`..`GND:5`, `SLOT:1:PIN:1`..`SLOT:4:PIN:16`) **already** expose `data-terminal-id="..."`, which `resolveDdcoTarget` resolves automatically (including dynamic IC-type-to-installed-slot mapping!).

For non-terminal UI controls, `resolveDdcoTarget` checks `data-guide-id` **first** and already includes non-invasive semantic fallbacks to the existing DDCO DOM. For explicit attribute binding during final integration, add the following `data-guide-id` attributes:

| `data-guide-id` | Target File | Element to Tag | Built-in Fallback (Already Working) |
| :--- | :--- | :--- | :--- |
| `ic-tray-7404` | `src/simulator/components/ComponentTray.tsx` | `7404` IC chip `<button className="lv-sim-ic-chip">` | `.lv-sim-ic-chip` with code `7404` |
| `ic-tray-7408` | `src/simulator/components/ComponentTray.tsx` | `7408` IC chip `<button className="lv-sim-ic-chip">` | `.lv-sim-ic-chip` with code `7408` |
| `ic-tray-7432` | `src/simulator/components/ComponentTray.tsx` | `7432` IC chip `<button className="lv-sim-ic-chip">` | `.lv-sim-ic-chip` with code `7432` |
| `ic-socket-1` | `src/simulator/components/TrainerBoardSvg.tsx` | Slot 1 `<g className="lv-sim-socket">` | `svg.lv-sim-svg .lv-sim-socket` (index 0) |
| `ic-socket-2` | `src/simulator/components/TrainerBoardSvg.tsx` | Slot 2 `<g className="lv-sim-socket">` | `svg.lv-sim-svg .lv-sim-socket` (index 1) |
| `ic-socket-3` | `src/simulator/components/TrainerBoardSvg.tsx` | Slot 3 `<g className="lv-sim-socket">` | `svg.lv-sim-svg .lv-sim-socket` (index 2) |
| `ic-socket-4` | `src/simulator/components/TrainerBoardSvg.tsx` | Slot 4 `<g className="lv-sim-socket">` | `svg.lv-sim-svg .lv-sim-socket` (index 3) |
| `ddco-power-switch` | `src/simulator/components/TrainerBoardSvg.tsx` | Main power rocker `<g className="lv-sim-power-switch">` | `svg.lv-sim-svg .lv-sim-power-switch` |
| `ddco-switch-1` | `src/simulator/components/TrainerBoardSvg.tsx` | Switch 1 (A) `<g className="lv-sim-toggle">` | `.lv-sim-toggle[aria-label^="Logic Input Switch 1"]` |
| `ddco-switch-2` | `src/simulator/components/TrainerBoardSvg.tsx` | Switch 2 (B) `<g className="lv-sim-toggle">` | `.lv-sim-toggle[aria-label^="Logic Input Switch 2"]` |
| `ddco-switch-3` | `src/simulator/components/TrainerBoardSvg.tsx` | Switch 3 (C) `<g className="lv-sim-toggle">` | `.lv-sim-toggle[aria-label^="Logic Input Switch 3"]` |
| `ddco-switch-4` | `src/simulator/components/TrainerBoardSvg.tsx` | Switch 4 (D) `<g className="lv-sim-toggle">` | `.lv-sim-toggle[aria-label^="Logic Input Switch 4"]` |
| `ddco-observations-tab` | `src/App.tsx` | Observations tab `<button role="tab">` | `button[role="tab"]` matching `"Observations"` |
| `ddco-verify-btn` | `src/App.tsx` / `ComponentTray.tsx` | `Check Circuit` / `Verify` button | `.status-actions .btn-primary` / `.lv-sim-btn-primary` |
| `ddco-viva-tab` | `src/App.tsx` | Viva tab `<button role="tab">` | `button[role="tab"]` matching `"Viva"` |

---

## 3. Multi-Subject Usage (IoT & Chemistry)

Other laboratory modules simply add `data-guide-id="<id>"` to their interactive elements and pass `steps` + `labState`:

```tsx
<LabBuddy
  subjectId="iot"
  mode={mode}
  steps={iotGuidanceSteps} // or custom GuidanceStep[] from IoT module
  labState={{
    completedStepIds,
    selectedComponent,
    activeTerminal,
    connections,
    placedComponents,
    diagnostics,
    readings,
    isComplete,
  }}
/>
```

---

## 4. Running the Standalone Demonstration

Start the Vite dev server (`npm run dev`) and open:

- `http://localhost:5173/src/labbuddy/labbuddy-demo.html` (or `http://localhost:5173/labbuddy/`)
