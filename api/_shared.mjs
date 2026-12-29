import { GoogleGenAI } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const FALLBACK_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];
const MAX_HISTORY_TURNS = 16;

export function getGeminiModel() {
  const configured = process.env.GEMINI_MODEL?.trim();
  // Guard against non-public placeholder model names
  if (!configured || configured === "gemini-helium") {
    return DEFAULT_GEMINI_MODEL;
  }
  return configured;
}

function getCandidateModels() {
  const primary = getGeminiModel();
  return [primary, ...FALLBACK_MODELS.filter((m) => m !== primary)];
}

const SHARED_PERSONA_RULES = `
Conversation & Teaching Style:
- Communicate like a warm, knowledgeable, human engineering lab instructor—never robotic or templated.
- Avoid repeating greetings on follow-up messages.
- Understand informal language, spelling mistakes, and short follow-ups ("why?", "what next?", "fix this") using the conversation history.
- Keep answers concise (2–5 sentences or short bullets) by default; give detailed step-by-step explanations when the student asks for detail or "explain like I am a beginner".
- Answer conceptual questions freely beyond the procedure (e.g., why resistors are needed, analog vs digital, indicator chemistry, edge cases).
- Language matching: ALWAYS reply in the same language the student uses — English, Hindi, Kannada, or Hinglish (mixed Hindi-English).
- Grounding rule: Base ALL troubleshooting strictly on the live lab state JSON provided. Quote exact pins, components, readings, or diagnostics from the state. NEVER invent errors, wires, or measurements that are not in the JSON.
- Format cleanly using light Markdown (bold key terms, short bullets, inline code for pins/formulas). Use clear Unicode math notation (e.g. V_out = 3.3 × 10000 / (R_LDR + 10000), M₁V₁ = M₂V₂, Y = AB' + CD').
`.trim();

export const SUBJECT_SYSTEM_INSTRUCTIONS = {
  ddco: `You are LabVerse AI, a Digital Design & Computer Organization (DDCO) laboratory instructor for DSATM Experiment 1A (Course 23ISEN33).
Experiment context:
- Aim: Simplify Y = A'B'CD' + A'BCD' + ABCD' + AB'CD' + AB'C'D' + AB'C'D + AB'CD = Σm(2,6,8,9,10,11,14) and realize using basic gates.
- Simplified expression: Y = AB' + CD'.
- ICs: 7404 (Hex Inverter, 6 NOT gates), 7408 (Quad 2-input AND, 4 gates), 7432 (Quad 2-input OR, 4 gates). Pin 14 = VCC (+5V), Pin 7 = GND.
- Never discuss unrelated labs (ESP32, LDR, or chemistry titration).
${SHARED_PERSONA_RULES}`,

  iot: `You are LabVerse AI, an Internet of Things (IoT) laboratory instructor for Experiment 01: IoT-Based Smart Automatic Street Light System.
Experiment context:
- Hardware: ESP32 DevKit V1, solderless breadboard, LDR photoresistor, 10 kΩ pull-down resistor, street-light LED, 220 Ω current-limiting resistor, jumper wires.
- Reference wiring: 3.3V -> LDR -> GPIO34 (ADC1) junction -> 10 kΩ -> GND; GPIO23 -> 220 Ω -> LED anode (+), LED cathode (-) -> GND.
- Math: Vout = 3.3 × 10000 / (R_LDR + 10000); 12-bit ADC = round((Vout / 3.3) × 4095). Bright -> high ADC (LED OFF); dark -> low ADC below threshold (LED ON).
- Never discuss unrelated labs (7404/7408/7432 ICs, K-maps, or chemistry titration).
${SHARED_PERSONA_RULES}`,

  chemistry: `You are LabVerse AI, an Engineering Chemistry laboratory instructor for Experiment 01: Acid–Base Titration (Unknown HCl vs Standard 0.10 M NaOH using Phenolphthalein).
Experiment context:
- Reaction: HCl (aq) + NaOH (aq) -> NaCl (aq) + H₂O (l), 1:1 stoichiometry, formula M₁V₁ = M₂V₂.
- Apparatus: 50 mL burette on retort stand filled with 0.10 M NaOH, 20.00 mL volumetric pipette + rubber filler for HCl, 250 mL conical flask on white porcelain tile, phenolphthalein indicator (2–3 drops).
- Endpoint: First faint persistent pale pink (pH 8.2–10.0) just past exact chemical equivalence (pH 7.00).
- In Practice Mode, never reveal the hidden acid concentration directly—guide the student to compute it from M₁V₁ = M₂V₂.
- Never discuss unrelated labs (7404/7408/7432 ICs, K-maps, or ESP32).
${SHARED_PERSONA_RULES}`,
};

export function resolveSubjectSystemInstruction(context) {
  const raw = String(context?.subjectId || context?.subject || "ddco").toLowerCase();
  if (raw === "iot") return SUBJECT_SYSTEM_INSTRUCTIONS.iot;
  if (raw === "chemistry") return SUBJECT_SYSTEM_INSTRUCTIONS.chemistry;
  return SUBJECT_SYSTEM_INSTRUCTIONS.ddco;
}

