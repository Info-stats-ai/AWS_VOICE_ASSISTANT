import { NextRequest, NextResponse } from "next/server";
import { db, getUser } from "@/lib/db";
import { appendAudit } from "@/lib/audit";
import { isAllowed, allowedTools } from "@/lib/policy";
import {
  optIn,
  optOut,
  setWindows,
  getAvailability,
} from "@/lib/availability";
import type { AvailabilityWindow } from "@/lib/availability";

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

  if (!isAllowed(user.role, "availability.query")) {
    return NextResponse.json(
      { ok: false, error: `role '${user.role}' not allowed to use 'availability.query'` },
      { status: 403 },
    );
  }

  const windows = getAvailability(user.id, user.id);

  // Check opt-in status
  const settings = db()
    .prepare(`SELECT opted_in FROM availability_settings WHERE user_id = ?`)
    .get(user.id) as { opted_in: number } | undefined;

  return NextResponse.json({
    ok: true,
    settings: {
      userId: user.id,
      optedIn: settings?.opted_in === 1,
      windows,
    },
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    userId?: string;
    optedIn?: boolean;
    windows?: Omit<AvailabilityWindow, "id" | "userId">[];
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

  if (!isAllowed(user.role, "availability.manage")) {
    return NextResponse.json(
      { ok: false, error: `role '${user.role}' not allowed to use 'availability.manage'` },
      { status: 403 },
    );
  }

  try {
    if (body.optedIn === true) {
      optIn(user.id);
      if (body.windows && body.windows.length > 0) {
        setWindows(user.id, body.windows);
      }
    } else if (body.optedIn === false) {
      optOut(user.id);
    }

    // Return current state
    const windows = getAvailability(user.id, user.id);
    const settings = db()
      .prepare(`SELECT opted_in FROM availability_settings WHERE user_id = ?`)
      .get(user.id) as { opted_in: number } | undefined;

    return NextResponse.json({
      ok: true,
      settings: {
        userId: user.id,
        optedIn: settings?.opted_in === 1,
        windows,
      },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "failed to update availability";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 400 },
    );
  }
}
