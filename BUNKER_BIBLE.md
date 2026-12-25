# 📖 THE BUNKER BIBLE
### Complete Reference for Understanding, Changing and Rebuilding BUNKER

> Version 1.0 · written 2026-12-20, updated at v0.9.0 (the move to Next.js is finished)  
> This document holds everything needed to understand BUNKER end to end: what it is for, the stack, the data, every tool, the patterns every change follows, and the decisions behind them.

> **How to read it.** Read sections 1 to 4 first: they're the whole picture in plain words. Sections 5 to 11 are the reference. Section 12 is the move to Next.js and section 13 is how to move hosts. Section 14 is the dated decision log; add to it whenever something is decided. The code-level map is [CODEBASE.md](CODEBASE.md). Running it (Cloudflare, sign-in, backups, rollback, costs) is [docs/OWNERS-HANDBOOK.md](docs/OWNERS-HANDBOOK.md). The entry point for all docs is [docs/INDEX.md](docs/INDEX.md).

---

## 1. WHAT IS BUNKER?

### Vision
One private place where SONSOFCRISIS runs every show, from spotting a tour date to paying everyone after the night.

### Mission
Replace the spreadsheets, notes apps and DMs with tools that know how a SOC show works: the offer maths, the Texas tax, the backers and the pool, the street team, the promo timeline.

### Who uses it
Michael and Josh (owners) and trusted crew today. Partners, street team and backers have roles ready but get no screens yet.

### What makes it different
- **Show-first.** Everything hangs off a show (a Deal Desk event). The Shows board (`/shows`) shows where each one stands; the home page sums up the next show, this week and the SOC Fund, then shows up to four cards each of Coming up (booked: to settle first, then by date) and In the works (offers: dated, undated, then past-dated). Settled shows stay on the board. Several promo steps for one show collapse into one This week line.
- **The money is exact.** The Deal Desk maths (`public/js/dealmath.js`) runs the same in the browser and on the server, and a locked or settled event freezes its numbers so later setting changes never rewrite history.
- **Nothing is lost.** Every change is written to a change log that can't be edited or deleted.
- **Private by default.** Two locks: Cloudflare Access, then the app's own People list.

---

## 2. TECH STACK

| Tool | Version | Why |
|---|---|---|
| **Next.js** | 16.5.3 (App Router, Turbopack) | The same framework as the main SOC site, so one setup to learn |
| **React** | 19.3.1 | Next.js's UI library |
| **TypeScript** | 7 | Fewer mistakes |
| **OpenNext for Cloudflare** (`@opennextjs/cloudflare`) | 1.21.2 | Runs the Next.js app on Cloudflare Workers |
| **Cloudflare Workers** | n/a | Hosting, $0 on the free plan |
| **Cloudflare D1** | n/a | The database (SQLite). Binding name `DB` |
| **Cloudflare Access** | n/a | The login wall (Google or emailed code) |
| `jose` | 6 | Checks the Cloudflare Access sign-in token |
| `qrcode-generator` | 2 | QR codes in the Promo kit |
| Idiomorph | 0.8 | Updates only the changed part of a page after a save (`public/js/vendor/`) |

No CSS framework: one stylesheet, `public/css/app.css`, with dark and light colours as CSS variables.

### Dev Setup
```bash
npm install
npm run db:migrate:local      # creates the local database
npm run dev                   # http://127.0.0.1:8787
```
`npm run dev` uses the local database in `.wrangler/state` and the settings in `.dev.vars` (copy `.dev.vars.example`). `DEV_USER_EMAIL` there signs you in as that person, and only works on 127.0.0.1 or localhost.

To run the real Cloudflare build on your computer: `npm run preview`.

---

## 3. ENVIRONMENT VARIABLES

Plain settings live in `wrangler.jsonc` under `vars`. Secrets live in Cloudflare (Worker → Settings → Variables and Secrets), and locally in `.dev.vars`, which is never committed.

