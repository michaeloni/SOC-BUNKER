-- Deal Desk: events (offer + settlement in one record) and the SOC pool ledger.
-- Tiers, costs and backers are stored as JSON on the event so one save keeps them together.
-- Each event keeps its own copy of the tax and pool rules, so changing Settings never rewrites it.

CREATE TABLE events (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,                 -- e.g. "Lucy Bedroque afterparty"
  artist        TEXT NOT NULL DEFAULT '',
  follows       TEXT NOT NULL DEFAULT '',      -- main show and venue it follows
  date          TEXT NOT NULL DEFAULT '',      -- YYYY-MM-DD
  city          TEXT NOT NULL DEFAULT 'Austin, TX',
  doors         TEXT NOT NULL DEFAULT '',
  set_time      TEXT NOT NULL DEFAULT '',
  lineup        TEXT NOT NULL DEFAULT '',
  age_policy    TEXT NOT NULL DEFAULT '',
  venue_name    TEXT NOT NULL DEFAULT '',
  venue_address TEXT NOT NULL DEFAULT '',
  capacity      INTEGER NOT NULL DEFAULT 0,
  venue_terms   TEXT NOT NULL DEFAULT '',      -- fee, bar deal, what's included
  buyer         TEXT NOT NULL DEFAULT '',

  -- the deal
  guarantee     REAL NOT NULL DEFAULT 0,
  artist_pct    REAL NOT NULL DEFAULT 0,       -- % of net, whichever is greater
  bonus_at      INTEGER NOT NULL DEFAULT 0,    -- tickets sold that triggers the bonus (0 = none)
  bonus_amount  REAL NOT NULL DEFAULT 0,
  deposit       REAL NOT NULL DEFAULT 0,
  ticket_fee_pct REAL NOT NULL DEFAULT 0,      -- per-ticket costs we pay, as % of gross

  -- rules copied from Settings when the event was created
  tax_mode      TEXT NOT NULL DEFAULT 'on_top' CHECK (tax_mode IN ('on_top','included')),
  tax_rate      REAL NOT NULL DEFAULT 8.25,
  pool_shares   INTEGER NOT NULL DEFAULT 1,    -- the pool takes a profit share like a backer

  tiers_json    TEXT NOT NULL DEFAULT '[]',    -- [{name, qty, price, vip, sold}]
  costs_json    TEXT NOT NULL DEFAULT '[]',    -- [{name, budget, actual, paid_by, receipt}]
  backers_json  TEXT NOT NULL DEFAULT '[]',    -- [{name, pool, amount, kind, value, max, min, risk, note}]
  comps         INTEGER NOT NULL DEFAULT 0,
  venue_owes    REAL NOT NULL DEFAULT 0,       -- + the venue owes us, - they hold back
  notes         TEXT NOT NULL DEFAULT '',

  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','locked','settled','cancelled')),
  locked_json   TEXT,                          -- the agreed offer, frozen at lock
  locked_at     TEXT,
  locked_by     TEXT,
  settled_json  TEXT,                          -- the final numbers, frozen at settlement
  settled_at    TEXT,
  settled_by    TEXT,
  is_sample     INTEGER NOT NULL DEFAULT 0,

  created_by    TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX events_date ON events(date DESC);

-- The SOC pool: a running record of money in and out. Not a bank account.
CREATE TABLE pool_ledger (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  event_id    INTEGER REFERENCES events(id),
  label       TEXT NOT NULL,
  detail      TEXT NOT NULL DEFAULT '',
  amount      REAL NOT NULL,                 -- + into the pool, - out of it
  kind        TEXT NOT NULL DEFAULT 'manual' CHECK (kind IN ('manual','funding','settlement','reversal')),
  created_by  TEXT NOT NULL
);
CREATE INDEX pool_ledger_at ON pool_ledger(at DESC);
