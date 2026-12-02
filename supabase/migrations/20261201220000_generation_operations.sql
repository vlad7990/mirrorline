-- Durable generation operations: idempotency, reservations, and an outcome you
-- can still read after the process that started it has gone.
--
-- ============================================================================
-- Why this is not a column on `agent_runs` (D146)
-- ============================================================================
--
-- `agent_runs` is the **historical execution and cost-evidence ledger**. Its
-- own header says what it is for — one row per finished run, append-only, with
-- writes revoked from `authenticated` and `anon` so that "a row a client could
-- write would be research nobody did or a cost somebody typed".
--
-- Three things it cannot carry, and each is load-bearing:
--
-- 1. **A uniqueness constraint for an idempotency key.** `agent_runs` has no
--    such column and must not grow one: it holds *many* rows per workspace per
--    month by design, and a unique key over it would be a constraint on a
--    table whose purpose is repetition.
-- 2. **An open reservation.** A ledger records what was spent. A reservation
--    records what *might* be spent. Putting both in `usd` would make "what did
--    we spend" and "what might we spend" the same column, and the cap reads
--    that column.
-- 3. **A mutable provider-operation state.** An append-only ledger cannot
--    model a job that is submitted, then unknown, then reconciled.
--
-- So: a second table, additive, with the ledger left exactly as it is. When an
-- operation settles, the **cost** still goes to `agent_runs` — `agent_run_id`
-- links the two — and the reservation is released. There is one place to read
-- for history and one for work in flight, and `reserve_generation` is the only
-- thing that reads both.
--
-- ============================================================================
-- What is **not** claimed here
-- ============================================================================
--
-- * **Not exactly-once remote execution.** No provider contract we hold offers
--   it. What this gives is at-most-one *submission per idempotency key per
--   workspace*, enforced by a unique index, plus a row that exists **before**
--   the submission so a lost response leaves evidence rather than silence.
-- * **Not a per-asset provenance record.** That is still absent, and VIDEO's
--   storage bucket and its RLS review remain the authoritative answer. This
--   table records the *operation*, not the file.
-- * **Not a cancellation capability.** The `cancellation` column records what
--   we asked for and what we were told. Our xAI adapter implements no cancel
--   call, so `requested` is followed by `unsupported` and never by `confirmed`
--   — see `reconcile.ts`.
--
-- Additive throughout: one new table, its indexes, its policies, and two new
-- functions. Nothing existing is dropped, renamed, or changed.

-- ============================================================================
-- The table
-- ============================================================================

create table if not exists public.generation_operations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,

  -- The caller's key for "this one piece of work". Scoped to the workspace by
  -- the unique index below, never globally: two workspaces choosing the same
  -- key is a coincidence, not a conflict, and a global key would let one
  -- workspace's choice collide with another's.
  idempotency_key text not null,

  -- A hash of the request's meaning, so the same key arriving with *different*
  -- parameters is a conflict rather than a silent acceptance of whichever
  -- arrived second. Never the prompt itself — `agent_runs.reason`'s rule
  -- (18 §3.3) is that the client's text does not go next to an identifier, and
  -- a fingerprint is what lets two requests be compared without storing either.
  request_fingerprint text not null,

  -- Master §16.3's three classes. Stored at creation and never updated, which
  -- is VT-05's "immutable per artifact lineage" expressed as the absence of an
  -- UPDATE path rather than as a trigger forbidding one.
  content_class text not null,

  -- Which version of the publication policy was in force when this was
  -- authorised. Not the rules themselves — those live in master §16.3 and in
  -- `content-class.ts` — but the *version*, so an operation authorised under
  -- rules this build no longer knows is reconciled by a person instead of
  -- automatically. `reconcile.ts` fails closed on an unrecognised value.
  generation_policy text not null,

  provider text not null,
  -- The provider's own id for the job, or null when it never told us. Null is
  -- the state a lost submission response leaves behind, and it is the reason
  -- `status` has a `submission_unknown` value: a null here plus a `submitted`
  -- status would be a row that looks reconcilable and is not.
  provider_operation_id text,

  status text not null default 'reserved',
  -- Deliberately **not** folded into `status`. "We asked to cancel", "the
  -- provider confirmed a cancellation" and "we stopped waiting" are three
  -- different facts, and the third is the one that gets mistaken for the
  -- second. A single column would force that mistake at write time.
  cancellation text not null default 'none',
  -- And money is a third axis. An operation can be finished and its bill
  -- unresolved, which is exactly when a reservation must **not** be released.
  billing_outcome text not null default 'unknown',

  -- What the caller authorised for this one request (D143's `maxSpendUsd`).
  max_spend_usd numeric(10, 6) not null,
  -- What is held against the workspace's ceiling while this is in flight.
  -- Zeroed only when the financial outcome is resolved, never merely when the
  -- work stops.
  reserved_usd numeric(10, 6) not null default 0,
  -- What it actually cost, once that is known. Null is "not yet", and it is a
  -- different fact from 0.00, which is "it cost nothing" — a refusal.
  settled_usd numeric(10, 6),

  -- The ledger row this settled into, when it settled. `on delete set null`
  -- rather than cascade: losing a ledger row must not delete the operation
  -- record that proves money may have moved.
  agent_run_id uuid references public.agent_runs (id) on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  resolved_at timestamptz
);

