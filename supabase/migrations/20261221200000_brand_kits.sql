-- D219 · The brand kit, stored (Brand kit B).
--
-- Until now every value on the Brand kit page came from the demo account's
-- mock data, and the video engine read the same mock: every client's videos
-- would have carried the demo coach's colours and words. This gives each
-- workspace one kit of its own, plus the two things the Brand Builder agent
-- (Brand kit C) works from: what the client gave it, and the draft it wrote.
--
-- Additive only. Members read; writes go through server actions that check
-- the workspace owner first and use the service client (D185's pattern for
-- the logo), so there is no write grant to authenticated at all.

create table if not exists public.brand_kits (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,

  -- The approved kit. Every field may be empty: an empty field is "not told
  -- yet", and the page says so instead of filling it with a guess.
  -- [{ "name": "Primary", "hex": "#12545A", "role": "primary" | "accent" | "background" | "text" }]
  colors jsonb not null default '[]'::jsonb,
  heading_font text,
  body_font text,
  caption_style text check (caption_style in ('bold-highlight', 'editorial-serif', 'clean-minimal')),
  -- Words and phrases to use. The "never" list stays on client_profiles.avoid,
  -- which the Compliance brand check already reads, so there is one list.
  words_always jsonb not null default '[]'::jsonb,
  -- Brand voice: a few tone words and a sample line or two (Canva's "Brand
  -- Voice"), which the script agent writes to.
  voice_tone jsonb not null default '[]'::jsonb,
  voice_samples jsonb not null default '[]'::jsonb,
  tagline text,
  cta text,
  intro_text text,
  outro_text text,

  -- What the client gave the Brand Builder: their questionnaire answers, and
  -- each source — a link to their own site or profile, a file they uploaded,
  -- or someone else's site or image used as a style reference only.
  -- sources: [{ "id", "kind": "link" | "file" | "reference-link" | "reference-file",
  --             "label", "url"?, "path"?, "mime"?, "added_at" }]
  answers jsonb not null default '{}'::jsonb,
  sources jsonb not null default '[]'::jsonb,

  -- The agent's latest draft and the few questions it still has. Nothing in
  -- the draft is used by any agent until the client applies it.
  draft jsonb,
  draft_questions jsonb not null default '[]'::jsonb,
  draft_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.brand_kits is
  'D219. One brand kit per workspace: the approved kit, the Brand Builder''s '
  'sources and questionnaire answers, and its latest draft awaiting approval. '
  'The never-say list lives on client_profiles.avoid.';

alter table public.brand_kits enable row level security;

drop policy if exists brand_kits_select_members on public.brand_kits;
create policy brand_kits_select_members
on public.brand_kits
for select
to authenticated
using (public.is_member_of(workspace_id));

grant select on public.brand_kits to authenticated;
revoke insert, update, delete on public.brand_kits from authenticated, anon;

-- Files the client gives the Brand Builder: their decks, documents, brand
-- guides and images, and reference images they point to. Private; read and
-- written only by the server, under <workspace id>/<uuid>.<ext>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'brand-sources',
  'brand-sources',
  false,
  10485760,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
    'text/markdown',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do nothing;
