import { describe, expect, it } from "vitest";
import { buildContactCalendarRoster } from "./calendarRoster";

describe("buildContactCalendarRoster", () => {
  it("returns synthetic rows for a known user with date window", () => {
    const { from, to, rows } = buildContactCalendarRoster({
      ownerUserId: "u_omkar",
      timeZone: "America/Los_Angeles",
      syntheticCount: 5,
      maxRows: 12,
    });
    expect(from.length).toBe(10);
    expect(to.length).toBe(10);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]!.availabilityLine.length).toBeGreaterThan(10);
    expect(rows.every((r) => r.channelSummary.length > 0)).toBe(true);
  });
});
