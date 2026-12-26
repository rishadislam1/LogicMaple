# Admin route audit · step 49 · 2026-12-26

Every admin route listed in the route inventory (`docs/routes.md`, from the screen specification), compared with the page files in `web/app`. A page file proves a route resolves, not that every listed function on it is complete.

Built: 37. Missing: 137.

### S10 /videos, /videos/search?q=, /videos/{category,topic,channel,playlist}[/key], /videos/watch/[id]?list=&t=, /me/videos, /admin/media/hub

Built (1): /admin/media/hub

Missing (0): none

### S28 /admin, /admin/{actions,alerts,activity,approvals}

Built (1): /admin

Missing (4): /admin/actions, /admin/alerts, /admin/activity, /admin/approvals

### S29 /admin/access/{users,staff,invitations,roles,permissions,sessions,restrictions,audit}

Built (7): /admin/access/users, /admin/access/staff, /admin/access/invitations, /admin/access/roles, /admin/access/permissions, /admin/access/sessions, /admin/access/audit

Missing (1): /admin/access/restrictions

### S30 /admin/directory/{countries,regions,cities,institutions,campuses,accreditation,aliases,portals,disciplines,levels,languages,translations}

Built (12): /admin/directory/countries, /admin/directory/regions, /admin/directory/cities, /admin/directory/institutions, /admin/directory/campuses, /admin/directory/accreditation, /admin/directory/aliases, /admin/directory/portals, /admin/directory/disciplines, /admin/directory/levels, /admin/directory/languages, /admin/directory/translations

Missing (0): none

### S31 /admin/admissions/{programmes,versions,intakes,rounds,deadlines,fees,scoring,exceptions,simulator,scholarships,grants,visa,rates,costs}

Built (4): /admin/admissions/programmes, /admin/admissions/deadlines, /admin/admissions/scholarships, /admin/admissions/costs

Missing (10): /admin/admissions/versions, /admin/admissions/intakes, /admin/admissions/rounds, /admin/admissions/fees, /admin/admissions/scoring, /admin/admissions/exceptions, /admin/admissions/simulator, /admin/admissions/grants, /admin/admissions/visa, /admin/admissions/rates

### S32 /admin/data/{rights,mappings,coverage,imports,scheduler,logs,failures,snapshots,diffs,conflicts,merge,split,staging,review,overrides,rollback,corrections,freshness}

Built (2): /admin/data/rights, /admin/data/coverage

Missing (16): /admin/data/mappings, /admin/data/imports, /admin/data/scheduler, /admin/data/logs, /admin/data/failures, /admin/data/snapshots, /admin/data/diffs, /admin/data/conflicts, /admin/data/merge, /admin/data/split, /admin/data/staging, /admin/data/review, /admin/data/overrides, /admin/data/rollback, /admin/data/corrections, /admin/data/freshness

### S33 /admin/content/{menu,home,pages,guides,articles,paths,books,chapters,authors,tags,topics,templates,revisions,schedule,redirects,seo}

Built (1): /admin/content/articles

Missing (15): /admin/content/menu, /admin/content/home, /admin/content/pages, /admin/content/guides, /admin/content/paths, /admin/content/books, /admin/content/chapters, /admin/content/authors, /admin/content/tags, /admin/content/topics, /admin/content/templates, /admin/content/revisions, /admin/content/schedule, /admin/content/redirects, /admin/content/seo

### S34 /admin/media/{assets,uploads,channels,embeds,playlists,videos,captions,rights,transcodes,recovery}

Built (1): /admin/media/assets

Missing (9): /admin/media/uploads, /admin/media/channels, /admin/media/embeds, /admin/media/playlists, /admin/media/videos, /admin/media/captions, /admin/media/rights, /admin/media/transcodes, /admin/media/recovery

### S35 /admin/learning/{instructors,courses,bundles,curriculum,lessons,enrolments,progress,questions,quizzes,assignments,certificates,reviews}

Built (0): none

Missing (12): /admin/learning/instructors, /admin/learning/courses, /admin/learning/bundles, /admin/learning/curriculum, /admin/learning/lessons, /admin/learning/enrolments, /admin/learning/progress, /admin/learning/questions, /admin/learning/quizzes, /admin/learning/assignments, /admin/learning/certificates, /admin/learning/reviews

