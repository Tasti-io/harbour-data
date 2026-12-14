/** The people, the rota and the wages. */
import { describe, expect, it } from "vitest";
import {
  DAY_KINDS,
  type DayOfWeek,
  dayKind,
  hm,
  OPEN_BY_DOW,
  person,
  ROLES,
  ROTA,
  type RoleId,
  SITES,
  STAFF,
  WAGES,
} from "../src/index.js";

const siteIds = new Set<string>(SITES.map((s) => s.id));

describe("the people", () => {
  it("every person works at a real site, and so does every extra site", () => {
    expect(STAFF.filter((s) => !siteIds.has(s.site) || (s.alsoAt ?? []).some((a) => !siteIds.has(a)))).toEqual([]);
  });

  it("every role is defined", () => {
    expect(STAFF.filter((s) => !ROLES[s.role])).toEqual([]);
  });

  it("exactly one director, and he is the owner", () => {
    expect(STAFF.filter((s) => s.kind === "director").map((s) => s.id)).toEqual(["E001"]);
    expect(person("E001")?.role).toBe("owner");
  });

  it("salaried staff are the managers, and only they", () => {
    expect(STAFF.filter((s) => s.pay === "salary").every((s) => s.role === "manager")).toBe(true);
    expect(STAFF.filter((s) => s.role === "manager").every((s) => s.pay === "salary")).toBe(true);
  });

  it.each(SITES.map((s) => [s.id] as const))("%s has a kitchen", (id) => {
    expect(STAFF.some((s) => s.site === id && ROLES[s.role].side === "boh")).toBe(true);
  });

  it("staff ids follow the site numbering", () => {
    const digit: Record<string, string> = { harbour: "1", lonsdale: "2", oakridge: "3", langley: "4" };
    for (const s of STAFF) {
      if (s.kind === "director") expect(s.id).toBe("E001");
      else expect(s.id, s.name).toMatch(new RegExp(`^E${digit[s.site]}\\d\\d$`));
    }
  });
});

describe("the rota", () => {
  it.each(SITES.flatMap((s) => DAY_KINDS.map((k) => [s.id, k] as const)))("%s has a %s rota", (id, k) => {
    expect(ROTA[id][k].length).toBeGreaterThan(0);
  });

  const lines = SITES.flatMap((s) => DAY_KINDS.flatMap((k) => ROTA[s.id][k].map((line) => ({ site: s.id, k, line }))));

  it("every rota role is a defined role with a wage", () => {
    expect(lines.filter(({ line: [r] }) => !ROLES[r] || !(WAGES[r as Exclude<RoleId, "owner">] > 0))).toEqual([]);
  });

  it("every shift starts before it ends, on the clock, for a whole number of people", () => {
    for (const {
      line: [, start, end, count],
    } of lines) {
      expect(Number.isInteger(start) && Number.isInteger(end)).toBe(true);
      expect(start).toBeGreaterThanOrEqual(0);
      expect(end).toBeGreaterThan(start);
      expect(end).toBeLessThanOrEqual(hm(24));
      expect(Number.isInteger(count) && count > 0).toBe(true);
    }
  });

  // A rota may ask for more people than a site employs. That is deliberate: demo-tips
  // fills one shift per person per day and leaves the rest unfilled, "as real rotas
  // do", and the Tomorrow tab names those slots instead of inventing staff for them.
  // What must hold is weaker: every role a site's rota calls for is a role somebody
  // at that site actually does, so no slot is unfillable by definition.
  it("every rota role is one somebody at that site does", () => {
    const unfillable = lines.filter(
      ({ site, line: [r] }) => !STAFF.some((s) => s.role === r && (s.site === site || (s.alsoAt ?? []).includes(site))),
    );
    expect(unfillable).toEqual([]);
  });

  it("no wage is below the BC minimum of $18.25", () => {
    expect(Object.values(WAGES).every((c) => c >= 1825)).toBe(true);
  });

  it("seven days of opening hours, each opening before it closes", () => {
    expect(OPEN_BY_DOW).toHaveLength(7);
    expect(OPEN_BY_DOW.every(([a, b]) => b > a)).toBe(true);
  });

  it.each([
    [0, "sun"],
    [1, "wk"],
    [2, "wk"],
    [3, "wk"],
    [4, "wk"],
    [5, "fri"],
    [6, "sat"],
  ] as const)("weekday %i runs the %s rota", (dow, kind) => {
    expect(dayKind(dow as DayOfWeek)).toBe(kind);
  });

  it("hm turns a clock time into minutes after midnight", () => {
    expect(hm(0)).toBe(0);
    expect(hm(17, 30)).toBe(1050);
    expect(OPEN_BY_DOW[5]).toEqual([hm(7), hm(21)]);
  });
});
