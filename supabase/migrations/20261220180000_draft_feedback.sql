-- ============================================================================
-- D189 · A client can turn an idea down, and say why
-- ============================================================================
--
-- Review could only say yes. An idea the client would never film sat in the
-- queue for ever, and the reason they would not film it — the one thing the
-- agents most need to hear — was never written down anywhere.
--
-- This adds the "no" and keeps the "why": `decline_draft` moves a draft from
-- `needs-review` to `rejected` (a status the drafts table already allows) and
-- records the client's reasons in `draft_feedback`. The reasons are a fixed
-- list so they can be counted, plus an optional note in the client's words.
--
-- Additive only, per the migration-safety gate: one table, one function.
--
-- The shape is `approve_draft`'s on purpose: security definer, membership
-- checked inside, one sentence for "not found" and "not yours", idempotent on
-- a repeat, and no insert or update grant on either table for `authenticated`
-- — the function is the only door.

create table if not exists public.draft_feedback (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  draft_id uuid not null references public.drafts (id) on delete cascade,
  decided_by uuid references public.profiles (id) on delete set null,
  decision text not null default 'declined' check (decision in ('declined')),
  reasons text[] not null default '{}'
    check (
      reasons <@ array[
        'not-my-audience',
        'claim-too-strong',
        'cannot-film',
        'off-brand',
        'done-before',
        'not-interested'
      ]::text[]
    ),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  -- A "no" with nothing attached teaches nobody anything. The screen asks for
  -- at least one reason; this makes the database ask too.
  constraint draft_feedback_says_why check (cardinality(reasons) > 0 or note is not null)
);

create index if not exists draft_feedback_workspace_created
  on public.draft_feedback (workspace_id, created_at desc);

create unique index if not exists draft_feedback_one_per_draft
  on public.draft_feedback (draft_id);

alter table public.draft_feedback enable row level security;

drop policy if exists draft_feedback_select_members on public.draft_feedback;

create policy draft_feedback_select_members
on public.draft_feedback
for select
to authenticated
using (public.is_member_of(workspace_id));

revoke all on public.draft_feedback from anon, authenticated;
grant select on public.draft_feedback to authenticated;

create or replace function public.decline_draft(
  draft_id uuid,
  reasons text[],
  note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  draft public.drafts;
  clean_note text := nullif(btrim(coalesce(note, '')), '');
begin
  select * into draft from public.drafts where id = draft_id;

  if not found or not public.is_member_of(draft.workspace_id) then
    return jsonb_build_object(
      'ok', false,
      'status', null,
      'reason', 'That draft could not be found.'
    );
  end if;

  -- Idempotent, like approve_draft: a double-click is not an error.
  if draft.status = 'rejected'
     and exists (select 1 from public.draft_feedback f where f.draft_id = decline_draft.draft_id) then
    return jsonb_build_object('ok', true, 'status', draft.status, 'reason', null);
  end if;

  if draft.status <> 'needs-review' then
    return jsonb_build_object(
      'ok', false,
      'status', draft.status,
      'reason', 'This draft is no longer waiting for a decision.'
    );
  end if;

  if coalesce(cardinality(reasons), 0) = 0 and clean_note is null then
    return jsonb_build_object(
      'ok', false,
      'status', draft.status,
      'reason', 'Pick at least one reason, or write a short note.'
    );
  end if;

  insert into public.draft_feedback (workspace_id, draft_id, decided_by, reasons, note)
  values (draft.workspace_id, draft.id, auth.uid(), coalesce(reasons, '{}'), left(clean_note, 500));

  update public.drafts set status = 'rejected' where id = draft.id;

  return jsonb_build_object('ok', true, 'status', 'rejected', 'reason', null);
end;
$$;

revoke all on function public.decline_draft(uuid, text[], text) from public, anon;
grant execute on function public.decline_draft(uuid, text[], text) to authenticated;

comment on table public.draft_feedback is
  'D189. Why a client turned an idea down: fixed reasons plus an optional note. Written only by decline_draft.';
