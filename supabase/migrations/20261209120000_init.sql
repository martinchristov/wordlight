-- Wordlight: texts library, saved words, shared AI lookup cache.
-- Every user (including anonymous guests) only ever sees their own rows (RLS).

-- ---------------------------------------------------------------------------
-- Texts the user has added (the home-screen tiles)
-- ---------------------------------------------------------------------------
create table public.texts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title          text not null check (char_length(title) between 1 and 200),
  body           text not null check (char_length(body) between 1 and 50000),
  excerpt        text generated always as (left(body, 280)) stored,
  study          text not null check (char_length(study) between 2 and 8),
  native         text not null check (char_length(native) between 2 and 8),
  word_count     integer not null default 0 check (word_count >= 0),
  created_at     timestamptz not null default now(),
  last_opened_at timestamptz not null default now()
);

create index texts_user_recent_idx on public.texts (user_id, last_opened_at desc);

alter table public.texts enable row level security;

create policy "texts: read own" on public.texts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "texts: insert own" on public.texts
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "texts: update own" on public.texts
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "texts: delete own" on public.texts
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Saved words (vocabulary). One row per user + language + term.
-- ---------------------------------------------------------------------------
create table public.saved_words (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text_id     uuid references public.texts (id) on delete set null,
  study       text not null,
  native      text not null,
  term        text not null check (char_length(term) between 1 and 120),
  term_norm   text not null check (char_length(term_norm) between 1 and 120),
  lemma       text not null default '',
  translation text not null default '',
  sentence    text not null default '' check (char_length(sentence) <= 800),
  created_at  timestamptz not null default now(),
  unique (user_id, study, term_norm)
);

create index saved_words_text_idx on public.saved_words (text_id);

alter table public.saved_words enable row level security;

create policy "saved_words: read own" on public.saved_words
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "saved_words: insert own" on public.saved_words
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "saved_words: update own" on public.saved_words
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "saved_words: delete own" on public.saved_words
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- AI lookup cache, shared by all users. Server-only (secret key); RLS on with
-- no policies means the browser keys cannot read or write it.
-- ---------------------------------------------------------------------------
create table public.lookup_cache (
  key        text primary key,
  data       jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.lookup_cache enable row level security;
revoke all on public.lookup_cache from anon, authenticated;
