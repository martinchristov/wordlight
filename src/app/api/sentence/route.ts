import { norm } from "@/lib/tokenize";
import { hasOpenAIKey, MODEL_FAST, structured } from "@/lib/server/openai";
import { SENTENCE_SCHEMA, sentenceInstructions } from "@/lib/server/prompts";
import { mockSentence } from "@/lib/server/mock";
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
 * POST /api/sentence
 * { sentence, study, native } → { data: { translation }, source }
 */
export async function POST(req: Request) {
  if (rateLimited(req)) return tooMany();
  const denied = await requireSession();
  if (denied) return denied;
  try {
    const body = await readJson(req);
    const sentence = str(body.sentence, "sentence", 800);
    const study = lang(body.study, "study");
    const native = lang(body.native, "native");

    if (!hasOpenAIKey()) {
      return Response.json({ data: { translation: mockSentence(sentence) }, source: "mock" });
    }

    const key = `sentence|${study}|${native}|${norm(sentence)}`;
    const cached = await cacheGet<{ translation: string }>(key);
    if (cached) return Response.json({ data: cached, source: "cache" });

    const data = await structured<{ translation: string }>({
      model: MODEL_FAST,
      name: "sentence_translation",
      schema: SENTENCE_SCHEMA,
      instructions: sentenceInstructions(study, native),
      input: `<sentence>${sentence}</sentence>`,
      maxOutputTokens: 1200,
      cacheKey: `sentence-${study}-${native}`,
    });
    await cacheSet(key, data);
    return Response.json({ data, source: "ai" });
  } catch (err) {
    return errorResponse(err);
  }
}
