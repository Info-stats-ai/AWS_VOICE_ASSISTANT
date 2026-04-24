/**
 * Dry-run import validation for CSV / JSON — no persistence until user confirms.
 */

import { z } from "zod/v4";
import { listContacts } from "@/lib/contacts";

const RowSchema = z.object({
  displayName: z.string().min(1).max(100),
  email: z.string().email().optional(),
  phone: z.string().min(7).max(24).optional(),
});

export type ImportPreviewRow = z.infer<typeof RowSchema> & {
  rowIndex: number;
  errors: string[];
  duplicateOf?: string;
};

function parseCsv(text: string): string[][] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  return lines.map((line) => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i]!;
      if (c === '"') {
        inQuotes = !inQuotes;
      } else if ((c === "," && !inQuotes) || c === "\t") {
        out.push(cur.trim());
        cur = "";
      } else cur += c;
    }
    out.push(cur.trim());
    return out;
  });
}

function mapHeaderRow(header: string[]): Record<string, number> {
  const idx: Record<string, number> = {};
  header.forEach((h, i) => {
    const k = h.toLowerCase().replace(/\s+/g, "");
    if (k.includes("name")) idx.displayName = i;
    if (k === "email" || k.includes("mail")) idx.email = i;
    if (k.includes("phone") || k === "mobile") idx.phone = i;
  });
  return idx;
}

export function previewImport(params: {
  format: "csv" | "json";
  payload: string;
  userId: string;
}): { ok: true; rows: ImportPreviewRow[] } | { ok: false; error: string } {
  const existing = listContacts(params.userId);
  const key = (e?: string, p?: string) =>
    `${(e ?? "").toLowerCase()}|${(p ?? "").replace(/\D/g, "")}`;

  const rows: ImportPreviewRow[] = [];
  /** First row index in this JSON payload for a given email/phone key (batch dedupe). */
  const batchFirstRow = new Map<string, number>();

  if (params.format === "json") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(params.payload);
    } catch {
      return { ok: false, error: "Invalid JSON" };
    }
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    arr.forEach((item, rowIndex) => {
      const errors: string[] = [];
      const r = RowSchema.safeParse(item);
      if (!r.success) {
        errors.push(...r.error.issues.map((i) => i.message));
        rows.push({
          displayName: String((item as { displayName?: string })?.displayName ?? ""),
          email: undefined,
          phone: undefined,
          rowIndex,
          errors,
        });
        return;
      }
      const row = r.data;
      const rowErrors: string[] = [];
      if (!row.email && !row.phone) rowErrors.push("Need email or phone");
      if (rowErrors.length > 0) {
        rows.push({ ...row, rowIndex, errors: rowErrors });
        return;
      }
      const k = key(row.email, row.phone);
      const inDb = existing.find(
        (c) =>
          (row.email && c.email?.toLowerCase() === row.email.toLowerCase()) ||
          (row.phone &&
            c.phone?.replace(/\D/g, "") === row.phone.replace(/\D/g, "")),
      )?.id;
      const firstInBatch = batchFirstRow.get(k);
      if (firstInBatch === undefined) {
        batchFirstRow.set(k, rowIndex);
      }
      const dupInBatch =
        firstInBatch !== undefined && firstInBatch !== rowIndex
          ? `batch-row-${firstInBatch}`
          : undefined;
      rows.push({
        ...row,
        rowIndex,
        errors: [],
        duplicateOf: inDb ?? dupInBatch,
      });
    });
    return { ok: true, rows };
  }

  const grid = parseCsv(params.payload);
  if (grid.length < 2) return { ok: false, error: "CSV needs a header and one data row" };
  const header = grid[0]!.map((h) => h.trim());
  const col = mapHeaderRow(header);
  if (col.displayName === undefined)
    return { ok: false, error: 'CSV must include a "name" column' };

  for (let i = 1; i < grid.length; i++) {
    const line = grid[i]!;
    const errors: string[] = [];
    const displayName = (line[col.displayName!] ?? "").trim();
    const email = col.email !== undefined ? line[col.email]?.trim() : undefined;
    const phone = col.phone !== undefined ? line[col.phone]?.trim() : undefined;
    const r = RowSchema.safeParse({
      displayName,
      email: email || undefined,
      phone: phone || undefined,
    });
    if (!r.success) errors.push(...r.error.issues.map((e) => e.message));
    if (!email && !phone) errors.push("Need email or phone");
    const dup = existing.find(
      (c) =>
        (email && c.email?.toLowerCase() === email.toLowerCase()) ||
        (phone && c.phone?.replace(/\D/g, "") === phone.replace(/\D/g, "")),
    )?.id;
    rows.push({
      displayName,
      email: email || undefined,
      phone: phone || undefined,
      rowIndex: i - 1,
      errors,
      duplicateOf: dup,
    });
  }
  return { ok: true, rows };
}
