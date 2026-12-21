import "server-only";

/**
 * The only place that talks to Google Gemini. Server-only: the key is read here and never
 * leaves the server, never goes in a URL, and is never logged. Every failure (no key, timeout,
 * bad status, malformed or rejected output) returns null so callers can fall back (AI rules).
 */
const BASE = process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com";
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

type GeminiSchema = { type: string; properties?: Record<string, unknown>; items?: unknown; required?: string[] };

export function aiConfigured(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

export async function geminiJson<T>(opts: {
  system: string;
  prompt: string;
  schema: GeminiSchema;
  /** Returns the cleaned value, or null to reject the model's output. */
  validate: (raw: unknown) => T | null;
  timeoutMs?: number;
}): Promise<T | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`${BASE}/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 400,
          responseMimeType: "application/json",
          responseSchema: opts.schema,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
      cache: "no-store",
    });
    if (!res.ok) {
      // Status only. Never the body, which could echo the prompt.
      console.error(`[gemini] request failed with status ${res.status}`);
      return null;
    }
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    return opts.validate(JSON.parse(text));
  } catch (e) {
    console.error(`[gemini] call failed: ${e instanceof Error ? e.name : "error"}`);
    return null;
  }
}
