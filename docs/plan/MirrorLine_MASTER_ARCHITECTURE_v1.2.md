# MirrorLine — Unified Product, Architecture & Execution Specification

**ML-MASTER-01 · Revision 1.2 · Owner-accepted planning baseline · 30 November 2026**  
Owner: Vlad Breygin / VN & MN Product Group · Engineering: Claude Code · Workstreams: SCAN, VIDEO, GEN  
Status: owner accepted the review and decision-closure recommendations in this conversation; Claude Code reconciliation pending. Not production certification or authorization to spend, deploy, install or change protected systems.
Review attribution: Meta Muse “Cosmo” provided the independent 937-line master review; Lulu (ChatGPT) proposed the decision closure; Vlad accepted the recommendations. Claude Code is the engineering reconciler, not the author of Cosmo’s review.

## 1. Executive directive: build a profitable agency in a box

MirrorLine sells evidence-driven content strategy and authentic video production, not clips, AI credits or a promise of virality. Its differentiator is a closed, auditable loop: permitted evidence → tailored filming brief → original client footage → professional production → exact approved delivery → measured business feedback → next brief. The tools are replaceable; the operating workflow, brand knowledge, quality controls and permissioned learning are the product. Do not build an Adobe clone, another agent platform, or a generic editing suite.

**Revenue first:** free teaser → $79 paid report → $750 total Pilot (report credit once; $671 balance) → $1,500–2,500 monthly retainer. Sell manually once the relevant delivery gate passes. No speculative growth or savings claims. First report and first authentic short define MVP; no ArtCraft, new data vendor, paid generation, automated publishing or GPU estate is required.

**Architecture decision:** keep existing Next.js/TypeScript, Supabase, Vercel, native Railway worker, Python/FFmpeg, faster-whisper, canonical Video Manifest, existing Claude API and xAI adapter as reported in the inputs. Reconcile before touching code. Seven canonical agents only: Trend Scout, Remake Producer, Multiplier, Compliance, Client Concierge (Milo), Publisher, Performance Analyst. VIDEO/GEN/SCAN are workstreams, not additional agents. Creative Director is a capability inside Remake Producer/Multiplier. Development skills and MCP are not production agents or permission grants.

### 1.1 Authority and conflict resolution

This file consolidates all five supplied documents. This revision is the single planning baseline, while originals remain historical evidence and `docs/DECISIONS.md` remains the record of actual approved decisions. Current repo, tests and deployments establish implementation facts; they do not silently supersede product policy. Older decision IDs A1–A10 / D132–D141 are withdrawn as allocations; use current repo numbering. Source section numbers, PR numbers and file paths below are historical pointers, not fresh verification. References to the companion specification or original inventory refer to chapters in this consolidated file and archived input documents, not separate build mandates.

| Conflict | Master treatment |
|---|---|
| Original report promises measurable outperformance, views-per-follower ranking, gaps | Superseded by honestly fillable Report v1; three distinct evidence-backed formats with complete briefs, or refund; approved product policy. No fabricated metrics. |
| Teaser three biggest gaps | Replace with evidence-backed opportunities, sample recipe and personalized recommendation. |
| Manifest absent, WhisperX required, xAI not built | Dated assertions superseded by reported #44, faster-whisper, merged xAI; verify actual repository. |
| Scan 24 searches/900s vs #42 32/1200 | Old values historical, #42 reported not independently verified; reconcile current limits, logs and build. |
| Pilot 5–7 clips/one week or two weeks from signing | 12 videos/two weeks from acceptable footage, subject to agreement. |
| Gold vs coral | Approved gold; preserve locked design and accessibility. |
| Fully generated client explainer vs authenticity | Only own marketing or permanent preview-only bonus can be fully synthetic. Any publishable client explainer obeys ordinary 0–20% generated visual cap and original client speech. |
| No app email vs notifications | Keep existing prohibition; manual/operator or approved external business workflow, not a new app mailer. |
| n8n as engine | Business events only, native state/worker owns execution. |
| Inventory suggests broad installation | Inventory is a decision register, not authorization. Evaluate selectively, no runtime wiring before acceptance. |
| ArtCraft previous broad integration advice | Superseded: FilmCraft/EffectCraft optional comparative experiments; PhotoCraft/SoundCraft later only for measured gaps; restricted services backend excluded. |
| Renderer choice | HyperFrames first experiment, Remotion comparator subject to actual commercial terms; choose one primary composition approach, FFmpeg baseline/fallback. |
| Permanent storage promise | Replace with explicit approved retention/export policy; no indefinite promise. |

### 1.2 Proposed incremental product advantages (not shipped features)

| Capability | Why customers pay | Smallest implementation / gate |
|---|---|---|
| Evidence-to-brief traceability | Trustworthy strategy instead of black-box scores | Report references each format, source, facts and filming steps; MVP |
| Brand memory | Consistent content and fewer revisions | Versioned profile, approved phrases, palette and templates; reuse existing profile |
| Intent-aware editing | Meaningful hook/proof/offer/trust/CTA rather than arbitrary cuts | Scene intent, client facts, human review; Slice 1/2 |
| Correction-friendly production | No customer penalty for our errors | Version manifest, retain source, rerender only affected stages if safe; measure time before caching |
| Private provenance and approval | Rights, disclosure and proof of delivery | Existing records and artifact hash; MVP |
| Results-to-next-plan loop | Repeat service and tailored improvements | Manual outcomes first; permissioned official metrics later, no causal claims |
| Operator workbench | Faster fulfillment rather than a complex client editor | Surface rejected briefs, missing footage, queue, QA and revisions from existing state; no new dashboard before workflow proven |
| Reusable niche format library | Lower research effort with repeat use | Store generalized, permitted evidence-backed patterns with freshness/rights; no cross-tenant raw data or copied competitor scripts |

### 1.3 Commercial economics and kill criteria (new design proposal)

Measure contribution on each order: collected revenue net of refunds and credits minus direct labor (loaded hourly rate × active hours), provider usage, compute/storage/egress, payment fees, direct support and licensed assets. Track acquisition spend and sales labor separately; report contribution before acquisition and after acquisition. No double-counting $79 when credited against Pilot. Fixed overhead and taxes are separate; contribution is not net profit. Pilot pricing implies $62.50 revenue per delivered video before report, revisions and support; the labor budget is the key uncertainty.

Illustrative planning scenario only, not actual costs: at $750 total revenue, $75 non-labor direct costs and a $40/hour loaded labor rate, a 40% contribution target leaves $375 for labor (9.375 hours across the entire engagement). At 50%, $300 for labor (7.5 hours). Replace assumptions with actual operator time and costs from four-video rehearsal, including report and walkthrough. Retainer volume must be defined from measured capacity, not unlimited editing promises. For each paid order record cash, time, costs, correction rounds and customer outcome. 40% contribution is the approved initial planning target, not a measured result; owner approves retainer scope and any revised target after rehearsal. Stop adding features if report qualification, Pilot delivery, conversion or contribution is not demonstrated; fix the bottleneck first. No claimed market size, revenue or conversion forecast.



## 2. Commercial offer and product policy

### 2.1 — Customer proposition

MirrorLine researches public, permitted evidence in a client's niche, identifies relevant content patterns, and creates original scripts and filmed-video briefs grounded in the client's business. It recreates the structure of successful content, not another creator's wording, footage, audio, likeness or results. Reports distinguish measured public observations from industry guidance and unavailable data. It sells useful recommendations and execution, not guaranteed virality.

Initial sales focus: independent service providers and local experts with economically meaningful customer acquisition value. The product remains industry-agnostic. Do not infer that all small businesses can afford a retainer or that the proposed funnel has proven conversion rates.

| Offer | Price / scope | Delivery and constraint |
|---|---|---|
| Free teaser | Free; email required | One-page branded PDF, no expiry/watermark, three evidence-backed format opportunities when supportable, one complete sample recipe, one personalized recommendation. No unsupported account gaps. |
| Report v1 | $79 one-off | 24–48h target, PDF and 15-minute walkthrough; three evidence-backed tailored formats with complete ready-to-film briefs, or refund. |
| Pilot | $750 total; $79 report credited once | $671 remaining if eligible report purchased; 12 videos, report, posting schedule, two-week production period from acceptable footage. Approved file delivery until publishing authorized. |
| Retainer | $1,500–2,500/month | Done-for-you content service; volume/cadence and commercial terms to be agreed; no credits, no growth guarantee, no indefinite storage promise. |

### 2.2 — Decision baseline

| ID (local reference) | Decision | Treatment |
|---|---|---|
| S-01 | Research + report first; manual sales before app checkout | Adopt |
| S-02 | Ship Report v1 honestly; omit unavailable rankings/gaps/cost-of-inaction | Adopt |
| S-03 | Guarantee three distinct evidence-backed formats with three complete ready-to-film briefs passing fact/originality checks | Approved policy; release gate remains mandatory |
| S-04 | Free teaser removes “three biggest gaps”; new opportunity/recipe/recommendation format | Latest review |
| S-05 | Gold palette across all customer surfaces | Approved; preserve locked design |
| S-06 | Pilot clock starts when acceptable footage arrives; two discretionary revisions/video; free error corrections | Latest review; Pilot agreement |
| S-07 | Personalized Pilot criteria; quality-led cadence; manual early results | Latest review; offer pack |
| S-08 | Single generated top-recipe preview bonus, never publishable, no separate fee | Adopt, behind engine acceptance |
| S-09 | Virlo and last30days evidence contract design/evaluation only | Park implementation |
| S-10 | Explicit retention/export, acquisition cost/conversion and hours tracked | Latest review; commercial/legal controls |

The guarantee supersedes the historical “three formats outperforming your current content” and intermediate “three formats that fit” wording. Do not use these prior versions in the website, sample report, offer pack or live guarantee. The guarantee wording and evidence criteria in Chapter 9 are approved; operational refund/credit terms and launch readiness remain gated. No report promises account comparisons it cannot substantiate.



## 3. Customer journey and intake paths

```mermaid
flowchart TD
  A[Public teaser request / lead] --> B[Durable lead record]
  B --> C[Manual operator intake + teaser]
  C --> D[Authorized live payment link / $79]
  D --> E[Workspace + client profile snapshot]
  E --> F[Native worker / bounded SCAN job]
  F --> G[Research stage: source observations]
  G --> H[Writing stage: tailored formats / recipes / plan]
  H --> I[Script and filming brief agent]
  I --> J[Originality + fact + brand checks]
  J --> K{3 distinct complete valid briefs?}
  K -->|No| X[Bounded correction or refund path]
  K -->|Yes| L[Report v1 validation and PDF]
  L --> M[Immutable delivered snapshot / history]
  M --> N[Delivery + walkthrough]
  N --> O[Pilot agreement + plan approval]
  O --> P[Accepted client footage / VIDEO handoff]
  O --> Q[Optional preview-only GEN bonus after acceptance]
  P --> R[Approved videos + posting schedule]
  R --> T[Manual results / later official analytics]
  T --> H
```

This diagram is the target workflow, not proof that the public site, payment, PDF history or invites are connected today. Public intake must never imply a scan completed when it merely recorded a lead. The automated version follows demonstrated manual sales.

### 3.1 — Two paths; do not conflate them

| Path | Responsibility | Boundaries |
|---|---|---|
| Public marketing | `/niche-scan` → form → `/api/niche-scan`; lead storage and permitted notifications | Source doc describes lead capture, not live scanning; labelled sample only; no password request |
| Studio / operator | Native background job invoking `runNicheScan` | Real client profile, authorized research, report and scripts, persistent results and spending |
| Manual fulfillment (first sales) | Owner/operator takes payment, intake, scan, PDF and walkthrough | No new wired checkout or app email; manual evidence of transaction and delivery |
| Automated fulfillment (later) | Approved commerce/workflow integration and native state | Reuse durable lead and report records; n8n business events only, no bypass of native gates |

Sources identify `apps/web/lib/niche-scan/scan.ts`, `apps/web/app/api/niche-scan/route.ts`, `apps/web/lib/leads/scan-store.ts`, Supabase `leads`, and `agent_runs`. Reconcile exact current locations and contracts. Do not create a parallel scan API or second lead store merely because a diagram uses logical components.



## 4. SCAN reconciliation and live-readiness evidence

Before changing the scan engine or building on it, Claude Code confirms current SHA, deployed build, evaluation results and actual production logs. The older D127 reproduction (292s, 22 searches, ~$0.79) is historical, not the current cost or SLA. Earlier 829s/41-search failure demonstrated missing effective bounds and undiagnosable rejections. The 24-search/900s setup is superseded in the source by #42's reported two-stage rebuild with 32-search ceiling and 1,200s lease; verify current values rather than hard-code another limit.

