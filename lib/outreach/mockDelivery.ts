import { nanoid } from "nanoid";
import type { MockDeliveryResult, OutreachChannel } from "@/lib/outreach/types";

/** Simulated send — never touches real providers. */
export function simulateOutreachSend(params: {
  channel: OutreachChannel;
  recipientLabel: string;
}): MockDeliveryResult {
  return {
    deliveryId: `mock_${nanoid(10)}`,
    channel: params.channel,
    status: Math.random() > 0.08 ? "delivered" : "queued",
    simulatedLatencyMs: 120 + Math.floor(Math.random() * 400),
    usedLiveProvider: false,
  };
}