comment on table public.generation_operations is
  'Work in flight and its financial exposure. agent_runs stays the historical '
  'cost ledger; this table holds idempotency, reservations and provider '
  'operation state. One row per workspace per idempotency key.';

-- ============================================================================
-- The constraints, each in a guarded block so the file is re-runnable
-- ============================================================================

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'generation_operations_status_check') then
    alter table public.generation_operations
      add constraint generation_operations_status_check
      check (status in (
        'reserved',
        'submitted',
        'submission_unknown',
        'succeeded',
        'refused',
        'failed',
        'cancelled',
        'abandoned'
      ));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'generation_operations_cancellation_check') then
    alter table public.generation_operations
      add constraint generation_operations_cancellation_check
      check (cancellation in ('none', 'requested', 'confirmed', 'unsupported'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'generation_operations_billing_check') then
    alter table public.generation_operations
      add constraint generation_operations_billing_check
      check (billing_outcome in ('unknown', 'none', 'settled', 'unresolved'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'generation_operations_content_class_check') then
    alter table public.generation_operations
      add constraint generation_operations_content_class_check
      check (content_class in ('preview_only', 'client_publishable', 'internal_marketing'));
  end if;

  -- ------------------------------------------------------------------------
  -- The money columns, and why `>= 0` is not enough on its own
  -- ------------------------------------------------------------------------
  --
  -- PostgreSQL's `numeric` accepts `'NaN'`, and treats it as **greater than
  -- every non-NaN value** so that numerics can be sorted and indexed. So
  -- `check (reserved_usd >= 0)` passes for NaN, and a NaN reservation would
  -- make every later `sum()` NaN — which, compared against a cap, refuses
  -- every request in the workspace forever. A cap that fails closed on
  -- garbage is still a cap that broke.
  --
  -- `<> 'NaN'` works because NaN compares *equal* to itself under those same
  -- rules, so the inequality is false for NaN and true for everything else.
  if not exists (select 1 from pg_constraint where conname = 'generation_operations_amounts_check') then
    alter table public.generation_operations
      add constraint generation_operations_amounts_check
      check (
        max_spend_usd >= 0
        and max_spend_usd <> 'NaN'::numeric
        and reserved_usd >= 0
        and reserved_usd <> 'NaN'::numeric
        and (settled_usd is null or (settled_usd >= 0 and settled_usd <> 'NaN'::numeric))
      );
  end if;

  -- An idempotency key short enough to be guessed is not one. 8 is the floor a
  -- caller cannot fall below by accident; 200 is the ceiling that stops a
  -- request body being pasted into an indexed column.
  if not exists (select 1 from pg_constraint where conname = 'generation_operations_key_length_check') then
    alter table public.generation_operations
      add constraint generation_operations_key_length_check
      check (length(idempotency_key) between 8 and 200);
  end if;

  -- A fingerprint is a hex digest and nothing else. The shape is checked here
  -- as well as in the application for `asset-file.ts`'s reason: a column that
  -- can only hold one shape cannot hold a prompt somebody pasted.
  if not exists (select 1 from pg_constraint where conname = 'generation_operations_fingerprint_check') then
    alter table public.generation_operations
      add constraint generation_operations_fingerprint_check
      check (request_fingerprint ~ '^[0-9a-f]{64}$');
  end if;

  -- A settled operation has a figure, and an unsettled one does not claim to.
  if not exists (select 1 from pg_constraint where conname = 'generation_operations_settled_pair_check') then
    alter table public.generation_operations
      add constraint generation_operations_settled_pair_check
      check (billing_outcome <> 'settled' or settled_usd is not null);
  end if;

  -- The release rule, as a constraint: a resolved bill holds nothing back.
  -- `unresolved` is deliberately absent from this list — that is the state in
  -- which a reservation *must* still be held.
  if not exists (select 1 from pg_constraint where conname = 'generation_operations_release_check') then
    alter table public.generation_operations
      add constraint generation_operations_release_check
      check (
        billing_outcome not in ('settled', 'none')
        or reserved_usd = 0
      );
  end if;
end $$;

-- ============================================================================
-- The indexes
-- ============================================================================

-- **The idempotency guarantee itself.** Workspace-scoped, unique, and the
-- reason a second concurrent request with the same key cannot produce a second
-- submission: one of the two transactions loses the insert. `enqueue.ts`'s
-- lesson, in `jobs_one_pending_per_kind`'s words — "the guarantee belongs in
-- the database, where it cannot be raced, and the read upstream becomes what
-- it should be: a way to say something useful".
create unique index if not exists generation_operations_idempotency
  on public.generation_operations (workspace_id, idempotency_key);

-- One local row per remote job. Without this, two rows could each claim the
-- same provider operation and a reconciliation would settle it twice.
create unique index if not exists generation_operations_provider_operation
  on public.generation_operations (provider, provider_operation_id)
  where provider_operation_id is not null;

-- The exposure read inside `reserve_generation`: this workspace's open
-- reservations. Partial, because a settled operation holds nothing and there
-- will be far more of those than of live ones.
create index if not exists generation_operations_open_reservations
  on public.generation_operations (workspace_id)
  where reserved_usd > 0;

-- What a reconciliation sweep looks for: operations that are not finished,
-- oldest first, so the longest-outstanding is handled first.
create index if not exists generation_operations_unresolved
  on public.generation_operations (status, created_at)
  where status in ('reserved', 'submitted', 'submission_unknown', 'abandoned');

-- The screen's read: this workspace, newest first.
create index if not exists generation_operations_workspace_created
  on public.generation_operations (workspace_id, created_at desc);

-- ============================================================================
-- Row-level security: members read their own, browsers write nothing
-- ============================================================================
--
-- The same shape `agent_runs` and `niche_reports` have, and for the same
-- reason stated on the day the table is created rather than in a later
-- migration that fixes it (D96, D115): these rows are written by code holding
-- the service-role key, and a client-side insert would be a **reservation
-- somebody granted themselves against their own ceiling**.
--
-- Reads are allowed because a cap the person paying cannot see is a cap they
-- have to trust, and "what is in flight" is half of that figure.

alter table public.generation_operations enable row level security;

drop policy if exists generation_operations_select_members on public.generation_operations;

create policy generation_operations_select_members
on public.generation_operations
for select
to authenticated
using (public.is_member_of(workspace_id));

grant select on public.generation_operations to authenticated;

-- D98's rule: name the role you mean. `from public` revokes the implicit grant
-- and leaves `anon`'s and `authenticated`'s direct grants untouched, so both
-- are named explicitly.
revoke insert, update, delete on public.generation_operations from authenticated, anon;

-- ============================================================================
-- reserve_generation — the atomic one
-- ============================================================================
--
-- Everything that makes a spending limit enforceable happens inside this
-- function, in one transaction:
--
-- 1. **Authorisation.** Membership, when there is a caller to check.
-- 2. **Validation.** Every number is finite and non-negative; the projection
--    is inside what the caller authorised.
-- 3. **A per-workspace advisory lock.** This is the part a unique index cannot
--    do. The index stops *the same key* twice; it does nothing about two
--    different keys racing for the last dollar of a shared ceiling. Both
--    transactions would read the same exposure, both would find room, and both
--    would insert — a cap exceeded with no error anywhere. The lock is held
--    for the transaction and is scoped to the workspace, so two workspaces
--    never wait on each other.
-- 4. **Exposure.** Settled spend this month *plus* every open reservation.
--    Checking only the ledger is the pre-flight check this replaces: it is
--    blind to the four requests that have been authorised and not yet billed.
-- 5. **The row, before any submission.** The only thing that makes a lost
--    provider response recoverable.
--
-- The cap and the month boundary are **parameters**, not constants here.
-- `generationCapUsd` reads an environment variable and `monthStartIso` decides
-- when a month starts; a second opinion in SQL is how two caps start
-- disagreeing about the first of the month.
create or replace function public.reserve_generation(
  p_workspace_id uuid,
  p_idempotency_key text,
  p_request_fingerprint text,
  p_content_class text,
  p_generation_policy text,
  p_provider text,
  p_max_spend_usd numeric,
  p_projected_usd numeric,
  p_monthly_cap_usd numeric,
  p_month_start timestamptz
)
returns public.generation_operations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.generation_operations;
  v_row public.generation_operations;
  v_settled numeric;
  v_reserved numeric;
begin
  -- ----------------------------------------------------------------------
  -- 1. Authorisation
  -- ----------------------------------------------------------------------
  --
  -- Execute is granted to `service_role` and revoked from `anon` and
  -- `authenticated`, so the ordinary path has no caller identity at all. The
  -- membership check is therefore conditional — and it is here anyway, for
  -- `delete_workspace`'s reason: defence in depth is what held when D98 found
  -- the grants were wider than the comment above them claimed.
  if auth.uid() is not null and not public.is_member_of(p_workspace_id) then
    raise exception 'reserve_generation requires membership of that workspace'
      using errcode = '42501';
  end if;

  if not exists (select 1 from public.workspaces w where w.id = p_workspace_id) then
    raise exception 'no such workspace' using errcode = '42501';
  end if;

  -- ----------------------------------------------------------------------
  -- 2. Validation. Every refusal has its own SQLSTATE, for D95's reason:
  --    the code is the contract, the message is for people.
  -- ----------------------------------------------------------------------
  if p_max_spend_usd is null
     or p_max_spend_usd <> p_max_spend_usd
     or p_max_spend_usd < 0
     or p_projected_usd is null
     or p_projected_usd <> p_projected_usd
     or p_projected_usd < 0
     or p_monthly_cap_usd is null
     or p_monthly_cap_usd <> p_monthly_cap_usd
     or p_monthly_cap_usd <= 0 then
    raise exception 'a spending figure was missing, negative, or not a number'
      using errcode = '45010';
  end if;

  if p_projected_usd > p_max_spend_usd then
    raise exception
      'this request projects $% and authorised only $%', p_projected_usd, p_max_spend_usd
      using errcode = '45011';
  end if;

  -- ----------------------------------------------------------------------
  -- 3. The lock, before the read it protects
  -- ----------------------------------------------------------------------
  --
  -- Taken before the idempotency lookup rather than after, so there is one
  -- read and one code path. A duplicate request waits for the lock it does not
  -- need, which costs a few milliseconds and removes a whole class of
  -- reasoning about what changed between two reads.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_workspace_id::text, 0)
  );

  -- ----------------------------------------------------------------------
  -- 4. Idempotency
  -- ----------------------------------------------------------------------
  select * into v_existing
  from public.generation_operations o
  where o.workspace_id = p_workspace_id
    and o.idempotency_key = p_idempotency_key;

  if found then
    -- Same key, **different request**. Returning the first operation would
    -- quietly deliver the wrong work; reserving again would double-spend. The
    -- only honest answer is a refusal the caller can tell apart.
    if v_existing.request_fingerprint <> p_request_fingerprint then
      raise exception 'that idempotency key is already in use for a different request'
        using errcode = '45012';
    end if;

    -- Same key, same request: hand back what exists. No second reservation, no
    -- second submission, and the caller cannot tell whether it was the first
    -- to ask — which is what idempotent means.
    return v_existing;
  end if;

  -- ----------------------------------------------------------------------
  -- 5. Exposure: what was spent, plus what might be
  -- ----------------------------------------------------------------------
  --
  -- `'media_generator'` is `MEDIA_AGENT` in `lib/generation/ledger.ts`. The
  -- duplication is real and is asserted by a test that reads both files,
  -- because a cap summing the wrong agent reads as a cap with room in it.
  select coalesce(sum(r.usd), 0) into v_settled
  from public.agent_runs r
  where r.workspace_id = p_workspace_id
    and r.agent = 'media_generator'
    and r.created_at >= p_month_start;

  select coalesce(sum(o.reserved_usd), 0) into v_reserved
  from public.generation_operations o
  where o.workspace_id = p_workspace_id
    and o.reserved_usd > 0;

  if v_settled + v_reserved + p_projected_usd > p_monthly_cap_usd then
    raise exception
      'the monthly media ceiling would be exceeded: $% settled, $% reserved, $% requested, $% cap',
      v_settled, v_reserved, p_projected_usd, p_monthly_cap_usd
      using errcode = '45013';
  end if;

  -- ----------------------------------------------------------------------
  -- 6. The row, before anything external happens
  -- ----------------------------------------------------------------------
  insert into public.generation_operations (
    workspace_id,
    idempotency_key,
    request_fingerprint,
    content_class,
    generation_policy,
    provider,
    status,
    max_spend_usd,
    reserved_usd
  ) values (
    p_workspace_id,
    p_idempotency_key,
    p_request_fingerprint,
    p_content_class,
    p_generation_policy,
    p_provider,
    'reserved',
    p_max_spend_usd,
    p_projected_usd
  )
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.reserve_generation(
  uuid, text, text, text, text, text, numeric, numeric, numeric, timestamptz
) from public;