| Name | Where | What it does |
|---|---|---|
| `APP_NAME`, `ORG_NAME` | `wrangler.jsonc` | Names shown in the app |
| `APP_HOST` | `wrangler.jsonc` | The app's address, `bunker.sonsofcrisis.com` |
| `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` | `wrangler.jsonc` | Which Cloudflare Access app signs people in. Set: team `shrill-river-b7c0` and the BUNKER app's AUD tag (handbook section 3) |
| `BOOTSTRAP_OWNERS` | Cloudflare secret, only for a first sign-in; `.dev.vars` locally | Emails that become owners on first sign-in, only while there are fewer owners than emails listed. A secret so no email is in the repo: set it, sign in, delete it. Used once on 2026-12-21; not set now |
| `CF_ACCESS_TOKEN` | Cloudflare secret (set 2026-12-23) | Account › Access: Apps and Policies › Edit. `lib/accessSync.ts` adds/removes emails on the BUNKER app's allow policy (found by `ACCESS_AUD`, prefers "BUNKER people") when Admin › People adds or turns someone on/off. Never removes an active owner, never empties the list. Unset locally, so local adds just say "add by hand". Test: `node tests/access-sync.mjs` (fake Cloudflare) |
| `GUEST_LOGINS` | not set anywhere yet | `on` lets partners into the shows they're listed on (`lib/showGate.ts`). Off online until partner logins launch (step 5). Set it in `.dev.vars` only to run `node tests/show-locks.mjs --guests` |
| `DEV_USER_EMAIL` | `.dev.vars` only | Local sign-in. Ignored anywhere but 127.0.0.1 and localhost |
| `DB` | binding | The D1 database |
| `BACKUPS` | binding, not on yet | R2 bucket for nightly backups |
| `FILES` | binding in `wrangler.jsonc` on branch `flyers`; bucket `bunker-files` not created yet | Flyer pictures (`show_files`). Create the bucket in Cloudflare before that branch goes live, or the deploy fails |

Only `lib/session.ts`, `lib/auth.ts`, `lib/actions.ts` and the data modules read these. New code reads them through one module (section 8, "One door to Cloudflare").

---

## 4. HOW A SHOW FLOWS THROUGH BUNKER

```
Tour radar date ──send to pipeline──▶ Deal Desk event (draft)
                                         │ Mark as sent
                                         ▼
                                       sent ──Lock offer──▶ locked ──Settle──▶ settled
                                         │                    │
                                         │                    └─▶ Promo kit (links, QR, captions, street team)
                                         └─▶ cancelled
Contacts notes can point at the event (contact_touches.event_id).
```

The Shows board turns that into five stages: **Spotted** (open radar dates worth an offer), **Offer** (draft or sent), **Booked** (locked), **Promo** (locked and announced), **Settled**. The rule is `stageOf()` in `src/shows/index.tsx`.

---

## 5. DATABASE SCHEMA

The database's shape is the numbered SQL files in `migrations/`, applied in order. Never edit an applied migration; add a new numbered file. Field by field detail is in [CODEBASE.md](CODEBASE.md#database-schema).

| Table | What one row is | Links to |
|---|---|---|
| `people` | Someone who can sign in, with a role | |
| `settings` | One shared number or choice (tax rate, deal defaults, radar windows, promo base address) | |
| `change_log` | One change anyone made. Can't be edited or deleted (database triggers) | `event_id` |
| `events` | A show: the offer, tickets, costs, backers, and the frozen locked and settled numbers | |
| `pool_ledger` | Money into or out of the SOC pool | `event_id` |
| `radar_artists` | An artist on the watchlist | |
| `radar_dates` | A tour date for a watched artist | `artist_id`, `event_id` once sent to the Deal Desk |
| `radar_sweeps` | A weekly manual check of one ticket site | |
| `contacts` | An agent, venue, promoter, crew member and so on | `covers` names artists |
| `contact_touches` | A note or message with a contact | `contact_id`, `event_id` |
| `promo` | A show's promo kit (created the first time its promo page opens) | `event_id` |
| `promo_links` | A tracked link tag (channel, street team member, partner) | `event_id` |
| `promo_checks` | A ticked item on the promo timeline or flyer checklist | `event_id` |
| `promo_plans` | A promo timeline: its steps (key, title, days, before/day/after, text). One is the default | `promo.plan_id` picks one per show |
| `deal_templates` | A saved starting point for New event: tiers, costs, fees, venue, artist deal kind; never names, fees, dates or backers | |
| `show_access` | A partner or backer on a show (email, part, partner edit switch, backer line). Nobody here can sign in yet | `event_id` |
| `site_shows` | A show on sonsofcrisis.com: its facts, press kit numbers, cover and link | `event_id`, `host_id` → contacts |
| `site_media` | A photo or clip for sonsofcrisis.com; the files are in R2 (`SITE`) | `show_id` |
| `site_credits` | Who shot a photo or clip | `media_id`, `contact_id` |
| `site_history` | A change to a show on The site, with every value before and after, for History and Undo | `show_id`, same `id` as `change_log` |
| `site_parts` | A piece of an upload that has arrived; gone once it's finished | `media_id` |
| `message_templates` | Wording for Write a message on a contact (subject and body with `{placeholders}`), edited in Admin › Messages | |

