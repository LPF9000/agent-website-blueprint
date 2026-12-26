# Protected releases and GitHub configuration

## Purpose

Build releases that are safely repeatable even for a one-person commercial project. Combine protected Git history, exact-commit checks, narrowly authorized automation and a quiet but actionable notification system.

## When needed

Recommend this profile for any business, account, commerce or customer-data site. A small public static site can use the same protections with lighter checks and no paid plan if its repository supports them. Follow [environment isolation](27-environment-isolation.md) for dynamic integrations.

## Prerequisites

Choose the repository owner/visibility, default branch, deployment provider, budget, release owner and expected CI checks. Confirm which connector operations actually exist. Private commercial source and engineering records should remain private where appropriate; publish only intended artifacts. Enable account MFA and recovery codes, limit collaborators, and review GitHub App installations.

## Recommended implementation

Recommend **GitHub Pro for a personal private commercial repository**, or an organization plan with equivalent protections, if required rulesets/auto-merge are unavailable on the current plan. Public GitHub Free repositories can use protected branches and auto-merge; do not pay unnecessarily or make private source public to evade fees. Verify plan entitlements and current pricing before purchase, and obtain approval. Establish safeguards before authorizing any automated production merge.

## Setup

### Repository and release gates

| Setting | Recommended commercial profile |
| --- | --- |
| Settings → General → Pull Requests | Enable squash (preferred) or rebase; disable merge commits if using linear history. Enable **Allow auto-merge** only after the gate is proven. Optionally delete merged branches, except protected stable branches. |
| Settings → Rules → Rulesets | New active branch ruleset for default branch and stable staging branch if used. No routine bypass actors. Require PRs; restrict deletion and non-fast-forward updates; require linear history and resolved review conversations. |
| Required reviews | Solo owner: zero only by explicit decision when no independent reviewer exists. Teams: at least one independent approval, code owners for sensitive paths, consider dismissal on new changes. Neither substitutes for reviewing a PR. |
| Required status checks | Require successful unique names from the observed GitHub Actions and deployment-provider applications; strict up-to-date base. For the reference Node profile: `verify`, `semgrep`, provider's actual preview build check; add `browser-regressions` where required. Missing, missing integration, or skipped conditional security jobs are not evidence. |
| Actions → General | Read-only default workflow token, explicit minimum job permissions, approved/action-pinning policy, no blanket PR approval by Actions. Restrict workflows from untrusted forks; avoid production secrets in PR contexts. |
| Security / Advanced Security and Dependabot | Enable dependency graph, alerts and security updates where available; enable secret protection features appropriate to plan/visibility, secret scanning or local secret scanner, and review failed bot updates. |
| Deployments | Provider owns Git-triggered preview/production builds; do not deploy the same commit twice from GitHub CI. Record the actual production branch, required provider check and rollback identity. |

Bootstrap the checks before marking them required: open a harmless PR, observe check names and application source (GitHub may require recent checks before selection), configure the rule, verify a harmless failing check blocks merge, then restore the test and verify the clean PR. No destructive push test on a real production branch. Confirm protected staging receives the same rules; branch alias does not itself prove isolation. Keep a signed-off break-glass recovery plan, not a permanent bypass.

### Per-change release process

1. Branch from the current target; inspect full working-tree, staged and committed diff including untracked files. Run `git diff --check`; ensure no accidental deletion, unrelated workflow edit, private material or stale generated artifact. A Git Trees API operation must use the current parent tree, not a replacement partial tree.
2. Use immutable dependencies/action pins, reproducible lockfiles and no package lifecycle scripts unless reviewed and required. Use the smallest relevant checks; full verification for releases. Stop for incompatibilities rather than force-installing, disabling lint or suppressing vulnerabilities.
3. Open a PR with scope, exact tests, risks, approvals and recovery. Resolve actual review findings, do not simply mark them resolved. Automated review is useful but not independent human approval.
4. Associate required checks, hosted probes, available browser results and preview deployment with the exact PR head and current target base. Fresh changes, rebase or config changes invalidate affected evidence. Conditional fork/secret-dependent jobs may be skipped; a reviewer/authorized watcher must arrange safe equivalent verification before merge.
5. Merge with expected head SHA via protected normal PR/rebase/squash. Verify the merge commit on production/staging, provider active deployment, post-merge checks, public read-only smoke and denial behavior. Stop related deploys and investigate failures. Revert through protected PR or authorized provider rollback; no blind database reversal.

