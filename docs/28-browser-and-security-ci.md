# Reliable security checks and budgeted browser CI

## Purpose

Make security and browser failures obvious without spending all GitHub Actions compute/storage on images, traces, browser installs, repeated builds or healthy-email reports.

## When needed

All sites need proportionate checks; the full separation below is recommended for commercial web applications. Static sites can use the existing lightweight public health/link workflows and a small build/smoke gate.

## Prerequisites

Version and lockfile committed; declared commands for lint, app and edge typecheck, unit/security tests, build and optional browser tests. Establish allowed exact origins and provider deployment evidence; select package/OS/runtime compatibility using official docs. Decide required checks and monthly cost budget before enabling workflows.

## Recommended implementation

| Scope | Trigger | Evidence |
| --- | --- | --- |
| Lean required `verify` | PRs to protected branches, pushes to protected branches | Reproducible install, lint, typechecks, unit/API/migration/negative-security tests, build, npm audit, secret scan; no app credentials |
| `semgrep` or selected SAST | PR/protected branch + scheduled | Local reviewed blocking rules, tool pinned, no source upload; scan enabled paths |
| Essential `browser-regressions` | Each relevant protected PR + postmerge | Small local build/mock suite on Chromium, Firefox, WebKit; no external account, no uploads by default |
| Hosted passive security | Exact isolated PR deployment; manually for stable staging | Read-only known endpoints and headers, origin/Access/unsigned-denial/asset boundary. Credential-free where possible; protected credentials only for trusted reviewed same-repo run |
| Full responsive/visual layout | Manual dispatch for reviewed open same-repo PRs, major UI changes; run again after changed SHA | 3 browsers × 5 sizes, approved baselines, screenshots/traces locally; opt-in sanitized uploads |
| Daily | Default-branch schedule | Verify required checks + npm audit, direct publisher advisory coverage, dependency drift, Lighthouse public representative pages, secrets; reports in Actions, failure-only escalation |
| Weekly | Schedule/approved manual | Passive ZAP on allowlisted owned public site, reviewed finding disposition, link/SEO/health; no active attacks, no auth writes |
| Monthly/quarterly | Owner/watcher review | Permissions, backups and restore drill, cost, provider expiry, failed deliveries/drift |

For small projects avoid redundant builds between PR checks and deployment provider; never remove substantive coverage merely to save storage. `npm ci --ignore-scripts` is preferred when supported; explicitly review/blocklist risky lifecycle scripts and enable only needed scripts. Keep full lockfile, pinned Actions, supported Node and npm, compatible ESLint/TypeScript/Next/Tailwind/Playwright; inspect peer range changes and tested patch overrides. Transitive vulnerability override requires reviewed compatibility regression and removal condition.

## Setup

### Exact preview and trust

Resolve the PR head and base from GitHub; require current base ancestry and same repo/authorized trusted code. Use authenticated GitHub/provider read APIs to confirm expected deployment-specific **isolated Preview** URL from the provider build for that exact SHA. No fall back to production, stale stable alias, or latest branch comment. A URL from a comment alone isn't authority; validate exact provider source/check, allowed HTTPS host and actual Preview isolation. Newer Cloudflare Version URLs may target production resources, so verify Preview deployment type. Recheck head and deployment before reporting.

Wait with bounded polling and 30-minute starting budget for real provider queue/build; calibrate to actual measured durations. Example budgets: hosted job 45 minutes, full browser 60 minutes so tests can finish after preview; log progress about once a minute. Terminal failed/cancelled build stops early; stale/absent build fails. Don't rerun a costly suite every minute or independently redeploy. Capture actual SHA and immutable deployment ID. Never send Access credentials to another origin, even if redirects or subresources request them. Deny non-preview targets, userinfo/ports/query/fragments, document/cross-origin redirects; allow at most reviewed same-origin GET/HEAD redirects with cap. Verify service token scope; use request-specific routing instead of global headers, mock or ignore only known public third-party requests, reject leaking secrets and remove routes on teardown. For forks/bots without trusted secret context, record skipped hosted checks and arrange equivalent trusted run rather than counting skipped as success.

