-- Validate once per revision, render for ever; and a human review that cannot
-- outlive the thing it reviewed (D168).
--
-- ============================================================================
-- What was wrong
-- ============================================================================
--
-- `read-report-view.ts` ran the brand check on every render and said so in its
-- own comment: "one model call per brief, per render". Opening a report,
-- refreshing it, expanding a brief or printing it each billed a fresh
-- assessment of text that had not changed. Three briefs, four page views,
-- twelve paid calls, one actual question.
--
-- The same comment named the correct fix — "persist the verdict beside its
-- brief" — and warned against the wrong one: a cache here, "where the cache
-- key would quietly have to decide what counts as the same brief". These two
-- tables are the first. `brand-validation.ts` is what makes it safe: the key is
-- not invented alongside the data, it is a SHA-256 digest of the exact bytes
-- the paid call saw.
--
-- ============================================================================
-- Why the assessment is stored and the verdict is not
-- ============================================================================
--
-- `assessment` holds the model's reply and nothing more. `objectiveViolations`
-- and `brandVerdictFrom` are recomputed from it on every read, which buys two
-- properties worth the extra work:
--
--   * Tightening our own non-negotiables takes effect immediately, with no
--     paid call and no backfill. A new objective rule applies to every stored
--     assessment the next time anybody reads one.
--   * A stored row cannot hold a verdict that disagrees with the code that
--     would produce it today. There is no second source of truth for what
--     `passed` means.
--
-- ============================================================================
-- Failures are not storable, by design rather than by discipline
-- ============================================================================
--
-- `assessment` is `not null`. `assessBrand` returns null for a provider error,
-- a timeout, a refusal, a spend cap or an unparseable reply, and **none of
-- those may become a row**: a stored null would freeze a transient failure into
-- a permanent "not checked", and every later read would fail closed without
-- anybody deciding to retry. The column being not-null means a writer cannot
-- make that mistake even deliberately.
--
-- An absent row therefore means exactly one thing: this brief, at this
-- revision, has no assessment. The seam reads that as `not-checked` and the
-- guarantee gate refuses it.
--
-- ============================================================================
-- The unique constraint IS the idempotency protection
-- ============================================================================
--
-- `(report_id, brief_revision, brand_revision, policy_version)` is unique. A
-- second validation of an unchanged brief under an unchanged profile and an
-- unchanged policy is not an error for application code to handle — it is a row
-- that cannot exist. Two concurrent authorised validations race to the same key
-- and one loses at the database, which is the only layer where that race can
-- actually be settled.
--
-- It is also, deliberately, what the review table points at.

create table if not exists public.brand_validations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  -- Which report's brief. Not null, unlike `drafts.report_id`: a brand
  -- assessment with no report is an assessment of nothing readable.
  report_id uuid not null references public.niche_reports (id) on delete cascade,
  -- SHA-256 hex of `briefAsText(idea)` — the exact text the prompt carried.
  -- Not of the VideoIdea object, which would be sensitive to fields the
  -- assessor never sees and would invalidate sound assessments for free.
  brief_revision text not null check (brief_revision ~ '^[0-9a-f]{64}$'),
  -- SHA-256 hex of `requirementsBrief(requirements)` — the business's own
  -- words, as sent.
  brand_revision text not null check (brand_revision ~ '^[0-9a-f]{64}$'),
  -- BRAND_VALIDATION_POLICY_VERSION at the time of the call. Master §16.1: an
  -- old approval is never silently reinterpreted under a new policy.
  policy_version text not null check (char_length(policy_version) > 0),
  -- The model's parsed reply. See the note above on why no verdict is stored.
  assessment jsonb not null,
  -- Which model answered. Recorded beside the reply rather than inferred from
  -- the policy version, because the two can move independently and a reader
  -- asking "what said this" should not have to consult a changelog.
  model text not null,
  created_at timestamptz not null default now(),
  constraint brand_validations_one_per_revision
    unique (report_id, brief_revision, brand_revision, policy_version)
);

