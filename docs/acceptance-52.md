# End-to-end acceptance · step 52 · 2026-12-27

Local results. **Browser journeys use a mocked API**; the same actions are proved against PostgreSQL by the API tests. No journey has yet run with website, API and database together, and nothing is verified on a deployed system.

## Test matrix

Browser journeys: `node tests/journeys.mjs` (website). API tests: `dotnet test LogicMapleAPI.slnx`.

| Journey | Browser | API test |
|---|---|---|
| Guest compares degrees | shortlists (in `home`) | ShortlistDeviceMergeAndPrivateLinks |
| Student saves a deadline | calendar (in `home`); not set up with Bangladesh-specific data | CalendarSubscriptions |
| Reader turns pages | `reader`, `reader-lock`, `reading` | TutorialLifecycle, ReadingLibrarySync |
| Viewer seeks a transcript | `video`, `hub` | VideoPipelineAndRevocation, VideoHubLifecycle |
| Instructor publishes a course | `academy`, `learning`, `exams` | AcademyPublication |
| Buyer pays and receives access | `retail`, `billing` | PaymentLifecycle |
| Mixed order (course with tool licence) | — (API only) | ToolPurchaseSeatsAndStaffControls |
| Activation failure and recovery | — (API only) | ToolPurchaseSeatsAndStaffControls, PurchasedDownloadsUpdatesAndSupport |
| Moderator responds | `community` | AcademyDiscussion, PublishingLifecycle |
| Steward approves changed data | `home` (review imports) | country connector review-and-replay tests |
| Brief to invoice and handover | `studio`, `quotes`, `workspace`, `billing` | StudioProjectRunsFromEnquiryToReceiptAcceptanceAndArchive |
| Refused and signed-out access | `audit` | AnonymousVisitorsReachOnlyListedRoutes |
| Capacity: imports with search and playback | — | SearchAndPlaybackStayAvailableDuringImports |

## Route and brand audit

`tests/audit.mjs` opens every page route as a guest and as a member who is refused, at 360 px. It fails on a server error, script error, blank page, sideways scroll, a button with no action, a placeholder or broken link, and serious accessibility violations. For both themes it checks logo proportions, clipping, accessible name, correct artwork, the compact name, ten colour pairs from the computed tokens and rendered contrast.

Signed-in success states are covered by the journeys, not by this sweep. Dynamic routes use sample identifiers.

## Repaired

- Signed-out and refused states of 14 routes had no page title.
- The automation catalogue rendered an empty title.
- Links inside paragraphs were distinguished only by colour.
- The privacy page's sign-in link led to a missing page.
- Four journeys no longer matched the application; CI ran only part of the set.

## Colour contrast (computed)

Lowest text pair 6.29 (on-action on action, both themes); lowest focus indicator 6.32. All meet WCAG AA.

## Remaining accessibility findings (moderate, not failing)

Counted per route visit: no level-one heading (27), no `main` landmark (12), content outside landmarks (10). These are mostly loading, refused and signed-out states. No manual screen-reader or keyboard-only review of every route was done.

## Measured latency

In-process server (no network), PostgreSQL on the same Windows machine, 12 concurrent readers, a small catalogue, 277 source documents imported during the second phase. No request failed.

| Call | Idle p50 / p95 ms | During import p50 / p95 ms |
|---|---|---|
| `/v1/search/` | 275 / 360 | 295 / 405 |
| `/v1/search/home` | 765 / 980 | 819 / 1030 |
| 1 MiB video segment | 442 / 585 | 504 / 679 |

Page load budgets and baseline: [performance.md](performance.md).

## Bottlenecks

- Home search is slow even on a small catalogue; examine its queries before real data volume.
- Video segments are read from the database through the API. Move delivery to object storage behind signed access before real traffic.
- The import phase mostly skips already-imported documents after the first pass, so sustained write load is not measured.

## Blockers for launch

- No deployment target; no live payment, mail, malware-scanner or storage provider verified.
- Legal, accountant and merchant review (API `infra/security.md`).
- Country coverage is partial: see the coverage audit (API `infra/coverage-audit-2026-12-26.md`). Connectors stage evidence; most publish nothing.
- Kazakhstan times use a shared +06:00 conversion for Asia/Almaty.
- Several admin screens in SCREENS.md are not separate pages (`docs/route-audit-49.md`).
- Two-instance realtime test skipped without Redis.
