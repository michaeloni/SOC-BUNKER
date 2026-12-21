-- More than one artist on a deal. Each row: name, role, pay (flat fee, or guarantee vs % of net), bonus, deposit, agent.
-- '[]' means the deal was saved before this: it has one artist, read from the single-artist columns, which keep
-- mirroring the lead artist so everything that reads them (lists, promo kit, Touring near us) still works.
ALTER TABLE events ADD COLUMN artists_json TEXT NOT NULL DEFAULT '[]';
