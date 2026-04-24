import { describe, it, expect } from "vitest";
import { generateSyntheticSocialRoster } from "./generate";

describe("syntheticSocial", () => {
  it("generates ranked channels and synthetic-only provenance", () => {
    const rows = generateSyntheticSocialRoster("seed-a", 3);
    expect(rows).toHaveLength(3);
    rows.forEach((p) => {
      expect(p.provenance).toBe("synthetic");
      expect(p.channelRank.length).toBe(3);
      expect(p.instagram?.handle).toMatch(/^@/);
      expect(p.outreachEvents.every((e) => e.mock)).toBe(true);
    });
  });
});
