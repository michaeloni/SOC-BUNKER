# BUNKER — Codebase Documentation

> **Status (written 2026-12-20, v0.8.0).** BUNKER is moving from Hono to Next.js one tool at a time (branch `nextjs`). Until a tool moves, its pages are still the Hono code in `src/`, answered through the bridge in `lib/legacy.ts`. The "Code map" below says which side each part lives on. The plain-language reference is [BUNKER_BIBLE.md](BUNKER_BIBLE.md); running the app is [docs/OWNERS-HANDBOOK.md](docs/OWNERS-HANDBOOK.md); the entry point for all docs is [docs/INDEX.md](docs/INDEX.md).

---

## Code map (current)

Next.js 16.5.3 (App Router, Turbopack) + React 19.3.1 + TypeScript on Cloudflare Workers through `@opennextjs/cloudflare` 1.21.2; Cloudflare D1 (SQLite) and Cloudflare Access. Hono 5 serves the tools not moved yet. Next.js changes often: read `node_modules/next/dist/docs/` before writing Next.js code (`AGENTS.md` says the same).

### `app/` (Next.js routes)

| Area | Where | Notes |
|---|---|---|
| Frame | `layout.tsx` (the `<head>`: fonts, `app.css`, `early.js`, `app.js`; colour mode on `<html>`), `not-found.tsx` ("Not here") | The frame inside `<body>` is `components/Shell.tsx` |
| Shows | `page.tsx` (home: the board, or the welcome for roles without tools), `shows/[id]/page.tsx` (one show), `shows/route.ts` (`/shows` → `/`) | Data from `lib/data/shows.ts`. Needs the `tools` capability |
| Contacts | `contacts/page.tsx` (Today), `people/`, `covers/`, `new/`, `[id]/` pages; `add/`, `starter/`, `export.csv/` route files | Data from `lib/data/contacts.ts`, markup shared in `components/contacts.tsx`. The route files hand saves to Hono |
| Tour radar | `radar/page.tsx` (board), `radar/dates/[id]/page.tsx` (one date), `radar/digest/page.tsx`; `route.ts` files under `artists/`, `starter/`, `dates/`, `dates/[id]/{save,pass,cancel,reopen,pipeline,delete}/`, `sweep/` | Data from `lib/data/radar.ts`, shared bits in `components/radar.tsx`, the show trail in `components/trail.tsx`. The route files hand saves to Hono |
| Promo kit | `promo/page.tsx` (event list), `promo/[id]/page.tsx` (one kit, 7 tabs by `?tab=`); route files `promo/[id]/{save,check,links,links/[lid]/remove}/route.ts` (POST) and `promo/[id]/qr/[tag]/route.ts` (GET) | Data from `lib/data/promo.ts`, tab markup in `components/promo.tsx`. The route files hand saves and QR codes to Hono |
| Deal Desk | `deals/page.tsx` (list), `deals/pool/page.tsx` (ledger), `deals/[id]/page.tsx` (editor, 5 views by `?view=`); route files `deals/new`, `deals/sample`, `deals/pool/entry`, `deals/[id]/{save,lock,unlock,settle,reopen,sent,delete}` (POST to Hono), `deals/[id]/{letter,statement}` (old redirects, GET to Hono) and `deals/[id]/preview/[doc]/route.tsx` (POST, Next: the letter/statements drawn from the unsaved form) | Data from `lib/data/deals.ts` and `src/deals/store.ts`; markup in `components/deals/`. The editor is written out as plain HTML (see below) |
| Admin | `admin/people/page.tsx`, `settings/page.tsx`, `log/page.tsx`, `data/page.tsx` (all need the `admin` capability); route files `admin/route.ts` (`/admin` redirect, GET), `people/add`, `people/[id]`, `people/[id]/[state]`, `settings/[key]`, `data/backup` (POST to Hono), `data/export.json`, `data/[file]` (CSV, GET to Hono) | Data from `lib/data/admin.ts`, tab bar, help panels and settings fields in `components/admin.tsx`. Money and pool settings post as a normal page load (`data-full`) so their confirm page shows |
| Help | `help/page.tsx` (the Help center), `help/[...slug]/page.tsx` (one guide; slugs have slashes, so a catch-all) | Guides live in `components/help.tsx` (`HELP`, `visibleHelp(role)`): one per tool, each with the capability it needs. An unknown guide or one your role can't see is "Not here" |
| Bridge | `[...path]/route.ts` | Every address without a Next.js page goes to Hono through `lib/legacy.ts`. A real page at an address wins over `[...path]` |

