import type { SmsSyntheticContact } from "./types";
import { clampLimit, hashSeed, mulberry32, pick } from "./rng";

const NAMES = [
  "Chris Dale",
  "Avery Fox",
  "Quinn Morales",
  "Reese Adler",
  "Skyler Wu",
  "Blair Tate",
  "Rowan Iyer",
  "Emerson Cole",
];

const MASKS = ["***-***-1021", "***-***-8844", "***-***-3302", "***-***-7719", "***-***-0093"];
const REGIONS = ["Bay Area MVNO", "PNW regional", "Northeast prepaid", "Southern corridor", "UK +44 (demo)"];
const RECENCY = ["Texted this week (demo)", "Quiet 2+ weeks", "Replied yesterday", "Thread dormant", "Quick RSVP style"];

const HOODS = ["Outer sunset", "Ballard", "Trinity-Bellwoods", "South Congress", "Wicker Park"];

export function generateSmsContacts(seed: string, limit?: number | null): SmsSyntheticContact[] {
  const h = hashSeed(`sms:${seed}`);
  const rand = mulberry32(h);
  const n = clampLimit(limit);
  const out: SmsSyntheticContact[] = [];
  const used = new Set<number>();
  for (let i = 0; i < n; i++) {
    let idx = Math.floor(rand() * NAMES.length);
    while (used.has(idx)) idx = (idx + 1) % NAMES.length;
    used.add(idx);
    out.push({
      id: `sms_syn_${h}_${i}_${idx}`,
      displayName: NAMES[idx]!,
      maskedPhoneHint: pick(rand, MASKS),
      carrierRegionGuess: pick(rand, REGIONS),
      smsOptInSynthetic: true,
      lastTextRecency: pick(rand, RECENCY),
      neighborhood: pick(rand, HOODS),
      replySpeedScore: Math.round((0.35 + rand() * 0.58) * 100) / 100,
      inviteWarmthScore: Math.round((0.3 + rand() * 0.62) * 100) / 100,
      dataMode: "synthetic",
    });
  }
  return out;
}
