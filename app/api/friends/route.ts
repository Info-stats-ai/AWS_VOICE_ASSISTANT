import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { addContact, removeContact, listContacts } from "@/lib/contacts";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const userId =
    req.nextUrl.searchParams.get("userId") ?? "u_omkar";

  const user = getUser(userId);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "unknown user" },
      { status: 401 },
    );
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

  if (!isAllowed(user.role, "friends.list")) {
    return NextResponse.json(
      { ok: false, error: `role '${user.role}' not allowed to use 'friends.list'` },
      { status: 403 },
    );
  }

  const contacts = listContacts(user.id);
  return NextResponse.json({ ok: true, contacts });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    userId?: string;
    displayName?: string;
    email?: string;
    phone?: string;
    _method?: string;
    contactId?: string;
  };

  const userId = body.userId ?? "u_omkar";
  const user = getUser(userId);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "unknown user" },
      { status: 401 },
    );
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

  if (!isAllowed(user.role, "friends.manage")) {
    return NextResponse.json(
      { ok: false, error: `role '${user.role}' not allowed to use 'friends.manage'` },
      { status: 403 },
    );
  }

  // DELETE via POST with _method
  if (body._method === "DELETE") {
    if (!body.contactId) {
      return NextResponse.json(
        { ok: false, error: "contactId is required for DELETE" },
        { status: 400 },
      );
    }
    removeContact(user.id, body.contactId);
    return NextResponse.json({ ok: true });
  }

  // ADD contact
  if (!body.displayName?.trim()) {
    return NextResponse.json(
      { ok: false, error: "displayName is required" },
      { status: 400 },
    );
  }

  if (!body.email && !body.phone) {
    return NextResponse.json(
      { ok: false, error: "at least one of email or phone is required" },
      { status: 400 },
    );
  }

  try {
    const contact = addContact(user.id, {
      displayName: body.displayName.trim(),
      email: body.email,
      phone: body.phone,
    });
    return NextResponse.json({ ok: true, contact });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "failed to add contact";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 400 },
    );
  }
}
