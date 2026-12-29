import type { GuidanceStep } from "../types";

/**
 * Reusable IoT Laboratory Guidance Configuration
 * Covers ESP32 selection, LDR placement, resistor placement, LED connection,
 * GPIO wiring, environmental light adjustment, and circuit verification.
 */
export const iotGuidanceSteps: GuidanceStep[] = [
  {
    id: "iot-select-esp32",
    targetId: "iot-tray-esp32",
    destinationId: "iot-board-esp32-slot",
    message: "Select the ESP32 microcontroller and mount it onto the breadboard!",
  },
  {
    id: "iot-place-ldr",
    targetId: "iot-tray-ldr",
    destinationId: "iot-board-ldr-slot",
    message: "Pick up the LDR photoresistor sensor and place it on the sensor rail.",
  },
  {
    id: "iot-place-resistor",
    targetId: "iot-tray-resistor",
    destinationId: "iot-board-resistor-slot",
    message: "Place the 10kΩ pull-down resistor to complete the LDR voltage divider.",
  },
  {
    id: "iot-place-led",
    targetId: "iot-tray-led",
    destinationId: "iot-board-led-slot",
    message: "Insert the status indicator LED onto the output section.",
  },
  {
    id: "iot-wire-ldr-gpio",
    targetId: "iot-ldr-out",
    destinationId: "iot-esp32-gpio34",
    message: "Wire the LDR divider node to ESP32 analog input pin GPIO 34.",
  },
  {
    id: "iot-wire-led-gpio",
    targetId: "iot-esp32-gpio2",
    destinationId: "iot-led-anode",
    message: "Connect ESP32 GPIO 2 digital output to the LED anode terminal.",
  },
  {
    id: "iot-wire-gnd",
    targetId: "iot-esp32-gnd",
    destinationId: "iot-rail-gnd",
    message: "Connect ESP32 GND to the common breadboard ground bus.",
  },
  {
    id: "iot-adjust-light",
    targetId: "iot-light-slider",
    message: "Slide the ambient environmental light level down to test automatic night-light triggering!",
  },
  {
    id: "iot-verify-circuit",
    targetId: "iot-verify-btn",
    message: "Click Verify IoT Circuit to validate sensor ADC readings and GPIO threshold logic!",
  },
];

/**
 * Reusable Chemistry Laboratory Guidance Configuration
 * Covers burette setup, filling solution, pipette transfer, indicator addition,
 * flask placement, stopcock operation, dropwise addition, endpoint observation,
 * and recording titration readings.
 */
export const chemistryGuidanceSteps: GuidanceStep[] = [
  {
    id: "chem-burette-setup",
    targetId: "chem-burette-stand",
    destinationId: "chem-burette",
    message: "Mount and clamp the clean 50 mL burette vertically onto the titration stand.",
  },
  {
    id: "chem-fill-burette",
    targetId: "chem-naoh-bottle",
    destinationId: "chem-burette-top",
    message: "Fill the burette with standard NaOH titrant up to the 0.00 mL meniscus mark.",
  },
  {
    id: "chem-pipette-transfer",
    targetId: "chem-pipette",
    destinationId: "chem-conical-flask",
    message: "Use the 20 mL pipette to transfer HCl analyte solution into the conical flask.",
  },
  {
    id: "chem-add-indicator",
    targetId: "chem-indicator-dropper",
    destinationId: "chem-conical-flask",
    message: "Add 2–3 drops of phenolphthalein indicator into the conical flask.",
  },
  {
    id: "chem-place-flask",
    targetId: "chem-conical-flask",
    destinationId: "chem-white-tile",
    message: "Place the conical flask onto the white porcelain tile beneath the burette tip.",
  },
  {
    id: "chem-open-stopcock",
    targetId: "chem-stopcock",
    message: "Open the burette stopcock gently to add NaOH while swirling the flask.",
  },
  {
    id: "chem-dropwise-addition",
    targetId: "chem-dropwise-btn",
    message: "We're close to equivalence! Add titrant dropwise (0.05 mL drops) carefully.",
  },
  {
    id: "chem-observe-endpoint",
    targetId: "chem-conical-flask",
    message: "Observe the persistent faint pale-pink endpoint colour in the conical flask!",
  },
  {
    id: "chem-record-reading",
    targetId: "chem-record-btn",
    message: "Record the final burette meniscus reading in your titration table!",
  },
];
