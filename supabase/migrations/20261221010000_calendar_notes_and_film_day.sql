-- ============================================================================
-- D214 · Calendar notes, and a filming day for an approved idea
-- ============================================================================
--
-- Two things the calendar could not hold:
--
-- 1. **The client's own key dates** — a promo, a season, an event — up to a
--    year ahead. Sprout's calendar notes are the model: a dated line that
--    anchors the plan and keeps a gap from looking empty. US holidays are
--    computed in the app and are not stored here.
-- 2. **When an approved idea will be filmed.** `drafts.film_on` is a plan,
--    not a schedule: nothing posts from it, and clearing it is always allowed.
--
-- Same shape as D189 and D192: the table is select-only to members, and every
-- write goes through a `security definer` function that checks membership and
-- validates the input. Additive only.

create table if not exists public.calendar_notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  note_date date not null,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  kind text not null default 'event' check (kind in ('event', 'promo', 'season', 'reminder')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.calendar_notes is
  'D214. A client''s own key dates on the calendar. Not posts, and nothing posts from them.';

create index if not exists calendar_notes_workspace_date
  on public.calendar_notes (workspace_id, note_date);

alter table public.calendar_notes enable row level security;

drop policy if exists calendar_notes_select_members on public.calendar_notes;

create policy calendar_notes_select_members
on public.calendar_notes
for select
to authenticated
using (public.is_member_of(workspace_id));

revoke all on public.calendar_notes from anon, authenticated;
grant select on public.calendar_notes to authenticated;

create or replace function public.add_calendar_note(
  workspace_id uuid,
  note_date date,
  title text,
  kind text default 'event'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_title text := btrim(coalesce(title, ''));
  clean_kind text := coalesce(nullif(btrim(coalesce(kind, '')), ''), 'event');
  new_id uuid;
begin
  if not public.is_member_of(add_calendar_note.workspace_id) then
    return jsonb_build_object('ok', false, 'id', null, 'reason', 'That workspace could not be found.');
  end if;

  if char_length(clean_title) < 1 or char_length(clean_title) > 80 then
    return jsonb_build_object('ok', false, 'id', null, 'reason', 'A note needs between 1 and 80 characters.');
  end if;

  if clean_kind not in ('event', 'promo', 'season', 'reminder') then
    return jsonb_build_object('ok', false, 'id', null, 'reason', 'That kind of note is not one we know.');
  end if;

  if note_date is null
     or note_date < current_date - 31
     or note_date > current_date + 400 then
    return jsonb_build_object(
      'ok', false,
      'id', null,
      'reason', 'Pick a date between a month ago and a year from now.'
    );
  end if;

  insert into public.calendar_notes (workspace_id, note_date, title, kind, created_by)
  values (add_calendar_note.workspace_id, note_date, clean_title, clean_kind, auth.uid())
  returning id into new_id;

  return jsonb_build_object('ok', true, 'id', new_id, 'reason', null);
end;
$$;

revoke all on function public.add_calendar_note(uuid, date, text, text) from public, anon;
grant execute on function public.add_calendar_note(uuid, date, text, text) to authenticated;

create or replace function public.delete_calendar_note(note_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  note public.calendar_notes;
begin
  select * into note from public.calendar_notes where id = note_id;

  if not found or not public.is_member_of(note.workspace_id) then
    return jsonb_build_object('ok', false, 'id', null, 'reason', 'That note could not be found.');
  end if;

  delete from public.calendar_notes where id = note.id;

  return jsonb_build_object('ok', true, 'id', note.id, 'reason', null);
end;
$$;

revoke all on function public.delete_calendar_note(uuid) from public, anon;
grant execute on function public.delete_calendar_note(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- The filming day
-- ---------------------------------------------------------------------------

alter table public.drafts
  add column if not exists film_on date;

comment on column public.drafts.film_on is
  'D214. The day the client plans to film this approved idea. A plan, not a schedule: nothing posts from it.';

create or replace function public.set_film_day(draft_id uuid, day date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  draft public.drafts;
begin
  select * into draft from public.drafts where id = draft_id;

  if not found or not public.is_member_of(draft.workspace_id) then
    return jsonb_build_object('ok', false, 'id', null, 'reason', 'That idea could not be found.');
  end if;

  if draft.status <> 'approved' then
    return jsonb_build_object(
      'ok', false,
      'id', draft.id,
      'reason', 'Only an idea you approved can get a filming day.'
    );
  end if;

  -- Null clears it. A day must be ahead, within a year.
  if day is not null and (day < current_date - 1 or day > current_date + 366) then
    return jsonb_build_object(
      'ok', false,
      'id', draft.id,
      'reason', 'Pick a day between today and a year from now.'
    );
  end if;

  update public.drafts set film_on = day where id = draft.id;

  return jsonb_build_object('ok', true, 'id', draft.id, 'reason', null);
end;
$$;

revoke all on function public.set_film_day(uuid, date) from public, anon;
grant execute on function public.set_film_day(uuid, date) to authenticated;