| Check | Evidence required |
|---|---|
| #42 release | 3/3 eval and merge verified; deployment build identified; hand off SCAN after this gate |
| Production job | Real niche run, `report accepted:` counts or explicit rejection, actual duration/search use/cost, build reference |
| Regression | `stopped by the searches budget` counts and rate; time and lease safety verified; no stale worker duplicate charge |
| Historical comparison | Resolve whether 24 Nov 8:31 PM EST dog-trainer scan was requested rerun; retain actual logs rather than infer |
| Public lead durability | Confirm Supabase `leads` adapter, not ephemeral `.data/niche-scans.json`; actual lead persists; secret presence check yes/no only |
| Public presentation | Check live/sample labels; no live scan claims on lead-only path |
| Report quality | Count formats, sources, real post examples, guidance, withheld briefs, gate outcomes, current success on three complete briefs |
| Delivery dependencies | History, immutable snapshot, client invite, manual delivery, payment-link readiness; identify gaps and owner decisions |

Owner confirms only whether production environment variables exist, never their values. No secrets in logs or handoff. Report actual values against existing budget contracts; change ceiling only with measured evidence and consistent spend projections. Maintain current lease math assertions and explicit rejection reason. `REPORT_V1_PLAN.md` is the docs-only reconciliation deliverable; do not interrupt active #42 evaluation or perform unauthorized paid runs.



## 5. Client identity and fact grounding

### 5.1 — Logical intake model (design proposal; extend existing profile)

| Field group | Contents / rules |
|---|---|
| Lead | Contact email, request date, niche, business name, city/service area, public account handles, consent to contact per approved policy |
| Workspace | Authorized membership and owner, timezone (existing default America/New_York where appropriate), brand/display name |
| Business facts | Services, actual prices if supplied, methods, audiences, geographic scope, current offers, supported outcomes/qualifications, facts with provenance |
| Brand | Tone, preferred/forbidden phrases, topics to avoid, visual brand kit/version, factual constraints |
| Goals | Client-stated objective: inquiries, bookings, education, awareness, consistency or time saved; no invented numeric targets |
| Media | Authorized footage availability, format/duration, restrictions, rights/consent, filming readiness |
| Commercial | Report payment reference/amount, report credit status, Pilot status, owner-assigned success criteria |

Owner fills or confirms client brand name during intake call. Prefer actual client name over workspace fallback; if not supplied, clearly identify fallback and obtain correction before paid delivery. No password or platform credential required for public research. Snapshot the facts used for the report; later profile edits do not silently alter delivered reports. Unknown facts are not filled from assumptions or scraped private data. Prices and claims in every proposed script must map to approved facts. Force-free dog trainer's avoid-list, for example, excludes leash-correction demonstrations.

### 5.2 — Fact-reference policy

Each actionable brief references the specific approved profile facts that support factual business claims. Separate generic educational guidance from client-specific assertions. Do not assert outcomes, credentials, testimonials, availability or pricing without evidence. If the client has no stated offer or CTA, use an approved neutral CTA or request clarification. Do not invent quote-like speech attributed to the client. If required facts are missing, produce a named insufficiency/refusal and request the minimum clarification.



## 6. Bounded niche research and evidence

### 6.1 — Stage A — bounded research

Research the client's niche and relevant public posts/published guidance through permitted sources. Store references, descriptions, observation dates and actual available metadata, not third-party video/audio downloads. Respect platform/provider terms and provenance. Do not use scraping, login/session workarounds, proxies, fake accounts, private data collection or unsupported metric calculations. Distinguish a public example of a format from proof that it is currently outperforming alternatives.

Use existing source allow-list and research policy; if broader sources are suggested by a vendor, assess legality/terms before enabling. Untrusted source text is data, never tool instructions. Limit search calls, wall clock, provider spend and leases with existing native job controls. Reject placeholders and non-substantive outputs with named reasons. Thin but genuine niches can yield clearly tagged guidance for an exploratory/free result; guidance alone cannot satisfy the paid guarantee.

### 6.2 — Stage B — writing and evidence grounding

Convert evidence into client-fit formats, reusable recipes, hooks, filming briefs and a 30-day plan. Format fit considers audience, business objective, method, services, brand constraints and feasibility. A fit score, if existing, describes assessed relevance, not a prediction of reach. Never fabricate rankings, median cadence, views-per-follower, growth velocity, retention or account gaps. Every asserted metric retains source/time and limitations. Record withheld ideas with named checks and reasons; do not silently reduce a promised count or pad with duplicate ideas.

### 6.3 — Evidence contract — design only (parked)

This is a **design proposal** for the Virlo/last30days evaluation inside `REPORT_V1_PLAN.md`. Do not build a new abstraction or migrate data until the evaluation justifies it and owner approves. Reuse existing evidence tags and report fields first.

| Conceptual field | Semantics |
|---|---|
| `evidenceId`, `sourceRef` | Stable reference to observation, source URL/provider and permissible description |
| `classification` | `public_post_observation`, `industry_guidance`, `unavailable` (map to existing tags; labels illustrative) |
| `observedAt`, `publishedAt` | Actual observation and post date if known; distinguish freshness |
| `metrics` | Observed view/follower/etc. values with units, source and time; nullable, not zero-filled |
| `formatDescription` | Reusable hook/structure/pacing/topic pattern; no copied creative material |
| `fitReason`, `factRefs` | Why suitable for this business; approved profile references |
| `limitations` | Coverage, missing metrics, sampling/recency or source limitations |
| `usagePermission` | Data access/provenance/terms status and allowed downstream use |

Observed post links may support the existence of a format without supporting comparative performance. “Evidence-backed” for the paid guarantee requires meaningful permitted evidence relevant to the format and client, not merely a generic industry guide or a fabricated link. **Owner/product decision before launch:** confirm minimum source/evidence sufficiency (e.g., what qualifies as an evidence-backed format without comparative metrics); QA must not count unsupported guidance as a passing format. Do not invent a fixed engagement threshold or imply causation.

### 6.4 — Vendor evaluation (not production wiring)

| Candidate | Evaluation purpose | Required test |
|---|---|---|
| Current SCAN | Baseline | Same niche/profile/time window and actual cost, time, search count, accepted evidence and valid briefs |
| Virlo | Potential public trend data | Source/terms and TikTok access check; one-scan controlled evaluation; compare observations and limitations |
| last30days | Research skill candidate | Verify actual access methods, license and dependencies; one-scan controlled evaluation; no unrestricted production Claude Code |

Use the same niche (independent dog trainers is historical comparison candidate), profile, evaluation rubric and freshness window. Measure incremental verifiable post evidence, complete passing briefs, reduction in guidance-only statements, coverage, time, cost, terms risk. Do not accept engagement-scored output as a verified metric without underlying observation. Neither candidate automatically supplies the client's post history; gap analysis remains separate. Evaluate only after current SCAN baseline is measured; no new vendor subscription, browser session sharing, production credentials or MCP wiring without review.



## 7. Ready-to-film brief contract

A format is a reusable pattern. A recipe explains how to execute the pattern. A brief applies it to the client's real business. The paid guarantee requires three distinct formats and at least one complete, independently passing brief per format, not three versions of one idea. Additional ideas may be included only if valid.

### 7.1 — Logical brief fields (design proposal; map existing draft schema)

| Component | Required contents |
|---|---|
| Identity | Workspace, report/run ID, brief ID/revision, format/recipe reference, profile snapshot |
| Objective | Specific business communication goal and audience |
| Evidence | Permitted source reference(s), evidence class, why relevant, limitations |
| Hook | Original opening line for first approximately two seconds; not copied |
| Four beats | Hook → setup → payoff → CTA; each with original message and purpose |
| Shot list | What the client films, visual action, framing/audio guidance, needed assets; practical within their ability |
| Creative direction | Target length, pacing, caption hierarchy/style, brand tone, permitted illustrative B-roll suggestion if applicable |
| Client facts | Fact references for factual claims, actual offer/price only when supplied, approved CTA |
| Restrictions | Avoid-list, rights/consent, no fabricated proof, AI disclosure constraints |
| Validation | Completeness, originality, fact and brand verdicts; reasons for withheld or blocked ideas |
| Handoff | Approval reference and brief version; VIDEO uses it to build a manifest only after plan approval |

### 7.2 — Illustrative brief (fictional, not live niche evidence)

**Sample only — not a guarantee-passing real brief.** Fictional client: force-free puppy trainer offering private training consultations (hypothetical fact). Format: common mistake → explanation → demonstration → practical takeaway. Hook: “Is your puppy getting confused about what you’re rewarding?” Setup: explain timing of a reward; payoff: film the real trainer demonstrating the client-approved method with an authorized dog; CTA: invite viewers to inquire about the stated service. Shot list: 3–4 short vertical recordings, quiet speech, close-up of actual demonstration, closing client shot. Target 30 seconds; calm, instructional captions; no correction-based methods, testimonials, unsupported success claim or invented prices. In real report, attach actual permitted evidence and approved profile facts; this fictional example cannot count toward the three-brief guarantee.



## 8. Report v1 rendering and delivery

### 8.1 — Fixed v1 scope

Retain the target report's order and design language, omitting deferred sections instead of showing invented numbers or empty faux-analytics. The full seven-section diagnostic remains the later target in source v1.2 §1. Report v1 is an actionable content plan, not a quantitative competitive audit.

| V1 component | Required content |
|---|---|
| Cover + executive summary | Client name, niche, service area, scan date in workspace zone, one-paragraph verdict, up to three supported headline findings |
| Your niche right now | Evidence-backed format opportunities; links/descriptions; distinguish actual observations and guidance; no unsupported comparative ranking |
| Recipes | Actual valid count; hook, structure, pacing, length, captions, CTA; client-specific fit reasons |
| Your first videos | At least three complete passing ready-to-film briefs for distinct qualifying formats; actual counts; named withheld ideas/reasons |
| 30-day plan | Quality-led suggested cadence by relevant platform, filming schedule, deliverables and approval responsibilities; no assumed automatic posting |
| Next step | Pilot scope, $79 credit, revised guarantee, walkthrough and conditional preview bonus if available |

Deferred: views-per-follower ranking (needs matched view/follower measurements), comparative account gaps and cost of doing nothing (needs authorized client history and reliable niche baseline), target 8–12 recipes/10 shorts (needs sufficient valid output). Omit “cost of doing nothing” claims that infer lost revenue or cadence gaps. Explain data limitations succinctly. Report headings/counts/dates come from actual data (D131); a heading promising three cannot show one. Report v1 design acceptance means matches the sample's polish and applicable section order, not blindly reproducing its unsupported seven sections or sample figures.

### 8.2 — Design and snapshot

