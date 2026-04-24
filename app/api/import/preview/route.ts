import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { previewImport } from "@/lib/importPreview";
import { cacheSet, cacheBackend } from "@/lib/cache";
import { importPreviewKey, DEFAULT_TTL } from "@/lib/redisKeys";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    userId?: string;
    format?: "csv" | "json";
    payload?: string;
  };

  const userId = body.userId ?? "u_omkar";
  const user = getUser(userId);
  if (!user) {
    return NextResponse.json({ ok: false, error: "unknown user" }, { status: 401 });
  }

  appendAudit({
    eventType: "auth.verify",
    actor: user.id,
    detail: { name: user.name, role: user.role },
  });
  appendAudit({
    eventType: "policy.check",
    actor: user.id,
    detail: { role: user.role, allowed: allowedTools(user.role) },
  });

  if (!isAllowed(user.role, "import.preview")) {
    return NextResponse.json(
      { ok: false, error: "role not allowed for import.preview" },
      { status: 403 },
    );
  }

  const format = body.format ?? "csv";
  const payload = (body.payload ?? "").trim();
  if (!payload) {
    return NextResponse.json({ ok: false, error: "payload is required" }, { status: 400 });
  }

  const result = previewImport({ format, payload, userId });
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }

  const sessionId = nanoid(12);
  await cacheSet(
    importPreviewKey(userId, sessionId),
    JSON.stringify({ rows: result.rows, format }),
    DEFAULT_TTL.importPreviewSeconds(),
  );

  const validRows = result.rows.filter((r) => r.errors.length === 0).length;
  const dupes = result.rows.filter((r) => r.duplicateOf).length;

  appendAudit({
    eventType: "import.preview",
    actor: user.id,
    detail: {
      format,
      rowCount: result.rows.length,
      validRows,
      duplicates: dupes,
      sessionId,
      backend: cacheBackend(),
    },
  });

  const spoken = `Import dry run: ${result.rows.length} rows, ${validRows} valid, ${dupes} possible duplicates. Nothing saved yet.`;

  return NextResponse.json({
    ok: true,
    sessionId,
    rows: result.rows,
    summary: { total: result.rows.length, validRows, duplicates: dupes },
    spoken,
    screen:
      `Dry-run import (${format}): **${result.rows.length}** rows, **${validRows}** valid, **${dupes}** flagged as duplicates. Session \`${sessionId}\` cached for confirmation.`,
    dataMode: "synthetic" as const,
  });
}
