# Commercial site accounts, fulfillment and recovery

## Purpose

Help a real business site move from a green build to proven customer journeys, payment and data safety, and recoverable service. Optional modules only: no checkout, auth or database for sites that do not need them.

## When needed

Accounts, entitlement/download products, payments, customer records, email or destructive account actions. Use [environment isolation](27-environment-isolation.md) before implementing these features.

## Prerequisites

Document customer lifecycles, refund and retention requirements, provider accounts, staging access, support owner, recovery objectives and real payment approval. Determine applicable privacy/account/legal requirements with qualified advice; this is engineering guidance, not compliance certification.

## Recommended implementation

Use provider-hosted Checkout rather than collecting payment details; authorize durable fulfillment on the server. Treat identity, billing, entitlement, notification and financial retention as separate states. Server-side authorization and database grants/RLS enforce access independently of UI and edge controls. Design explicitly for failed or repeated side effects and version rollbacks.

## Setup

### Account lifecycle and protected resources

- Signup/verification/login/recovery, redirect validation, logout, session expiry and MFA where required. Never log raw Auth links, passwords, tokens or personal records; rate-limit login/recovery/resend and use generic responses. Test real custom SMTP, confirmation link, resend/recovery, invalid/expired/used tokens and no account enumeration. Authenticate admins using signed Access identity and application role, not header string or client role.
- Account deletion: authenticated, recent reauthentication or higher assurance (MFA when enrolled), exact current email confirmation plus server-side bot challenge when required, conspicuous irreversible consequences and clear cancellation route. Derive user ID/email from verified session, not body or user metadata; no public reset/bypass. Revoke sessions/access, transactionally remove/anonymize associated data under retention policy, clean grants and dependent records without touching another account; financial records may have distinct retention obligations. No success claim if deletion failed; support idempotent retry and reconciliation. Do not rely on frontend sign-out alone. Branded confirmation email uses the correct trusted former identity and safe durable queue/receipt; retry mail independent of completed deletion, cap attempts/expiry, redact messages and avoid sending to recreated account simply based on email. Verify exact email, wrong-user, MFA missing/failed, invalid challenge, missing secrets, session and partial/provider failure, email idempotency and real disposable test inbox.
- Entitlements: private tables with least-privilege grants, RLS owner-only reads, explicit service-only operations; license/signing keys server-only, fail closed if intended signing config missing or inconsistent. Two synthetic users A/B: denied reads/writes/download/licenses for wrong user and anon, successful authorized known-bytes/hash test; test encoded path aliases, cache bust/redirect/ranges/versions/storage/public asset firewall. No client writable entitlements. Do not claim revoking a database grant invalidates previously issued offline licenses; document offline/license limitations.
- OAuth providers (optional) use exact callbacks, state/PKCE and verified provider configuration, account linking rules, relay email/revocation and existing login/recovery alternatives. Apple/social sign-in is not a hard dependency; defer until owner config and full disposable hosted lifecycle validated.

### Transactional payment and fulfillment

1. Separate Stripe Sandbox and Live keys/endpoints and validate environment + `event.livemode` in addition to verified signature over raw bytes, intended account and API/event version. Never use live credentials in staging. Reject invalid/unsigned/mode mismatch; handle replay timestamp and raw-body size safely. Do not trust success redirect, prices/currency/product/user/quantity from client; resolve allowlisted product and verify Checkout Session/line-item/provider state and server-owned correlation. Authenticate and rate-limit session creation; optionally protect with Turnstile server checks. Explicitly handle free/no-payment-required and discounts versus paid/pending/failed.
2. Use durable private event receipt and order ledger with uniqueness for session/event/payment identity, amount/currency and item allocation, owner reference (not mutable email), fulfillment/refund states and durable receipt/outbox. Record payment/entitlement/inbox separately. Grant orders transactionally with ownership checks and idempotency; do not mark event done before work commits. A synchronous transient persistence failure returns retryable error; async durable acceptance only after safely enqueued. Race duplicate events/session grants and mail retries. No double-charge or duplicate entitlement to repair lost mail. Do not replay an old event to a recreated identity.
3. Checkout events may include `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`; if implementing refund/dispute reconciliation, also `charge.refunded` and dispute created/updated/closed. Select only events implemented and verified; subscription differs for other models. Webhook endpoint signatures/mode always verified, duplicate and out-of-order events tolerate idempotently, cancellation may leave unpaid session open until expiry. Refund logic handles full vs partial, out-of-order unmatched refund and disputes/manual review; revoke only matching current grant for the approved full-refund policy; never assume legacy ledger backfill or replay is safe. Review overlapping ownership and separate financial transactions manually.
4. Mail sending follows commit; verify sender/domain and environment test recipient policy; durable retry with business idempotency plus provider key (provider window finite). Record acknowledged mail or pending review. When receipt timeout is ambiguous, check provider history, not blind repeat. Reconcile session/transaction/order/entitlement/mail counts using read-only aggregate state, not customer data in CI/logs. Handle unmatched events, charged-but-not-granted and granted-but-mail-pending without requesting another payment.
5. Rollout: migration-compatible database first in test, verified grants and service-only function, stable staging build, sandbox receiver with exact active event list/signature secret and Access exemption only at callback path. Run real checkout/refund once via freshly created disposable test customer, verify signed receive, actual ledger, access and mail then refund same test payment and observe intended access change. Include failed/delayed/cancel/expiry, duplicate/out-of-order, mode mismatch and receipt retry. Use test payment methods per current Stripe docs; never test with real card/live credentials. Record proof, no customer IDs in public record. Only promote after review, backup and owner approval; historical orders/backfill reconciliation separate. After production deployment observe non-destructively; no automatic live test purchase/refund. Pause checkout if reconciliation breaks.

