import type { OutreachChannel, ParsedHangoutIntent } from "./types";

const ACTIVITY_LEXICON: { re: RegExp; tag: string }[] = [
  { re: /\bcoffee\b|\bespresso\b|\bcafe\b/i, tag: "coffee" },
  { re: /\bdinner\b|\brestaurant\b|\beat out\b/i, tag: "dinner" },
  { re: /\blunch\b|\bbrunch\b/i, tag: "lunch" },
  { re: /\bhike\b|\bwalk\b|\boutdoor\b/i, tag: "outdoors" },
  { re: /\bbookstore\b|\bbooks\b/i, tag: "bookstores" },
  { re: /\bdrinks\b|\bbar\b|\brewery\b/i, tag: "drinks" },
  { re: /\bmovie\b|\bcinema\b/i, tag: "movies" },
  { re: /\bclimb\b|\bgym\b/i, tag: "fitness" },
];

const CHANNEL_LEXICON: { re: RegExp; ch: OutreachChannel }[] = [
  { re: /\bwhatsapp\b|\bwa\b/i, ch: "whatsapp" },
  { re: /\binstagram\b|\big\b|\bdm\b/i, ch: "instagram" },
  { re: /\bsms\b|\btext\b/i, ch: "sms" },
];

export function parseHangoutIntent(transcript: string): ParsedHangoutIntent {
  const t = transcript.trim();
  const activities: string[] = [];
  for (const { re, tag } of ACTIVITY_LEXICON) {
    if (re.test(t) && !activities.includes(tag)) activities.push(tag);
  }
  if (activities.length === 0) activities.push("hangout");

  const wantsNow =
    /\bright now\b|\bnow\b|\bavailable now\b|\bfree now\b|\basap\b|\bimmediately\b/i.test(
      t,
    );
  const wantsEvening =
    /\btonight\b|\bevening\b|\bafter work\b|\b6:30\b|\b7\b|\b8\b/i.test(t) && !wantsNow;
  const wantsWeekend =
    /\bweekend\b|\bsaturday\b|\bsunday\b|\btomorrow\b/i.test(t) ||
    (!wantsNow && !wantsEvening);

  const channelHints: OutreachChannel[] = [];
  for (const { re, ch } of CHANNEL_LEXICON) {
    if (re.test(t) && !channelHints.includes(ch)) channelHints.push(ch);
  }

  const locationHint = /\bnear me\b|\baround me\b|\bclose\b/i.test(t)
    ? "near_me"
    : "unspecified";

  return {
    activities,
    wantsNow,
    wantsEvening,
    wantsWeekend,
    channelHints,
    locationHint,
  };
}
