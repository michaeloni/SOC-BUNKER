-- Tour radar, Contacts and Promo kit.

-- ---------- Tour radar ----------
-- The watchlist: artists that fit the SONSOFCRISIS crowd.
CREATE TABLE radar_artists (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  note        TEXT NOT NULL DEFAULT '',
  top         INTEGER NOT NULL DEFAULT 0,      -- 1 = in the top 10 checked by hand each week
  tm_id       TEXT NOT NULL DEFAULT '',        -- Ticketmaster attraction id, for the automatic check later
  sg_id       TEXT NOT NULL DEFAULT '',        -- SeatGeek performer id, for the automatic check later
  active      INTEGER NOT NULL DEFAULT 1,
  created_by  TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE UNIQUE INDEX radar_artists_name ON radar_artists(name COLLATE NOCASE);

-- Tour dates we know about, added by hand (or later by the automatic check).
CREATE TABLE radar_dates (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  artist_id   INTEGER NOT NULL REFERENCES radar_artists(id),
  date        TEXT NOT NULL,                   -- YYYY-MM-DD, local date of the show
  city        TEXT NOT NULL,
  state       TEXT NOT NULL DEFAULT 'TX',
  venue       TEXT NOT NULL DEFAULT '',
  source      TEXT NOT NULL DEFAULT 'manual',  -- manual, ticketmaster, seatgeek, axs, dice, posh, instagram, other
  url         TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','pipeline','passed','cancelled')),
  event_id    INTEGER,                         -- the Deal Desk event, once sent to the pipeline
  note        TEXT NOT NULL DEFAULT '',
  prev_date   TEXT,                            -- set when the date or venue changes
  prev_venue  TEXT,
  changed_at  TEXT,
  created_by  TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX radar_dates_date ON radar_dates(date);

-- The weekly manual sweep: one row per source ticked off, per week (the Monday).
CREATE TABLE radar_sweeps (
  week        TEXT NOT NULL,
  source      TEXT NOT NULL,
  done_by     TEXT NOT NULL,
  done_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  PRIMARY KEY (week, source)
);

INSERT INTO settings (key, grp, label, kind, value, choices, hint, sensitive, sort) VALUES
('radar.sxsw_start', 'radar', 'SXSW starts', 'text', '2027-03-15', NULL,
 'First day of SXSW (YYYY-MM-DD). Watchlist dates in Austin between these days get the SXSW flag.', 0, 60),
('radar.sxsw_end', 'radar', 'SXSW ends', 'text', '2027-03-21', NULL,
 'Last day of SXSW (YYYY-MM-DD).', 0, 61);

-- ---------- Contacts ----------
CREATE TABLE contacts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  kind          TEXT NOT NULL DEFAULT 'other'
                CHECK (kind IN ('agent','manager','venue','promoter','collective','artist','crew','press','other')),
  org           TEXT NOT NULL DEFAULT '',      -- company, agency or venue group
  role          TEXT NOT NULL DEFAULT '',
  email         TEXT NOT NULL DEFAULT '',
  phone         TEXT NOT NULL DEFAULT '',
  instagram     TEXT NOT NULL DEFAULT '',
  city          TEXT NOT NULL DEFAULT 'Austin',
  covers        TEXT NOT NULL DEFAULT '',      -- artists they represent, comma separated, same names as the radar watchlist
  relationship  TEXT NOT NULL DEFAULT 'new' CHECK (relationship IN ('new','talking','worked','cold')),
  owner         TEXT NOT NULL DEFAULT '',      -- who keeps this relationship (a name)
  notes         TEXT NOT NULL DEFAULT '',
  unconfirmed   INTEGER NOT NULL DEFAULT 0,    -- 1 = from our notes, not yet checked
  follow_up     TEXT,                          -- YYYY-MM-DD
  last_touch    TEXT,                          -- YYYY-MM-DD, set from the log
  archived      INTEGER NOT NULL DEFAULT 0,
  is_sample     INTEGER NOT NULL DEFAULT 0,
  created_by    TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX contacts_name ON contacts(name COLLATE NOCASE);

CREATE TABLE contact_touches (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id  INTEGER NOT NULL REFERENCES contacts(id),
  day         TEXT NOT NULL,                   -- YYYY-MM-DD
  channel     TEXT NOT NULL DEFAULT 'dm' CHECK (channel IN ('email','call','text','dm','in_person','other')),
  note        TEXT NOT NULL DEFAULT '',
  event_id    INTEGER,                         -- the show it was about, if any
  by_email    TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX contact_touches_contact ON contact_touches(contact_id, day);

-- ---------- Promo kit (per Deal Desk event) ----------
CREATE TABLE promo (
  event_id    INTEGER PRIMARY KEY REFERENCES events(id),
  slug        TEXT NOT NULL DEFAULT '',        -- e.g. dec19, the event's address on the site
  ticket_url  TEXT NOT NULL DEFAULT '',
  announced   INTEGER NOT NULL DEFAULT 0,
  budget      REAL NOT NULL DEFAULT 300,
  partners    TEXT NOT NULL DEFAULT '',        -- partner crews, comma separated
  updated_by  TEXT,
  updated_at  TEXT
);

-- Tracking tags: one per channel, street team member or partner crew. Adds ?from=<tag> to the one event link.
CREATE TABLE promo_links (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id    INTEGER NOT NULL REFERENCES events(id),
  tag         TEXT NOT NULL,
  label       TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'channel' CHECK (kind IN ('channel','street','partner')),
  created_by  TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE UNIQUE INDEX promo_links_tag ON promo_links(event_id, tag);

-- Ticked boxes: flyer checks, timeline steps, street team tasks.
CREATE TABLE promo_checks (
  event_id    INTEGER NOT NULL REFERENCES events(id),
  key         TEXT NOT NULL,
  done_by     TEXT NOT NULL,
  done_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  PRIMARY KEY (event_id, key)
);

-- One link per event with a ?from= tag (decided Dec 20), so the base is the site itself.
UPDATE settings
SET value = 'https://sonsofcrisis.com/', label = 'Event link base',
    hint = 'Each event’s address is this plus its short name, like https://sonsofcrisis.com/dec19. Tracking adds ?from=<tag>.'
WHERE key = 'promo.link_base' AND value = 'https://sonsofcrisis.com/go/';
UPDATE settings
SET label = 'Default street team tag prefix',
    hint = 'Street team tags start with this, like street-jay.'
WHERE key = 'promo.utm_source_default';
