# Each Instance hosts on its own free Cloudflare account, and the app sets up its own database

Instances run only on Cloudflare (Workers with static assets, plus D1), each on its Owner's own free account with their fork connected through Workers Builds. Supporting other hosts (Docker, Vercel, a home server) would mean a storage adapter and a second deploy path maintained by one person, and the Cloudflare free tier is far above what a personal cellar needs.

To keep the setup guide clickable for non-technical Owners:
- `wrangler.toml` declares the D1 binding **without** a `database_id`, so the first deploy creates the database (Wrangler automatic provisioning, still an open beta as of December 2026). The README has a manual fallback for when that fails.
- The app creates and upgrades its own tables when it starts, instead of running D1 migrations in the deploy command. That command could need a custom API token, because the token Workers Builds creates may not cover D1.

## Consequences

- An account-specific ID in `wrangler.toml` would break every friend's deploy ("database not found").
- If automatic provisioning changes or is withdrawn, the README fallback becomes the main path.