### `lib/` (shared Next.js code)

- `session.ts` — the one door to Cloudflare and sign-in for pages: `cf()` (bindings), `currentUser()`, `requireCap()`, `getMode()`, `pageTitle()`, `getNonce()`.
- `security.ts` — the security headers and per-request script nonce for Next.js pages; `isNextPage()` lists the addresses Next.js draws (add each tool's as it moves). Applied by `custom-worker.ts`.
- `data/shows.ts` — Shows data: `SHOW_SQL`, `stageOf()`, `loadBoard()`, `loadShowPage()` (every word on the show page, worked out once), `getShow()`, `shortDate()`.
- `data/contacts.ts` — Contacts data: types, labels, queries, `readContact()`.
- `data/radar.ts` — Tour radar data: `radarRules()`, `loadDates()`, `coverage()` (artist name → agent, used by Shows and Contacts too), the filters and `matches()`, `loadRadarPage()`, `loadDatePage()`, and the digest (`digestDay()`, `digestText()`, `loadDigest()`). Flag rules stay in `src/radar/flags.ts`.
- `data/deals.ts` — Deal Desk list and pool ledger: `poolBalance()`, `loadDealList()`, `loadLedger()`. One event's data is `getDeal()` in `src/deals/store.ts`; the maths is `public/js/dealmath.js` (shared with the browser).
- `format.ts` — `fmtDate()`.
- `data/promo.ts` — Promo kit data: `TABS`, `TAB_HELP`, `linkBase()`, `slugOwner()`, `freeSlug()`, `loadPromo()` (also creates the kit row the first time a kit opens), `loadPromoList()`, `loadPromoPage()`. Copy, timeline and flyer specs stay in `src/promo/content.ts`.
- `data/admin.ts` — Admin data: `SEATS`, `LOG_PAGE`, `tableNames()` (also used by the downloads in `src/admin/data.tsx`), `loadPeople()`, `loadSettings()`, `loadLog()`, `loadDataPage()`.
- `data/shows.ts` also has `loadTrail()` for the trail on radar, deal and promo pages of a show.
- `legacy.ts` — the bridge. Gets the Cloudflare bindings with `getCloudflareContext()`, fixes the request's host (`next dev` reports every address as localhost, which would fail the save check) and calls the Hono app.

### `src/` (the Hono app, shrinking as tools move)

| Area | Where | Notes |
|---|---|---|
| Entry | `index.tsx` | Security headers (CSP, no framing), the save check (`csrf`), no-index, colour mode cookie; `/`, `/help`, `/no-access`, `/healthz`; mounts each tool. Exports `app` and `scheduled` |
| Deal Desk | `deals/index.tsx` (routes), `editor.tsx` (the event page and its tabs), `print.tsx` (offer letter, statements), `store.ts` (reading, saving, `applyForm`, `diffSummary`, statuses), `sample.ts` (the practice event) | Maths in `public/js/dealmath.js`, shared with the browser |
| Tour radar | `radar/index.tsx` (saves only), `radar/flags.ts` | Flag rules: act now, too late, coming up, SXSW, Texas run |
| Contacts | `contacts/index.tsx` | Saves only |
| Promo kit | `promo/index.tsx` (saves and QR codes only), `promo/content.ts` | The kit row is created the first time `/promo/:id` opens (`loadPromo()` in `lib/data/promo.ts`) |
| Admin | `admin/index.tsx` (owners-only check, `/admin` redirect), `people.tsx`, `settings.tsx`, `data.tsx` | Saves and downloads only. `settings.tsx` also draws the "Confirm this change" page (Hono until Hono is deleted). `data.tsx` has the JSON/CSV downloads, `exportAll()` and `nightlyBackup()` (used by the Cloudflare timer) |
| Shared | `lib/auth.ts` (`signIn()` shared with Next.js, `requireUser`, `requireCap`), `lib/roles.ts` (`can`, `ROLE_INFO`), `lib/db.ts` (settings, change log), `lib/page.tsx` (`render`, `flash`, `takeFlash`), `lib/types.ts`, `lib/whats-new.ts` (`APP_VERSION`), `views/layout.tsx` (menu, header, frame; keep in step with `components/Shell.tsx`), `views/initials.ts`, `views/parts.tsx` (`Card`, `FlashBanner`) | Every `.tsx` here starts with `/** @jsxImportSource hono/jsx */` so Next.js compiles it with Hono's JSX |

### `components/`

- `Shell.tsx` — the page frame for Next.js pages (menu, header, ? panel, footer, pop-up area). A copy of the Hono frame in `src/views/layout.tsx`: change both together until the last tool moves.

- `deals/editor.tsx`, `deals/print.tsx` — the Deal Desk editor and the offer letter / statements (React). `deals/island.tsx` writes them out as plain HTML (`html()`, `<Island>`) using `react-dom/server.edge` (Next blocks `react-dom/server` in server components), so React never hydrates the editor: `public/js/deals.js` rewrites numbers, clones the row `<template>`s and swaps in the preview, which would otherwise make React redraw the page. `deals/DealsScript.tsx` loads `deals.js` after hydration. `html()` also drops React's image-preload `<link>` hints.
- `promo.tsx`, `radar.tsx`, `contacts.tsx`, `trail.tsx`, `parts.tsx` — per-tool pieces. `parts.tsx` has `Card`, `FlashBanner`, `When`.

### `public/` (served as is)

- `css/app.css` — the only stylesheet. Colours are variables for dark and light (`html[data-mode=…]`).
- `js/app.js` — saving in place (fetch, then Idiomorph), toasts, the confirm box (`ask()`), the leave guard (`html[data-dirty]`), copy buttons, printing one document (`printDoc`).
- `js/deals.js` — the Deal Desk's live numbers and document previews. `js/dealmath.js` — the money maths, also imported by the server.
- `js/vendor/idiomorph.js`, `brand/` (logo), `robots.txt`.

### Server side and operations

- `custom-worker.ts` — the Cloudflare entry point: OpenNext's `fetch` wrapped in `lib/security.ts`, plus the nightly `scheduled` backup. (Not `proxy.ts`: OpenNext calls Node.js proxy support experimental.)
- `wrangler.jsonc` — Cloudflare settings: `main`, static files (`.open-next/assets`), the `DB` binding, plain settings.
- `next.config.ts` — calls `initOpenNextCloudflareForDev()` so `next dev` reaches the local D1 and `.dev.vars`.
- `open-next.config.ts` — OpenNext settings (no page cache: all data is live).
- `migrations/` — the database's shape, numbered.

### Commands

| Command | Does |
|---|---|
| `npm run dev` | Next.js dev server on 127.0.0.1:8787 with the local database |
| `npm run preview` | The real Cloudflare build, run locally with Wrangler |
| `npm run deploy` | Build and deploy to Cloudflare (needs the first-time setup in the handbook) |
| `npm run check` | Type check |
| `npm run db:migrate:local` / `:remote` | Apply migrations |
| `npm run types` | Regenerate `worker-configuration.d.ts` after changing `wrangler.jsonc` |

---

## How the move to Next.js works

```
Browser ──▶ Cloudflare Worker (custom-worker.ts)
              └─▶ Next.js (OpenNext)
                    ├─ a page in app/ exists for the address? → Next.js draws it
                    └─ otherwise → app/[...path]/route.ts → lib/legacy.ts → Hono app (src/index.tsx)
                                                                              └─▶ D1
```

Moving a tool:

1. Move its queries into `lib/data/<tool>.ts` (plain functions that take the D1 database and return typed rows). Reuse the SQL from `src/<tool>/` as it is.
2. Add its pages under `app/(tools)/<tool>/`. Reuse the existing CSS classes so it looks the same. Saves become Server Actions, with the same toasts, confirm box and change log entries.
3. Check every address of the tool against the old version (same data, same words, same links), then the design pass.
4. Delete `src/<tool>/` and its `app.route(...)` line, update the help page, What's new, this file and the Bible.

Nothing about the database changes during the move.

Things to know:

- Next.js pages use plain `<a href>` links, not `next/link`, so moving between a Next.js page and a Hono page is a normal page load either way.
- `app.js` runs on both kinds of page. It changes `data-mode` on `<html>`, so `<html>` and `<body>` carry `suppressHydrationWarning`.
- `npm run dev` doesn't run `custom-worker.ts`, so Next.js pages have no security headers there. `npm run preview` does.
- "Not here" (a show that doesn't exist) returns 404 and is drawn by the browser: Next.js 16 sends it through its error shell, so it needs JavaScript. Every other page works without JavaScript.

---

## Database Schema

Applied in order from `migrations/`. `change_log` has triggers that refuse any edit or delete.

### `people`

From `migrations/0001_base.sql`.

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `email` | TEXT | unique |
| `name` | TEXT | default empty |
| `role` | TEXT | one of `owner`, `crew`, `partner`, `street_team`, `backer` |
| `active` | INTEGER | one of 0, 1; default 1 |
| `invited_by` | TEXT |  |
| `created_at` | TEXT | set automatically |
| `last_seen_at` | TEXT |  |

### `settings`

From `migrations/0001_base.sql`.

| Field | Type | Notes |
|---|---|---|
| `key` | TEXT | primary key |
| `grp` | TEXT | money, pool, radar, contacts, promo |
| `label` | TEXT |  |
| `kind` | TEXT | one of `percent`, `money`, `number`, `text`, `choice`, `bool`, `email_list` |
| `value` | TEXT |  |
| `choices` | TEXT | JSON array of {value,label} for kind=choice |
| `hint` | TEXT | default empty |
| `sensitive` | INTEGER | 1 = ask to confirm and notify the other owner; default 0 |
| `sort` | INTEGER | default 0 |
| `updated_by` | TEXT |  |
| `updated_at` | TEXT |  |

### `change_log`

From `migrations/0001_base.sql`.

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `at` | TEXT | set automatically |
| `actor` | TEXT | email of who did it, or 'system' |
| `tool` | TEXT | admin, deal-desk, radar, ... |
| `entity` | TEXT | person, setting, event, ... |
| `entity_id` | TEXT |  |
| `action` | TEXT | create, update, disable, enable, export, ... |
| `summary` | TEXT |  |
| `old_value` | TEXT |  |
| `new_value` | TEXT |  |
| `event_id` | TEXT |  |

### `events`

From `migrations/0002_deal_desk.sql`.

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `name` | TEXT | e.g. "Lucy Bedroque afterparty" |
| `artist` | TEXT | default empty |
| `follows` | TEXT | main show and venue it follows; default empty |
| `date` | TEXT | YYYY-MM-DD; default empty |
| `city` | TEXT | default `Austin, TX` |
| `doors` | TEXT | default empty |
| `set_time` | TEXT | default empty |
| `lineup` | TEXT | default empty |
| `age_policy` | TEXT | default empty |
| `venue_name` | TEXT | default empty |
| `venue_address` | TEXT | default empty |
| `capacity` | INTEGER | default 0 |
| `venue_terms` | TEXT | fee, bar deal, what's included; default empty |
| `buyer` | TEXT | default empty |
| `guarantee` | REAL | default 0 |
| `artist_pct` | REAL | % of net, whichever is greater; default 0 |
| `bonus_at` | INTEGER | tickets sold that triggers the bonus (0 = none); default 0 |
| `bonus_amount` | REAL | default 0 |
| `deposit` | REAL | default 0 |
| `ticket_fee_pct` | REAL | per-ticket costs we pay, as % of gross; default 0 |
| `tax_mode` | TEXT | one of `on_top`, `included`; default `on_top` |
| `tax_rate` | REAL | default 8.25 |
| `pool_shares` | INTEGER | the pool takes a profit share like a backer; default 1 |
| `tiers_json` | TEXT | [{name, qty, price, vip, sold}]; default `[]` |
| `costs_json` | TEXT | [{name, budget, actual, paid_by, receipt}]; default `[]` |
| `backers_json` | TEXT | [{name, pool, amount, kind, value, max, min, risk, note}]; default `[]` |
| `comps` | INTEGER | default 0 |
| `venue_owes` | REAL | + the venue owes us, - they hold back; default 0 |
| `notes` | TEXT | default empty |
| `status` | TEXT | one of `draft`, `sent`, `locked`, `settled`, `cancelled`; default `draft` |
| `locked_json` | TEXT | the agreed offer, frozen at lock |
| `locked_at` | TEXT |  |
| `locked_by` | TEXT |  |
| `settled_json` | TEXT | the final numbers, frozen at settlement |
| `settled_at` | TEXT |  |
| `settled_by` | TEXT |  |
| `is_sample` | INTEGER | default 0 |
| `created_by` | TEXT |  |
| `created_at` | TEXT | set automatically |
| `updated_at` | TEXT | set automatically |

### `pool_ledger`

From `migrations/0002_deal_desk.sql`.

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `at` | TEXT | set automatically |
| `event_id` | INTEGER | links to `events` |
| `label` | TEXT |  |
| `detail` | TEXT | default empty |
| `amount` | REAL | + into the pool, - out of it |
| `kind` | TEXT | one of `manual`, `funding`, `settlement`, `reversal`; default `manual` |
| `created_by` | TEXT |  |

### `radar_artists`

From `migrations/0003_radar_contacts_promo.sql`.

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `name` | TEXT |  |
| `note` | TEXT | default empty |
| `top` | INTEGER | 1 = in the top 10 checked by hand each week; default 0 |
| `tm_id` | TEXT | Ticketmaster attraction id, for the automatic check later; default empty |
| `sg_id` | TEXT | SeatGeek performer id, for the automatic check later; default empty |
| `active` | INTEGER | default 1 |
| `created_by` | TEXT |  |
| `created_at` | TEXT | set automatically |

### `radar_dates`

From `migrations/0003_radar_contacts_promo.sql`.

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `artist_id` | INTEGER | links to `radar_artists` |
| `date` | TEXT | YYYY-MM-DD, local date of the show |
| `city` | TEXT |  |
| `state` | TEXT | default `TX` |
| `venue` | TEXT | default empty |
| `source` | TEXT | manual, ticketmaster, seatgeek, axs, dice, posh, instagram, other; default `manual` |
| `url` | TEXT | default empty |
| `status` | TEXT | one of `open`, `pipeline`, `passed`, `cancelled`; default `open` |
| `event_id` | INTEGER | the Deal Desk event, once sent to the pipeline |
| `note` | TEXT | default empty |
| `prev_date` | TEXT | set when the date or venue changes |
| `prev_venue` | TEXT |  |
| `changed_at` | TEXT |  |
| `created_by` | TEXT |  |
| `created_at` | TEXT | set automatically |

### `radar_sweeps`

From `migrations/0003_radar_contacts_promo.sql`.

| Field | Type | Notes |
|---|---|---|
| `week` | TEXT |  |
| `source` | TEXT |  |
| `done_by` | TEXT |  |
| `done_at` | TEXT | set automatically |

### `contacts`

From `migrations/0003_radar_contacts_promo.sql`.

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `name` | TEXT |  |
| `kind` | TEXT | default `other` |
| `org` | TEXT | company, agency or venue group; default empty |
| `role` | TEXT | default empty |
| `email` | TEXT | default empty |
| `phone` | TEXT | default empty |
| `instagram` | TEXT | default empty |
| `city` | TEXT | default `Austin` |
| `covers` | TEXT | artists they represent, comma separated, same names as the radar watchlist; default empty |
| `relationship` | TEXT | one of `new`, `talking`, `worked`, `cold`; default `new` |
| `owner` | TEXT | who keeps this relationship (a name); default empty |
| `notes` | TEXT | default empty |
| `unconfirmed` | INTEGER | 1 = from our notes, not yet checked; default 0 |
| `follow_up` | TEXT | YYYY-MM-DD |
| `last_touch` | TEXT | YYYY-MM-DD, set from the log |
| `archived` | INTEGER | default 0 |
| `is_sample` | INTEGER | default 0 |
| `created_by` | TEXT |  |
| `created_at` | TEXT | set automatically |

### `contact_touches`

From `migrations/0003_radar_contacts_promo.sql`.

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `contact_id` | INTEGER | links to `contacts` |
| `day` | TEXT | YYYY-MM-DD |
| `channel` | TEXT | one of `email`, `call`, `text`, `dm`, `in_person`, `other`; default `dm` |
| `note` | TEXT | default empty |
| `event_id` | INTEGER | the show it was about, if any |
| `by_email` | TEXT |  |
| `created_at` | TEXT | set automatically |

### `promo`

From `migrations/0003_radar_contacts_promo.sql`.

| Field | Type | Notes |
|---|---|---|
| `event_id` | INTEGER | links to `events`; primary key |
| `slug` | TEXT | e.g. dec19, the event's address on the site; default empty |
| `ticket_url` | TEXT | default empty |
| `announced` | INTEGER | default 0 |
| `budget` | REAL | default 300 |
| `partners` | TEXT | partner crews, comma separated; default empty |
| `social_pct` | REAL | share of the budget for social ads; default 50 (added in `0004`) |
| `print_pct` | REAL | share of the budget for print; default 30 (added in `0004`) |
| `updated_by` | TEXT |  |
| `updated_at` | TEXT |  |

### `promo_links`

From `migrations/0003_radar_contacts_promo.sql`.

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `event_id` | INTEGER | links to `events` |
| `tag` | TEXT |  |
| `label` | TEXT |  |
| `detail` | TEXT | default empty (added in `0004`) |
| `kind` | TEXT | one of `channel`, `street`, `partner`; default `channel` |
| `created_by` | TEXT |  |
| `created_at` | TEXT | set automatically |

### `promo_checks`

From `migrations/0003_radar_contacts_promo.sql`.

| Field | Type | Notes |
|---|---|---|
| `event_id` | INTEGER | links to `events` |
| `key` | TEXT |  |
| `done_by` | TEXT |  |
| `done_at` | TEXT | set automatically |

### `settings` keys

Groups and keys (values are edited in Admin → Settings; `sensitive` ones ask to confirm):

- `money.*` — `sales_tax_rate`, `tax_mode`, `ticket_platform_fee`, `card_fee`, `default_deal_type`
- `pool.*` — `counts_as_backer`, `default_terms`, `fixed_return_pct`, `return_cap_pct`, `min_balance_warning`
- `radar.*` — `digest_day`, `digest_time`, `act_now_min_weeks`, `act_now_max_weeks`, `digest_recipients`, `sxsw_start`, `sxsw_end`
- `contacts.quiet_after_days`
- `promo.*` — `link_base`, `default_budget`, `social_pct`, `print_pct`

The full list with labels and hints is in the `INSERT INTO settings` statements of the migrations (`0006` removed `promo.utm_source_default`).
