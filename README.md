# harbour-data

One invented restaurant group, typed and tested, that every [Tasti.io demo](https://demo.tasti.io) runs on. Plus the design tokens that make the demos look like one product.

[![CI](https://github.com/Tasti-io/harbour-data/actions/workflows/ci.yml/badge.svg)](https://github.com/Tasti-io/harbour-data/actions/workflows/ci.yml)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

## What it is

Harbour & Co is four rooms around Vancouver: a flagship, a neighbourhood cafe, a food-hall counter and a suburban room, two of them on the delivery apps. This repository holds the whole business as data: its sites, suppliers, ingredient prices, menu and recipes, sales channels and the group's own app-pricing rule, its staff, its weekly rota and its wages.

Six public demos read it, each doing one job a multi-location operator does by hand today. Because they all read the same data, a visitor who opens two of them sees one business, not two unrelated toys: the cheese on the invoice is the cheese on the pizza is the pizza on DoorDash.

**Why invented.** Putting a real operator's name next to invented numbers on a public page would be putting words in their mouth. So the group is fictional, and every page that uses it says so. The machinery the demos run on these numbers is not fictional; it is the same machinery as [Tasti Desk](https://desk.tasti.io).

## How it flows into the demos

```mermaid
flowchart LR
  subgraph HD["harbour-data (this repo)"]
    DATA["src/*.ts<br/>typed dataset"]
    TOK["ui/tokens.css<br/>design tokens"]
    STD["docs/demo-standard.md"]
  end

  SYNC[["sync.mjs<br/>copy + VERSION hash"]]
  DATA --> SYNC
  TOK --> SYNC

  SYNC --> MS["demo-morning-sheet"]
  SYNC --> AVO["demo-avo"]
  SYNC --> INV["demo-invoice-reader"]
  SYNC --> DEL["demo-delivery-recon"]
  SYNC --> PRI["demo-price-sync"]
  SYNC --> TIP["demo-tips"]

  STD -. "how every demo is built" .-> MS & AVO & INV & DEL & PRI & TIP

  MS & AVO & INV & DEL & PRI & TIP --> GAL["demo.tasti.io<br/>gallery"]
```

Each demo receives `src/harbour/*.ts`, `src/harbour/VERSION` and `src/ui/tokens.css`. Its CI runs `sync.mjs --check`, so a hand edit to the copy, or a copy that has fallen behind this repo, fails the build instead of shipping.

<details>
<summary><strong>Why vendored, not installed</strong></summary>

The demos deploy from separate repositories. Installing this as a package (from npm or a git URL) would mean every demo build fetches another repository at build time. A build that has to fetch another repository will one day fail in front of a prospect: a token expires, a registry hiccups, a tag moves.

So the data is copied in and committed with the demo. The build has no outside dependency on it. What a package manager would have given us, knowing which version you have and noticing when it changes, comes from the `VERSION` hash and `--check`:

- `VERSION` is a SHA-256 over every vendored file, so a demo can prove its copy is untouched without the network.
- `node sync.mjs <demo> --check` in each demo's CI fails when the copy drifts from this repo, in either direction.

The cost is a sync step when the data changes, which is rare and deliberate. That trade is worth it for pages that must never fail live.

</details>

## Meet Harbour & Co

Harbour & Co Hospitality Ltd., 12 Mooring Lane, Vancouver. "Coffee, bread and a short menu. Four rooms around Vancouver."

| Site | Format | On the delivery apps | Team |
|---|---|---|---|
| Harbour Street | Flagship room, 92 seats | Yes | 20, plus the owner |
| Lonsdale | Neighbourhood cafe, 40 seats | Yes | 9 (one also covers Oakridge) |
| Oakridge food hall | Counter, no seating | No | 5 |
| Langley | Suburban room, 70 seats | No | 10 |

One menu of 19 items across six categories, priced the same in every room. 32 ingredients from four invented suppliers; the nine on the invoice reader's sample invoice (Pacific Foodservice PF-204417) match it to the cent. Five channels: the Square till, DoorDash, Uber Eats, SkipTheDishes and the website menu.

The group's own pricing rule: app prices sit 15% above the till, rounded **up** to the next .49 or .99. The channel listings follow it, except for six pieces of drift planted on purpose, the kind a real group accumulates, which the price-sync demo finds:

| Channel | Planted drift |
|---|---|
| Uber Eats | Half chicken, salmon plate and burger still priced from before the August till increase |
| DoorDash | Avocado toast at the till price, markup never applied |
| SkipTheDishes | Margherita $2 over the rule; tofu bowl not listed; avocado toast under an unconfirmed name |
| Website | Latte still showing last year's price |

The owner is a director of the company, which matters for BC tip pooling (Employment Standards Act s.30.4), so the tips demo has to decide about him out loud the week he works a bar shift. Commission rates and the pricing rule describe this fictional operator, not what any app charges anyone.

## The model

```mermaid
erDiagram
  GROUP ||--|{ SITE : "runs"
  GROUP ||--|{ STAFF : "employs"
  SUPPLIER ||--|{ INGREDIENT : "supplies"
  MENU_ITEM }|--|{ INGREDIENT : "recipe and pack use"
  MENU_ITEM ||--o{ LISTING : "appears as"
  CHANNEL ||--o{ LISTING : "shows"
  PRICING_RULE ||--o{ LISTING : "sets the expected price of"
  SITE ||--|{ STAFF : "is home to"
  SITE ||--|{ SHIFT : "is staffed by (per day kind)"
  ROLE ||--o{ STAFF : "is held by"
  ROLE ||--o{ SHIFT : "is filled in"
  ROLE ||--o| WAGE : "is paid"

  SITE {
    SiteId id
    string name
    string format
    boolean onApps
  }
  SUPPLIER {
    SupplierId id
    string name
    SupplierKind kind
  }
  INGREDIENT {
    IngredientId id
    string label
    BaseUnit base "kg, l or ea"
    Cents cents "per base unit"
    SupplierId supplier
  }
  MENU_ITEM {
    MenuItemId id
    string name
    Category category
    Cents posCents "till price"
    Cents pantryCents
    number weekly "serves per week"
    Recipe recipe "quantity per serve"
  }
  CHANNEL {
    ChannelId id
    ChannelKind kind "pos, app or display"
    Rate feeRate
  }
  LISTING {
    string externalId
    MenuItemId itemId
    MappingState mapping
    Cents cents
  }
  PRICING_RULE {
    Rate appMarkup "0.15"
    number appEndings "49 and 99"
    Cents posStepCents "25"
  }
  STAFF {
    StaffId id
    SiteId site
    RoleId role
    PayKind pay
    EmploymentKind kind
  }
  SHIFT {
    RoleId role
    Minutes start
    Minutes end
    number count
  }
  WAGE {
    RoleId role
    Cents hourly
  }
```

Every entity is an exported TypeScript type: `Group`, `Site`, `Supplier`, `Ingredient`, `MenuItem`, `Recipe`, `RecipeLine`, `Channel`, `PricingRule`, `Listing`, `Listings`, `Staff`, `Role`, `Shift`, `SiteRota`, `Rota`, `OpeningHours`, with id unions (`SiteId`, `MenuItemId`, `IngredientId`, `ChannelId`, `RoleId`, `StaffId` and so on) so a typo in a recipe or a rota is a compile error.

**Units are types.** Money is integer cents and clock times are minutes after midnight, Vancouver time. Both are branded numbers, `Cents` and `Minutes`: plain numbers at runtime, distinct to the compiler, so a till price cannot be passed where a shift start is expected and a dollar figure typed by hand has to go through `cents()`, which throws on anything that is not a whole number.

```ts
import { appPriceFor, cents, menuItem } from "./harbour/index.js";

const margherita = menuItem("margherita");    // MenuItem | null
appPriceFor(margherita!.posCents);            // 2449 (Cents): $21.00 + 15%, rounded up to .49
appPriceFor(2100);                            // compile error: number is not Cents
appPriceFor(cents(2100));                     // fine
```

## Design tokens

[`ui/tokens.css`](ui/tokens.css) is the single source of the demos' look: colours for light and dark, the one teal accent, status colours, radii, shadows and the Tailwind v4 `@theme` mapping. The values mirror Tasti Desk so a visitor who goes from a demo to the product sees one family. `sync.mjs` copies it to `src/ui/tokens.css` in every demo, and the `VERSION` hash covers it, so a demo cannot quietly restyle itself.

[`docs/demo-standard.md`](docs/demo-standard.md) is the standard every demo is built to: stack, layout, design rules, honesty rules, README shape and the definition of done.

## Usage

From a demo's directory, with harbour-data checked out beside it:

```bash
node ../harbour-data/sync.mjs .                    # write src/harbour/*.ts, src/harbour/VERSION, src/ui/tokens.css
node ../harbour-data/sync.mjs . --check            # exit 1 and list what differs if the copy has drifted
node ../harbour-data/sync.mjs . --legacy           # v1 JavaScript demos: write lib/harbour/*.js + VERSION
node ../harbour-data/sync.mjs . --legacy --check
node ../harbour-data/sync.mjs                      # print the current version
```

`sync.mjs` is plain JavaScript and needs nothing installed. Only `--legacy` needs `typescript`, to strip the types; run `npm ci` here first. The legacy copy hashes exactly as v1 did, so existing demo self-tests keep passing until each demo moves to TypeScript.

Every vendored file starts with a "do not edit here" header. Writing also removes data files this tool owns that no longer exist here, and `--check` reports them.

In the demo, import from the vendored copy. Its imports use `.js` specifiers, which TypeScript and Vite resolve to the `.ts` files:

```ts
import { listings, MENU, type MenuItem } from "./harbour/index.js";
```

```css
@import "./ui/tokens.css";
```

## Changing a number

Demos quote these numbers to the cent, so a change has to be deliberate.

1. Edit `src/`. Run `npm test`.
2. The fingerprint test fails and the snapshot shows exactly what moved. If the change is intended, update the snapshot (`npx vitest run -u`) and the v1 hash in `test/fingerprint.test.ts`, and say why in the commit.
3. Re-sync each demo that reads the number and let its own tests tell you what the change means there.

## Tests

190 Vitest tests, run in CI on every push with typecheck and lint.

| File | What it proves |
|---|---|
| `test/fingerprint.test.ts` | The data is byte-for-byte what v1 published (SHA-256 of every export), plus a reviewed snapshot |
| `test/live-demos.test.ts` | Agreement with what is already live: Avo venue prices, the invoice reader's sample, the reconciliation's commission rates, the morning sheet's rooms |
| `test/policy.test.ts` | The rounding rule never goes down, across every price from $0 to $100; every app price is at least 15% over the till |
| `test/listings.test.ts` | Each planted drift is there and nothing else is off the group's own rule |
| `test/integrity.test.ts` | Unique ids, every recipe ingredient, pack item, supplier and category exists, every cents field is a whole non-negative number, food cost between 12% and 35% |
| `test/people.test.ts` | Staff work at real sites in defined roles, one director, every rota role is one somebody at that site does, wages at or above the BC minimum, valid shift times |
| `test/sync.test.ts` | Write, `--check` (edited file, edited tokens, stray file, forged VERSION), offline VERSION recompute, `--legacy` output runs and hashes as v1 demos expect |
| `test/words.test.ts` | No em dashes in anything a reader sees; no real operator named in the data |

```bash
npm ci
npm run check      # typecheck + lint + test
npm run typecheck  # tsc, strict + noUncheckedIndexedAccess + exactOptionalPropertyTypes
npm run lint       # Biome
npm test           # Vitest
```

## Project layout

```
src/
  types.ts         Cents, Minutes, Rate, DayOfWeek; cents() and hm()
  group.ts         the group, its four sites, suppliers
  ingredients.ts   price per kg, litre or each; matches the invoice reader's sample to the cent
  menu.ts          one menu with till prices, recipes per serve, packaging, weekly volume
  channels.ts      till, three delivery apps, website; the pricing rule; listings with planted drift
  staff.ts         invented staff and roles, including a director
  rota.ts          the usual weekly rota, opening hours and wages
  index.ts         everything in one import
ui/tokens.css      design tokens shared by every demo
docs/demo-standard.md
test/              Vitest suites (see above)
sync.mjs           the vendoring CLI
```

Node 22+. No runtime dependencies.

---

Part of the Tasti.io public demos: see them all at [demo.tasti.io](https://demo.tasti.io). The product they come from is [Tasti Desk](https://desk.tasti.io). MIT licensed.
