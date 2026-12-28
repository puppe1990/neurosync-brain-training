-- NeuroSync public rankings + player snapshots.
-- Each device owns one anonymous player identity (id + hashed token).

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  age_group TEXT NOT NULL,
  education TEXT NOT NULL,
  occupation TEXT NOT NULL,
  focus_goal TEXT NOT NULL,
  public_ranking INTEGER NOT NULL DEFAULT 1,
  calibrated INTEGER NOT NULL DEFAULT 0,
  overall_pbs INTEGER NOT NULL DEFAULT 0,
  daily_streak INTEGER NOT NULL DEFAULT 0,
  sessions_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_players_overall
  ON players (public_ranking, overall_pbs DESC, sessions_count DESC);

CREATE TABLE IF NOT EXISTS game_ratings (
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  puzzle_id TEXT NOT NULL,
  pbs INTEGER NOT NULL DEFAULT 0,
  best_pbs INTEGER NOT NULL DEFAULT 0,
  adaptive_level INTEGER NOT NULL DEFAULT 1,
  games_played INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (player_id, puzzle_id)
);

CREATE INDEX IF NOT EXISTS idx_game_ratings_board
  ON game_ratings (puzzle_id, pbs DESC, best_pbs DESC);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  puzzle_id TEXT NOT NULL,
  category TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  score INTEGER NOT NULL,
  session_pbs INTEGER NOT NULL,
  accuracy REAL NOT NULL,
  time_spent INTEGER NOT NULL,
  adaptive_level_end INTEGER NOT NULL,
  played_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_player
  ON sessions (player_id, played_at DESC);

CREATE TABLE IF NOT EXISTS duel_rooms (
  code TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  seed INTEGER NOT NULL,
  duration_seconds INTEGER NOT NULL,
  host_player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  guest_player_id TEXT REFERENCES players (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  started_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_duel_rooms_expires
  ON duel_rooms (expires_at);

CREATE TABLE IF NOT EXISTS duel_results (
  code TEXT NOT NULL REFERENCES duel_rooms (code) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  accuracy REAL NOT NULL,
  session_pbs INTEGER NOT NULL,
  time_spent_ms INTEGER NOT NULL,
  finished_at TEXT NOT NULL,
  PRIMARY KEY (code, player_id)
);

CREATE TABLE IF NOT EXISTS duel_progress (
  code TEXT NOT NULL REFERENCES duel_rooms (code) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  solved INTEGER NOT NULL DEFAULT 0,
  mistakes INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (code, player_id)
);
