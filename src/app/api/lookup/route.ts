import type { Brief, Detail } from "@/lib/types";
import { norm } from "@/lib/tokenize";
import { hasOpenAIKey, MODEL_DETAIL, MODEL_FAST, structured } from "@/lib/server/openai";
import {
  BRIEF_SCHEMA,
  DETAIL_SCHEMA,
  briefInstructions,
  detailInstructions,
  lookupInput,
} from "@/lib/server/prompts";
import { mockBrief, mockDetail } from "@/lib/server/mock";
import {
  BadRequest,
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
 * POST /api/lookup
 * { mode: "brief" | "detail", term, sentence, study, native }
 * → { data: Brief | Detail, source: "ai" | "mock" | "cache" }
 */
export async function POST(req: Request) {
  if (rateLimited(req)) return tooMany();
  const denied = await requireSession();
  if (denied) return denied;
  try {
    const body = await readJson(req);
    const mode = body.mode;
    if (mode !== "brief" && mode !== "detail") throw new BadRequest("mode must be brief or detail");
    const term = str(body.term, "term", 120);
    const sentence = str(body.sentence, "sentence", 800);
    const study = lang(body.study, "study");
    const native = lang(body.native, "native");

    if (!hasOpenAIKey()) {
      const data = mode === "brief" ? mockBrief(term) : mockDetail(term);
      return Response.json({ data, source: "mock" });
    }

    // Context matters (same word, different sense), so the sentence is part of the key.
    const key = `v2|${mode}|${study}|${native}|${norm(term)}|${norm(sentence)}`;
    const cached = await cacheGet<Brief | Detail>(key);
    if (cached) return Response.json({ data: cached, source: "cache" });

    const input = lookupInput(term, sentence);
    const data =
      mode === "brief"
        ? await structured<Brief>({
            model: MODEL_FAST,
            name: "brief_entry",
            schema: BRIEF_SCHEMA,
            instructions: briefInstructions(study, native),
            input,
            maxOutputTokens: 1200,
            cacheKey: `brief-${study}-${native}`,
          })
        : await structured<Detail>({
            model: MODEL_DETAIL,
            name: "detail_entry",
            schema: DETAIL_SCHEMA,
            instructions: detailInstructions(study, native),
            input,
            maxOutputTokens: 3000,
            cacheKey: `detail-${study}-${native}`,
          });

    await cacheSet(key, data);
    return Response.json({ data, source: "ai" });
  } catch (err) {
    return errorResponse(err);
  }
}
