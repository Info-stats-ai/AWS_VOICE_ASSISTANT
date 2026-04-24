import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { Company, DealMemo, FirmNote, User, isDiligenceEnabled } from "./types";

const DB_DIR = path.join(process.cwd(), ".data");
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
const DB_PATH = path.join(DB_DIR, "dealdive.db");

let _db: Database.Database | null = null;

export function db(): Database.Database {
  if (_db) return _db;
  _db = new Database(DB_PATH);
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  migrate(_db);
  seedIfEmpty(_db);
  return _db;
}

function migrate(d: Database.Database) {
  d.exec(`
    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      domain TEXT NOT NULL,
      description TEXT NOT NULL,
      tracked_since TEXT NOT NULL,
      last_checked_at TEXT,
      last_risk_score INTEGER
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS firm_notes (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id),
      author TEXT NOT NULL,
      note_text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deal_memos (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      tl_dr TEXT NOT NULL,
      memo_json TEXT NOT NULL,
      model_used TEXT NOT NULL,
      provider TEXT NOT NULL,
      prompt_version TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts TEXT NOT NULL,
      event_type TEXT NOT NULL,
      actor TEXT NOT NULL,
      detail TEXT NOT NULL,
      prev_hash TEXT NOT NULL,
      this_hash TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit_log(ts);
    CREATE INDEX IF NOT EXISTS idx_memos_company ON deal_memos(company_id);
    CREATE INDEX IF NOT EXISTS idx_notes_company ON firm_notes(company_id);

    -- Planner domain tables (PostgreSQL-compatible DDL)

    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      mode TEXT NOT NULL CHECK (mode IN ('solo', 'group')),
      plan_json TEXT NOT NULL,
      participant_count INTEGER DEFAULT 1,
      language TEXT NOT NULL DEFAULT 'en',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_plans_user ON plans(user_id);
    CREATE INDEX IF NOT EXISTS idx_plans_created ON plans(created_at);

    CREATE TABLE IF NOT EXISTS contacts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      display_name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, email),
      UNIQUE(user_id, phone),
      CHECK (email IS NOT NULL OR phone IS NOT NULL)
    );

    CREATE INDEX IF NOT EXISTS idx_contacts_user ON contacts(user_id);

    CREATE TABLE IF NOT EXISTS invites (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL REFERENCES plans(id),
      contact_id TEXT NOT NULL REFERENCES contacts(id),
      sender_id TEXT NOT NULL REFERENCES users(id),
      token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
      created_at TEXT NOT NULL,
      responded_at TEXT,
      expires_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_invites_plan ON invites(plan_id);
    CREATE INDEX IF NOT EXISTS idx_invites_token ON invites(token);
    CREATE INDEX IF NOT EXISTS idx_invites_contact ON invites(contact_id);

    CREATE TABLE IF NOT EXISTS availability_windows (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      CHECK (start_time < end_time)
    );

    CREATE INDEX IF NOT EXISTS idx_avail_user ON availability_windows(user_id);

    CREATE TABLE IF NOT EXISTS availability_settings (
      user_id TEXT PRIMARY KEY REFERENCES users(id),
      opted_in INTEGER NOT NULL DEFAULT 0
    );
  `);
}