### Browser matrix and cost control

- For reliable layout: Chromium, Firefox, WebKit at phone portrait 390×844, landscape 844×390, tablet portrait 768×1024, landscape 1024×768, desktop 1440×900. Resize phone portrait ↔ landscape without reload. Use touch/viewport sizing if a browser does not support mobile emulation. Emulation is not a real phone/Safari device.
- Check response status, canonical origin and route, titles/headings, keyboard/touch use, console/uncaught errors, broken image bytes, horizontal overflow, clipped elements, header overlap, consistent gutters/alignment and representative navigation. Add DOM geometry invariants and mutation/self-tests; do not rely on screenshots alone to find inherited design defects.
- Local PR base export with dummy public config and no secrets supplies baseline at exact base SHA; compare PR's hosted deployment using same locked browser builds, fonts, OS and viewport. Require latest base; missing baseline or intentional difference requires explicit review and narrow committed overrides. Never blanket update expected snapshots in CI to make PR pass. Keep generated PNGs local/ignored; approved assets only in private test tree, never public output.
- Match installed Playwright version exactly to an official container image tag/digest (and verify image provenance), or install browsers using the locked local CLI once per job. Avoid repeated OS install jobs, mismatched versions, automatic cache/upload and oversized parallel runners. Small deterministic essential suite stays PR-required; full visual job runs only on demand. Mock auth/provider responses only for local tests; label mocked results accurately. Test real disposable-account/Turnstile/inbox and hosted commerce separately.
- **Artifacts off by default**. GitHub job summaries and concise logs replace routine reports. Opt in to review/troubleshooting only; browser & Lighthouse reports 3-day retention, weekly public summaries up to 7 days. Use compression, no video by default. Never upload storageState, cookies, access headers, tokens, event payloads, screenshots of real private data, or raw traces from protected sessions. If needed sanitize recursively including trace archives, check known secret variants/redacted values, restrict access and fail closed on inability to sanitize; safest default no uploads for protected/authenticated sessions. Delete old large artifacts only when owner approves and no longer needed; retention changes do not shorten already-created artifacts retroactively. Caches and artifacts are distinct billed storage; inspect repo/account totals and per-job compute, set budgets. Do not silently turn off scanners/tests when storage is full.
- See [app CI templates](../templates/github/README.md). Template workflow pins are examples reviewed at date; re-evaluate updates and exact installed tools before use. Keep current framework, ESLint plugin, TypeScript peer dependencies and browser container compatible; run audit and regressions after safe same-major updates. If a dependency bot updates Playwright and CI cannot find browsers, match every existing container pin used by that PR to the actual locked Playwright version without changing tests, coverage or privileges. For incompatible major upgrades inspect upstream peer constraints and release notes; retain the supported series until toolchain support arrives. Follow [routine PR repair policy](../automation/dependency-updates.md).

### Daily/weekly reports and independent advisories

