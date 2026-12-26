# Operational profile coverage

This map records transferable operational lessons and implementation boundaries, not a claim that the blueprint has provisioned a website. Apply the static or commercial profile according to requirements.

| Lesson | Reusable implementation/gate |
| --- | --- |
| Branch integrity, solo/team review and protected auto-merge | [Release engineering](26-release-engineering.md), [release policy](../planning/release-policy-template.md), [metadata gate](../automation/workflows/dependabot-auto-merge.yml); owner configures actual plan, rules and required provider checks |
| Noise from passing reports and routine PRs | GitHub account inbox, native failure-only Actions email and severity-selective Dependabot alert; optional SMTP workflow failure-only; real delivery tests required |
| Registry may lag publisher advisories; semver data can be malformed | [Independent npm module](../templates/security/npm-advisories/README.md), 26 configured publishers, all-severity gate, fixed-version output and superseded-patch fixtures, daily workflow, [security watcher](../automation/security-watcher.md) with explicit production consent and exact-head verification |
| Routine dependency PRs break mechanically or are incompatible | [Dependency repair policy](../automation/dependency-updates.md), exact Playwright container/lock pin alignment, upstream peer-range review, bounded closure of unsupported bot-only major upgrades, fresh CI and separate merge consent |
| Local build succeeds but preview uses mismatched resources | [Environment isolation](27-environment-isolation.md): isolated previews rather than production-resource versions; separate test project and build/runtime config; refresh preexisting deployments, compare actual SHA |
| Temporary preview URLs break callback and SMTP tests | Stable protected staging, precise webhook exemption and signature gate; separate sandbox/live credentials, recipients and callbacks; actually exercise sandbox transactions/refunds |
| Browser and artifact costs, layout regressions, stale baseline | [Browser configuration](../templates/github/playwright.config.ts), [CI guide](28-browser-and-security-ci.md): small local matrix, manual full matrix, exact-SHA hosted evidence, no default cache/uploads, opt-in retention, layout geometry and baseline review |
| Scan errors hidden by shell pipelines, missing reports, provider challenge pages | [Daily](../automation/workflows/daily-security.yml), [weekly passive scan](../automation/workflows/weekly-zap.yml), report validator; reviewed narrow exceptions, no blanket skips |
| Real auth and entitlements; retries and recovery | [Commercial readiness](29-commercial-readiness.md), synthetic DB fixture/negative tests, staging-only real test, separate hosted restore exercise; recovery and email delivery evidence |
| Cloudflare/HTTP/SEO/performance and admin authorization | Read-only provider config audit, public smoke, explicit role/RLS/Access tests, actual response headers/CSP, caching, structured data, Lighthouse, links, noindex staging |
| Continuity and release evidence | Builder/resume prompts, required [release evidence](../planning/release-evidence-template.md) and [.project planning](../planning/README.md); actual configured scheduler and verified handoff |

Reusable code is intentionally smaller than an application. The independent advisory scanner and report gate are fixture-testable; the application workflows require site-specific npm scripts, provider resolver, test identities, deployment target approval and first-run verification. No actual consumer hosted checkout, authenticated browser session, cloud restore, notification delivery or auto-merge is claimed by the blueprint.