function seedIfEmpty(d: Database.Database) {
  // Always seed users (needed for both planner and diligence)
  const userCount = d.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number };
  if (userCount.c === 0) {
    const now = new Date().toISOString();
    const users: User[] = [
      { id: "u_omkar", name: "Omkar", email: "omkar@dealdive.demo", role: "analyst" },
      { id: "u_marcus", name: "Marcus", email: "marcus@dealdive.demo", role: "partner" },
      { id: "u_priya", name: "Priya", email: "priya@dealdive.demo", role: "compliance" },
    ];
    const insertUser = d.prepare(
      `INSERT INTO users (id, name, email, role) VALUES (?, ?, ?, ?)`,
    );
    for (const u of users) insertUser.run(u.id, u.name, u.email, u.role);
  }

  // Only seed companies and firm notes when diligence is enabled
  if (!isDiligenceEnabled()) return;

  const count = d.prepare("SELECT COUNT(*) as c FROM companies").get() as {
    c: number;
  };
  if (count.c > 0) return;

  const now = new Date().toISOString();

  const companies: Company[] = [
    {
      id: "anthropic",
      name: "Anthropic",
      domain: "anthropic.com",
      description:
        "AI safety lab building Claude, a leading foundation model for enterprise use.",
      trackedSince: now,
      lastRiskScore: 22,
    },
    {
      id: "openai",
      name: "OpenAI",
      domain: "openai.com",
      description:
        "Creator of ChatGPT and GPT-series models; dominant consumer AI incumbent.",
      trackedSince: now,
      lastRiskScore: 31,
    },
    {
      id: "cursor",
      name: "Cursor",
      domain: "cursor.com",
      description:
        "AI-native code editor by Anysphere; fastest-growing developer tool of the LLM era.",
      trackedSince: now,
      lastRiskScore: 18,
    },
    {
      id: "perplexity",
      name: "Perplexity",
      domain: "perplexity.ai",
      description:
        "Answer-engine reinventing search with LLMs; going head-to-head with Google.",
      trackedSince: now,
      lastRiskScore: 44,
    },
    {
      id: "scale",
      name: "Scale AI",
      domain: "scale.com",
      description:
        "Data labeling + defense AI platform; critical infra for LLM training pipelines.",
      trackedSince: now,
      lastRiskScore: 38,
    },
    {
      id: "databricks",
      name: "Databricks",
      domain: "databricks.com",
      description:
        "Data + AI platform; late-stage category leader preparing for IPO.",
      trackedSince: now,
      lastRiskScore: 15,
    },
    {
      id: "stripe",
      name: "Stripe",
      domain: "stripe.com",
      description:
        "Payments infrastructure; de-facto fintech platform for internet companies.",
      trackedSince: now,
      lastRiskScore: 12,
    },
    {
      id: "notion",
      name: "Notion",
      domain: "notion.so",
      description:
        "Productivity + knowledge management; pivoting aggressively toward AI.",
      trackedSince: now,
      lastRiskScore: 27,
    },
  ];

  const users: User[] = [
    { id: "u_omkar", name: "Omkar", email: "omkar@dealdive.demo", role: "analyst" },
    { id: "u_marcus", name: "Marcus", email: "marcus@dealdive.demo", role: "partner" },
    { id: "u_priya", name: "Priya", email: "priya@dealdive.demo", role: "compliance" },
  ];

  const notes: Omit<FirmNote, "id">[] = [
    {
      companyId: "anthropic",
      author: "Marcus",
      noteText:
        "Met with Daniela (CPO) in Q1. Strong enterprise traction but API-only business model is a concern. Revisit post-Claude 4.",
      createdAt: now,
    },
    {
      companyId: "cursor",
      author: "Marcus",
      noteText:
        "Passed on Series A in 2023 — regretted it. Now at $9B; watching for any secondary opportunity.",
      createdAt: now,
    },
    {
      companyId: "perplexity",
      author: "Priya",
      noteText:
        "Flagged during compliance review — ad-supported search in news space has legal risk. Monitor before any investment.",
      createdAt: now,
    },
    {
      companyId: "scale",
      author: "Marcus",
      noteText:
        "Our firm has $8M position from 2022. Track closely given recent defense-contract concentration.",
      createdAt: now,
    },
    {
      companyId: "databricks",
      author: "Marcus",
      noteText:
        "Ali (CEO) is a friend of the firm. Pre-IPO round was oversubscribed; we got $3M allocation.",
      createdAt: now,
    },
  ];

  const insertCo = d.prepare(
    `INSERT INTO companies (id, name, domain, description, tracked_since, last_risk_score)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertNote = d.prepare(
    `INSERT INTO firm_notes (id, company_id, author, note_text, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  );

  const tx = d.transaction(() => {
    for (const c of companies) {
      insertCo.run(
        c.id,
        c.name,
        c.domain,
        c.description,
        c.trackedSince,
        c.lastRiskScore ?? null,
      );
    }
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      insertNote.run(`note_${i}`, n.companyId, n.author, n.noteText, n.createdAt);
    }
  });
  tx();
}

