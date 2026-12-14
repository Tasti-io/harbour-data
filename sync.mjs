#!/usr/bin/env node
// @ts-check
/**
 * Copy the dataset and the design tokens into a demo, or check that a demo's copy is current.
 *
 *   node sync.mjs                                  print the current version
 *   node sync.mjs ../demo-x                        write src/harbour/*.ts + VERSION and src/ui/tokens.css
 *   node sync.mjs ../demo-x --check                exit 1 if either has drifted
 *   node sync.mjs ../demo-x --legacy               write lib/harbour/*.js + VERSION (demos not yet on TypeScript)
 *   node sync.mjs ../demo-x --legacy --check       exit 1 if that copy has drifted
 *
 * VERSION is the first 16 hex characters of a SHA-256 over every vendored file, in
 * sorted order, each as its path relative to the demo's src/ (or lib/harbour/ for
 * --legacy) followed by its bytes. A demo can recompute it offline to prove nobody
 * edited its copy by hand. The --legacy hash is the exact scheme v1 demos already
 * verify in their own self-tests, so they keep passing untouched.
 *
 * Plain .mjs on purpose: it runs on any Node 22 with no install and no flags. Only
 * --legacy needs `typescript`, which it loads on demand from this repo's node_modules.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, "src");
const TOKENS = path.join(ROOT, "ui", "tokens.css");

/** The line every vendored data file starts with, so nobody mistakes the copy for the source. */
export const HEADER =
  "// Vendored from github.com/Tasti-io/harbour-data by sync.mjs. Do not edit here:\n" +
  "// change it there, then run `node ../harbour-data/sync.mjs .` in this demo.\n";

/**
 * @typedef {object} VendoredFile
 * @property {string} rel      path relative to the demo's base directory, with forward slashes
 * @property {string} content  exact text written
 */

/**
 * @typedef {object} Plan
 * @property {string} base           directory the paths are relative to
 * @property {string[]} ownedDirs    directories (relative to base) whose data files this tool owns
 * @property {string} ext            extension of the data files in ownedDirs
 * @property {VendoredFile[]} files  every file to write, VERSION excluded
 * @property {string} versionRel     where VERSION goes, relative to base
 * @property {string} version        hash of `files`
 */

/** Source data files, sorted, tests excluded. */
export function sourceFiles() {
  return readdirSync(SRC)
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && !f.endsWith(".d.ts"))
    .sort();
}

/**
 * Hash a set of files: sorted by path, each contributes its path then its bytes.
 * @param {VendoredFile[]} files
 */
export function versionOf(files) {
  const hash = createHash("sha256");
  for (const f of [...files].sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0))) {
    hash.update(f.rel).update(f.content);
  }
  return hash.digest("hex").slice(0, 16);
}

/**
 * What a TypeScript demo should hold, relative to its src/.
 * @param {string} demo
 * @returns {Plan}
 */
export function planTs(demo) {
  /** @type {VendoredFile[]} */
  const files = sourceFiles().map((f) => ({
    rel: `harbour/${f}`,
    content: HEADER + readFileSync(path.join(SRC, f), "utf8"),
  }));
  files.push({ rel: "ui/tokens.css", content: readFileSync(TOKENS, "utf8") });
  return {
    base: path.join(path.resolve(demo), "src"),
    ownedDirs: ["harbour"],
    ext: ".ts",
    files,
    versionRel: "harbour/VERSION",
    version: versionOf(files),
  };
}

/**
 * What a v1 JavaScript demo should hold in lib/harbour/: the same modules with the
 * types stripped. File names in the hash are bare, as v1 demos compute it.
 * @param {string} demo
 * @returns {Promise<Plan>}
 */
export async function planLegacy(demo) {
  /** @type {typeof import("typescript")} */
  let ts;
  try {
    ts = (await import("typescript")).default;
  } catch {
    throw new Error("--legacy needs typescript: run `npm ci` in harbour-data first");
  }
  const files = sourceFiles().map((f) => {
    const out = ts.transpileModule(readFileSync(path.join(SRC, f), "utf8"), {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        verbatimModuleSyntax: true,
        removeComments: false,
      },
      fileName: f,
    });
    return { rel: f.replace(/\.ts$/, ".js"), content: HEADER + out.outputText };
  });
  return {
    base: path.join(path.resolve(demo), "lib", "harbour"),
    ownedDirs: ["."],
    ext: ".js",
    files,
    versionRel: "VERSION",
    version: versionOf(files),
  };
}

/**
 * Data files present in the demo that this tool owns but would not write: leftovers
 * from a file that was renamed or removed here.
 * @param {Plan} plan
 */
function strays(plan) {
  const wanted = new Set(plan.files.map((f) => f.rel));
  return plan.ownedDirs.flatMap((dir) => {
    const abs = path.join(plan.base, dir);
    if (!existsSync(abs)) return [];
    return readdirSync(abs)
      .filter((f) => f.endsWith(plan.ext))
      .map((f) => (dir === "." ? f : `${dir}/${f}`))
      .filter((rel) => !wanted.has(rel));
  });
}

/**
 * Write a plan into its demo. Removes stray data files it owns; touches nothing else.
 * @param {Plan} plan
 */
export function write(plan) {
  for (const rel of strays(plan)) rmSync(path.join(plan.base, rel));
  for (const f of plan.files) {
    const abs = path.join(plan.base, f.rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, f.content);
  }
  writeFileSync(path.join(plan.base, plan.versionRel), `${plan.version}\n`);
}

/**
 * Compare a demo's copy with a plan. Returns the problems found; empty means current.
 * @param {Plan} plan
 * @returns {string[]}
 */
export function check(plan) {
  /** @type {string[]} */
  const problems = [];
  const versionPath = path.join(plan.base, plan.versionRel);
  const has = existsSync(versionPath) ? readFileSync(versionPath, "utf8").trim() : "none";
  if (has !== plan.version) problems.push(`VERSION is ${has}, source is ${plan.version}`);
  for (const f of plan.files) {
    const abs = path.join(plan.base, f.rel);
    if (!existsSync(abs)) problems.push(`missing ${f.rel}`);
    else if (readFileSync(abs, "utf8") !== f.content) problems.push(`edited or stale ${f.rel}`);
  }
  for (const rel of strays(plan)) problems.push(`unexpected ${rel}`);
  return problems;
}

/** @param {string[]} argv */
async function main(argv) {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const unknown = [...flags].filter((f) => f !== "--check" && f !== "--legacy");
  const target = argv.find((a) => !a.startsWith("--"));
  if (unknown.length) {
    console.error(`unknown option ${unknown.join(", ")}. Usage: node sync.mjs <demo-dir> [--check] [--legacy]`);
    return 2;
  }
  if (!target) {
    const plan = planTs(".");
    console.log(
      `harbour-data ${plan.version} (${plan.files.length} files: ${plan.files.map((f) => f.rel).join(", ")})`,
    );
    return 0;
  }
  if (!existsSync(target)) {
    console.error(`${target}: no such directory`);
    return 2;
  }
  const plan = flags.has("--legacy") ? await planLegacy(target) : planTs(target);
  const where = path.join(target, path.relative(path.resolve(target), plan.base));
  if (flags.has("--check")) {
    const problems = check(plan);
    if (problems.length === 0) {
      console.log(`${where}: current (${plan.version})`);
      return 0;
    }
    console.log(`${where}: STALE\n${problems.map((p) => `  ${p}`).join("\n")}`);
    return 1;
  }
  write(plan);
  console.log(`wrote ${plan.files.length} files and VERSION under ${where} (${plan.version})`);
  return 0;
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exit(2);
    },
  );
}
