-- BUNKER base: people, shared settings, and the change log.
-- Migrations only ever add. To change something, write a new numbered file.

-- People who can sign in. One role each.
-- Roles: owner, crew, partner, street_team, backer (see src/lib/roles.ts).
CREATE TABLE people (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  email        TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  name         TEXT    NOT NULL DEFAULT '',
  role         TEXT    NOT NULL CHECK (role IN ('owner','crew','partner','street_team','backer')),
  active       INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  invited_by   TEXT,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  last_seen_at TEXT
);

-- Shared numbers every tool reads. value is stored as text; kind says how to read it.
CREATE TABLE settings (
  key         TEXT PRIMARY KEY,
  grp         TEXT NOT NULL,            -- money, pool, radar, contacts, promo
  label       TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('percent','money','number','text','choice','bool','email_list')),
  value       TEXT NOT NULL,
  choices     TEXT,                     -- JSON array of {value,label} for kind=choice
  hint        TEXT NOT NULL DEFAULT '',
  sensitive   INTEGER NOT NULL DEFAULT 0, -- 1 = ask to confirm and notify the other owner
  sort        INTEGER NOT NULL DEFAULT 0,
  updated_by  TEXT,
  updated_at  TEXT
);

-- Every change anyone makes, newest last. Nobody can edit or delete rows here.
CREATE TABLE change_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  actor      TEXT NOT NULL,             -- email of who did it, or 'system'
  tool       TEXT NOT NULL,             -- admin, deal-desk, radar, ...
  entity     TEXT NOT NULL,             -- person, setting, event, ...
  entity_id  TEXT,
  action     TEXT NOT NULL,             -- create, update, disable, enable, export, ...
  summary    TEXT NOT NULL,
  old_value  TEXT,
  new_value  TEXT,
  event_id   TEXT
);
CREATE INDEX change_log_at ON change_log(at DESC);
CREATE INDEX change_log_actor ON change_log(actor);
CREATE INDEX change_log_tool ON change_log(tool);

CREATE TRIGGER change_log_no_update BEFORE UPDATE ON change_log
BEGIN SELECT RAISE(ABORT, 'The change log cannot be edited.'); END;
CREATE TRIGGER change_log_no_delete BEFORE DELETE ON change_log
BEGIN SELECT RAISE(ABORT, 'The change log cannot be deleted.'); END;

-- Starting values for the shared numbers, from the admin plan (Dec 19).
INSERT INTO settings (key, grp, label, kind, value, choices, hint, sensitive, sort) VALUES
('money.sales_tax_rate', 'money', 'Texas sales tax', 'percent', '8.25', NULL,
 'Applied to ticket sales. Changing it never rewrites a settled event: each settlement keeps the rate it used.', 1, 10),
('money.tax_mode', 'money', 'How tax is charged', 'choice', 'on_top',
 '[{"value":"on_top","label":"Added on top of the ticket price"},{"value":"included","label":"Taken out of the ticket price"}]',
 'Added on top means a $20 ticket costs the fan $21.65. Taken out means the fan pays $20 and $1.52 of it is tax.', 1, 20),
('money.ticket_platform_fee', 'money', 'Ticket platform fee', 'percent', '0', NULL,
 'The ticketing site''s cut of each ticket, as a percent.', 1, 30),
('money.card_fee', 'money', 'Card processing fee', 'percent', '2.9', NULL,
 'What the card processor keeps from each payment, as a percent.', 1, 40),
('money.default_deal_type', 'money', 'Default artist deal type', 'choice', 'guarantee',
 '[{"value":"guarantee","label":"Flat guarantee"},{"value":"vs","label":"Guarantee vs. door percentage"},{"value":"door","label":"Door split"}]',
 'What a new offer starts as. You can change it on each offer.', 1, 50),

('pool.counts_as_backer', 'pool', 'Pool counts as a backer', 'bool', '1', NULL,
 'When on, the SOC pool is paid back pro rata alongside backers.', 1, 10),
('pool.default_terms', 'pool', 'Default backer terms', 'choice', 'profit_share',
 '[{"value":"profit_share","label":"Profit share"},{"value":"fixed_return","label":"Fixed return"}]',
 'What a new backer starts on. You can change it per backer.', 1, 20),
('pool.fixed_return_pct', 'pool', 'Fixed return', 'percent', '10', NULL,
 'Used when terms are fixed return: what a backer gets on top of what they put in.', 1, 30),
('pool.return_cap_pct', 'pool', 'Backer return cap', 'percent', '100', NULL,
 'The most a backer can make on an event, as a percent of what they put in.', 1, 40),
('pool.min_balance_warning', 'pool', 'Minimum pool balance warning', 'money', '500', NULL,
 'Show a warning when the pool drops below this.', 1, 50),

('radar.digest_day', 'radar', 'Digest day', 'choice', 'mon',
 '[{"value":"mon","label":"Monday"},{"value":"tue","label":"Tuesday"},{"value":"wed","label":"Wednesday"},{"value":"thu","label":"Thursday"},{"value":"fri","label":"Friday"},{"value":"sat","label":"Saturday"},{"value":"sun","label":"Sunday"}]',
 'Which day the tour radar email goes out.', 0, 10),
('radar.digest_time', 'radar', 'Digest time (Central)', 'text', '09:00', NULL,
 '24-hour time, Central time. 09:00 is 9 AM.', 0, 20),
('radar.act_now_min_weeks', 'radar', 'Act-now window starts', 'number', '6', NULL,
 'Shows closer than this many weeks out are too late to book.', 0, 30),
('radar.act_now_max_weeks', 'radar', 'Act-now window ends', 'number', '10', NULL,
 'Shows further than this many weeks out can wait.', 0, 40),
('radar.digest_recipients', 'radar', 'Who gets the digest', 'email_list', '', NULL,
 'Email addresses, separated by commas.', 0, 50),

('contacts.quiet_after_days', 'contacts', 'Gone quiet after', 'number', '30', NULL,
 'A contact with no notes or messages for this many days is marked as gone quiet.', 0, 10),

('promo.link_base', 'promo', 'Short link base address', 'text', 'https://sonsofcrisis.com/go/', NULL,
 'Tracking links start with this.', 0, 10),
('promo.utm_source_default', 'promo', 'Default tracking source', 'text', 'street', NULL,
 'Filled in as the source on new tracking links.', 0, 20);