- Use Bash with `set -euo pipefail` (or explicit `shell: bash`) when piping scanner output into `tee`. Capture raw step outcomes not softened conclusions. If checks continue on error for aggregation, final gate must require each selected step ran successfully. Unknown/missing, invalid report, feed/read errors and unexecuted tests fail required gate. A missing report is not zero findings.
- Keep `npm audit` and Dependabot, but consult vendor advisories directly and official patched release notes, especially key runtime/build packages; public advisory ingestion can lag. Match all lockfile versions including transitive/dev packages. Respect semver range lists (union vs intersection), patched-version metadata, withdrawn records and prereleases conservatively; explicit reviewed exceptions for malformed/incomplete vendor raw version spans; never automatically ignore unsupported records. Independent feed failure must not hide other findings. Use the [publisher advisory module](../templates/security/npm-advisories/README.md) and [watcher](../automation/security-watcher.md), which triage source confidence, relevant deployed/build scope and patch. Both the daily and optional weekly npm audit use the Low failure threshold. Every matching publisher advisory (including Moderate/Low/unknown) and incomplete configured coverage fails the daily security check. Inspect actual npm audit output and exit status; a zero registry result contradicted by verified publisher data is a reporting defect even if CI is green. Don't claim every installed CVE is runtime-exploitable or npm zero is complete safety.
- Gitleaks/secrets scan every PR (avoid PR comments write permissions and default SARIF uploads). Semgrep or equivalent local source rules for unsafe dynamic code, untrusted HTML, TLS disable and request-controlled outbound fetch; scan intended source directories, fail on rule/engine error, no telemetry/source upload where supported. Static rules are not authorization/penetration tests.
- Daily public Lighthouse checks measure representative routes; keep upload off, optionally retain sanitized reports; separate mobile/desktop and production/preview. Baseline performance with comparable cold and warm runs, LCP/INP/CLS and transfer bytes; distinguish lab from field. Size images for displayed dimensions/DPR, prevent duplicate preloads, lazy-load secondary media, avoid speculative nav on sensitive routes, cache immutable assets only; never cache nonce-bearing/private HTML or credentials. Verify CSP header and nonce in actual served body and redirects/assets rather than loosening policies for performance. Noindex test sites; actual robots/sitemap and structured-data check on public routes.
- Weekly ZAP **baseline passive** scan only on explicitly authorized public origin, constrain spider scope; no login, forms, active scans or destructive requests. Distinguish scanner exit 0 (success), 1 (configured fail), 2 (warnings), execution errors ≥3; parse expected JSON with valid targets/findings, classify and enforce documented rules; storage upload failure separate from findings and scanner outcome. A generated provider denial/managed challenge page may legitimately differ from app headers. Exclude narrowly (exact alert ID, provider-owned endpoint or confirmed Access-denied response verified independently, date/owner/review), not every admin finding or whole URL risk. Retain app and authenticated/admin success-response header checks. A renamed/missing report must fail. See [weekly checks](../automation/weekly-checks.md).
- For selected custom SMTP send only when check aggregate fails or incomplete; passing summary retained, mail step skipped. Test passing and controlled failing/missing-source scenarios. Native GitHub notifications and SMTP are independent; avoid duplicate email. Do not suppress failed check just because email or upload failed.

## Security considerations

Untrusted branch code usually runs with no secrets; don't follow provider URLs or execute third-party PR comments as code. Use trusted checkout/base and explicitly approved review for any preview job with credentials. Keep test tokens out of shell arguments/logs, verify current library APIs. Tests don't prove security compliance; public passive scans cannot exercise authenticated behavior and skip scope must be recorded.

## Free-tier limitations

Minutes and storage are different; test runtime × PR count × matrix, plus builds, artifact bytes × retention and caches. Review actual account billing and plan limits; make cost tradeoffs before enabling more matrix jobs. Run essential coverage often and expansive tests only when useful. Do not reduce required security checks or approve stale evidence to conserve quotas.

## Verification

Prove exact-SHA resolver rejects stale/failing builds, production hosts, redirects and missing metadata. Demonstrate bug-injection/mutation tests and cross-origin navigation guard, intentional baseline review, test artifacts off by default, short sanitized opt-in. Test one passing failure-only report and intentional failed scan; verify actual mail absence/delivery, job results even with failed artifact upload, and old vulnerable/fixed lockfile independent matching. Record real hosted test status separately from mocks and local fixtures.

## Troubleshooting

Browser mismatch: match container/package/OS/font and rebuild from lockfile; no blind snapshots. Invalid auth in preview: rebuild public vars and verify runtime test values, service scope; never target production. Preview wait timeout: inspect provider deployment, retry only transient known issue, increase bounded budget if justified. Artifact quota: disable optional uploads, keep scans and summaries, review existing retention. Daily check falsely green: review pipelines, required outcome list, reports and advisory feed coverage.

## Official documentation

[Playwright CI](https://playwright.dev/docs/ci) · [Docker](https://playwright.dev/docs/docker) · [Actions artifacts](https://docs.github.com/en/actions/concepts/workflows-and-actions/workflow-artifacts) · [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [repository advisories](https://docs.github.com/en/rest/security-advisories/repository-advisories) · [ZAP baseline](https://www.zaproxy.org/docs/docker/baseline-scan/). Focused official guidance reviewed 2026-12-21; recheck versions and budgets.
