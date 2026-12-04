---
status: accepted (supersedes the R2/cron backup plan in PROJECT.md Milestone 6)
---

# No R2 and no scheduled backups: Export plus a reminder

Milestone 6 originally planned weekly Cron-triggered backups to R2. R2 requires a payment card even on Cloudflare's free plan, which is a real barrier for non-technical friends, and Max decided weekly backups weren't needed. Backups are instead the Owner's "Export database" action, with an in-app reminder when no export has happened for 30 days. This is the same for every Instance, including Max's.
