/** Synthetic-only payloads for Cosmo channel subgraphs (not real social data). */

export type SyntheticDataMode = "synthetic";

export type FacebookSyntheticProfile = {
  id: string;
  displayName: string;
  relationshipLabel: string;
  messengerThreadSnippet: string;
  lastActiveLabel: string;
  neighborhood: string;
  interestTags: string[];
  weekendVibe: string;
  replySpeedScore: number;
  inviteWarmthScore: number;
  dataMode: SyntheticDataMode;
};

export type WhatsappSyntheticContact = {
  id: string;
  displayName: string;
  groupChatTitle: string | null;
  lastSeenLabel: string;
  aboutStatus: string;
  neighborhood: string;
  interestTags: string[];
  voiceNoteFriendly: boolean;
  replySpeedScore: number;
  inviteWarmthScore: number;
  dataMode: SyntheticDataMode;
};

export type SmsSyntheticContact = {
  id: string;
  displayName: string;
  maskedPhoneHint: string;
  carrierRegionGuess: string;
  smsOptInSynthetic: boolean;
  lastTextRecency: string;
  neighborhood: string;
  replySpeedScore: number;
  inviteWarmthScore: number;
  dataMode: SyntheticDataMode;
};