### Database and recovery evidence

Use local disposable PostgreSQL/Supabase CLI (or compatible embedded PostgreSQL for pure SQL regression, noting provider/Auth/PostgREST limitations); replay migrations in order from fresh instance, seed synthetic A/B users and test RLS/grants/service functions; run checkout and deletion scenarios and synthetic snapshot/restore into fresh disposable DB. Automated synthetic restore is not hosted backup restore. Record what is mocked and what has actually been exercised. Do not label provider integration complete until real staged auth/payment/inbox/restore evidence exists.

- Verify production plan actual backup timestamp/retention/PITR and ownership before migrations. Current Supabase Pro details: daily backups, seven days accessible; Free no included automatic backups, verify current plan and schedule secure logical/off-site export if required. Database backups do not replace object/file backup, secrets, DNS/Access policy inventory, Auth/provider setup and Stripe reconciliation.
- Keep Git history as source/migration recovery only, versioned artifact/object checksums and last-good Worker version, encrypted restricted off-site backups where needed. No customer dumps/events/receipts/keys or recovery links in GitHub Actions artifacts. Test restore into fresh authorized non-production recovery environment, compatible schema/RLS/grants, no live Stripe/mail/outbound traffic, no overwrite of shared test or production. Use synthetic data unless isolated real-data restoration explicitly approved. Measure RPO (actual age/loss) and RTO (restore time), define objectives with owner and test quarterly/after schema/integration changes. Example target 24h loss and 4h recovery is a discussion starter, not promise.
- Verify restored ownership/denial, checkout uniqueness, refund state and mail retry, license/download authorization, deletion retention and aggregate reconciliation. Document last verified backup timestamp, restore environment, provider/version, duration, evidence, gaps and cleanup. Rollback code alone cannot undo migration, deletion or Stripe payment; pause affected operations, preserve evidence, plan compatible forward-fix/restore and reconcile before resuming.

## Security considerations

Synthetic fixture and negative auth tests only in explicitly isolated environment. Keep customer's financial and identity data private; use strict retention role and data minimization. Fail closed on provider errors, invalid config and throttling; distinguish eventual-consistency edge rate limits from transactional constraints. Do not equate MFA on provider dashboard with app user protection. Review policy/terms, refunds, and storage retention with owner; no unreviewed financial/legal or production setting changes.

## Free-tier limitations

Sandbox payments don't move funds; real providers, database recovery, mail senders, file storage, logging and traffic may incur cost. Approve actual plan and limits, cost/time budgets and test-project pausing. Secure recovery is not optional for customer data merely because backup costs money; stop launch if no accepted recovery plan.

## Verification

Use [release evidence](../planning/release-evidence-template.md). Required where relevant: actual staging signup, confirmation/recovery/logout, MFA/deletion and mail, A/B direct API/grants and private download, real sandbox paid and refund lifecycle plus signed event/ledger/access and inbox, isolated restore with measured RPO/RTO. Synthetic CI may pass while these manual tests remain blocked; document exactly which evidence is missing. Do not deploy migrations or mark production verified without owner approval and appropriate evidence.

## Troubleshooting

Paid but no access: check mode, verified webhook/receipt, entitlement transaction and service role, retry idempotently not re-charge. Mail missing: inspect ack/queue/SMTP domain/test recipient/rate limit not payment state. Refund out-of-order: preserve event, reconcile payment identity. Wrong login callback: inspect allowlists and actual preview host. Restore failed: keep affected operations paused, do not restore over live or shared test accidentally.

## Official documentation

[Stripe webhook handling](https://docs.stripe.com/webhooks) · [checkout fulfillment](https://docs.stripe.com/checkout/fulfillment) · [sandbox testing](https://docs.stripe.com/testing) · [Supabase database backups](https://supabase.com/docs/guides/platform/backups) · [auth email testing](https://supabase.com/docs/guides/auth/testing-auth-flows). Focused official guidance reviewed 2026-12-21; not a live consumer integration test.
