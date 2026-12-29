import {
  readRequestBody,
  runTutorRequest,
  sendJson,
  setCorsHeaders,
  streamTutorRequest,
} from "./_shared.mjs";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    setCorsHeaders(res);
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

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
}
