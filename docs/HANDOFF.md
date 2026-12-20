# HANDOFF: pick up where the last session stopped

Read this first if you are a new Claude session (or a new account) picking up BUNKER.
Keep it current: update it in the same commit as every finished step.

Last updated: 2026-12-20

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
| Contacts | **Next. Started, nothing committed yet** (see below) |
| Tour radar | To do |
| Promo kit | To do |
| Deal Desk | To do. Check every number to the cent against v0.7.0 |
| Admin | To do |
| Help (every tool's ? panel uses it, so it goes last), then delete Hono | To do |

Autosave gets built during the move (planned, not started).

## Next steps: Contacts

Plan, already worked out:

1. `lib/data/contacts.ts`: move the types, labels (KINDS, REL_INFO, CHANNELS), helpers
   (`lastTalked`, `dueText`, `readContact`) and the queries out of `src/contacts/index.tsx`.
   Same pattern as `lib/data/shows.ts`.
2. Next.js pages (GET only): `app/contacts/page.tsx` (Today), `people/`, `covers/`, `new/`,
   `[id]/` (numeric only, else `notFound()`). Shared React parts in `components/`
   (Card, FlashBanner, contact cards and form). Copy the markup exactly: same classes,
   text and links as the Hono version. In React use `defaultValue`/`defaultChecked`, and
   plain `<a href>` links (not `next/link`).
3. **Saves stay in Hono for now.** Watch out: a POST to an address that has a Next.js page
   just renders the page (200) and saves nothing, and `app/contacts/[id]` would catch
   `/contacts/starter` and `/contacts/export.csv`. So add small route files that hand off
   to the bridge: `app/contacts/export.csv/route.ts` (GET), `app/contacts/starter/route.ts`
   (POST), `app/contacts/add/route.ts` (POST), and point the "Add contact" form at
   `/contacts/add` (add `contacts.post('/add', ...)` in Hono). `/contacts/:id/save`, `/touch`,
   `/followup-done`, `/archive` already fall through to the bridge.
4. Messages after a save ("Saved.") come from the `flash` cookie Hono sets. The Next.js
   page reads it (`cookies()`), and `lib/security.ts` must clear it on the reply
   (`Set-Cookie: flash=; Path=/; Max-Age=0`), because a page can't delete cookies.
5. Add the Contacts addresses to `isNextPage()` in `lib/security.ts`.
6. Remove the moved GET routes from `src/contacts/index.tsx`.
7. Check, update docs, commit (see below).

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
- Commit after each tool. Commit locally only; Michael pushes himself:
  `git push origin main nextjs`.
- Ask him before any Cloudflare change, and before creating repos. Never commit secrets.
- He's often away: skip anything that needs his click and list it for him.

## Waiting on Michael

Cloudflare setup, Ticketmaster/SeatGeek keys and Resend, link tracking on the site,
the real budget split, and deleting blank drafts 3 and 6.
