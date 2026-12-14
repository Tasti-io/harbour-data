import { describe, expect, it } from "vitest";
import { appPriceFor, type Cents, cents, MENU, POLICY, roundUpToEnding } from "../src/index.js";

describe("the app price policy cannot be short", () => {
  it.each([100, 2415, 2449, 2450, 2451, 2499, 2500])("rounding %i never goes down", (c) => {
    expect(roundUpToEnding(cents(c))).toBeGreaterThanOrEqual(c);
  });

  it.each([
    [2415, 2449],
    [2450, 2499],
    [2499, 2499],
    [2500, 2549],
    [100, 149],
    [2449, 2449],
    [2451, 2499],
  ])("%i rounds up to %i", (from, to) => {
    expect(roundUpToEnding(cents(from))).toBe(to);
  });

  it("every price from $0.00 to $100.00 rounds up to the nearest allowed ending", () => {
    for (let c = 0; c <= 10_000; c += 1) {
      const r = roundUpToEnding(c as Cents);
      expect(r).toBeGreaterThanOrEqual(c);
      expect(POLICY.appEndings).toContain(r % 100);
      expect(r - c).toBeLessThan(51);
    }
  });

  it("honours other endings when asked", () => {
    expect(roundUpToEnding(cents(1201), [0, 50])).toBe(1250);
    expect(roundUpToEnding(cents(1251), [50, 0])).toBe(1300);
  });

  it.each(MENU.map((m) => [m.id, m] as const))("%s: app price is at least 15%% over the till", (_id, m) => {
    expect(appPriceFor(m.posCents)).toBeGreaterThanOrEqual(m.posCents * (1 + POLICY.appMarkup));
  });

  it("till prices move in quarters", () => {
    expect(MENU.filter((m) => m.posCents % POLICY.posStepCents !== 0)).toEqual([]);
  });
});
