import "server-only";
import OpenAI from "openai";
import type { ReasoningEffort } from "openai/resources/shared";

let client: OpenAI | null = null;

export function hasOpenAIKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

function getClient(): OpenAI {
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

/** Fast, cheap model for the peek card, sentence translation and phrase scan. */
export const MODEL_FAST = process.env.OPENAI_MODEL_FAST || "gpt-6-luna";
/** Model for the fuller entry shown when the sheet is pulled up. */
export const MODEL_DETAIL = process.env.OPENAI_MODEL_DETAIL || "gpt-6.1-terra";

const EFFORT = (process.env.OPENAI_REASONING_EFFORT || "") as ReasoningEffort | "";

interface StructuredCall {
  model: string;
  name: string;
  schema: Record<string, unknown>;
  instructions: string;
  input: string;
  maxOutputTokens: number;
  /** Stable per-feature key so OpenAI can reuse the cached prompt prefix. */
  cacheKey: string;
}

/**
 * One Responses API call with a strict JSON Schema. Returns the parsed object.
 * Throws on refusal, truncation or invalid JSON.
 */
export async function structured<T>(call: StructuredCall): Promise<T> {
  const res = await getClient().responses.create(
    {
      model: call.model,
      instructions: call.instructions,
      input: call.input,
      max_output_tokens: call.maxOutputTokens,
      store: false,
      prompt_cache_key: call.cacheKey,
      ...(EFFORT ? { reasoning: { effort: EFFORT } } : {}),
      text: {
        format: {
          type: "json_schema",
          name: call.name,
          schema: call.schema,
          strict: true,
        },
      },
    },
    { timeout: 30_000, maxRetries: 1 },
  );

  if (res.status === "incomplete") {
    throw new Error(`OpenAI response incomplete: ${res.incomplete_details?.reason ?? "unknown"}`);
  }
  const text = res.output_text;
  if (!text) throw new Error("OpenAI returned no text (possibly a refusal).");
  return JSON.parse(text) as T;
}
