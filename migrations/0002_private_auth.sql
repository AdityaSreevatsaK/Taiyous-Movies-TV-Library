CREATE TABLE oauth_attempts (
  state_hash TEXT PRIMARY KEY,
  verifier TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE TABLE private_sessions (
  token_hash TEXT PRIMARY KEY,
  owner_subject TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX oauth_expiry ON oauth_attempts(expires);
CREATE INDEX session_expiry ON private_sessions(expires);
