import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { createInvite, respondToInvite } from "@/lib/invites";
import type { Invite } from "@/lib/invites";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    userId?: string;
    planId?: string;
    contactIds?: string[];
    token?: string;
    response?: "accepted" | "declined";
  };

  const action = body.action;
  if (!action || !["create", "respond"].includes(action)) {
    return NextResponse.json(
      { ok: false, error: 'action must be "create" or "respond"' },
      { status: 400 },
    );
  }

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

  // --- Create invites ---
  if (action === "create") {
    appendAudit({
      eventType: "policy.check",
      actor: user.id,
      detail: { role: user.role, allowed: allowedTools(user.role) },
    });

    if (!isAllowed(user.role, "invites.create")) {
      return NextResponse.json(
        { ok: false, error: `role '${user.role}' not allowed to use 'invites.create'` },
        { status: 403 },
      );
    }

    if (!body.planId) {
      return NextResponse.json(
        { ok: false, error: "planId is required" },
        { status: 400 },
      );
    }

    if (!body.contactIds?.length) {
      return NextResponse.json(
        { ok: false, error: "contactIds array is required and must not be empty" },
        { status: 400 },
      );
    }

    const invites: Invite[] = [];
    for (const contactId of body.contactIds) {
      const invite = await createInvite({
        planId: body.planId,
        contactId,
        senderId: user.id,
      });
      invites.push(invite);
    }

    return NextResponse.json({ ok: true, invites });
  }

  // --- Respond to invite ---
  appendAudit({
    eventType: "policy.check",
    actor: user.id,
    detail: { role: user.role, allowed: allowedTools(user.role) },
  });

  if (!isAllowed(user.role, "invites.respond")) {
    return NextResponse.json(
      { ok: false, error: `role '${user.role}' not allowed to use 'invites.respond'` },
      { status: 403 },
    );
  }

  if (!body.token) {
    return NextResponse.json(
      { ok: false, error: "token is required" },
      { status: 400 },
    );
  }

  if (!body.response || !["accepted", "declined"].includes(body.response)) {
    return NextResponse.json(
      { ok: false, error: 'response must be "accepted" or "declined"' },
      { status: 400 },
    );
  }

  try {
    const invite = await respondToInvite(body.token, body.response);
    return NextResponse.json({ ok: true, invite });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "failed to respond to invite";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 400 },
    );
  }
}
