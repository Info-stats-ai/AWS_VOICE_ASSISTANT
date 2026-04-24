import type { FacebookSyntheticProfile } from "./types";
import { clampLimit, hashSeed, mulberry32, pick } from "./rng";

const NAMES = [
  "Alex Rivera",
  "Jordan Kim",
  "Sam Okonkwo",
  "Riley Chen",
  "Morgan Patel",
  "Casey Nguyen",
  "Jamie Brooks",
  "Taylor Singh",
];

const RELS = ["Close friend", "Messenger-only friend", "College group", "Run club DM", "Cousin"];
const SNIPPETS = [
  "Re: weekend — still free Sunday?",
  "Liked your story — want to grab coffee?",
  "Thread: birthday dinner planning",
  "You: sounds fun / Them: let me check calendar",
  "Shared an event · Opened 2h ago",
];
const ACTIVE = ["Active now", "Active 12m ago", "Saw message today", "Usually replies evenings", "Quiet mode (demo)"];
const HOODS = ["Mission", "SoMa", "Noe Valley", "Brooklyn", "Austin east", "Capitol Hill"];
const TAGS = [
  ["brunch", "live music", "art walks"],
  ["pickup soccer", "coffee", "film"],
  ["hiking", "dog parks", "bakeries"],
  ["board games", "breweries", "trivia"],
];
const VIBES = [
  "Low-key mornings, social afternoons",
  "Late riser, night owl hangs",
  "Family-friendly weekends",
  "Spontaneous day trips",
];

export function generateFacebookProfiles(seed: string, limit?: number | null): FacebookSyntheticProfile[] {
  const h = hashSeed(`fb:${seed}`);
  const rand = mulberry32(h);
  const n = clampLimit(limit);
  const out: FacebookSyntheticProfile[] = [];
  const used = new Set<number>();
  for (let i = 0; i < n; i++) {
    let idx = Math.floor(rand() * NAMES.length);
    while (used.has(idx)) idx = (idx + 1) % NAMES.length;
    used.add(idx);
    out.push({
      id: `fb_syn_${h}_${i}_${idx}`,
      displayName: NAMES[idx]!,
      relationshipLabel: pick(rand, RELS),
      messengerThreadSnippet: pick(rand, SNIPPETS),
      lastActiveLabel: pick(rand, ACTIVE),
      neighborhood: pick(rand, HOODS),
      interestTags: [...pick(rand, TAGS)],
      weekendVibe: pick(rand, VIBES),
      replySpeedScore: Math.round((0.4 + rand() * 0.55) * 100) / 100,
      inviteWarmthScore: Math.round((0.35 + rand() * 0.6) * 100) / 100,
      dataMode: "synthetic",
    });
  }
  return out;
}
