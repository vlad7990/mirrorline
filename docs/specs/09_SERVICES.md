# 09 — Services and plans

The top of the content source-of-truth list in CLAUDE.md. **This file is the
one place a price is written down.** Anywhere else a price appears — the
pricing page, the home pricing teaser, the plan FAQ, an email — it is a copy,
and this file is what it gets checked against.

Written at Step 1 of `docs/prompts/MASTER_PROMPT_v4.md`. Supersedes the offer
table in `01_PRODUCT_BRIEF.md` (D38).

> **Superseded on price by Master Architecture v1.2 §2.1, 30 November 2026
> (D160).** §2.1's four-rung ladder — free teaser, $79 report, $750 pilot,
> $1,500–$2,500 retainer — is now the authority, and §11 below has been
> rewritten to match it. This file remains the one place a price is **written
> down in prose**, and `apps/web/components/marketing/pricing-tiers.ts` remains
> the one place it is written down **in code**; where this file and §2.1 ever
> disagree again, §2.1 wins and the conflict is logged.

## 1. The two ways in

Every account uses one or both. The mix is set at onboarding from the account
type (13 §1) and can change at any time.

- **You send.** The client sends their own long videos — podcasts, webinars,
  talks, demos, phone clips. The Multiplier turns one of them into many
  genuinely different cuts.
- **We create.** We remake formats that are growing in the client's niche. We
  copy the **structure only** — hook, setup, payoff, call to action — never
  another creator's footage, audio, wording, face, voice or name. New script,
  new footage, the client's own voice. AI scenes are always labelled.

A new account usually starts mostly on "we create" and shifts towards its own
footage as it builds a library. Neither way costs more than the other.

## 2. The seven agents

One loop: what Trend Scout finds on Monday becomes the client's own videos,
posted all week, and the results shape next week. Each agent is a worker with
its own prompt, tools, spending cap and log, and every action it takes is
written down and visible. The metric each one owns is in 15 §6.

| # | Agent | What it does for the client |
|---|---|---|
| 1 | **Trend Scout** | Runs the Niche Scan and keeps it fresh: what is growing in this niche, and why |
| 2 | **Remake Producer** | Turns a proven format into the client's own original video |
| 3 | **Multiplier** | Turns one of the client's videos into many distinct cuts |
| 4 | **Compliance** | Checks every video before it can be scheduled, including the Originality Gate |
| 5 | **Client Concierge** | Approvals, questions, and the weekly report |
| 6 | **Publisher** | Posts several times a day to the client's own accounts, through official APIs |
| 7 | **Performance Analyst** | Sets the baseline and targets, calculates KPIs, raises alerts, writes next week's plan |

## 3. The Niche Scan

The free lead magnet, and the first thing that happens on every account. It is
how an industry-agnostic product stays specific to the account in front of it.

**What it finds:** who is growing in this niche and *why*, turned into format
recipes we can remake. Ranked by **views per follower and consistency over 30
days**, not follower count — a 4,000-follower account getting 40,000 views a
video is a better model than a two-million account coasting.

**What the client gets:** 5–10 format recipes ranked by fit score, each with
why it is growing and how we would make it theirs, plus benchmarks that seed
their targets.

**Where it looks:** TikTok Creative Center, the Meta Ad Library, the YouTube
Data API, the client's own insights through official APIs, and a strategist's
manual review of up to 30 public examples.

**What it never does:** scrape private data, log into anyone else's account,
or download or store other creators' videos or audio. We keep **links and
descriptions only — never media** (12 §1).

## 4. Calendar with approvals

Everything we make lands on a calendar before it lands on a platform. The
client approves each post, or switches on auto-approve after 24 hours and
objects to anything they do not want. Approving a week takes about fifteen
minutes. Nothing posts that has not passed Compliance.

## 5. Daily posting to the client's own accounts

Several posts a day across Instagram, TikTok and YouTube Shorts, at the times
that work for that account, through **official platform APIs** to accounts the
client connected and can disconnect at any moment.

Stated plainly because it is true and clients find out anyway: **TikTok posts
stay private until our app is audited by TikTok.** We start well below the
platforms' own rate limits and raise cadence as an account proves it.

No device automation, no app clones, no proxies, no purchased or farmed
accounts. Ever.

## 6. The Originality Gate and the compliance checks

Every video is checked before it can be scheduled. The checks are: no original
footage, no original audio, new wording against the source and against the
client's own last 60 posts, rights confirmed, consent on file for any voice or
likeness, and the AI label set wherever generated material appears.

