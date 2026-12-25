# BUNKER

The private SONSOFCRISIS tools app: one signed-in place for the Deal Desk, Tour radar, Contacts, Promo kit and Admin.
It lives at `bunker.sonsofcrisis.com` and runs on Cloudflare's free plan.

**All docs start at [docs/INDEX.md](docs/INDEX.md):** the [Bible](BUNKER_BIBLE.md) (what it is and why), [CODEBASE.md](CODEBASE.md) (where everything is) and the owner's handbook.

**Owners: read [docs/OWNERS-HANDBOOK.md](docs/OWNERS-HANDBOOK.md).** It covers the accounts, costs, backups, rolling back
a bad update, and handing the app to a developer. Nothing here depends on Claude; Claude is just one way to make changes.

## What's in it today (v0.9.1)

Live at https://bunker.sonsofcrisis.com since 2026-12-21. Every push to `main` goes live, so changes go on a branch first.

- Shows board as the home page, a page per show, and a trail at the top of each tool linking the same show everywhere.
- Runs on Next.js on Cloudflare (OpenNext). The move from Hono is finished; see the Bible, section 12.

- App shell in the SOC style: logo and SONSOFCRISIS in the header, sidebar that turns into a top menu on phones, dark by
  default with a light toggle.
- Sign-in through Cloudflare Access (an emailed one-time code), plus a role check on every page and save.
- Admin phase 1: People (owners and crew), Settings (the shared numbers), Change log, and downloads (JSON and CSV).
- Deal Desk at `/deals`: offers with live break-even and health checks, settlements, backer deals, offer letter,
  statements and the pool ledger; more than one artist per show; deal templates. Math lives in one file, `public/js/dealmath.js`, used by server and browser.
- Tour radar at `/radar`: watchlist, tour dates with flags (rules in `lib/radar/flags.ts`), Send to Deal Desk, the weekly
  manual sweep and a Monday digest to copy. Dates are added by hand for now; the Ticketmaster/SeatGeek check and the
  digest email need API keys and an email sender (see Help → Tour radar → The automatic check).
- Contacts at `/contacts`: Today screen (follow-ups, gone quiet, shows with no agent), People cards/table, contact pages
  with a touch log, "who covers this artist?", Write a message from a template, CSV export, and a starter list.
- Promo kit at `/promo`: per event, tracked links (`?from=` tags) with QR codes (SVG, made in the Worker with
  `qrcode-generator`), flyer specs and checks, caption drafts, a dated timeline from an editable promo plan, street team
  and budget split.
- Help center at `/help`, a **?** panel on every screen, and hover tips on icons and money words.

Coming next: partner and backer logins (plan first), then link tracking (the site reading `?from=` tags), Health, and undo from the log.

## How it's built

| Part | What | Where |
| --- | --- | --- |
| Server | [Next.js](https://nextjs.org) on a Cloudflare Worker through [OpenNext](https://opennext.js.org/cloudflare) | `app/`, `lib/` |
| Database | Cloudflare D1 (SQLite). Every change to its shape is a numbered file | `migrations/` |
| Sign-in | Cloudflare Access in front; the app verifies Access's signed token | `lib/auth.ts` |
| Roles | Owner, Crew, Partner, Street team, Backer | `lib/roles.ts` |
| Look | One CSS file following the approved style sheet; no build step | `public/css/app.css` |
| Help | Help pages, one entry per feature | `components/help.tsx` |
| Settings | App name, address and Access details | `wrangler.jsonc` → `vars` |

The app's name and address are set once, in `wrangler.jsonc` (`APP_NAME`, `APP_HOST`). Nothing in the code is tied to a
GitHub account, so the repo can move to the SONSOFCRISIS INC organisation at any time.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.9 or newer.

```sh
npm install
cp .dev.vars.example .dev.vars     # then put your email in both lines
npm run db:migrate:local           # creates the local test database
npm run dev                        # opens on http://localhost:8787
```

On your computer there's no login wall, so `.dev.vars` says who you are. That shortcut only works on `localhost` and `127.0.0.1`.

To try the real Cloudflare build on your computer: `npm run preview`.

Before opening a pull request, run `npm run check` (type check, and that turnout stays out of the public file).

## Making a change

1. Make a branch, change things, and open a pull request.
2. Cloudflare builds a preview address for the branch so you can click through it.
3. An owner approves the pull request and merges it. Merging puts it live.
4. Add a line to `lib/whats-new.ts` and bump the version in `package.json` and there.
5. If the feature is new, add its help page in `components/help.tsx` and a ? panel on its screen. A feature isn't done until
   its help is written.

Changing the database: add a new file in `migrations/` (e.g. `0002_events.sql`). Never edit one that has already run.
