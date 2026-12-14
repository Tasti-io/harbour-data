/**
 * The whole reason for one dataset is that a visitor who opens two demos sees one
 * business. So the checks that matter most are the ones against what is already
 * published: the prices on the Avo venue page, the invoice reader's sample invoice,
 * the delivery reconciliation's commission rates and the morning sheet's rooms.
 */
import { describe, expect, it } from "vitest";
import { GROUP, ingredient, LEGAL_NAME, menuItem, SITES } from "../src/index.js";
import { channel } from "./helpers.js";

describe("it agrees with the live demos", () => {
  it.each([
    ["margherita", 2100],
    ["half-chicken", 2650],
    ["avocado-toast", 1650],
    ["latte", 575],
  ])("Avo venue page: %s is %i cents", (id, c) => {
    expect(menuItem(id)?.posCents).toBe(c);
  });

  it.each([
    ["mozzarella", 945],
    ["flour", 190],
    ["chicken-thigh", 1340],
    ["butter", 1216],
    ["canola", 218],
    ["tomato", 307],
    ["avocado", 131],
    ["salmon", 2450],
  ])("invoice reader sample PF-204417: %s is %i cents", (id, c) => {
    expect(ingredient(id)?.cents).toBe(c);
    expect(ingredient(id)?.supplier).toBe("pacific");
  });

  it.each([
    ["doordash", 0.25],
    ["ubereats", 0.3],
    ["skip", 0.2],
  ] as const)("delivery reconciliation: %s takes %f", (id, rate) => {
    expect(channel(id).feeRate).toBe(rate);
  });

  it("the morning sheet's four rooms, in order", () => {
    expect(SITES.map((s) => s.name)).toEqual(["Harbour Street", "Lonsdale", "Oakridge food hall", "Langley"]);
  });

  it("the group is Harbour & Co, a corporation", () => {
    expect(GROUP.name).toBe("Harbour & Co");
    expect(LEGAL_NAME).toBe("Harbour & Co Hospitality Ltd.");
  });
});
