-- Shows on sonsofcrisis.com, kept in BUNKER (menu: The site). The facts match the site's own show.json, field by field
-- (exportShow in lib/data/siteShows.ts). Turnout, capacity and tickets sold are for the press kit only, never public.
CREATE TABLE site_shows (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  folder            TEXT NOT NULL UNIQUE,          -- 2026-09-04-soc; its files' address on the site, never changes
  name              TEXT NOT NULL,
  date              TEXT NOT NULL,                 -- YYYY-MM-DD
  address           TEXT NOT NULL,                 -- the end of its link: /events/2026/<address>
  type              TEXT NOT NULL DEFAULT '',
  venue             TEXT NOT NULL DEFAULT '',
  city              TEXT NOT NULL DEFAULT '',
  own_show          INTEGER NOT NULL DEFAULT 1,    -- 0 = someone else hosted it
  host_id           INTEGER REFERENCES contacts(id),
  lineup            TEXT NOT NULL DEFAULT '[]',    -- names in billing order, as they write them
  lineup_more       INTEGER NOT NULL DEFAULT 0,    -- 1 = says "and more"
  note              TEXT NOT NULL DEFAULT '',
  tickets_url       TEXT NOT NULL DEFAULT '',
  attendance        INTEGER,                       -- press kit only
  attendance_est    INTEGER NOT NULL DEFAULT 0,    -- press kit only: 1 = an estimate
  capacity          INTEGER,                       -- press kit only
  tickets_sold      INTEGER,                       -- press kit only
  hidden            INTEGER NOT NULL DEFAULT 0,
  press_kit         INTEGER,                       -- NULL = in it when it's our own show
  cover_id          INTEGER REFERENCES site_media(id) ON DELETE SET NULL,
  cover_focus       TEXT NOT NULL DEFAULT '',      -- which part of the cover phones keep in view, like 80% 50%
  background_id     INTEGER REFERENCES site_media(id) ON DELETE SET NULL,
  event_id          INTEGER REFERENCES events(id) ON DELETE SET NULL,  -- the same show in the Deal Desk
  last_photo        INTEGER NOT NULL DEFAULT 0,    -- highest number given out, so a number is never used twice
  last_clip         INTEGER NOT NULL DEFAULT 0,
  on_site           INTEGER NOT NULL DEFAULT 0,    -- 1 = on sonsofcrisis.com
  copying           INTEGER NOT NULL DEFAULT 0,    -- 1 = its photos and clips are still being copied from the site
  created_by        TEXT NOT NULL,
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE UNIQUE INDEX site_shows_address ON site_shows(substr(date, 1, 4), address);

-- A photo or clip can be in one show. `file` is its name there (photos/05.jpg): a permanent number, not its place.
ALTER TABLE site_media ADD COLUMN show_id INTEGER REFERENCES site_shows(id);
ALTER TABLE site_media ADD COLUMN file TEXT;
ALTER TABLE site_media ADD COLUMN pos INTEGER;     -- its place in the show's order, lowest first
CREATE UNIQUE INDEX site_media_file ON site_media(show_id, file);
CREATE INDEX site_media_show ON site_media(show_id, pos);

-- Who shot it. The name and Instagram link shown on the site come from Contacts.
CREATE TABLE site_credits (
  media_id          INTEGER NOT NULL REFERENCES site_media(id) ON DELETE CASCADE,
  contact_id        INTEGER NOT NULL REFERENCES contacts(id),
  PRIMARY KEY (media_id, contact_id)
);
CREATE INDEX site_credits_contact ON site_credits(contact_id);
