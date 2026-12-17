-- One row per bot lease, one monotonic fence counter per lease key, and the
-- run state writes that passed the fence check. The counter outlives each
-- lease row, so a taken-over lease always gets a strictly higher token.

CREATE TABLE IF NOT EXISTS leases (
  lease_key TEXT PRIMARY KEY,
  holder_host TEXT NOT NULL,
  token INTEGER NOT NULL,
  acquired_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS fence_counters (
  lease_key TEXT PRIMARY KEY,
  last_token INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS run_state_writes (
  lease_key TEXT NOT NULL,
  path TEXT NOT NULL,
  token INTEGER NOT NULL,
  value TEXT NOT NULL,
  written_at INTEGER NOT NULL,
  PRIMARY KEY (lease_key, path)
);
