# Unified analytics

## Scope and implementation

`/admin/analytics` reuses `site_page_views`, the existing authenticated Supabase client,
admin gate, row-level security and atomic rate limiter. No new analytics database or
public read API. The original dashboard remains OpenAA-only.

- Eight sites: OpenAA, Go, EN, Nav, DMV, Tools, Box, Number; explicit HTTPS origin allowlist.
- Today / yesterday / last 7 / last 30 calendar days in America/New_York.
- PV, per-site distinct browser UV, daily zero-filled trends, Top 50 pages,
  referring host, device, browser, OS, country and region.
- The sum across sites is **not** cross-domain deduplicated people. Legacy rows
  retain their original user/browser identifiers. This introduces a measurement
  discontinuity when the new collector starts using browser IDs for signed-in users.
- Page views are not button clicks. No claim of perfect human/bot classification.
- Country/region use Vercel's platform headers only when running on Vercel. Missing
  geography stays unknown. User-agent dimensions are approximate.
- Sources are per-page referrers, including internal referrals, not marketing
  session attribution. Unknown referrers are not inferred to be Xiaohongshu.

## Collection

`public/analytics/tracker.js` is the single SDK, loaded after hydration by Next.js,
and deferred in static/Astro sites. It observes pathname transitions, suppresses
same-path history changes, records reloads and back/forward-cache restores, and
waits for hidden tabs to become visible. Blocked localStorage falls back to a
page-lifetime ID. No query strings, input values, click text or cookies are collected.
Referrer URLs are reduced to hostnames server-side. Anonymous subsites omit credentials.

The receiver limits body size to 4 KiB while streaming, validates origin/path/ID,
filters common bot UAs and enforces database-backed per-IP and per-IP/path limits.
The existing rate-limit table uses IP for abuse control; analytics rows do not
store IP. Origin checks do not authenticate arbitrary HTTP clients: bots can
forge requests. UUID event IDs make duplicate submissions idempotent.

The SDK only runs on the eight production hosts. Vercel preview collectors skip
writes. Preview deployments therefore do not inflate production traffic.

## Rollout / environment verification

The migration is present in this repository. Check each target environment and subsite
before rollout; its presence does not by itself establish deployment status.

1. Review branches in all four repositories and backup the database as usual.
2. If not already applied, apply `033_unified_analytics.sql` to the existing database **before** deploying
   new collection code. The migration is additive; previous collector remains compatible.
3. Deploy OpenAA first; check admin access and the collector/script URL.
4. Deploy DMV, Tools and Go integrations. No historical subsite visits are backfilled.
5. Open one production page on each site and verify one new row and expected site
   in the authenticated dashboard. Check a client-side DMV transition and Go reload.

Revert app/subsite commits to stop new integrations; retain additive schema columns.
No automatic raw-event deletion is introduced. Monitor table growth; decide retention
and archived daily aggregates with the owner before deleting history.

## Verification

- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
- Collector unit tests cover origin spoofing, path/referrer sanitation, SPA changes,
  history return values, duplicate suppression, blocked storage, hidden tabs and previews.
- Isolated database test (no production access):
  `node tests/integration/analytics-db.mjs` after `npm ci`.
  PGlite is now a repository dev dependency; no temporary install is required.
  Tests actual migrations, aggregation, RLS, execute/insert grants, UUID dedupe and DST.
- Live production database schema and signed-in end-to-end behavior require the staged
  rollout check. Unit tests and migration files alone do not establish production status.

## Content PV attribution

The content-view migration adds `post_id` / `news_id` attribution to new accepted main-site events. A BEFORE trigger resolves only currently public detail routes; an AFTER INSERT trigger writes one post view (using the site row ID) or increments news stats. Duplicate `event_id` submissions never run the AFTER trigger. Existing post refresh/favorite/report aggregation keeps using `post_views`, including preserved historical rows. Post attribution is serialized per post; news increments are atomic.

The old post component is display-only. The collector dispatches `openaa:page-view-recorded` after successful collection so visible counters can re-read without another write. Known bot filtering, per-IP rate limits, production-host restrictions and UV calculations remain unchanged.

## Dashboard user activity (phase 1)

Apply `202701010001_dashboard_user_activity.sql` before deploying the dashboard. It adds one read-only SECURITY INVOKER RPC, with explicit active-admin, users-module and view_users checks; no tables, tracker requests or new personal data. Today login and new users use profile timestamps; active registered users use distinct main-site authenticated page-view user IDs (not logins), with New York calendar days. Online retains the existing five-minute page-view proxy and includes anonymous browser identifiers counted separately, never returned to the UI. Counts can change between initial overview and drill-down; details show the fresh count and timestamp. Lists are fetched only when requested, 20 per page; no heartbeat/polling. Total users links to existing user management; user counts are hidden if the user-management permission is missing. If the RPC is not deployed, traffic statistics continue and user activity is explicitly unavailable. The analytics DB integration test covers the RPC, boundaries, deduplication, site separation and direct RPC permission checks.

## Eight-site rollout (2027-01-01)
Apply `202701010002_extend_family_analytics.sql` before deploying the expanded receiver; then release the EN, Nav, Box and Number shared-layout script and privacy notice changes. No new tables, historical backfill, or heartbeat. Verify actual production requests for each new host and main-site user activity isolation. Nav retains strict CSP with exact analytics script and receiver URLs allowed. The site registry order matches data/openaa-family.json, with `main` mapped to `openaa`.
