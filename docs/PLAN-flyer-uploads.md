# Plan: flyer uploads

Status: built and tested on this PC on branch `flyers` (2026-12-22). Not merged. Nothing switched on in Cloudflare; the `bunker-files` bucket must exist before it goes live.

## What it does
- On a show's Promo kit, Flyers tab: **Upload flyer** (PNG, JPG or WebP, up to 10 MB each). Several per show (post, story, square).
- One is starred as the **cover**. The cover shows on the home page cards, the Next show card and the show's page. Shows without one keep the plain name tile.
- Delete a flyer (removes the file and the row; logged in the change log).

## Where the files live
- A private Cloudflare R2 bucket, `bunker-files`, bound to the worker as `FILES`. No public link (r2.dev stays off).
- Pictures are served by BUNKER at `/files/<id>` only after sign-in and the same show check as the page they're on (owners and crew; partners for their own shows once their logins are on).
- New table (migration 0016) `show_files`: id, event_id, kind ('flyer'), r2 key, file name, type, size, is_cover, added_by, added_at.
- Cost: R2's free allowance is 10 GB a month of storage, 1 million writes and 10 million reads, with no download fees. A flyer is a few MB, so this stays free. (Source: developers.cloudflare.com/r2/pricing, checked 2026-12-22.)

## Order of work
1. Build and test it all on this PC (wrangler gives a local stand-in for R2, so no Cloudflare change is needed to build it).
2. Michael creates the bucket in Cloudflare (R2 > Create bucket > `bunker-files`). Cloudflare may ask for a payment method to turn R2 on, even within the free allowance.
3. The bucket binding goes into `wrangler.jsonc` in the same push, after his OK.

## Questions for Michael
- Can partners upload flyers when their promo editing is on, or owners and crew only?
- Keep print files (PDF) too, or pictures only for now?
