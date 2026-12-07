# Audit follow-ups — production evidence required

These tasks close the items that cannot be proven from a source checkout. Owners
are operational roles so they can be assigned without guessing individual names.

| ID | Owner | Command / evidence | Expected output |
| --- | --- | --- | --- |
| OPS-001 | Security owner | Rotate and revoke every credential enumerated in `AUDIT.md` BLOCKER-001; capture provider audit events without secret values. | Old JWT/session, DB user, API keys, service-account key and sync key are rejected; new credentials are accepted only in the secret manager/runtime. |
| OPS-002 | Repository administrator | After OPS-001, make a mirror backup, run `git filter-repo --invert-paths --path .env.production --path .env.development --path scripts/gsc-key.json --force`, then force-push all refs and tags. | `git log --all -- .env.production .env.development scripts/gsc-key.json` has no output; every collaborator performs a fresh clone. |
| DATA-001 | Database owner | `db.sync_jobs.getIndexes()` and `db.refunds.getIndexes()` after deployment; confirm creation of `active_sync_job_scope_unique` and `active_refund_operation_unique`. | Both indexes are present and valid; index build errors are zero. |
| DATA-002 | Finance owner | Run aggregation for duplicate invoice/refund/marker identities and export results to a restricted artifact. | Duplicate counts and affected IDs, or an explicit zero-row result. |
| FIN-001 | Finance + marketplace owner | Reconcile each seller/channel against the official settlement file for the same Tehran date range. | Gross, fee, tax, return, deduction and net differences by seller; every non-zero difference has a disposition. |
| OPS-003 | Platform owner | `crontab -l`, `pm2 status`, queue-depth metrics and retention settings from production. | One installed schedule per job, healthy worker, queue/failed-job counts, log retention and backup evidence. |
| SEC-001 | Security owner | Inspect reverse proxy/WAF CORS, CSRF and rate-limit configuration; send signed/unsigned/oversized Digikala webhook probes in staging. | Invalid webhook rejected, oversized request 413, valid event accepted with redacted log record. |
| SEC-002 | CDN + security owner | Inspect the production response headers and CDN rule set for `Strict-Transport-Security` and `Content-Security-Policy`. | One HSTS policy is emitted; CSP is intentionally documented, and any remaining `unsafe-*` directive has an owner and migration plan. |
| PERF-001 | Frontend + platform owner | Run a mobile Lighthouse/WebPageTest trace for `/`, `/store`, one PDP and `/blog`; correlate LCP/INP/CLS with server timing and HTML transfer size. | Baseline saved, largest bottlenecks assigned, and no regression gate is missing for the key templates. |
| SEC-003 | Dependency owner | Review `npm audit --omit=dev --audit-level=high` findings, update Next.js first, then axios/mongoose/jws/xlsx and transitive packages in a branch; run build, targeted sync tests and staging smoke tests before production. | No Critical/High production advisory remains, or each accepted exception has an owner, affected surface and expiry date. |
