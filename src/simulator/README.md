# LabVerse AI — Digital IC Trainer Kit Simulator (Member 1 Module)

Scope: **DDCO Experiment 1A (Course 23ISEN33, DSATM 2024–25)** — Realization of `Y = AB' + CD'` (`Σm(2, 6, 8, 9, 10, 11, 14)`) using 7404, 7408, and 7432 TTL ICs.

## Integration Usage

```tsx
import { useRef, useState } from "react";
import { Simulator, type SimulatorHandle, type SimulatorState } from "./simulator";

export function LabPage() {
  const simulatorRef = useRef<SimulatorHandle>(null);
  const [simulatorState, setSimulatorState] = useState<SimulatorState | null>(null);

  return (
    <div style={{ width: "100%", height: "100%" }}>
      <Simulator
        ref={simulatorRef}
        mode="guided"
        onStateChange={setSimulatorState}
      />
    </div>
  );
}
```

## Required Peer Dependencies for Host Application

Ensure the host Vite + React + TypeScript project includes:
- `react` (^18 or ^19)
- `react-dom`
- `zustand` (^5)
- `lucide-react` (^0.469+)

All simulator CSS is strictly scoped under `.lv-sim-root` (no global style pollution).

## 14-Pin IC Alignment in 16-Terminal Vertical Sockets

Each of the 4 vertical IC sockets on the trainer board has 16 green female terminals (8 left, 8 right). Standard 14-pin DIP ICs (`7404`, `7408`, `7432`) seat **top-aligned** (notch at top):
- Left rows 1–7: Pins `1–7` (`SLOT:s:PIN:1` .. `SLOT:s:PIN:7`, Pin 7 = `GND`)
- Right rows 7–1 (bottom-up): Pins `8–14` (`SLOT:s:PIN:8` .. `SLOT:s:PIN:14`, Pin 14 = `VCC`)
- Bottom row 8 (left & right): Unused 16-pin socket extension terminals (`SLOT:s:PIN:15`, `SLOT:s:PIN:16`, labeled `NC`)

## Documented Educational Simulation Simplifications

1. Floating/undriven (`Z`) gate inputs evaluate to `"X"` (unknown) rather than open-emitter TTL HIGH so students must connect every active gate input explicitly.
2. Gates only drive outputs when trainer power is ON and the IC has valid `+5V` on Pin 14 and `GND` on Pin 7.
3. Conflicting drivers on the same net (0 vs 1, or +5V shorted to GND) evaluate to `"X"` and raise explicit conflict/short diagnostics.
4. Non-converging combinational feedback loops are detected after 32 propagation iterations and resolved to `"X"`.
