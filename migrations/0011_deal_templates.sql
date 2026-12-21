-- Deal templates: the shape of a show to start new events from (tickets, costs, fees, venue, kind of artist deal).
-- Never holds names, guarantees, fees, dates or backers: see lib/deals/templates.ts.
CREATE TABLE IF NOT EXISTS deal_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  body_json TEXT NOT NULL DEFAULT '{}',
  uses INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

-- The first one, from the Dec 19 afterparty offer (450 tickets, $14,125 gross, $2,250 cost budget, guarantee vs 85% of net).
INSERT OR IGNORE INTO deal_templates (name, body_json, created_by) VALUES ('Afterparty, 450 cap', '{"tiers":[{"name":"VIP","qty":50,"price":50,"vip":true},{"name":"Tier 1","qty":75,"price":20,"vip":false},{"name":"Tier 2","qty":100,"price":25,"vip":false},{"name":"Tier 3","qty":125,"price":30,"vip":false},{"name":"Final release","qty":75,"price":35,"vip":false},{"name":"Door","qty":25,"price":50,"vip":false}],"costs":[{"name":"Security","budget":600},{"name":"Door staff","budget":150},{"name":"Hospitality","budget":150},{"name":"Promo","budget":300},{"name":"Support DJs","budget":300},{"name":"Insurance","budget":150},{"name":"Wristbands","budget":50},{"name":"Photo and video","budget":400},{"name":"Contingency","budget":150}],"ticket_fee_pct":0,"tax_mode":"on_top","tax_rate":8.25,"pool_shares":1,"capacity":450,"venue_name":"Cheer Up Charlies","venue_address":"900 Red River St, Austin, TX","venue_terms":"Not confirmed in writing yet. Check the venue split, bar minimum and their costs before sending.","city":"Austin, TX","age_policy":"21+","artists":[{"role":"headliner","pay":"vs","pct":85}]}', 'BUNKER');
