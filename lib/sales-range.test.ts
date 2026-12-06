import { describe, expect, it } from "vitest";
import { getSalesRange } from "@/lib/sales-range";

describe("getSalesRange", () => {
  const ref = new Date("2026-12-06T14:30:00.000Z");

  it("returns valid ISO datetime strings with to > from for all periods", () => {
    for (const period of ["day", "yesterday", "week", "month"] as const) {
      const { from, to } = getSalesRange(period, ref);
      const fromDate = new Date(from);
      const toDate = new Date(to);

      expect(Number.isNaN(fromDate.valueOf())).toBe(false);
      expect(Number.isNaN(toDate.valueOf())).toBe(false);
      expect(toDate.valueOf()).toBeGreaterThan(fromDate.valueOf());
      expect(from).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
      expect(to).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    }
  });

  it("spans 24h for day and yesterday, and 7 days for week", () => {
    const day = getSalesRange("day", ref);
    const yesterday = getSalesRange("yesterday", ref);
    const week = getSalesRange("week", ref);
    const month = getSalesRange("month", ref);

    const dayMs = +new Date(day.to) - +new Date(day.from);
    const yestMs = +new Date(yesterday.to) - +new Date(yesterday.from);
    const weekMs = +new Date(week.to) - +new Date(week.from);

    expect(dayMs).toBe(24 * 60 * 60 * 1000);
    expect(yestMs).toBe(24 * 60 * 60 * 1000);
    expect(yesterday.to).toBe(day.from);
    expect(weekMs).toBe(7 * 24 * 60 * 60 * 1000);
    expect(+new Date(month.from)).toBeLessThanOrEqual(+new Date(day.from));
  });
});
