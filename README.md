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

## Database and login (Supabase)

Without Supabase settings the app runs in **local mode**: texts and saved words live in the
browser and there is no login. With them, every visitor gets a **guest account** straight away
(Supabase anonymous sign-in), so their library is stored in Postgres from the first minute.
Signing in with email or Google later **upgrades the same account**, so nothing is lost.

One-time setup:

1. **Create the project.** In Vercel: Project → Storage / Integrations → Supabase. This creates
   a Supabase project and adds the env vars to Vercel. (Or create it at supabase.com and copy
   the values from Project Settings → API keys.) Put the same values in `.env.local`.
2. **Create the tables.** Supabase → SQL Editor → paste and run
   `supabase/migrations/20261209120000_init.sql`. (With the Supabase CLI: `supabase db push`.)
3. **Auth settings** (Supabase → Authentication):
   - Sign In / Providers → **Allow anonymous sign-ins**: on.
   - Sign In / Providers → **Allow manual linking**: on (lets a guest attach Google).
   - Providers → **Google**: on, with a Client ID/secret from Google Cloud Console
     (OAuth client, type "Web", authorised redirect URI = the callback URL Supabase shows).
   - URL Configuration → **Site URL**: your production URL. **Redirect URLs**: add
     `http://localhost:3000/auth/callback`, `https://*-<your-vercel-team>.vercel.app/auth/callback`
     and `https://<your-domain>/auth/callback`.
4. Recommended before launch: turn on **CAPTCHA** (Cloudflare Turnstile) for sign-ins, since
   anyone can create a guest account, and set up custom SMTP for sign-in emails.

What's where:

- `supabase/migrations/…_init.sql`: tables `texts`, `saved_words` (both with row-level
  security: users only ever see their own rows) and `lookup_cache` (server-only).
- `src/lib/store/`: one `Store` interface, two implementations: `supabase.ts` (browser →
  Postgres, protected by RLS) and `local.ts` (localStorage).
- `src/components/AppProvider.tsx`: session bootstrap (guest sign-in), store choice, saved
  words, toasts.
- `src/components/AccountSheet.tsx`: email link / Google, upgrade from guest, sign out.
- `src/app/auth/callback/route.ts`: where email links and Google sign-in land.
- `src/proxy.ts`: refreshes the session cookie on each request.
- API routes reject requests without a session (guest sessions count) once Supabase is on,
  and share AI answers through `lookup_cache`.

## Database migrations

Schema changes live in `supabase/migrations/` as timestamped SQL files and are applied
in order. **Apply migrations before deploying code that needs them.** Additive changes
(new tables, columns, functions) are safe to run while the old code is still live.

### One-time setup (Supabase CLI)

```bash
npx supabase login                               # opens the browser
npx supabase link --project-ref dlrnfnytfpjhelctqial   # asks for the database password
# The first two migrations were run by hand in the SQL editor; record them as applied:
npx supabase migration repair --status applied 20261209120000 20261210090000
npm run db:status                                # Local and Remote columns should match
```

The database password is in Supabase → Project Settings → Database (reset it there if unknown).

### Day to day

```bash
npm run db:new -- add_reviews     # creates supabase/migrations/<timestamp>_add_reviews.sql
# …write the SQL…
npm run db:push                   # applies new migrations to the linked project
git commit && git push            # then deploy
```

### Automatic (optional): Supabase GitHub integration

Supabase → Project Settings → Integrations → GitHub → connect `martinchristov/wordlight`,
Supabase directory `supabase`, production branch `main`, and enable deploying migrations.
Every merge to `main` then applies new migration files. Vercel deploys from the same push,
so keep migrations additive (add first, remove old columns in a later release).

## How it fits together

```
src/
  app/
    page.tsx                 → home: tiles of the user's texts
    new/page.tsx             → paste / record / sample, then saves the text
    t/[id]/page.tsx          → reader for one text
    api/lookup/route.ts      POST {mode: brief|detail, term, sentence, study, native}
    api/sentence/route.ts    POST {sentence, study, native}  → full-sentence translation
    api/phrases/route.ts     POST {text, study}              → multi-word expressions in the text
  components/
    HomeScreen.tsx           text tiles, delete, guest sign-in banner
    NewTextScreen.tsx        creates a text, then opens it
    ReaderScreen.tsx         loads a text; reading view + word sheet + AI calls
    Header.tsx               title row + optional language pair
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
- A screen for saved words (and review / spaced repetition)
- Shared rate limit (Upstash Redis) across Vercel instances; the AI cache is already shared
- Word splitting for Chinese/Japanese/Thai; Arabic clitics
