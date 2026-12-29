import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";

// Load .env manually if present (no external dotenv dependency required)
function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const PORT = Number(process.env.API_PORT || 3001);
const MODEL = process.env.GEMINI_MODEL || "gemini-helium";

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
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

const SUBJECT_SYSTEM_INSTRUCTIONS = {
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

function resolveSubjectSystemInstruction(context) {
  const raw = String(context?.subjectId || context?.subject || "ddco").toLowerCase();
  if (raw === "iot") return SUBJECT_SYSTEM_INSTRUCTIONS.iot;
  if (raw === "chemistry") return SUBJECT_SYSTEM_INSTRUCTIONS.chemistry;
  return SUBJECT_SYSTEM_INSTRUCTIONS.ddco;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  if (req.url === "/api/health" && req.method === "GET") {
    sendJson(res, 200, {
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      model: MODEL,
    });
    return;
  }

  if (req.url === "/api/tutor" && req.method === "POST") {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      sendJson(res, 200, {
        offlineFallback: true,
        reason: "GEMINI_API_KEY is not configured on the server.",
      });
      return;
    }

    try {
      const body = await readBody(req);
      const { question, context } = body;
      if (!question || typeof question !== "string") {
        sendJson(res, 400, { error: "Missing question string" });
        return;
      }

      const client = new GoogleGenAI({ apiKey });
      const prompt = `Student Question: ${question}\n\nVerified Simulator & Lab Context:\n${JSON.stringify(
        context ?? {},
        null,
        2
      )}`;

      const systemInstruction = resolveSubjectSystemInstruction(context);
      const interaction = await client.interactions.create({
        model: MODEL,
        system_instruction: systemInstruction,
        input: prompt,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        sendJson(res, 200, {
          offlineFallback: true,
          reason: "Empty response from Gemini API.",
        });
        return;
      }

      sendJson(res, 200, {
        offlineFallback: false,
        model: MODEL,
        reply,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gemini request failed";
      sendJson(res, 200, {
        offlineFallback: true,
        reason: message,
      });
    }
    return;
  }

  sendJson(res, 404, { error: "Not found" });
});

server.listen(PORT, () => {
  console.log(`[LabVerse API] Listening on http://localhost:${PORT} (model: ${MODEL})`);
});