-- The read every render performs is "everything stored for one report", and the
-- unique constraint's index leads with `report_id`, so no second index exists
-- for it. Adding one would be an index nothing uses.

-- ============================================================================
-- brand_reviews — the human decision, and why it cannot float free
-- ============================================================================
--
-- The composite foreign key is the line worth reading twice. A review
-- references `brand_validations` by its **whole revision key**, so:
--
--   * A review of a brief nobody validated is unrepresentable. "A person
--     approved it" can never stand in for "the check ran" — D126's rule, that
--     an unrun check is never a clean one, enforced in the schema rather than
--     in a reviewer's judgement.
--   * **Approval is revision-bound by construction.** Edit the brief and the
--     new revision has no validation and therefore no review; change the
--     profile or bump the policy and the same holds. No stale approval survives
--     a change, and nothing had to remember to invalidate it.
--
-- `drafts_approved_passed` is the precedent: a rule that must hold from
-- anywhere, including from us, belongs in a constraint rather than in a policy
-- or in application code.
--
-- ## What an approval does NOT do
--
-- It does not produce a `passed` brand verdict and it does not touch the
-- guarantee gate. `CheckVerdict` is computed from the assessment every time it
-- is read, and no column here feeds it. A reviewer accepting a brief whose
-- assessment is `uncertain` records that a person accepted it — it does not
-- convert the machine's answer, because that is precisely the bypass the
-- directive forbids and the one the predecessor project's gate died of.
--
-- Append-only: a second decision is a second row, and the latest by
-- `reviewed_at` is the current one. A reviewer changing their mind is part of
-- the record rather than an edit to it.

create table if not exists public.brand_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  report_id uuid not null references public.niche_reports (id) on delete cascade,
  brief_revision text not null check (brief_revision ~ '^[0-9a-f]{64}$'),
  brand_revision text not null check (brand_revision ~ '^[0-9a-f]{64}$'),
  policy_version text not null check (char_length(policy_version) > 0),
  decision text not null check (decision in ('approved', 'rejected', 'revision-requested')),
  -- Required, and required to contain something. "Why" is the whole value of a
  -- human review: a decision with no rationale is a timestamp, and an auditor
  -- reading it a month later learns nothing a boolean would not have told them.
  rationale text not null check (char_length(btrim(rationale)) > 0),
  -- Nullable, and null does not mean "nobody". A review row always has
  -- `reviewed_at`; a null reviewer means the account has since been deleted,
  -- which `post_moves.moved_by` and `drafts.approved_by` already handle the
  -- same way. Not-null would render the honest answer unrepresentable.
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz not null default now(),
  constraint brand_reviews_needs_its_validation
    foreign key (report_id, brief_revision, brand_revision, policy_version)
    references public.brand_validations
      (report_id, brief_revision, brand_revision, policy_version)
    on delete cascade
);

-- One report's reviews, newest first — the question the studio asks, and the
-- only one it asks.
create index if not exists brand_reviews_report_reviewed_idx
  on public.brand_reviews (report_id, reviewed_at desc);

