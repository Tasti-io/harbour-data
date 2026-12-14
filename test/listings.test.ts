/** The drift planted in the channel listings is there, and nothing else is off policy. */
import { describe, expect, it } from "vitest";
import {
  appPriceFor,
  CHANNELS,
  type ChannelId,
  cents,
  type Listing,
  listings,
  MENU,
  menuItem,
  policyPriceFor,
} from "../src/index.js";

const L = listings();
const on = (ch: ChannelId, id: string): Listing | undefined => L[ch].find((l) => l.itemId === id);
const till = (id: string) => {
  const m = menuItem(id);
  if (!m) throw new Error(id);
  return m;
};

describe("the planted drift is there", () => {
  it.each(["half-chicken", "salmon-plate", "burger"])("Uber Eats has %s at its pre-August price", (id) => {
    expect(on("ubereats", id)?.cents).toBeLessThan(appPriceFor(till(id).posCents));
  });

  it("DoorDash avocado toast has no markup", () => {
    expect(on("doordash", "avocado-toast")?.cents).toBe(1650);
  });

  it("Skip margherita is $2 over policy", () => {
    expect(on("skip", "margherita")?.cents).toBe(appPriceFor(cents(2100)) + 200);
  });

  it("Skip does not list the tofu bowl", () => {
    expect(on("skip", "tofu-bowl")).toBeUndefined();
  });

  it("two mappings wait for a person", () => {
    const suggested = Object.values(L)
      .flat()
      .filter((l) => l.mapping === "suggested");
    expect(suggested.map((l) => l.externalId)).toEqual(["UB-pain-au-chocolat", "SK-avocado-toast"]);
  });

  it("the website latte is stale", () => {
    expect(on("website", "latte")?.cents).toBe(550);
  });
});

describe("and nothing else is off policy", () => {
  const planted = [
    "ubereats:half-chicken",
    "ubereats:salmon-plate",
    "ubereats:burger",
    "doordash:avocado-toast",
    "skip:margherita",
    "website:latte",
  ];

  it("exactly the planted listings differ from the group's own rule", () => {
    const off = CHANNELS.flatMap((c) =>
      L[c.id].filter((l) => l.cents !== policyPriceFor(c, till(l.itemId))).map((l) => `${c.id}:${l.itemId}`),
    );
    expect(off.sort()).toEqual([...planted].sort());
  });

  it("the till and the website carry the whole menu; the apps leave out what does not travel", () => {
    expect(L.square.length).toBe(MENU.length);
    expect(L.website.length).toBe(MENU.length);
    for (const app of ["doordash", "ubereats", "skip"] as const) {
      expect(L[app].some((l) => till(l.itemId).roomOnly)).toBe(false);
    }
    expect(L.skip.some((l) => till(l.itemId).category === "Coffee")).toBe(false);
    expect(L.doordash.some((l) => l.itemId === "americano")).toBe(false);
  });

  it("every listing points at a real menu item and has a unique external id", () => {
    const all = Object.values(L).flat();
    expect(all.every((l) => menuItem(l.itemId))).toBe(true);
    expect(new Set(all.map((l) => l.externalId)).size).toBe(all.length);
  });

  it("returns a fresh copy every call", () => {
    const a = listings();
    a.square.length = 0;
    expect(listings().square.length).toBe(MENU.length);
  });
});