Money is stored in dollars as numbers. Tickets, costs, backers and artists are JSON lists inside `events` (`tiers_json`, `costs_json`, `backers_json`, `artists_json`; the first headliner also fills the older single-artist columns). Dates are `YYYY-MM-DD` text; times are UTC ISO text.

---

## 6. FILE STRUCTURE

```
SOC-BUNKER/
├── app/                      Next.js pages (App Router)
│   ├── layout.tsx            <head>, fonts, scripts, colour mode
│   ├── page.tsx              "/" home: next show, this week, SOC Fund, show cards (lib/data/home.ts)
│   ├── shows/[id]/page.tsx   one show's page
│   ├── contacts/             Contacts pages and saves (route files)
│   ├── radar/                Tour radar: board, date page, digest, saves
│   ├── deals/                Deal Desk: list, pool ledger, editor, letter preview, saves
│   ├── promo/                Promo kit: event list and the 7-tab kit, saves, QR codes
│   ├── help/                 Help center and its guides (the guides are in components/help.tsx)
│   ├── admin/                Admin: people, settings, change log, data, saves, downloads
│   ├── no-access/route.tsx   the public "no access" page (401, or 403 for a role)
│   └── healthz/route.ts      plain `ok` for uptime checks
├── components/               Shell.tsx (page frame), parts.tsx, contacts.tsx, radar.tsx, promo.tsx, trail.tsx, admin.tsx, help.tsx, deals/ (editor, letter, statements)
├── lib/                      Shared code
│   ├── session.ts            sign-in, bindings, colour mode for pages
│   ├── actions.ts            how saves and downloads are answered (`act`): same-origin check, sign-in, role, ids
│   ├── saves/                one file per tool: the save handlers
│   ├── security.ts           security headers + CSP nonce on every response
│   ├── auth.ts, roles.ts, db.ts, flash.ts, types.ts, whats-new.ts, backup.ts, format.ts, initials.ts
│   ├── data/                 shows.ts, contacts.ts, radar.ts, promo.ts, deals.ts, admin.ts (queries and labels, no markup)
│   └── deals/, radar/, promo/   store.ts and sample.ts, flags.ts, content.ts (money logic, flag rules, promo copy)
├── public/                   CSS, browser scripts, logo, robots.txt
│   ├── css/app.css
│   └── js/app.js, deals.js, dealmath.js, vendor/idiomorph.js
├── converter/                soc-converter: photos and clips to web copies (its own Worker, see its README)
├── migrations/               numbered SQL files
├── docs/                     INDEX.md, OWNERS-HANDBOOK.md
├── custom-worker.ts          Cloudflare entry: the Next.js app plus the nightly timer
├── next.config.ts, open-next.config.ts, wrangler.jsonc
├── BUNKER_BIBLE.md           this file
└── CODEBASE.md               the code map
```

---

## 7. DESIGN SYSTEM

### Colours and modes
Dark is the default; light is one tap away (the sun or moon button by your name). The choice is kept in the `soc-mode` cookie so the first paint is right. Colours are CSS variables at the top of `app.css` (`--bg`, `--card`, `--ink`, `--muted`, `--line`, `--accent` lime `#C6F432`), with a light set under `[data-mode=light]`. The mode change eases over 0.3 s and is skipped when the device asks for reduced motion.

### Type
Headings in Archivo (wide, heavy), body in Geist at 14 px. Sizes are set once in `app.css`; don't set font sizes on single pages.

