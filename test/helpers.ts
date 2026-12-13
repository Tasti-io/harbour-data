import { CHANNELS, type Channel, type ChannelId, ingredient, type MenuItem, recipeLines } from "../src/index.js";

/** A channel by id, failing the test loudly if it does not exist. */
export function channel(id: ChannelId): Channel {
  const c = CHANNELS.find((x) => x.id === id);
  if (!c) throw new Error(`no channel ${id}`);
  return c;
}

/** Food cost of one serve in (fractional) cents: pantry plus every recipe line at today's price. */
export function foodCost(m: MenuItem): number {
  return recipeLines(m).reduce<number>(
    (sum, [id, q]) => sum + q * (ingredient(id)?.cents ?? Number.NaN),
    m.pantryCents,
  );
}

/** Every value under `node` whose key ends in "cents" or "Cents", with its path. */
export function centsFields(node: unknown, at = "$"): [string, unknown][] {
  if (Array.isArray(node)) return node.flatMap((v, i) => centsFields(v, `${at}[${i}]`));
  if (node && typeof node === "object") {
    return Object.entries(node).flatMap(([k, v]) =>
      /cents$/i.test(k) && typeof v !== "object" && typeof v !== "function"
        ? [[`${at}.${k}`, v] as [string, unknown]]
        : centsFields(v, `${at}.${k}`),
    );
  }
  return [];
}
