# The demo standard

Every public Tasti.io demo is built to this page. It exists so that a visitor who opens
two demos sees one product family, and an engineer who opens two repositories sees one
way of working: same stack, same layout, same checks, same kind of README.

The demos are small on purpose. Each one takes a single job a multi-location restaurant
operator does by hand today and does it properly, end to end, on the invented Harbour & Co
group. They are the public, open-source face of [Tasti Desk](https://desk.tasti.io), whose
own code is closed.

## Stack

| Layer       | Choice                                                                   | Why                                                                                   |
| ----------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Language    | TypeScript, `strict` + `noUncheckedIndexedAccess`                        | The domain is money in integer cents; the compiler should catch a dollar/cent mix-up. |
| UI          | React 19 + Vite                                                          | Fast static build, no server needed for the page itself.                              |
| Styling     | Tailwind CSS v4 + `src/ui/tokens.css` (vendored from here)               | The same tokens as Tasti Desk, so the demos look like the product.                    |
| Fonts       | `@fontsource-variable/geist`, `geist-mono`, `bricolage-grotesque`        | Self-hosted, no third-party font request.                                             |
| Server      | Vercel Functions in `api/*.ts`, Web `Request`/`Response`                 | One small function per action, no framework.                                          |
| Validation  | `zod` at every boundary (request bodies, model output, query params)     | Untrusted input never reaches domain code untyped.                                    |
| Tests       | Vitest (unit + property-style tables), Playwright (one end-to-end smoke) | Domain logic is pure and fully tested without a network or a key.                     |
| Lint/format | Biome                                                                    | One fast tool instead of ESLint + Prettier.                                           |
| CI          | GitHub Actions: typecheck, lint, test, build, e2e, data-drift check      | Every push proves the demo still runs.                                                |

Node 22+. npm. No other runtime dependencies without a reason written in the README.

## Layout

```
src/
  core/          pure domain logic: no I/O, no Date.now(), no fetch. Fully unit-tested.
  core/*.test.ts tests sit next to the code they test
  harbour/       vendored Harbour & Co data (node ../harbour-data/sync.mjs .), never edited here
  ui/            tokens.css (vendored) + small shared components (Button, Card, Chip, Money, Dot, Tabs)
  app/           React screens for this demo
  main.tsx
api/             Vercel functions: parse + validate, call core, shape the response
server/          code only the functions use (model calls, budget guards, signing)
e2e/             Playwright smoke test
docs/            architecture.md and any decision records (docs/adr/0001-*.md)
.github/workflows/ci.yml
```

The dependency rule: `app` and `api` may import `core`; `core` imports nothing but `harbour`
and its own files. A model call, a clock or a network request lives in `server/` and is
passed in, so every rule in `core` can be tested with a table of inputs.

## Design

Match Tasti Desk (`tasti-desk/src/app/globals.css`, `landing.css`, `components/ui/*`).

- Light by default, dark when the OS asks or the visitor toggles it. Both must look finished.
- One accent, teal. Status (ok / warn / crit) shows as a small dot or coloured text, never a filled block.
- Display headings in Bricolage Grotesque, tight tracking. Body in Geist. Every number in Geist Mono with tabular figures (`.num`).
- Surfaces: white cards with a 1px line and a soft long shadow, radius 14px. No heavy borders, no gradients on cards.
- Hero: kicker with the Tasti dot, a short display headline, one lead sentence, the hero glow + grid backdrop.
- Motion: purposeful and brief (fade-up on arrival, shimmer while thinking, counting numbers). Transform and opacity only. Everything respects `prefers-reduced-motion`.
- Mobile first. Every screen works at 375px wide; tables become stacked rows, not horizontal scroll.
- Loading states are skeletons in the shape of the content, not a spinner in an empty box.
- Accessible: semantic HTML, labelled controls, visible focus, contrast AA in both themes.

Every demo page has the same frame:

1. Top bar: Tasti mark + demo name, a "How it works" link, theme toggle, "All demos" link to demo.tasti.io.
2. Hero: what the job is, in the operator's words, and what the demo proves.
3. The working tool. This is the page; the rest frames it.
4. "How it works": the pipeline as a numbered diagram, the one rule, the guards.
5. Footer: "Harbour & Co is invented. The machinery is not.", source link, Tasti Desk link.

## Honesty rules (carried over, non-negotiable)

- All data is the fictional Harbour & Co. Never a real operator's name next to invented numbers.
- Money figures on the page are arithmetic on stated assumptions, and the page says so.
- A model transcribes or drafts; it never does the arithmetic. Code calculates.
- Anything that cannot be computed honestly is shown aside with the reason in words.
- Public endpoints are guarded: provider spend cap, kill switch env var, size caps, rate limit, prepared fallback that runs through the same code.

## README

The README is the first thing a reviewer reads, so it carries the engineering story.
GitHub renders Mermaid and `<details>`, which is how it stays interactive.

1. Title, one-line pitch, badges: live demo, CI, TypeScript strict, license.
2. A hero image or GIF of the running demo (in `docs/media/`, real captures only).
3. **Try it**: the live link and what to click first.
4. **What it proves**: the job, the time it takes by hand, the one number it surfaces.
5. **Architecture**: a Mermaid flowchart of request → validate → core → response, and a sequence diagram of the main action.
6. **The one rule** and **Guards**, short.
7. **Decisions**: `<details>` blocks, one per non-obvious choice, each "we chose X over Y because Z".
8. **Run it locally**, **Tests** (what is covered, how many), **Project layout**.
9. Footer: part of the Tasti.io demos, links to the gallery, harbour-data and Tasti Desk.

No emojis as decoration. Plain, specific sentences. No em dashes in prose.

## Lessons from the pilot (demo-invoice-reader v2)

The first rebuilt demo is the reference implementation. Copy its files rather than reinventing them:

- `dev/vite-api.ts`: serves `api/*.ts` in-process under `vite` and `vite preview` with Web `Request`/`Response`, the same contract as Vercel. No `vercel dev` needed.
- `api/<action>.ts` exports `createHandler(deps)` plus `GET`/`POST`; the model call, budget and env are injected so every failure path is tested without a network.
- Code that runs inside a function (`api/`, `server/`, `src/core/`, `src/harbour/`) imports with explicit `.js` extensions, because Vercel compiles each file to ESM on its own. Browser-only code (`src/app/`, `src/ui/`) may import without extensions.
- TypeScript 6.x, not 7: `@vercel/node` relies on the JavaScript compiler API.
- `playwright.config.ts` runs desktop 1440 and mobile 375 against `vite preview` with `DEMO_LIVE_READS=false`; `e2e/media.spec.ts` (`npm run media`) regenerates the README captures and `public/og.png` from the running app, so screenshots are always real.
- `src/ui/Frame.tsx` (TopBar, Hero, Footer), the small UI kit next to it, the no-flash theme script in `index.html`, and `public/favicon.svg`.
- Vendored Harbour data lives in `src/harbour/` (`node ../harbour-data/sync.mjs .`); CI checks drift by checking out harbour-data next to the demo and running `--check`. Biome ignores `src/harbour/`.

## Definition of done

- `npm ci && npm run typecheck && npm run lint && npm test && npm run build` passes locally and in CI.
- `npm run e2e` passes against the built app with no API keys (prepared fallback path).
- Lighthouse on the live preview: Performance, Accessibility, Best Practices, SEO all 95+.
- Works at 375px and 1440px, light and dark.
- The README renders cleanly on GitHub, Mermaid included.
- Every existing feature of the previous version still works, or the PR lists what changed and why.