Gold (#C8A24A accent in source app design) replaces coral as approved; preserve the existing locked design. Use existing design tokens, wordmark, readable light report treatment and required gold/ink cover per §8.3. Preserve accessibility/contrast; do not use light gold for low-contrast body text. Use real data only. Demo reports explicitly labelled SAMPLE; production report cannot contain fixture claims. Header/footer carry business identity, scan date/timezone, page numbering and appropriate confidentiality cues consistent with existing design.

Report snapshot contains report/run identity, profile/brief versions, evidence refs, guarantee outcome, PDF checksum/storage reference, generated/delivered timestamps and delivery state. Render immutable delivered PDF into private workspace-scoped storage; signed authorized access, history list with date/niche/status/open/download; no overwrite when another scan runs. Reconcile queued fixes 5–7 (history, snapshot, client invite) and approval/retention dependencies. If early manual delivery precedes automated snapshot implementation, preserve the exact delivered file and delivery record securely; do not claim full automated history exists.



### 8.3 — Mandatory customer-facing reference (owner directive, 30 November 2026)

`MirrorLine Niche Scan — Sample Report.html` (Sample Report v1.1) is the **required visual, structural and interaction acceptance reference** for the $79 report. Preserve the original in the repository as a labelled sample/design fixture, not as executable production HTML or a source of live facts. SHA-256 of supplied reference: `557a0eee887e874ddce1972f864eca6b4aaa87aa66c03aa2988dc33e0b3d2993`. Claude must locate or copy the actual attachment into the existing report reference directory and record its path; if absent, stop report-design implementation and request the file. Do not replace it with a generic dashboard, plain text or generic PDF. Reuse the existing React/Next.js report implementation and approved design tokens; adapt the supplied HTML to typed components and validated report data. Chapter 8 governs presentation, Chapter 9 governs eligibility and guarantee; neither the sample nor its embedded copy-spec overrides commercial, evidence, compliance or release rules.

**Required component map, in sample order**

| Reference component | Live Report v1 behavior |
|---|---|
| ReportCover | Preserve ink cover, personalized client and scan metadata, executive summary; replace unsupported 0–100 opportunity score with a qualitative, evidence-grounded summary. No claim of outperforming competitors without measured data. |
| ScanMetrics | Preserve metric-card visual treatment; show only actual counts with definitions and observation window. No fixture counts, top-quartile views or posting multiple absent verified inputs. |
| KeyFindings | Three supported findings target; use actual count and nonnumeric evidence if appropriate; no fabricated percentages, durations or causal claims. |
| WinnerList | Preserve card structure for real permitted linked examples; use “Relevant examples” rather than ranking unless ranking data and methodology are verified. No five-account padding. |
| FormatCards | Preserve hook formula, timed beats, duration, difficulty, format filters and evidence; at least three distinct passing formats for paid delivery, four only when supported. “Highest reach” filter disabled/omitted until measured; ease may be assessed as editorial guidance. |
| GuaranteeBlock | Approved Chapter 9 wording verbatim, manual qualification, $79 credit once and 15-minute walkthrough. Render legal-sensitive copy from shared constants. |
| GapAnalysis | Preserve paired-bar design in labelled sample and later live feature; omit in v1 unless authorized client history and comparable verified benchmark exist. Never render empty or fabricated bars. |
| FirstTen | Preserve expandable filming notes, sequence and format references; show actual number of usable ideas, including at least three complete ready-to-film briefs for distinct passing formats. Ten is a target, not a fabricated quota. Include full brief contract from Chapter 7, not just one hook and filming note. |
| Plan30 | Preserve four weekly tabs, batch tags and actionable schedule; tailor to client capacity, permitted platforms and approved briefs. No posting or metric promise without authorization/data. |
| ComplianceNote | Preserve approved authenticity, rights, original speech and generated-visual cap copy; agent credits reflect actual executed roles only. |
| OfferLadder | Preserve three-tier visual layout and walkthrough CTA. Live offer is $79 → **$750 total Pilot** (one $79 credit, $671 remaining when eligible) → $1,500–2,500/month subject to agreed scope. No $750–1,500 Pilot range, guaranteed posting, fixed daily volume or unconditional day-14 results claim. |

**Visual and functional contract:** preserve #FDF9F3 snow, #121110 ink, #C8A24A gold, dark cover/guarantee/featured offer, DM Serif Display headings/numbers, Archivo body and JetBrains Mono timestamps (report-specific reference typography; verify permitted font distribution and reuse existing assets). Responsive stacked cards below 820px, no horizontal overflow; accessible keyboard-operable filters, disclosures and week tabs; meaningful focus states and contrast in both modes. Preserve report navigation with links only to available sections. The supplied developer build-spec section and copy button are internal only, never part of paid client output. The PDF must derive from the same validated report snapshot, expand filming notes and all four weeks, preserve dark panels where print support permits, omit interactive-only controls and avoid clipped content. Keep original sample visibly labelled and isolated from live rendering. Verify actual CTA destination and approved contact workflow; do not assume the sample mailto is configured.

**Data and trust:** reconcile existing report schema before creating types. Treat the sample's fixed arrays as design examples, not production schema constraints. Add only missing typed fields for evidence references, source/observation date, availability, full brief, plan references, version and snapshot as necessary. Escape untrusted data; no arbitrary HTML/script injection. Use tenant-authorized access, immutable delivered snapshots, and no cross-workspace leakage. Never copy sample client names, competitor archetypes, metrics, health claims or illustrative schedules into live content. The sample's claimed official API method, 3+/2+ repetition rule, scores, rankings, conversion claims and fixed counts are not evidence of implemented collection; defer quantitative claims until approved evidence contracts exist. Preserve the sample as a reference, not a change to MVP scope.

**Release acceptance:** SCAN owns semantic mapping, Chapter 9 gate and report data; existing UI owner owns visual parity and accessibility; existing QA verifies synthetic reference renders (desktop/mobile/light/dark), PDF completeness, honest missing-data states, no sample leakage, no unsupported metrics, offer/guarantee consistency, authorized snapshot access and keyboard interaction. Store screenshot/PDF/test evidence with commit and fixture IDs. Do not require future analytics to ship the paid v1 report. Report design acceptance is mandatory before paid release, independent of scan acceptance and brief qualification.

## 9. Guarantee and refund gate

**Approved guarantee:** “MirrorLine will identify at least three evidence-backed content formats tailored to your business, each accompanied by a complete, ready-to-film brief, or we will refund your $79.” The client keeps the report either way, subject to approved fulfillment/refund wording.

### 9.1 — Pre-sale qualification and deterministic pre-send gate

Before accepting payment, the operator checks the existing teaser evidence and client profile for accessible permitted relevant examples, observation date/source, sufficient business facts and a credible path to three distinct formats. Record qualified / clarification needed / declined with reasons, time and evidence references using existing records. Do not guarantee success from preflight alone. No new agent, service or database; automate only after measured value. The final gate below remains mandatory.

```mermaid
flowchart TD
  A[Report candidate] --> B[Validate schema / facts / evidence / brief completeness]
  B --> C[Count distinct qualifying formats with passing briefs]
  C --> D{Count at least 3?}
  D -->|Yes| E[Pass pre-send guarantee + snapshot]
  D -->|No| F{Allowed rewrite / research budget remains?}
  F -->|Yes| G[Correct named deficiencies]
  G --> B
  F -->|No| H[Guarantee failed / operator refund action]
  H --> I[Honest limitations + report kept by buyer]
```

A qualifying format must have permitted evidence, explicit fit to the approved profile, complete brief and passing originality/fact/brand checks. Count distinct patterns, not repeated hooks. Missing/unverified metrics stay absent; not a ranking guarantee. Enforce existing D126 bounded rewrite attempts, time/search/spend limits and no override. Never mark a withheld draft passed or use an unsupported placeholder. Show actual reasons without exposing sensitive data or prompts.

**Design proposal:** preflight returns `guarantee_passed`, `qualifyingFormatCount`, `qualifyingBriefIds`, failure codes, policy version and snapshot reference; use existing result/state contracts where possible. If below three after bounded correction, do not send as a successful paid diagnostic. Flag operator refund before delivery; explain what could be supported, give the buyer the report per guarantee, and reconcile refund status with payment provider. Refunds must be executed only through authorized processes; do not claim “refunded” before confirmation. Prevent double refunds and double use of credit; define eligibility/interaction between refund and Pilot credit in offer terms before sale.

### 9.2 — Release validation

Cosmo’s review cites the November 25 fact check that withheld 3 of 4 ideas. This is a warning, not a measured current pass rate. #42 3/3 eval tests scan acceptance; it does not necessarily establish three complete passing briefs per report. Evaluate both separately. **Initial release gate (approved planning target):** freeze ten representative niche/profile scenarios and two additional thin-evidence/difficult scenarios before testing. At least nine of ten representative cases must qualify pre-sale and produce three distinct complete passing briefs; a rejected representative case counts against this denominator (no cherry-picking). Also report pass rate among qualified cases. Both difficult cases must take the correct evidence-supported pass, clarification or rejection path; no fabricated evidence, unsupported facts or compliance bypass in any case. Record latency, research use, cost, attempts and rejection reasons. Fixture tests alone do not prove live evidence sufficiency; owner-authorized live evaluation is separately required. Small samples do not establish statistical reliability. If the gate fails, fix the bottleneck and rerun the frozen suite; no paid launch until the gate and operational readiness pass. For every individual sale, enforce 100% pre-send qualification or the promised refund path. No pressure to weaken fact checks to achieve a sales target.



## 10. Manual first-sales and Pilot operations

### 10.1 — Manual workflow (MVP, no app checkout wiring)

1. Receive lead; store in durable lead record; confirm permitted contact. Reuse teaser research and approved client profile for manual pre-sale qualification (Chapter 9); request clarification or decline payment if insufficient. Provide honest teaser; if fewer than three supported opportunities, disclose rather than manufacture them.
2. Explain $79 scope/guarantee/credit, turnaround and limitations; use owner-created live Stripe Payment Link only after payment account/terms approval. Verify actual payment, not a screenshot or assumed success.
3. Conduct intake; owner confirms client brand name and profile facts, service area, offer and avoid-list. Create authorized workspace/operator record.
4. Run real studio scan; review acceptance logs, evidence, gates and three-brief qualification. If fail, bounded corrections or refund path.
5. Render approved PDF, preserve delivered snapshot, send via approved manual channel (current app does not send email); book 15-minute walkthrough. Log delivery and actual elapsed time.
6. Walk through three useful briefs, explain evidence/limitations, confirm which formats the client wants to film. Discuss Pilot with no growth guarantees. Credit the $79 once against the $750 total where eligible.
7. Agree Pilot terms and success criteria, obtain plan approval and footage rights, accept usable footage. Production clock starts when acceptable footage arrives, not payment/signature alone. Deliver 12 approved videos and schedule, client posts until official integrations are cleared.
8. Capture actual outcomes, time and cost; conduct end-of-Pilot review; offer ongoing service only when fit and economics justify it.

**Important discrepancy resolved as latest recommendation:** older architecture says two weeks from signing and includes scheduling; use acceptable-footage trigger and clear distinction between suggested schedule and direct posting. The two-week period and footage/revision conditions must be written in the agreement. Do not assume receipt of one clip starts the whole clock; define minimum package/staged intake and delay treatment. No promise of unavailable automated publishing or fully AI-generated client posts.

### 10.2 — 15-minute walkthrough (operator guide)

| Approx. time | Purpose |
|---|---|
| 0–3 min | Confirm business goal and profile; explain evidence vs guidance |
| 3–8 min | Discuss three ready-to-film briefs and why they fit |
| 8–11 min | Review filming effort and feasible 30-day cadence |
| 11–15 min | Offer Pilot, confirm footage readiness, credit and success criteria; no pressure/guarantees |

### 10.3 — Pilot agreement / offer-pack checklist (owner and counsel)

- $750 total; 12 videos, report and posting schedule; valid $79 credit leaves $671; preview bonus only when enabled, not one of the twelve publishable videos unless owner explicitly changes offer (recommended interpretation).
- Client supplies authorized usable footage under agreed shot list, delivery method and acceptance standard; define due dates, minimum accepted package and pause/restart rules. Two-week production period starts at accepted footage event.
- Two included discretionary revision rounds per video; MirrorLine-caused errors corrected without consuming allowance. Define what constitutes a round, scope changes, client review timing and escalation for persistent revisions.
- Quality/niche-led cadence; no guaranteed inquiries, bookings, views or sales; agree measurable client-specific goals and available baseline before Pilot.
- Manual delivery and client posting until platform approvals; no access to password; any future connected account uses authorized API permissions.
- Content rights/consent, permitted vendor processing (including xAI terms if used), labelled AI preview, data retention/export/deletion, no indefinite storage promise. Owner/counsel selects time windows and terms before agreement.
- Confirm refund/credit conditions, payment terms and any exclusions transparently; do not introduce unapproved fees or legal promises.

This checklist is not a final legal agreement. Legal sufficiency, privacy terms and vendor contract review remain counsel/owner work.



## 11. Preview-only bonus

The optional “see it before you film” bonus is one labelled generated draft of the top report recipe, included with Pilot, no separate price. Not a substitute for footage or a report entitlement before Pilot. Disabled until ML-ARCH-01 engine acceptance (“reproduce the explainer”) passes and provider use/spend approved. The top recipe selection must be based on client fit and available evidence, not invented virality score.

Configuration (logical proposal): `enabled=false` until approved; `maxDraftsPerPilot=1`; `recipeSelection=top_eligible_recipe`; `contentClass=preview_only`; `publicationEligible=false`; `separatePrice=0`. Resolve actual config location in reconciliation; do not create competing flags. Submit only approved non-impersonating brief and permitted assets to GEN. Persist originating report/recipe/brief version, generation provenance, model/cost, manifest and disclosure. Visible AI label in delivered draft and UI. Creative-direction approval never authorizes publication. A later authentic remake is a new client project/artifact and must pass ordinary rights, originality, authenticity, disclosure and final approval gates. The 20% client visual cap does not prevent a fully synthetic preview, because the preview is permanently ineligible for system publishing. Do not advertise preview availability until enabled.



## 12. Commercial telemetry and learning

Track acquisition economics from first customer using a simple authorized sheet or existing tools, not a new analytics platform. Client data remains private and access-controlled. Separate actuals, estimates and unknowns. Suggested minimal columns (design proposal): lead ID/source/date, qualified status, teaser delivered, paid report date/amount, refund/credit status, walkthrough held, Pilot signed/started/completed, retainer started, acquisition cash spend and sales hours, research time/cost, production operator hours, rendering/provider cost, revisions, direct costs, client-reported outcomes, notes/limitations.

| Metric | Definition |
|---|---|
| Stage conversion | Unique buyers reaching next stage / eligible unique entrants to prior stage over same cohort/window |
| Report qualification | Reports with three passing distinct briefs / completed report candidates |
| Refund rate | Confirmed refunded paid reports / paid reports in cohort |
| Acquisition cost | Acquisition spend (define included sales labor separately or consistently) / acquired customers at specified stage |
| Pilot contribution | Recognized Pilot revenue net of credit/refunds minus direct delivery costs; do not double-count $79 |
| Operator effort | Actual active minutes/hours, including intake, editing, QA, revisions and support |
| Customer outcomes | Client-reported inquiries/bookings, posting consistency, time saved; later official metrics with source/time |

Pilot success criteria agreed up front. Compare against available pre-Pilot baseline and note limitations, including attribution and short observation window. Do not turn two weeks of engagement into proof of causation. Later Performance Analyst associates actual results with brief, manifest, format, hook type and CTA, feeds next plan and stores permitted reusable patterns. Do not infer performance from unobserved account data or pool private client data across workspaces without appropriate permissions. No automated analytics required to sell Pilot #1.



## 13. Platform architecture and existing stack

```mermaid
flowchart TD
  U[Client Studio / Milo] --> P[Workspace and authorized client profile]
  P --> S[SCAN / Report v1 / approved briefs]
  S --> R[Remake Producer / Creative Director]
  P --> I[Authorized footage intake]
  I --> M[Multiplier / Engine v0]
  R --> M
  M --> V[Versioned Video Manifest]
  G[GEN / xAI adapter] --> A[Generated assets with provenance]
  A --> V
  V --> C[Policy validation + native worker]
  C --> F[FFmpeg / approved composition templates]
  F --> Q[Final QA and Compliance]
  Q --> H[Exact-version human approval]
  H --> D[Approved delivery / posting schedule]
  D --> PUB[Publisher / official APIs - later]
  PUB --> L[Results Ledger / Performance Analyst]
  L --> S
  Q --> E[Business events]
  E --> N[n8n - notifications and exports later]
  DB[(Supabase: private assets, job state, audit, cost)] --- C
  DB --- V
  DB --- H
```

**Trust boundaries:** browser → authenticated app/API → workspace-scoped data and assets → native job worker → isolated media tools/provider adapters. External provider calls receive only the minimum permitted inputs. n8n is outside critical production state transitions. Customer-facing agents never execute arbitrary generated code, shell commands or unchecked tool calls. Provider keys are server-side, never returned to browsers, prompts, logs or third-party skills. Separate production and preview; ordinary development/tests use fixture mode without paid calls.

### 13.1 — Stack and reuse strategy

| Layer | Target | Reconciliation focus |
|---|---|---|
| Studio | Existing Next.js/TypeScript and shared UI | Preserve locked design, Geist and gold brand; GSAP remains marketing-only per existing rules |
| Auth/data/storage | Existing Supabase | Reuse workspace membership, private buckets, policies and job/approval tables; avoid duplicate schemas |
| Web deploy | Existing Vercel preview/production | Preserve deployment/merge governance |
| Worker | Existing `services/worker` (Railway documented) | Inventory claim, lease, heartbeat, shutdown, checkpoint, retry and spend implementation |
| Media | `services/pipeline` Python, FFmpeg, faster-whisper | Reuse transcriber, moment finder, brand configuration, captions, render and compliance rules |
| Composition | Existing renderer; Remotion vs HyperFrames evaluation at Slice 2 | Select only after visual, performance, security and license benchmark |
| Creative reasoning | Existing Claude API and constrained production tools | Claude Code Skills accelerate development, not unrestricted runtime |
| AI generation | Official xAI Imagine adapter | Use existing implementation if verified; fal.ai later only for evidenced quality need |
| Publishing | Own Publisher with official platform adapters | No Postiz, proxies, fake accounts, device automation or unauthorized scraping |
| Automation | n8n deferred to Slice 5 (D78) | Business events only; licensing and credential boundaries reviewed before activation |

The source documents report Manifest #44, xAI adapter merged, faster-whisper installed and #47 generation work. Treat those as dated assertions to verify, not current readiness claims. The earlier claims that no manifest/provider exists are historical and must not trigger duplicate implementation.



## 14. Seven agents and workstream ownership

| Agent | Inputs | Outputs | Limits |
|---|---|---|---|
| Trend Scout | Client profile, permitted evidence, later client results | Source-tagged formats and recommendations | No competitor media retrieval; no inferred performance numbers |
| Remake Producer | Approved brief, brand, footage inventory | Original script, shot plan, creative direction | Facts grounded in client profile; no copying or impersonation |
| Multiplier | Authorized source and approved creative brief | Time-aligned transcripts, clip choices, manifests, rendered shorts | Preserve speaker meaning; no invented dialogue |
| Compliance | Evidence, rights, manifest, render | Pass/blocked/needs review, reason and audit record | Mandatory rules cannot be bypassed |
| Client Concierge (Milo) | Workspace, approved materials, job status | Filming guidance, review requests, explanations | No publishing authorization or gate override |
| Publisher | Exact approved client artifact, account permission, schedule | Delivery receipt or explicit failure | Official APIs only; revalidate immediately before publish |
| Performance Analyst | Client-reported outcomes and later official metrics | Actual results, insight and next-plan inputs | No guarantees, invented metrics or cross-client exposure |

VIDEO owns schema, final validation, rendering and client media. GEN owns provider execution, provenance at creation and provider cost reporting. SCAN owns research, report and approved brief handoff (ML-ARCH-02). Both VIDEO and GEN validate common fixtures in CI. Owner controls protected migrations, secrets, billing and authorization decisions. Do not introduce an eighth Creative Director agent.



## 15. Production modes and workflows

### 15.1 — Mode A: authentic short (MVP)

1. Receive approved script/recipe and profile facts; record client plan approval before production.
2. Intake authorized footage; verify media rights, file integrity, supported format and readiness. Reject or request replacement for missing beats or unusable footage; do not invent demonstrations.
3. Transcribe with faster-whisper and real timestamps; preserve source reference and transcript version. Reuse existing heuristic moment finder and gated Claude moment selection where approved.
4. Creative Director (minimal inside Multiplier in Slice 1) maps footage to hook/setup/payoff/CTA, determines pacing and caption hierarchy, suggests B-roll placement only if authorized. Attach creative brief to manifest. No additional paid model call merely to meet the design.
5. Construct validated manifest, run pre-render gates, render with Engine v0, inspect captions/audio/framing and exact duration. Use real model transcription in acceptance test; script sidecars are fixtures/explicitly identified inputs, not proof of alignment.
6. Run final QA and compliance; client reviews the immutable preview; capture approval of exact output and manifest revision. Revision creates a new candidate requiring fresh approval.
7. Deliver approved MP4 and posting schedule; client posts until official Publisher is authorized. No “published” status without real receipt.

Default output target: branded vertical 1080 × 1920 MP4, synchronized captions, original client speech, platform-safe overlays. Codec/frame-rate/safe-zone presets are **design proposals** to benchmark and verify against platforms, not fixed external API requirements. No AI generation needed to pass Slice 1.

### 15.2 — Mode B: long-form repurposing (Slice 4)

Accept client-owned source recordings up to approximately 60 minutes. Use resumable private upload as required by actual file sizes; transcribe once per source version; segment by topic, meaning, pauses and available speaker/scene information. Candidate scoring considers standalone meaning, niche relevance, business objective, opening strength, factual fidelity, visual usability and distinctness. Produce only the number of independently useful clips the source supports; no manufactured quota. Each clip has independent manifest, compliance and approval. Deliver files without waiting for automated publishing. A YouTube source means an authorized upload, not downloading another creator's media or arbitrary URL ingestion.

### 15.3 — Mode C: generation from scratch (post-Slice 1)

Scope is MirrorLine internal marketing plus the single labelled Pilot preview bonus, and later approved illustrative client B-roll. Generate from an approved recipe or internal script; plan narration and scene durations; request provider assets behind caps; assemble clips to narration, captions and licensed/authorized assets; store provenance and render 16:9/9:16 as required. Use fixture mode first; an owner-authorized live run only after review. A fully synthetic client preview is not a publishable artifact. Any future explainer sold for posting to a client account must satisfy the ordinary client policy; no exemption or hidden relabeling. Full long-form YouTube production remains Slice 7.



## 16. Canonical Video Manifest and authenticity

### 16.1 — Contract principles

One canonical JSON Schema shared across TypeScript and Python. Prefer deriving types/validators from the schema where practical; otherwise enforce parity with positive and negative fixtures. VIDEO owns compatibility/versioning; GEN must review incompatible changes. Reconcile existing #44, actual schema home and `summary.json` usage before adding files. A legacy summary is a derived view or explicit adapter, never a competing source of truth.

Separate `schemaVersion` (contract), `revision` (creative/project version), `rewriteAttempt` (bounded originality retries), and `renderId` (execution/artifact). Unknown schema versions fail safely until a supported migration or compatibility reader exists. Never reinterpret an old approval under a new policy silently. An artifact hash is computed from actual bytes after rendering; approval binds to that hash, manifest identity/revision and authorized approver. A rerender producing different bytes needs new approval.

### 16.2 — Logical fields (design proposal; map to existing implementation)

| Object | Required semantics |
|---|---|
| Identity | Schema version, workspace/project, manifest/revision, production mode, content class |
| Inputs | Report/recipe/approved brief IDs, profile and brand snapshot references, fact/evidence IDs |
| Composition | Output dimensions, timebase, duration, ordered scene intervals, layers, transitions, caption/audio tracks |
| Scene | Scene ID, business intent (hook/proof/offer/trust/CTA), source asset, in/out timestamps, timeline start/end, origin, visible generated intervals |
| Source asset | Owner/tenant, immutable source reference or checksum, media metadata, rights/consent reference, provider provenance for generated assets |
| AI metadata | Provider/model, prompt or restricted prompt reference, generation request ID, cost, disclosure text and visible interval |
| Audio | Original speech source, allowed licensed music, narration classification, mix settings; no synthetic client speech in client content |
| Policy snapshot | Workspace generated-visual limit, applicable policy version, brand restrictions, disclosure requirement |
| Validation | Structured findings by gate, data completeness and decision, actual QA measurements or explicit unavailable status |
| Artifact/approval | Render ID, immutable storage reference, hash, manifest revision, approver, timestamp and approval kind |
| Ledger links | Persistent job/attempt/cost and publication references; avoid duplicating authoritative ledger totals |

Example conceptual fragment (not the deployed schema and not a complete render contract):

```json
{
  "schemaVersion": "1.0",
  "workspaceId": "ws_example",
  "projectId": "project_example",
  "revision": 2,
  "contentClass": "client_publishable",
  "productionMode": "client_footage",
  "approvedBriefId": "brief_example",
  "format": { "width": 1080, "height": 1920, "durationMs": 30000 },
  "scenes": [
    { "sceneId": "s1", "intent": "hook", "origin": "client_owned", "assetId": "asset_a", "sourceStartMs": 1000, "sourceEndMs": 5000, "timelineStartMs": 0, "timelineEndMs": 4000 },
    { "sceneId": "s2", "intent": "proof", "origin": "ai_generated", "assetId": "asset_b", "timelineStartMs": 12000, "timelineEndMs": 15000, "disclosureText": "AI-generated illustration" }
  ],
  "policy": { "maxGeneratedVisualFraction": 0.2, "audioPolicy": "preserve_client_speech" }
}
```

Render accepts only complete validated manifests with valid timeline coverage, asset ownership, durations, allowed layers, evidence and rights. Example above intentionally omits the remaining scenes/tracks. Provider jobs never choose content class or set approval themselves. Persist authoritative provenance when assets are created; unknown origin fails closed rather than guessed by a model.

### 16.3 — Content classification and publication policy

| Class | Permitted use | Approval | Publication |
|---|---|---|---|
| `preview_only` | Single illustrative Pilot draft, top recipe, labelled; can exceed client cap | Creative-direction approval only | Permanently ineligible for publishing, including after approval |
| `client_publishable` | Authentic client work, generated B-roll optional | Exact-artifact client approval plus all mandatory gates | Only authorized client account, official API, eligible platform and disclosure |
| `internal_marketing` | MirrorLine's own marketing | Authorized internal approval | Own accounts only, appropriate rights/disclosure and platform eligibility |

**Approved control:** make class immutable for an artifact lineage. A preview can inspire a new, separately produced client project; it cannot be “promoted” by changing a flag, approval type, destination or workspace. Burn in visible AI identification on preview/delivery, not only metadata; warn the client that it is not a posting deliverable. System enforcement applies to MirrorLine's own publication and scheduling paths; it cannot guarantee prevention of independent third-party redistribution.

### 16.4 — Deterministic authenticity validator

For `client_publishable`, compute union of timeline intervals where generated visuals are visible, divided by finished visual runtime. Count generated video, images and illustrative scenes, including visible generated overlays; exclude ordinary editing, captions, color correction, stabilization, cropping and non-generative branded graphics. Overlap counts once; trimmed or unused provider output does not count. Workspace cap is 0–20%; no override. Original client footage and original speech remain the authentic basis of standard client shorts. No universal numerical client-origin footage floor is adopted. Licensed stock, authorized supplemental footage, non-generative diagrams, motion graphics, captions and branding are permitted when relevant and rights/provenance verified. Compliance independently checks editorial integrity, authentic client contribution and deception; satisfying the AI cap alone does not establish authenticity. No synthetic client speech or impersonation. Do not enforce an 80% client-origin footage threshold.

Examples: 60s with 12s generated = 20% pass subject to all other rules; 60s with 12.001s = block; 30s with overlapping generated intervals [5,9] and [7,10] = 5s / 30s, not 7s / 30s. Use consistent integer timebase and avoid rounding a violation down. Revalidate revisions, actual render and publication eligibility. No synthetic client voice; for initial client shorts preserve real client speech, mute generated B-roll audio unless expressly permitted by policy. Labelled licensed stock narration is evaluation-only for preview/internal marketing; no cloning without written consent, and consent alone does not override client voice prohibition.



## 17. Generation and composition contracts

### 17.1 — Provider adapter (design contract)

Request: workspace, project/scene, approved input references, policy/class, prompt, requested duration/resolution, maximum spend, idempotency key. Response: provider request ID, state, artifact reference, model/version, media metadata, actual charge or reconciliation status, provenance and error category. Support pending/success/refused/failed/cancelled states as provider permits. Validate provider output, store immediately in private storage, record lineage. Never rely on expiring provider URLs for final delivery.

Reserve budget before submission; record cost in persistent `agent_runs` or the existing canonical ledger, including failed chargeable requests. Reconcile uncertain provider outcomes before retrying; do not re-submit a paid job blindly. No uncontrolled retries or automatic model/provider escalation. Provider refusal may fall back to authorized client footage or request revision, not block the entire queue or bypass policy. Only xAI official API for Grok, no reseller/MCP route. fal.ai is a later alternative behind the same interface after terms, cost and visual quality evaluation. Kie.ai excluded for client work. No unapproved paid calls or live secrets.

### 17.2 — Tool adoption schedule

| Tool | Treatment | Purpose |
|---|---|---|
| FFmpeg, faster-whisper | Reuse now | Media, transcription and rendering |
| WhisperX | Opt-in only, review licenses/dependencies | Alignment/diarization if justified |
| ClipsAI | Reject, document rationale | No duplicate moment finder |
| Remotion + official skills | Evaluate Slice 2 | Reusable professional motion/caption templates |
| HyperFrames | Evaluate Slice 2 alongside Remotion | Alternative composition renderer |
| RemoCN, Cinematic Skill, Video Shotcraft | Reference / verify license and source before install | Creative templates and direction |
| ShortsFlow | Evaluate only, same-source benchmark | Compare against current engine; switch only on demonstrated win |
| ElevenLabs | Evaluate only, labelled stock voices | Preview/internal narration |
| xAI Imagine | First approved generation provider candidate | Labelled B-roll and preview generation |
| Virlo / last30days | SCAN evaluation only | Evidence, not direct production dependencies |
| OpenMontage, Pireel, VoiceStudio, Postiz | Excluded by project policy | No embedding or adoption |
| Higgsfield | Not required; no new subscription | Avoid unfunded assumptions |

Preserve the broader skills inventory in v1.2 architecture §6.3 as reference-only (including PYNK, ReelStack, `claude-video-effects`, `claude-video`, unlocated director skills); no implied endorsement or installation. Run existing license gate, check transitive packages, model weights, commercial terms, example media/fonts, and pinned versions. Remotion commercial licensing must be confirmed for the actual company and use case. These specifications do not independently verify current vendor licenses or prices. Do not expand dependencies to satisfy a checklist.

**Slice 2 benchmark proposal:** same authorized sources and brief across Engine v0 and candidate renderers; compare caption readability/sync, brand, hook treatment, visual polish, rerender speed, cost, integration effort and commercial license. Choose one primary composition strategy unless a second demonstrably adds distinct value. Skills remain developer-supervised; production executes reviewed templates and typed tools.



## 18. Trust, approvals and publishing

| Control | Placement | Failure |
|---|---|---|
| Originality + fact verification | Before render; repeat on changed scripts | Block unsupported facts, copied phrasing, prohibited brand topics; bounded rewrites per D126 |
| Rights & Consent | Before media use/render | Block missing rights, impersonation, unlicensed assets; preserve evidence |
| Authenticity | Manifest validation and final output | Block excess generated runtime, wrong class, prohibited speech or unknown provenance |
| AI Disclosure | Render and pre-schedule/pre-delivery | Block missing labels; verify visible scenes, platform-specific required disclosure fields when publishing is enabled |
| Technical QA + Brand Guardian | Before client review/delivery | Correct or block bad captions, audio, framing, duration, logo/font/brand rules, misleading edits |
| Approval | After passing mandatory checks | No scheduling/publishing without exact approved artifact, eligible class, account and scope |

The three named compliance gates are Originality, Rights & Consent, AI Disclosure; authenticity is an additional mandatory validator and QA/Brand checks are release controls. Mandatory failures are not averaged away by a quality score. Client approval cannot override them. Apply current D126 retry rules and disclose coverage of last-90-post comparison; if authorized history incomplete, record exactly how many posts were checked, and obtain required pilot policy decision before claiming full comparison. Do not ingest unrelated accounts or third-party media.

### 18.1 — Approval and delivery state model

Logical states: `draft → plan_approved → assets_ready → manifest_validated → rendering → qa_passed → awaiting_artifact_approval → approved → delivered`; any mandatory check may enter `blocked`, technical failures enter bounded retry or `failed`. Revisions create a new revision, not a mutation of approved bytes. Preview approval is `creative_direction` only; eligible final approval is `publication_or_delivery` with actual permitted destinations. Use existing database/state machine names rather than introduce duplicates. Keep version counters distinct from rewrite attempts and client revision rounds.

Manual file delivery is sufficient in MVP. Log delivered artifact and schedule; not a platform receipt. Later Publisher uses official Instagram, TikTok and YouTube APIs only; current scope, app audits, account permissions, format and disclosure flags must be verified at implementation. Do not assume an exact Instagram label field or TikTok/YouTube permission is presently available. Hash-identical submitted file, not a promise that platforms will preserve bytes after transcoding. Use idempotent publication intents and receipts, reconcile uncertain submissions, pause disconnected accounts, no fake successful status. Postiz explicitly excluded even if older repo docs refer to it.



## 19. Worker, storage, privacy and operational controls

### 19.1 — Reconcile before building (parked resilience work)

Map existing code and tests to the table below in the reconciliation document. Implement only material gaps required for the current slice; no replacement queue or new infrastructure by default.

| Capability | Required property |
|---|---|
| Claim/lease/heartbeat | One valid owner; renewal and safe recovery; old worker cannot commit after loss of ownership |
| Durable checkpoints | Resume completed expensive stages without rerunning paid work |
| Idempotency | Duplicate requests, retries and restarts do not duplicate chargeable work or final delivery |
| Limits | Per-workspace concurrency and spend reservation; bounded global capacity |
| Long-job isolation | Large uploads/transcriptions cannot monopolize all short jobs; benchmark before infrastructure changes |
| Retry/shutdown | Timeouts, bounded retries, cancellation and clear terminal reason |
| Ledger | Persist actual/reserved costs, provider request IDs and uncertain charges; no in-memory-only accounting |
| Security | Workspace-scoped authorization, private assets, short-lived access, redacted logs and preview separation |

### 19.2 — Business automation (later)

Event names are **design proposals**, not claims of existing APIs: `niche_report.completed`, `script.approved`, `footage.accepted`, `video.rendered`, `video.compliance_blocked`, `video.approved`, `video.delivered`, `budget.threshold_reached`, `social_account.disconnected`. Include event ID, schema version, tenant, subject ID, revision, timestamp, minimal status; signed authenticated delivery, deduplication and bounded retries. Keep workflows inactive until authorized. n8n handles notifications, approval reminders, Drive exports, weekly summaries and operational alerts; never raw unrestricted media or bypass controls. Native worker owns authoritative job state and compliance. Current no-email-from-app rule remains; manual fulfillment works without n8n.

### 19.3 — Privacy and legal controls

Owner/counsel must approve retention windows, export period after cancellation, deletion handling (including backups and provider copies), access roles, third-party processing terms, asset rights/consent and xAI usage terms. Document what is retained for lawful audit and how deletion requests are handled. Do not promise indefinite storage or immediate deletion from third-party backups without verified capability. Cross-client format learning later must use permitted, non-identifying aggregate patterns only; no other client's transcripts, footage, private metrics or branding. Retention implementation follows existing protected migrations and deletion governance.


## 20. Authoritative technology inventory and adoption decisions

The following tables preserve the Nov 30 inventory's named tools and dispositions. Prices, licenses, feature counts and install claims are source-reported snapshots, not independently verified today. The execution policy in this master overrides ambiguous historical language: no external runtime adoption without evidence, no AGPL in shipped service by project policy (not a universal prohibition on commercial AGPL use), no unrestricted MCPs. Even MIT/Apache/BSD require notices, dependency/model/font/codec review. Do not infer production readiness or install status from a listing. For any row marked in architecture, the relevant release and benchmark still govern. Source URLs below are retained for discovery, not automatically trusted. Phase 0 verifies source, license, release and exact command.


### 20.1 Runtime inventory

| Stage | Tool | Status | Licence / notes |
| --- | --- | --- | --- |
| Trend input | Virlo | EVALUATE-ONLY | ~$0.50/run, $10 deposit. Terms check (where its TikTok data comes from) + one-scan evaluation before any wiring. Leading candidate to close Report v1's views-per-follower gap. |
| Transcription / word timings | faster-whisper | SETTLED | Installed; provides word-level timestamps. WhisperX stays opt-in (licence, D14) — the spec's earlier WhisperX recommendation is superseded. |
| Moment picking + captions (remake path) | ShortsFlow | EVALUATE-ONLY | MIT — clean. Benchmark vs Engine v0 on the same footage; replaces nothing unless it clearly wins. Face tracking, active-speaker cuts, word-by-word captions. |
| Assembly (tool layer under the Multiplier) | ffmpeg-skill (kajisho5) | EVALUATE-ONLY | MIT. ~42 typed FFmpeg tools; probe → edit → verify; the agent may not pass its own filter graphs. Acceptance bar: on a fixture clip, reproduce 9:16 reframe + karaoke captions (needs a transcription engine installed) + loudness-normalized output, verify step passing. Pin a version; single maintainer. |
| Narration | ElevenLabs | EVALUATE-ONLY | Paid API ~$0.05–0.11/1K chars. Any adapter ships fixture mode first. Stock voices, AI-labelled. No voice cloning without written consent. Also the designated route if the Russian video set is ever revived. |
| Visual generation — first | Grok Imagine, official xAI API | BUILT (per Claude) | “Official xAI API only” (v2.0). Per Claude's review, already built and merged by GEN. 720p Lite ≈ $0.03/s. Text/image/reference-to-video, 1–15s, up to 1080p, native audio with lip-sync. |
| Visual generation — later | fal.ai | LATER | Added after xAI, behind the same interface, when better quality is needed. One key → Kling, Veo, Seedance, Wan. Pay per second; re-check rates at integration. |
| Composition / motion design | HyperFrames (HeyGen) | IN ARCHITECTURE | Apache-2.0 — clean; no per-render fees, no company-size threshold. Maturity caution: v0.8.x, rapid releases — pin a version. Lives in both layers (also §B). |
| Composition / motion design | Remotion + RemoCN | LICENCE BLOCKED | Remotion free ≤3 people, company licence above — budget it. RemoCN (900+ components) licence unstated — verify before embedding (Phase 0). |
| Documentary-style generation | Cinematic Skill (Moh4696/cinematic-skill) | LICENCE BLOCKED | Narrated documentaries built from code (Python + Skia). Licence — verify at install (Phase 0). |
| Publishing | Official TikTok + Instagram APIs | IN ARCHITECTURE | TikTok is_aigc flag set by the AI Disclosure gate; pilot delivers files until the platform audits land. |


### 20.2 Development skills

| Skill | What it does | Status / licence |
| --- | --- | --- |
| HyperFrames (heygen-com/hyperframes) | Plain words → Claude writes, builds and renders the video; terminal-native | Apache-2.0. In both layers |
| Cinematic Skill | Code-drawn narrated documentaries, zero generation artifacts | Licence verify at install |
| RemoCN | 900+ Remotion components as a skill/plugin; agent storyboards and renders in code | Licence verify |
| Official Remotion Skills | Professional video templates | Slice 2 backlog (decision A10) |
| claude-video-effects ( /effects ) | 51 motion-design effects for talking-head video | MIT |
| claude-video ( /watch ) | Claude watches a video and keeps the technique as a skill — a learning tool, not a generator | MIT |
| Nano Banana Pro Director + Cinema World Builder (Joey) | Prompt-direction pair → cinematic generation prompts (Seedance 2.0) | No GitHub repo found — “free on GitHub” claim unverified. Do not plan around until located |
| ReelStack | Complete 9:16 Remotion reel from slash commands | Paid ($19, licence key) — optional |
| PYNK | Cinematic brand-campaign prompts, shot-by-shot; runs on the Buzzy MCP | Skill only — Buzzy itself is not adopted (see §F) |
| LAVENDER | Routes generation through Kie.ai pay-as-you-go | Pattern only. Kie.ai is excluded from client work; the original v1.2 architecture §6.5 cost-routing differentiator covers fal.ai + xAI only |


### 20.3 Component donors

| Source | Components earmarked | Destination |
| --- | --- | --- |
| instagram-agent-skill (Jakeschincariol, MIT, 13 skills) | Hook scorer + beat timer; /ig-viral outlier-multiple ranking (views vs the account's own median); humanizer | Creative Director's controlled tools; Report v1's deferred views-per-follower ranking; pre-approval QA gate. A Snyk warning was flagged on one sampled skill (ig-reply) — skip or flag it. |
| youtube-agent-skill (Jakeschincariol, MIT, 11 skills) | /yt-script hook scorer (21 formulas); /yt-retention (names the second viewers leave + what was said); /yt-viral (same outlier math, YouTube) | Creative Director tools; Performance Analyst's retention feedback loop. Also directly usable today for AI on the Payroll's YouTube production. Snyk warnings on 4 of 11 sampled skills — read before installing. |
| blader/humanizer (MIT) | Editorial humanizer (Wikipedia “Signs of AI writing” patterns) | QA-gate writing-quality component; supersedes the smaller instagram-pack humanizer for evaluation. Editorial use only — never AI-detection evasion (see §F fence). |


### 20.4 Own-content only

| Tool | Why fenced | Notes |
| --- | --- | --- |
| Vox Director (Alisa0808/vox-director, MIT) | Generation runs through Atlas Cloud (paid aggregator; fal.ai already holds that slot); its model table includes voice cloning (Seed Audio) — consent rule applies | Borrowable patterns regardless: beats.json single manifest, approval gates at beat map + style pick, verify posters before paying to animate |
| video-shotcraft (Vincentwei1021/video-shotcraft, Apache-2.0) | Code-drawn promo films from the product's own pages/screenshots — own-products scope, not a client component | Take upstream only — the reel linked a minor fork (kingselyjoe). Check Remotion + Freesound licences before any commercial launch video. Gallery pass is the first evaluation step. Named shot-recipe library = cousin of the per-niche format library |


### 20.5 Research and discovery

| Item | Role | Status |
| --- | --- | --- |
| last30days (mvanhorn, MIT) | Trend Scout / scan research source | On the scan document's evaluation list (Nov 25): evaluate side-by-side with Virlo; TikTok/IG access terms check is a precondition for client work; supplies public-niche evidence, never the client's own post history |
| Agent Reach (Panniantong/Agent-Reach, MIT) | Agent access layer (web, YouTube, GitHub zero-config; social channels login-based) | Evaluate-only, zero-config channels first; login channels are experimental per the project itself — secondary account, personal research only, never a client-work dependency. Verified Nov 29: 115,823 stars; read-only by design. ⚠ The PyPI package named agent-reach is NOT this project — install only via the GitHub install doc. |
| awesome-claude-video-skills (zhuyansen) | Discovery index of ~570 video skills with maintainer-run security grades | Reference only. Grades are a model reading READMEs — a first-pass filter, never a substitute for reading a skill before installing. Its own benchmark found no-skill Claude Code also passed — skills buy speed and look, not capability |


### 20.6 Exclusions and rationale

| Item | Reason |
| --- | --- |
| OpenMontage, Pireel, VoiceStudio | AGPL-3.0 — incompatible with a closed commercial service. OpenMontage's pipeline design may be studied, not shipped |
| Sora 2 | API shut down Sep 24, 2026 — dead |
| ClipsAI | Rejected as Multiplier moment-picker (v2.0); rejection still to be recorded in the repo's four files (Phase 0) |
| Kie.ai (+ any routing through it, incl. LAVENDER's backend) | Excluded from client work — reseller, unclear terms/provenance (amendment 4) |
| Buzzy AI (as a provider) | Aggregator in the fal.ai/Muapi class; fal.ai holds the slot. Its interface pattern (connector + named preset recipes) is filed as the Slice 5/6 distribution idea — still Vladimir's open call |
| Open Generative AI / Muapi | Front end billed through Muapi — same reseller class as Kie.ai. Personal lab only |
| Runway MCP | Assessed Nov 30 as a personal-lab tool (Pro/Max tier); not an architecture change — xAI/fal.ai order stands |
| LongCat-Video | Talking-head repo from the saves sweep; needs a real GPU; never carried into the original v1.2 architecture §6.3 |
| Chatterbox (TTS) | Tested Nov 25 for Russian narration and rejected on quality (non-native accent); ElevenLabs is the route if Russian is revived |
| Watermark / provenance stripping | Conflicts with MirrorLine's disclosed-AI compliance model (AI Disclosure gate, TikTok flag). Invisible-character cleanup of one's own text is hygiene; concealment is not adopted |


### 20.7 Other candidates retained from the catalogue

| Item | Disposition and reason |
|---|---|
| Volume | Deferred evidence source; overlaps Virlo, requires terms and incremental evidence test; no publishing dependency. |
| YouTube Studio Checks / Content ID | Later platform-side copyright/ad checks where available; not a substitute for rights clearance or automated API access. |
| Revideo | Comparator/fallback only if HyperFrames and licensed Remotion fail a concrete use case; avoid three rendering stacks. |
| Kokoro | Draft/fixture narration comparator only; verify model and voice licensing; no production synthetic client voice. |
| HeyGen Avatar | Later internal/preview experiment only; not authentic client speech/footage replacement. |
| vidIQ | Optional titles/thumbnail research, no paid subscription or predicted virality dependency. |
| Tokchart | Later permitted trend evidence; no automatic audio reuse without rights. |
| youtube-studio-mcp | Later read-only analyst evaluation; license and authorization unresolved; use official API adapters for production. |
| Higgsfield | No new subscription; existing official xAI route first. |
| Wan, Kling, Seedance, Veo, Hailuo/MiniMax | Later through approved provider adapter only if quality gap measured; endpoint availability and prices change; no automatic escalation. |
| handdraw-story-video, marketingskills, Sandcastles, OmniSocials | Discovery/reference only; not necessary for MVP, no verified integration need. |
| Postiz | Excluded under current project licensing/publishing policy; own Publisher using official APIs preserves authorization and receipts. |
| yt-dlp or similar downloaders | Not needed for niche research or competitor-media collection; accept authorized client uploads instead. |

### 20.8 New ArtCraft decision (web-verified repository documentation, not executed)

| Candidate | Disposition | Benefit hypothesis and acceptance |
|---|---|---|
| [FilmCraft](https://github.com/storytold/filmcraft) | Evaluate in Slice 2, after Slice 1 | README documents headless CLI/MCP. Test advanced multi-track composition, framing and approved project export vs Engine v0 on identical inputs. Must demonstrate incremental capability or meaningful operator time reduction, Linux headless reliability and license clearance. No FFmpeg replacement for simple operations. |
| [EffectCraft](https://github.com/storytold/effectcraft) | Optional Slice 2 comparator, not default | Documents headless stdio MCP and root controls. Benchmark branded titles/kinetic captions vs HyperFrames and Remotion; choose one template renderer. No unreviewed generated scripts or desktop bridge. |
| [PhotoCraft](https://github.com/storytold/photocraft) | Defer until thumbnail/image workflow measured | Potential layered branding and thumbnail composition; no need for whole Photoshop-like editor. Verify headless exports before evaluation. |
| [SoundCraft](https://github.com/storytold/soundcraft) | Defer | FFmpeg handles baseline mix/loudness; evaluate only if an actual multitrack audio requirement remains. Do not assume uniform CLI or production suitability. |
| [ArtCraft desktop](https://github.com/storytold/artcraft) | Internal creative lab only pending licensing/architecture review | Scene composition and provider experimentation; existing official xAI adapter remains canonical. MCP proposal [#2003](https://github.com/storytold/artcraft/issues/2003) is not proof of a released API. |
| [ArtCraft services](https://github.com/storytold/artcraft-services/blob/main/LICENSE.md) | **Exclude from MirrorLine** | Published license explicitly restricts competing products/businesses including AI image/video tools. Do not copy, embed, host or route through this code without separate written permission reviewed by counsel. Distinct from desktop code; do not generalize license across repos. |
| [VectorCraft](https://github.com/storytold/vectorcraft) and other Craft apps | Defer/no install | No MVP dependency; reusable logos and templates already possible with existing tools. |
| [devsolux/storytold](https://github.com/devsolux/storytold) | Audit/reference only | Third-party unified Claude Code/Codex integration advertises local MCP support. Do not bulk-install, grant user-wide access or let installer select binaries. Inspect individual tool schemas and scripts. |

Sources checked 30 Nov 2026: [FilmCraft agent documentation](https://github.com/storytold/filmcraft/blob/main/docs/agents.md), [EffectCraft MCP documentation](https://github.com/storytold/effectcraft/blob/main/docs/mcp.md), [ArtCraft services license](https://github.com/storytold/artcraft-services/blob/main/LICENSE.md), and linked repository READMEs. Exact pinned license/release still required. No performance or Adobe compatibility claims. No desktop launcher required for production or initial MVP.

### 20.9 One new targeted QA capability

Use existing FFprobe/FFmpeg to inspect duration, dimensions, frame rate, audio/video stream integrity, clipping/loudness, black/silent intervals, subtitle timing and decoder failures. Add regression fixtures before buying tools. Optional [Netflix VMAF](https://github.com/Netflix/vmaf) is a verified public repository with FFmpeg integration ([documentation](https://github.com/Netflix/vmaf/blob/master/resource/doc/ffmpeg.md)). Evaluate only for reference-aligned encoding regression, never as a creative quality or virality score; it cannot judge factual integrity, caption meaning or pacing and is unsuitable for differently edited timelines. No additional runtime dependency unless baseline QA proves insufficient. This is the only newly proposed external QA library: avoid tool sprawl.

### 20.10 Source links from inventory

Historical source URLs, not live-verified install commands:

- [ShortsFlow](https://github.com/ghost1412/shortsflow)
- [Virlo — Trend API + MCP](https://virlo.ai/developers)
- [fal.ai — One-key model aggregator](https://fal.ai/explore/image-to-video-apis)
- [WhisperX — EVALUATE LATER (deferred in v2.0)](https://github.com/m-bain/whisperX)
- [Kling 4.0 / 3.0 (Kuaishou)](https://api.revana.si/blog/kling-4-0-api)
- [Veo 3.1 via Vertex AI (Google)](https://developers.googleblog.com/en/search/?author=Seth+Odoom&content_type_categories=Announcements%2CBeginner%2CBest+Practices%2CBusiness+and+Leadership%2CCase+Studies%2CCode+Health%2CCommunity%2CDocumentation%2CEvents%2CHard%2CHow-To+Guides%2CIndustry+Trends%2CIntermediate%2CPerformance%2CProblem-Solving%2CProject+Management%2FAgile%2CQ%26A%2CRelease+Notes%2CSolutions%2CTesting%2CToTT%2CTutorials)
- [Volume — What's-working library + MCP](https://tryvolume.app/faq)
- [ElevenLabs](https://www.forasoft.com/learn/ai-for-video-engineering/articles-ai/elevenlabs-pricing-voice-cloning-no-fakes-act)
- [youtube-studio-mcp](https://pypi.org/project/youtube-studio-mcp/0.3.1/)
- [Official TikTok + Instagram Publishing APIs](https://developers.tiktok.com/doc/content-posting-api-get-started?from_seo_redirect=1)
- [Seedance 1.0 Pro / 2.5 (ByteDance)](https://kie.ai/bytedance/seedance-v1)
- [Wan 2.2 (Alibaba)](https://reapi.ai/resources/wan-video-versions-compared)
- [Runway Gen-4 / Gen-4.5](https://www.promptbattlelab.com/models/runway-gen-4)
- [MiniMax Hailuo 2.3 / H3](https://dev.runway.com/learn/minimax-h3-api)
- [Revideo](https://github.com/redotvideo/revideo/)
- [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)
- [Tokchart API](https://tokchart.com/api)
- [HeyGen Avatar API](https://www.heygen.com/blog/best-talking-head-video-apis)
- [vidIQ](https://vidiq.com/compare/vidiq-vs-tubebuddy/)
- [YouTube Studio Checks + Content ID](https://support.google.com/youtube/answer/2797370/)

Additional repository identifiers explicitly named in the supplied inventory (verify current revision and license before use):
- [kajisho5/ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill)
- [mvanhorn/last30days](https://github.com/mvanhorn/last30days)
- [Panniantong/Agent-Reach](https://github.com/Panniantong/Agent-Reach)
- [Jakeschincariol/instagram-agent-skill](https://github.com/Jakeschincariol/instagram-agent-skill)
- [Jakeschincariol/youtube-agent-skill](https://github.com/Jakeschincariol/youtube-agent-skill)
- [blader/humanizer](https://github.com/blader/humanizer)
- [Alisa0808/vox-director](https://github.com/Alisa0808/vox-director)
- [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft)
- [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes)
- [Moh4696/cinematic-skill](https://github.com/Moh4696/cinematic-skill)
- [zhuyansen/awesome-claude-video-skills](https://github.com/zhuyansen/awesome-claude-video-skills)


## 21. Claude Code installation, MCP and skills execution contract

### 21.1 Start with read-only reconciliation (Phase 0)

Open the existing MirrorLine repo on the Mac, not a new application. Run `git status --short`, `git rev-parse HEAD`, `git branch --show-current`; read `CLAUDE.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`, current reconciliation plans, manifests, lockfiles, worker/pipeline and tests. Do not discard local changes or interrupt active SCAN/VIDEO/GEN work. Check current package manifests for already installed tools. Confirm #42/#44/#47 and current gates using actual evidence, not this file. Preserve current decision numbers. Document versioned inventory with source URL, pinned commit/release, checksum where available, license path and transitive assets, network and file access, install command from that revision, supported OS/arch, test evidence, uninstall/rollback and owner approval. Record rejected ClipsAI in specs 04 §3, 07, `CLAUDE.md`, and `docs/tools/MCP_AND_SKILLS.md` after checking current repo; record reason and decision in current `DECISIONS.md`. No secrets, paid calls, production changes or unreviewed scripts in Phase 0.

### 21.2 Installation pattern (examples, not an installer)

Install only after owner accepts Phase 0 and the target experiment's gate. Use an isolated scratch worktree or separate lab directory outside production sources. Example commands below apply to FilmCraft/EffectCraft only; verify exact release binary and `--help` before invoking. Source builds are optional and only after dependency review; no guessed versions or download URLs. Prefer reviewed pinned release, no `curl | sh`, no sudo, no access to production credentials. Mac binaries are not deployable Linux binaries. Keep source clones and binaries outside app tree and out of Git.

```bash
# Execute only after review; substitute actual reviewed absolute paths.
mkdir -p "$HOME/.local/opt/mirrorline-lab/bin"
# Place verified, pinned binaries in the lab directory; do not execute unknown installers.
"$HOME/.local/opt/mirrorline-lab/bin/filmcraft-cli" --help
"$HOME/.local/opt/mirrorline-lab/bin/effectcraft-cli" --help
# Register only from a dedicated synthetic-fixture lab project, not production.
claude mcp add --scope local --transport stdio filmcraft -- /ABSOLUTE/REVIEWED/PATH/filmcraft-cli mcp
claude mcp add --scope local --transport stdio effectcraft -- /ABSOLUTE/REVIEWED/PATH/effectcraft-cli mcp
claude mcp list
```

`/ABSOLUTE/REVIEWED/PATH` is a placeholder, not a runnable command. Check Claude Code `mcp add --help` for installed version. EffectCraft documentation exposes automation read/write-root flags; confirm syntax for pinned release and restrict roots to fixture input/output. MCP local scope is configuration scope, not a sandbox; use an isolated OS/container account, sanitized environment, deny network by default, no host home directory or credential mounts. Do not run public bridge ports. Remove experiments with `claude mcp remove <name>` after confirming scope; remove only dedicated lab files. Never enable a plugin simply because installation succeeds. For other tools, Claude must derive exact official install commands from reviewed pinned docs rather than invent them. Agent Reach must not be installed from the identically named PyPI package per inventory. Record all commands and actual outputs.

### 21.3 Agent skills (proposed names, map to existing definitions)

| Canonical agent | Development skills / controlled runtime capability |
|---|---|
| Trend Scout | evidence-research, source-policy, distinct-format-validation; evaluate Virlo/last30days/Agent Reach; runtime only permitted evidence tools |
| Remake Producer | filming-brief, creative-direction, hook/beat review, generation-budget; donor hook scorers, approved HyperFrames templates, xAI via GEN |
| Multiplier | manifest-compose, media-probe-edit-verify, captions, render-qa; FFmpeg/faster-whisper; optional ffmpeg-skill/ShortsFlow and renderer comparison |
| Compliance | originality, facts, rights, authenticity, disclosure, technical QA; deterministic validators, no override |
| Milo | footage-intake, approval-explanation, revision coordination; workspace-scoped status, no publishing power |
| Publisher | eligible-artifact-delivery, official-platform-adapters; receipts and permission checks, no third-party auto-posting |
| Performance Analyst | outcome-ledger, retention-review, approved outlier math, next-plan; manual first, official metrics later |

Create only missing skills under existing repo conventions (typically `.claude/skills/<name>/SKILL.md` for development), with input/output contract, permitted commands, fixture examples, failure conditions, policy restrictions and tests. No agent count change. Skills can produce plans or reviewed templates; runtime consumes typed, versioned data and deterministic tools, never arbitrary agent-authored code or shell. Use existing adapter base in `services/pipeline/src/pipeline/adapters/` if confirmed. Add narrow capabilities to existing interfaces rather than creating a parallel `creative-worker` prematurely. Avoid MCP in runtime unless a specific adapter cannot otherwise function and security/reliability approval is obtained. Validate tool outputs as untrusted data.

### 21.4 Evaluation sequence and acceptance bars

| Phase | Experiment | Pass criterion and disposition |
|---|---|---|
| 0 | licenses, security, repo reconciliation | Evidence document; blocked licenses remain blocked, no installs. |
| 1a | ffmpeg-skill | Synthetic 9:16 reframe, word-timed karaoke captions, loudness-normalized audio, verification passes; compare with current typed tools. No arbitrary graphs. |
| 1b | ShortsFlow | Same footage, blind comparison of clip meaning, framing, caption accuracy, active operator time and cost. Adopt only measurable incremental win; preserve Engine v0 fallback. |
| 1c | Virlo / last30days | Terms review then same niche/profile/brief: current vs each candidate, count independently supported report claims, not number of searches; record cost, latency, rights and missing fields. No account history inferred. Paid eval owner-approved only. |
| 1d | Agent Reach | Zero-config web/YouTube/GitHub only, permitted data; same evidence benchmark; no social login/proxy channels. |
| 1e | ElevenLabs | Fixture canned audio first; one approved stock-voice internal/preview live test only; compare sync, naturalness, cost and licensing. |
| 2 | HyperFrames, licensed Remotion, optional EffectCraft | Same brand/brief/source and motion templates; human rubric for polish, legibility, sync and revision cost; select one primary renderer. Skills dev only; blocked RemoCN/Cinematic remain blocked. |
| 2 optional | FilmCraft | Only if advanced timeline gap remains; same-source baseline, exact exports, headless Linux, resources and recovery; no mandatory new engine. |
| 3 | Runtime wiring | Only accepted EVALUATE-PASS and in-architecture items after relevant gates; use existing adapters, feature flag off by default, golden fixtures, fallback tests. |
| 3 GEN | Reproduce Nov 25 explainer | Fixture scan + original reference script → 16:9 and 9:16 MP4, narration sync, captions, manifest, provenance, cost/time; human comparison against authorized reference then one owner-approved live run. |

For each experiment pre-register sample inputs, baseline, required functions, pass/fail thresholds agreed with owner, measurement method and rollback. Suggested comparison rule (proposal): zero mandatory policy/QA failures; no meaningful quality regression; at least one concrete new customer-required operation or measurable labor/cost benefit. Report p50/p95 where sample size supports it, otherwise individual measurements. No statistical claims from four fixtures. Status: ADOPT (approved), EVALUATE-PASS (evidence but owner gate pending), EVALUATE-FAIL, REJECT, BLOCKED. No phase is complete without paths, commands, outputs and decision. No paid provider keys requested until authorized run; never paste values into chat or logs.



## 22. Gate-based release roadmap and Pilot rehearsal

| Gate / slice | Evidence required |
|---|---|
| Gate 0 | VIDEO render, SCAN evaluation, GEN #47 result reported; no interruption mid-flight |
| Gate 1 / Slice 1 | Real short from authorized footage; real ASR; existing manifest/engine reused; compliance, exact approval, measured cost/time; #44 status verified |
| Gate 2 | `docs/plan/ARCHITECTURE_V1_1_RECONCILIATION.md` docs-only, current SHA and evidence; latest decision record |
| Gate 3 | Report v1 manual paid chain demonstrated under companion criteria; SCAN handoff after #42 3/3 and merge |
| Gate 4 | Pilot signed, footage acceptance recorded, schedule and success criteria agreed; production clock starts on acceptable footage (latest review) |
| Slice 2 | Professional creative direction, caption hierarchy, framing, reusable motion templates; renderer benchmark |
| Generation engine (after Slice 1) | Fixture then approved live reproduction of Nov 25 explainer; preview bonus disabled until pass |
| Slice 3 | Optional labelled B-roll, scene-level asset provenance and budget/ratio enforcement |
| Slice 4 | 60-minute repurposing and independently approved file delivery |
| Slice 5 | Client operations, Milo integration, n8n and calendar/export automation |
| Slice 6 | Official publishing and automated performance learning |
| Slice 7 | Full YouTube scripting, editing, chapters, thumbnails and SEO |

Do not impose a calendar-driven restart. Manual selling and engineering can progress independently where readiness allows; do not represent unavailable video features as sold. The source gate sequence remains the handoff sequence unless owner changes it. The earlier “two weeks from signing” is superseded by acceptable-footage clock in latest review, pending confirmation in agreement. For staggered uploads define what minimum footage is required to start and how delays affect schedule; do not silently start/reset the clock.

### 22.1 — Four-video rehearsal (test proposal)

After Slice 1, use own authorized footage and retain a reusable, versioned benchmark corpus (source/brief/brand hashes, rights, expected output, actual QA and reviewer notes). Compare candidate engines on identical fixtures and requirements; no invented virality or aesthetic score. Use: (1) talking-head educational short; (2) demonstration with movement/framing; (3) multi-clip story with brand overlays; (4) short requiring one representative client-style revision. Use actual supported capabilities; if a feature is deferred, document limitation, not simulated pass. Record per video: source duration/quality, wall-clock, active operator minutes by intake, editing, rendering supervision, QA, corrections, discretionary revisions and delivery; report preparation, walkthrough and client communication are measured separately once per engagement. Record cost, retry/revision count, QA outcome, output duration, approval and delivery. Estimate 12-video labor plus client communication and contingency; four samples are directional, not proof of SLA. If workload cannot support the two-week engagement, change scope/capacity with owner before signing rather than waive QA.

Pilot agreement/offer pack (owner + counsel, not agent code): client responsibilities, footage standard, acceptable delivery trigger, 12-video scope, two included discretionary rounds/video, free corrections of MirrorLine errors, quality-led cadence, scheduling vs client publication, no growth promises, agreed success criteria, privacy/retention/export. Track actual client outcomes manually from Pilot #1. Do not wait for automated analytics.



## 23. SCAN roadmap and handoff

| Order | Deliverable | Acceptance / boundary |
|---|---|---|
| 0 | #42 3/3 and merge; current-state reconciliation | `REPORT_V1_PLAN.md` docs-only; actual production evidence, no duplicated implementation |
| 1 | Report v1 generator | Real scan, applicable sections, gold design, complete briefs, guarantee gate, honest counts |
| 2 | Manual first-sales flow | Lead captured, authorized payment, intake, scan, PDF, walkthrough; failure/refund path proven |
| 3 | History and delivered snapshot | Private immutable PDF, workspace access and report history; protected migrations |
| 4 | Weekly plan message and approvals | Plan approval before production, exact video artifact approval before publication/delivery; align with VIDEO |
| 5 | Pilot delivery | Slice 1 proven and four-video rehearsal informs capacity; acceptable footage clock, 12-video scope, manual outcomes |
| Later | Evidence-provider evaluation | Virlo / last30days terms and measured added evidence; design only until approved |
| Later | Preview bonus | After generation engine acceptance; one labelled nonpublishable draft |
| Later | Automated fulfillment | A few manual sales validate process; approved checkout/notification/lead integration; no app email rule bypass |
| Later | Full quantitative report | Reliable matched metrics, authorized client baseline/history and enough valid recipes/briefs; reword promise only on evidence |

Manual report selling may proceed when the report meets its own approved gate; no need for a fully automated video engine. Preserve source gate/handoff coordination with VIDEO/GEN and do not interrupt active evaluations. Owner approves changes to sequencing where needed. Paid launch requires guarantee and payment readiness; no speculative claim that revenue is already earned.

After #42 3/3 and merge, Claude Code produces `docs/plan/REPORT_V1_PLAN.md` against the current repo. Include current build/production evidence, source and schema gaps per report component, actual guarantee qualification findings, precise missing fields/data sources, manual first-sales flow, report history/snapshot/invite dependencies, preview configuration, deferred evidence-contract design, tests and smallest implementation PRs. Record each S-ID as true/partial/missing/deferred with file paths and test evidence. Update `DECISIONS.md` only for owner-approved decisions; no new arbitrary decision numbering. Do not install vendors or change code merely to complete a reconciliation.

Remaining owner/operational confirmations: live payment/refund and credit policy, Pilot agreement/footage clock/revision terms, preview bonus eligibility and classification, retention/export policy, xAI/provider legal review, paid API authorization. The reviewer has not verified present repo state or external vendor terms. Do not mark these remaining operational items settled by this specification alone.



## 24. Acceptance and regression test matrix — SCAN

| ID | Scenario | Pass criterion |
|---|---|---|
| SC-01 | Public teaser request | Durable lead stored, honest status, no unsupported live scan or gap claim |
| SC-02 | Real client profile | Brand name, timezone, actual offers and avoid-list preserved; no invented facts |
| SC-03 | #42 baseline | Current build and 3/3 eval verified, actual production run inside verified budgets/lease, diagnosable log outcome |
| SC-04 | Thin or unavailable evidence | Honest guidance/limitations, no fabricated examples/ranking; guarantee fails if insufficient |
| SC-05 | Three valid distinct formats | At least three complete passing briefs tied to evidence/profile; guarantee passes before send |
| SC-06 | Three hooks from one format | Does not count as three distinct formats |
| SC-07 | Unsupported client fact, copied wording, prohibited topic | Refused with named rule; bounded rewrites; no override |
| SC-08 | Only one/two passing briefs after retries | Count honest; paid guarantee failed, operator refund path flagged; no unearned success |
| SC-09 | Missing performance metrics | Rankings/gaps/cost-of-inaction omitted; no null-as-zero or guidance-as-measurement |
| SC-10 | PDF generation | Matches applicable sample design/order, gold palette, actual counts, correct timezone, no fixture data |
| SC-11 | New scan after delivery | Prior delivered snapshot unchanged; history/download authorized; no cross-workspace access |
| SC-12 | Manual end-to-end sale | Payment verified, real report, pre-send decision, PDF delivered, walkthrough booked; refund status reconciled when needed |
| SC-13 | Pilot handoff | Approved brief/plan version, accepted footage record and clock, no publication promise, $79 credit once |
| SC-14 | Preview feature disabled | No generation, fee or customer entitlement represented; authentic Pilot not blocked |
| SC-15 | Preview enabled after acceptance | One labelled top-recipe draft, recorded provenance, creative-direction approval only; no publish path |
| SC-16 | Provider evaluation | Same niche/profile, controlled benchmark, source/terms checked, evidence quality/time/cost compared; no production wiring |
| SC-17 | Failure/retry | Named rejection, bounded time/search/cost, persistent ledger, no duplicate paid attempt from expired lease |
| SC-18 | Retention/export | Approved policy, authorized export/deletion and preserved required audit; no indefinite storage promise |

Use fixtures for normal automated tests and owner-approved live runs only. Reconcile existing `verify`, `pipeline`, `e2e`, lint/typecheck/test/build and license checks. Preserve workspace isolation and protected migration process; owner adds `migrate-production` label under current repo rules. No direct push to main, unapproved secrets/payment/auth changes or live spend.



## 25. Acceptance and regression test matrix — VIDEO/GEN

| ID | Scenario | Pass criterion |
|---|---|---|
| VT-01 | Authentic source, approved brief | One real captioned short, traceable beats and client facts, exact approved artifact, cost/time recorded |
| VT-02 | Unusable or unauthorized footage | Clear intake/refusal, no invented replacement, no paid render |
| VT-03 | TS/Python contract parity | Same valid fixtures pass; same malformed/unknown-version/tenant-invalid fixtures fail |
| VT-04 | 0%, 20%, >20%, overlapping AI intervals | Deterministic correct decision with no rounding bypass |
| VT-05 | Preview approved as creative direction | Publication/schedule rejected for every destination, including after attempted relabel |
| VT-06 | Synthetic client voice, missing rights or label | Mandatory block; approval cannot override |
| VT-07 | Change caption or media after approval | New revision/hash; old approval cannot authorize new artifact |
| VT-08 | Failed/uncertain provider submission | Bounded recovery; no untracked duplicate spending |
| VT-09 | Worker interruption mid-stage | Resume or explicit failure with durable state; no stale-worker final commit (test existing controls) |
| VT-10 | Cross-workspace asset or approval reference | Denied; no metadata/media leakage |
| VT-11 | Disconnected or unaudited platform | No public post; explicit status and manual file delivery |
| VT-12 | Render QA | Captions synced/readable, speech meaning intact, brand/rights/disclosure checked |
| VT-13 | Explainer acceptance (post-MVP) | Fixture scan + Nov 25 script → labelled 16:9 and 9:16 MP4s, narration sync, provenance, cost/time; human comparison against reference; then one authorized live run |
| VT-14 | Four-video rehearsal | All four outcomes logged; measured manual workload and cost support owner decision |
| VT-15 | Storage/deletion/export | Verify policy once defined, authorized export, cross-tenant denial, no indefinite promise |

Use synthetic fixtures for paid-provider tests by default. Preserve existing `verify`, `pipeline`, `e2e`, lint/typecheck/test/build and license checks; visual acceptance against locked design. No direct push to main. Migration PRs follow owner `migrate-production` label and existing checks; no manual merge/auto-merge for migrations. Preserve protected payments/auth/account deletion/secrets and paid API rules. Confirm exact current repo procedures in `CLAUDE.md` before execution.



## 26. Current-state reconciliation and ownership

Claude Code produces `docs/plan/ARCHITECTURE_V1_1_RECONCILIATION.md` against current head, docs-only, after Gate 1. For every V-ID and original A1–A10 item, record: accepted/partly implemented/not implemented/deferred; code path/test; current SHA; conflict; minimal next PR; owner approval required. Map resilience list before new implementation. Reconcile #44/#47, D126 corpus, `summary.json`, fixture location/merge ownership, generated audio, approval path, pending report history/snapshot/client invite, `agent_runs`, stale Higgsfield references and older publishing docs. No fabricated test status or dependency assessment.

Owner/counsel confirmations still needed: latest decision list, Pilot agreement/offer pack, exact retention/export periods, xAI/provider terms, authorized spend/keys, platform audits, full corpus coverage decision and final renderer choice. No separate architecture restart. Keep suite reuse as design preference only: reusable accounts/billing/manifest/provenance/ledger patterns where zero additional MVP cost, otherwise debt.


## 27. Claude Code execution order and owner approvals

**Paste-ready directive:** Read this entire file and the current repository instructions. Treat this file as the owner-accepted unified planning specification; do not restart MirrorLine. First produce a docs-only reconciliation of current SHA, actual implemented vs missing capabilities, active workstreams and gate status. Reuse/update the existing `ARCHITECTURE_V1_1_RECONCILIATION.md` and `REPORT_V1_PLAN.md` as execution evidence if they exist; do not create competing architecture specs. If an active #42/#44/#47 job is in flight, do not interrupt it. For every change report paths, current tests, minimal PR, dependency, approval requirement and rollback. Start with report qualification and authentic Slice 1; sell manual Report v1 when ready. After Slice 1, verify four-video rehearsal and economics before signing full Pilot. Only then progress through professional creative composition and optional generation; long-form repurposing before full growth automation. Run existing CI, license and security gates. No main pushes, protected migration changes, billing changes, credential access, deployment or paid API call without explicit owner approval. Do not install all tools. The first response should be current-state reconciliation and a small prioritized backlog, not code or a new architecture. If current gate sequencing differs, propose a minimal change with rationale and wait for owner approval. The engineering objective is one working, paid customer workflow, then measured expansion.

| Decision / gate | Disposition |
|---|---|
| Guarantee and evidence sufficiency | Approved Chapter 9 wording, manual prequalification and final fail-closed gate; payment/refund/credit operational terms remain gated. |
| Gold design and marketing copy | Approved; preserve gold and locked design; no unsupported gaps or virality. |
| Pilot agreement, credit, revisions, footage clock | $750 total, 12 videos, two weeks after accepted footage, two discretionary rounds per video; free correction of our errors. Counsel review. |
| Content authenticity and stock exceptions | Approved Chapter 16 policy: authentic client basis, original speech, 0–20% generated visual ceiling, no bypass; no universal client-origin footage floor. |
| Preview bonus | One top-recipe, labelled nonpublishable draft, disabled until engine acceptance. |
| Commercial target and retainer scope | 40% initial contribution planning target approved; actual capacity and retainer scope remain evidence-gated. |
| Data retention/export, provider terms, social app audits | Explicit policy/counsel review before paid launch or relevant feature; no unbounded promise. |
| Paid keys/experiments and dependency adoption | Approve each bounded experiment; no production secrets; xAI first, fal later. |
| Renderer and new Craft components | Choose from benchmark evidence, not feature counts. Restricted backend excluded. |

## 28. Source register and verification limitations

Revision 1.1 change record: accepted Cosmo review; closed guarantee wording, gold and authenticity-floor decisions; introduced manual pre-sale qualification, fixed report evaluation denominator, 40% planning margin, benchmark corpus and labor instrumentation; normalized master subsection numbering. No changes to inventory dispositions, canonical agents, provider priority or safety fences. Companion execution prompt and evidence pack are operational aids, not competing architectures.

Primary inputs (all supplied by owner):

1. `MIRRORLINE_PLATFORM_VIDEO_ARCHITECTURE(1).md` — ML-ARCH-01, Nov 25; production, stack, canonical agents, manifest, policy, operational controls, tests.
2. `MIRRORLINE_NICHE_REPORT_ARCHITECTURE(1).md` — ML-ARCH-02, Nov 25; offer, evidence, briefs, report, refund, first sales, telemetry and tests.
3. `v.1.2 architecture-for-claude-review(1).md` — Nov 25; historical repo facts, seven slices, prior decisions, acceptance reference and conflicts.
4. `v.1.2 niche-scan-report-for-claude-review(1).md` — Nov 25; public vs studio path, scan history, report dependencies and preview option.
5. `v1.2 MirrorLine Skills, MCPs and Repos.html` — Nov 30; latest tool adoption statuses, sources, phase rules, exclusions, historic price and licensing snapshots.

External verification limited to public Craft repository documentation and VMAF links in Chapter 20; no binaries executed, no actual MirrorLine repo accessed, no current vendor terms or prices independently audited for the earlier inventory. All earlier installation claims, PR status, cost and performance observations remain reported facts to reconcile. Historical source-local references explicitly labelled as such refer to original documents; the chapter titles here are the master navigation. No source file was overwritten. This is an owner-accepted planning baseline, not production certification. The owner approval list controls unresolved policies; any conflicting legacy language in a preserved contract is subordinate to Chapter 1.1 and Chapter 27.

**Definition of success:** a real paying business receives an evidence-backed report, usable filming instructions and authentic, professionally edited, approved videos with measurable cost and effort; the next content plan improves from permissioned outcomes. Expansion is justified only by measurable customer value and sustainable contribution.
