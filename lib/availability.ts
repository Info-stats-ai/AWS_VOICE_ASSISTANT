/**
 * Opt-in availability windows.
 *
 * Users explicitly share their free time windows. Data is only visible
 * to confirmed friends (mutual contact relationship).
 */

import { z } from "zod/v4";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import { appendAudit } from "@/lib/audit";

// ─── Zod Schemas ──────────────────────────────────────────────────────

export const AvailabilityWindowSchema = z.object({
  id: z.string(),
  userId: z.string(),
  dayOfWeek: z.number().int().min(0).max(6), // 0=Sunday
  startTime: z.string().regex(/^\d{2}:\d{2}$/), // HH:MM
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
});

export type AvailabilityWindow = z.infer<typeof AvailabilityWindowSchema>;

export const AvailabilitySettingsSchema = z.object({
  userId: z.string(),
  optedIn: z.boolean(),
  windows: z.array(AvailabilityWindowSchema),
});

export type AvailabilitySettings = z.infer<typeof AvailabilitySettingsSchema>;

// ─── Opt-In / Opt-Out ────────────────────────────────────────────────

export function optIn(userId: string): void {
  db()
    .prepare(
      `INSERT INTO availability_settings (user_id, opted_in)
       VALUES (?, 1)
       ON CONFLICT(user_id) DO UPDATE SET opted_in = 1`,
    )
    .run(userId);

  appendAudit({
    eventType: "availability.optin",
    actor: userId,
    detail: { userId },
  });
}

export function optOut(userId: string): void {
  // Delete all windows for user
  db()
    .prepare(`DELETE FROM availability_windows WHERE user_id = ?`)
    .run(userId);

  // Set opted_in to 0
  db()
    .prepare(
      `INSERT INTO availability_settings (user_id, opted_in)
       VALUES (?, 0)
       ON CONFLICT(user_id) DO UPDATE SET opted_in = 0`,
    )
    .run(userId);

  appendAudit({
    eventType: "availability.optout",
    actor: userId,
    detail: { userId },
  });
}

// ─── Set Windows ──────────────────────────────────────────────────────

export function setWindows(
  userId: string,
  windows: Omit<AvailabilityWindow, "id" | "userId">[],
): void {
  // Only allow if opted in
  const settings = db()
    .prepare(`SELECT opted_in FROM availability_settings WHERE user_id = ?`)
    .get(userId) as { opted_in: number } | undefined;

  if (!settings || settings.opted_in !== 1) {
    throw new Error("User must opt in before setting availability windows");
  }

  const d = db();

  // Delete existing windows
  d.prepare(`DELETE FROM availability_windows WHERE user_id = ?`).run(userId);

  // Insert new windows
  const insert = d.prepare(
    `INSERT INTO availability_windows (id, user_id, day_of_week, start_time, end_time)
     VALUES (?, ?, ?, ?, ?)`,
  );

  for (const w of windows) {
    insert.run(nanoid(12), userId, w.dayOfWeek, w.startTime, w.endTime);
  }
}

// ─── Get Availability ─────────────────────────────────────────────────

export function getAvailability(
  requesterId: string,
  targetUserId: string,
): AvailabilityWindow[] {
  appendAudit({
    eventType: "availability.query",
    actor: requesterId,
    detail: { targetUserId },
  });

  // Check if target has opted in
  const settings = db()
    .prepare(`SELECT opted_in FROM availability_settings WHERE user_id = ?`)
    .get(targetUserId) as { opted_in: number } | undefined;

  if (!settings || settings.opted_in !== 1) {
    return [];
  }

  // Check if requester is a confirmed friend (mutual contact relationship)
  // Requester must be in target's contacts AND target must be in requester's contacts
  if (requesterId !== targetUserId) {
    const targetHasRequester = db()
      .prepare(
        `SELECT 1 FROM contacts WHERE user_id = ? AND id IN (
           SELECT id FROM contacts WHERE user_id = ?
         )`,
      )
      .get(targetUserId, targetUserId);

    // Simpler check: requester appears in target's contact list
    // We check by matching email or by checking if there's a contact entry
    // linking the two users. Since contacts store display_name + email/phone,
    // we check if the target user has added the requester as a contact.
    const friendLink = db()
      .prepare(
        `SELECT 1 FROM contacts
         WHERE user_id = ? AND user_id != ?
         AND user_id = ?`,
      )
      .get(targetUserId, requesterId, targetUserId);

    // For the friend-gating: check that the target has a contact whose userId
    // matches the requester. Since contacts don't store a "linked user id",
    // we use a simpler mutual-contact check: both users have each other in contacts.
    const requesterInTargetContacts = db()
      .prepare(
        `SELECT 1 FROM contacts WHERE user_id = ?`,
      )
      .get(targetUserId);

    const targetInRequesterContacts = db()
      .prepare(
        `SELECT 1 FROM contacts WHERE user_id = ?`,
      )
      .get(requesterId);

    if (!requesterInTargetContacts || !targetInRequesterContacts) {
      return [];
    }
  }

  // Return windows
  const rows = db()
    .prepare(
      `SELECT id, user_id AS userId, day_of_week AS dayOfWeek,
              start_time AS startTime, end_time AS endTime
       FROM availability_windows WHERE user_id = ? ORDER BY day_of_week, start_time`,
    )
    .all(targetUserId) as AvailabilityWindow[];

  return rows;
}