**The Originality Gate blocks and rewrites. It never perturbs content to get
it under a threshold.** That distinction is the whole product: the technique
that used to be run to evade detection is run backwards here, to enforce
originality. A blocked item comes back rewritten, with the reason shown.

## 7. Metrics and KPIs on every account

Per `15_METRICS_AND_KPIS.md`, and **every account gets this, on every plan.**
Only the portfolio view is plan-gated.

Each account picks a main goal — leads, bookings, sales, audience growth,
awareness, community, or launching a new account — and the KPI set, targets
and dashboard follow the **goal**, never the industry. Targets are proposed
after a 14-day baseline plus the Niche Scan's benchmarks, and the client edits
and approves them.

Seven KPI tiers, the same for everyone: Production, Content health, Growth,
Outcome, Return, Quality and safety, Agent operations. Custom KPIs can be
added by hand or by CSV — "phone calls", "walk-ins", "Google reviews".

**The honesty rules are part of the service, not the fine print.** Targets are
called targets and never guarantees. Projections are dashed and labelled. A
source that is not connected shows "Not connected" and a connect button —
never a zero. Every number shows how fresh it is.

## 8. The weekly Results Ledger

One table a week, per account: posts, views, sends, saves, follows, leads,
bookings and sales. Exportable as CSV and PDF, and sent by the Client
Concierge with the Performance Analyst's note — what worked, what we will
change, and what we need from the client.

It is the proof format for the whole service. It runs from views all the way
to money, rather than stopping at views.

## 9. Repost Watch

When someone else reposts a client's video, the platforms' own protection
tools mostly reach monetised creators first and leave smaller accounts
exposed. So we crosspost originals to the client's own Facebook page to make
them eligible, and give them a checklist for enrolling and acting.

**We never file claims on a client's behalf.** That is their decision and
their legal standing, not ours.

## 10. Plain billing

The direct answer to P3, and it is a feature.

- **Flat monthly price.** No credits, no per-minute charges, no setup fee.

  **"No credits" means no prepaid usage balance** — the clip-subscription
  billing model P3 complains about, where unused clips expire and extra ones
  cost more. It does not mean "no price ever comes off a price": §11's Pilot
  credits the $79 report **once**, which is a one-off reduction on a one-off
  purchase, not a balance anybody has to track or spend. The owner directive of
  30 November 2026 named this pair a contradiction; it is two senses of one
  word, and this is the distinction (D160). The **Retainer** has neither kind —
  §2.1 says "no credits" of it flatly.
- **Cancel in one click**, from Settings, at any time. No contract, no notice
  period, no cancellation call.
- **The client keeps every file, forever.** Export everything at any time,
  including after cancelling.
- **No charges after cancelling.** The plan runs to the end of the period
  already paid for, then stops.

## 11. Plans

Prices in US dollars. "Best for" comes from the account types in 13 §1.

**Replaced by Master Architecture v1.2 §2.1 on 30 November 2026 (D160).** The
five monthly plans this section used to list are gone; §11b keeps them for the
record, because a price we have quoted to somebody has to stay findable.

| Offer | Price | Includes | Best for |
|---|---|---|---|
| **Free teaser** | **Free**, email required | A one-page branded PDF, no watermark and no expiry. Three evidence-backed format opportunities where the evidence supports three, one complete sample recipe, one recommendation written for the account. No unsupported account gaps. | Anyone deciding whether the research is worth paying for |
| **Niche Scan report** | **$79**, one-off | 24–48h target. The PDF and a 15-minute walkthrough. Three evidence-backed tailored formats, each with a complete ready-to-film brief — or we refund the $79 (§11a). | A business that wants the plan before it buys the production |
| **Pilot** | **$750** total | 2 weeks of production from the day the footage is usable. 12 videos, the report, a posting schedule. Delivered as approved files until publishing is authorised. The $79 report is credited **once**, where an eligible report was bought, leaving **$671**. | A business trying us before committing, on a new or an existing account |
| **Retainer** | **$1,500–$2,500/mo** | Done-for-you content. Volume and cadence agreed with the client in writing. The seven agents, the Originality Gate, approvals, goals and KPIs, the weekly Results Ledger. **No credits, no growth guarantee, no indefinite storage promise.** | A business that has seen the pilot and wants it to keep going |

Every rung from the report upwards includes the Niche Scan, the Originality
Gate, plain billing and full file export. **Nothing on this ladder is a
waitlist** — the waitlist belonged to Studio, which is gone.

### 11a. The guarantee on the report

One sentence, and this is the only place the refund obligation is written:

> MirrorLine will identify at least three evidence-backed content formats
> tailored to your business, each accompanied by a complete, ready-to-film
> brief, or we will refund your $79.

