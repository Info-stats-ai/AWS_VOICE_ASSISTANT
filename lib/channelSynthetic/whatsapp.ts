import type { WhatsappSyntheticContact } from "./types";
import { clampLimit, hashSeed, mulberry32, pick } from "./rng";

const NAMES = [
  "Priya Shah",
  "Diego Alvarez",
  "Nina Kowalski",
  "Ethan Park",
  "Zara Mensah",
  "Leo Martín",
  "Hannah Osei",
  "Noah Berg",
];

const GROUPS = [
  "Weekend crew 🎉",
  "Flat 4B",
  "Climbing WhatsApp",
  null,
  "Family chat (demo)",
  "Pickleball gang",
];
const SEEN = ["last seen today at 9:41", "online", "last seen yesterday", "last seen Fri", "typing… (demo)"];
const ABOUT = [
  "At the gym 📍",
  "Busy until Sunday",
  "✨ here for good food",
  "Default status (demo)",
  "Can’t talk — voice notes OK",
];
const HOODS = ["Williamsburg", "Silver Lake", "Fitzroy", "Leslieville", "Mission Bay", "Clerkenwell"];
const TAGS = [
  ["voice notes", "group plans", "late dinners"],
  ["street food", "concerts", "rooftops"],
  ["cycling", "coffee runs", "museums"],
  ["game night", "karaoke", "brunch"],
];

export function generateWhatsappContacts(seed: string, limit?: number | null): WhatsappSyntheticContact[] {
  const h = hashSeed(`wa:${seed}`);
  const rand = mulberry32(h);
  const n = clampLimit(limit);
  const out: WhatsappSyntheticContact[] = [];
  const used = new Set<number>();
  for (let i = 0; i < n; i++) {
    let idx = Math.floor(rand() * NAMES.length);
    while (used.has(idx)) idx = (idx + 1) % NAMES.length;
    used.add(idx);
    out.push({
      id: `wa_syn_${h}_${i}_${idx}`,
      displayName: NAMES[idx]!,
      groupChatTitle: pick(rand, GROUPS),
      lastSeenLabel: pick(rand, SEEN),
      aboutStatus: pick(rand, ABOUT),
      neighborhood: pick(rand, HOODS),
      interestTags: [...pick(rand, TAGS)],
      voiceNoteFriendly: rand() > 0.35,
      replySpeedScore: Math.round((0.42 + rand() * 0.53) * 100) / 100,
      inviteWarmthScore: Math.round((0.38 + rand() * 0.57) * 100) / 100,
      dataMode: "synthetic",
    });
  }
  return out;
}
