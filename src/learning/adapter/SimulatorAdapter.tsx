import { forwardRef } from "react";
import { Simulator } from "../../simulator";
import type { SimulatorHandle, SimulatorProps } from "./types";

/**
 * SimulatorAdapter connects the learning shell to the real Digital IC Trainer Kit Simulator.
 */
export const SimulatorAdapter = forwardRef<SimulatorHandle, SimulatorProps>(
  function SimulatorAdapter({ embedded = true, ...props }, ref) {
    return <Simulator ref={ref} embedded={embedded} {...props} />;
  }
);
