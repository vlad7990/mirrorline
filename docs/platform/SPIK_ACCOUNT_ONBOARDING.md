# SPIK Automotive — account and workspace, owner-executable

**Nothing here has been executed.** No account created, no row written, no
production operation. This is the procedure for the owner to run.

Written 3 December 2026 by PLATFORM, as part of Execution Packet 1 §3. It
complements `docs/evidence/scan/SPIK_PREFLIGHT.md`, which covers the *scan*
(profile fields, spend, the review step). This covers the step before it: **a
separate authenticated account and an isolated workspace.**

> **This needs no new code.** The supported registration flow already does
> everything §3 asks for. Every claim below was verified against
> `app/(auth)/actions.ts`, `app/auth/callback/route.ts`,
> `app/app/onboarding/actions.ts` and
> `supabase/migrations/20261117180000_workspace_bootstrap.sql`. The one
> constraint that shapes the whole procedure is in §1.

---

## 1. Why this needs a second account, and not a second workspace

One auth user can own exactly **one** workspace, by two independent mechanisms:

1. `ensure_workspace_for_current_user` **returns the caller's existing owned
   workspace** rather than creating another. It is `ensure_`, not `create_`, and
   that is a deliberate double-submit fix.
2. `ensureWorkspace()` in `app/(auth)/actions.ts` returns early if the user has
   **any** membership at all (`.select('workspace_id').limit(1)`), so the RPC is
   not even called for an existing user.

And even if a second workspace were inserted by hand, `getOwnedWorkspace()`
resolves `order('created_at').limit(1)` — **the oldest owned workspace** — and
every studio screen reads through it. The result would be an account that owns
SPIK and cannot see it.

So: **a second auth user.** This is the smallest safe path, it needs no
migration and no code change, and it exercises the real tenant boundary rather
than simulating one. Multiple workspaces per user is Packet 3.

> **Do not** add a `memberships` row for the existing account as a shortcut. See
> the paragraph above for exactly what it would produce.

---

## 2. What the owner needs in hand first

| # | Thing | Notes |
|---|---|---|
| 1 | An **owner-controlled email address** that is not the one on the Maya account | A Gmail alias is sufficient and is stored verbatim by Supabase — e.g. `vbreygin+spik@gmail.com`. It must be an inbox you can open, because the confirmation link arrives there |
| 2 | A password of **at least 12 characters** | `MIN_PASSWORD_LENGTH = 12` in `app/(auth)/actions.ts`. Shorter is refused by the action, not only by the form |
| 3 | The workspace name to use | Suggested: `SPIK Automotive`. It becomes `workspaces.name` and appears in the studio |
| 4 | Which environment | **Production** (`mirrorline-eosin.vercel.app`) if this is the real first customer record; a preview deployment if this is a rehearsal. Pick one and stay on it — a preview and production are different databases |

Not needed for this procedure: `ANTHROPIC_API_KEY`, a worker, any Stripe
configuration. Those are the scan's preconditions, not the account's.

---

## 3. The procedure

Run these as the owner, in a browser. **Sign out of the Maya account first**, or
use a separate browser profile or a private window — step 3.1 is a sign-*up*
page, and the proxy redirects a signed-in visitor away from it
(`isAuthPath` + `middleware.ts`). That redirect is correct behaviour and would
look like the page being broken.

### 3.1 Create the account

1. Go to **`/sign-up`**.
2. Fill the four fields. These are the exact form names the action reads:
   - **Your name** (`name`) — the person, not the business. Becomes
     `profiles.full_name`.
   - **Work email** (`email`) — the alias from §2.
   - **Workspace name** (`workspace`) — `SPIK Automotive`.
   - **Password** (`password`) — 12+ characters.
3. **Tick the rights box** (`rights`). It is mandatory and the *server* enforces
   it, not just the form: non-negotiable 1, and `signUpWithPassword` refuses
   without it. There is no path to an account that skipped it.
4. Press **Create your workspace**.

**Expected result:** the page says *"Check your email for a link to confirm the
address."* That sentence means email confirmation is on, `signUp` returned a
user and **no session**, and therefore **no workspace exists yet**. This is
normal and is the usual path.

> If instead you land straight on the onboarding wizard, confirmation is off in
> that environment: the workspace was created immediately and you can skip to
> §3.3.

### 3.2 Confirm the address

