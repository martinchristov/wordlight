import type { PhraseList } from "@/lib/types";
import { norm } from "@/lib/tokenize";
import { hasOpenAIKey, MODEL_FAST, structured } from "@/lib/server/openai";
import { PHRASES_SCHEMA, phrasesInstructions } from "@/lib/server/prompts";
import { MOCK_PHRASES } from "@/lib/server/mock";
import {
  cacheGet,
  cacheSet,
  errorResponse,
  lang,
  rateLimited,
  readJson,
  requireSession,
  str,
  tooMany,
} from "@/lib/server/guard";

/**
 * POST /api/phrases
 * { text, study } → { data: { phrases: string[] }, source }
 * Run once when the user starts reading, so tapping a word can suggest the
 * whole expression it belongs to.
 */
export async function POST(req: Request) {
  if (rateLimited(req)) return tooMany();
  const denied = await requireSession();
  if (denied) return denied;
  try {
    const body = await readJson(req);
    const text = str(body.text, "text", 12000);
    const study = lang(body.study, "study");

    if (!hasOpenAIKey()) {
      return Response.json({ data: { phrases: MOCK_PHRASES }, source: "mock" });
    }

    const key = `phrases|${study}|${norm(text)}`;
    const cached = await cacheGet<PhraseList>(key);
    if (cached) return Response.json({ data: cached, source: "cache" });

    const data = await structured<PhraseList>({
      model: MODEL_FAST,
      name: "phrase_list",
      schema: PHRASES_SCHEMA,
      instructions: phrasesInstructions(study),
      input: `<text>${text}</text>`,
      maxOutputTokens: 2500,
      cacheKey: `phrases-${study}`,
    });
    // Keep only expressions that really occur in the text.
    const haystack = norm(text);
    data.phrases = data.phrases.filter((p) => {
      const n = norm(p);
      return n.includes(" ") && haystack.includes(n);
    });
    await cacheSet(key, data);
    return Response.json({ data, source: "ai" });
  } catch (err) {
    return errorResponse(err);
  }
}