### Patterns
- **Card:** `Card` in `components/parts.tsx`. Rounded panel with a small title.
- **Pill:** `span.pill` plus `p-ok`, `p-info`, `p-warn`, `p-out`. Status only, never as a button.
- **Tabs:** `.seg` row; on phones it scrolls so the current tab stays in view.
- **Toasts:** messages pop up at the bottom (`#toasts`), never browser alerts.
- **Confirm box:** in-app box (`ask()` in `app.js`) for anything that deletes or locks.
- **Trail:** "Shows › show › tool" at the top of every tool page for a show, with buttons to jump to the same show elsewhere.
- **Hover tips:** `data-tip` on anything (an empty one uses the aria-label), and every icon-only button, gets one shared tip box (`app.js` "Hover tips"). Money words use `Term` in `components/parts.tsx` (dotted underline). Hover waits 350ms; keyboard focus shows it at once; on a phone press and hold.
- **Stacked cards:** a column of cards sits in `.stack` (14px gap). A plain `div` wrapper has no gap, which is how cards ended up touching.
- **Help panel:** slides in from the right with the page dimming, and slides out on ×, Esc or a click outside (`openHelp`/`closeHelp` in `app.js`); always closes within 300ms even if the browser cuts the animation. Reduced motion: no slide.

### The design pass (done before showing any change)
Check at phone (375), laptop (1280) and wide (1440), in dark and light: text wrapping, alignment, pills touching, duplicate information, empty space, wrong status, and dimmed items that look broken.

---

## 8. KEY PATTERNS

### One door to the database
Pages never write SQL inline in their markup. Each tool keeps its queries in one place (`lib/data/<tool>.ts` for reading, `lib/saves/<tool>.ts` for saving, `lib/deals/store.ts` for the Deal Desk event). This is what makes a later move to Postgres a driver swap (section 13).

### One door to Cloudflare
Only `lib/session.ts`, `lib/actions.ts` and the data and auth modules touch Cloudflare bindings. Pages get what they need from those modules.

### Sign-in and roles
`lib/auth.ts` checks the Cloudflare Access token, then the `people` table. `lib/roles.ts` says what each role can do (`can(user, 'tools')`). Every page and every save checks; hiding a button is never the only check.

| Role | Can |
|---|---|
| Owner | Everything, including Admin. There are always at least two |
| Crew | Every tool. No Admin, no restoring backups, no changing shared numbers |
| Partner, Street team, Backer | Roles exist; their screens come later |

**Per-show lock (partners and backers).** Owners list who is on each show (`show_access`, the "Partners and backers" card on a show page). `lib/showGate.ts` `guestMay(env, person, eventId, need)` decides: owners and crew always pass; a partner passes only for a show they're listed on as a partner, only for `promo-view` (promo page, QR) or `promo-edit` (promo saves, and only with editing on), and only when `GUEST_LOGINS` is `on`. Backers pass nothing here. Their own pages are `app/backed/[id]` and `app/backed/[id]/statement` (settled shows only), plus their list on the home page; those use `backerLine()` (role backer, listed as a backer, guest logins on) and `lib/data/backed.ts`, which builds everything from their own backer line, matched by name. Other backers, the SOC Fund, fees and costs never leave the server, and the show's profit appears only when their payout is a share of it (`pct` or `pro`). If their line was renamed on the deal they see "Being updated", never someone else's numbers. Pages use `requireShow(id, need)` (`lib/session.ts`); saves pass the need as `act`'s 4th argument. Page titles (`generateMetadata`) check too, so a show's name never leaks. Refusals go to `/no-access?why=show`.

**Flyers.** `show_files` rows (0016) plus pictures in R2 (`FILES`, key `flyers/<event>/<uuid>`). Upload, cover and remove are `/promo/[id]/flyers…` (`lib/saves/files.ts`, `act('tools', …, 'promo-edit')`); pictures are only sent by `GET /promo/[id]/flyers/[fid]` (`'promo-view'`), so the same show check applies; never a public bucket link. Type is checked from the first bytes (PNG, JPEG, WebP only; no SVG), 10 MB, 12 a show. A show with flyers always has one cover. Deleting a draft deletes its flyers. Partners can upload when their promo editing is on, and pictures only for now (both picked for Michael by the coordinator, 2026-12-22; easy to change).

**Partners.** `app/partner/[id]` (offer and settlement tabs, read-only), `app/partner/[id]/statement` (settled only), their list on the home page, and the show's promo kit (`/promo/[id]`, wrapped in a disabled fieldset when they can't edit; links into owners' tools hidden). Data in `lib/data/partner.ts`; backers appear only as a total. A partner's split (`show_access.split_kind` `pct` or `flat`, `split_value`) is worked out in `lib/partnerSplit.ts`: out of what's left after backers are paid; % splits share it (scaled down if over 100%), then set payouts take what's still left in the order added. A set payout gets only what's left (Michael, 2026-12-22). The maths is `partnerShares()` in dealmath.js; `payouts()` (used by `settle()`, the what-if table and the live page) takes the partners' total out of the SOC Fund's share, so the Deal Desk, statements and the ledger show the fund after partners (Michael, 2026-12-23). `getDeal` loads the splits as `d.partners`; the page passes them to deals.js in `#deal-partners`.

