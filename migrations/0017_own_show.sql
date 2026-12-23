-- "Your own show": a show SONSOFCRISIS throws itself (no artist offer, no agent, unpaid acts and free shows allowed),
-- and the venue's cut of ticket money (a door split), as a % of ticket sales after sales tax.
ALTER TABLE events ADD COLUMN own_show INTEGER NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN venue_door_pct REAL NOT NULL DEFAULT 0;
