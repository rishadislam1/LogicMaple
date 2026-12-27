# LogicMaple screen manifest

The first 40 families and nine Tools and Studio extensions follow the order in SCREENS.md. Each ID is a test target. Planned means the URL, policy and API binding are reserved for design purposes only. Never register links from planned rows. A future screen requires server-enforced permissions, persisted actions and allowed and denied browser tests before release.

## Available navigation

| Destination | Current destination | Intended full destination | Purpose |
|---|---|---|---|
| Explore | /#explore | /programmes | Free European programme guidance |
| Academy | /#academy | /courses | Independent LogicMaple courses and bundles |
| Library | /#library | /tutorials and /articles | Free reading and chapter practice |
| Watch | /#watch | /videos | Free videos and playlists |
| Tools | /#tools | /store/tools | One-time automation licences |
| Studio | /#studio | /services | Custom projects and a downloadable brief template |

All six are guest-accessible guide anchors on the home page. The separate free utilities hub is /tools. The instructor dashboard is /studio. Account destinations stay hidden. The header and drawer use the compact home link, including in Bangla. The footer reserves 480 × 160 at 560 px and wider with a 16 px margin of clear space. Light surfaces select the original white 3D master and dark surfaces use navy 2D. At narrower widths the footer shows live text. Future admin sidebars, drawers and small receipts use compact text. Wide sign-in and document panels follow the same 440 px minimum and master theme rules.

| Test ID | Current surface and actions | Permission and data | Task | Status |
|---|---|---|---|---|
| Shell | /, skip, header, mobile menu, six guide anchors, guide search, expandable guidance, brief download | Guest, local copy | 05 | verified locally |
| Preferences | /, language, currency, theme, confirmation | Guest, allowlisted per-browser preferences, no exchange-rate conversion | 05 | verified locally |
| Directory | /, country lookup with busy, empty, invalid, unavailable, denied and expired states | Guest, GET /api/v1/countries, published data only | 03,05 | verified locally |
| Recovery | Unmatched URLs and route render failures, breadcrumbs, retry and home link | Guest, no diagnostic disclosure | 05 | verified locally |

## Inventory conventions

Braces expand to separate paths. Brackets denote URL parameters. Each listed view below includes its family index. For editable admin collections append /new, /[id], /[id]/edit, /[id]/preview, /[id]/archive/confirm and /[id]/history where relevant. Immutable ledgers, logs, receipts, snapshots and reports permit inspection and authorized exports only. Each destructive operation has a confirmation view. Resource permissions apply on every API request, file fetch and hub join. Finance has amounts and invoice metadata only. No role implies unrestricted access to project files.

The API column names the intended service area. No endpoints are implied before their owning steps. Every family needs loading, empty or no matches, validation, denied, expired and recoverable error states as applicable. Preserve filters, keyboard focus and back navigation. Mobile modes use the following rules.

- Filters use a sheet above one-column results. Tabs wrap or collapse into a section selector.
- Forms stack with inline field errors and accessible status. Lists show summaries before detail.
- Readers use a single reading column and a collapsible outline. Admin tables offer a compact list with a detail panel.
- Shared comparisons expire, certificates distinguish valid, revoked and unknown, and checkout exposes each payment outcome independently.

## Planned screens

