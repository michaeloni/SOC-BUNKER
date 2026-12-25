# BUNKER — Codebase Documentation

> **Status (2026-12-22, v0.9.1).** BUNKER runs entirely on Next.js on Cloudflare and is live at https://bunker.sonsofcrisis.com (Workers Builds deploys every push to `main`). Hono is gone: there is no `src/` folder and no bridge. The plain-language reference is [BUNKER_BIBLE.md](BUNKER_BIBLE.md); running the app is [docs/OWNERS-HANDBOOK.md](docs/OWNERS-HANDBOOK.md); the entry point for all docs is [docs/INDEX.md](docs/INDEX.md).

---

## Code map (current)

Next.js 16.5.3 (App Router, Turbopack) + React 19.3.1 + TypeScript on Cloudflare Workers through `@opennextjs/cloudflare` 1.21.2; Cloudflare D1 (SQLite) and Cloudflare Access. Next.js changes often: read `node_modules/next/dist/docs/` before writing Next.js code (`AGENTS.md` says the same).

### `app/` (Next.js routes)

| Area | Where | Notes |
|---|---|---|
| Frame | `layout.tsx` (the `<head>`: fonts, `app.css`, `early.js`, `app.js`; colour mode on `<html>`), `not-found.tsx` ("Not here") | The frame inside `<body>` is `components/Shell.tsx` |
| Home | `page.tsx` (owners and crew: next show, this week, SOC Fund, show cards; partners and backers: their own list; others: the welcome) | Data from `lib/data/home.ts`; the step bar is `components/MiniSteps.tsx` |
| Shows | `shows/page.tsx` (the board), `shows/[id]/page.tsx` (one show) | Data from `lib/data/shows.ts`. Needs the `tools` capability |
| Contacts | `contacts/page.tsx` (Today), `people/`, `covers/`, `new/`, `[id]/` pages; `add/`, `starter/`, `export.csv/` route files | Data from `lib/data/contacts.ts`, markup shared in `components/contacts.tsx`. The route files hand saves to Hono |
| Tour radar | `radar/page.tsx` (board), `radar/dates/[id]/page.tsx` (one date), `radar/digest/page.tsx`; `route.ts` files under `artists/`, `starter/`, `dates/`, `dates/[id]/{save,pass,cancel,reopen,pipeline,delete}/`, `sweep/` | Data from `lib/data/radar.ts`, shared bits in `components/radar.tsx`, the show trail in `components/trail.tsx`. The route files hand saves to Hono |
| Promo kit | `promo/page.tsx` (event list), `promo/[id]/page.tsx` (one kit, 7 tabs by `?tab=`); route files `promo/[id]/{save,check,links,links/[lid]/remove}/route.ts` (POST) and `promo/[id]/qr/[tag]/route.ts` (GET) | Data from `lib/data/promo.ts`, tab markup in `components/promo.tsx`. The route files hand saves and QR codes to Hono |
| Deal Desk | `deals/page.tsx` (list), `deals/pool/page.tsx` (ledger), `deals/[id]/page.tsx` (editor, 5 views by `?view=`); route files `deals/new`, `deals/sample`, `deals/pool/entry`, `deals/[id]/{save,lock,unlock,settle,reopen,sent,delete}` (POST to Hono), `deals/[id]/{letter,statement}` (old redirects, GET to Hono) and `deals/[id]/preview/[doc]/route.tsx` (POST, Next: the letter/statements drawn from the unsaved form) | Data from `lib/data/deals.ts` and `src/deals/store.ts`; markup in `components/deals/`. The editor is written out as plain HTML (see below) |
| The site | `site/page.tsx` (shows, and uploads in no show), `site/shows/new`, `site/shows/[sid]/page.tsx` (one show; `?credit=` ticks photos for a credit), `site/shows/[sid]/{edit,order,cover,history,preview}`, `site/[mid]/page.tsx` (one photo or clip), `site/down` (what's taken down); route files `site/shows/{copy,add}`, `site/shows/[sid]/{copy,save,remove,credit,reorder,set-cover,undo,down,up,erase}` (POST), `site/shows/[sid]/show.json` and `site/files/{public,press-kit}.json` (GET), `site/[mid]/{move,main,background,down,up}` (POST); route files `site/uploads/start`, `site/uploads/[mid]/{part/[n],finish}`, `site/[mid]/{retry,remove}` (POST), `site/media/[mid]/[file]` (GET, answers Range so iPhones play clips) | Needs the `site` capability (owners). Data `lib/data/site.ts` and `lib/data/siteShows.ts`, saves `lib/saves/site.ts`, `siteShows.ts`, `siteOrder.ts`, `siteDown.ts` and `siteHistory.ts`, browser side `public/js/site-upload.js`, `site-shows.js` and `site-order.js` |
| Admin | `admin/people/page.tsx`, `settings/page.tsx`, `log/page.tsx`, `data/page.tsx` (all need the `admin` capability); route files `admin/route.ts` (`/admin` redirect, GET), `people/add`, `people/[id]`, `people/[id]/[state]`, `settings/[key]`, `data/backup` (POST to Hono), `data/export.json`, `data/[file]` (CSV, GET to Hono) | Data from `lib/data/admin.ts`, tab bar, help panels and settings fields in `components/admin.tsx`. Money and pool settings post as a normal page load (`data-full`) so their confirm page shows |
| Help | `help/page.tsx` (the Help center), `help/[...slug]/page.tsx` (one guide; slugs have slashes, so a catch-all) | Guides live in `components/help.tsx` (`HELP`, `visibleHelp(role)`): one per tool, each with the capability it needs. An unknown guide or one your role can't see is "Not here" |

### `lib/` (shared Next.js code)

- `session.ts` — the one door to Cloudflare and sign-in for pages: `cf()` (bindings), `currentUser()`, `requireCap()`, `getMode()`, `pageTitle()`, `getNonce()`.
- `security.ts` — the security headers and per-request script nonce (CSP) on every response. Applied by `custom-worker.ts`; it also clears the one-time message cookie on page loads.
- `data/shows.ts` — Shows data: `SHOW_SQL`, `stageOf()`, `loadBoard()`, `loadShowPage()` (every word on the show page, worked out once), `getShow()`, `shortDate()`.
- `data/contacts.ts` — Contacts data: types, labels, queries, `readContact()`.
- `data/radar.ts` — Tour radar data: `radarRules()`, `loadDates()`, `coverage()` (artist name → agent, used by Shows and Contacts too), the filters and `matches()`, `loadRadarPage()`, `loadDatePage()`, and the digest (`digestDay()`, `digestText()`, `loadDigest()`). Flag rules are in `lib/radar/flags.ts`.
- `data/deals.ts` — Deal Desk list and pool ledger: `poolBalance()`, `loadDealList()`, `loadLedger()`. One event's data is `getDeal()` in `lib/deals/store.ts`; the maths is `public/js/dealmath.js` (shared with the browser).
- `data/site.ts` — uploads for the site: limits, `loadUploads()`, `loadMedia()`. `converter.ts` — talks to the converter Worker; `checkConverter()` runs when someone opens The site and writes down finished jobs, so nothing has to stay open while it converts.
- `data/siteShows.ts` — the site's shows: `loadSiteShows()`, `loadSiteShow()`, and `exportShow()`, which gives a show as the site's own `show.json` and `media.json`. `site/first-shows.json` — the shows that were on the site before BUNKER (made by `scripts/site-shows.mjs`); `tests/site-shows.mjs` checks BUNKER against the site's code and files.
- `site/posted.ts` — the two files the site gets: `prepare()` makes a show, `publicFile()` and `kitFile()` the files, `changes()` says in words what's different from what's on the site. Turnout, capacity and tickets sold are only in the press kit file: `onlyPublic()` throws on any field that isn't on its lists, and `tests/site-posted.mjs` (part of `npm run check`) tries to get them through. With `--site <folder>` it also compares every field with the site's own `lib/shows.ts`.
- `data/sitePosts.ts` — drafts: `draftOf()` (one show), `prepareAll()` (all of them), `toCheck()` (what's missing). Until BUNKER can post, "on the site" means `site/first-shows.json`.
- `data/siteHistory.ts` — a show's history and Undo. A change is a `Patch`: every value it touched, before and after. `commit()` in `saves/siteHistory.ts` writes the patch and remembers it in one go; `reverse()` makes the patch that puts it back, or says why not (changed again since, deleted, show is down). A new kind of change on a show should go through `commit()` so it can be undone.
- `saves/siteDown.ts` — taking down, bringing back, deleting for good. `clearOld()` deletes what was taken down over 30 days ago; it runs when someone opens The site, and nightly if backups are on.
- `format.ts` — `fmtDate()`.
- `data/promo.ts` — Promo kit data: `TABS`, `TAB_HELP`, `linkBase()`, `slugOwner()`, `freeSlug()`, `loadPromo()` (also creates the kit row the first time a kit opens), `loadPromoList()`, `loadPromoPage()`. Copy, timeline and flyer specs are in `lib/promo/content.ts`.
- `data/admin.ts` — Admin data: `SEATS`, `LOG_PAGE`, `tableNames()` (also used by the downloads in `lib/saves/adminData.ts`), `loadPeople()`, `loadSettings()`, `loadLog()`, `loadDataPage()`.
- `data/shows.ts` also has `loadTrail()` for the trail on radar, deal and promo pages of a show.
- `actions.ts` — how every save and download is answered: `act(cap, handler, ids)` runs the save check (same-origin for form posts), sign-in, the role check and digit-only ids, then the handler, with a small `c` (`env`, `req`, `get('user')`, `redirect`, `notFound`, `body`) and `flash(c, …)`. `notFound()` redirects (303) to `/not-here`, which Next draws as the 404 "Not here" page. Saves live in `saves/<tool>.ts`; each route file is `export const POST = act('tools', fn, ['id'])`.

### Shared code that used to live in `src/`

Now all in `lib/`: `auth.ts` (`signIn()`), `roles.ts` (`can`, `ROLE_INFO`), `db.ts` (settings, change log), `flash.ts` (`parseFlash`, `Flash`, `Undo`), `types.ts`, `whats-new.ts` (`APP_VERSION`), `initials.ts`, `backup.ts` (`exportAll`, `toCsv`, `nightlyBackup`, used by the Admin downloads and the Cloudflare timer), `deals/store.ts` (reading, saving, `applyForm`, `diffSummary`, statuses), `deals/sample.ts` (the practice event), `radar/flags.ts` (flag rules: act now, too late, coming up, SXSW, Texas run), `promo/content.ts` (timeline, captions, flyer specs).

### `components/`

- `Shell.tsx` — the page frame for Next.js pages (menu, header, ? panel, footer, pop-up area). 

- `deals/editor.tsx`, `deals/print.tsx` — the Deal Desk editor and the offer letter / statements (React). `deals/island.tsx` writes them out as plain HTML (`html()`, `<Island>`) using `react-dom/server.edge` (Next blocks `react-dom/server` in server components), so React never hydrates the editor: `public/js/deals.js` rewrites numbers, clones the row `<template>`s and swaps in the preview, which would otherwise make React redraw the page. `deals/DealsScript.tsx` loads `deals.js` after hydration. `html()` also drops React's image-preload `<link>` hints.
- `promo.tsx`, `radar.tsx`, `contacts.tsx`, `trail.tsx`, `parts.tsx` — per-tool pieces. `parts.tsx` has `Card`, `FlashBanner`, `When`.

### `public/` (served as is)

- `css/app.css` — the only stylesheet. Colours are variables for dark and light (`html[data-mode=…]`).
- `js/app.js` — saving in place (fetch, then Idiomorph), toasts, the confirm box (`ask()`), the leave guard (`html[data-dirty]`), copy buttons, printing one document (`printDoc`).
- `js/deals.js` — the Deal Desk's live numbers and document previews. `js/dealmath.js` — the money maths, also imported by the server.
- `js/vendor/idiomorph.js`, `brand/` (logo), `robots.txt`.

### Server side and operations

- `custom-worker.ts` — the Cloudflare entry point: OpenNext's `fetch` wrapped in `lib/security.ts`, plus the nightly `scheduled` backup. (Not `proxy.ts`: OpenNext calls Node.js proxy support experimental.)
- `converter/` — the `soc-converter` Worker (container with ffmpeg and libvips); its own `wrangler.jsonc` and README. BUNKER reaches it through the `CONVERTER` binding only.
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
| `npm run check` | Type check, and the test that keeps turnout out of the public file |
| `npm run db:migrate:local` / `:remote` | Apply migrations |
| `npm run types` | Regenerate `worker-configuration.d.ts` after changing `wrangler.jsonc` |

---

## How a request is answered

```
Browser ──▶ Cloudflare Worker (custom-worker.ts: security headers, cron `scheduled` → lib/backup.ts)
              └─▶ Next.js (OpenNext)
                    ├─ pages in app/ (read lib/data/*, draw components/*)
                    ├─ route files in app/**/route.ts (saves, downloads, QR codes: lib/actions.ts + lib/saves/*)
                    └─▶ D1 (and R2 for backups)
```

Public addresses (no sign-in): `/healthz` (plain `ok`) and `/no-access` (a bare page; 401, or 403 for a role problem).

Adding a save: write the handler in `lib/saves/<tool>.ts`, then a route file `export const POST = act('tools', fn, ['id'])`. Any route that accepts a POST must go through `act` (or `sameOriginOk`) so the same-origin check applies.

The move from Hono (finished 2026-12-21) was checked by replaying the same requests against the old and new versions on separate copies of one database: statuses, redirects, message cookies, file bytes and every table matched.

Things to know:

- Next.js pages use plain `<a href>` links, not `next/link`, so moving between pages is a normal page load.
- `app.js` runs on every page. It changes `data-mode` on `<html>`, so `<html>` and `<body>` carry `suppressHydrationWarning`.
- `npm run dev` doesn't run `custom-worker.ts`, so there are no security headers there. `npm run preview` does.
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
| `venue_door_pct` | REAL | venue's % of ticket money after sales tax (door split), taken off with costs; frozen on lock; default 0 (0017) |
| `own_show` | INTEGER | 1 = our own show: no offer letter/agent step, $0 acts and free tickets can lock; default 0 (0017) |
| `tax_mode` | TEXT | one of `on_top`, `included`; default `on_top` |
| `tax_rate` | REAL | default 8.25 |
| `pool_shares` | INTEGER | the pool takes a profit share like a backer; default 1 |
| `tiers_json` | TEXT | [{name, qty, price, vip, sold}]; default `[]` |
| `costs_json` | TEXT | [{name, budget, actual, paid_by, receipt}]; default `[]` |
| `backers_json` | TEXT | [{name, pool, amount, kind, value, max, min, risk, note}]; default `[]` |
| `artists_json` | TEXT | [{name, role (headliner, co, support, dj), pay (vs or flat), fee, pct, bonus_at, bonus_amount, deposit, agent_name, agent_email}] in billing order; default `[]` (added in `0010`; older shows read as one headliner) |
| `agent_name`, `agent_email` | TEXT | the lead artist's agent, for the offer letter; default empty (added in `0009`) |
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
| `address`, `capacity`, `usual_terms` | TEXT, INTEGER, TEXT | for venues; fill the Deal Desk when picked (added in `0009`) |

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
| `plan_id` | INTEGER | the promo plan for this show; empty = the default plan (added in `0013`) |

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

### `promo_plans`

From `migrations/0013_promo_plans.sql`. Seeded with "Afterparty, 5 weeks" (the default).

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `name` | TEXT | unique, any case |
| `steps_json` | TEXT | [{key, title, days, when (before, day, after), text}]; a tick in `promo_checks` follows the step `key` |
| `is_default` | INTEGER | 1 for the one plan new shows use |
| `updated_by`, `updated_at` | TEXT |  |

### `deal_templates`

From `migrations/0011_deal_templates.sql`. Seeded with "Afterparty, 450 cap" (from the Dec 19 offer).

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `name` | TEXT | unique, any case |
| `body_json` | TEXT | tiers, costs, fees, venue, capacity, terms, artist deal kinds; never names, fees, dates or backers (`cleanBody` in `lib/deals/templates.ts`) |
| `uses` | INTEGER | how many events started from it |
| `created_by`, `created_at` | TEXT |  |

### `message_templates`

From `migrations/0012_message_templates.sql`. Seeded with "Agent: first offer", "Agent: follow-up", "Venue: hold a date".

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `name` | TEXT |  |
| `for_kind` | TEXT | which contact type it's offered first for; `any` by default |
| `subject`, `body` | TEXT | with `{placeholders}` (list in `lib/data/messages.ts`) |
| `sort` | INTEGER | order in the picker |
| `updated_by`, `updated_at` | TEXT |  |

### `show_files`

From `migrations/0016_show_files.sql`. Flyer pictures for a show; the file itself is in R2 (`FILES`). Saves in `lib/saves/files.ts`, data in `lib/data/files.ts`.

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER | |
| `event_id` | INTEGER | the show (events.id) |
| `kind` | TEXT | `flyer` |
| `r2_key` | TEXT | where the picture is in R2 |
| `name`, `type`, `size` | TEXT, TEXT, INTEGER | file name, `image/png` / `image/jpeg` / `image/webp`, bytes |
| `is_cover` | INTEGER | 1 = the show's cover |
| `added_by`, `added_at` | TEXT | |

### `site_media`

From `migrations/0018_site_media.sql`. Photos and clips for sonsofcrisis.com. Files are in R2 (`SITE`, bucket `site-originals`) under `folder`: `original`, plus `2048.jpg` `1280.jpg` `640.jpg` (photo) or `clip.mp4` `poster.jpg` (clip).

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER | also the job number at the converter |
| `kind` | TEXT | `photo` or `clip`; guessed from the name, corrected by the converter |
| `name`, `size` | TEXT, INTEGER | the original's file name and bytes |
| `print` | TEXT | SHA-256 of the size, first and last 256 KB; finds a stopped or repeated upload |
| `folder` | TEXT | key prefix in the bucket |
| `state` | TEXT | `uploading` → `queued` → `working` → `ready` or `failed` (`error` says why) |
| `upload_id` | TEXT | R2's multipart id while `uploading`; R2 drops unfinished uploads after 7 days |
| `w`, `h`, `seconds`, `web_size` | | the web copies; `from_w`, `from_h` are the original |
| `added_by`, `added_at` | TEXT | |
| `show_id` | INTEGER | the show it's in, or NULL |
| `file` | TEXT | its permanent name there, `photos/05.jpg`; given when it's ready, never used twice in a show |
| `pos` | INTEGER | its place in the order, lowest first |

| `down_at`, `down_by` | TEXT | taken down: left out of everything the show has, deleted for good 30 days later (0020) |
| `main_state` | TEXT | a main video's extra copies: NULL (never made), `making`, `ready` or `failed` (0020) |

A `size` of 0 means it was copied from the site, so there is no original. A show's main video is the clip whose `file` is `reel.mp4`; it also has `phone.mp4`, `loop.mp4`, `loop-phone.mp4` and `first.jpg`, and its `poster.jpg` is from the middle. The clip that was the main video before gets the next clip number.

### `site_shows` and `site_credits`

From `migrations/0019_site_shows.sql`, where every column is explained. The columns follow the site's `show.json`; `attendance`, `attendance_est`, `capacity` and `tickets_sold` are for the press kit only and must never reach a public file. `on_site` = 1 locks `address`; `copying` = 1 while its files are still being copied; `down_at` = the whole show is taken down. `site_credits` links `media_id` to a contact.

### `site_history`

From `migrations/0020_site_order.sql`. One row per change to a show; `id` is the row in `change_log` that has who and when. `what` is the change in words, `patch` is JSON (`Patch` in `lib/data/siteHistory.ts`) or NULL when it can't be undone, `undone_at` is set by Undo.

`site_parts` (`media_id`, `n`, `etag`): the 8 MB pieces that have arrived, deleted when the upload is finished.

### `show_access`

From `migrations/0014_show_access.sql`. Step 1 of partner and backer logins: who outside SOC is on which show. Managed by
owners on the show page (`app/shows/[id]`, saves in `lib/saves/showAccess.ts`, routes `act('admin')`). Nobody listed can
sign in yet.

| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | primary key |
| `event_id` | INTEGER | the show; rows go when a draft is deleted |
| `email` | TEXT | any case; unique per show |
| `name` | TEXT | person or crew name |
| `part` | TEXT | `partner` or `backer` |
| `can_edit` | INTEGER | partners: 1 = may edit this show's promo kit |
| `backer_line` | TEXT | backers: the name of their backer line on the deal |
| `split_kind` | TEXT | partners: `''` (none), `pct` or `flat` (0015) |
| `split_value` | REAL | partners: the % or the set payout in dollars |
| `added_by`, `added_at` | TEXT |  |

### `settings` keys

Groups and keys (values are edited in Admin → Settings; `sensitive` ones ask to confirm):

- `money.*` — `sales_tax_rate`, `tax_mode`, `ticket_platform_fee`, `card_fee`, `default_deal_type`
- `pool.*` — `counts_as_backer`, `default_terms`, `fixed_return_pct`, `return_cap_pct`, `min_balance_warning`
- `radar.*` — `digest_day`, `digest_time`, `act_now_min_weeks`, `act_now_max_weeks`, `digest_recipients`, `sxsw_start`, `sxsw_end`
- `contacts.quiet_after_days`
- `promo.*` — `link_base`, `default_budget`, `social_pct`, `print_pct`

The full list with labels and hints is in the `INSERT INTO settings` statements of the migrations (`0006` removed `promo.utm_source_default`).
