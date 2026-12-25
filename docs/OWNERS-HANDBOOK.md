# BUNKER owner's handbook

For Michael and Josh, for when Claude isn't around. Plain steps, no jargon where it can be avoided.

Last updated: Dec 21, 2026 (v0.9.0). The code-level docs are the [Bible](../BUNKER_BIBLE.md) and [CODEBASE.md](../CODEBASE.md); start at [INDEX.md](INDEX.md).

---

## 1. What exists and who owns it

| Thing | What it is | Owner | Cost |
| --- | --- | --- | --- |
| GitHub repo `SOC-BUNKER` | All the code, its history, and these docs. Never holds event or money data. | Michael (move to the SONSOFCRISIS INC org any time: repo Settings → Transfer) | $0 |
| Cloudflare account | Runs the app, the database and the login wall | Michael, with Josh added as a member | $0 on the free plan |
| Worker `soc-bunker` | The app itself | in Cloudflare | $0 up to 100,000 requests a day |
| D1 database `soc-bunker` | All app data: people, settings, change log, events and money, tour dates, contacts, promo kits | in Cloudflare | $0 up to 5 GB |
| Cloudflare Access (Zero Trust) | The login wall in front of the app. Team `shrill-river-b7c0`; sign-in is an emailed one-time code (Google sign-in can be added). The sign-in page shows the SOC logo from sonsofcrisis.com/soc-logo-dark.png | in Cloudflare | $0 up to 50 people; about $7 per person a month past that |
| `bunker.sonsofcrisis.com` | The app's address. Live since 2026-12-21 | DNS for sonsofcrisis.com, on Michael's Cloudflare | $0 extra |

Secrets (ticket data keys, the email sender key) will live in Cloudflare's secret settings for the Worker, never in the
code or the database. None are set right now (`BOOTSTRAP_OWNERS` was set once for the first sign-in, then deleted).

### The tools

| Tool | Address | What it's for | Needs anything from you? |
| --- | --- | --- | --- |
| Deal Desk | `/deals` | Offers with one or more artists, settlements, backers, offer letters and statements, the pool ledger, deal templates | No |
| Tour radar | `/radar` | Watchlist, tour dates with flags, send a date to the Deal Desk, the Monday digest | The automatic weekly check and the digest email need a Ticketmaster key, a SeatGeek key and an email sender (Resend). Until then, add dates by hand and copy the digest. |
| Contacts | `/contacts` | Agents, venues, promoters, crew; follow-ups, who covers which artist, and Write a message from a template | No |
| Promo kit | `/promo` | Per show: tracked links and QR codes, flyer checks, captions, a timeline from a promo plan you can edit, street team, budget | Counting clicks on `?from=` links needs link tracking on sonsofcrisis.com (next build). |
| The site | `/site` | Owners only: the shows on sonsofcrisis.com with their facts, photos, clips and credits. Send new ones from the phone; BUNKER keeps the originals and makes the web copies. See what the site doesn't have yet and preview a show. Posting comes next | The one-time setup in section 12. |
| Admin | `/admin` | People, settings, message wording, change log, backups | No |

Every screen has a **?** button that explains it, and Help has a full guide for each tool. Owners change the shared
numbers (deal defaults, how long before a contact counts as gone quiet, the promo budget split) in Admin → Settings.

Saving happens in the background: the page doesn't reload, messages pop up at the bottom, and anything that deletes or
locks asks first in an in-app box. If JavaScript is off, everything still works the old way (full page loads).

## 2. How the app keeps people out

1. **Lock 1, Cloudflare Access.** Before the app even loads, Cloudflare asks the person to sign in with Google or a
   one-time code sent to their email. Only emails on the Access policy get past.
2. **Lock 2, the app's People list.** The app checks Access's signed token, then looks the email up in Admin → People.
   Not on the list, or turned off, means a "not on the list" page. Their role is checked on every page and every save.

So adding someone takes two steps: add them in Admin → People, **and** let their email through Access (section 5).

## 3. First-time Cloudflare setup

**Done on 2026-12-21.** Kept here in case it ever has to be redone (a new account, a new host). What was actually
chosen: Workers Builds from `main` (so a push to `main` goes live), Access with email codes only, and the first owner
set through a secret (step 6) rather than in `wrangler.jsonc`.

1. **Create the database.** In a terminal in this folder: `npx wrangler login`, then
   `npx wrangler d1 create soc-bunker`. Copy the `database_id` it prints into `wrangler.jsonc`.
