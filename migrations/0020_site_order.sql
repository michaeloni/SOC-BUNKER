-- Taking photos, clips and shows down (kept 30 days), a show's main video, and who changed what, with Undo.
ALTER TABLE site_media ADD COLUMN down_at TEXT;      -- taken down then; deleted for good 30 days later
ALTER TABLE site_media ADD COLUMN down_by TEXT;
ALTER TABLE site_shows ADD COLUMN down_at TEXT;
ALTER TABLE site_shows ADD COLUMN down_by TEXT;

-- The copies only a main video needs (phone.mp4, loop.mp4, loop-phone.mp4, first.jpg):
-- NULL = never made, or making, ready, failed. The show's main video is the clip whose file is reel.mp4.
ALTER TABLE site_media ADD COLUMN main_state TEXT;
UPDATE site_media SET main_state = 'ready' WHERE file = 'reel.mp4';

-- A show's history. Who and when are in change_log, under the same id.
CREATE TABLE site_history (
  id          INTEGER PRIMARY KEY,                   -- = change_log.id
  show_id     INTEGER NOT NULL REFERENCES site_shows(id) ON DELETE CASCADE,
  what        TEXT NOT NULL,                         -- in words, without the show's name
  patch       TEXT,                                  -- JSON: every value before and after (Patch in lib/data/siteHistory.ts)
  undone_at   TEXT
);
CREATE INDEX site_history_show ON site_history(show_id, id);
