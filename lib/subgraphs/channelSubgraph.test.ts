import { describe, it, expect } from "vitest";
import { executeChannelSubgraph } from "./channelSubgraph";

describe("channelSubgraph GraphQL", () => {
  it("exposes _service.sdl for federation publish", async () => {
    const r = await executeChannelSubgraph(
      "facebook",
      `{ _service { sdl } }`,
    );
    expect(r.errors).toBeUndefined();
    const sdl = (r.data as { _service?: { sdl?: string } })?._service?.sdl;
    expect(sdl).toContain("facebookSyntheticProfiles");
    expect(sdl).toContain("FacebookSyntheticProfile");
  });

  it("resolves facebookSyntheticProfiles", async () => {
    const r = await executeChannelSubgraph(
      "facebook",
      `query Q($s: String, $l: Int) {
        facebookSyntheticProfiles(seed: $s, limit: $l) {
          id displayName dataMode replySpeedScore
        }
      }`,
      { s: "t1", l: 2 },
      "Q",
    );
    expect(r.errors).toBeUndefined();
    const rows = (r.data as { facebookSyntheticProfiles?: { id: string }[] })
      ?.facebookSyntheticProfiles;
    expect(rows).toHaveLength(2);
    expect(rows?.[0]?.id).toMatch(/^fb_syn_/);
  });

  it("resolves whatsappSyntheticContacts", async () => {
    const r = await executeChannelSubgraph(
      "whatsapp",
      `query { whatsappSyntheticContacts(seed: "x", limit: 1) { voiceNoteFriendly } }`,
    );
    expect(r.errors).toBeUndefined();
  });

  it("resolves smsSyntheticContacts", async () => {
    const r = await executeChannelSubgraph(
      "sms",
      `query { smsSyntheticContacts(seed: "y", limit: 1) { maskedPhoneHint smsOptInSynthetic } }`,
    );
    expect(r.errors).toBeUndefined();
    const row = (r.data as { smsSyntheticContacts?: { maskedPhoneHint: string }[] })
      ?.smsSyntheticContacts?.[0];
    expect(row?.maskedPhoneHint).toContain("***");
  });
});