revoke execute on function public.reserve_generation(
  uuid, text, text, text, text, text, numeric, numeric, numeric, timestamptz
) from anon, authenticated;

grant execute on function public.reserve_generation(
  uuid, text, text, text, text, text, numeric, numeric, numeric, timestamptz
) to service_role;

-- ============================================================================
-- advance_generation_operation — every state change, in one place
-- ============================================================================
--
-- One function rather than six, because the transitions constrain each other.
-- "Release the reservation" is not an operation a caller should be able to
-- perform on its own; it is a consequence of the bill being resolved, and a
-- separate `release_reservation` would be a function whose whole purpose is to
-- be called at the wrong time.
--
-- Every parameter except the id is nullable, and null means **leave it**. So a
-- submission records an operation id, a settlement records a cost, and a
-- cancellation request records only that — without any caller having to
-- restate the fields it is not changing, which is how a field gets cleared by
-- accident.
create or replace function public.advance_generation_operation(
  p_operation_id uuid,
  p_status text default null,
  p_provider_operation_id text default null,
  p_cancellation text default null,
  p_billing_outcome text default null,
  p_settled_usd numeric default null,
  p_agent_run_id uuid default null
)
returns public.generation_operations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.generation_operations;
  v_allowed text[];
  v_status text;
  v_cancellation text;
  v_billing text;
  v_settled numeric;
  v_reserved numeric;
