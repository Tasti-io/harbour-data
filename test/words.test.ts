/** House style for everything a visitor or reviewer reads. */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
const sources = readdirSync(new URL("../src", import.meta.url)).map((f) => `src/${f}`);
const prose = ["README.md", "docs/demo-standard.md", "ui/tokens.css", "sync.mjs", ...sources];

describe("the words", () => {
  it.each(prose)("%s has no em dashes", (rel) => {
    expect(read(rel).includes("—")).toBe(false);
  });

  it.each(sources)("%s names no real operator", (rel) => {
    // The demos are honest about being invented; a real business name next to
    // invented numbers would be putting words in its mouth.
    expect(read(rel)).not.toMatch(/Timothy|Starbucks|Tim Hortons|Cactus Club|Earls|JJ Bean|Blenz/);
  });
});
