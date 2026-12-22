-- Who outside SOC is on which show: partners and backers. Step 1 of partner and backer logins
-- (plan: https://claude.ai/artifact/QjgajxG1S32fXsksYyPhpX). Nobody here can sign in yet: logins for these roles
-- turn on in a later step, once every show page checks this list.
CREATE TABLE IF NOT EXISTS show_access (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  email TEXT NOT NULL COLLATE NOCASE,
  name TEXT NOT NULL DEFAULT '',
  part TEXT NOT NULL CHECK (part IN ('partner', 'backer')),
  -- Partners only: 1 = may edit this show's promo kit.
  can_edit INTEGER NOT NULL DEFAULT 0,
  -- Backers only: the name of their backer line on the deal.
  backer_line TEXT NOT NULL DEFAULT '',
  added_by TEXT NOT NULL DEFAULT '',
  added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  UNIQUE (event_id, email)
);
CREATE INDEX IF NOT EXISTS show_access_email ON show_access (email);
