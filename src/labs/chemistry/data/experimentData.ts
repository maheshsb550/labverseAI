import type { GuidanceStep, PracticePreset, VivaQuestion } from "../types";

export const CHEMISTRY_EXPERIMENT = {
  id: "acid-base-titration",
  number: "Experiment 01",
  subject: "Chemistry",
  title: "Acid–Base Titration (HCl vs Standard NaOH)",
  aim: "To determine the molar concentration of a given hydrochloric acid (HCl) solution by titrating 20.00 mL of it against a standard 0.10 M sodium hydroxide (NaOH) solution using phenolphthalein as the indicator.",
  equation: "HCl (aq) + NaOH (aq) → NaCl (aq) + H₂O (l)",
  ionicEquation: "H⁺ (aq) + OH⁻ (aq) → H₂O (l)",
  formula: "M₁V₁ = M₂V₂  ⇒  M_HCl = (M_NaOH × V_NaOH) / V_HCl",
  apparatus: [
    "Retort stand with bosshead and burette clamp",
    "50 mL graduated borosilicate burette with PTFE stopcock",
    "250 mL conical (Erlenmeyer) flask",
    "20.00 mL volumetric pipette with 3-valve rubber pipette filler",
    "White glazed porcelain tile",
    "100 mL Griffin beakers (HCl working beaker & NaOH transfer beaker)",
    "50 mL graduated measuring cylinder",
    "Glass indicator dropper",
    "Distilled water squeeze wash bottle",
    "Reagent bottles: Unknown HCl (aq), Standard 0.10 M NaOH (aq), Phenolphthalein indicator",
  ],
  theory: [
    "Volumetric analysis (titration) determines an unknown analyte concentration by reacting a precisely measured aliquot with a standard titrant solution of known molarity.",
    "Hydrochloric acid (HCl) is a strong monoprotic acid and sodium hydroxide (NaOH) is a strong monoacidic base. They react completely in a 1:1 molar ratio to produce neutral sodium chloride and water.",
    "At 25 °C, the exact chemical equivalence point occurs when moles of added NaOH equal initial moles of HCl, giving pH = 7.00. Near equivalence, a single 0.05 mL drop of 0.10 M NaOH causes a sharp vertical jump from pH ~3.9 to pH ~10.1.",
    "Phenolphthalein is an organic weak-acid indicator that is colourless below pH 8.2 and turns pink across pH 8.2–10.0. The indicator endpoint (first faint persistent pink) occurs just ~1 drop past exact chemical equivalence, making the titration error negligible (< 0.3%).",
    "Distilled water added to rinse down inner flask walls increases total volume but does NOT change the moles of HCl present, so the equivalence volume of NaOH remains unchanged.",
  ],
  safetyReminders: [
    "Wear chemical splash goggles, lab coat, and nitrile gloves when handling HCl and NaOH.",
    "Always use the rubber pipette filler — never pipette acids or bases by mouth.",
    "Read the burette at eye level using the bottom of the concave meniscus to avoid parallax error.",
    "Keep the stopcock closed whenever refilling the burette, moving the flask, or recording readings.",
    "Neutralize and rinse spills promptly with plenty of water; label every reagent beaker clearly.",
  ],
};

/**
 * Ordered LabBuddy-compatible guidance steps.
 * Stable step IDs match `completedStepIds` emitted via `onLabStateChange`.
 */
export const guidanceSteps: GuidanceStep[] = [
  {
    id: "attach-burette",
    targetId: "chem-burette",
    destinationId: "chem-stand",
    message:
      "Drag the 50 mL burette onto the retort stand clamp (or select the burette and click Mount on Stand).",
  },
  {
    id: "fill-burette",
    targetId: "chem-naoh",
    destinationId: "chem-burette",
    message:
      "Fill the mounted burette with standard 0.10 M NaOH solution up to the 0.00 mL calibration mark.",
  },
  {
    id: "draw-hcl",
    targetId: "chem-pipette",
    destinationId: "chem-hcl",
    message:
      "Attach the rubber pipette filler to the 20.00 mL pipette and draw exactly 20.00 mL of HCl solution.",
  },
  {
    id: "transfer-hcl",
    targetId: "chem-pipette",
    destinationId: "chem-flask",
    message:
      "Transfer the measured 20.00 mL of HCl from the pipette into the clean 250 mL conical flask.",
  },
  {
    id: "add-indicator",
    targetId: "chem-indicator",
    destinationId: "chem-flask",
    message:
      "Add 2 to 3 drops of phenolphthalein indicator to the conical flask containing HCl.",
  },
  {
    id: "place-flask",
    targetId: "chem-flask",
    destinationId: "chem-tile",
    message:
      "Position the conical flask on the white porcelain tile directly beneath the burette delivery tip.",
  },
  {
    id: "open-stopcock",
    targetId: "chem-stopcock",
    message:
      "Open the stopcock carefully to begin adding standard NaOH from the burette into the conical flask.",
  },
  {
    id: "swirl-flask",
    targetId: "chem-swirl",
    message:
      "Swirl the conical flask regularly so temporary pink streaks mix completely as you approach equivalence.",
  },
  {
    id: "reach-endpoint",
    targetId: "chem-add-drop",
    message:
      "Slow down near equivalence and use Add One Drop until a faint persistent pale pink endpoint remains after swirling, then close the stopcock.",
  },
  {
    id: "record-reading",
    targetId: "chem-record",
    message:
      "Inspect the bottom of the meniscus in the magnified burette viewer and click Record Reading (repeat for concordant trials).",
  },
  {
    id: "calculate-result",
    targetId: "chem-calculate",
    message:
      "Open the Observations & Calculation panel and calculate the unknown HCl molarity using M₁V₁ = M₂V₂.",
  },
];

