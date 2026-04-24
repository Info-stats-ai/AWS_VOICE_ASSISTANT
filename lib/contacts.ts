/**
 * Explicit-consent contact management.
 *
 * Contacts are manually added by the user — no scraping, importing, or inference.
 * Removing a contact cascades to delete all associated invites.
 */

import { z } from "zod/v4";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import { appendAudit } from "@/lib/audit";

// ─── Zod Schema ───────────────────────────────────────────────────────

export const ContactSchema = z
  .object({
    id: z.string(),
    userId: z.string(),
    displayName: z.string().min(1).max(100),
    email: z.string().email().optional(),
    phone: z.string().min(7).max(20).optional(),
    createdAt: z.string().datetime(),
  })
  .refine((c) => c.email !== undefined || c.phone !== undefined, {
    message: "At least one communication channel (email or phone) is required",
  });

export type Contact = z.infer<typeof ContactSchema>;

// ─── CRUD ─────────────────────────────────────────────────────────────

export function addContact(
  userId: string,
  data: { displayName: string; email?: string; phone?: string },
): Contact {
  const now = new Date().toISOString();
  const contact: Contact = {
    id: nanoid(12),
    userId,
    displayName: data.displayName,
    email: data.email,
    phone: data.phone,
    createdAt: now,
  };

  // Validate through Zod
  ContactSchema.parse(contact);

  db()
    .prepare(
      `INSERT INTO contacts (id, user_id, display_name, email, phone, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      contact.id,
      contact.userId,
      contact.displayName,
      contact.email ?? null,
      contact.phone ?? null,
      contact.createdAt,
    );

  appendAudit({
    eventType: "contact.add",
    actor: userId,
    detail: {
      contactId: contact.id,
      displayName: contact.displayName,
      hasEmail: !!contact.email,
      hasPhone: !!contact.phone,
    },
  });

  return contact;
}

export function removeContact(userId: string, contactId: string): void {
  // Delete all associated invites first (cascade)
  db()
    .prepare(`DELETE FROM invites WHERE contact_id = ?`)
    .run(contactId);

  // Delete the contact
  db()
    .prepare(`DELETE FROM contacts WHERE id = ? AND user_id = ?`)
    .run(contactId, userId);

  appendAudit({
    eventType: "contact.remove",
    actor: userId,
    detail: { contactId },
  });
}

export function listContacts(userId: string): Contact[] {
  const rows = db()
    .prepare(
      `SELECT id, user_id AS userId, display_name AS displayName,
              email, phone, created_at AS createdAt
       FROM contacts WHERE user_id = ? ORDER BY created_at DESC`,
    )
    .all(userId) as Contact[];
  return rows;
}

export function getContact(
  userId: string,
  contactId: string,
): Contact | null {
  const row = db()
    .prepare(
      `SELECT id, user_id AS userId, display_name AS displayName,
              email, phone, created_at AS createdAt
       FROM contacts WHERE id = ? AND user_id = ?`,
    )
    .get(contactId, userId) as Contact | undefined;
  return row ?? null;
}