begin
  -- Lock the row first. Two reconcilers finding the same abandoned operation
  -- is the ordinary case, not the exotic one — a sweep and a restart can both
  -- be looking at it — and the second must see the first's work.
  select * into v_row
  from public.generation_operations o
  where o.id = p_operation_id
  for update;

  if not found then
    raise exception 'no such generation operation' using errcode = '45014';
  end if;

  if auth.uid() is not null and not public.is_member_of(v_row.workspace_id) then
    raise exception 'advance_generation_operation requires membership of that workspace'
      using errcode = '42501';
  end if;

  -- ----------------------------------------------------------------------
  -- Status: forward only, and only along a listed edge
  -- ----------------------------------------------------------------------
  --
  -- `succeeded`, `refused` and `cancelled` are terminal: nothing moves out of
  -- them. `abandoned` is **not** terminal, deliberately — it means "we stopped
  -- waiting", and the only transitions out of it are the ones a reconciliation
  -- makes after learning what actually happened. Treating it as terminal would
  -- make "we gave up" indistinguishable from "it failed", which is the exact
  -- conflation this table exists to prevent.
  v_status := coalesce(p_status, v_row.status);

  if v_status <> v_row.status then
    v_allowed := case v_row.status
      when 'reserved' then
        array['submitted', 'submission_unknown', 'failed', 'refused', 'cancelled', 'abandoned']
      when 'submitted' then
        array['succeeded', 'refused', 'failed', 'cancelled', 'submission_unknown', 'abandoned']
      when 'submission_unknown' then
        array['succeeded', 'refused', 'failed', 'cancelled', 'abandoned']
      when 'failed' then
        array['abandoned']
      when 'abandoned' then
        array['succeeded', 'refused', 'failed', 'cancelled']
      else array[]::text[]
    end;

    if not (v_status = any(v_allowed)) then
      raise exception 'a generation operation cannot go from % to %', v_row.status, v_status
        using errcode = '45015';
    end if;
  end if;

  -- ----------------------------------------------------------------------
  -- Cancellation: a separate axis, also forward only
  -- ----------------------------------------------------------------------
  --
  -- `none → requested → confirmed | unsupported`, and nothing goes back.
  -- **`confirmed` is only ever written by a caller that has the provider's
  -- confirmation.** Stopping a local poll sets `status = 'abandoned'` and
  -- leaves this column alone; our xAI adapter implements no cancel call at
  -- all, so its honest terminal value here is `unsupported`.
  v_cancellation := coalesce(p_cancellation, v_row.cancellation);

  if v_cancellation <> v_row.cancellation then
    v_allowed := case v_row.cancellation
      when 'none' then array['requested']
      when 'requested' then array['confirmed', 'unsupported']
      else array[]::text[]
    end;

    if not (v_cancellation = any(v_allowed)) then
      raise exception 'a cancellation cannot go from % to %', v_row.cancellation, v_cancellation
        using errcode = '45016';
    end if;
  end if;

  -- ----------------------------------------------------------------------
  -- The bill: a third axis, and the one that releases money
  -- ----------------------------------------------------------------------
  --
  -- `unknown → none | settled | unresolved`, and `unresolved → settled` when
  -- somebody finally finds out. `settled` is terminal; a second settlement with
  -- a different figure is refused rather than overwritten, because the first
  -- figure is what a ledger row was written from.
  v_billing := coalesce(p_billing_outcome, v_row.billing_outcome);

  if v_billing <> v_row.billing_outcome then
    v_allowed := case v_row.billing_outcome
      when 'unknown' then array['none', 'settled', 'unresolved']
      when 'unresolved' then array['settled', 'none']
      else array[]::text[]
    end;

    if not (v_billing = any(v_allowed)) then
      raise exception 'a billing outcome cannot go from % to %', v_row.billing_outcome, v_billing
        using errcode = '45017';
    end if;
  end if;

  v_settled := coalesce(p_settled_usd, v_row.settled_usd);

  if p_settled_usd is not null then
    if p_settled_usd <> p_settled_usd or p_settled_usd < 0 then
      raise exception 'a settled cost must be a non-negative number' using errcode = '45010';
    end if;

    if v_row.settled_usd is not null and v_row.settled_usd <> p_settled_usd then
      raise exception
        'this operation already settled at $%, and cannot settle again at $%',
        v_row.settled_usd, p_settled_usd
        using errcode = '45018';
    end if;
  end if;

  if v_billing = 'settled' and v_settled is null then
    raise exception 'a settled operation needs a figure' using errcode = '45019';
  end if;

  -- ----------------------------------------------------------------------
  -- The release, as a consequence rather than a request
  -- ----------------------------------------------------------------------
  --
  -- Released when the bill is resolved — `settled` (we know what it cost) or
  -- `none` (it cost nothing: our own filter refused it, or the ceiling did).
  -- **Held on `unresolved`**, which is the whole point: an operation whose
  -- billing we cannot establish keeps its exposure, so the next request is
  -- refused rather than stacked on top of a cost that may yet appear.
  v_reserved := case
    when v_billing in ('settled', 'none') then 0
    else v_row.reserved_usd
  end;

  update public.generation_operations o
  set status = v_status,
      cancellation = v_cancellation,
      billing_outcome = v_billing,
      settled_usd = v_settled,
      reserved_usd = v_reserved,
      provider_operation_id = coalesce(p_provider_operation_id, o.provider_operation_id),
      agent_run_id = coalesce(p_agent_run_id, o.agent_run_id),
      submitted_at = case
        when o.submitted_at is null and v_status in ('submitted', 'submission_unknown')
          then now()
        else o.submitted_at
      end,
      resolved_at = case
        when o.resolved_at is null and v_status in ('succeeded', 'refused', 'cancelled')
          then now()
        else o.resolved_at
      end,
      updated_at = now()
  where o.id = p_operation_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.advance_generation_operation(
  uuid, text, text, text, text, numeric, uuid
) from public;

revoke execute on function public.advance_generation_operation(
  uuid, text, text, text, text, numeric, uuid
) from anon, authenticated;

grant execute on function public.advance_generation_operation(
  uuid, text, text, text, text, numeric, uuid
) to service_role;

comment on function public.reserve_generation(
  uuid, text, text, text, text, text, numeric, numeric, numeric, timestamptz
) is
  'Workspace-scoped idempotent reservation. Takes a per-workspace advisory '
  'lock, counts settled spend plus open reservations, and inserts the '
  'operation before any provider submission. The unique index stops the same '
  'key twice; this lock is what stops two different keys racing for the same '
  'last dollar.';

comment on function public.advance_generation_operation(
  uuid, text, text, text, text, numeric, uuid
) is
  'Every state change for one operation. Status, cancellation and billing are '
  'three independent forward-only axes, and the reservation is released only '
  'when the bill resolves — never merely because the work stopped.';
