import { describe, expect, it } from "vitest";
import { runFriendRecommendations } from "./engine";

describe("runFriendRecommendations", () => {
  it("returns ranked synthetic friends for a coffee + now style prompt", async () => {
    const r = await runFriendRecommendations({
      ownerUserId: "u_omkar",
      transcript: "Who is free for coffee right now?",
      timeZone: "America/Los_Angeles",
      languageCode: "en",
      blendImported: false,
      contactCount: 4,
    });
    expect(r.ok).toBe(true);
    expect(r.recommendations.length).toBeGreaterThan(0);
    expect(r.spoken.length).toBeGreaterThan(10);
    expect(r.screen.length).toBeGreaterThan(20);
    expect(r.metadata.intent.activities).toContain("coffee");
    expect(r.metadata.intent.wantsNow).toBe(true);
  });
});
