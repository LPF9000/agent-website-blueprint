# Optional operational automation

Templates in automation/workflows/ are inactive until copied into a consumer website's .github/workflows/. Only the blueprint integrity workflow runs here. Choose modules after requirements, budget, target and owner authorization; static sites do not need the full application profile.

| Module | Workflow / guide | Purpose |
| --- | --- | --- |
| Existing lightweight monitoring | [Daily](daily-checks.md), [weekly](weekly-checks.md), [monthly](monthly-checks.md) | Bounded public health, links/SEO, periodic human review |
| Application CI | [application-ci.yml](workflows/application-ci.yml) | Required lint/typecheck/tests/build/audit on protected PRs and pushes |
| Source scan | [security-source.yml](workflows/security-source.yml) | Pinned Semgrep and reviewed local starter rules |
| Browser suite | [browser-regressions.yml](workflows/browser-regressions.yml) | Local synthetic small matrix, no uploaded artifacts |
| Daily application security | [daily-security.yml](workflows/daily-security.yml) | Registry + independent publisher checks and tests; optional failure-only email |
| Weekly passive site security | [weekly-zap.yml](workflows/weekly-zap.yml) | Approved public origin, pinned image, validated report, failure-only optional email |
| Dependency updates | [configuration and protections](dependency-updates.md) | Optional narrow metadata-only bot auto-merge; no PR code and no bypass |
| Ongoing remediation | [Security watcher](security-watcher.md) | Scheduled agent checks, patch/PR, explicit standing approval, verify deployment |

## Installation

- Read [release engineering](../docs/26-release-engineering.md), [environment isolation](../docs/27-environment-isolation.md) and [security/browser CI](../docs/28-browser-and-security-ci.md). Use [GitHub template instructions](../templates/github/README.md) to wire actual scripts, required checks and app dependencies. Copy health/weekly scripts and review automation/monitor.json for existing public monitors; prove safe target authorization. For ZAP copy scripts/zap_summary.py and select an approved HTTPS origin and reviewed official image digest. Use only passive scans; no admin login, active scans or destructive requests.
- Set selected enable variables; test the workflow on the trusted default branch and capture actual check names. Use ordinary read-only Actions permissions. Only the explicitly approved Dependabot metadata workflow has an isolated write-capable job; it must never execute PR code. No production credentials in CI.
- Prefer native GitHub failure-only notifications; optional custom SMTP only when requested, using RESEND_API_KEY and FAILURE_MAIL_TO repository secrets, verified FAILURE_MAIL_FROM variable, ENABLE_FAILURE_SMTP=true. Confirm one passing and one controlled failing run; avoid duplicate channels.
- Respect quotas, no routine uploads, bounded times, cancel redundant PR checks. If a job is unavailable or skipped, explicitly record it; never call missing evidence clean. Use [release policy](../planning/release-policy-template.md) and [release evidence](../planning/release-evidence-template.md).
- Set up a separate scheduled security watcher with actual scheduling capabilities if authorized; do not claim a watcher exists just because a prompt was copied. Scheduled workflows are sample checks, not continuous uptime or incident response.

Review selected workflows and pins against current official docs before enabling. No template can configure account settings, prove a hosted deployment or send email without actual consumer setup.