export function listCompanies(): Company[] {
  const rows = db()
    .prepare(
      `SELECT id, name, domain, description, tracked_since as trackedSince,
              last_checked_at as lastCheckedAt, last_risk_score as lastRiskScore
       FROM companies ORDER BY name`,
    )
    .all() as Company[];
  return rows;
}

export function getCompany(id: string): Company | null {
  const row = db()
    .prepare(
      `SELECT id, name, domain, description, tracked_since as trackedSince,
              last_checked_at as lastCheckedAt, last_risk_score as lastRiskScore
       FROM companies WHERE id = ?`,
    )
    .get(id) as Company | undefined;
  return row ?? null;
}

export function getCompanyByName(name: string): Company | null {
  const row = db()
    .prepare(
      `SELECT id, name, domain, description, tracked_since as trackedSince,
              last_checked_at as lastCheckedAt, last_risk_score as lastRiskScore
       FROM companies WHERE LOWER(name) = LOWER(?) OR LOWER(id) = LOWER(?)`,
    )
    .get(name, name) as Company | undefined;
  return row ?? null;
}

export function getUser(id: string): User | null {
  const row = db()
    .prepare(`SELECT id, name, email, role FROM users WHERE id = ?`)
    .get(id) as User | undefined;
  return row ?? null;
}

export function getFirmNotes(companyId: string): FirmNote[] {
  const rows = db()
    .prepare(
      `SELECT id, company_id as companyId, author, note_text as noteText,
              created_at as createdAt
       FROM firm_notes WHERE company_id = ? ORDER BY created_at DESC`,
    )
    .all(companyId) as FirmNote[];
  return rows;
}

export function saveMemo(memo: DealMemo): void {
  db()
    .prepare(
      `INSERT INTO deal_memos (id, company_id, user_id, tl_dr, memo_json,
                               model_used, provider, prompt_version, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      memo.id,
      memo.companyId,
      memo.userId,
      memo.tlDr,
      JSON.stringify(memo),
      memo.modelUsed,
      memo.provider,
      memo.promptVersion,
      memo.createdAt,
    );
  db()
    .prepare(
      `UPDATE companies SET last_checked_at = ? WHERE id = ?`,
    )
    .run(memo.createdAt, memo.companyId);
}

export function listMemos(companyId: string): DealMemo[] {
  const rows = db()
    .prepare(
      `SELECT memo_json FROM deal_memos WHERE company_id = ? ORDER BY created_at DESC`,
    )
    .all(companyId) as { memo_json: string }[];
  return rows.map((r) => JSON.parse(r.memo_json) as DealMemo);
}

export function latestMemo(companyId: string): DealMemo | null {
  const row = db()
    .prepare(
      `SELECT memo_json FROM deal_memos WHERE company_id = ?
       ORDER BY created_at DESC LIMIT 1`,
    )
    .get(companyId) as { memo_json: string } | undefined;
  return row ? (JSON.parse(row.memo_json) as DealMemo) : null;
}

// ─── Planner domain helpers ───────────────────────────────────────────

export function savePlan(plan: {
  id: string;
  userId: string;
  title: string;
  description: string;
  mode: "solo" | "group";
  planJson: string;
  participantCount: number;
  language: string;
  createdAt: string;
}): void {
  db()
    .prepare(
      `INSERT INTO plans (id, user_id, title, description, mode, plan_json,
                          participant_count, language, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      plan.id, plan.userId, plan.title, plan.description, plan.mode,
      plan.planJson, plan.participantCount, plan.language, plan.createdAt,
    );
}

export function listPlans(userId: string): { id: string; planJson: string }[] {
  return db()
    .prepare(`SELECT id, plan_json as planJson FROM plans WHERE user_id = ? ORDER BY created_at DESC`)
    .all(userId) as { id: string; planJson: string }[];
}
