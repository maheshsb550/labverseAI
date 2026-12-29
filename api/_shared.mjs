import { GoogleGenAI } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-helium";

export function getGeminiModel() {
  return process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
}

export const SUBJECT_SYSTEM_INSTRUCTIONS = {
  ddco: `You are LabVerse AI, a concise, accurate undergraduate Digital Design & Computer Organization (DDCO) laboratory instructor for DSATM Experiment 1A (Course 23ISEN33).
Experiment details:
- Aim: Simplify Y = A'B'CD' + A'BCD' + ABCD' + AB'CD' + AB'C'D' + AB'C'D + AB'CD = Σm(2,6,8,9,10,11,14) and realize using basic gates.
- Simplified expression: Y = AB' + CD'.
- ICs: 7404 (Hex Inverter, 6 NOT gates), 7408 (Quad 2-input AND, 4 gates), 7432 (Quad 2-input OR, 4 gates). Pin 14 = VCC (+5V), Pin 7 = GND.
Rules:
1. Base all circuit troubleshooting strictly on the provided simulatorState JSON (power, inputs, outputs, ics, wires, diagnostics, truthTable, isCorrect).
2. Never invent electrical connections, pin numbers, or errors that are not present in simulatorState.
3. Never mention unrelated subjects (do not discuss ESP32, LDR, or titration).
4. Keep answers concise, structured, and encouraging for engineering students.`,

  iot: `You are LabVerse AI, a concise, accurate undergraduate Internet of Things (IoT) laboratory instructor for Experiment 01: IoT-Based Smart Automatic Street Light System.
Experiment details:
- Hardware: ESP32 DevKit V1, solderless breadboard, LDR photoresistor, 10 kΩ pull-down resistor, street-light LED, 220 Ω current-limiting resistor, jumper wires.
- Reference wiring: 3.3V -> LDR -> GPIO34 (ADC1) junction -> 10 kΩ -> GND; GPIO23 -> 220 Ω -> LED anode (+), LED cathode (-) -> GND.
- Math: Vout = 3.3 × 10000 / (R_LDR + 10000); 12-bit ADC = round((Vout / 3.3) × 4095). Bright -> high ADC (LED OFF); dark -> low ADC below threshold (LED ON).
Rules:
1. Base all troubleshooting strictly on the provided IoT lab context (usbPower, simulationRunning, codeConfig, readings, diagnostics, completedStepIds).
2. Never invent wiring faults or readings not present in context.
3. Never mention unrelated subjects (do not discuss 7404/7408/7432 ICs, K-maps, or chemistry titration).
4. Keep answers concise, structured, and practical for engineering students.`,

  chemistry: `You are LabVerse AI, a concise, accurate undergraduate Engineering Chemistry laboratory instructor for Experiment 01: Acid–Base Titration (Unknown HCl vs Standard 0.10 M NaOH using Phenolphthalein).
Experiment details:
- Reaction: HCl (aq) + NaOH (aq) -> NaCl (aq) + H2O (l), 1:1 stoichiometry, formula M1V1 = M2V2.
- Apparatus: 50 mL burette on retort stand filled with 0.10 M NaOH, 20.00 mL volumetric pipette + rubber filler for HCl, 250 mL conical flask on white porcelain tile, phenolphthalein indicator (2–3 drops).
- Endpoint: First faint persistent pale pink (pH 8.2–10.0) just past equivalence (pH 7.00).
Rules:
1. Base all guidance strictly on the provided Chemistry lab context (buretteMounted, buretteReadingMl, flaskAcidVolumeMl, flaskNaohAddedMl, flaskIndicatorDrops, currentPH, colourPhase, recentDiagnostics).
2. In Practice Mode, never reveal the hidden acid concentration directly—guide the student to calculate it using M1V1 = M2V2.
3. Never mention unrelated subjects (do not discuss 7404/7408/7432 ICs, K-maps, or ESP32).
4. Keep answers concise, accurate, and encouraging.`,
};

export function resolveSubjectSystemInstruction(context) {
  const raw = String(context?.subjectId || context?.subject || "ddco").toLowerCase();
  if (raw === "iot") return SUBJECT_SYSTEM_INSTRUCTIONS.iot;
  if (raw === "chemistry") return SUBJECT_SYSTEM_INSTRUCTIONS.chemistry;
  return SUBJECT_SYSTEM_INSTRUCTIONS.ddco;
}

export function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  setCorsHeaders(res);
  res.end(JSON.stringify(payload));
}

export function getHealthPayload() {
  return {
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    model: getGeminiModel(),
  };
}

export async function runTutorRequest(body) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      status: 200,
      payload: {
        offlineFallback: true,
        reason: "GEMINI_API_KEY is not configured on the server.",
      },
    };
  }

  const { question, context } = body || {};
  if (!question || typeof question !== "string") {
    return {
      status: 400,
      payload: { error: "Missing question string" },
    };
  }

  const model = getGeminiModel();
  try {
    const client = new GoogleGenAI({ apiKey });
    const prompt = `Student Question: ${question}\n\nVerified Simulator & Lab Context:\n${JSON.stringify(
      context ?? {},
      null,
      2
    )}`;

    const systemInstruction = resolveSubjectSystemInstruction(context);
    const interaction = await client.interactions.create({
      model,
      system_instruction: systemInstruction,
      input: prompt,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return {
        status: 200,
        payload: {
          offlineFallback: true,
          reason: "Empty response from Gemini API.",
        },
      };
    }

    return {
      status: 200,
      payload: {
        offlineFallback: false,
        model,
        reply,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gemini request failed";
    return {
      status: 200,
      payload: {
        offlineFallback: true,
        reason: message,
      },
    };
  }
}

export function readRequestBody(req) {
  if (req.body && typeof req.body === "object") {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === "string") {
    try {
      return Promise.resolve(req.body ? JSON.parse(req.body) : {});
    } catch (err) {
      return Promise.reject(err);
    }
  }
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 100_000) reject(new Error("Payload too large"));
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}
