import { forwardRef } from "react";
import { MockSimulator } from "./MockSimulator";
import type { SimulatorHandle, SimulatorProps } from "./types";

/**
 * Flag indicating whether the temporary mock simulator is active.
 * Set to `false` when replacing MockSimulator with the real Simulator component.
 */
export const IS_MOCK_SIMULATOR = true;

/**
 * SimulatorAdapter isolates the learning application from the simulator implementation.
 *
 * ============================================================================
 * FINAL INTEGRATION INSTRUCTIONS (Replacing MockSimulator with Real Simulator)
 * ============================================================================
 * 1. Import the real simulator from Member 1's folder:
 *      import { Simulator } from "../../simulator";
 * 2. Set `export const IS_MOCK_SIMULATOR = false;` above.
 * 3. Replace `<MockSimulator ref={ref} {...props} />` below with:
 *      <Simulator ref={ref} {...props} />
 * 4. Remove or keep MockSimulator.tsx as a fallback; App.tsx and all learning
 *    modules only interact with SimulatorAdapter and the SimulatorHandle/SimulatorState
 *    contract defined in ./types.ts.
 * ============================================================================
 */
export const SimulatorAdapter = forwardRef<SimulatorHandle, SimulatorProps>(
  function SimulatorAdapter(props, ref) {
    return <MockSimulator ref={ref} {...props} />;
  }
);