| ID | Next routes | Actions and states from inventory | Server permission | API area | Mobile | Step | Status |
|---|---|---|---|---|---|---|---|
| S01 | `/search?type=&q=&sort=&page=` | Grouped search, autocomplete, filters, no results and full editorial home | Guest | search | filters | 18 | planned |
| S02 | `/countries?view=map`, `/countries/[code]/{overview,guide/[chapter],costs,visa,documents,housing,employment,sources}` | index, map/list, detail, guide chapters, costs, visa, documents, housing, employment and source history | Guest | countries | tabs | 10,24 | partial |
| S03 | `/universities`, `/universities/[id]/{overview,campuses,recognition,programmes,evidence}`, `/programmes`, `/programmes/[id]/{overview,requirements,fees,intakes,apply,evidence}` | browse, detail, campuses, recognition, courses, requirements, fees, intakes, application links and evidence | Guest | directory | filters | 10,11 | partial |
| S04 | `/compare/{countries,universities,programmes}`, `/compare/shared/[token]` | country, university, programme, shared view and expired share | Guest or valid share | comparisons | tabs | 21 | planned |
| S05 | `/tools/{eligibility,eligibility/results,grades,costs,credits,templates/cv,templates/sop,assistant}` | eligibility wizard and explained results, grade conversion, cost calculator, credit comparison, CV/SOP templates, assistant | Guest calculators, owner for assistant | utilities | form | 20,24,39 | planned |
| S06 | `/scholarships`, `/scholarships/[slug]`, `/scholarships/match/{questions,results}` | browse, award, matching questionnaire and results | Guest or owner for saved results | scholarships | filters | 22 | planned |
| S07 | `/deadlines`, `/deadlines/{calendar,export,packs,reminders}`, `/deadlines/[id]` | countdown list, calendar, date detail, exports, packs and reminders | Guest, owner reminders | deadlines | tabs | 23,38 | planned |
| S08 | `/articles`, `/articles/{category,tag,author,series}/[slug]`, `/articles/[slug]`, `/articles/[slug]/print` | categories, tags, author, series, reader and print | Guest | articles | reader | 26 | planned |
| S09 | /tutorials, /tutorials/[bookId], /tutorials/[bookId]/[pageId] | Paths, outline, chapter pages and practice | Guest | tutorials | reader | 27 | verified locally |
| S10 | `/videos`, `/videos/search?q=`, `/videos/{category,topic,channel,playlist}[/key]`, `/videos/watch/[id]?list=&t=`, `/me/videos`, `/admin/media/hub` | free browse, queue, share at time, personal library and editor | Guest / member / editor | videos | reader | 30 | verified locally |
| S11 | `/courses`, `/courses/{subject,instructor,bundle}/[slug]`, `/courses/[slug]`, `/courses/[slug]/{reviews,preview}`, `/courses/wishlist` | shop, subject, instructor, detail, reviews, preview, bundle and wishlist | Guest, owner wishlist | courses | filters | 32 | partial |
| S12 | `/cart`, `/checkout`, `/checkout/{sign-in,billing,return,pending,success,failed,cancelled}` | review, authentication, billing, provider return, pending, success, failed and cancelled | Own cart, signed-in buyer at payment | checkout | form | 33,34 | partial |
| S13 | `/certificates/verify/[code]` | valid, revoked and unknown | Guest verification code only | certificates | form | 36 | planned |
| S14 | `/about`, `/stories`, `/faq`, `/help`, `/contact`, `/report`, `/policies/{consent,privacy,refunds,terms,accessibility,community}` | support, corrections, consent, privacy, refunds, terms, accessibility and community rules | Guest, own consent | support | reader | 26,37,40,51 | planned |
| S15 | `/auth/{register,verify,sign-in,recover,reset,resend,mfa,recovery,expired}` | register, verify, sign in, recover, reset, MFA challenge, recovery and expired link | Guest or pending identity challenge | identity | form | 06 | verified locally |
| S16 | `/offline`, `/maintenance`, `/consent`, `/{401,403,410,429}` | Offline, maintenance, consent and remaining HTTP states | Everyone | system | form | 05,51,53 | planned |
| S17 | `/me`, `/me/{profile,education,scores,finances,preferences,recommendations}` | overview, profile, education, test scores, finances, preferences and personal recommendations | Owner | profile | form | 19,40 | planned |
| S18 | `/me/saved`, `/me/saved/{folders,comparisons,shares,notes,searches,scholarships,alerts}` | folders, comparisons, shared links, notes, saved searches, scholarships and alerts | Owner | saved | list | 21,22,38 | planned |
| S19 | `/me/applications?view=board`, `/me/applications?view=list`, `/me/applications/[id]/{overview,timeline,tasks,offers,visa,documents,transcript,calendar}` | board, list, detail, timeline, tasks, offers, visa, documents, transcript review and calendar | Owner | applications | tabs | 25 | planned |
| S20 | `/me/tools`, `/me/tools/{drafts,history,interviews,roadmap,exports}` | drafts, assistant history, exercise interviews, roadmap and exports | Owner and AI consent | assistant | list | 39 | planned |
| S21 | /me/reading | Recent, saved, annotated and completed views, bookmarks, progress, goals and export | Owner | reading | reader | 29 | verified locally |
| S22 | `/me/videos`, `/me/videos/{subscriptions,playlists,later,reactions,notes,history}` | subscriptions to channels, playlists, watch later, reactions, notes and history | Owner | media | list | 30 | planned |
| S23 | `/me/learning`, `/me/learning/[course]/{curriculum,lesson/[id],questions,quiz/[id],attempts,assignments,grades,certificate,feedback}` | purchased courses, curriculum, lesson, Q&A, quiz, attempts, assignment, grades, certificate and feedback | Enrolled owner | learning | reader | 35,36,37 | planned |
| S24 | `/me/orders`, `/me/orders/[id]/{details,invoice,payment,refund}` | order detail, invoice, payment status and refund request | Order owner | orders | list | 33,34 | partial |
| S25 | `/me/settings`, `/me/settings/{security,mfa,sessions,email,notifications,privacy,export,remove}` | security, MFA, sessions, email, notifications, privacy, export and account removal | Owner, reauthenticate for sensitive actions | settings | form | 06,38,51 | partial |
| S26 | `/me/inbox`, `/me/inbox/[id]/reply`, `/me/support`, `/me/support/[id]/{ticket,appeal}` | updates, replies, tickets and appeal tracking | Own thread or ticket | inbox | list | 37,38 | planned |
| S27 | `/studio`, `/studio/courses`, `/studio/courses/[id]/{builder,curriculum,preview,media,questions,grading,qa,learners,completion,analytics}` | instructor dashboard, course list, builder, curriculum, previews, media, questions, grading, Q&A, learners, completion and course analytics | Assigned instructor | instructor | tabs | 32,35,36,37 | partial |
| S28 | `/admin`, `/admin/{actions,alerts,activity,approvals}` | dashboard, quick actions, operational alerts, activity and approval queue | Staff with dashboard permission | dashboard | list | 07 | partial |
| S29 | `/admin/access/{users,staff,invitations,roles,permissions,sessions,restrictions,audit}` | users, staff, invitations, roles, permissions, sessions, account restrictions and audit | Access administrator or read-only auditor | access | admin | 06,07 | partial |
| S30 | `/admin/directory/{countries,regions,cities,institutions,campuses,accreditation,aliases,portals,disciplines,levels,languages,translations}` | countries, regions, cities, institutions, campuses, accreditation, aliases, portals, disciplines, levels, languages and translations | Directory editor, publisher approves | directory | admin | 10,50 | partial |
| S31 | `/admin/admissions/{programmes,versions,intakes,rounds,deadlines,fees,scoring,exceptions,simulator,scholarships,grants,visa,rates,costs}` | programmes, versions, intakes, rounds, deadlines, fees, scoring rules, exceptions, eligibility simulator, scholarships, grants, visa evidence, exchange rates and cost assumptions | Admissions editor, reviewer approves | admissions | admin | 11,12,20,22,23,24 | partial |
| S32 | `/admin/data/{rights,mappings,coverage,imports,scheduler,logs,failures,snapshots,diffs,conflicts,merge,split,staging,review,overrides,rollback,corrections,freshness}` | source rights, mappings, country coverage, imports, scheduler, logs, failed jobs, snapshots, diffs, conflicts, merge/split, staging review, overrides, rollback, corrections and freshness | Data operator, independent reviewer for rights and publication | data | admin | 12,13,14,15,16,17 | partial |
| S33 | `/admin/content/{menu,home,pages,guides,articles,paths,books,chapters,authors,tags,topics,templates,revisions,schedule,redirects,seo}` | menu, home sections, static pages, guides, articles, paths, books, chapters, authors, topics, templates, revision review, scheduled releases, redirects and SEO | Editor, publisher for releases | publishing | admin | 26,27 | planned |
| S34 | `/admin/media/{assets,uploads,channels,embeds,playlists,videos,captions,rights,transcodes,recovery}` | assets, uploads, channels, external embeds, playlists, video editor, captions, rights, transcodes and error recovery | Media editor, rights reviewer | media | admin | 08,30,31 | partial |
| S35 | `/admin/learning/{instructors,courses,bundles,curriculum,lessons,enrolments,progress,questions,quizzes,assignments,certificates,reviews}` | instructors, courses, bundles, curriculum, lessons, enrolments, progress, question banks, quizzes, assignments, certificates and reviews | Learning administrator | learning | admin | 32,35,36,37 | partial |
| S36 | `/admin/commerce/{prices,discounts,orders,transactions,webhooks,invoices,entitlements,refunds,disputes,reconciliation,reports}` | prices, discounts, orders, transactions, webhook events, invoices, entitlements, refunds, disputes, reconciliation and finance reports | Finance, scoped refund approver | commerce | admin | 33,34,49 | partial |
| S37 | `/admin/community/{reports,comments,appeals,qa,testimonials,tickets,knowledge}` | reports, comments, appeals, Q&A, testimonials, support tickets and knowledge base | Moderator or assigned support agent | community | admin | 37,49 | planned |
| S38 | `/admin/notifications/{templates,broadcasts,preview,consent,delivery,bounces,opt-outs}` | templates, broadcasts with preview and consent filters, delivery, bounces and opt-outs | Notification operator with consent scope | notifications | admin | 38 | planned |
| S39 | `/admin/ai/{providers,usage,budgets,prompts,evaluation,consent,kill-switch}` | providers, redacted usage, budgets, prompts, evaluation, consent policy and kill switch | AI administrator, redacted auditor | ai | admin | 39 | planned |
| S40 | `/admin/operations/{analytics,search,privacy,retention,jobs,health,features,localization,storage,integrations,backups,audit-exports}` | analytics, search quality, privacy requests, retention, jobs, health, feature flags, localization, storage, integrations, backups and audit exports | Operations staff with per-action grants | operations | admin | 09,49,51 | partial |
| S41 | `/tools`, `/store/tools` | /tools remains the free student utilities hub. /store/tools is the paid automation catalogue. Do not combine their filters or permissions. | Guest, separate free and retail scopes | automation | filters | 20,41 | planned |
| S42 | `/store/tools/[slug]`, `/store/tools/[slug]/{features,screenshots,sample,versions,requirements,privacy,licence,support,courses}` | features, screenshots, sample runner, versions, requirements, privacy, licence terms, support and related courses | Guest, sandbox sample only | automation | tabs | 41,42 | planned |
| S43 | `/me/tools`, `/me/purchases/tools`, `/me/purchases/tools/[id]/{grant,devices,downloads,builds,installation,updates,support}` | grants, devices, download history, builds, installation, update notices and support | Owner for drafts, licensed buyer for downloads | licensing | list | 39,43,44 | planned |
| S44 | `/services`, `/services/[slug]`, `/services/{samples,cases/[slug],process,scope,request,request/draft,request/receipt}` | Studio landing, service detail, work samples, case studies, process, scope and request form with saved draft and submission receipt | Guest, draft owner for submission | services | form | 45 | planned |
| S45 | `/me/projects`, `/me/projects/[id]/{enquiry,quotes,compare,decision,timeline,milestones,changes,messages,invoices,deliverables,revisions,handover}` | enquiries, quote comparison, decision, project timeline, milestones, change requests, messages, invoice status, deliverables, revision history and secure handover | Project member, authorized client for decisions | projects | tabs | 46,47,48 | planned |
| S46 | `/admin/tools/{catalogue,variants,validation,files,licensing,revocation,activations,incidents,support}` | catalogue, variants, release validation, distribution files, licensing, revocation, activations, incidents and support | Product manager, licensing support by scope | products | admin | 41,42,43,44 | planned |
| S47 | `/admin/studio/{services,portfolios,consent,briefs,assignments,quotes,capacity,projects,deadlines,files,revisions,invoices,acceptance,archive}` | service editor, portfolios and consent, incoming briefs, assignments, quotes, capacity, active projects, deadlines, files, revisions, invoice status, acceptance log and archive | Project manager, assigned developer or finance by task | projects | admin | 45,46,47,48 | planned |
| S48 | `/admin/commerce/orders?kind=`, `/admin/commerce/orders/[id]/lines/[line]/{grants,refunds}`, `/admin/commerce/service-invoices/reconcile` | filter by product kind, inspect per-line grant and refund history, reconcile service invoices independently | Finance, line-level grant review | finance | admin | 34,43,48 | planned |
| S49 | `/admin/access/roles/{product-manager,project-manager,developer,client,buyer,finance}`, `/admin/access/permissions/[id]/groups` | include product manager, project manager, assigned developer, external client and tool buyer. Test each role against direct APIs and SignalR groups. Finance sees amounts without unrestricted access to source files. | Access administrator only | access | admin | 07,09,43,47,48 | planned |

