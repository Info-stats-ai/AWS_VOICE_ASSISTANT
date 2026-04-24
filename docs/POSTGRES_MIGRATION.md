# Phase 2: Postgres and Akash persistence

## Why

The app uses **SQLite** at `.data/dealdive.db` via `better-sqlite3` in [`lib/db.ts`](../lib/db.ts). That is **fine** for:

- local development
- a **single** container replica
- a volume-mounted path in production (one pod, one file)

It is **not** sufficient for:

- **multiple** horizontally scaled Next.js instances (each would have its own file unless you use shared block storage, which is fragile)
- **managed backup / point-in-time recovery** as a first-class requirement

## Short-term (Akash / Docker)

- Mount a **persistent volume** at the project’s `.data/` directory so `dealdive.db` survives restarts.
- Set **`REDIS_URL`** in production so cache, rate limits, and invite hot-path keys are not node-local only.

## Medium-term (Postgres)

1. Add `DATABASE_URL` (or `INSFORGE_POSTGRES_URL` / provider-specific) to the environment; **do not** commit secrets.
2. Replace or mirror `lib/db.ts` with a **Postgres** client (e.g. `pg` or Prisma) and migrations.
3. Migrate tables: `users`, `companies` (if diligence retained), `firm_notes`, `deal_memos`, `audit_log`, `plans`, `contacts`, `invites`, `availability` — match existing schemas in the SQLite `migrate()` block.
4. **Audit log**: keep append-only + hash chain semantics; re-verify [`lib/audit.ts`](../lib/audit.ts) `verifyChain()` after migration.
5. Run **dual-write** or **maintenance window** cutover; document rollback (restore SQLite from backup or revert deploy).

## Connection string in Akash

Use the **Akash Console** (or your provider) to inject `DATABASE_URL` in the same way as `REDIS_URL`. The existing [`akash/deploy.yaml`](../akash/deploy.yaml) `env` block is the right place; prefer **secrets** UI over plaintext in SDL for any URL with credentials.

## Out of scope for this document

- Exact Prisma schema (add when you pick an ORM)
- WunderGraph Cosmo as a **separate** deployable (see main README “Gateway bridge”)
