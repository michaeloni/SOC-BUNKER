-- Promo plans: named promo timelines (steps counted from the show date). Each promo kit follows one;
-- no plan picked means the default plan. Steps keep their key when edited, so ticks on a show stay put.
CREATE TABLE IF NOT EXISTS promo_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  steps_json TEXT NOT NULL DEFAULT '[]',
  is_default INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

ALTER TABLE promo ADD COLUMN plan_id INTEGER;

-- The timeline the promo kit has used so far.
INSERT OR IGNORE INTO promo_plans (name, steps_json, is_default) VALUES ('Afterparty, 5 weeks', '[{"key": "billing", "offset": -35, "title": "Billing approved", "text": "Get the agent’s OK on the artist name, photo and wording before anything goes out."}, {"key": "flyer", "offset": -30, "title": "Flyer done", "text": "IG post, story and square sizes, plus the print files. Run the flyer check."}, {"key": "announce", "offset": -28, "title": "Announce", "text": "Post the flyer, update the link in bio, send to the group chats. Switch the kit to Announced."}, {"key": "partners", "offset": -27, "title": "Partner crews share", "text": "Send each partner crew their own link and the flyer."}, {"key": "print", "offset": -24, "title": "Print run", "text": "Handbills, posters and QR cards. Order early enough to have them a week before street team starts."}, {"key": "lineup", "offset": -21, "title": "Lineup reveal", "text": "Support acts and set times, if they’re confirmed."}, {"key": "street", "offset": -14, "title": "Street team starts", "text": "Only after the announce, and only outside. Clear it with the main show’s promoter first."}, {"key": "price", "offset": -10, "title": "Price goes up", "text": "Post before the tier changes so people buy at the lower price."}, {"key": "week", "offset": -7, "title": "Week-of post", "text": "Reminder post and story with the date, venue and doors."}, {"key": "day", "offset": 0, "title": "Day-of", "text": "Morning story, then a last call in the evening. Street team at the main show’s doors."}, {"key": "thanks", "offset": 1, "title": "Thank you", "text": "Thank-you post with photos. Repoint the short link to the next show or the events page."}]', 1);