## 06 account actions

S15 uses POST /v1/auth/{register,verify,resend,login,recover,reset}. MFA and recovery submit the login challenge. The expired view links to replacement requests. A fresh GET /v1/auth/csrf supplies X-CSRF. Show pending, invalid details and unavailable states without disclosing recovery eligibility.

S25 delivers one /me/settings view with GET /v1/auth/me, owner-only GET and PUT /v1/auth/{id}, POST /v1/auth/{mfa,logout} and DELETE /v1/auth/sessions/{id}. The current device remains visible when no others exist. Redirect unauthenticated visitors to sign-in. Dedicated subroutes and later notification, export and removal work remain planned. Both families use a single column on mobile. Tests use AccountBoundaries and tests/home.mjs.

## 07 Admin workspace

| Route | Permission and action | Evidence |
|---|---|---|
| /admin | MFA staff see verified user, active session and pending invitation totals. Search and quick links use permitted sections. | S28 |
| /admin/access/permissions | MFA staff see role-to-section matrix. Project and product grants remain resource scoped. | S29, S49 |
| /admin/access/{users,staff,sessions} | Administrators and owners filter verified users by email and terminate sessions. | S29 |
| /admin/access/{roles,invitations} | Owners grant and remove staff roles or invite verified members. Cancel pending invitations. Last owner protected. | S29 |
| /me/settings | Recipient sees pending invitations. Acceptance requires MFA and a new sign-in. | S25 |
| /admin/access/{audit,history} | Reviewer, administrator and owner read changes or filter access events. No edits. | S29 |
| /admin/access/{flags,settings} | Administrator and owner control a public notice. GET /v1/site returns only the enabled announcement. | S29 |

GET /v1/auth/admin/workspace takes section, page and optional query. GET /export under the same prefix limits CSV to the current authorized users, staff, history or audit page. GET /inbox is recipient-only. POST /change requires CSRF and fresh server permission checks. Empty, retry, denied, signed-out and conflict states share the workspace. Narrow screens use horizontal command navigation and wrapping lists. Tests use AccountBoundaries and tests/home.mjs. Additional planned family routes above, including approvals and restrictions, are outside this prompt.

## 08 Media and private files

| View | Permission and operations | Checks |
|---|---|---|
| /admin/media/assets | MFA staff library. Editors, owners and administrators manage public media. Product and project tabs require explicit grants. Upload progress, quarantine retry, rights, tags, folder and attribution editing are inline. | S34, MediaBoundaries |
| /me/files | Authenticated document owner, project member or entitled product user. Search, preview images, upload and manage when permitted. | MediaBoundaries, home.mjs |
| /media/open | Short-lived fragment link. Anonymous public access or matching private identity. Explicit download and expired/denied state. | MediaBoundaries |

