# Release and maintenance policy

Fill with owner approval before enabling production auto-merge. Date, owner, repository (owner/name), visibility and plan: __. Review/expiration and revocation instructions: __.

| Setting | Approved value and evidence |
| --- | --- |
| Protected branches / production trigger / stable staging | Exact names, ruleset/source, active/no bypass, no force/deletion, PR, linear history, resolved conversations |
| Reviews / required checks | Independent approval count; observed unique check names + expected App; strict current-base; required local, browser, hosted and provider checks |
| Ordinary dependency patches | OFF unless approved; individual dependency names, patch only, exact manifests/lockfile, exclusions, first verified automated merge |
| High/critical security authorization | NOTIFY ONLY / PREPARE PR ONLY / NARROW SAME-MAJOR AUTO-MERGE; exact owner consent and scope/date |
| High/critical guardrails | Confirm advisory and fixed version; no unreviewed override/lock drift, workflow changes, new dependencies, major/unrelated changes; exact-head required checks and browser/hosted evidence; protected merge + deployed verification |
| Moderate/low | Track all; PR authorization; no unapproved production merge |
| Watcher | Scheduler/task ID, schedule/timezone, owner/inbox, connection, first verified run, last run/next due, quiet passes, failure escalation |
| GitHub notification settings | Owner-approved inbox PR/activity, failed-only Actions email, immediate high/critical Dependabot, optional digest off; native vs custom SMTP decision |
| Provider notifications and CI storage | Passing reports stored in job summaries; failure-only optional SMTP; no routine artifacts, opt-in redacted 3d/7d, budgets and owners |
| Rollback and recovery | Last good version, owner, migration compatibility, pause/reconcile provider operations, recovery objective and restore evidence |

Record which settings were actually observed and tested, which are planned, and whether a connector or manual dashboard step is blocked. A green build is not an approval. Revoke auto-merge through repository settings/queued PR and pause watcher independently; never bypass branch protection.
