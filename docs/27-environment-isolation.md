# Local, preview, staging and production environments

## Purpose

Make a deployed test site function like production without accessing its customers, payment accounts, files or secrets. This is a recommended architecture for authenticated and commercial websites; not a requirement for static sites.

## When needed

Any database, authentication, writable API, email, payment or private-download integration. Add a stable staging branch when third-party callbacks or end-to-end commerce need a durable destination. Keep branch PR previews enabled for individual change review.

## Prerequisites

Choose permitted hosting, database and optional email/payment projects. Record cost/owner, environment matrix, Git branch policies and provider resource IDs privately. Get approval for new paid resources and production migration/secret changes. Never copy live customer records into development.

## Recommended implementation

| Tier | Deployment / purpose | Database and identity | Payment and mail |
| --- | --- | --- | --- |
| Local/CI | Loopback or disposable runner, exact commit; unit, mocked browser, migration replay | Local disposable PostgreSQL/Supabase CLI or synthetic database; no live keys | Mock requests/events, local mail catcher, no real sends |
| PR preview | Independently built isolated Cloudflare Preview deployment for each PR; review UX and passive probes | Dedicated test project or isolated per-PR branch; synthetic users, separately scoped data/storage | Sandbox keys; safe test inbox; not a rotating shared webhook destination |
| Stable staging | Protected non-production branch, stable Access-protected alias; promote reviewed changes, verify current deployment ID before callback tests | Separate test database/project; same reviewed schema/permissions, disposable accounts | Dedicated stable Stripe Sandbox endpoint/signing key, restricted test email |
| Production | Protected main, approved custom domain, active deployment | Production project only, live custody and backups | Separate live receiver/key, verified sender, approved release |

One shared **separate** Supabase test project may be an economical option (e.g., Free in a separate organization if eligible; check quotas/pausing and current pricing). Production Pro is recommended for commercial reliability/backups if cost approved. Shared previews share users/rows/settings; coordinate migrations, use namespaced fixtures and controlled cleanup. If isolation/concurrency requires it, choose paid per-branch environments; obtain approval. No production Supabase keys, live Stripe or private production R2 identifiers in preview or CI.

## Setup

### Host and build/runtime parity

- Configure production Workers Builds for main; keep non-production PR previews and staging enabled. Use the provider's supported Git integration and Preview command for the installed tooling; check official build/preview docs, not an outdated Wrangler command. For static Next.js exports, serve only the generated output directory and implement edge APIs separately as needed; do not expose repo root, private docs, AGENTS, test reports or source maps. Other frameworks use their own supported adapter.
- **Cloudflare terminology matters:** current Worker Previews have isolated configuration, but Version URLs of uploaded production versions use that version's actual resources. A version-like hostname does not prove isolation. Inspect Preview deployment metadata and bindings; use deployment-specific URL for PR checks, stable alias only after verifying expected SHA. Never run destructive tests on a production Version URL. Preview resources like R2, D1 and KV may share data if bound to the same identifier; service bindings may still call deployed Workers. Audit each binding and alternate hostname.
- Set separate production and Preview build variables (e.g. NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY for Next.js, equivalents for other frameworks, and public Turnstile site key). Rebuild after editing a build value. Confirm network requests hit only intended non-production host; never print keys. A wrong key paired with request origin may appear as a generic signup failure or API 401.
- Separately configure runtime secrets and bindings (e.g. SUPABASE_URL, SUPABASE_SECRET_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, TURNSTILE_SECRET_KEY, RESEND_API_KEY), test project marker and expected mode/host. Keep server keys out of public variable prefixes. Preview Base settings apply to subsequent previews; updating them may not affect existing previews. Inspect and refresh real existing preview and its build safely using current provider semantics. Stable staging config is explicitly checked too.
- Fail closed if required secret, mode, project/hostname pair or binding is missing/mismatched. Treat mode markers as assertion in the server, not authorization alone. Configure access/Noindex for preview, machine service identity restricted to reviewed CI, separate admin MFA/role. No global browser extra headers or credentials forwarded across origins.
- Verify signed Access JWT at origin (signature/JWKS, algorithm, issuer, audience, expiry and intended identity type), then enforce application authorization separately. Access service token may not include human email/sub; service identity is never admin by default. Check public/custom/www/worker/preview ingress and direct storage.

### Supabase setup and migrations

1. Start with distinct project references, matched public URL/key pairs and secret stores. Enable RLS and explicit least-privilege grants, inspect exposed schemas, tables, sequences and functions. Owner-only SELECT for customer entitlement rows; anonymous/no client writes; service-side fulfillment only. Restrict PUBLIC execute on security-definer functions, fix search_path and explicitly grant authorized role. Separate private ledger schema from exposed API.
2. Initialize reviewed migrations in Git; capture baseline against existing environment if using an existing schema. Replay fresh database from committed migrations with synthetic seed; test roles and two customers. Use CLI/link and migration list with explicit target, verify project reference and pending files, review dry-run. Example commands after discovering installed CLI:
   ```sh
   npx --no-install supabase link --project-ref "$TEST_PROJECT_REF"
   npx --no-install supabase migration list --linked
   npx --no-install supabase db push --linked --dry-run
   # After confirmed target, reviewed pending files and authorization:
   npx --no-install supabase db push --linked
   ```
   Run test assertions there (rolled back fixtures or disposable project). Authorize production separately, relink and repeat target/history/dry run, backups and compatibility checks. Never run reset/seed/test delete in production, replay historical equivalent migration indiscriminately, or change history to conceal drift. Baseline/repair only after comparing actual schema, grants, recorded SQL and equivalence; document and approve each repair.