### Auto-merge and approvals

Automating a PR is different from giving an agent standing production authority. Start with no automatic merges, then explicitly approve a small per-project allowlist of individual **routine patch** dependencies (e.g., non-runtime type packages after reviewing risk). Do not globally approve all npm or Actions changes, grouped PRs, renames, dependency sources, framework/auth/commerce changes or major upgrades. Use [dependency-update setup](../automation/dependency-updates.md) for the metadata and diff gate.

Separately offer the [security watcher](../automation/security-watcher.md): confirmed high/critical security fixes within the installed major and approved narrow diff can be merged by an authorized watcher after all checks, review and browser/preview evidence pass. Ask owner explicitly for that standing authority, record it in .project/release-policy.md, and allow revocation. Otherwise prepare PR and ask for approval. Report newly verified findings at every severity immediately; prepare eligible Moderate/Low lockfile-only PRs if authorized, with owner review for any broader change or production merge. The watcher does not bypass required reviews, change branch rules or grant itself privileges.

### Email noise and monitoring

In the owner's GitHub notification settings, keep participating/watched PRs, comments and routine bot updates in the GitHub inbox, not email. Under Actions choose email/web as desired and only failed workflow runs. Retain repository security alerts; enable immediate Dependabot high/critical email, turn off optional routine activity and weekly digest (GitHub may also email for newly enabled alerts/manifests; use severity-header filtering if needed). Account settings are user-specific and can affect other repositories: review/approve with owner, never pretend repository files set them.

Use native failure-only notification first. Optional Resend/custom SMTP failure email can include a small redacted status and run link. Configure only one channel unless requested; native failure and SMTP mail may duplicate. Keep successful run summaries, not email. Daily registry audits fail at Low and above; any confirmed matching publisher advisory or incomplete configured coverage fails the daily publisher check. Notification severity in GitHub account settings is independent from the check threshold. The watcher reports newly verified findings at every severity and deduplicates unchanged notices. Verify both successful check (mail step skipped) and controlled failing/missing report (alert delivered, job fails).

## Security considerations

No untrusted PR code receives write tokens or provider credentials. A narrowly scoped metadata-only `pull_request_target` workflow is an exception only for trusted same-repository Dependabot metadata, no checkout or code execution. Keep `GITHUB_TOKEN` read-only elsewhere, never grant bypass, and pin actions by checked full SHA. Restrict dashboard/connector writes to authorized scope. Protect .project/ records from published assets.

## Free-tier limitations

Read current GitHub plan/Actions metering; artifact and cache usage accrue over time, separate from compute. Pro is recommended for private commercial branch safeguards, not a guarantee of unlimited CI. Verify actual ruleset availability and budget controls, do not silently weaken protections if blocked. See [CI cost policy](28-browser-and-security-ci.md).

## Verification

Capture ruleset/target/required check names, expected source app and tested policy; evaluate a real PR and exact SHA, successful/failed notifications, first eligible automated merge plus postdeploy verification. Record skipped jobs, outstanding reviews, next run and revocation path. No settings in this documentation repo automatically alter a consumer's account.

## Troubleshooting

Required check missing: check workflow triggers, branch scopes, provider installation and job name; resolve rather than remove gate. Dependabot stale or timed out: inspect execution, request normal update/rebase, fix confirmed dependency with reviewed narrow PR if bot cannot; never force merge. Account notifications are independent from custom mail steps. Rules API/connector cannot read or write administrative settings: ask owner to verify in dashboard; no assumed protection.

## Official documentation

[Rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets) · [Private repository plan availability and required checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks) · [Auto-merge](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/automatically-merging-a-pull-request) · [Actions notifications](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-github-actions-notifications) · [Dependabot notifications](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/manage-your-dependency-security/configure-dependabot-notifications) · [secure metadata workflows](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target). Focused official guidance reviewed 2026-12-21; recheck provider UI, plan and supported actions at setup.
