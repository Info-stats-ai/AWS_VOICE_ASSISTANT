import { createHash } from "crypto";
import { db } from "./db";
import { AuditEvent } from "./types";

const GENESIS_HASH =
  "0000000000000000000000000000000000000000000000000000000000000000";

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

function lastHash(): string {
  const row = db()
    .prepare(`SELECT this_hash FROM audit_log ORDER BY id DESC LIMIT 1`)
    .get() as { this_hash: string } | undefined;
  return row?.this_hash ?? GENESIS_HASH;
}

export function appendAudit(params: {
  eventType: AuditEvent["eventType"];
  actor: string;
  detail: Record<string, unknown>;
}): AuditEvent {
  const ts = new Date().toISOString();
  const prevHash = lastHash();
  const detailStr = JSON.stringify(params.detail);
  const thisHash = sha256(
    `${prevHash}|${ts}|${params.eventType}|${params.actor}|${detailStr}`,
  );

  const stmt = db().prepare(
    `INSERT INTO audit_log (ts, event_type, actor, detail, prev_hash, this_hash)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const info = stmt.run(
    ts,
    params.eventType,
    params.actor,
    detailStr,
    prevHash,
    thisHash,
  );

  return {
    id: info.lastInsertRowid as number,
    ts,
    eventType: params.eventType,
    actor: params.actor,
    detail: params.detail,
    prevHash,
    thisHash,
  };
}

export function listAuditSince(afterId: number, limit = 200): AuditEvent[] {
  const rows = db()
    .prepare(
      `SELECT id, ts, event_type as eventType, actor, detail,
              prev_hash as prevHash, this_hash as thisHash
       FROM audit_log WHERE id > ? ORDER BY id ASC LIMIT ?`,
    )
    .all(afterId, limit) as (Omit<AuditEvent, "detail"> & { detail: string })[];
  return rows.map((r) => ({ ...r, detail: JSON.parse(r.detail) }));
}

export function listAuditRecent(limit = 100): AuditEvent[] {
  const rows = db()
    .prepare(
      `SELECT id, ts, event_type as eventType, actor, detail,
              prev_hash as prevHash, this_hash as thisHash
       FROM audit_log ORDER BY id DESC LIMIT ?`,
    )
    .all(limit) as (Omit<AuditEvent, "detail"> & { detail: string })[];
  return rows
    .map((r) => ({ ...r, detail: JSON.parse(r.detail) }))
    .reverse();
}

export function verifyChain(): { valid: boolean; brokenAt?: number } {
  const rows = db()
    .prepare(
      `SELECT id, ts, event_type, actor, detail, prev_hash, this_hash
       FROM audit_log ORDER BY id ASC`,
    )
    .all() as {
    id: number;
    ts: string;
    event_type: string;
    actor: string;
    detail: string;
    prev_hash: string;
    this_hash: string;
  }[];

  let expectedPrev = GENESIS_HASH;
  for (const r of rows) {
    if (r.prev_hash !== expectedPrev) return { valid: false, brokenAt: r.id };
    const recomputed = sha256(
      `${r.prev_hash}|${r.ts}|${r.event_type}|${r.actor}|${r.detail}`,
    );
    if (recomputed !== r.this_hash) return { valid: false, brokenAt: r.id };
    expectedPrev = r.this_hash;
  }
  return { valid: true };
}
