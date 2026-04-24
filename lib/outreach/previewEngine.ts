import { getContact } from "@/lib/contacts";
import type { Contact } from "@/lib/contacts";
import { generateSyntheticContacts } from "@/lib/syntheticContacts";
import type {
  OutreachChannel,
  OutreachMessagePreview,
  OutreachPreviewPayload,
  OutreachPreviewResult,
  SyntheticContact,
} from "@/lib/outreach/types";
import type { DualAssistantResponse } from "@/lib/voiceContract";
import { refineSpokenLine } from "@/lib/outreach/bedrockRefine";

const DISCLAIMERS: Record<OutreachChannel, string> = {
  whatsapp:
    "Demo preview only. WhatsApp Business / Cloud API not connected.",
  instagram:
    "Demo preview only. Instagram Messaging API not connected.",
  sms: "Demo preview only. SMS provider (e.g. Twilio) not connected.",
};

function templateBody(
  channel: OutreachChannel,
  name: string,
  planTitle: string,
): string {
  const first = name.split(" ")[0] ?? name;
  switch (channel) {
    case "whatsapp":
      return `Hey ${first}! Plans shifted — want to join for "${planTitle}" this weekend? Reply yes and I’ll share details.`;
    case "instagram":
      return `hi ${first.toLowerCase()} 👋 wild idea — "${planTitle}" this weekend if you’re around? no pressure`;
    case "sms":
      return `${first}, weekend invite: ${planTitle}. Reply YES to get a time block.`;
    default:
      return `Invite: ${planTitle}`;
  }
}

function buildPreviewsForPerson(
  name: string,
  channels: Record<OutreachChannel, boolean>,
  planTitle: string,
): OutreachMessagePreview[] {
  const out: OutreachMessagePreview[] = [];
  for (const ch of ["whatsapp", "instagram", "sms"] as OutreachChannel[]) {
    if (!channels[ch]) continue;
    out.push({
      channel: ch,
      body: templateBody(ch, name, planTitle),
      disclaimer: DISCLAIMERS[ch],
    });
  }
  return out;
}

export async function buildOutreachPreview(params: {
  userId: string;
  payload: OutreachPreviewPayload;
  languageCode?: string;
}): Promise<OutreachPreviewResult> {
  const planTitle = params.payload.planTitle?.trim() || "Weekend catch-up";
  const planDescription =
    params.payload.planDescription?.trim() ||
    "Low-key plan recovery — food, walk, or something easy.";

  const synthetic = generateSyntheticContacts(params.userId, 6);
  let real: Contact[] = [];
  if (params.payload.useRealContacts && params.payload.contactIds?.length) {
    real = params.payload.contactIds
      .map((id) => getContact(params.userId, id))
      .filter((c): c is Contact => c != null);
  }

  const channelPreviews: OutreachMessagePreview[] = [];
  const seen = new Set<string>();

  for (const s of synthetic.slice(0, 4)) {
    const mask = s.channels as Record<OutreachChannel, boolean>;
    for (const p of buildPreviewsForPerson(s.displayName, mask, planTitle)) {
      const k = `${p.channel}:${s.displayName}`;
      if (seen.has(k)) continue;
      seen.add(k);
      channelPreviews.push(p);
    }
  }

  for (const c of real) {
    const mask: Record<OutreachChannel, boolean> = {
      whatsapp: !!c.phone,
      instagram: !!c.email,
      sms: !!c.phone,
    };
    if (!mask.whatsapp && !mask.instagram && !mask.sms) continue;
    for (const p of buildPreviewsForPerson(c.displayName, mask, planTitle)) {
      const k = `${p.channel}:${c.displayName}`;
      if (seen.has(k)) continue;
      seen.add(k);
      channelPreviews.push(p);
    }
  }

  const highlights = [
    `${channelPreviews.length} preview(s) across WhatsApp, Instagram, and SMS (demo).`,
    planDescription,
    ...synthetic.slice(0, 2).map(
      (s) =>
        `${s.displayName}: ${s.weekendPreference} · responsiveness ${Math.round(s.responsiveness * 100)}%`,
    ),
  ];

  const screen =
    `## Outreach preview (demo)\n\n` +
    `**Plan:** ${planTitle}\n\n` +
    channelPreviews
      .map(
        (p) =>
          `### ${p.channel.toUpperCase()}\n${p.body}\n\n_${p.disclaimer}_\n`,
      )
      .join("\n");

  let spoken = `Here are ${channelPreviews.length} draft messages for ${planTitle}. Nothing has been sent; this is demo mode.`;

  spoken = await refineSpokenLine({
    baseSpoken: spoken,
    screenSummary: planTitle,
    languageCode: params.languageCode ?? "en",
  });

  const dual: DualAssistantResponse = {
    spoken,
    screen,
    highlights,
    actions: [
      {
        id: "confirm_synthetic",
        label: "Simulate send (demo)",
        kind: "confirm_send",
        payload: { mode: "synthetic" },
      },
      { id: "switch_channel", label: "Change channel mix", kind: "select_channel" },
    ],
    dataMode: "synthetic",
  };

  return {
    ...dual,
    channelPreviews,
    syntheticContactsUsed: synthetic,
    realContactsUsed: real.length,
  };
}
