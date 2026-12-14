/**
 * Drift guard. Demos quote these numbers to the cent, so a change to any value has
 * to be deliberate: it fails here first, and whoever makes it updates the snapshot
 * in the same commit, where a reviewer sees the exact numbers that moved.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import * as harbour from "../src/index.js";
import { cents } from "../src/index.js";

/** The data the v1 JavaScript exported, in the order it was fingerprinted. */
const V1_DATA = [
  "CATEGORIES",
  "CHANNELS",
  "CHANNEL_SHARE",
  "GROUP",
  "INGREDIENTS",
  "LEGAL_NAME",
  "MENU",
  "OPEN_BY_DOW",
  "POLICY",
  "ROLES",
  "ROTA",
  "SITES",
  "STAFF",
  "SUPPLIERS",
  "WAGES",
] as const;

function dataset() {
  const out: Record<string, unknown> = {};
  for (const k of V1_DATA) out[k] = harbour[k];
  out.__listings = harbour.listings();
  out.__appPrices = harbour.MENU.map((m) => [m.id, harbour.appPriceFor(m.posCents)]);
  out.__dayKinds = ([0, 1, 2, 3, 4, 5, 6] as const).map(harbour.dayKind);
  out.__round = [100, 2415, 2449, 2450, 2451, 2499, 2500].map((c) => harbour.roundUpToEnding(cents(c)));
  return out;
}

describe("the numbers", () => {
  it("are byte-for-byte the numbers v1 published (JavaScript, commit 052138a)", () => {
    // SHA-256 of JSON.stringify(dataset()) taken from the v1 JavaScript before the
    // TypeScript port. If this fails and the change is intended, it is no longer
    // the v1 dataset: update the hash and say so in the commit message.
    const hash = createHash("sha256").update(JSON.stringify(dataset())).digest("hex");
    expect(hash).toBe("5a266f6c607d03d0de6894afac9120d4cef0a931992ceea3d4db52365fa3d9ff");
  });

  it("match the reviewed snapshot", () => {
    expect(dataset()).toMatchSnapshot();
  });
});
