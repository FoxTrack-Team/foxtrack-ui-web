import { describe, expect, it } from "vitest";

import { computeNextDueDate } from "../recurrence";

describe("computeNextDueDate", () => {
  it("advances daily, weekly, monthly, and yearly from a due date", () => {
    const base = new Date(2026, 2, 10, 23, 59, 59, 999).getTime(); // Mar 10, 2026

    const daily = new Date(computeNextDueDate(base, { frequency: "daily", interval: 2 }));
    expect(daily.getFullYear()).toBe(2026);
    expect(daily.getMonth()).toBe(2);
    expect(daily.getDate()).toBe(12);

    const weekly = new Date(computeNextDueDate(base, { frequency: "weekly", interval: 1 }));
    expect(weekly.getMonth()).toBe(2);
    expect(weekly.getDate()).toBe(17);

    const monthly = new Date(computeNextDueDate(base, { frequency: "monthly", interval: 1 }));
    expect(monthly.getMonth()).toBe(3);
    expect(monthly.getDate()).toBe(10);

    const yearly = new Date(computeNextDueDate(base, { frequency: "yearly", interval: 1 }));
    expect(yearly.getFullYear()).toBe(2027);
    expect(yearly.getMonth()).toBe(2);
    expect(yearly.getDate()).toBe(10);
  });

  it("uses nowMs when currentDueDate is null", () => {
    const now = new Date(2026, 5, 1, 10, 0, 0, 0).getTime(); // Jun 1, 2026
    const next = new Date(computeNextDueDate(null, { frequency: "daily", interval: 1 }, now));
    expect(next.getFullYear()).toBe(2026);
    expect(next.getMonth()).toBe(5);
    expect(next.getDate()).toBe(2);
    expect(next.getHours()).toBe(23);
    expect(next.getMinutes()).toBe(59);
  });
});
