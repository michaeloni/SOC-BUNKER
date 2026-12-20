-- Promo kit: how the budget splits. Reserve is whatever is left.
ALTER TABLE promo ADD COLUMN social_pct REAL NOT NULL DEFAULT 50;
ALTER TABLE promo ADD COLUMN print_pct REAL NOT NULL DEFAULT 30;
-- Street team members and where they work: [{name, tag, spot, time}] lives in promo_links (kind = 'street');
-- this keeps the spot and time next to them.
ALTER TABLE promo_links ADD COLUMN detail TEXT NOT NULL DEFAULT '';
