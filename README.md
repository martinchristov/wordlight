# Wordlight

Paste a text, tap any word or phrase, and get an AI explanation of it **in context**.
Mobile-first Next.js app, ported from the design canvas prototype.

## Run it

```bash
npm install
cp .env.example .env.local   # then add your OPENAI_API_KEY
npm run dev                  # http://localhost:3000
```

Without `OPENAI_API_KEY` it runs in **demo mode**: the Spanish sample text has
hand-written answers, other words show placeholders. Useful for UI work.

To test on your phone: `npm run dev -- -H 0.0.0.0`, then open `http://<your-mac-ip>:3000`
on the same Wi-Fi.

## How it fits together

```
src/
  app/
    page.tsx                 → <ReaderApp/>
    api/lookup/route.ts      POST {mode: brief|detail, term, sentence, study, native}
    api/sentence/route.ts    POST {sentence, study, native}  → full-sentence translation
    api/phrases/route.ts     POST {text, study}              → multi-word expressions in the text
  components/
    ReaderApp.tsx            state + data loading + sheet content
    Header.tsx               title row + language pair
    InputScreen.tsx          paste / record▾ / sample / start
    ReadingView.tsx          text split into tappable words
    WordSheet.tsx            draggable bottom sheet (closed / peek / full)
    reader.module.css        all UI styles (tokens in app/globals.css)
  lib/
    tokenize.ts              word splitting, sentence context, phrase matching
    api.ts                   client fetch wrappers + in-memory cache
    types.ts                 Brief / Detail shapes shared by client and server
    server/prompts.ts        JSON Schemas + system prompts  ← tune quality here
    server/openai.ts         one Responses API call with strict Structured Outputs
    server/guard.ts          validation, per-IP rate limit, LRU cache
    server/mock.ts           demo answers when no API key
```

### The AI flow

1. **Start reading** → `/api/phrases` finds idioms and fixed expressions once, so tapping
   one word can offer "Part of a phrase: …".
2. **Tap a word** → `/api/lookup` `brief` (fast model) and `detail` (richer model) start together.
   The peek card shows the brief answer; the detail answer is usually ready by the time
   the sheet is pulled up.
3. **Translate sentence** → `/api/sentence`, on demand.

Every call sends the **sentence** with the selection, so the model picks the meaning
used in that context. Answers are cached on the server (per term + sentence + language pair)
and on the client.

The API key stays on the server; the browser only talks to `/api/*`.

## Not done yet (phase 2)

- Record / upload audio → speech-to-text (UI is in place, actions show a notice)
- Better text-to-speech (now: the browser's built-in voices)
- Accounts and a database for saved words and texts (now: `localStorage`)
- Shared cache/rate limit (Redis or DB) when deployed on more than one instance
- Word splitting for Chinese/Japanese/Thai; Arabic clitics