export const PRACTICE_PRESETS: PracticePreset[] = [
  {
    id: "default-010",
    label: "Sample A (Default Standard)",
    description: "Standard baseline unknown — equivalence at 20.00 mL.",
    hiddenHClMolarity: 0.1,
    expectedEquivalenceMl: 20.0,
    difficulty: "Standard",
  },
  {
    id: "sample-b",
    label: "Sample B (Dilute Unknown)",
    description: "Lower concentration acid — watch closely earlier in the run.",
    hiddenHClMolarity: 0.08,
    expectedEquivalenceMl: 16.0,
    difficulty: "Moderate",
  },
  {
    id: "sample-c",
    label: "Sample C (Intermediate Unknown)",
    description: "Non-round concentration requiring careful dropwise control.",
    hiddenHClMolarity: 0.115,
    expectedEquivalenceMl: 23.0,
    difficulty: "Moderate",
  },
  {
    id: "sample-d",
    label: "Sample D (Concentrated Unknown)",
    description: "Higher concentration acid — requires more standard NaOH.",
    hiddenHClMolarity: 0.145,
    expectedEquivalenceMl: 29.0,
    difficulty: "Challenging",
  },
  {
    id: "sample-e",
    label: "Sample E (High-Precision Unknown)",
    description: "Subtle fractional molarity within burette capacity.",
    hiddenHClMolarity: 0.125,
    expectedEquivalenceMl: 25.0,
    difficulty: "Challenging",
  },
];

export const VIVA_QUESTIONS: VivaQuestion[] = [
  {
    id: "viva-1",
    concept: "Equivalence Point vs Indicator Endpoint",
    question:
      "In the titration of 0.10 M HCl with 0.10 M NaOH using phenolphthalein, what is the difference between the chemical equivalence point and the indicator endpoint?",
    options: [
      "They are always identical at pH 8.2.",
      "The equivalence point is at pH 7.00 (stoichiometric neutralization), while the phenolphthalein endpoint appears slightly later at pH 8.2–10.0 as a faint persistent pink.",
      "The endpoint occurs at pH 4.0 before all HCl is neutralized.",
      "Phenolphthalein turns blue at the equivalence point and pink at the endpoint.",
    ],
    correctIndex: 1,
    explanation:
      "Exact chemical equivalence for strong acid + strong base occurs at pH 7.00 when moles of NaOH equal moles of HCl. Because phenolphthalein transitions between pH 8.2 and 10.0, a tiny excess (~1 drop) of NaOH is needed to produce the first faint persistent pink endpoint.",
  },
  {
    id: "viva-2",
    concept: "Apparatus Precision & Volumetric Pipette",
    question:
      "Why must a 20.00 mL volumetric pipette be used instead of a 50 mL measuring cylinder to transfer HCl into the conical flask?",
    options: [
      "Measuring cylinders react chemically with hydrochloric acid.",
      "A volumetric pipette is calibrated to deliver a single fixed volume with much higher accuracy (±0.03 mL) than a graduated cylinder.",
      "Pipettes automatically neutralize excess base during transfer.",
      "Measuring cylinders cannot hold aqueous solutions at 25 °C.",
    ],
    correctIndex: 1,
    explanation:
      "Volumetric pipettes have a narrow calibration neck and are factory-calibrated to deliver a single exact volume (e.g., 20.00 ± 0.03 mL), minimizing systematic volume error in M₁V₁ = M₂V₂.",
  },
  {
    id: "viva-3",
    concept: "Indicator Concentration Effect",
    question:
      "Why should only 2–3 drops of phenolphthalein be added rather than a full dropper or several millilitres?",
    options: [
      "Excess phenolphthalein evaporates rapidly and cools the flask.",
      "Phenolphthalein is itself a weak organic acid; adding excessive indicator consumes extra NaOH and makes the endpoint colour overly dark and less sharp.",
      "Adding more than 3 drops prevents NaOH from reacting with HCl.",
      "Phenolphthalein only dissolves when less than 3 drops are present.",
    ],
    correctIndex: 1,
    explanation:
      "Because indicators are weak acids or bases, excessive amounts consume titrant (NaOH) and shift the observed titre slightly higher while masking the delicate faint pink endpoint.",
  },
  {
    id: "viva-4",
    concept: "Rinsing with Distilled Water",
    question:
      "During titration, a student rinses the inner walls of the conical flask with 10 mL of distilled water. How does this affect the equivalence volume of NaOH required?",
    options: [
      "It doubles the NaOH volume required.",
      "It decreases the NaOH volume required because the acid is diluted.",
      "It has no effect on the equivalence volume because the total moles of HCl in the flask remain unchanged.",
      "It makes phenolphthalein turn permanently pink immediately.",
    ],
    correctIndex: 2,
    explanation:
      "Adding distilled water changes the solution's volume and slightly shifts initial pH, but the number of moles of HCl (n = M₁V₁) in the flask is strictly conserved—so the exact same moles (and volume) of standard NaOH are required.",
  },
  {
    id: "viva-5",
    concept: "Stoichiometry & M₁V₁ = M₂V₂ Calculation",
    question:
      "If 20.00 mL of an unknown HCl solution requires a concordant average of 24.00 mL of 0.10 M NaOH to reach the phenolphthalein endpoint, what is the molarity of the HCl solution?",
    options: ["0.083 M", "0.100 M", "0.120 M", "0.240 M"],
    correctIndex: 2,
    explanation:
      "Because HCl and NaOH react in a 1:1 ratio, M_HCl = (M_NaOH × V_NaOH) / V_HCl = (0.10 × 24.00) / 20.00 = 0.120 M.",
  },
];