### S36 /admin/commerce/{prices,discounts,orders,transactions,webhooks,invoices,entitlements,refunds,disputes,reconciliation,reports}

Built (0): none

Missing (11): /admin/commerce/prices, /admin/commerce/discounts, /admin/commerce/orders, /admin/commerce/transactions, /admin/commerce/webhooks, /admin/commerce/invoices, /admin/commerce/entitlements, /admin/commerce/refunds, /admin/commerce/disputes, /admin/commerce/reconciliation, /admin/commerce/reports

### S37 /admin/community/{reports,comments,appeals,qa,testimonials,tickets,knowledge}

Built (0): none

Missing (7): /admin/community/reports, /admin/community/comments, /admin/community/appeals, /admin/community/qa, /admin/community/testimonials, /admin/community/tickets, /admin/community/knowledge

### S38 /admin/notifications/{templates,broadcasts,preview,consent,delivery,bounces,opt-outs}

Built (0): none

Missing (7): /admin/notifications/templates, /admin/notifications/broadcasts, /admin/notifications/preview, /admin/notifications/consent, /admin/notifications/delivery, /admin/notifications/bounces, /admin/notifications/opt-outs

### S39 /admin/ai/{providers,usage,budgets,prompts,evaluation,consent,kill-switch}

Built (0): none

Missing (7): /admin/ai/providers, /admin/ai/usage, /admin/ai/budgets, /admin/ai/prompts, /admin/ai/evaluation, /admin/ai/consent, /admin/ai/kill-switch

### S40 /admin/operations/{analytics,search,privacy,retention,jobs,health,features,localization,storage,integrations,backups,audit-exports}

Built (6): /admin/operations/analytics, /admin/operations/search, /admin/operations/privacy, /admin/operations/jobs, /admin/operations/health, /admin/operations/audit-exports

Missing (6): /admin/operations/retention, /admin/operations/features, /admin/operations/localization, /admin/operations/storage, /admin/operations/integrations, /admin/operations/backups

### S46 /admin/tools/{catalogue,variants,validation,files,licensing,revocation,activations,incidents,support}

Built (0): none

Missing (9): /admin/tools/catalogue, /admin/tools/variants, /admin/tools/validation, /admin/tools/files, /admin/tools/licensing, /admin/tools/revocation, /admin/tools/activations, /admin/tools/incidents, /admin/tools/support

### S47 /admin/studio/{services,portfolios,consent,briefs,assignments,quotes,capacity,projects,deadlines,files,revisions,invoices,acceptance,archive}

Built (2): /admin/studio/quotes, /admin/studio/projects

Missing (12): /admin/studio/services, /admin/studio/portfolios, /admin/studio/consent, /admin/studio/briefs, /admin/studio/assignments, /admin/studio/capacity, /admin/studio/deadlines, /admin/studio/files, /admin/studio/revisions, /admin/studio/invoices, /admin/studio/acceptance, /admin/studio/archive

### S48 /admin/commerce/orders?kind=, /admin/commerce/orders/[id]/lines/[line]/{grants,refunds}, /admin/commerce/service-invoices/reconcile

Built (0): none

Missing (4): /admin/commerce/orders?kind=, /admin/commerce/orders/[id]/lines/[line]/grants, /admin/commerce/orders/[id]/lines/[line]/refunds, /admin/commerce/service-invoices/reconcile

### S49 /admin/access/roles/{product-manager,project-manager,developer,client,buyer,finance}, /admin/access/permissions/[id]/groups

Built (0): none

Missing (7): /admin/access/roles/product-manager, /admin/access/roles/project-manager, /admin/access/roles/developer, /admin/access/roles/client, /admin/access/roles/buyer, /admin/access/roles/finance, /admin/access/permissions/[id]/groups

## Reading this

- "Missing" means no page resolves at that path. Several functions exist on a combined page instead: orders, discounts and payment actions on `/admin/commerce`; moderation on `/admin/community`; tickets on `/admin/support`; tool versions and builds on `/admin/tools`; enquiries, quotes, projects and finance on `/admin/studio`.
- Step 49 added `/admin/operations/{analytics,search,privacy,health,audit-exports}` and the member page `/me/settings/privacy`.
- The other gaps belong to features that are not built. No placeholder page or menu item was added for them.
- `retention`, `integrations` and `backups` have no screen of their own; `/admin/operations/health` shows their configured state. There is no backup job.