GET /v1/media lists authorized metadata by kind, scope, query and page. POST /upload, POST /{id}/scan, PUT and DELETE /{id} use CSRF under the same prefix. GET /{id}/link and GET /content check rights and permissions again. Empty, loading, inaccessible, rejected, expired and referenced states use stacked controls on narrow screens. External channels, transcodes and caption editors remain planned.

## 09 Real-time event delivery

| Surface | Permission and actions | Evidence |
|---|---|---|
| Notification drawer (public header and admin sidebar) | Signed-in members only. Shows live status, unread count, account and staff notices, mark read and mark all read. Links lead to invitations, sign-in or sessions. Loading, empty, retry, rate-limited and ended-session states. | RealtimeDeliveryAndRevocation, home.mjs |
| /admin/operations/jobs | Data steward, administrator or owner with MFA. Shows live status, pending, running, completed and failed counts and the 25 most relevant Directory jobs. Replay of a failed job requires confirmation and is audited. Denied and retry states. | RealtimeDeliveryAndRevocation, home.mjs |
| /hubs/notifications | Any signed-in session. Typed Notice and Revoked messages. Same-host Origin only, rate limited. | RealtimeDeliveryAndRevocation, RealtimeAcrossTwoInstances |
| /hubs/jobs | Same roles as the monitor, checked on connect and on every revalidation. | RealtimeDeliveryAndRevocation |

