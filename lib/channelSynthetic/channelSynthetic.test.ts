import { describe, it, expect } from "vitest";
import { generateFacebookProfiles } from "./facebook";
import { generateWhatsappContacts } from "./whatsapp";
import { generateSmsContacts } from "./sms";
import { clampLimit } from "./rng";

describe("channelSynthetic", () => {
  it("clampLimit bounds", () => {
    expect(clampLimit(undefined)).toBe(6);
    expect(clampLimit(0)).toBe(1);
    expect(clampLimit(100)).toBe(20);
  });

  it("Facebook: deterministic count and stable ids length for same seed", () => {
    const a = generateFacebookProfiles("demo-seed", 4);
    const b = generateFacebookProfiles("demo-seed", 4);
    expect(a).toHaveLength(4);
    expect(b).toHaveLength(4);
    expect(a.map((x) => x.displayName)).toEqual(b.map((x) => x.displayName));
    expect(a[0]!.dataMode).toBe("synthetic");
    expect(a.map((x) => x.id)).toEqual(b.map((x) => x.id));
    a.forEach((p) => {
      expect(p.replySpeedScore).toBeGreaterThanOrEqual(0);
      expect(p.replySpeedScore).toBeLessThanOrEqual(1);
      expect(p.inviteWarmthScore).toBeGreaterThanOrEqual(0);
      expect(p.inviteWarmthScore).toBeLessThanOrEqual(1);
      expect(p.id).toMatch(/^fb_syn_/);
    });
  });

  it("WhatsApp: different seed → different roster order likely", () => {
    const x = generateWhatsappContacts("alpha", 3);
    const y = generateWhatsappContacts("beta", 3);
    expect(x[0]!.displayName).not.toEqual(y[0]!.displayName);
    expect(x[0]!.dataMode).toBe("synthetic");
  });

  it("SMS: masked hints never look like full numbers", () => {
    const rows = generateSmsContacts("sms1", 5);
    rows.forEach((r) => {
      expect(r.maskedPhoneHint).toContain("***");
      expect(r.smsOptInSynthetic).toBe(true);
    });
  });
});
