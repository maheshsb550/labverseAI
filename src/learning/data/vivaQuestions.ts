export interface VivaQuestion {
  id: string;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  keywords: string[];
}

export const VIVA_QUESTION_BANK: VivaQuestion[] = [
  {
    id: "v1",
    topic: "IC 7404",
    question: "What is the primary logic function of IC 7404?",
    options: [
      "Quad 2-input AND gate",
      "Hex Inverter (6 NOT gates)",
      "Quad 2-input OR gate",
      "Quad 2-input NAND gate",
    ],
    correctIndex: 1,
    explanation:
      "IC 7404 is a Hex Inverter containing six independent NOT gates in a 14-pin DIP package.",
    keywords: ["hex", "inverter", "not", "6"],
  },
  {
    id: "v2",
    topic: "IC 7408",
    question: "How many 2-input AND gates are inside a single IC 7408?",
    options: ["2", "4", "6", "8"],
    correctIndex: 1,
    explanation:
      "IC 7408 is a Quad 2-input AND gate IC, meaning it contains 4 independent 2-input AND gates.",
    keywords: ["4", "four", "quad", "and"],
  },
  {
    id: "v3",
    topic: "IC 7432",
    question: "Which IC is used to realize the logical OR operation in Experiment 1A?",
    options: ["IC 7400", "IC 7404", "IC 7408", "IC 7432"],
    correctIndex: 3,
    explanation:
      "IC 7432 is a Quad 2-input OR gate used to combine AB' and CD' into Y = AB' + CD'.",
    keywords: ["7432", "or"],
  },
  {
    id: "v4",
    topic: "Power Pins",
    question: "On standard 14-pin 74xx TTL ICs (7404, 7408, 7432), which pins are VCC (+5V) and GND?",
    options: [
      "Pin 1 = VCC, Pin 14 = GND",
      "Pin 7 = VCC, Pin 14 = GND",
      "Pin 14 = VCC, Pin 7 = GND",
      "Pin 16 = VCC, Pin 8 = GND",
    ],
    correctIndex: 2,
    explanation:
      "For 14-pin DIP TTL ICs like 7404, 7408, and 7432, Pin 14 is VCC (+5V) and Pin 7 is Ground (GND).",
    keywords: ["14", "7", "vcc", "gnd"],
  },
  {
    id: "v5",
    topic: "Boolean Simplification",
    question:
      "What is the simplified Boolean expression for Σm(2, 6, 8, 9, 10, 11, 14)?",
    options: ["Y = A'B + C'D", "Y = AB' + CD'", "Y = AB + CD", "Y = A'B' + CD'"],
    correctIndex: 1,
    explanation:
      "Grouping row AB = 10 gives AB' and column CD = 10 gives CD', yielding Y = AB' + CD'.",
    keywords: ["ab'", "cd'", "ab'+cd'"],
  },
  {
    id: "v6",
    topic: "K-Map Ordering",
    question: "Why are K-map rows and columns ordered as 00, 01, 11, 10 instead of 00, 01, 10, 11?",
    options: [
      "To match decimal counting order",
      "So adjacent cells differ by only one bit (Gray code)",
      "To minimize the number of columns",
      "To represent negative logic",
    ],
    correctIndex: 1,
    explanation:
      "Gray code ordering ensures any two geometrically adjacent cells differ by exactly 1 bit, allowing valid algebraic elimination.",
    keywords: ["gray", "one bit", "adjacent"],
  },
  {
    id: "v7",
    topic: "K-Map Grouping",
    question: "In a 4-variable K-map, how many variables are eliminated by a group of four (quad)?",
    options: ["1 variable", "2 variables", "3 variables", "4 variables"],
    correctIndex: 1,
    explanation:
      "A group of 2^k cells eliminates k variables. A quad (2^2 = 4 cells) eliminates 2 variables, leaving 2 literals.",
    keywords: ["2", "two"],
  },
  {
    id: "v8",
    topic: "Minterms",
    question: "Which binary input (A, B, C, D) corresponds to minterm m10?",
    options: ["1001", "1010", "1011", "1100"],
    correctIndex: 1,
    explanation: "10 in 4-bit binary is 1010 (A=1, B=0, C=1, D=0), which is shared by both quads AB' and CD'.",
    keywords: ["1010"],
  },
  {
    id: "v9",
    topic: "IC 7404 Pinout",
    question: "If you apply input B to Pin 1 of IC 7404, where do you take the inverted output B'?",
    options: ["Pin 2", "Pin 3", "Pin 4", "Pin 14"],
    correctIndex: 0,
    explanation: "In IC 7404, the first NOT gate has its input at Pin 1 (1A) and output at Pin 2 (1Y).",
    keywords: ["pin 2", "2"],
  },
  {
    id: "v10",
    topic: "IC 7408 Pinout",
    question: "On IC 7408, if inputs are connected to Pin 1 and Pin 2, which pin gives the AND output?",
    options: ["Pin 3", "Pin 4", "Pin 6", "Pin 7"],
    correctIndex: 0,
    explanation: "Gate 1 of IC 7408 uses Pin 1 (1A) and Pin 2 (1B) as inputs, and Pin 3 (1Y) as the output.",
    keywords: ["pin 3", "3"],
  },
  {
    id: "v11",
    topic: "Gate Count",
    question: "How many total logic gates are used to realize Y = AB' + CD' using basic gates?",
    options: ["3 gates", "5 gates", "7 gates", "9 gates"],
    correctIndex: 1,
    explanation:
      "We use 2 NOT gates (for B' and D'), 2 AND gates (for AB' and CD'), and 1 OR gate (for AB' + CD') = 5 gates total.",
    keywords: ["5", "five"],
  },
  {
    id: "v12",
    topic: "Truth Table",
    question: "For input A=1, B=1, C=0, D=1 (m13), what is the expected output Y = AB' + CD'?",
    options: ["0", "1", "X", "Z"],
    correctIndex: 0,
    explanation: "AB' = 1·(1') = 0 and CD' = 0·(1') = 0, so Y = 0 + 0 = 0.",
    keywords: ["0", "low"],
  },
  {
    id: "v13",
    topic: "Truth Table",
    question: "For input A=0, B=1, C=1, D=0 (m6), what is the expected output Y = AB' + CD'?",
    options: ["0", "1", "X", "Z"],
    correctIndex: 1,
    explanation: "AB' = 0·(1') = 0, but CD' = 1·(0') = 1, so Y = 0 + 1 = 1.",
    keywords: ["1", "high"],
  },
  {
    id: "v14",
    topic: "Troubleshooting",
    question: "If LED 1 stays OFF for all 16 input combinations, what is the first thing to verify?",
    options: [
      "Replace the 7432 with a 7404",
      "Check +5V power switch, Pin 14 VCC, Pin 7 GND, and LED 1 connection",
      "Short Pin 14 to Pin 7",
      "Swap inputs A and C",
    ],
    correctIndex: 1,
    explanation:
      "A completely dead output usually indicates the power supply is OFF, VCC/GND pins are unwired, or the output wire to LED 1 is missing.",
    keywords: ["power", "vcc", "gnd", "led"],
  },
  {
    id: "v15",
    topic: "Wiring Error",
    question: "What happens if you accidentally connect switch B directly to IC 7408 instead of passing it through IC 7404?",
    options: [
      "The circuit implements AB + CD' instead of AB' + CD'",
      "The IC 7408 burns out immediately",
      "The output is always 1",
      "No change in truth table",
    ],
    correctIndex: 0,
    explanation:
      "Bypassing the inverter for B changes the first product term from AB' to AB, causing mismatches on rows where A=1.",
    keywords: ["ab + cd'", "uninverted", "mismatch"],
  },
  {
    id: "v16",
    topic: "IC Pin Identification",
    question: "How do you locate Pin 1 on a 14-pin DIP IC?",
    options: [
      "Top-right pin above the notch",
      "Bottom-left pin when the notch faces left (counter-clockwise numbering)",
      "Middle pin on the top row",
      "Any corner pin",
    ],
    correctIndex: 1,
    explanation:
      "Holding the IC with the notch to the left, Pin 1 is at the bottom-left and pins count counter-clockwise 1–7 along the bottom and 8–14 along the top.",
    keywords: ["notch", "counter-clockwise", "bottom-left"],
  },
  {
    id: "v17",
    topic: "Alternative Realization",
    question: "Which universal gate IC could replace all three ICs (7404, 7408, 7432) in an alternative realization?",
    options: ["IC 7400 (Quad 2-input NAND)", "IC 7486 (Quad XOR)", "IC 7408 (Quad AND)", "IC 7432 (Quad OR)"],
    correctIndex: 0,
    explanation:
      "NAND (7400) and NOR (7402) are universal gates capable of implementing any Boolean function.",
    keywords: ["7400", "nand", "universal"],
  },
  {
    id: "v18",
    topic: "AND Gate Logic",
    question: "When does a 2-input AND gate (7408) produce a HIGH (1) output?",
    options: [
      "When at least one input is HIGH",
      "When both inputs are LOW",
      "Only when both inputs are HIGH",
      "When the inputs are different",
    ],
    correctIndex: 2,
    explanation: "An AND gate outputs 1 if and only if all of its inputs are 1.",
    keywords: ["both", "high", "1"],
  },
  {
    id: "v19",
    topic: "OR Gate Logic",
    question: "When does a 2-input OR gate (7432) produce a LOW (0) output?",
    options: [
      "When both inputs are LOW (0)",
      "When one input is HIGH and one is LOW",
      "When both inputs are HIGH (1)",
      "Never",
    ],
    correctIndex: 0,
    explanation: "An OR gate outputs 0 only when all of its inputs are 0.",
    keywords: ["both", "low", "0"],
  },
  {
    id: "v20",
    topic: "K-Map Coverage",
    question: "In Experiment 1A, which minterm is covered by BOTH quads (AB' and CD')?",
    options: ["m2 (0010)", "m6 (0110)", "m10 (1010)", "m14 (1110)"],
    correctIndex: 2,
    explanation:
      "Cell (AB=10, CD=10) is minterm m10 (1010), which lies at the intersection of row AB=10 and column CD=10.",
    keywords: ["10", "m10", "1010"],
  },
  {
    id: "v21",
    topic: "TTL Logic Levels",
    question: "What nominal supply voltage is used for standard 74xx TTL digital ICs?",
    options: ["+1.8V", "+3.3V", "+5V", "+12V"],
    correctIndex: 2,
    explanation: "Standard 74xx / 74LSxx TTL ICs operate at a regulated +5V DC supply.",
    keywords: ["5v", "+5v", "5"],
  },
  {
    id: "v22",
    topic: "SOP vs POS",
    question: "Why is Y = AB' + CD' called a Sum-of-Products (SOP) expression?",
    options: [
      "It adds two decimal numbers",
      "It ORs (sums) two ANDed (product) terms",
      "It ANDs two ORed terms",
      "It uses only inverters",
    ],
    correctIndex: 1,
    explanation:
      "In Boolean algebra, AND is logical product and OR is logical sum; AB' + CD' is the OR of two AND terms.",
    keywords: ["or", "and", "product", "sum"],
  },
];
