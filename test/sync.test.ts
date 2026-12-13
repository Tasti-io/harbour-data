/** The vendoring contract every demo relies on. */
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { check, HEADER, planLegacy, planTs, ROOT, sourceFiles, versionOf, write } from "../sync.mjs";

const demo = () => mkdtempSync(path.join(tmpdir(), "harbour-demo-"));

describe("sync (TypeScript demos)", () => {
  it("writes the data to src/harbour and the tokens to src/ui, then reports current", () => {
    const dir = demo();
    const plan = planTs(dir);
    expect(check(plan)).toContain(`VERSION is none, source is ${plan.version}`);
    write(plan);
    expect(check(plan)).toEqual([]);
    expect(readdirSync(path.join(dir, "src", "harbour")).sort()).toEqual([...sourceFiles(), "VERSION"].sort());
    expect(readFileSync(path.join(dir, "src", "ui", "tokens.css"), "utf8")).toBe(
      readFileSync(path.join(ROOT, "ui", "tokens.css"), "utf8"),
    );
    expect(readFileSync(path.join(dir, "src", "harbour", "menu.ts"), "utf8").startsWith(HEADER)).toBe(true);
  });

  it("the version covers the tokens as well as the data", () => {
    const plan = planTs(demo());
    const withoutTokens = plan.files.filter((f) => f.rel !== "ui/tokens.css");
    expect(versionOf(withoutTokens)).not.toBe(plan.version);
  });

  it("VERSION can be recomputed offline from the vendored files alone", () => {
    const dir = demo();
    const plan = planTs(dir);
    write(plan);
    const src = path.join(dir, "src");
    const rels = [
      ...readdirSync(path.join(src, "harbour"))
        .filter((f) => f.endsWith(".ts"))
        .map((f) => `harbour/${f}`),
      "ui/tokens.css",
    ].sort();
    const h = createHash("sha256");
    for (const rel of rels) h.update(rel).update(readFileSync(path.join(src, rel)));
    expect(readFileSync(path.join(src, "harbour", "VERSION"), "utf8").trim()).toBe(h.digest("hex").slice(0, 16));
  });

  it.each([
    ["an edited data file", "harbour/menu.ts", "edited or stale harbour/menu.ts"],
    ["edited tokens", "ui/tokens.css", "edited or stale ui/tokens.css"],
  ])("--check catches %s", (_name, rel, problem) => {
    const dir = demo();
    const plan = planTs(dir);
    write(plan);
    const abs = path.join(dir, "src", rel);
    writeFileSync(abs, `${readFileSync(abs, "utf8")}\n/* tweak */\n`);
    expect(check(plan)).toEqual([problem]);
  });

  it("--check catches a stray file, and a write removes it", () => {
    const dir = demo();
    const plan = planTs(dir);
    write(plan);
    writeFileSync(path.join(dir, "src", "harbour", "old.ts"), "export {};\n");
    expect(check(plan)).toEqual(["unexpected harbour/old.ts"]);
    write(plan);
    expect(check(plan)).toEqual([]);
  });

  it("--check catches a hand-edited VERSION", () => {
    const dir = demo();
    const plan = planTs(dir);
    write(plan);
    writeFileSync(path.join(dir, "src", "harbour", "VERSION"), "0000000000000000\n");
    expect(check(plan)).toEqual([`VERSION is 0000000000000000, source is ${plan.version}`]);
  });
});

describe("sync --legacy (v1 JavaScript demos)", () => {
  it("writes plain JavaScript to lib/harbour with the hash v1 demos verify", async () => {
    const dir = demo();
    const plan = await planLegacy(dir);
    write(plan);
    expect(check(plan)).toEqual([]);
    const lib = path.join(dir, "lib", "harbour");
    // Exactly the check demo-price-sync and demo-tips run in their self-tests.
    const files = readdirSync(lib)
      .filter((f) => f.endsWith(".js"))
      .sort();
    const h = createHash("sha256");
    for (const f of files) h.update(f).update(readFileSync(path.join(lib, f)));
    expect(h.digest("hex").slice(0, 16)).toBe(readFileSync(path.join(lib, "VERSION"), "utf8").trim());
  });

  it("the JavaScript it writes runs and carries the same numbers", async () => {
    const dir = demo();
    write(await planLegacy(dir));
    const js = await import(path.join(dir, "lib", "harbour", "index.js"));
    const ts = await import("../src/index.js");
    expect(JSON.stringify(js.MENU)).toBe(JSON.stringify(ts.MENU));
    expect(JSON.stringify(js.listings())).toBe(JSON.stringify(ts.listings()));
    expect(js.appPriceFor(2100)).toBe(2449);
    for (const f of readdirSync(path.join(dir, "lib", "harbour")).filter((x) => x.endsWith(".js"))) {
      expect(readFileSync(path.join(dir, "lib", "harbour", f), "utf8"), f).not.toMatch(
        /:\s*(Cents|Minutes)\b|interface /,
      );
    }
  });
});