2. **Create the tables:** `npm run db:migrate:remote`.
3. **Connect GitHub.** Cloudflare dashboard → Workers & Pages → Create → Import a repository → pick `SOC-BUNKER`.
   Production branch: `main`. Build command: `npx opennextjs-cloudflare build`. Deploy command:
   `npx opennextjs-cloudflare deploy`. Every merge to `main`
   goes live; every other branch gets a preview address.
4. **Add the address.** Worker `soc-bunker` → Settings → Domains & Routes → Add → Custom domain →
   `bunker.sonsofcrisis.com`. (Only works if sonsofcrisis.com's DNS is on Cloudflare. If it's elsewhere, we'll add a
   CNAME instead.)
5. **Set up the login wall.** Zero Trust → Access → Applications → Add → Self-hosted.
   - Domain: `bunker.sonsofcrisis.com` (add the preview `*.workers.dev` address too).
   - Session duration: 7 days.
   - Login methods: Google and One-time PIN.
   - Policy "BUNKER people": Allow, Include → Emails → Michael's and Josh's emails.
   - Copy the **Application Audience (AUD) tag** and your **team name** (the part before `.cloudflareaccess.com`) into
     `wrangler.jsonc` as `ACCESS_AUD` and `ACCESS_TEAM_DOMAIN`.
6. **First owners.** `npx wrangler secret put BOOTSTRAP_OWNERS` with the owners' emails (comma-separated), each of you
   signs in once, then `npx wrangler secret delete BOOTSTRAP_OWNERS`. No email goes in the repo. From then on, people are
   added in Admin → People.
7. **Sign-in page.** Zero Trust → Reusable components → Custom pages → Access login page: organization name
   `SONSOFCRISIS`, logo `https://sonsofcrisis.com/soc-logo-dark.png`, background `#0E0E10`, header `BUNKER`, footer
   `Team only`.

## 4. Everyday: making a change safely

All code changes go through a pull request, whoever (or whatever) writes them.

1. A change starts on its own branch and becomes a pull request on GitHub.
2. Cloudflare builds a preview address for it and posts the link on the pull request. Click through it.
3. An owner approves and merges. Merging puts it live within a minute or two.

Protect `main` so nothing skips this: GitHub repo → Settings → Branches → Add rule for `main` → require a pull request
and one approval.

## 5. Let someone through the login wall

1. Admin → People → Add person (email, name, role).
2. BUNKER adds their email to the "BUNKER people" policy itself (needs the `CF_ACCESS_TOKEN` secret). If the message says it couldn’t, do it by hand: Cloudflare → Zero Trust → Access → Applications → BUNKER → Policies → "BUNKER people" → add their email.
3. Send them `https://bunker.sonsofcrisis.com`.

To remove someone: turn them off in Admin → People (works on their next click) and take their email off the Access
policy. To end their Access session at once: Zero Trust → My Team → Users → find them → Revoke.

The app refuses to leave fewer than two active owners, so nobody gets locked out.

## 6. Roll back a bad update

Pick whichever is quicker:

- **Cloudflare (fastest):** Workers & Pages → `soc-bunker` → Deployments → find the last good one → ⋯ → Rollback. Live
  in seconds.
- **GitHub (keeps history tidy):** open the pull request that caused it → Revert → merge the revert pull request.

A rollback changes code only. If the bad update also changed data, see section 7.

## 7. Restore data

**Download a copy any time:** Admin → Data and backups → Download JSON.

**Rewind the whole database (Time Travel).** Cloudflare keeps a running history: any minute in the last 7 days on the free
plan (30 days on paid). This replaces everything in the database with how it was at that moment, so download a JSON copy
first.

```sh
npx wrangler d1 time-travel info soc-bunker                                  # shows the current bookmark
npx wrangler d1 time-travel restore soc-bunker --timestamp=2026-12-20T15:00:00Z
```

The restore prints a bookmark. To undo the restore, run it again with `--bookmark=<that bookmark>`.

**Nightly backups (not on yet).** The app can save a full copy every night to Cloudflare storage (R2) and keep 30 days. R2
has a free tier but Cloudflare asks for a card on file to switch it on. To switch it on:

1. Cloudflare → R2 → Create bucket `soc-bunker-backups`.
2. In `wrangler.jsonc` add:
   ```jsonc
   "r2_buckets": [{ "binding": "BACKUPS", "bucket_name": "soc-bunker-backups" }],
   "triggers": { "crons": ["0 9 * * *"] }   // 3 AM Central
   ```
3. Merge. Admin → Data and backups then shows the last backup and a Back up now button.

## 8. Rotate a key

