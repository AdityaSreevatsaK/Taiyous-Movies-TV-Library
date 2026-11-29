-- Apply to a dedicated disposable D1 database first. Never bind the public demo to private data.
CREATE TABLE private_records (
  owner_subject TEXT NOT NULL,
  media_key TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  value_json TEXT CHECK (value_json IS NULL OR json_valid(value_json)),
  last_operation TEXT NOT NULL,
  PRIMARY KEY (owner_subject, media_key)
);
-- Tombstones use NULL value_json. Do not delete them during ordinary sync.
