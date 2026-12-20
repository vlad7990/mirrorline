-- ============================================================================
-- D192 · Take back a decision, and fix a title before approving it
-- ============================================================================
--
-- Two things Review could not do:
--
-- 1. **Undo.** A wrong click on "Approve to film" or "Decline" was final.
--    `undo_draft_decision` puts the draft back to `needs-review` within two
--    minutes of the decision, and only while nothing has been made from it
--    (no render points at it). A decline's feedback row is deleted with it,
--    so the agents do not learn from a "no" the client took back.
--
-- 2. **Reword before approving.** SPIK's "Three ABS Codes That Always…" had
--    a fixable title and the only options were approve it as written or throw
--    it away. `revise_draft_title` stores a new title, the rebuilt body and a
--    fresh Originality Gate verdict.
--
--    **The gate runs in the app, so this function is service-role only.** If
--    `authenticated` could call it, a hand-made request could store any
--    verdict it liked and `approve_draft` would believe it — the database's
--    guarantee that an approved draft passed the gate (`drafts_approved_passed`)
--    would rest on a value the caller chose. The server action checks the
--    caller's membership, runs the gate and the claim check, then calls this
--    with the service key. It also refuses anything but a `passed` verdict.
--
--    `original_title` keeps the title the agent wrote, set on the first
--    revision, because Review matches a draft to its idea in the report by
--    title — a renamed draft would otherwise lose its hook, beats and shot list.
--
-- Additive only: one nullable column, two functions.

alter table public.drafts
  add column if not exists original_title text;

comment on column public.drafts.original_title is
  'D192. The title the script agent wrote, kept when the client revises it. Null until the first revision.';

create or replace function public.undo_draft_decision(draft_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  draft public.drafts;
  decided_at timestamptz;
begin
  select * into draft from public.drafts where id = draft_id;

  if not found or not public.is_member_of(draft.workspace_id) then
    return jsonb_build_object('ok', false, 'status', null, 'reason', 'That draft could not be found.');
  end if;

  if draft.status = 'needs-review' then
    return jsonb_build_object('ok', true, 'status', draft.status, 'reason', null);
  end if;

  if draft.status = 'approved' then
    decided_at := draft.approved_at;
  elsif draft.status = 'rejected' then
    select f.created_at into decided_at
    from public.draft_feedback f
    where f.draft_id = undo_draft_decision.draft_id;
    -- A `rejected` draft with no client feedback was set aside by an agent.
    -- That is not the client's decision to take back.
    if decided_at is null then
      return jsonb_build_object(
        'ok', false,
        'status', draft.status,
        'reason', 'An agent set this one aside, so there is nothing to undo.'
      );
    end if;
  else
    return jsonb_build_object(
      'ok', false,
      'status', draft.status,
      'reason', 'This draft cannot be put back in the queue.'
    );
  end if;

  if decided_at < now() - interval '2 minutes' then
    return jsonb_build_object(
      'ok', false,
      'status', draft.status,
      'reason', 'Undo is only available for two minutes after a decision.'
    );
  end if;

  if exists (select 1 from public.renders r where r.draft_id = undo_draft_decision.draft_id) then
    return jsonb_build_object(
      'ok', false,
      'status', draft.status,
      'reason', 'A clip has already been made from this idea, so the approval stands.'
    );
  end if;

  delete from public.draft_feedback f where f.draft_id = undo_draft_decision.draft_id;

  update public.drafts
  set status = 'needs-review',
      approved_at = null,
      approved_by = null
  where id = draft.id;

  return jsonb_build_object('ok', true, 'status', 'needs-review', 'reason', null);
end;
$$;

revoke all on function public.undo_draft_decision(uuid) from public, anon;
grant execute on function public.undo_draft_decision(uuid) to authenticated;

create or replace function public.revise_draft_title(
  draft_id uuid,
  new_title text,
  new_body text,
  new_originality jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  draft public.drafts;
  clean_title text := btrim(coalesce(new_title, ''));
begin
  select * into draft from public.drafts where id = draft_id;

  if not found then
    return jsonb_build_object('ok', false, 'status', null, 'reason', 'That draft could not be found.');
  end if;

  if draft.status <> 'needs-review' then
    return jsonb_build_object(
      'ok', false,
      'status', draft.status,
      'reason', 'This draft is no longer waiting for a decision.'
    );
  end if;

  if char_length(clean_title) < 3 or char_length(clean_title) > 140 then
    return jsonb_build_object(
      'ok', false,
      'status', draft.status,
      'reason', 'A title needs between 3 and 140 characters.'
    );
  end if;

  -- Belt and braces: the action only calls this with a passing verdict, and
  -- the function refuses anything else, so even the service key cannot store
  -- a revision the gate refused.
  if coalesce(new_originality ->> 'outcome', '') <> 'passed' then
    return jsonb_build_object(
      'ok', false,
      'status', draft.status,
      'reason', 'The Originality Gate did not pass the new wording.'
    );
  end if;

  update public.drafts
  set original_title = coalesce(draft.original_title, draft.title),
      title = clean_title,
      body = coalesce(nullif(btrim(new_body), ''), draft.body),
      originality = new_originality,
      originality_outcome = 'passed'
  where id = draft.id;

  return jsonb_build_object('ok', true, 'status', draft.status, 'reason', null);
end;
$$;

-- Service role only. See the header: the verdict is computed in the app, so a
-- caller who could reach this directly could choose their own verdict.
revoke all on function public.revise_draft_title(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.revise_draft_title(uuid, text, text, jsonb) to service_role;