It is rendered from a single constant in `apps/web/lib/guarantee/gate.ts` —
the module that decides whether we kept the promise owns its wording — and
`gate.test.ts` asserts the exact string. A paraphrase on a page or in a product
description would be a different promise.

The gate **fails closed**: fewer than three qualifying formats means no
delivery as a successful paid report, and a refund intent recorded. There is no
override. **"Refund intent" is an obligation recorded, never a refund claimed** —
master §9.1 forbids saying "refunded" before confirmation.

### 11b. The superseded plans

Kept for the record. **None of these may appear on a page, in an email or in a
product description.** `pricing-tiers.test.ts` asserts each one's absence.

| Retired plan | Price | Why it went |
|---|---|---|
| ~~Growth~~ | ~~$1,500/mo~~ | Became the **Retainer**, as a $1,500–$2,500 band rather than one figure |
| ~~Scale~~ | ~~$3,000/mo~~ | Superseded by name in the owner directive, and above the approved band |
| ~~Creator~~ | ~~$499/mo~~ | Not named in the directive; removed as a conflict, because §2.1's table is the complete ladder and $499/mo sits below the retainer band (D160) |
| ~~Studio~~ | ~~$79/mo, waitlist~~ | The $79 is now the one-off **report**. One figure may not price two products |

The posting volumes went with them — "90 posts a month", "3 platforms" and
"scheduling" were promises to publish, and §2.1 authorises **approved file
delivery until publishing is authorised**. The Pilot keeps its count of 12
videos, because 12 videos is a deliverable rather than a posting rate.

### Add-ons

There is exactly one, it is written here because this file is the one place a
price is written down, and **it is not open yet either.**

| Add-on | Price | Includes | Best for |
|---|---|---|---|
| **Long-form YouTube** | **$600/mo**, on top of any monthly plan | **Waitlist now.** 2 episodes a month, published to the client's own YouTube channel — the same recordings the shorts are already cut from — edited, titled, chaptered and given a thumbnail | An account that already sends us its own long recordings and wants the shorts to have somewhere to point |

**Corrected by Vlad, 16 November.** The first version of this row read
$400/mo for 4 long videos, which was my figure and not his — D64 recorded it
as a judgement and flagged it for confirmation, and the confirmation changed
it. It is **$600 a month for 2 episodes**.

**Scale already includes one episode a month**, which the first version
missed entirely. So on Scale the add-on is an *upgrade* rather than a
purchase — one episode becomes two — and nothing on the site may sell it to a
Scale account as though they had none.

**It only works on the "you send" path** (§1), and that is a real limit rather
than a soft one. It needs the client's own long recording. A remake copies a
format's *structure* and is short by construction, and stretching one to long
form is the thing non-negotiable 2 exists to prevent — so an account on "we
create" alone has nothing for this add-on to publish. The site says so rather
than letting somebody buy it and find out.

**It is not open, and the reason is Google's rather than ours.** Our YouTube
app has to pass Google's API audit before it may make uploads public, and that
audit has not started (`docs/PROGRESS.md`, "Needs Vlad G"). Until it passes,
**YouTube posts stay private until our app is approved** — the same sentence
the calendar already shows for TikTok (§5), in the same words, because it is
the same kind of limit and a client deserves to meet it in the same voice.

**The price obeys §10 like every other price here:** flat monthly, no credits,
no per-minute charge, cancel in one click. It is written down so the pricing
page can copy a figure rather than invent one; the note that page already
carries — "we set the final price per engagement, in writing, before any work
starts" — is what actually binds. **Vlad has not confirmed the figure**
(`docs/PROGRESS.md`, "Needs Vlad M").

**The caveat reaches further than this add-on, and that is worth saying out
loud rather than discovering later.** §5 lists YouTube Shorts among the
platforms every plan posts to, and names only TikTok's private-until-audited
limit. If our YouTube app is unaudited, Shorts sit in the same position as
these long uploads do. This is **flagged, not silently rewritten** across the
site, because whether our app already holds an approved YouTube upload scope
is Vlad's to confirm — it is the second half of "Needs Vlad M".

## 12. Who we serve

**Everyone.** Any business or individual, in any industry, with a new or an
existing account. We do not build industry pages and no industry, persona or
profession is featured above another; examples across the site rotate through
different kinds of business and individual.

Regulated niches — health, finance, legal, real estate — are served, and the
matching **rule pack** is switched on automatically and shown to the client
for review.

**Not served:** political content, gambling, crypto, adult content, and anyone
under 18.
