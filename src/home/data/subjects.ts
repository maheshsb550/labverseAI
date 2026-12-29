export type SubjectId = "ddco" | "iot" | "chemistry";
export type LabMode = "guided" | "practice";

export interface ExperimentDefinition {
  id: string;
  number: string;
  title: string;
  subtitle?: string;
  aim: string;
  components: string[];
  difficulty: "Foundational" | "Intermediate" | "Advanced";
}

export interface SubjectDefinition {
  id: SubjectId;
  shortName: string;
  title: string;
  accent: "blue" | "teal" | "purple";
  description: string;
  experiment: ExperimentDefinition;
  experimentCount: number;
}

export const SUBJECTS: SubjectDefinition[] = [
  {
    id: "ddco",
    shortName: "DDCO",
    title: "Digital Design & Computer Organization",
    accent: "blue",
    description: "Build and verify digital logic circuits using virtual hardware.",
    experimentCount: 1,
    experiment: {
      id: "ddco-exp-01",
      number: "Experiment 01",
      title: "Four-Variable Boolean Expression",
      subtitle: "Y = AB' + CD'",
      aim: "Simplify the four-variable Boolean expression Σm(2, 6, 8, 9, 10, 11, 14) using a Karnaugh map and realize Y = AB' + CD' using basic gates.",
      components: [
        "Digital IC Trainer Kit",
        "IC 7404 (Hex Inverter)",
        "IC 7408 (Quad 2-Input AND)",
        "IC 7432 (Quad 2-Input OR)",
        "Connecting Wires",
        "+5V DC Supply & Ground",
      ],
      difficulty: "Foundational",
    },
  },
  {
    id: "iot",
    shortName: "IoT",
    title: "Internet of Things",
    accent: "teal",
    description: "Connect sensors and build intelligent embedded systems.",
    experimentCount: 1,
    experiment: {
      id: "iot-exp-01",
      number: "Experiment 01",
      title: "Smart Automatic Street Light",
      subtitle: "Smart Automatic Street Light using ESP32 and LDR.",
      aim: "Interface a Light Dependent Resistor (LDR) with an ESP32 microcontroller to automatically switch a street light LED based on ambient light levels.",
      components: [
        "ESP32 Development Board",
        "LDR Sensor",
        "10kΩ Pull-down Resistor",
        "LED & 220Ω Resistor",
        "Breadboard",
        "Jumper Wires",
      ],
      difficulty: "Intermediate",
    },
  },
  {
    id: "chemistry",
    shortName: "Chemistry",
    title: "Engineering Chemistry",
    accent: "purple",
    description:
      "Perform interactive chemical experiments and analyse observations.",
    experimentCount: 1,
    experiment: {
      id: "chem-exp-01",
      number: "Experiment 01",
      title: "Acid-Base Titration",
      subtitle: "Volumetric analysis with phenolphthalein indicator",
      aim: "Determine the molarity of an unknown acid solution by titrating it against a standardized base solution until the end-point color change.",
      components: [
        "50 mL Glass Burette",
        "Conical Flask",
        "10 mL Pipette",
        "Standardized NaOH Solution",
        "Unknown HCl Solution",
        "Phenolphthalein Indicator",
      ],
      difficulty: "Foundational",
    },
  },
];