3. Verify grant/RLS/intended schema parity after promotion. A green app build does not prove migrations landed. SQL read-only metadata is safe production verification, not destructive data fixtures. Use bounded locks/transaction where applicable; deploy additive compatible schema before dependent code. Avoid duplicate automatic and manual migration runners.
4. Hosted auth templates, notification toggles, URL allowlists and SMTP are settings distinct from SQL. Allowlisted sync should explicitly copy only reviewed template subjects/bodies/notification booleans; dry-run/redacted comparison and read-back; never copy passwords, provider keys, redirect or site URLs, mail recipients or identities. Keep production customer delivery separate. Use current supported Management API or dashboard; no broad account token in CI. Verify exact test signup/reset callback returns to test origin; production redirects remain exact HTTPS, preview wildcard narrowly scoped to owned domains/paths. Reject arbitrary next URLs.
5. Configure custom Auth SMTP for production and realistic test delivery, not merely the Worker's transactional Resend key. Current built-in Supabase mail allows team-authorized recipients and 2 sends/h per project across signup/recovery/resend, same on paid plans; recheck current limit. Custom SMTP or Auth email hook allows different limits; verify actual setting and sender. Test recovery, expired/used tokens, no account enumeration, email confirmation, logout, MFA if required, and deletion receipt with disposable accounts. Use test recipients, no customer mail from CI. Detect provider rate-limit status and present a generic retry rather than misleading signup success.

### Stable sandbox callbacks

Create dedicated sandbox with its own mode, keys, endpoint and signing secret; test one event on stable staging and record correct receipt. Live endpoint stays on production, never test at production host. For Checkout integrations, subscribe only to implemented event types per [commerce lifecycle](29-commercial-readiness.md). A webhook cannot normally authenticate via Access service header: if required, obtain owner approval for exact webhook path/host Access bypass, keep all other routes protected, require POST and verified raw-body signature, reject cross-mode events and unsigned requests. Do not repoint sandbox receiver to each PR; promote reviewed code to staging, verify its deployment and test there. Disable obsolete receivers only after inspecting pending retries (and never silently alter live subscriptions).

## Security considerations

Protect test environments because their shared secrets and synthetic accounts still matter. Keep no real customer data or payment keys there. Validate Turnstile server-side on required routes, hostname/action and success; reject missing key/timeouts rather than disabling it; use test keys/fixtures only outside production. Compare explicit user and service-role grants, direct API ingress, missing auth and cross-account denial. Fail if mode disagreement, contradictory observed host or stale deployment metadata. Never put raw event payloads, Auth links, emails or provider tokens into public evidence.

## Free-tier limitations

Separate Free test projects can pause and have resource/backup limits; budget checks are separate from uptime. Per-PR DB branches and paid backup/PITR, email and CI can incur cost. Be honest when a paused test database makes hosted checks unavailable; resume safely or block, not fallback to production.

## Verification

Record build/runtime target per tier, test and production migration lists, observed auth/API hosts, test-only email delivery, staging deployment-specific ID and stable sandbox receiver delivery, cross-mode rejection, unsigned denial, two-customer RLS tests, Access no-token and wrong-identity checks. Confirm everything with current provider settings and a real fresh synthetic hosted journey. Mocked browser/database tests alone do not prove hosted integration or production correctness. Use [environment matrix](../planning/environment-matrix-template.md) and [release evidence](../planning/release-evidence-template.md).

## Troubleshooting

Auth request 401: confirm built public URL/key pair and rebuild, inspect sanitized Auth logs. Runtime key save but old branch still fails: inspect Preview Base snapshot and existing instance, update/recreate authorized preview. Stripe paid but no entitlement: inspect correct mode, receiver, delivery and durable ledger; don't charge again. Migration conflict: compare histories/schema, no force reset or unreviewed history repair. Test database paused: resolve testing resource or record blocked.

## Official documentation

[Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [Previews and resources](https://developers.cloudflare.com/workers/previews/resources/) · [Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) · [Supabase managing environments](https://supabase.com/docs/guides/deployment/managing-environments) · [migrations](https://supabase.com/docs/guides/deployment/database-migrations) · [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [rate limits](https://supabase.com/docs/guides/auth/rate-limits) · [Stripe sandbox testing](https://docs.stripe.com/testing). Focused guidance reviewed 2026-12-21; no consumer resources provisioned.

## Provider configuration review

Use a separately authorized narrowly scoped read-only account/zone token when available (Workers scripts/builds, Access applications/policies, zone settings/routes/WAF as applicable). Inventory actual production and test deployments, environment settings, HTTPS redirect/HSTS, DNS proxy/TLS, Cache-Control/private responses, WAF/rate limits, Access audience and allowed identities. Use bounded GET-only requests to documented provider APIs, no raw config/secret dumps, redacted evidence, and no redirects carrying auth. Missing permission or unavailable settings are unverified. Test actual served CSP nonce, headers, admin denial and safe read-only endpoint behavior. Do not assume dashboard changes propagated to old deployments or grant broader access to complete an audit.