1. Open the inbox for the alias and click the confirmation link.
2. It returns to **`/auth/callback`**, which exchanges the code for a session and
   then calls `ensureWorkspaceForCurrentUser()`.

**This is the moment the workspace is created.** `ensure_workspace_for_current_user`
runs as `security definer`, takes its identity from `auth.uid()`, and inserts the
`workspaces` row and the `owner` `memberships` row **in one statement** — so
there is no window in which a workspace exists that nobody owns.

**Expected result:** you arrive at the onboarding wizard, signed in as the new
account.

> If the link has expired, sign up again with the same details. The flow is
> idempotent on the workspace: a second confirmation does not make a second one.

### 3.3 Complete onboarding

Work through the wizard. It writes through `save_onboarding`, which — like every
mutating function in this schema — **takes no workspace id**: it resolves the
caller's own workspace, so there is no parameter in which to name somebody
else's.

**No payment and no paid AI call happens here.** Verified: there is no
Anthropic client, no model call and no Stripe call anywhere on the
sign-up → callback → onboarding path. The first paid action in the product is
the **Run scan** button on `/app/trends`, which is a separate, deliberate press
covered by `SPIK_PREFLIGHT.md`.

### 3.4 Verify the isolation (do this before anything else)

Four checks. The first three are a browser; the fourth is the one that actually
proves tenancy.

1. **Signed in as SPIK**, open `/app` and confirm the studio shows the SPIK
   workspace name and **no Maya data** — no Maya reports on `/app/trends`, no
   Maya posts on `/app/calendar`.
2. Open **`/api/export`** while signed in as SPIK. It returns a JSON file of
   "the rows your own account can read", read as the user with RLS applied.
   Confirm it contains the SPIK workspace and **nothing of Maya's**. This is the
   cheapest complete isolation check available, because it sweeps twelve tables
   at once.
3. **Sign out, sign in as the Maya account**, and confirm Maya's workspace,
   profile, reports and approvals are exactly as they were. Nothing in this
   procedure reads or writes Maya's rows; this confirms it.
4. **Cross-tenant probe.** Still signed in as Maya, take a SPIK report id (or
   workspace id) from step 2's export and request
   `/app/report/<that-spik-report-id>`. It must return the ordinary **not-found**
   page — not an error, and not the report. The route is deliberately unable to
   tell "another workspace's report" from "no such report", so a 404 here is the
   correct and complete answer.

If any of the four does not behave as described, **stop and report it** rather
than continuing — that is a tenancy finding, and it is more important than the
demonstration.

---

## 4. What this procedure does *not* give you

Stated so none of it is assumed:

- **No way to see both workspaces at once.** You sign in as one or the other.
  That is Packet 3 (workspace listing, selection and an explicit active
  workspace).
- **No administrative view.** There is no platform administrator identity yet,
  and `/admin/*` is closed to everybody as of P0. That is Packet 2 and Packet 4.
- **No scan.** This produces an empty, isolated workspace ready for a profile.
  The scan is `SPIK_PREFLIGHT.md`, and it is the step with a bill attached.
- **No entitlement or plan.** There is no subscription schema in the tree, so
  the account carries no plan and the spend cap it is subject to is the global
  default (`DEFAULT_MONTHLY_CAP_USD = 20`), not a per-tenant one.

---

## 5. If the supported flow does not work

The flow was read end to end and nothing in it requires a change. The two
plausible failures, and the smallest safe response to each:

| Symptom | Likely cause | Smallest safe fix |
|---|---|---|
| The confirmation email never arrives | Supabase's default SMTP is rate-limited, and D79/D84 already record this biting the e2e accounts | Wait and retry, or use the **Supabase dashboard** to confirm the user manually (Authentication → the user → confirm). Owner-executed; still no code change |
| Confirmation link lands on the marketing home page instead of the callback | The Site URL / redirect allow-list does not contain the deployment host — exactly the D101 failure `lib/auth/callback-url.ts` was written for | Add the host to Supabase's redirect allow-list. **This is an auth-provider configuration change, which Packet 1 does not authorize me to make** — owner action |
| Sign-up says "There is already an account for that address" | The alias has been used before | Use a different alias. Do not reset the Maya account's password to reach it |

None of these needs a migration, and none needs a schema or code change. If a
fourth symptom appears, report it rather than working around it — a workaround
on the account-creation path is the one place a tenancy bug would be invisible.