**The lock test.** `node tests/show-locks.mjs` (and `--guests` with `GUEST_LOGINS=on`) knocks on every page and route in `app/` as a partner, a backer and street team, with mismatched list rows, on a show they're on and one they're not, and expects "not allowed" everywhere except home, Help and a partner's own promo kit. It runs against the test copy (`npm run dev:test`, port 8788, with its own copy of the local data in `.wrangler-test`), so it never changes what's on 8787; for `--guests`, start the test copy with `GUEST_LOGINS=on` in `.dev.vars`, then put `.dev.vars` back. It switches the DEV_USER_EMAIL person's role in the test copy and makes two throwaway shows, then puts everything back. Run it after any change to routes or roles; a new route is picked up automatically.

### Saving in place
A save sends the form in the background, then updates only what changed (Idiomorph). A toast says what happened. If the page has unsaved changes and you try to leave, it asks first. With JavaScript off, forms still work with full page loads.

### Every change is logged
Every save writes a `change_log` row: who, which tool, what, old and new values. `diffSummary` in `lib/deals/store.ts` writes the plain-language summary.

### Frozen money
Locking an offer copies its numbers into `locked_json`; settling copies the final numbers into `settled_json`. Statements and the Shows page read the frozen copy, so changing the tax rate later never rewrites a settled show.

### Security
Saves must come from the app's own pages (Origin check). Pages send a strict Content Security Policy, deny framing and ask search engines to stay out.

---

## 9. THE TOOLS (COMPLETE REFERENCE)

| Tool | Address | For | Where the code is |
|---|---|---|---|
| Home | `/` | Next show, what's due this week (contact follow-ups, unticked promo steps on booked shows, late ones from the last 7 days), the SOC Fund balance and last two lines, and the shows as plain name cards (flyer pictures later) | `app/page.tsx`, `lib/data/home.ts` |
| Shows | `/shows`, `/shows/:id` | The board of every show by stage; one page per show with its progress, tiles and next steps | `app/page.tsx`, `app/shows/`, `lib/data/shows.ts`  |
| Deal Desk | `/deals`, `/deals/:id` | Offers with one or more artists (or our own show: `own_show`, no offer letter, $0 acts and free tickets can lock), tickets, costs, a venue door split (`venue_door_pct`, % of ticket money after tax), backers, settlement, offer letter, statements, the pool, deal templates (New event picker, Save as template) | `app/deals/`, `components/deals/`, `lib/data/deals.ts`, templates in `lib/deals/templates.ts` `lib/saves/templates.ts`; saves in `lib/saves/deals.ts`, `lib/deals/store.ts` and the maths in `public/js/dealmath.js` |
| Tour radar | `/radar` | Watchlist, tour dates with flags, the weekly digest, send to the Deal Desk | `app/radar/`, `lib/data/radar.ts` `lib/saves/radar.ts`, flag rules in `lib/radar/flags.ts` |
| Contacts | `/contacts` | Agents, venues, promoters, crew; notes, follow-ups, who covers which artist; Write a message from a template | `app/contacts/`, `lib/data/contacts.ts` `lib/saves/contacts.ts`, messages in `lib/data/messages.ts` `public/js/messages.js` |
| Promo kit | `/promo/:id` | Tracked links and QR codes, flyer checks, captions, timeline from a promo plan, street team, budget; `/promo/plans` edits the plans | `app/promo/`, `lib/data/promo.ts` `lib/saves/promo.ts` (saves, QR codes); copy in `lib/promo/content.ts`; plans in `lib/promo/plans.ts` `lib/saves/promoPlans.ts` |
| The site | `/site`, `/site/shows/:id`, `/site/:id` | Owners: the shows on the site with facts, credits and order (copied in from the site once); send photos and clips from the phone (in pieces, carries on after a dropped signal), see the web copies, download; drag into order, cover, main video, take down (kept 30 days), history with Undo; drafts (what the site doesn't have yet, what's missing) and a preview that looks like the site. Posting to sonsofcrisis.com comes next (plan: claude.ai/artifact/11WCANGEucQhCNTBRT6APH) | `app/site/`, `lib/data/site.ts` `lib/data/siteShows.ts` `lib/saves/site.ts` `lib/data/siteHistory.ts` `lib/saves/site*.ts` `public/js/site-upload.js` `public/js/site-shows.js` `public/js/site-order.js`; the converter is its own Worker in `converter/`, reached through `lib/converter.ts` |
| Help | `/help` | A guide per tool and What's new | `app/help/`, `components/help.tsx` `lib/whats-new.ts` |
| Admin | `/admin` | People, settings, message wording, change log, data and backups | `app/admin/`, `components/admin.tsx`, `lib/data/admin.ts` `lib/saves/admin*.ts` (saves, downloads), `lib/backup.ts` (nightly backup), confirm page at `app/admin/settings/confirm` |