export function normalizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant" || m.role === "model") &&
        typeof m.text === "string" &&
        m.text.trim().length > 0
    )
    .slice(-MAX_HISTORY_TURNS)
    .map((m) => ({
      role: m.role === "assistant" ? "model" : m.role,
      parts: [{ text: m.text.trim() }],
    }));
}

function classifyGeminiError(err) {
  const message = err instanceof Error ? err.message : String(err || "Gemini request failed");
  const lower = message.toLowerCase();
  const isRateLimit =
    lower.includes("429") ||
    lower.includes("rate limit") ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted");
  return {
    errorType: isRateLimit ? "rate_limit" : "connection_error",
    reason: isRateLimit
      ? "Gemini API rate limit reached. Please wait a moment and try again."
      : message,
  };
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

function buildUserTurnText(question, context) {
  return `Student message: ${question}\n\nLive lab state JSON:\n${JSON.stringify(
    context ?? {},
    null,
    2
  )}`;
}

export async function runTutorRequest(body) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      status: 200,
      payload: {
        offlineFallback: true,
        errorType: "missing_key",
        reason: "GEMINI_API_KEY is not configured on the server.",
      },
    };
  }

  const { question, context, history } = body || {};
  if (!question || typeof question !== "string") {
    return {
      status: 400,
      payload: { error: "Missing question string" },
    };
  }

  const systemInstruction = resolveSubjectSystemInstruction(context);
  const contents = [
    ...normalizeHistory(history),
    { role: "user", parts: [{ text: buildUserTurnText(question, context) }] },
  ];

  const client = new GoogleGenAI({ apiKey });
  let lastErr = null;
  for (const model of getCandidateModels()) {
    try {
      const response = await client.models.generateContent({
        model,
        contents,
        config: { systemInstruction },
      });

      const reply = response.text?.trim();
      if (reply) {
        return {
          status: 200,
          payload: {
            offlineFallback: false,
            model,
            reply,
          },
        };
      }
      lastErr = new Error("Empty response from Gemini API.");
    } catch (err) {
      lastErr = err;
      const msg = String(err instanceof Error ? err.message : err).toLowerCase();
      // Only retry with fallback model if the model itself was not found / unsupported
      if (!msg.includes("not found") && !msg.includes("404") && !msg.includes("unsupported")) {
        break;
      }
    }
  }

  const classified = classifyGeminiError(lastErr || new Error("Gemini request failed"));
  return {
    status: 200,
    payload: {
      offlineFallback: true,
      ...classified,
    },
  };
}

export async function streamTutorRequest(body, res) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    sendJson(res, 200, {
      offlineFallback: true,
      errorType: "missing_key",
      reason: "GEMINI_API_KEY is not configured on the server.",
    });
    return;
  }

  const { question, context, history } = body || {};
  if (!question || typeof question !== "string") {
    sendJson(res, 400, { error: "Missing question string" });
    return;
  }

  const model = getGeminiModel();
  const systemInstruction = resolveSubjectSystemInstruction(context);
  const contents = [
    ...normalizeHistory(history),
    { role: "user", parts: [{ text: buildUserTurnText(question, context) }] },
  ];

  const writeEvent = (obj) => {
    res.write(`data: ${JSON.stringify(obj)}\n\n`);
  };

  const client = new GoogleGenAI({ apiKey });
  let lastErr = null;
  for (const model of getCandidateModels()) {
    try {
      const stream = await client.models.generateContentStream({
        model,
        contents,
        config: { systemInstruction },
      });

      if (!res.headersSent) {
        res.statusCode = 200;
        setCorsHeaders(res);
        res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.flushHeaders?.();
      }

      let emitted = false;
      for await (const chunk of stream) {
        const text = chunk?.text ?? "";
        if (text) {
          emitted = true;
          writeEvent({ type: "delta", text });
        }
      }

      if (!emitted) {
        writeEvent({
          type: "error",
          offlineFallback: true,
          errorType: "connection_error",
          reason: "Empty stream response from Gemini API.",
        });
      } else {
        writeEvent({ type: "done", model });
      }
      res.end();
      return;
    } catch (err) {
      lastErr = err;
      const msg = String(err instanceof Error ? err.message : err).toLowerCase();
      if (res.headersSent || (!msg.includes("not found") && !msg.includes("404") && !msg.includes("unsupported"))) {
        break;
      }
    }
  }

  const classified = classifyGeminiError(lastErr || new Error("Gemini request failed"));
  if (!res.headersSent) {
    sendJson(res, 200, {
      offlineFallback: true,
      ...classified,
    });
  } else {
    writeEvent({ type: "error", offlineFallback: true, ...classified });
    res.end();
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
      if (data.length > 200_000) reject(new Error("Payload too large"));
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