GET /v1/notifications takes after and limit 1–50. POST /v1/notifications/{id}/read and POST /v1/notifications/read-all affect only the caller and require CSRF. GET /v1/realtime/jobs and POST /v1/realtime/jobs/replay require the monitor roles. Socket messages carry a version and identifiers only. The browser refetches through these endpoints. Caddy forwards /hubs/* with WebSocket upgrade, stream retention and cookie affinity. S38 notification templates, broadcasts and preferences remain planned. S40 is partial: only the jobs view exists.

## 12 Source governance and coverage

| Route | Behaviour | Proof |
|---|---|---|
| /admin/data/rights | Data steward, reviewer, administrator or owner with MFA. Search and status filter, submit a source, new revision, approve, reject, pause, resume, revoke, schedule, and link a published field to evidence. ?source=id keeps the selection. | SourceGovernanceAndCoverage, home.mjs |
| /admin/data/coverage | Same readers. Destination × institution × category × cycle with country, category and cycle filters. Empty means unknown coverage. | SourceGovernanceAndCoverage, home.mjs |

API: GET /v1/sources, GET /v1/sources/{id}, GET /v1/sources/coverage, POST /v1/sources, and POST /v1/sources/{id}/{revisions,decisions,schedule,fields}. Writes require CSRF and are rate limited. S32 is partial: mappings, imports, logs, snapshots, diffs and the other data views remain planned.

### Step 10 destination and institution catalogue

| View | Access and state | API |
|---|---|---|
| /countries | Public index and paginated name or code search. Seeds display verification pending. | GET /v1/catalogue/destinations |
| /countries/[code] | Public overview with verified facts, membership periods, cities, categories and evidence when available. Unverified records show coverage only. | GET /v1/catalogue/destinations/{code} |
| /universities | Public index for verified institutions. Filter by name or alias and destination. | GET /v1/catalogue/institutions |
| /universities/[id] | Public profile with names, ownership, campus list, accreditation, domains, identifiers and evidence. | GET /v1/catalogue/institutions/{id} |
| /admin/directory/countries | MFA directory staff. Edit destination details and nested records. Publishers control verification and archive. | GET and PUT /v1/catalogue/admin/destinations |
| /admin/directory/institutions | MFA directory staff. Add or edit university profiles and campuses. Publishers control verification and archive. | GET, POST and PUT /v1/catalogue/admin/institutions |

The public views support loading, empty, unavailable, missing and unverified states. The admin views include denial and stale revision states. Forms and lists wrap at 360 px. See CatalogueSeedAndPublishing and tests/home.mjs. S02, S03 and S30 remain partial at the route-family level. Later guide, programme and taxonomy views are outside this step.

### Step 11 programme catalogue

| View | Access, actions and state | API |
|---|---|---|
| /programmes | Guest. Search published programme or department names, filter by institution and page results. | GET /v1/admissions/programmes |
| /programmes/[id] and /programmes/[id]/{overview,requirements,fees,intakes,apply,evidence} | Guest. Read the published revision, compare scope labels, filter by applicant category, review sources and open current official calls. | GET /v1/admissions/programmes/{id} |
| /admin/admissions/programmes | MFA editorial staff. Select a verified institution and department, edit all nested programme records, view revision history. MFA reviewer, administrator or owner publishes or archives. | GET and POST /v1/admissions/admin/departments, GET and POST /v1/admissions/admin/programmes, GET and PUT /v1/admissions/admin/programmes/{id}, GET /v1/admissions/admin/programmes/{id}/history |

The public views cover empty, unavailable and unpublished states. The editor covers denied access, validation and stale revision conflicts. All Step 11 nested operations are grouped in one editor. Later scoring and unrelated admissions screens in S31 stay planned. See ProgrammeVersionsAndPublication, ProgrammeTests and tests/home.mjs.

### Step 12 catalogue evidence follow-up

| View | Access and action | API |
|---|---|---|
| /admin/data/rights | MFA directory staff submit source rights. An independent reviewer approves the source and links a field to evidence. A programme link identifies the published revision and resolves the institution through Directory. | /v1/sources and /v1/sources/{id}/fields |
| /admin/data/coverage | MFA directory staff filter by destination, institution, data category and cycle. Historical fields stay visible in the source history. | GET /v1/sources/coverage |
| /programmes/[id]/evidence | Guest. See original editorial citations and verified registry links for the displayed revision, with an empty or unavailable state. | GET /v1/admissions/programmes/{id}/evidence?revision={number} |

### Step 13 acquisition

Operator entry point is the API executable with --acquire verify, start, resume, status and upload. It uses the existing source rights workflow at /admin/data/rights. Approved source submissions can explicitly permit raw retention and offline rendering. Without those permissions, capture digest metadata only and leave the renderer off. The operator command prints run status and retry time. It does not publish values or create a public route. See AcquisitionTests and AcquisitionCheckpointSurvivesProcessScope.

### Step 14 extraction and reconciliation

| View | Access and action | API |
|---|---|---|
| /admin/data/reconciliation | MFA stewardship and review. Stage a retained snapshot, resolve identity, compare evidence and accepted values, approve, correct and roll back. | GET and POST /v1/extraction/reviews, GET /v1/extraction/reviews/{id}, POST /v1/extraction/reviews/{id}/decisions |

### Step 16 country expansion

| View | Access and action | API |
|---|---|---|
| /admin/data/expansion | MFA source staff. Audit all country rows, filter by country, group or workflow state, and drill into source rights or reconciliation. | GET /v1/country-connectors/coverage |
| /admin/data/rights?country=XX | Source rights search starts with the selected country code. | GET /v1/sources |
| /admin/data/reconciliation?country=XX | Inspect and review proposals for one destination. | GET /v1/extraction/reviews?country=XX |

### Step 17 scheduled refresh and data quality

| View | Access and action | API |
|---|---|---|
| /admin/data/quality | MFA source staff inspect scheduled checks, record-count trends, open holds, and incident history. Reviewers can release a recovered source and resolve correction reports with a note. | GET /v1/data-quality, POST /v1/data-quality/{source}/{category}/{cycle}/release, POST /v1/data-quality/reports/{id}/resolve |
| /admin/data/reconciliation | MFA reviewers can batch-approve previously resolved, low-risk records. Conflicts, withdrawals and high-impact fields require individual review. | POST /v1/data-quality/bulk-review |
| /programmes/[id]/evidence | Guests see stale or held evidence and can submit a bounded correction report. | GET /v1/admissions/programmes/{id}/evidence, POST /v1/data-reports |
| /admin/admissions/programmes?id={id} | MFA catalogue staff can open the programme named in an error report and use the existing editor and review permissions. | GET and PUT /v1/admissions/admin/programmes/{id} |

### Step 18 public home and search

| View | Access and action | API |
|---|---|---|
| / | Guest. Search published programmes, see closing deadlines and available scholarship and country guide entries, and read a featured free lesson. English and Bangla, with wide hero artwork and compact mobile branding. | GET /v1/search/home, GET /v1/search/suggest |
| /search | Guest. Browse grouped results, use keyboard autocomplete, and apply URL filters and sort. Results have empty, invalid, retry and rate-limit states. Mobile filters open in a dialog. | GET /v1/search, GET /v1/search/suggest |
| /admin/admissions/programmes | Existing MFA access and publication rules apply when recording a source-confirmed MOI decision. | Existing admissions programme edit endpoints |

## 19 · Profiles and eligibility

| Page | Access and behavior | API |
| --- | --- | --- |
| /tools/eligibility | Public. Resume a seven-day draft in the same browser, assess published programmes and inspect sourced reasons. Age is transient. | GET, PUT, DELETE /v1/admissions/eligibility/draft and POST /v1/admissions/eligibility/assess |
| /me/profile | Verified student. Explicit save, load and delete with ownership and version checks. | GET, PUT, DELETE /v1/admissions/eligibility/profile |
| /admin/admissions/programmes | MFA-protected programme editor. Simulate a saved revision and inspect publication history. | POST /v1/admissions/admin/programmes/{id}/simulate and GET /v1/admissions/admin/programmes/{id}/publications |

## 20 · Grade and transcript tools

| Page | Access and behavior | API |
| --- | --- | --- |
| /tools/grades | Public calculator linked from eligibility. Search current equivalences, import and correct modules locally, calculate a weighted average and compare mapped credits. | GET /v1/admissions/grades/templates and POST /v1/admissions/grades/calculate |
| /tools/grades | Authenticated student only. Explicitly save, load, correct or delete the caller's encrypted worksheet. No original document retained. | GET, PUT, DELETE /v1/admissions/grades/transcript |
| /admin/admissions/equivalences | Staff library linked from programme editor. Reviewers, administrators and owners publish, archive and restore versioned scales. | GET, POST /v1/admissions/admin/equivalences |

## 21 · Shortlists and comparisons

| Page | Access and behavior | API |
| --- | --- | --- |
| /countries/[code], /universities/[id], /programmes/[id] | Device favourites store public identifiers only. No automatic sign-in merge. | Existing published catalogue and programme detail endpoints |
| /search | Students can save a named filter URL without the paging cursor. | GET, PUT /v1/admissions/saved |
| /me/saved | Device comparison open to guests. Students merge, annotate, group and remove favourites, reopen or delete searches, and create or revoke links. | GET, PUT /v1/admissions/saved, POST /v1/admissions/saved/merge, GET and POST /v1/admissions/saved/links, DELETE /v1/admissions/saved/links/{token} |
| /compare#token | Public read-only view via fragment. Displays live public records for a fixed selection. Unknown, expired and revoked tokens return the same unavailable state. | POST /v1/admissions/comparisons/read, published details and programme evidence |
| /admin/directory/countries | Existing directory permissions and review apply to optional scoped student work wording backed by destination evidence. | Existing PUT /v1/catalogue/admin/destinations/{code} |

## 22 · Scholarships and funding

| Page | Access and behavior | API |
| --- | --- | --- |
| /scholarships | Public award search and provider profiles via the provider filter. Free matching sends optional answers in a request body and displays reasons, review states and source dates. | GET /v1/admissions/scholarships and POST /v1/admissions/scholarships/match |
| /scholarships/[id] | Published award, component coverage and basis, provider, verified source, deadline certainty, programme links and official application. Device bookmarks can be explicitly merged into an account. | GET /v1/admissions/scholarships/{id}, existing programme details and shortlist operations |
| /me/saved and /compare | Bookmarked scholarship labels, coverage and deadlines follow public award availability. Notes remain private. | Existing shortlist and comparison endpoints plus public award lookup |
| /admin/admissions/scholarships | Admissions staff list, search, create and edit drafts, link published programmes and inspect reviewed evidence. Reviewer, administrator or owner privileges required to publish, archive and restore. | GET and POST /v1/admissions/admin/scholarships, existing programme and evidence endpoints |

## 23 · Deadlines and calendar packs

| Route | Audience and behavior | API |
| --- | --- | --- |
| /deadlines | Public agenda, monthly actions, print or save PDF, filters by tab, country, month and q. Event and country ICS downloads. | GET /v1/admissions/deadlines and /v1/admissions/deadlines/export.ics with id or country |
| /deadlines?tab=tracked | Signed-in account, track, remove, acknowledge corrections, create, rotate or revoke a subscription. | POST /v1/admissions/deadlines/{id}/track with sequence (zero removes), POST /v1/admissions/deadlines/subscription with revoke, GET /v1/admissions/deadlines/private.ics with bearer token |
| /admin/admissions/deadlines | Reviewer, administrator or owner. Publish, revise, cancel or reinstate an application round. | GET /v1/admissions/admin/access and POST /v1/admissions/admin/deadlines |

## 24 · Costs and country guides

| Route | Audience and behavior | API |
| --- | --- | --- |
| /tools/costs | Free guest or member estimate, one input currency and optional direct or inverse comparison. No saved applicant amounts. | POST /v1/admissions/budget |
| /countries/[code]/guide | Public English or Bangla guide, available-language fallback, review warning, nationality exceptions and official links. Linked from country details. | GET /v1/admissions/guides?country=code |
| /admin/admissions/costs | Reviewer, administrator or owner publishes, revises, archives, restores and imports permission-confirmed FX batches. | GET /v1/admissions/admin/access, GET and POST /v1/admissions/admin/guides, POST /v1/admissions/admin/rates |

## 25 · Self-service application planner

| Route | Audience and behavior | API |
| --- | --- | --- |
| /me/applications | Free CV, motivation, MOI request and sponsor templates. Authenticated students see only their own intake board, list, history, reminders and printable roadmap. Custom HTTPS targets or published programme rounds. | GET and POST /v1/admissions/applications, DELETE /v1/admissions/applications/{id}?version=n and public programme search/detail |
| /me/files | Existing private document vault reused across plans. Only ready, unexpired documents owned by the student are selectable. | GET /v1/admissions/applications/vault plus existing media endpoints |

## 26 · Publishing and free articles

| Route | Audience and behavior | API |
| --- | --- | --- |
| /articles | Free index with language, full-text substring search across content and metadata, author, tag, topic and series links and pagination. | GET /v1/articles?q=&language=&page=0 |
| /articles/[language]/[slug] | Public article with author profile, translation links, semantic blocks, citations, print, SEO and redirects from previously released paths. | GET /v1/articles/read/{language}/{slug} |
| /articles/rss.xml | Public RSS of the newest 20 live editions, server API origin required. | GET /v1/articles |
| /admin/content/articles | MFA author sees own drafts. Editors work across authors. Reviewers, administrators and owners can publish reviewed revisions, schedule or withdraw. Preview, autosave, conflict recovery, translations and rollback to a new draft. | GET /v1/articles/cms/access, GET and POST /v1/articles/cms, GET /v1/articles/cms/{id}?revision= |

## 27 · Chapter-based tutorials

| Route | Access and workflow | API |
|---|---|---|
| /tutorials?q=…&page=0 | Free title and path search, ordered by learning path and stage. | GET /v1/tutorials |
| /tutorials/[bookId] | Public outline, prerequisites, level and estimated time. | GET /v1/tutorials/{id} |
| /tutorials/[bookId]/[pageId] | Stable public page, section, TOC search, example, glossary, exercise, worksheet, checkpoint, previous/next and final completion. | Released snapshot only. No progress account required. |
| /admin/content/tutorials | MFA editor and publishing roles can edit, duplicate, reorder, preview and save. Reviewer, administrator or owner can publish, archive or republish. | GET /v1/tutorials/cms and /v1/tutorials/cms/{id}, POST /v1/tutorials/cms with CSRF and expected revision. |

## 28 · Book reader and page turns

| Route | Access and navigation | Data |
|---|---|---|
| /tutorials/[bookId]/[pageId] | Guest, released pages only. TOC, arrows within reader, native links, swipe and reading settings. | GET /v1/tutorials/{id} |
| /articles/[language]/[slug] | Guest. Same-language published series ordered by release then slug. | GET /v1/articles/read/{language}/{slug} returns nullable position with adjacent slugs. |
| /countries/[code]/guide?chapter=[key] | Guest. Full guide remains at the URL without a chapter. | GET /v1/admissions/guides |
| Shared Folio text lesson component | The host supplies authorized HTML and allowed adjacent links. Locked targets have no link or prefetch. | No new lesson route or entitlement service. |

## 30 · Free video hub

Guest GET /v1/videos and /v1/videos/{id}/{poster,play} expose published selections and ready public assets. Channel, playlist and watch keys are UUIDs. Categories and topics use encoded labels. Sharing uses seconds in the watch URL. Members GET/POST /v1/videos/me and POST /v1/videos/me/reports. Editors, administrators and owners GET/POST /v1/videos/cms with revision checks. No public upload. History and autoplay default off.

## 29 · Personal reading library

| Interface | Access and operation | API |
|---|---|---|
| /me/reading | Owner only. Recent pages, resume, saved collections, annotated and completed filters, cumulative page goal, JSON export, delete and clear. | GET and POST /v1/me/reading |
| Public tutorial pages, articles and country guide chapters | Reading stays free. Signed-in readers can record progress and attach coloured highlights and private notes to selected text. | POST /v1/me/reading with CSRF, authenticated owner and expected revision |
| Offline text download for the unchanged original CSV tutorial | Authenticated, public seed text only. No service worker or cached private library. | GET /v1/me/reading/offline/{page} |

## 31 · Video pipeline and accessible player

| Route | Scope | API |
|---|---|---|
| /admin/media/video | Rights-confirmed public MP4 for editors, administrators and owners. Product managers require the product grant for paid uploads. Only the uploader with current authority may inspect, resume or retry. | POST /v1/media/video, GET or POST /v1/media/video/{id}/upload, POST /v1/media/video/{id}/retry |
| /media/player/[id] | Ready owned video, chapters, searchable captions, poster and adaptive HLS. Guest for public media. Paid product grant or unexpired entitlement checked per request. | GET /v1/media/video/{id} and /v1/media/video/{id}/files/{file} |
| Player notes and position | Signed-in member with current viewing permission. Revision checked on save. | GET or POST /v1/media/video/{id}/progress |
| /admin/media/hub and /videos/watch/[id]?t=seconds | Editors choose a ready public HLS ID, existing MP4 or YouTube ID. Guests can watch rights-cleared selections. A supplied timestamp takes priority over resume. YouTube loads only after consent. | GET /v1/videos, GET or POST /v1/videos/cms and the owned playback endpoints above |

## 32 · Academy authoring and storefront

| Route | Access and behavior | API |
|---|---|---|
| /courses, /courses/subject/[label], /courses/instructor/[name], /courses/[id], /courses/[id]/preview, /courses/bundle/[id] | Guest. Public outlines, prices, instructor profiles and preview IDs only. Academy products use separate IDs from university programmes. | GET /v1/courses and existing public HLS |
| /courses/wishlist | Signed-in owner, anti-forgery on change | GET and POST /v1/courses/wishlist |
| /courses/[id] enrolled content | Active, product-specific paid entitlement. Archived course remains available via direct URL. Paid media requests independently recheck access. | GET /v1/courses/{id}/content with optional approved edition revision |
| /studio, /studio/courses | MFA instructor with active profile, scoped to own products. Inline builder, history, quality submission, media picker and draft preview. | GET and POST /v1/courses/studio, GET /v1/courses/studio/{id}/{revision} and /v1/courses/studio/{id}/assets |
| /admin/learning | MFA owner or administrator. Instructor profiles, approvals and returns, scheduling, ranking, bundles and archive. Restore by submitting and approving a new edition. | Studio APIs plus POST /v1/courses/studio/instructors |

No payment activation, review submission by customers, or assessment workflows in this step.

## 33 · Retail checkout

| Route | Who and what | API |
|---|---|---|
| /cart | Guest or signed-in buyer. Per-tab product references only. Academy course and bundle buttons lead here. | GET /v1/courses |
| /checkout | Sign-in handoff, invoice details, currency, coupon, ten-minute server quote and unpaid order review. | POST /v1/retail/quotes and /v1/retail/orders |
| /me/orders and /me/orders/[id] with optional /details or /invoice | Signed-in buyer only. Search, history and printable unpaid order receipt. | GET /v1/retail/orders?page=0&q= and /v1/retail/orders/{id} |
| /admin/commerce | MFA finance, administrator or owner. Invoice, order and coupon search, grant snapshots, price history by product UUID, coupon scheduling and caps. | GET /v1/retail/admin/orders and /orders/{id}, GET /v1/retail/admin/prices/{id}, GET and POST /v1/retail/admin/coupons |

Order creation records the proposed grants and never activates access or calls a payment provider. Studio contracts do not enter retail orders.

## 34 · Payments and access

| Route | Access and actions | API |
| --- | --- | --- |
| /me/orders/{id}/invoice, /me/orders/{id}/payment, /me/orders/{id}/refund | Buyer receipt, hosted checkout or simulator, reconciliation, refund request and course links | GET and POST /v1/retail/orders/{id}/payment |
| /admin/commerce | Finance with MFA, order lookup, reconciliation, review, line or balance refunds and disputes | GET and POST /v1/retail/admin/orders/{id}/payment |
| /api/payments/ssl/return/{id} | Public GET or POST, redirects to private receipt without settling | /payments/ssl/return/{id} |
| /api/payments/ssl/ipn/{id} | Public form POST, server validation before settlement | /payments/ssl/ipn/{id} |

## 35 · Enrolled learning

| Route | Audience and behaviour | API |
| --- | --- | --- |
| /me/learning | My courses and resume links from current course and bundle grants | GET /v1/courses/learning |
| /me/learning/{id} | Enrolled learner overview, prerequisites, edition upgrade and next study session | GET and POST /v1/courses/learning/{id} |
| /me/learning/{id}/{lesson} | Enrolled learner with prior lessons complete. Private notes, transcript, owned player, resources, tutorial reader link and completion | GET /v1/courses/learning/{id}?lesson={lesson}, POST /v1/courses/learning/{id} |
| /studio and /admin/learning | Active instructor for own editions or administrator. Anonymous progress, mean percentage and completion counts | GET /v1/courses/studio/progress |

The course detail content endpoint uses the same edition and omits locked lesson payloads. Study reminders open the course overview.

## 36 · Assessments and certificates

| Screen | Access | API |
| --- | --- | --- |
| /tutorials/{id}/{lesson} | Free checkpoint, signed-in graded practice with edition 0 | POST /v1/tutorials/{id}/check/{lesson} and course exam routes |
| /me/learning/{id}/{lesson} | Enrolled learner after prerequisites | GET /v1/courses/exams/{product}/{edition}/{lesson}, POST /v1/courses/exams |
| /studio and /admin/learning | Scoped instructor or admin banks, reuse and review. Admin certificate issue and revocation | GET and POST /v1/courses/studio/exams, POST /v1/courses/studio/mark and /v1/courses/certificates |
| /me/learning/{id} | Learner print, share and hide after completion and issue | POST /v1/courses/certificates |
| /certificates/verify/{token} | Public status for opaque links with opt-in disclosure | GET /v1/courses/verify/{token} |

## 37 · Discussion and trust

| Route | Audience | API |
| --- | --- | --- |
| /articles/{language}/{slug}, /tutorials/{id}/{lesson}, /videos/watch/{id} | Public approved comments on published articles, tutorial books and hub videos. Signed-in replies, reports, likes and own edits | GET and POST /v1/community/{kind}/{topic} for article, tutorial and video |
| /courses/{id} | Public approved reviews. Active purchasers can rate and review | review thread |
| /me/learning/{id}, /studio | Active purchasers and assigned instructors with MFA | qa thread |
| /stories | Anonymous topic totals. Signed-in opt-in and withdrawal | experience thread, zero UUID |
| /report | Signed-in private correction requests | correction thread, zero UUID |
| /policies/community | Public rules and reporting links | Static |
| /admin/community | MFA moderator, administrator or owner. Search, states, history, reports, appeals, block and unblock, resolution, redaction | GET and POST /v1/community/queue |

## 38 · Event reminders and communication

| Route | Audience and behaviour | API |
| --- | --- | --- |
| /me/inbox | Signed-in member. Topic and unread filters, older pages, mark read, live refresh and reconnect recovery | GET /v1/notifications, POST /v1/notifications/{id}/read and /read-all |
| /me/settings/notifications | Signed-in member. Inbox and email choices per topic, language, time zone, quiet hours, digests, resume after a bounce, own delivery history. Linked from /me/settings | GET and PUT /v1/notifications/preferences, POST /v1/notifications/resume, GET /v1/notifications/deliveries |
| /unsubscribe | Anyone holding an email link. The token stays in the URL fragment and nothing changes until the button is pressed | POST /v1/notifications/unsubscribe |
| /admin/notifications | MFA administrator or owner. Delivery log, bounce and opt-out totals, templates in both languages, news preview and send to members who chose news | GET /v1/notifications/admin/log, /templates, /templates/{kind} and /news, POST /v1/notifications/admin/news/preview and /news |
| /articles/{language}/{slug}, /tutorials/{id}/{lesson}, /videos/watch/{id}, /courses/{id}, /courses/bundle/{id}, /programmes/{id}, /scholarships/{id} | Public. User-initiated WhatsApp link with the page title and public path only | None |
| /api/mail/unsubscribe/{token} | Mail provider one-click POST, no cookie. GET returns 405 | /mail/unsubscribe/{token} |
| /api/mail/events | Signed bounce and complaint webhook. 404 until a secret is configured | /mail/events |

## 39 · AI search and student tools

- Public `/tools` and `/search` offer optional natural-language suggestions via POST `/v1/admissions/tools/filters`. Edit or remove filters before opening the regular programme search. Only the selected search filters enter the URL.
- `/programmes/{id}` links to `/me/tools?programme={id}`. Signed-in members use POST `/v1/admissions/tools/run` and GET or DELETE `/v1/admissions/tools/history`. Save is opt-in. The viewer shows up to 30 recent entries. Delete removes all entries for that member. Exports are local text files.
- `/admin/ai` uses GET and POST `/v1/admissions/tools/admin` and POST `/v1/admissions/tools/admin/evaluate` for administrator or owner with MFA. Loading an old version requires an explicit save to publish. Disabling tools leaves history deletion and regular search available.

## 40 · Student home and navigation

- Public `/about`, `/faq`, `/help`, `/contact`, `/policies` and `/policies/{privacy,terms,refunds,accessibility,community}`. Help searches the local bilingual knowledge base. Contact directs students to private tickets and the existing correction form at `/report`. No booking, lead form or sales referral.
- Public `/stories` displays approved original stories via `/v1/community/story/{empty-guid}`. Signed-in authors explicitly opt in and may withdraw. Separate anonymous experience counts retain their original consent. Existing moderation runs at `/admin/community`.
- Member `/me` assembles existing member-specific admissions, learning, library, videos and notification APIs. `/me/support` lists, creates, replies and reopens via GET/POST `/v1/me/support`. Other members cannot read or write the thread.
- Administrator or owner with MFA uses `/admin/support` and GET/POST `/v1/admin/support` to filter, reply and resolve. The same screen edits the menu and footer via POST `/v1/navigation`. GET is public. Only implemented destinations are selectable.

## Tool catalogue, checkout and licensing (steps 41 and 43, verified locally)

| Route | Actions | Permission |
|---|---|---|
| /store/tools, /store/tools/[slug] | Filter, compare systems, read release history, add a variant or course-plus-tool bundle to the cart | Guest; archived products only for licence holders |
| /me/licences | See licences and devices, create a one-time activation code, release a device | Signed-in owner of the licence |
| /admin/tools | Draft, submit, publish by a second person, return, archive, preview | Administrator or owner with MFA; scoped product manager |
| /admin/licences | Manage variants, inspect grants and history, suspend, restore, free seats, transfer, revoke | Owner, administrator or finance |

Installed tools use POST /v1/licensing/device/{activate,check,deactivate} with a one-time code or device token. These three carry no browser session and are exempt from antiforgery.

Links and GET forms between these and all other screens change page without reloading the document (web/app/navigation.tsx).

## Downloads, updates and support (step 44, verified locally)

| Route | Actions | Permission |
|---|---|---|
| /me/purchases/tools | Licences, releases, notes, checksums, installation guides, five-minute download links, tool support tickets | Signed-in licence owner; downloads need a usable licence covering the release |
| /admin/tools/builds | Upload, scan, approve by a second person, withdraw and restore, notify covered members | Product manager or administrator uploads; reviewer releases |
| /admin/support | Reply to and resolve tickets | Owner and administrator: all. Support role: purchased-tool tickets only |

## Studio services and project briefs (step 45, verified locally)

| Route | Actions | Permission |
|---|---|---|
| /services, /services/[kind] | Scope, exclusions, approved work samples, process, request | Public |
| /services/request | Draft, attach, consent, send, receipt | Signed-in client, own enquiry only |
| /me/projects | Own enquiries, answer a question, withdraw | Signed-in client |
| /admin/studio | Queue, claim or assign, review, ask, decline; service and sample editor | Project manager (own and unassigned); administrator and owner (all, assignment, content) |

## Studio quotes (step 46, verified locally)

| Route | Actions | Permission |
|---|---|---|
| /me/projects/quotes | Read and compare sent versions, print or save as PDF, accept, decline, request a change | The client who sent the enquiry |
| /admin/studio/quotes | Draft versions, discard, approve and send, print | Assigned project manager or lead drafts; only an administrator or owner who did not write the last draft sends |

## Studio project workspace (step 47, verified locally)

| Route | Actions | Permission |
|---|---|---|
| /me/projects | Projects the person belongs to, with progress and late work | Members |
| /me/projects/workspace | Milestones, file versions, reviews, price or scope changes, discussion, people, timeline | Client, client colleague, assigned manager or developer, administrator and owner; actions differ by role |
| /admin/studio/projects | Work by week, load per developer, late filter | Manager, developer, administrator and owner |
| /hubs/projects | Live nudge with project id and sequence only | Checked per project when joining |

## Studio billing and handover (step 48, verified locally)

| Route | Actions | Permission |
|---|---|---|
| /me/projects/account | Invoices, test payments, refunds, disputes, handover checklist, issues, acceptance, closure | Client pays and accepts; manager issues invoices and closes; finance, administrator and owner refund; developers see handover and issues only |
| /me/projects/receipt | Printable receipt for one received payment | As the billing page |
| /admin/studio/finance | Totals per currency, overdue, pending and disputed invoices | Finance, administrator and owner |

## Step 49

- /admin/operations/{analytics,search,privacy,health,audit-exports}: built. Reports and CSV export by role; data requests, system state and export log for owners and administrators.
- /me/settings/privacy: a signed-in member asks for a data copy or deletion and sees the outcome.
- Gaps: see [route-audit-49.md](route-audit-49.md).

## Step 50

- `/bn/<public path>` shows the same entity in Bangla; `/en/<path>` redirects to the unprefixed path; private paths lose the prefix.
- `/robots.txt` and `/sitemap.xml`: list published records only and need `PUBLIC_SITE_ORIGIN`; without it robots disallows everything.
- Canonical and hreflang are sent as `Link` headers. Private screens send `noindex, nofollow`; search and filtered listings send `noindex, follow`.


## Step 51

- `/me/settings/privacy`: download your data, analytics consent history, staff requests and account deletion (password, authenticator code when enabled, typed confirmation).
- API: `GET /v1/privacy/consent`, `GET /v1/privacy/export`, `POST /v1/privacy/delete`. Access review and retention: API `infra/security.md`.


## Step 52

- All page routes are audited by `tests/audit.mjs`; the journey and capacity matrix is in `docs/acceptance-52.md`.
