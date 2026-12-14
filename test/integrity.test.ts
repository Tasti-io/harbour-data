/** The dataset agrees with itself: every reference resolves, every id is unique, every amount is whole cents. */
import { describe, expect, it } from "vitest";
import * as harbour from "../src/index.js";
import {
  CATEGORIES,
  CHANNEL_SHARE,
  CHANNELS,
  INGREDIENTS,
  ingredient,
  listings,
  MENU,
  menuItem,
  person,
  recipeLines,
  SITES,
  STAFF,
  SUPPLIERS,
  site,
  WAGES,
} from "../src/index.js";
import { centsFields, foodCost } from "./helpers.js";

const unique = (ids: readonly string[]) => new Set(ids).size === ids.length;

describe("ids", () => {
  it.each([
    ["sites", SITES.map((x) => x.id)],
    ["suppliers", SUPPLIERS.map((x) => x.id)],
    ["ingredients", INGREDIENTS.map((x) => x.id)],
    ["menu items", MENU.map((x) => x.id)],
    ["channels", CHANNELS.map((x) => x.id)],
    ["staff", STAFF.map((x) => x.id)],
  ])("%s are unique", (_name, ids) => {
    expect(unique(ids)).toBe(true);
  });

  it("lookups find what exists and return null for what does not", () => {
    expect(menuItem("latte")?.name).toBe("Latte");
    expect(ingredient("butter")?.base).toBe("kg");
    expect(person("E001")?.name).toBe("Daniel Okafor");
    expect(site("oakridge")?.onApps).toBe(false);
    for (const lookup of [menuItem, ingredient, person, site]) expect(lookup("nope")).toBeNull();
  });
});

describe("references", () => {
  it.each(MENU.map((m) => [m.id, m] as const))("%s: every recipe ingredient and pack item exists", (_id, m) => {
    expect(recipeLines(m).length).toBeGreaterThan(0);
    for (const [id, q] of recipeLines(m)) {
      expect(ingredient(id), id).not.toBeNull();
      expect(q).toBeGreaterThan(0);
    }
    for (const id of m.pack) expect(ingredient(id), id).not.toBeNull();
  });

  it("every ingredient comes from a known supplier", () => {
    expect(INGREDIENTS.filter((i) => !SUPPLIERS.some((s) => s.id === i.supplier))).toEqual([]);
  });

  it("every menu item is in a known category, and every category has items", () => {
    expect(MENU.every((m) => CATEGORIES.includes(m.category))).toBe(true);
    expect(CATEGORIES.every((c) => MENU.some((m) => m.category === c))).toBe(true);
  });

  it("every ingredient is used by some menu item", () => {
    const used = new Set(MENU.flatMap((m) => [...recipeLines(m).map(([id]) => id), ...m.pack]));
    expect(INGREDIENTS.filter((i) => !used.has(i.id)).map((i) => i.id)).toEqual([]);
  });

  it("channel shares cover the till and the apps and add up to 1", () => {
    const sum = Object.values(CHANNEL_SHARE).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 10);
    expect(Object.keys(CHANNEL_SHARE).sort()).toEqual(
      CHANNELS.filter((c) => c.takesOrders)
        .map((c) => c.id)
        .sort(),
    );
  });

  it("only the apps charge commission; the till charges card fees; the website takes no orders", () => {
    for (const c of CHANNELS) {
      if (c.kind === "app") expect(c.feeLabel).toBe("commission");
      if (c.kind === "pos") expect(c.feeLabel).toBe("card fees");
      if (c.kind === "display") expect([c.takesOrders, c.feeRate]).toEqual([false, 0]);
    }
  });
});

describe("money", () => {
  const all = centsFields({ ...harbour, listings: listings() });

  it("finds the money it should be checking", () => {
    expect(all.length).toBeGreaterThan(MENU.length * 2 + INGREDIENTS.length);
  });

  it("every cents field is a non-negative safe integer", () => {
    expect(all.filter(([, v]) => !(Number.isSafeInteger(v) && (v as number) >= 0))).toEqual([]);
  });

  it("every menu item has a till price", () => {
    expect(MENU.filter((m) => !(m.posCents > 0))).toEqual([]);
  });

  it("every wage is whole cents", () => {
    expect(Object.values(WAGES).every(Number.isSafeInteger)).toBe(true);
  });

  it("cents() refuses floats and dollars-with-decimals", () => {
    expect(() => harbour.cents(21.5)).toThrow(RangeError);
    expect(() => harbour.cents(Number.NaN)).toThrow(RangeError);
    expect(harbour.cents(2100)).toBe(2100);
  });

  it.each(MENU.map((m) => [m.id, m] as const))("%s: food cost sits between 12%% and 35%% of the till", (_id, m) => {
    const pct = foodCost(m) / m.posCents;
    expect(pct).toBeGreaterThan(0.12);
    expect(pct).toBeLessThan(0.35);
  });

  it("weekly volumes are positive whole serves", () => {
    expect(MENU.every((m) => Number.isSafeInteger(m.weekly) && m.weekly > 0)).toBe(true);
  });
});
