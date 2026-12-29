import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import {
  getGeminiModel,
  getHealthPayload,
  readRequestBody,
  runTutorRequest,
  sendJson,
  setCorsHeaders,
  streamTutorRequest,
} from "./_shared.mjs";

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

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    setCorsHeaders(res);
    res.statusCode = 204;
    res.end();
    return;
  }

  const reqPath = (req.url || "/").split("?")[0];

  if (reqPath === "/api/health" && req.method === "GET") {
    sendJson(res, 200, getHealthPayload());
    return;
  }

  if (reqPath === "/api/tutor" && req.method === "POST") {
    try {
      const body = await readRequestBody(req);
      if (body && body.stream) {
        await streamTutorRequest(body, res);
        return;
      }
      const { status, payload } = await runTutorRequest(body);
      sendJson(res, status, payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Invalid request payload";
      sendJson(res, 400, { error: message });
    }
    return;
  }

  sendJson(res, 404, { error: "Not found" });
});

server.listen(PORT, () => {
  console.log(
    `[LabVerse API] Listening on http://localhost:${PORT} (model: ${getGeminiModel()})`
  );
});