When keys exist (ticket data, email): Workers & Pages → `soc-bunker` → Settings → Variables and Secrets → edit the
secret → paste the new value → Deploy. Then revoke the old key at the service that issued it.

## 9. What it costs

Before The site is switched on (section 12): **$0 a month.** After: **$5 a month** (Workers Paid, needed for the converter).
That includes far more converting than a few shows a month need, and 10 GB of storage; past that, storage is about
$0.015 per GB a month (100 GB of originals: about $1.35). Limits on the free plan that matter: 100,000 requests a day, 5 GB of data, 50 people through the
login wall, 7 days of Time Travel. Past those, Workers Paid is $5 a month (raises the limits and gives 30 days of Time
Travel) and Access is about $7 per person a month above 50.

## 10. Hand the app to a developer

Send them this repo and this handbook. They'll need:

- Collaborator access to the GitHub repo.
- Membership of the Cloudflare account (Manage Account → Members), with Workers and D1 access.
- The README's "Run it on your computer" section to get going. No secret values are needed to run it locally.

It's a Next.js app on a Cloudflare Worker (through OpenNext), using TypeScript and SQLite (D1). Nothing about it is specific to Claude. The Bible, section 13, explains
moving it to another host such as Vercel.

## 11. Where things are in the code

- `wrangler.jsonc`: Cloudflare settings, the app's name and address.
- `app/`: the pages, and the route files that answer saves, downloads and QR codes (`route.ts`).
- `lib/saves/`: what each save does. `lib/actions.ts`: the checks every save goes through.
- `custom-worker.ts`: the Cloudflare entry point (the app, security headers, and the nightly backup timer).
- `lib/auth.ts`: sign-in checks. `lib/roles.ts`: who can do what.
- `components/admin.tsx`, `components/help.tsx`: admin and help screens.
- `app/page.tsx` and `app/shows/`: the Shows board (home page) and each show's page; their data is
  `lib/data/shows.ts`. `components/trail.tsx` is the "Shows › show › tool" trail at the top of the Deal Desk, Promo kit and
  radar dates. A show is a Deal Desk event; the radar date and promo kit point at it.
- `lib/data/`: reading for each tool; `lib/deals/store.ts`: the Deal Desk event and its money rules. Tour radar's flag
  rules are in `lib/radar/flags.ts`; the promo timeline, captions and flyer specs are in `lib/promo/content.ts`.
- `public/js/app.js`: saving in place, pop-ups, the confirm box, copy buttons. `public/js/vendor/idiomorph.js` is the
  small open-source library that updates only the changed part of a page.
- `migrations/`: the database's shape, one numbered file per change.
- `lib/whats-new.ts`: the What's new list shown in Help.
- `converter/`: turns photos and clips into web copies; its own Worker, `soc-converter`. See `converter/README.md`.

## 12. Switch on The site

One time only, in this order. It comes in two parts so BUNKER never goes offline: the converter first, then BUNKER's
new page, which needs the converter and the bucket to be there.

1. **Paid plan.** Cloudflare dashboard → Workers & Pages → Plans → Workers Paid, $5 a month.
2. **Storage.** R2 → Create bucket → name `site-originals`, location Automatic. Leave public access off.
3. **The converter.** First merge the `site-converter` branch into `main` (it only adds the `converter/` folder; BUNKER
   itself doesn't change). Then Workers & Pages → Create → Import a repository → `SOC-BUNKER`, with:
   - Name: `soc-converter` (exactly this)
   - Production branch: `main`; turn off builds for other branches
   - Build command: leave empty. Deploy command: `npx wrangler deploy -c converter/wrangler.jsonc`
   - After it's made: Settings → Build → Build watch paths → include `converter/*`, so it only rebuilds when it changes.
   The first build takes a few minutes. Done when it says Success.
4. **BUNKER's page.** Merge the `site-drafts` branch into `main` (it has `site-posting`, `site-shows` and `site-order` in it, so those need no
   merge of their own) and wait for `soc-bunker` to finish building.
5. **The database.** On your PC: `git pull`, then `npm run db:migrate:remote`.
6. **Try it.** On your phone: The site → Add photos and clips → a few photos and one long clip.
7. **Bring in the shows.** The site → Copy them in. It reads the photos from
   sonsofcrisis.com, so the site has to be online. To check that everything matches, see `tests/site-shows.mjs`.

If the `soc-bunker` build fails after step 4, nothing is broken: the old version stays online. It's nearly always a name
that doesn't match (`site-originals`, `soc-converter`); fix it and press Retry.

To switch it off: roll back `soc-bunker` (section 6). Nothing is converted while nobody sends anything, so it costs
nothing extra to leave the converter in place.
