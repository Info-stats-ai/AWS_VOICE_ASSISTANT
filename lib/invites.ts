/**
 * Invite token lifecycle — create, respond, expire, list.
 *
 * Tokens are stored in Redis with a 72-hour TTL for fast lookup,
 * and persisted to the invites table for durability.
 */

import { z } from "zod/v4";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { cacheGet, cacheSet } from "@/lib/cache";
import { inviteByTokenKey } from "@/lib/redisKeys";

// ─── Zod Schema ───────────────────────────────────────────────────────

export const InviteSchema = z.object({
  id: z.string(),
  planId: z.string(),
  contactId: z.string(),
  senderId: z.string(),
  status: z.enum(["pending", "accepted", "declined", "expired"]),
  token: z.string(),
  createdAt: z.string().datetime(),
  respondedAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime(),
});

export type Invite = z.infer<typeof InviteSchema>;

export const INVITE_TTL_SECONDS = 72 * 60 * 60; // 72 hours

// ─── Create ───────────────────────────────────────────────────────────

export async function createInvite(params: {
  planId: string;
  contactId: string;
  senderId: string;
}): Promise<Invite> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + INVITE_TTL_SECONDS * 1000);
  const token = nanoid(24);

  const invite: Invite = {
    id: nanoid(12),
    planId: params.planId,
    contactId: params.contactId,
    senderId: params.senderId,
    status: "pending",
    token,
    createdAt: now.toISOString(),
    respondedAt: undefined,
    expiresAt: expiresAt.toISOString(),
  };

  // Store in Redis for fast token lookup
  await cacheSet(
    inviteByTokenKey(token),
    JSON.stringify(invite),
    INVITE_TTL_SECONDS,
  );

  // Persist to DB
  db()
    .prepare(
      `INSERT INTO invites (id, plan_id, contact_id, sender_id, token, status,
                            created_at, responded_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      invite.id,
      invite.planId,
      invite.contactId,
      invite.senderId,
      invite.token,
      invite.status,
      invite.createdAt,
      invite.respondedAt ?? null,
      invite.expiresAt,
    );

  appendAudit({
    eventType: "invite.create",
    actor: params.senderId,
    detail: {
      inviteId: invite.id,
      planId: params.planId,
      contactId: params.contactId,
      token: token.slice(0, 8) + "…",
    },
  });

  return invite;
}

// ─── Respond ──────────────────────────────────────────────────────────

export async function respondToInvite(
  token: string,
  response: "accepted" | "declined",
): Promise<Invite> {
  const now = new Date().toISOString();

  // Look up invite by token in DB
  const row = db()
    .prepare(
      `SELECT id, plan_id AS planId, contact_id AS contactId,
              sender_id AS senderId, token, status,
              created_at AS createdAt, responded_at AS respondedAt,
              expires_at AS expiresAt
       FROM invites WHERE token = ?`,
    )
    .get(token) as Invite | undefined;

  if (!row) {
    throw new Error("Invite not found");
  }

  // Update status and respondedAt
  db()
    .prepare(
      `UPDATE invites SET status = ?, responded_at = ? WHERE token = ?`,
    )
    .run(response, now, token);

  // Remove from Redis
  // cacheSet with TTL 0 effectively removes, but we'll overwrite with short TTL
  await cacheSet(inviteByTokenKey(token), "", 1);

  const updated: Invite = {
    ...row,
    status: response,
    respondedAt: now,
  };

  const eventType = response === "accepted" ? "invite.accept" : "invite.decline";
  appendAudit({
    eventType,
    actor: row.contactId,
    detail: {
      inviteId: row.id,
      planId: row.planId,
      token: token.slice(0, 8) + "…",
      response,
    },
  });

  return updated;
}

// ─── Expire ───────────────────────────────────────────────────────────

export async function expireInvite(token: string): Promise<void> {
  const now = new Date().toISOString();

  const row = db()
    .prepare(`SELECT id, plan_id, contact_id FROM invites WHERE token = ?`)
    .get(token) as { id: string; plan_id: string; contact_id: string } | undefined;

  db()
    .prepare(`UPDATE invites SET status = 'expired', responded_at = ? WHERE token = ?`)
    .run(now, token);

  // Remove from Redis
  await cacheSet(inviteByTokenKey(token), "", 1);

  appendAudit({
    eventType: "invite.expire",
    actor: "system",
    detail: {
      inviteId: row?.id,
      planId: row?.plan_id,
      token: token.slice(0, 8) + "…",
    },
  });
}

// ─── List ─────────────────────────────────────────────────────────────

export function listInvitesForPlan(planId: string): Invite[] {
  const rows = db()
    .prepare(
      `SELECT id, plan_id AS planId, contact_id AS contactId,
              sender_id AS senderId, token, status,
              created_at AS createdAt, responded_at AS respondedAt,
              expires_at AS expiresAt
       FROM invites WHERE plan_id = ? ORDER BY created_at DESC`,
    )
    .all(planId) as Invite[];
  return rows;
}
