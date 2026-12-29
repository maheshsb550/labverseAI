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

const SYSTEM_INSTRUCTION = `You are LabVerse AI, a concise, accurate undergraduate Digital Design & Computer Organization (DDCO) laboratory instructor for DSATM Experiment 1A (Course 23ISEN33).
Experiment details:
- Aim: Simplify Y = A'B'CD' + A'BCD' + ABCD' + AB'CD' + AB'C'D' + AB'C'D + AB'CD = Σm(2,6,8,9,10,11,14) and realize using basic gates.
- Simplified expression: Y = AB' + CD'.
- ICs: 7404 (Hex Inverter, 6 NOT gates), 7408 (Quad 2-input AND, 4 gates), 7432 (Quad 2-input OR, 4 gates). Pin 14 = VCC (+5V), Pin 7 = GND.
Rules:
1. Base all circuit troubleshooting strictly on the provided simulatorState JSON (power, inputs, outputs, ics, wires, diagnostics, truthTable, isCorrect).
2. Never invent electrical connections, pin numbers, or errors that are not present in simulatorState.
3. Keep answers concise, structured, and encouraging for engineering students.`;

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

      const interaction = await client.interactions.create({
        model: MODEL,
        system_instruction: SYSTEM_INSTRUCTION,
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
