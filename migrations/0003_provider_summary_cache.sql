-- Optional additive migration. Apply only after provider retention approval and backup.
-- Never contains viewing history, titles, ratings, notes, tokens, or image bytes.
CREATE TABLE IF NOT EXISTS provider_summary_cache (
  owner_subject TEXT NOT NULL,
  provider_key TEXT NOT NULL,
  summary_json TEXT NOT NULL CHECK (json_valid(summary_json) AND length(CAST(summary_json AS BLOB)) <= 32768),
  expires_at INTEGER NOT NULL CHECK (expires_at > 0),
  PRIMARY KEY (owner_subject, provider_key)
);
CREATE INDEX IF NOT EXISTS provider_summary_expiry ON provider_summary_cache(owner_subject, expires_at);
