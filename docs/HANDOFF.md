# HANDOFF: pick up where the last session stopped

Read this first if you are a new Claude session (or a new account) picking up BUNKER.
Keep it current: update it in the same commit as every finished step.

Last updated: 2026-12-21 (Promo kit)

## Who this is for

The owner is **Michael** (GitHub `michaeloni`). Repo: `github.com/michaeloni/SOC-BUNKER`.
Use his git identity for commits: `git -c user.name=michaeloni commit ...`.

## Where things stand

BUNKER is moving from Hono to Next.js (OpenNext on Cloudflare, same D1 database, same
Cloudflare Access sign-in). The move happens **one tool at a time** on the branch `nextjs`.
`main` is the old Hono version and stays the fallback (also tagged `v0.7.0-hono`).

Tools not moved yet keep working: `app/[...path]/route.ts` hands their addresses to the
old Hono app through `lib/legacy.ts`. A real Next.js page at an address wins over that.
See BUNKER_BIBLE.md section 12 and CODEBASE.md "How the move to Next.js works".

| Step | Status |
|---|---|
| Next.js foundation + bridge | Done. All 120 pages byte-identical to v0.7.0 |
| Docs (Bible, CODEBASE, INDEX) | Done |
| Shows (home board, show pages) | Done |
| Contacts | Built and checked; last design look at screenshots left (see below) |
| Tour radar | Done (see below) |
| Promo kit | Done (see below) |
| Deal Desk | In progress, 3 stages: (1) list + pool ledger DONE, (2) editor DONE, (3) letter/statements/preview + delete Hono.  Check every number to the cent against v0.7.0 |
| Admin | To do |
| Help (every tool's ? panel uses it, so it goes last), then delete Hono | To do |

Autosave gets built during the move (planned, not started).

## Contacts: what's done and what's left

Done (committed):
- `lib/data/contacts.ts` (types, labels, queries, `readContact`), `components/contacts.tsx`
  (Tabs, PersonCard, ContactForm, help), `components/parts.tsx` (Card, FlashBanner).
- Pages: `app/contacts/` Today, `people/`, `covers/`, `new/`, `[id]/`. All 37 Contacts pages
  match v0.7.0 (text, links, classes, form fields) in dev and in the Cloudflare build.
- Saves stay in Hono (`src/contacts/index.tsx`, now saves only). Bridge route files:
  `app/contacts/add|starter|export.csv/route.ts`. The add form posts to `/contacts/add`.
- The "Saved." message: `takeFlash()` in `lib/session.ts`; `lib/security.ts` clears the cookie.
  FlashBanner and the `#toasts` box use `dangerouslySetInnerHTML` because app.js changes them
  before React starts (otherwise React error #418 and a full redraw).
- Browser-checked in the Cloudflare build: add, log a touch, save, follow-up done, archive,
  undo, theme switch, ? panel. No overflow at 375/1280/1440. The test contact was removed;
  its 6 change-log lines stay (the log can't be deleted, by design).

Left:
- Look over the screenshots (phone and desktop, dark and light) for the design pass.
- Docs: add the Contacts files to CODEBASE.md's code map and the Bible's file tree.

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
- Existing look, unchanged: at 1280 the date table's box scrolls sideways, so "Send to Deal Desk" and the
  last filter tab ("Sent or passed") are partly cut off until scrolled. It was the same in the old version.
  Fixing it changes the look, so mock it up and wait for his "go".
- Existing, not from this move: the shared "Not here" page logs a React "script tag" console error
  (also on `/shows/999` and `/contacts/9999`).
- The Hono `showTrail()` is still used by the Deal Desk and Promo kit; delete it when those move.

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
- Existing, unchanged: the Short name input's `pattern="[a-z0-9-]{2,40}"` is an invalid regex in current
  browsers (they log it and skip the check; the server still checks). Fix is `[a-z0-9\-]{2,40}`; it makes the
  browser check start working, so it's his call.
- The Hono `showTrail()` is now used only by the Deal Desk; delete it when the Deal Desk moves.
- The Deal Desk's offer letter and statements pages, print views and `/deals/pool` all need to match to the cent.

## Deal Desk: stage 1 done (list and pool ledger)

`lib/data/deals.ts`, `app/deals/page.tsx`, `app/deals/pool/page.tsx`, `When` in `components/parts.tsx`, `fmtDate` moved
to `lib/format.ts`. Hono keeps `new`, `sample`, `pool/entry` through bridge route files. Compared to the
commit before (Hono): `/deals` and `/deals/pool` identical for owner and crew.
Plan for stage 2/3: port the editor to React but render it with `renderToStaticMarkup` into a plain-HTML
island (so `public/js/deals.js` owns that DOM and React never hydrates it); `Shell` gets a `scripts` option.

## Deal Desk: stage 2 done (editor)

`app/deals/[id]/page.tsx`; markup in `components/deals/editor.tsx` and `print.tsx` (React ports of src/deals/editor.tsx
and print.tsx). The editor is written out as plain HTML by `components/deals/island.tsx` (uses
`react-dom/server.edge`, because Next blocks `react-dom/server` in server components) so React never hydrates
it; `DealsScript` loads `public/js/deals.js` after hydration. Hono keeps the 8 saves and the letter/statements
`preview` POST (bridge route files). Compared to the commit before: all 5 views of 11 events (draft, sent,
locked, settled, cancelled; every backer kind; both tax modes; pool shares on/off; over capacity; odd characters)
have no differences; 38 live-number dumps (typing, tabs, add/remove rows, letter/statements preview) are identical.
`FlashBanner` and `#toasts` got `suppressHydrationWarning` (dev-only warning when app.js lifts the banner early).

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

- `npm run dev`: Next.js on http://127.0.0.1:8787 (no security headers here).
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

## Waiting on Michael

Cloudflare setup, Ticketmaster/SeatGeek keys and Resend, link tracking on the site,
the real budget split, and deleting blank drafts 3 and 6.
