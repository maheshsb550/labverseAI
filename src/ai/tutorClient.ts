export type TutorConnectionStatus =
  | "online"
  | "offline"
  | "rate_limit"
  | "error";

export interface TutorHistoryItem {
  role: "user" | "assistant";
  text: string;
}

export interface StreamTutorOptions {
  question: string;
  context: Record<string, unknown>;
  history: TutorHistoryItem[];
  signal?: AbortSignal;
  onDelta?: (chunk: string, accumulated: string) => void;
}

export interface StreamTutorResult {
  reply: string;
  source: "gemini" | "offline";
  status: TutorConnectionStatus;
  reason?: string;
  aborted?: boolean;
}

function mapErrorType(errorType?: string): TutorConnectionStatus {
  if (errorType === "rate_limit") return "rate_limit";
  if (errorType === "connection_error") return "error";
  return "offline";
}

/**
 * Sends a conversational request to `/api/tutor` with SSE streaming enabled.
 * Safely handles missing keys, rate limits, aborted streams, and network failures.
 */
export async function streamTutorRequest(
  opts: StreamTutorOptions
): Promise<StreamTutorResult> {
  try {
    const res = await fetch("/api/tutor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: opts.question,
        context: opts.context,
        history: opts.history.slice(-16),
        stream: true,
      }),
      signal: opts.signal,
    });

    if (!res.ok) {
      return {
        reply: "",
        source: "offline",
        status: res.status === 429 ? "rate_limit" : "error",
        reason:
          res.status === 429
            ? "Rate limit reached — please wait a moment."
            : `Server returned HTTP ${res.status}.`,
      };
    }

    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("text/event-stream") && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const line = frame
            .split("\n")
            .find((l) => l.startsWith("data:"));
          if (!line) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          try {
            const event = JSON.parse(jsonStr) as {
              type: "delta" | "done" | "error";
              text?: string;
              errorType?: string;
              reason?: string;
            };
            if (event.type === "delta" && event.text) {
              accumulated += event.text;
              opts.onDelta?.(event.text, accumulated);
            } else if (event.type === "error") {
              return {
                reply: accumulated,
                source: accumulated ? "gemini" : "offline",
                status: mapErrorType(event.errorType),
                reason: event.reason || "Gemini stream interrupted.",
              };
            }
          } catch {
            // Skip malformed SSE frame
          }
        }
      }

      if (accumulated.trim().length > 0) {
        return {
          reply: accumulated.trim(),
          source: "gemini",
          status: "online",
        };
      }

      return {
        reply: "",
        source: "offline",
        status: "error",
        reason: "Empty response received from Gemini API.",
      };
    }

    // Standard JSON response (offlineFallback or non-streaming reply)
    const data = (await res.json()) as {
      offlineFallback?: boolean;
      reply?: string;
      errorType?: string;
      reason?: string;
    };

    if (!data.offlineFallback && data.reply) {
      opts.onDelta?.(data.reply, data.reply);
      return {
        reply: data.reply,
        source: "gemini",
        status: "online",
      };
    }

    return {
      reply: "",
      source: "offline",
      status: mapErrorType(data.errorType),
      reason: data.reason || "Offline guidance active.",
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return {
        reply: "",
        source: "offline",
        status: "offline",
        aborted: true,
        reason: "Generation stopped.",
      };
    }
    return {
      reply: "",
      source: "offline",
      status: "error",
      reason: "Connection error — using offline guidance.",
    };
  }
}

export async function checkTutorHealth(): Promise<{
  status: TutorConnectionStatus;
  model?: string;
  note: string;
}> {
  try {
    const res = await fetch("/api/health", { method: "GET" });
    if (!res.ok) {
      return {
        status: "error",
        note: `AI health check returned HTTP ${res.status}.`,
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      geminiConfigured?: boolean;
      model?: string;
    };
    if (data.geminiConfigured) {
      return {
        status: "online",
        model: data.model,
        note: "",
      };
    }
    return {
      status: "offline",
      note: "Offline guidance ready — set GEMINI_API_KEY on server for live Gemini AI.",
    };
  } catch {
    return {
      status: "error",
      note: "Could not reach /api/health — using offline guidance.",
    };
  }
}

export function getStatusLabel(status: TutorConnectionStatus): string {
  switch (status) {
    case "online":
      return "AI Online";
    case "rate_limit":
      return "Rate limit reached";
    case "error":
      return "Connection error";
    default:
      return "Offline Guidance";
  }
}
