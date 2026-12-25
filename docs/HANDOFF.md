# HANDOFF: pick up where the last session stopped

Read this first if you are a new Claude session (or a new account) picking up BUNKER.
Keep it current: update it in the same commit as every finished step.

Last updated: 2026-12-25 (The site, step 4)

## Who this is for

The owner is **Michael** (GitHub `michaeloni`). Repo: `github.com/michaeloni/SOC-BUNKER`.
Use his git identity for commits: `git -c user.name=michaeloni commit ...`.

## Where things stand

**Live at https://bunker.sonsofcrisis.com since 2026-12-21 (v0.9.1).** Workers Builds deploys every push to `main`,
so work goes on a branch and is merged only on Michael's yes; Michael pushes. Online D1 has migrations 0001 to 0013.
Access: team `shrill-river-b7c0`, email codes. Two owners: Michael and Josh (each added in both the Access policy and
Admin › People). `BOOTSTRAP_OWNERS` is not set (it's a secret, used once). The sign-in page logo comes from
sonsofcrisis.com/soc-logo-dark.png. Next build: partner and backer logins, plan first (BUNKER_BIBLE.md section 15).

BUNKER now runs entirely on Next.js (OpenNext on Cloudflare, same D1 database, same
Cloudflare Access sign-in). **Hono is gone** (cutover done 2026-12-21): no `src/`, no bridge, no
`hono` package. Merged into `main` on 2026-12-21 with Michael's OK, so `main` and `nextjs` are the same
(no version tag yet). The old Hono version is kept as the tag `v0.7.0-hono` for rolling back. See BUNKER_BIBLE.md section 12 and CODEBASE.md "How a request is answered".

| Step | Status |
|---|---|
| Next.js foundation | Done |
| Docs (Bible, CODEBASE, INDEX) | Done |
| Shows, Contacts, Tour radar, Promo kit, Deal Desk, Admin, Help | Done (see below) |
| Delete Hono (saves as route handlers, `/no-access`, `/healthz`, backups, bridge and `src/` removed) | **Done, 2026-12-21.** Checked against `main` on Michael's real local data: 547 Deal Desk figures identical to the cent, letter and statements (also from unsaved edits) identical, 108 other pages identical. Merged into `main` with his OK |

Autosave gets built during the move (planned, not started).

## Contacts: what's done and what's left

Done (committed):
- `lib/data/contacts.ts` (types, labels, queries, `readContact`), `components/contacts.tsx`
  (Tabs, PersonCard, ContactForm, help), `components/parts.tsx` (Card, FlashBanner).
- Pages: `app/contacts/` Today, `people/`, `covers/`, `new/`, `[id]/`. All 37 Contacts pages
  match v0.7.0 (text, links, classes, form fields) in dev and in the Cloudflare build.
- Saves are Next.js route handlers (`lib/saves/contacts.ts`, wrapped by `act()` in `lib/actions.ts`):
  `app/contacts/add`, `starter`, `export.csv`, `[id]/save|touch|followup-done|archive`. The add form posts
  to `/contacts/add` (a POST to `/contacts` would land on the page).
- The "Saved." message: `takeFlash()` in `lib/session.ts`; `lib/security.ts` clears the cookie.
  FlashBanner and the `#toasts` box use `dangerouslySetInnerHTML` because app.js changes them
  before React starts (otherwise React error #418 and a full redraw).
- Browser-checked in the Cloudflare build: add, log a touch, save, follow-up done, archive,
  undo, theme switch, ? panel. No overflow at 375/1280/1440. The test contact was removed;
  its 6 change-log lines stay (the log can't be deleted, by design).

## Tour radar: what's done and what's left

Done: `lib/data/radar.ts` (data, filters, digest), `components/radar.tsx`, `components/trail.tsx`
(React show trail; `loadTrail()` in `lib/data/shows.ts`), pages `app/radar/` (board, `dates/[id]`, `digest`),
bridge route files for all 12 saves, `isNextPage()` updated, Hono GET routes deleted (`src/radar/index.tsx`
is saves only). `coverage()`, `loadDates()` and `radarRules()` now live in `lib/data/radar.ts`.
Checked in `next dev` against the pre-move build (the commit before this one, served by Hono through the
bridge) on one shared local database: all 8 board filters, 4 date pages and the digest match (title, text,
links, classes, form fields); add artist, add date, save, pass, reopen, sweep (filter kept), copy, delete
all work; no console errors; no page overflow at 375/1280/1440, dark and light.

Notes for the next session:
- Not re-run in the Cloudflare build (`opennextjs-cloudflare build`), and the cloud container's local
  data was a fresh seed, not Michael's. Do one build-and-look on his machine before pushing to `main`.
- Fixed 2026-12-21: at 1280 the date table's box scrolled sideways, so "Send to Deal Desk" and the
  last filter tab ("Sent or passed") are partly cut off until scrolled. It was the same in the old version.
  Fixing it changes the look, so mock it up and wait for his "go".
- Existing, not from this move: the shared "Not here" page logs a React "script tag" console error
  (also on `/shows/999` and `/contacts/9999`).

## Promo kit: what's done and what's left

Done: `lib/data/promo.ts`, `components/promo.tsx` (all 7 tabs), pages `app/promo/` (list, `[id]`), bridge route
files for the 4 saves and the QR codes (GET), `isNextPage()` updated, Hono GET pages deleted
(`src/promo/index.tsx` is saves and QR only). `loadPromo()` (also creates the kit row on first open) is
shared by the page and the Hono saves.
Checked in `next dev` against the commit before this one (served by Hono through the bridge), one shared
local database: the list and all 7 tabs (plus a bad `?tab=`) on 3 kits (announced, draft with no date,
practice show) show no differences (text, links, classes, form fields); QR files are byte-identical;
first-open row creation matches. Browser: short name (bad, duplicate, valid), no-change save, partners,
add/remove/undo a link, copy, tick flyers/timeline, budget, street team add/remove, QR download. No new
console errors; no overflow at 375/1280/1440, dark and light.

Notes:
- Not re-run in the Cloudflare build; data was a fresh seed. Do one build-and-look on Michael's machine.
- Fixed 2026-12-21: the Short name input's `pattern="[a-z0-9-]{2,40}"` is an invalid regex in current
  browsers (they log it and skip the check; the server still checks). Fix is `[a-z0-9\-]{2,40}`; it makes the
  browser check start working, so it's his call.

## Deal Desk: done (list, pool ledger, editor, letter and statements, preview)

Where: `lib/data/deals.ts`, `app/deals/` (list, `pool`, `[id]`, and `[id]/preview/[doc]`, which is a Next route handler),
`components/deals/` (editor, print, island, DealsScript), `lib/format.ts` (`fmtDate`), `When` in `components/parts.tsx`.
Hono's `src/deals/index.tsx` is saves only (`new`, `sample`, `pool/entry`, `:id/save|lock|unlock|settle|reopen|sent|delete`),
reached through bridge route files; `applyForm()` moved into `src/deals/store.ts` so the preview and the saves share it.
`src/deals/editor.tsx`, `print.tsx` and `src/shows/` (Hono `showTrail`) are deleted.

How the editor works: the React editor is written out as plain HTML by `components/deals/island.tsx`
(`react-dom/server.edge`; Next blocks `react-dom/server` in server components) so React never hydrates it, and
`public/js/deals.js` (loaded by `DealsScript` after hydration) owns that DOM as before. Anything new in the
editor must keep that: no client state in it.

Checked against the commit before each stage (Hono, through the bridge) on one shared local database with 14 events
(draft, sent, locked, settled, cancelled; every backer kind; both tax modes; pool shares on/off; over capacity;
odd characters): all 5 views of every event show no differences (text, links, classes, form fields); 38 live-number
dumps (typing, tab switches, add/remove tier/cost/backer, letter and statements preview from unsaved edits) are
identical; 17 preview responses are identical (modified forms, settled/cancelled, 404s, the 403 without an Origin);
saves (save, mark sent, lock, unlock, relock, settle, reopen, delete) give the same messages and statuses and the
same ledger lines. Also run in the real Cloudflare build (`opennextjs-cloudflare build` + `wrangler dev`) under
the real CSP: same pages, same live numbers, preview works, console clean.

Notes for the next session:
- Needs Michael's real events: compare a real settled show's numbers in this build and in the old one before `main`.
- Fixed 2026-12-21 (was also in v0.7.0): deleting a draft failed with a 500 (FOREIGN KEY) once the event has pool-ledger lines
  (lock then unlock writes two) or a promo kit row (opening the Promo kit creates one). Fix: delete or detach those rows
  in the same batch, or mark the event cancelled instead. Not changed here (it changes behavior): his call.
- `preview` re-implements Hono's `csrf()` check (Origin must match Host). Any new Next route that accepts a POST needs it.
- `FlashBanner` and `#toasts` have `suppressHydrationWarning`: app.js lifts the banner before React finishes, and the
  heavier Deal Desk page made React's dev-only warning show up.
- Existing, unchanged: the "Not here" page's console error, the duplicate "Deleted." message (pop-up and banner).

## How each tool moves (pattern from Shows and Contacts)

1. Data and labels into `lib/data/<tool>.ts`; no markup there.
2. GET pages into `app/<tool>/...`, markup copied exactly (React: `className`,
   `defaultValue`, `defaultChecked`, `key`, option text as one string).
3. Saves stay in Hono for now. Any address under a new page folder that Hono must still answer
   needs a `route.ts` that re-exports `legacy` (a POST to a page address renders the page and saves nothing).
4. Add the page addresses to `isNextPage()` in `lib/security.ts`.
5. Delete the moved GET routes from Hono.
6. Check with the compare scripts, browser saves, layout at 375/1280/1440, then docs and commit.

## How to run and check

Commands run in `C:\Users\micha\Desktop\SONSOFCRISIS-INC\SOC-BUNKER`.

- `npm run dev`: Next.js on http://localhost:8787 (127.0.0.1 works too: it is in `allowedDevOrigins`). No security headers here.
- `npx opennextjs-cloudflare build` then `npx wrangler dev --port 8789`: the real
  Cloudflare build. Stop wrangler before rebuilding (it locks `.open-next`).
- Old version to compare against: `SOC-BUNKER-backups/old` (a copy of `v0.7.0-hono`), run
  `npx wrangler dev --port 8788 --persist-to ../../SOC-BUNKER/.wrangler/state` there.
  All three share one local database; requests at the same moment can hit SQLITE_BUSY
  (not a bug, rerun).
- `.dev.vars` has `DEV_USER_EMAIL` so you're signed in locally. Never commit it.
- `npx tsc --noEmit` must pass.

Check before every commit: each moved page matches the old one (title, text, links,
classes), saves work, no console errors, nothing sticks out at 375, 1280 and 1440 wide,
in dark and light. Signed-out visitors still go to `/no-access`.

Local data to leave alone: show 5 "2hollis afterparty" (offer sent), show 1 (settled
practice sample), blank drafts 3 and 6. A backup of the local data from before the move
is in `SOC-BUNKER-backups/state-2026-12-20-before-nextjs`.

## Michael's rules

- Plan first. Mock it up before building anything new that changes how it looks, and wait for his "go".
- Make no mistakes: check everything before saying it's done.
- Keep token use lean: move what exists, don't rewrite it.
- Phone and desktop, dark and light, every time. Do a design pass (wrapping, alignment,
  spacing, duplicate info, things that look broken) before showing him.
- Follow the design system in BUNKER_BIBLE.md section 7 (styles live in `public/css/app.css`).
- Docs are part of done: update the Bible, CODEBASE.md, this file and What's new in the same commit.
- Commit after each tool. Michael normally pushes himself (`git push origin main nextjs`);
  when he asks a session to push, push `nextjs` only.
- Ask him before any Cloudflare change, and before creating repos. Never commit secrets.
- He's often away: skip anything that needs his click and list it for him.

## Admin: done (people, settings, change log, data and backups)

Where: `lib/data/admin.ts`, `components/admin.tsx` (tab bar, help panels, settings `Field`), `app/admin/{people,settings,log,data}/page.tsx`.
Hono's `src/admin/` is now saves and downloads only (`people.tsx`, `settings.tsx`, `data.tsx`; `log.tsx` is deleted), reached
through bridge route files (`app/admin/route.ts` for the `/admin` redirect, `people/add`, `people/[id]`, `people/[id]/[state]`,
`settings/[key]`, `data/backup`, `data/export.json`, `data/[file]`). `nightlyBackup()`/`exportAll()` stay in `src/admin/data.tsx`
(the Cloudflare timer uses them). The "Confirm this change" page is still a Hono page; it goes when Hono goes.

Checked against the commit before (Hono, through the bridge) on one shared local database (6 people in several roles
and states, every settings group changed, a 240-row change log): people, settings, 3 log pages, each log filter, empty
filter and data page show no differences (text, links, classes, form fields); CSV downloads are byte-identical and the JSON
export matches (apart from its timestamp); 404s match; as a crew member all four pages, the downloads and every save go
to the "no access" page, as before. Browser saves: add (valid, duplicate, bad email), rename, role change, last-owner
block, turn off with the confirm pop-up and on again, seats count, a normal setting, an unchanged value, an invalid value,
a money setting with its confirm page (Yes and Cancel), a yes/no setting. No overflow at 375/1280/1440, dark and light;
console clean. Also run in the real Cloudflare build (`opennextjs-cloudflare build` + `wrangler dev`): pages, downloads,
add person, confirm flow and change log work under the real CSP.

Bug found and fixed (also in v0.7.0): with JavaScript on, saving a money or pool setting showed "Not here" instead of the
"Confirm this change" page. `app.js` saw the answer arrive at a different address and reloaded it with GET. Those settings'
forms now carry `data-full` (post as a normal page load), so the confirm page shows. No change to how anything looks.

Notes for the next session:
- Not checkable locally: the R2 `BACKUPS` bucket (only the "Not switched on yet" state was compared). With the bucket on, check
  the "last backup" time and "Back up now" on Michael's Cloudflare build.
- Pages redirect to "no access" with a 307 (Next) where Hono used a 302; the destination is the same.

## Help: done

Where: `components/help.tsx` (all 20 guides as React, `HELP`, `visibleHelp(role)`), `app/help/page.tsx` (Help center),
`app/help/[...slug]/page.tsx` (one guide; `notFound()` for an unknown slug or a guide your role can't see).
`src/help/pages.tsx` and Hono's two Help routes are deleted. New guides go in `components/help.tsx`.

Checked against the commit before: the Help center and all 20 guides as an owner, and as crew (the 4 admin guides are
"Not here" in both), plus `/help/nope`, `/help/admin`, `/help/deal-desk`: no differences (text, links, classes) apart from
React text-node splits. The `?` panel links on Deal Desk, Radar, Admin, Contacts and Promo pages all open (200). No overflow
at 375/1280/1440 dark and light; console clean; also fine in the real Cloudflare build.
Existing quirk, same as `/shows/999`: Next draws "Not here" in the app frame, but the browser tab title is just "BUNKER".

## Removing Hono: done (stages 0 to 5 tool by tool, then the cutover)

- Stage 0 done: `lib/actions.ts` (`act(cap, handler, ids)` runs the save check like Hono's csrf(), sign-in, role check; a small `c`
  with `env`, `req`, `redirect`, `notFound`, `body`, `get('user')`; `flash(c, ...)` sets the same cookie) so each save's logic
  is moved line for line. Saves live in `lib/saves/<tool>.ts`; each route file is `export const POST = act('tools', fn, ['id'])`.
  `c.notFound()` redirects (303) to `/not-here`, which Next draws as the 404 "Not here" page.
- Stage 1 done: Contacts saves (`lib/saves/contacts.ts`; `src/contacts` deleted).
- Stage 2 done: Tour radar saves (`lib/saves/radar.ts`). Stage 3 done: Promo kit saves and QR codes (`lib/saves/promo.ts`).
- Stage 4 done: Admin saves, downloads and backup (`lib/saves/admin{People,Settings,Data}.ts`, `lib/backup.ts` holds `exportAll`,
  `toCsv`, `nightlyBackup`). The settings save sends a money/pool change to a React page, `/admin/settings/confirm?key=&value=`
  (`app/admin/settings/confirm/page.tsx`), instead of answering with a page; "Yes, change it" posts back with `confirm=yes`.
  That also makes the settings forms save in place again (the earlier `data-full` fix is no longer needed and is gone).
- Stage 5 done: Deal Desk saves (`lib/saves/deals.ts`; the money logic is untouched: same code, moved line for line).
- `lib/security.ts` now also puts the security headers and a no-nonce CSP on saves, downloads and redirects (Hono used to).
- Replay check (scratchpad `h/run.sh`): the same requests (good, bad, unknown ids, no/foreign Origin, multipart, text/plain,
  JSON, owner and crew) against the old version and the new one, each on its own copy of the database: statuses, redirects,
  message cookies, file bytes (CSV, JSON, QR) and every table (events, pool ledger, change log, ...) must match. Result for
  Contacts, Radar, Promo, Admin and the Deal Desk (53 requests incl. lock, unlock, settle, reopen, delete; owner and crew):
  identical, except the expected differences below. Also browser-checked, and run in the real Cloudflare build.
- Expected differences from the old behaviour: (1) a save for something that doesn't exist redirects (303) to `/not-here`,
  which Next draws as the 404 "Not here" page (was a 404 page at the same address); (2) the money/pool setting confirm step
  (above); (3) a GET on a save address is 405 (it was already 405 for the moved ones).
- Cutover done (Michael's go): `/healthz` (`app/healthz/route.ts`, plain `ok`) and `/no-access` (`app/no-access/route.tsx`, public, bare
  HTML page; 401, or 403 for a role problem) are Next. Deleted `app/[...path]`, `lib/legacy.ts`, `isNextPage()`, all of `src/`, the
  `hono` dependency and the Hono JSX setting. The code that was still needed moved to `lib/`: `auth`, `db`, `flash`, `roles`, `types`,
  `whats-new`, `initials`, `deals/store.ts`, `deals/sample.ts`, `radar/flags.ts`, `promo/content.ts`; `ago`/`formatExact` are in `lib/format.ts`.
  `custom-worker.ts` `scheduled` calls `nightlyBackup()` in `lib/backup.ts`. `lib/security.ts` puts the nonce CSP and the headers on
  every response. The letter preview route uses `sameOriginOk` from `lib/actions.ts`.
- Cutover checks: ~45 addresses old vs new (all tools, Help, Admin, confirm page, `/no-access` reasons, `/healthz`, 404s): same text
  (only React's "v 0.8.0" text split differs); replays of Contacts 31, Radar 39, Promo 35, Admin 50, Deal Desk 53 (owner and crew)
  requests: 0 differences in responses and in every table; `tsc` clean; real `opennextjs-cloudflare build` run under `wrangler dev`
  with an R2 BACKUPS binding (temporary test config, not committed): `/healthz`, `/no-access`, 404, pages OK, CSP nonce, noindex,
  "Back up now" writes a file, `/__scheduled` writes "Nightly backup saved"; browser flows for Deal Desk, pool, Radar, Promo clean.
- Still to check, by Michael, on Cloudflare with real data: a real settled Deal Desk show, People, backups to the real R2 bucket,
  `/no-access` and `/healthz`. Version bumped to v0.9.0 with a What's new line (Michael's go). Still open: tag `v0.9.0` and open a pull request (nothing merged to `main`).
- Done (Michael's go): the phone dead space. A short page (Confirm page, "Not here") no longer stretches the top bar: the page grid
  is `grid-template-rows:auto 1fr` under 900px (`public/css/app.css`). Checked at 375/600/899/1280, dark and light: top bar 64px on
  every page, menu opens as before, desktop untouched.

## Cloudflare database

`wrangler.jsonc` now has the real D1 database id (`soc-bunker`, created by Michael, still empty: run
`npm run db:migrate:remote` when setting it up). `preview_database_id` keeps the old placeholder id so local
development keeps using the existing local copy of his data (local data is stored per id).

## Fixes, 2026-12-21 (branch `fix/open-bugs`)

- Deleting a draft: its promo kit (`promo`, `promo_links`, `promo_checks`) is deleted with it, and its pool ledger
  lines are kept but unlinked (`event_id` NULL), so pool history and balance don't change (`lib/saves/deals.ts` `remove`).
- Promo short name: `pattern="[A-Za-z0-9\-]{2,40}"` (capitals allowed because the save lowercases) plus a `title`,
  so the browser check works.
- Promo short name: the address prefix and the typed text share one box (`.prefixed` in `app.css`), so a long prefix
  no longer covers the text. `.affix` stays for short prefixes like `$`.
- Promo partner crews: a chip input (`[data-chips]`, code in `public/js/app.js` "Chips"). The hidden `partners` field
  holds the chips comma separated; text typed but not yet a chip is sent as `partners_new` and added on save
  (duplicates ignored, any case). It's a `div.f`, not a `label`, so clicking the title can't press a chip's ×.
- Tour radar: the watchlist and sweep column moves under the table below 1360px wide (was 1100), so the filters and
  the table fit at laptop width (`public/css/app.css`).

## Contacts › People: sort and filters (branch `contacts-sort-filter`)

Filters `rel`, `due` (late / week / none), `covers` (one artist, whole-name match) and `sort` + `dir` live in the
address with the old `q`, `kind`, `owner`, `view`. Sorts are a fixed list (`SORTS` in `lib/data/contacts.ts`);
empty values go last either way. Table headers are sort links (`.th-sort`); the Sort menu does the same on phones and in cards.

## Promo partner crews ↔ Contacts (branch `crews-contacts`)

Partners stay a comma separated text field; the link is by name (any case) to active Contacts of type collective or crew
(`crews` in `loadPromoPage`). Suggestions are a `<datalist id="crew-list">`; picking one makes a chip at once. Unknown
names get a dashed chip with + → `/contacts/new?kind=collective&name=…` (the new-contact page reads `name` and `kind`).
Renaming a contact breaks the link until the partner name matches again.

## Contacts links elsewhere (branch `contacts-links`)

`components/contactLinks.tsx` (ContactHint, ContactLink, PeopleList) + `loadContactRefs()` in `lib/data/contacts.ts`.
Deal Desk: Venue (venue contacts), Artist (artist contacts, plus "Covered by" from `loadCovers`), Lineup (each name),
backer names (any contact); the editor `Field` takes `list` and `hint`. Promo street team: suggestions from crew
contacts and a link under each person. Links show the saved value and open in a new tab. Checked: all 1,125 money and
percent figures on deals 1 and 5 (every view) identical to `main`.

## Excel downloads (branch `excel-exports`)

`lib/xlsx.ts` writes .xlsx with no package (stored zip + XML, inline strings, 10 styles). `lib/saves/excel.ts`:
`/deals/:id/settlement.xlsx` (Settlement + Backers sheets, same rows as the statements) and
`/deals/pool/payouts.xlsx?year=` (Shows, Backer payouts, 1099 check, Pool ledger). Money cells are read back from
`M.money2`, so they equal the app to the cent; checked against the statements and the pool balance, and opened in Excel.
1099-NEC limit: `necThreshold()` ($600 to 2025, $2,000 from 2026; update it when the IRS sets the 2027 figure).
Each download writes a change-log line.

## "Pool" is called the SOC Fund on screen

Only what people read changed. Code, database columns, setting keys, routes (`/deals/pool`) and help slugs still say pool.
`FUND` and `fundLabel()` are in `lib/deals/store.ts`: the SOC's backer always shows as SOC Fund, and ledger lines written
before the rename are shown with the new wording. Migration `0007_soc_fund_names.sql` renames two setting labels
(applied locally; it goes to Cloudflare with `npm run db:migrate:remote`).
Same idea for Tour radar → Touring near us, Covers → Represents, Short name → Link name, Share by money in → Split by
what they put in, Seats used → Logins used: screen words only; routes (`/radar`, `/contacts/covers`), columns and help
slugs keep the old names. Migration `0008_plain_labels.sql` updates two setting hints.

## Waiting on Michael

Cloudflare setup, Ticketmaster/SeatGeek keys and Resend, link tracking on the site,
the real budget split, and deleting blank drafts 3 and 6.

## Fill in from Contacts (branch `autofill`, on top of `excel-exports`)

Migration `0009_autofill.sql`: contacts get `address`, `capacity`, `usual_terms`; events get `agent_name`, `agent_email`
(applied locally; Cloudflare needs `npm run db:migrate:remote`). `loadDealLookup()` (lib/data/contacts.ts) gives the
editor venues, agents/managers by who they represent, and each backer's newest terms from other deals; it's embedded as
`[data-lookup]` and used by `fillFromContacts()` in public/js/deals.js. Rules: only empty boxes (capacity 0 counts as
empty), otherwise a "Use saved details" button; Undo on every fill; never on locked/settled deals; backer terms only on
click and never the amount; nothing saved until Save. `POST /contacts/quick` (JSON) adds a venue or agent from a deal and
returns the existing one if the name is already there. New deals get `buyerFor()` (user name, ORG_NAME). Offer letter
and email address the agent; promo group texts and the flyer check include the venue address.
Checked: all 1,425 money and percent figures on deals 1, 5 and 9 (every view) identical before and after; fills tested
in Chrome at localhost and 127.0.0.1, settled deal untouched, phone width without overflow.

## More than one artist (branch `multi-artist`, on top of `autofill`)

Migration `0010_artists.sql` adds `events.artists_json` (`'[]'` = saved before this). `Artist` and `legacyArtists()`,
`leadOf()`, `mirrorLead()` are in lib/deals/store.ts: `unpack()` turns `'[]'` into one headliner row from the old
columns, and every save mirrors the lead artist (first headliner/co-headliner) back into `artist`, `guarantee`,
`artist_pct`, bonus, `deposit` and agent, so lists, the promo kit, search and Touring near us keep reading one name.
dealmath.js: `artistsOf()` (same fallback), `run()` takes flat fees off first and gives each vs artist
max(guarantee, % × (net − flat fees)) + bonus; returns `flat`, `pctNet`, `artists[]`. `versusPoint(d, i)`,
`guaranteed()`, `deposits()`, `artistLines()`, `artistDeal()`, `settle().dues`. With one artist every number is the
same calculation as before (flat = 0), and all 1,425 money/percent figures on deals 1, 5 and 9 were checked identical
(the only change on the page is three new totals in the Artists card).
Letters: `forArtist(d, i)` in components/deals/print.tsx; one letter per artist (`data-artist`, picker
`[data-letter-pick]`, emails `#offer-email-<i>`); a hidden letter isn't printed (app.js drops `[hidden]`).
Statements: one settlement page per artist. Locked offers freeze the artist rows except agent name and email.
Touring near us tracks its own watchlist, not deal artists, so it didn't need a change.

## Deal templates (branch `multi-artist`)
- Migration 0011 adds `deal_templates` (name unique, `body_json`, `uses`) and seeds "Afterparty, 450 cap" from the Dec 19 offer, so it's there on a fresh online database too. Remote needs `npm run db:migrate:remote`.
- What a template may hold is in lib/deals/templates.ts (`cleanBody`, `toTemplate`, `fromTemplate`): tiers (no sold), cost budgets (no actuals or payers), fee and tax, SOC Fund rule, venue name, address, capacity and terms, city, age, and per act only role, pay type and %. Never names, guarantees, fees, bonuses, deposits, agents, dates, backers or notes.
- New event (lib/saves/deals.ts `newEvent`) takes an optional `template` id from the picker on /deals and counts a use. Save, rename and delete are in lib/saves/templates.ts, routes /deals/[id]/template and /deals/templates/[tid]/rename|delete. All are logged.
- The picker is a `<details class="pick-menu">`; app.js closes it on an outside click or Escape.
- Also on this branch: the Artists card restyle (row header with number, name, role badge and pay at a sellout; `data-lead`/`data-top`), and the break-even gauge (`breakEvenView` in dealmath.js: no arc at 0%, a plain message when there's nothing to cover, VIP note only with a VIP tier).

## Message templates (branch `multi-artist`)
- Migration 0012 adds `message_templates` (name, for_kind, subject, body, sort) with three starters: agent first offer, agent follow-up, venue hold. Remote needs `npm run db:migrate:remote`.
- Contact page card "Write a message" (app/contacts/[id]/page.tsx) gets templates and deals from lib/data/messages.ts; public/js/messages.js fills {placeholders} live (loaded by components/PageScript.tsx). Missing values show as [word] with a note. Copy uses app.js [data-copy]; Email is a mailto. Nothing is sent.
- Start picks: agents/managers start on the first agent message, venues on a venue one; the deal is the one where the contact is an artist's agent, else one with an artist they represent, else (venues) one at that venue.
- Admin › Messages (owners) edits, adds and deletes them; saves in lib/saves/adminMessages.ts, all logged with old and new wording.

## Promo plans (branch `multi-artist`)
- Migration 0013 adds `promo_plans` (name, steps_json, is_default) seeded with "Afterparty, 5 weeks" (the old fixed TIMELINE), and `promo.plan_id` (NULL = default plan). Remote needs `npm run db:migrate:remote`.
- lib/promo/plans.ts: `cleanSteps` (keys kept, new ones from the title, sorted by day), `loadPlans`, `planFor` (kit's plan, else default, else TIMELINE), `whenText`. Ticks are `promo_checks` "step:<key>", so a renamed step keeps its tick.
- /promo/plans page (tools role) with saves in lib/saves/promoPlans.ts (add as a copy, save, make default, delete; the default can't be deleted, its shows fall back). Row add/remove in public/js/promo-plans.js copies the hidden `[data-step-proto]` row (a `<template>` caused hydration mismatches).
- A show picks its plan on the Timeline tab (`setPlan` in lib/saves/promo.ts, route /promo/[id]/plan). The promo list's "Next step" uses each kit's plan.
- Contacts starter list trimmed to 22 (Michael's call, 2026-12-21); partner crew suggestions include promoters.
- Agent picker: deals.js `agentsFor(artist)` returns every agent covering the artist (managers only when there's no agent); with more than one, the fill note offers a button per agent instead of filling one. Starter list sets city '' for THE.TEAM agents and deadAir.

## Polish (branch `polish`)

- Tour radar watchlist empty state: `.watch-empty` adds 16px under the "Add the starter artists" button so it no longer touches the add-an-artist box. Other empty states checked: their buttons already sit on `.mt`.
- `public/brand/soc-logo-light.svg` and `.png` (800px, transparent): off-white (#F2F2EE) logo for the Cloudflare Access sign-in page. The sign-in page loads the copy on the public site, https://sonsofcrisis.com/soc-logo-dark.png (experiment001 `public/`, near-black on a 5:1 transparent canvas because the Access card is white; added with Michael's OK), so BUNKER's login wall needs no exception.
- Hover tips (Michael OK'd the mockup https://claude.ai/artifact/V4tkNeaYSqrEGHDxMmSZW8): one shared box in `public/js/app.js`
  ("Hover tips") for anything with `data-tip` (empty `data-tip` uses the aria-label) and every icon-only button
  (`.ibtn[aria-label]` except the phone menu button, `button.x[aria-label]`). Hover: 350ms pause. Keyboard focus: at
  once, and the term gets `aria-describedby="tipbox"`. Touch: press-and-hold 500ms, hidden on release, and that press
  doesn't click. Esc, scroll and resize hide it. The box stays inside the screen and moves below when there's no room
  above. Words: `Term` in `components/parts.tsx` (dotted underline, focusable); `Field` and `sel` in the Deal Desk editor
  take a `tip`. `Card` titles accept JSX. The old CSS-only `.info` tip is gone; the (i) dots use the same box. Each
  money tip was checked against `public/js/dealmath.js`. Version 0.9.1.
- Contact page: the left column wrapper is `.stack` (14px gap, the shared rule for cards stacked in a column), so Log a touch and Write a message no longer touch. A scan of every tool page at 1400px and 390px (cards, forms, buttons and inputs less than 8px apart) found no other real cases: the rest were closed `<details>` and settings rows with dividers.
- Help panel motion (branch `help-motion`): it had no animation, so the panel and its dimmed backdrop appeared in one frame (measured: no layout shift and no scrollbar jump; one dropped frame from the blur). Now `.help-panel[open]` slides in (260ms) with the backdrop fading, and `closeHelp()` in `public/js/app.js` adds `.out` to slide it out, then closes on `animationend` or after 300ms at most, so a cut-off animation still closes it. Escape goes through the same path (the dialog `cancel` event is caught). Phone menu (`.side.open .nav`) eases open. Reduced motion: none of it. The confirm box and pop-up messages already had motion.
- Partner and backer logins, step 1 (branch `show-people`, plan https://claude.ai/artifact/QjgajxG1S32fXsksYyPhpX, Michael OK'd 2026-12-22 with these choices: backers see their own numbers, plus the show's profit only when their payout is a share of it; partners see only the backers' total; partner editing = that show's promo kit only; BUNKER keeps the Cloudflare list in step). Done: `show_access` table (0014), owner-only "Partners and backers" card on the show page (add by email, partner or backer, backer matched to a named backer line, edit switch, remove; all logged; owners and crew refused since they see everything). Nobody listed can sign in: roles stay off (`INVITABLE_ROLES`). Next: step 2, the locks on every show page, save and download, with tests.
- Step 2 done (same branch): `lib/showGate.ts` guestMay + `requireShow` + `act(..., need)`; promo routes take promo-view/promo-edit; page titles gated; `/no-access?why=show`; `GUEST_LOGINS` env (unset = off). `tests/show-locks.mjs` passes 648 checks both off and on (on tested locally, then .dev.vars restored). Also fixed: `act` on routes with no [params] (params undefined). Next: step 3, backer view (mockup first).
- Step 3 done (same branch): backer view. Home lists their shows; `/backed/[id]` (put in, terms, expected range at half / three quarters / sold out, or final payout); `/backed/[id]/statement` (settled only, their page only, `BackerStatement own`). No "expected sales" field exists on deals, so the middle row is three quarters sold. The lock test now covers /backed (672 checks, off and on). Tried as a backer with a rival backer and a secret note on the deal: neither reached the page.
- Step 4 done (same branch): partner view. 0015 adds split_kind/split_value; owners set it on the show card ("Save split"). `/partner/[id]` offer + settlement tabs, `/partner/[id]/statement`, partner home list, promo kit in partner mode. Partner payouts: taken out of the SOC Fund share since 2026-12-23 (dealmath payouts()). Lock test 708 checks, off and on. Next: step 5, one-step invites (needs a Cloudflare API token: check with Michael first).
- Branch `home-page` (off `show-people`, not merged): new home page for owners and crew (lib/data/home.ts, app/page.tsx), board moved to app/shows/page.tsx, Shows added to the menu. Show cards are plain name tiles until flyer uploads exist (needs R2: ask Michael before any Cloudflare change). Lock test 714 checks.
- Branch `flyers` (off `home-page`, not merged): flyer uploads on the Promo kit Flyers tab (0016 show_files + R2 binding FILES/bunker-files in wrangler.jsonc). The bucket must be created in Cloudflare (Michael) before merging, or the deploy fails. Tests now run on a test copy: `npm run dev:test` (port 8788, own data in .wrangler-test), so 8787 is never touched. Lock test 762 checks, off and on.
- 2026-12-22: Home at scale (branch home-scale off flyers): Coming up / In the works groups of 4 (`loadHome` returns comingUp, inWorks), promo steps grouped per show in due list, board columns uncapped except Spotted, phone 2 cards a row.
- 2026-12-22: Our own show + venue % of tickets (branch own-show off home-scale, migration 0017). Maths: venueCut = afterTax(gross) * venue_door_pct/100, added to cost in dealmath run(); versusPoint adjusted. Michael approved via coordinator relay ("do it").
- 2026-12-23: Step 5 one-step invites (branch invites off own-show): lib/accessSync.ts + hooks in lib/saves/adminPeople.ts (add, on/off), tests/access-sync.mjs (13 checks, fake Cloudflare). Not yet run against real Cloudflare: first real use is Michael adding someone after deploy.
- 2026-12-24: The site, step 1 of posting (branch `site-posting`, migration 0018; plan claude.ai/artifact/11WCANGEucQhCNTBRT6APH, all six choices approved by Michael). Phone uploads (`/site`, owners only through the new `site` capability) and the converter (`converter/`, own Worker). Not online: needs the one-time setup in OWNERS-HANDBOOK.md section 12, converter branch (`site-converter`) first. Tested locally with Docker and generated phone-style files (HEIC, wide colour, 48 MP, 4K HDR upright, damaged), offline mid-upload, page closed and carried on, converter killed mid-job, removed mid-job, and in the real Cloudflare build under the CSP; lock test 826 checks. Not tested: a real iPhone, and Cloudflare itself. To find out on the iPhone: whether Safari shrinks clips picked from Photos (compare Original on the clip's page). Next: step 2, shows in BUNKER with media and credits.
- 2026-12-24: The site, step 2 of posting (branch `site-shows`, on top of `site-posting`; migration 0019). Shows in BUNKER with facts, credits from Contacts and order; Sept 4 and Brainrot are copied in with one button (facts from `lib/site/first-shows.json`, files from `SITE_URL`). `node tests/site-shows.mjs ../experiment001` passed all 334 checks (every fact, credit, the order, and all 215 files byte for byte). The site's code wasn't changed. Next: step 3, drag to order, cover, main video, take down, history. Then main videos sent from the phone also need their phone copy and loops from the converter.
- 2026-12-25: The site, step 3 of posting (branch `site-order`, on top of `site-shows`; migration 0020, v0.13.0). Drag to order (`/site/shows/:id/order`: mouse, touch handle or hold, keyboard, buttons), cover with the part phones show, photo behind the Shows list, main video (converter `run-main` from the original; `run-extras` for a clip copied from the site, which keeps its own copy), take down with 30 days to bring it back, history with Undo (`lib/data/siteHistory.ts`, `commit()`). Nothing here reaches sonsofcrisis.com yet, and the confirm says so. Tried on real Sept 4 and Brainrot files, in the real Cloudflare build under `wrangler dev`; lock test 1026 checks with guest logins off. Not tested: a real iPhone (dragging was tried with simulated touch in Chrome), Cloudflare itself. Next: step 4, drafts and preview.
- 2026-12-25: The site, step 4 of posting (branch `site-drafts`, on top of `site-order`; no migration, v0.14.0). `lib/site/posted.ts` makes what the site will read: `public.json` and `press-kit.json` (download both at the bottom of The site). Checked field by field against the site's own `getPublicShows()` and `getPressKitShows()` (`node tests/site-posted.mjs --site ../experiment001`, 103 checks). Files are names in the show's folder, not addresses: the site adds its media address in step 5. A show's page has a Draft card (what changed since the site, what's missing) and a Preview drawn from the public file only, in the site's look (copied from its `drops/v2`; the real-page preview comes with step 5). "On the site" is `first-shows.json` until step 5 adds the posts. Next: step 5, connect the site: needs the site on its Cloudflare test address; add a table of posts, public buckets, Post and Undo, and let `onSite()` in `lib/data/sitePosts.ts` read the last post.
