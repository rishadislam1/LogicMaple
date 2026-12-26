# Performance budgets and baseline

## Budgets (mobile)

| Measure | Budget |
|---|---|
| Largest contentful paint | 4000 ms |
| Cumulative layout shift | 0.1 |
| JavaScript transferred | 450 KB |
| Total transferred | 900 KB |

`tests/performance.mjs` fails when a page exceeds one.

## Test conditions

Local production build (`next start`), installed Chrome, 390×844 at 3× with touch, CPU slowed 4×, 1.6 Mbit/s down, 750 kbit/s up, 150 ms latency. Cold load, signed out: API calls answer 401 and live connections are blocked, so **pages render without catalogue data**. These are regression baselines, not field measurements.

## Baseline · 2026-12-26

| Path | LCP ms | CLS | Script KB | Total KB |
|---|---|---|---|---|
| / | 912 | 0.069 | 208 | 294 |
| /courses | 596 | 0.012 | 206 | 292 |
| /articles | 712 | 0.010 | 209 | 404 |
| /store/tools | 636 | 0.000 | 201 | 391 |
| /cart | 564 | 0.022 | 202 | 287 |
| /checkout | 564 | 0.022 | 202 | 287 |

## Not measured

Pages with real data, a deployed server, real devices and database query plans under load.
