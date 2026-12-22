-- Flyer pictures for a show. The file itself is in the R2 bucket bound as FILES (key below); this row says whose it is.
CREATE TABLE show_files (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id    INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL DEFAULT 'flyer' CHECK (kind IN ('flyer')),
  r2_key      TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL DEFAULT '',
  type        TEXT NOT NULL CHECK (type IN ('image/png','image/jpeg','image/webp')),
  size        INTEGER NOT NULL,
  is_cover    INTEGER NOT NULL DEFAULT 0,
  added_by    TEXT NOT NULL,
  added_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX show_files_event ON show_files(event_id);
