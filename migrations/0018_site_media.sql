-- Photos and clips sent to BUNKER for sonsofcrisis.com (menu: The site).
-- The files are in the R2 bucket bound as SITE, all under `folder`: "original" as it came, and the web copies the
-- converter makes (2048.jpg, 1280.jpg, 640.jpg for a photo; clip.mp4, poster.jpg for a clip).
CREATE TABLE site_media (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  kind        TEXT NOT NULL CHECK (kind IN ('photo','clip')),
  name        TEXT NOT NULL,                 -- the file's name on the phone or computer
  size        INTEGER NOT NULL,              -- of the original, in bytes
  print       TEXT NOT NULL,                 -- fingerprint of the file, to carry on a stopped upload and spot repeats
  folder      TEXT NOT NULL UNIQUE,          -- key prefix in the bucket, ends in /
  state       TEXT NOT NULL DEFAULT 'uploading' CHECK (state IN ('uploading','queued','working','ready','failed')),
  error       TEXT,                          -- why it failed, in words for people
  upload_id   TEXT,                          -- R2's id while the upload is going
  w           INTEGER,                       -- size of the largest web copy
  h           INTEGER,
  from_w      INTEGER,                       -- size of the original
  from_h      INTEGER,
  seconds     REAL,                          -- clips
  web_size    INTEGER,                       -- all web copies together, in bytes
  added_by    TEXT NOT NULL,
  added_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX site_media_state ON site_media(state);
CREATE INDEX site_media_print ON site_media(print);

-- The pieces of an upload that have arrived. Gone once the upload is finished.
CREATE TABLE site_parts (
  media_id    INTEGER NOT NULL REFERENCES site_media(id) ON DELETE CASCADE,
  n           INTEGER NOT NULL,
  etag        TEXT NOT NULL,
  PRIMARY KEY (media_id, n)
);
