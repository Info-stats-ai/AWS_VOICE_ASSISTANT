import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import { simulateOutreachSend } from "@/lib/outreach/mockDelivery";
import type { OutreachChannel } from "@/lib/outreach/types";

export const runtime = "nodejs";

const CHANNELS = new Set<string>(["whatsapp", "instagram", "sms"]);

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    userId?: string;
    channel?: string;
    recipientLabel?: string;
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

  if (!isAllowed(user.role, "outreach.simulate")) {
    return NextResponse.json(
      { ok: false, error: "role not allowed for outreach.simulate" },
      { status: 403 },
    );
  }

  const ch = (body.channel ?? "").toLowerCase();
  if (!CHANNELS.has(ch)) {
    return NextResponse.json(
      { ok: false, error: "channel must be whatsapp | instagram | sms" },
      { status: 400 },
    );
  }

  const recipient = (body.recipientLabel ?? "Friend").trim() || "Friend";
  const delivery = simulateOutreachSend({
    channel: ch as OutreachChannel,
    recipientLabel: recipient,
  });

  appendAudit({
    eventType: "outreach.simulate",
    actor: user.id,
    detail: {
      channel: ch,
      recipientLabel: recipient,
      deliveryId: delivery.deliveryId,
      status: delivery.status,
      usedLiveProvider: delivery.usedLiveProvider,
    },
  });

  return NextResponse.json({
    ok: true,
    delivery,
    spoken: `Simulated ${ch} message queued for ${recipient}. Nothing was sent to a real provider.`,
    screen: `Simulated **${ch}** send to **${recipient}**. Delivery id \`${delivery.deliveryId}\`, status **${delivery.status}**. Preview only — no live send.`,
    dataMode: "synthetic" as const,
  });
}