Every screen has a **?** button that opens its help page. When a screen changes, its help page and What's new change in the same commit.

---

## 10. EVENT STATUS LIFECYCLE

| Status | Means | Who moves it | What freezes |
|---|---|---|---|
| `draft` | Being worked out | New event, or Delete event to remove it | nothing |
| `sent` | Offer sent to the agent | Mark as sent (saves edits too) | nothing |
| `locked` | Offer agreed | Lock offer (asks first; records the pool's money in). Unlock reverses it | `locked_json` |
| `settled` | The night is paid out | Lock settlement (asks first; records the pool payout). Reopen reverses it | `settled_json` |
| `cancelled` | Not happening | Allowed by the database and shown everywhere, but no button sets it yet | nothing |

Every status change and its ledger entry is written to `change_log`; reversals are new ledger rows, never deletions.

---

## 11. RULES EVERY CHANGE FOLLOWS

1. Work on a branch; `main` only changes through a pull request.
2. Never commit `.dev.vars`, keys or real data.
3. A new field means a new numbered migration.
4. A change to a screen updates its help page, What's new, and this Bible or CODEBASE.md where it describes that screen.
5. Do the design pass (section 7) before showing it.
6. Money changes are checked to the cent against a settled sample.
7. Anything that deletes or locks asks first in the in-app box.

---

## 12. THE MOVE TO NEXT.JS (2026-12-20 to 2026-12-21, branch `nextjs`)

BUNKER was built with Hono. It moved to Next.js one tool at a time, and worked fully at every step. **Hono is now gone**: no `src/` folder, no bridge, no `hono` package. The old version is still on `main` and tagged `v0.7.0-hono`; going back is one deploy of that tag, with nothing lost (no table or field changed).

- Each step was checked by running the same requests against the old and new versions, each on its own copy of the database: pages word for word; for saves, statuses, redirects, message cookies, file bytes and every table. Deal Desk money was checked to the cent.
- Known differences from the old version: a save for something that doesn't exist redirects (303) to `/not-here` (the 404 "Not here" page); the money/pool setting confirm step is a page at `/admin/settings/confirm`; a GET on a save address is 405; the security headers are on every response.

| Step | Status |
|---|---|
| 1. Foundation: Next.js on Cloudflare with a bridge | Done 2026-12-20 |
| 2. Docs | Done 2026-12-20 |
| 3. Shows | Done 2026-12-20 |
| 4. Contacts | Done 2026-12-20 (saves 2026-12-21) |
| 5. Tour radar | Done 2026-12-21 |
| 6. Promo kit | Done 2026-12-21 |
| 7. Deal Desk (checked to the cent) | Done 2026-12-21 |
| 8. Admin | Done 2026-12-21 |
| 9. Help | Done 2026-12-21 |
| 10. Remove Hono (saves as route files, `/no-access`, `/healthz`, backups, bridge and `src/` deleted) | Done 2026-12-21. Waiting for Michael's check on Cloudflare with real data |

---

## 13. MOVING HOSTS LATER

BUNKER can move to another host, for example Vercel with Postgres, without a rewrite:

1. **Data:** Admin → Data → Download JSON, or `npx wrangler d1 export soc-bunker --remote --output=bunker.sql`. Turn the migrations into Postgres ones (mostly `INTEGER PRIMARY KEY AUTOINCREMENT` → `serial`, text dates stay text) and load the data.
2. **Database code:** swap the D1 calls in the data layer for a Postgres client. Pages don't change.
3. **Sign-in:** replace the Cloudflare Access check in `lib/auth.ts` with Auth.js or Clerk. Roles stay in the `people` table.
4. **Timers:** the nightly backup becomes a Vercel Cron call to a route.
5. **Config:** `wrangler.jsonc` vars become the host's environment variables.
6. **Security headers:** move `withSecurity()` from `custom-worker.ts` into Next.js's `proxy.ts` (`lib/security.ts` already has the rules).

---

## 14. DECISIONS LOG

| Date | Decision | Why |
|---|---|---|
| 2026-12-25 | The site gets two files, one public and one for the press kit; the public one is made from a fixed list of fields and refuses anything else | Turnout must never be public, even if a field is added later without thinking of it |
| 2026-12-25 | Something in a show is taken down first (kept 30 days) and only then deleted for good | A slip never costs a photo; the plan Michael approved |
| 2026-12-24 | Post to sonsofcrisis.com from BUNKER: posts go live right away (preview and Undo), owners only at first, no credit is a warning, booking in the second version; Cloudflare paid plan OK | Michael's picks on the plan; built in steps, uploads first |
| 2026-12-24 | A credit on the site is a person in Contacts (name and Instagram), not typed text | One people list for credits, Contacts, booking and the creative directory (Michael) |
| 2026-12-24 | The converter is its own Worker with a container, and phones upload through BUNKER in 8 MB pieces | A converter problem can't stop BUNKER; no storage keys to keep or rotate |
| 2026-12-22 | Partner and backer logins: partners view the shows they share, with editing turned on per show; backers see only their own money, terms and payout | Michael's call; plan before any build |
| 2026-12-21 | Live at bunker.sonsofcrisis.com: Workers Builds from `main`, Access with email codes; owners Michael and Josh | Pushing `main` now puts changes live, so work happens on branches |
| 2026-12-21 | First owners come from a Cloudflare secret, deleted after use | Keeps emails out of the repo |
| 2026-12-21 | Sign-in page logo is hosted on the public site (sonsofcrisis.com/soc-logo-dark.png) | No exception needed in BUNKER's login wall |
| 2026-12-21 | Deal templates, message templates and promo plans are rows owners can edit, not code | Change the wording and steps without a developer |
| 2026-12-21 | More than one artist per show; flat fees first, each % of the net after them | Real shows have support acts |
| 2026-12-20 | Move to Next.js (OpenNext on Cloudflare) rather than React Router | Matches the main SOC site; Cloudflare support via OpenNext is enough for a small internal tool |
| 2026-12-20 | Security headers for Next.js pages live in `custom-worker.ts`, not `proxy.ts` | OpenNext's support for Node.js proxy is experimental; move it to `proxy.ts` on another host |
| 2026-12-20 | Move tool by tool behind a bridge, not a rewrite (the bridge is now removed) | The app keeps working at every step; old code is reused; fewer mistakes |
| 2026-12-22 | Our own show and venue door split | Michael wants to throw shows without an artist offer; door splits are common for those |
| 2026-12-20 | Shows board becomes the home page | The tools didn't show how they relate; a show ties them together |
| 2026-12-22 | New home page; the board moves to `/shows` | Michael liked the home page design (canvas: claude.ai/artifact/RAEA3qCUGzcWjLtJN23F2k) |
| 2026-12-20 | Offer letter and Statements are Deal Desk tabs | They broke the flow as separate pages |
| 2026-12 | In-app toasts and confirm box instead of browser alerts | Browser alerts look broken and block the page |
| 2026-12 | Locked and settled numbers are frozen copies | Later setting changes must never rewrite history |
| 2026-12 | Two locks: Cloudflare Access plus the People list | Access keeps strangers out; the list controls roles |
| 2026-12 | Cloudflare (Workers, D1, Access) | $0 at this size, login wall included |

---

## 15. WHAT'S WAITING

- Partner and backer logins: steps 1 to 4 (who's on which show, the locks and their test, the backer view, the partner view) built on branch `show-people`; next one-step invites, then switching `GUEST_LOGINS` on.
- Partner payouts aren't taken out of the SOC Fund's share on the Deal Desk or in the SOC Fund ledger yet (needs Michael's OK: it changes the money maths).
- Nightly backups to R2, and preview addresses behind Access.
- Optional: Google sign-in next to email codes.
- Ticketmaster and SeatGeek keys, and Resend for the digest email.
- Link tracking on sonsofcrisis.com for `?from=` links.
- The real promo budget split.