-- ============================================================================
-- record_brand_review — the member's decision, with the refusal attached
-- ============================================================================
--
-- `security definer` because `authenticated` has no insert grant on
-- `brand_reviews` at all. This function is the only way a person's decision
-- reaches a row, which is what makes the membership check unavoidable rather
-- than conventional — the shape `approve_draft` uses, and the rule
-- `20261119070000_definer_functions_are_authenticated_only.sql` applies from
-- the other side.
--
-- **It returns a refusal rather than raising one**, as `approve_draft` does and
-- for its reason: a refusal here is a working control, not a fault, and an
-- exception would reach the client as a 400 carrying a PostgREST error body
-- that quotes the statement it refused.
create or replace function public.record_brand_review(
  p_report_id uuid,
  p_brief_revision text,
  p_brand_revision text,
  p_policy_version text,
  p_decision text,
  p_rationale text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  validation public.brand_validations;
  saved public.brand_reviews;
begin
  select * into validation
  from public.brand_validations
  where report_id = p_report_id
    and brief_revision = p_brief_revision
    and brand_revision = p_brand_revision
    and policy_version = p_policy_version;

  -- One sentence for "no such validation" and for "not yours". A different
  -- message for the second would confirm to a stranger that the id is real,
  -- which is the rule the report route already follows with its 404. It also
  -- covers the honest case: the brief changed while the reviewer had it open,
  -- so the revision they decided about no longer exists.
  if not found or not public.is_member_of(validation.workspace_id) then
    return jsonb_build_object(
      'ok', false,
      'reason', 'That brief could not be found, or it has changed since you opened it.'
    );
  end if;

  if p_decision not in ('approved', 'rejected', 'revision-requested') then
    return jsonb_build_object('ok', false, 'reason', 'That is not a decision we record.');
  end if;

  if btrim(coalesce(p_rationale, '')) = '' then
    -- Named plainly, because this is the field a reviewer is likeliest to skip
    -- and the one an auditor most needs.
    return jsonb_build_object(
      'ok', false,
      'reason', 'A review needs a reason. Say why, in your own words.'
    );
  end if;

  insert into public.brand_reviews (
    workspace_id, report_id, brief_revision, brand_revision, policy_version,
    decision, rationale, reviewed_by
  )
  values (
    validation.workspace_id, p_report_id, p_brief_revision, p_brand_revision,
    p_policy_version, p_decision, btrim(p_rationale), auth.uid()
  )
  returning * into saved;

  return jsonb_build_object(
    'ok', true,
    'reason', null,
    'decision', saved.decision,
    'reviewedAt', saved.reviewed_at
  );
end;
$$;

-- ============================================================================
-- Row-level security
-- ============================================================================
--
-- Members read both tables: a gate whose verdicts are invisible is the
-- predecessor project's gate, and a reviewer cannot review what they cannot
-- see. There is **no insert, update or delete policy on either** — an absent
-- policy denies, and that is deliberate rather than unfinished. Validations are
-- written by the service role, because the agent wrote them; reviews are
-- written only through `record_brand_review`.

alter table public.brand_validations enable row level security;
alter table public.brand_reviews enable row level security;

drop policy if exists brand_validations_select_members on public.brand_validations;

create policy brand_validations_select_members
on public.brand_validations
for select
to authenticated
using (public.is_member_of(workspace_id));

drop policy if exists brand_reviews_select_members on public.brand_reviews;

create policy brand_reviews_select_members
on public.brand_reviews
for select
to authenticated
using (public.is_member_of(workspace_id));

grant select on public.brand_validations to authenticated;
grant select on public.brand_reviews to authenticated;

revoke insert, update, delete on public.brand_validations from authenticated, anon;
revoke insert, update, delete on public.brand_reviews from authenticated, anon;

-- `public` is named as well as the roles, because `public` is the default
-- grantee for a new function: an ungranted function is in practice a granted
-- one.
revoke all on function public.record_brand_review(uuid, text, text, text, text, text)
  from public, anon;
grant execute on function public.record_brand_review(uuid, text, text, text, text, text)
  to authenticated;

comment on table public.brand_validations is
  'One row per brand assessment, keyed by the digest of what the paid call '
  'actually saw (D168). The unique constraint is the idempotency protection: a '
  'second validation of an unchanged brief under an unchanged profile and an '
  'unchanged policy is a row that cannot exist, so no render can bill twice '
  'for one question.';

comment on column public.brand_validations.assessment is
  'The model reply, parsed. No verdict is stored: objectiveViolations and '
  'brandVerdictFrom are recomputed on every read, so tightening our own '
  'non-negotiables takes effect without a paid call and a stored row can never '
  'hold a verdict the current code disagrees with.';

comment on table public.brand_reviews is
  'A person''s decision about one validated brief, append-only (D168). The '
  'composite foreign key makes approval revision-bound by construction: edit '
  'the brief, change the profile or bump the policy and the new revision has no '
  'validation and therefore no review, so no stale approval survives a change. '
  'An approval records that a person accepted a brief; it never converts the '
  'machine verdict and never touches the guarantee gate.';
